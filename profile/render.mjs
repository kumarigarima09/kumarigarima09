import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildEmbeddedFontCss } from "./lib/font.mjs";
import { getIconPath } from "./lib/icons.mjs";
import { buildPortraitMatrix, buildSevenShades } from "./lib/portrait.mjs";
import { buildSampleData } from "./lib/sampleData.mjs";
import {
  allocate100Squares,
  escapeXml,
  renderPixelNameMask,
  shortHash,
  validateSvg,
} from "./lib/svg.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const CONFIG_PATH = path.join(__dirname, "config.json");
const DATA_PATH = path.join(__dirname, "data/github.json");
const CARDS_DIR = path.join(__dirname, "cards");
const README_PATH = path.join(ROOT_DIR, "README.md");

const CYCLE = "12s";

function wrapLines(text, maxChars, maxLines = 2) {
  const words = String(text).trim().split(/\s+/);
  const lines = [];
  let current = "";
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function baseAnimationCss() {
  return `
    .t { font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace; }
    .sq { opacity: 1; transform-box: fill-box; transform-origin: center; }
    .flip { opacity: 1; transform-box: fill-box; transform-origin: center; }
    .drop { opacity: 1; transform-box: fill-box; transform-origin: center; }
    .fade { opacity: 1; }
    .sweep { opacity: 0; }
    @media (prefers-reduced-motion: no-preference) {
      .sq { animation: sqCycle ${CYCLE} cubic-bezier(0.22, 1, 0.36, 1) infinite both; }
      .flip { animation: flipCycle ${CYCLE} cubic-bezier(0.22, 1, 0.36, 1) infinite both; }
      .drop { animation: dropCycle ${CYCLE} cubic-bezier(0.22, 1, 0.36, 1) infinite both; }
      .fade { animation: fadeCycle ${CYCLE} ease-out infinite both; }
      .sweep { animation: sweepCycle ${CYCLE} ease-in-out infinite both; }
      .branch-line { animation: drawBranch ${CYCLE} ease-out infinite both; }
      .lit-name { animation: litNameCycle ${CYCLE} ease-out infinite both; }
      .streak-day { animation: streakGlow ${CYCLE} ease-out infinite both; }
    }
    @media (prefers-reduced-motion: reduce) {
      .sq, .flip, .drop, .fade, .branch-line, .lit-name, .streak-day {
        animation: none !important;
        opacity: 1 !important;
        transform: none !important;
        stroke-dashoffset: 0 !important;
      }
      .sweep { display: none; }
    }
    @keyframes sqCycle {
      0% { opacity: 0; transform: scale(0.35); }
      4% { opacity: 1; transform: scale(1); }
      74% { opacity: 1; transform: scale(1); }
      80% { opacity: 0; transform: scale(0.35); }
      100% { opacity: 0; transform: scale(0.35); }
    }
    @keyframes flipCycle {
      0% { opacity: 0; transform: scaleX(0.05); }
      5% { opacity: 1; transform: scaleX(1); }
      74% { opacity: 1; transform: scaleX(1); }
      80% { opacity: 0; transform: scaleX(0.05); }
      100% { opacity: 0; transform: scaleX(0.05); }
    }
    @keyframes dropCycle {
      0% { opacity: 0; transform: translateY(-28px) scale(0.7); }
      5% { opacity: 1; transform: translateY(0) scale(1); }
      74% { opacity: 1; transform: translateY(0) scale(1); }
      80% { opacity: 0; transform: translateY(10px) scale(0.7); }
      100% { opacity: 0; transform: translateY(-28px) scale(0.7); }
    }
    @keyframes fadeCycle {
      0% { opacity: 0; }
      5% { opacity: 1; }
      74% { opacity: 1; }
      80% { opacity: 0; }
      100% { opacity: 0; }
    }
    @keyframes drawBranch {
      0% { stroke-dashoffset: 220; }
      20% { stroke-dashoffset: 0; }
      74% { stroke-dashoffset: 0; }
      82% { stroke-dashoffset: 220; }
      100% { stroke-dashoffset: 220; }
    }
    @keyframes litNameCycle {
      0%, 10% { opacity: 0; transform: scale(0.5); }
      15% { opacity: 1; transform: scale(1); }
      74% { opacity: 1; transform: scale(1); }
      80% { opacity: 0; transform: scale(0.5); }
      100% { opacity: 0; transform: scale(0.5); }
    }
    @keyframes sweepCycle {
      0%, 22% { opacity: 0; transform: translateX(-220px); }
      26% { opacity: 0.55; }
      38% { opacity: 0.55; transform: translateX(780px); }
      42%, 100% { opacity: 0; transform: translateX(780px); }
    }
    @keyframes streakGlow {
      0%, 16% { opacity: 0.18; transform: scale(0.8); }
      22% { opacity: 1; transform: scale(1.12); }
      26% { opacity: 1; transform: scale(1); }
      74% { opacity: 1; transform: scale(1); }
      80% { opacity: 0.18; transform: scale(0.8); }
      100% { opacity: 0.18; transform: scale(0.8); }
    }
  `;
}

function cardShell({ width, height, theme, fontCss, extraCss = "", body }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">
  <style>
    ${fontCss}
    ${baseAnimationCss()}
    ${extraCss}
  </style>
  <rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="16" fill="${theme.card}" stroke="${theme.border}" stroke-width="1.5"/>
  ${body}
</svg>\n`;
}

function sampleBadge(theme, x, y) {
  return `<g class="fade" style="animation-delay:0.2s">
    <rect x="${x}" y="${y}" width="102" height="22" rx="6" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1"/>
    <text x="${x + 51}" y="${y + 15}" text-anchor="middle" font-size="10.5" font-weight="600" fill="${theme.secondary}" class="t">Sample data</text>
  </g>`;
}

async function renderHeaderCard(config, theme, mode) {
  const width = 1280;
  const height = 420;
  const nameText = config.shortName.slice(0, 8).toUpperCase();
  const roleLines = wrapLines(config.role, 52, 2);
  const metaText = `${config.location}  ·  @${config.username}`;
  const textUsed = `${nameText}${roleLines.join("")}${metaText}`;
  const fontCss = await buildEmbeddedFontCss(textUsed);

  // 40x40 portrait grid on the left
  const matrix = await buildPortraitMatrix(config.avatar, mode);
  const shades = buildSevenShades(theme, mode);
  const cell = 7;
  const gap = 1.4;
  const step = cell + gap;
  const gridOriginX = 44;
  const gridOriginY = 42;

  const portraitRects = [];
  for (let y = 0; y < matrix.length; y += 1) {
    for (let x = 0; x < matrix[y].length; x += 1) {
      const shadeIdx = matrix[y][x];
      if (shadeIdx === 0) continue;
      const fill = shades[shadeIdx];
      const delay = ((x * 0.02 + y * 0.015)).toFixed(2);
      portraitRects.push(
        `<rect x="${(gridOriginX + x * step).toFixed(1)}" y="${(gridOriginY + y * step).toFixed(1)}" width="${cell}" height="${cell}" rx="1.6" fill="${fill}" class="sq" style="animation-delay:${delay}s"/>`,
      );
    }
  }

  // Right side: 44x9 contribution grid -> spells shortName in 5x7 pixel font
  const cols = 44;
  const rows = 9;
  const nCell = 14;
  const nGap = 3.5;
  const nStep = nCell + nGap;
  const nameOriginX = 432;
  const nameOriginY = 58;
  const mask = renderPixelNameMask(nameText, cols, rows);

  const bgSquares = [];
  const litSquares = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const px = (nameOriginX + c * nStep).toFixed(1);
      const py = (nameOriginY + r * nStep).toFixed(1);
      // Deterministic pseudo-random contribution shade
      const hashVal = ((c * 31 + r * 17 + 7) % 11);
      const bgShade =
        hashVal < 4 ? theme.squares[0] : hashVal < 8 ? theme.squares[1] : theme.squares[2];
      const bgDelay = ((c * 0.015 + r * 0.02)).toFixed(2);
      bgSquares.push(
        `<rect x="${px}" y="${py}" width="${nCell}" height="${nCell}" rx="3" fill="${bgShade}" class="sq" style="animation-delay:${bgDelay}s"/>`,
      );

      if (mask[r][c] === 1) {
        const litDelay = (0.35 + c * 0.032 + r * 0.01).toFixed(2);
        litSquares.push(
          `<rect x="${px}" y="${py}" width="${nCell}" height="${nCell}" rx="3" fill="${theme.squares[4]}" class="lit-name" style="animation-delay:${litDelay}s"/>`,
        );
      }
    }
  }

  const sweepId = `sweepGrad-${mode}`;
  const clipId = `nameClip-${mode}`;
  const gridWidth = cols * nStep;
  const gridHeight = rows * nStep;

  const roleSvg = roleLines
    .map(
      (line, i) =>
        `<text x="${nameOriginX}" y="${274 + i * 32}" font-size="22" font-weight="600" fill="${theme.text}" class="t fade" style="animation-delay:${(0.7 + i * 0.12).toFixed(2)}s">${escapeXml(line)}</text>`,
    )
    .join("\n  ");

  const body = `
  <defs>
    <clipPath id="${clipId}">
      <rect x="${nameOriginX}" y="${nameOriginY}" width="${gridWidth}" height="${gridHeight}" rx="6"/>
    </clipPath>
    <linearGradient id="${sweepId}" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0"/>
      <stop offset="50%" stop-color="#FFFFFF" stop-opacity="0.7"/>
      <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect x="34" y="32" width="354" height="354" rx="14" fill="none" stroke="${theme.border}" stroke-width="1"/>
  ${portraitRects.join("\n  ")}
  ${bgSquares.join("\n  ")}
  ${litSquares.join("\n  ")}
  <g clip-path="url(#${clipId})">
    <rect x="${nameOriginX}" y="${nameOriginY}" width="160" height="${gridHeight}" fill="url(#${sweepId})" class="sweep"/>
  </g>
  ${roleSvg}
  <text x="${nameOriginX}" y="${274 + roleLines.length * 32 + 12}" font-size="16" font-weight="400" fill="${theme.secondary}" class="t fade" style="animation-delay:0.95s">${escapeXml(metaText)}</text>
  `;

  return cardShell({ width, height, theme, fontCss, body });
}

async function renderAboutCard(config, theme) {
  const width = 1280;
  const height = 290;
  const headerCmd = "$ git log --graph --oneline -n 4";
  const rows = config.about.slice(0, 4).map((entry, idx) => ({
    hash: shortHash(`${entry.message}:${entry.date}:${idx}`),
    head: idx === 0 ? "(HEAD -> main)" : "",
    message: entry.message,
    date: entry.date,
  }));

  const textUsed =
    headerCmd +
    rows.map((r) => `${r.hash}${r.head}${r.message}${r.date}`).join("");
  const fontCss = await buildEmbeddedFontCss(textUsed);

  const lineStartY = 92;
  const rowStep = 48;
  const lineEndY = lineStartY + (rows.length - 1) * rowStep;

  const commitRows = rows
    .map((row, idx) => {
      const y = lineStartY + idx * rowStep;
      const delay = (0.15 + idx * 0.28).toFixed(2);
      const isHead = idx === 0;
      const headBadge = isHead
        ? `<rect x="172" y="${y - 16}" width="128" height="24" rx="6" fill="${theme.squares[1]}" stroke="${theme.squares[3]}" stroke-width="1"/>
           <text x="236" y="${y + 1}" text-anchor="middle" font-size="13" font-weight="700" fill="${theme.text}" class="t">${escapeXml(row.head)}</text>`
        : "";
      const msgX = isHead ? 316 : 172;
      return `<g class="fade" style="animation-delay:${delay}s">
        <rect x="52" y="${y - 9}" width="16" height="16" rx="4" fill="${isHead ? theme.squares[4] : theme.squares[3]}" stroke="${theme.card}" stroke-width="2"/>
        <text x="86" y="${y + 4}" font-size="15" font-weight="700" fill="${theme.squares[3]}" class="t">${row.hash}</text>
        ${headBadge}
        <text x="${msgX}" y="${y + 4}" font-size="16" font-weight="400" fill="${theme.text}" class="t">${escapeXml(row.message)}</text>
        <text x="1232" y="${y + 4}" text-anchor="end" font-size="14" font-weight="400" fill="${theme.secondary}" class="t">${escapeXml(row.date)}</text>
      </g>`;
    })
    .join("\n  ");

  const body = `
  <text x="42" y="44" font-size="15" font-weight="700" fill="${theme.secondary}" class="t fade" style="animation-delay:0.05s">${escapeXml(headerCmd)}</text>
  <line x1="60" y1="${lineStartY}" x2="60" y2="${lineEndY}" stroke="${theme.squares[2]}" stroke-width="3" stroke-linecap="round" stroke-dasharray="220" class="branch-line"/>
  ${commitRows}
  `;
  return cardShell({ width, height, theme, fontCss, body });
}

async function renderStackCard(config, theme) {
  const width = 1280;
  const height = 290;
  const title = "Tech Stack";
  const tools = config.stack.slice(0, 16);
  const textUsed = title + tools.map((t) => t.name).join("");
  const fontCss = await buildEmbeddedFontCss(textUsed);

  const cols = 8;
  const tileW = 136;
  const tileH = 88;
  const gapX = 14;
  const gapY = 16;
  const startX = 46;
  const startY = 68;

  const tiles = tools
    .map((tool, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = startX + col * (tileW + gapX);
      const y = startY + row * (tileH + gapY);
      const delay = (0.08 + i * 0.09).toFixed(2);
      const iconPath = getIconPath(tool.slug);
      return `<g class="flip" style="animation-delay:${delay}s">
        <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="12" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1"/>
        <g transform="translate(${x + tileW / 2 - 14}, ${y + 14}) scale(1.16)">
          <path d="${iconPath}" fill="${theme.squares[3]}"/>
        </g>
        <text x="${x + tileW / 2}" y="${y + 68}" text-anchor="middle" font-size="13" font-weight="600" fill="${theme.text}" class="t">${escapeXml(tool.name)}</text>
      </g>`;
    })
    .join("\n  ");

  const body = `
  <text x="46" y="42" font-size="18" font-weight="700" fill="${theme.text}" class="t fade" style="animation-delay:0.04s">${title}</text>
  ${tiles}
  `;
  return cardShell({ width, height, theme, fontCss, body });
}

async function renderStatsCard(data, theme) {
  const width = 630;
  const height = 380;
  const title = "GitHub Stats";
  const metrics = [
    { label: "Commits", value: data.stats.commits },
    { label: "PRs", value: data.stats.prs },
    { label: "Issues", value: data.stats.issues },
    { label: "Stars", value: data.stats.stars },
    { label: "Repos", value: data.stats.repos },
  ];
  const textUsed =
    title +
    (data.sample ? "Sample data" : "") +
    metrics.map((m) => `${m.label}${m.value}`).join("");
  const fontCss = await buildEmbeddedFontCss(textUsed);

  const maxLog = Math.max(1, ...metrics.map((m) => Math.log10(m.value + 1)));
  const maxBlocks = 10;
  const blockW = 64;
  const blockH = 18;
  const blockGap = 4;
  const baseY = 312;
  const colPositions = [78, 182, 286, 390, 494];

  const towers = metrics
    .map((m, colIdx) => {
      const x = colPositions[colIdx];
      const blocks = Math.max(
        1,
        Math.min(maxBlocks, Math.round((Math.log10(m.value + 1) / maxLog) * maxBlocks)),
      );
      const rects = [];
      for (let b = 0; b < blocks; b += 1) {
        const by = baseY - (b + 1) * (blockH + blockGap);
        const shadeIdx = Math.min(4, 1 + Math.floor((b / maxBlocks) * 4));
        const delay = (0.1 + colIdx * 0.14 + b * 0.05).toFixed(2);
        rects.push(
          `<rect x="${x}" y="${by}" width="${blockW}" height="${blockH}" rx="4" fill="${theme.squares[shadeIdx]}" class="drop" style="animation-delay:${delay}s"/>`,
        );
      }
      const topY = baseY - blocks * (blockH + blockGap) - 10;
      const numDelay = (0.15 + colIdx * 0.14 + blocks * 0.05).toFixed(2);
      return `${rects.join("\n  ")}
      <text x="${x + blockW / 2}" y="${topY}" text-anchor="middle" font-size="16" font-weight="700" fill="${theme.text}" class="t fade" style="animation-delay:${numDelay}s">${m.value}</text>
      <text x="${x + blockW / 2}" y="344" text-anchor="middle" font-size="13" font-weight="600" fill="${theme.secondary}" class="t fade" style="animation-delay:0.1s">${m.label}</text>`;
    })
    .join("\n  ");

  const body = `
  <text x="36" y="42" font-size="18" font-weight="700" fill="${theme.text}" class="t fade" style="animation-delay:0.04s">${title}</text>
  ${data.sample ? sampleBadge(theme, 492, 22) : ""}
  ${towers}
  `;
  return cardShell({ width, height, theme, fontCss, body });
}

async function renderLanguagesCard(data, theme) {
  const width = 630;
  const height = 380;
  const title = "Languages";
  const allocated = allocate100Squares(data.languages);
  const textUsed =
    title +
    (data.sample ? "Sample data" : "") +
    allocated.map((l) => `${l.name}${l.percent}%`).join("");
  const fontCss = await buildEmbeddedFontCss(textUsed);

  // Build 100 square colors in order
  const squareColors = [];
  for (let i = 0; i < allocated.length; i += 1) {
    const lang = allocated[i];
    // Map to theme accent ramp or language color blended cleanly; use language hex or theme ramp
    const fill = lang.color || theme.squares[4 - Math.min(4, i)];
    for (let k = 0; k < lang.count; k += 1) {
      squareColors.push(fill);
    }
  }

  const gridX = 38;
  const gridY = 78;
  const cell = 22;
  const gap = 4;
  const step = cell + gap;

  const gridSquares = [];
  for (let i = 0; i < 100; i += 1) {
    const row = Math.floor(i / 10);
    const col = i % 10;
    const x = gridX + col * step;
    const y = gridY + row * step;
    const delay = (0.06 + i * 0.015).toFixed(2);
    gridSquares.push(
      `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="4" fill="${squareColors[i] ?? theme.squares[0]}" class="sq" style="animation-delay:${delay}s"/>`,
    );
  }

  const legend = allocated
    .map((lang, idx) => {
      const ly = 96 + idx * 44;
      const delay = (0.25 + idx * 0.1).toFixed(2);
      return `<g class="fade" style="animation-delay:${delay}s">
        <rect x="334" y="${ly - 13}" width="16" height="16" rx="4" fill="${lang.color}"/>
        <text x="362" y="${ly}" font-size="15" font-weight="600" fill="${theme.text}" class="t">${escapeXml(lang.name)}</text>
        <text x="586" y="${ly}" text-anchor="end" font-size="14" font-weight="700" fill="${theme.secondary}" class="t">${lang.percent}%</text>
      </g>`;
    })
    .join("\n  ");

  const body = `
  <text x="36" y="42" font-size="18" font-weight="700" fill="${theme.text}" class="t fade" style="animation-delay:0.04s">${title}</text>
  ${data.sample ? sampleBadge(theme, 492, 22) : ""}
  ${gridSquares.join("\n  ")}
  ${legend}
  `;
  return cardShell({ width, height, theme, fontCss, body });
}

async function renderStreakCard(data, theme) {
  const width = 1280;
  const height = 310;
  const title = "Contribution Streak";
  const streak = data.streak;
  const totalLabel = `${streak.totalContributions} contributions`;
  const currentLabel = `Current: ${streak.current.count} days`;
  const currentDates =
    streak.current.start && streak.current.end
      ? `${streak.current.start} → ${streak.current.end}`
      : "No active streak";
  const longestLabel = `Longest: ${streak.longest.count} days`;
  const longestDates =
    streak.longest.start && streak.longest.end
      ? `${streak.longest.start} → ${streak.longest.end}`
      : "—";

  const textUsed = `${title}${data.sample ? "Sample data" : ""}${totalLabel}${currentLabel}${currentDates}${longestLabel}${longestDates}Year Graph`;
  const fontCss = await buildEmbeddedFontCss(textUsed);

  const weeks = streak.weeks.slice(-52);
  const cell = 13.5;
  const gap = 3.2;
  const step = cell + gap;
  const startX = 42;
  const startY = 82;

  const levelIndex = {
    NONE: 0,
    FIRST_QUARTILE: 1,
    SECOND_QUARTILE: 2,
    THIRD_QUARTILE: 3,
    FOURTH_QUARTILE: 4,
  };

  const baseSquares = [];
  const streakHighlightSquares = [];
  let streakStep = 0;

  for (let w = 0; w < weeks.length; w += 1) {
    for (let d = 0; d < weeks[w].length; d += 1) {
      const day = weeks[w][d];
      const x = (startX + w * step).toFixed(1);
      const y = (startY + d * step).toFixed(1);
      const lvl = levelIndex[day.level] ?? (day.count > 0 ? 2 : 0);
      const fill = theme.squares[lvl];
      const delay = (0.04 + w * 0.015 + d * 0.008).toFixed(2);
      baseSquares.push(
        `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.5" fill="${fill}" class="sq" style="animation-delay:${delay}s"/>`,
      );

      if (
        streak.longest.start &&
        streak.longest.end &&
        day.date >= streak.longest.start &&
        day.date <= streak.longest.end
      ) {
        const sDelay = (0.55 + streakStep * 0.05).toFixed(2);
        streakStep += 1;
        streakHighlightSquares.push(
          `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.5" fill="${theme.squares[4]}" stroke="${theme.text}" stroke-width="1" class="streak-day" style="animation-delay:${sDelay}s"/>`,
        );
      }
    }
  }

  const statPanelX = 948;
  const body = `
  <text x="42" y="42" font-size="18" font-weight="700" fill="${theme.text}" class="t fade" style="animation-delay:0.04s">${title}</text>
  ${data.sample ? sampleBadge(theme, 1140, 22) : ""}
  ${baseSquares.join("\n  ")}
  ${streakHighlightSquares.join("\n  ")}
  <text x="42" y="232" font-size="12.5" font-weight="400" fill="${theme.secondary}" class="t fade" style="animation-delay:0.25s">Year Graph · Highlighted squares mark longest streak</text>

  <rect x="${statPanelX}" y="76" width="292" height="196" rx="12" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1"/>
  <g class="fade" style="animation-delay:0.3s">
    <text x="${statPanelX + 20}" y="108" font-size="18" font-weight="700" fill="${theme.text}" class="t">${escapeXml(totalLabel)}</text>
    <text x="${statPanelX + 20}" y="152" font-size="15" font-weight="700" fill="${theme.squares[3]}" class="t">${escapeXml(longestLabel)}</text>
    <text x="${statPanelX + 20}" y="174" font-size="12" font-weight="400" fill="${theme.secondary}" class="t">${escapeXml(longestDates)}</text>
    <text x="${statPanelX + 20}" y="218" font-size="15" font-weight="700" fill="${theme.text}" class="t">${escapeXml(currentLabel)}</text>
    <text x="${statPanelX + 20}" y="240" font-size="12" font-weight="400" fill="${theme.secondary}" class="t">${escapeXml(currentDates)}</text>
  </g>
  `;
  return cardShell({ width, height, theme, fontCss, body });
}

async function renderProjectsHeadingCard(theme) {
  const width = 1280;
  const height = 74;
  const title = "Featured Projects";
  const fontCss = await buildEmbeddedFontCss(title);

  const squares = [0, 1, 2, 3, 4]
    .map(
      (i) =>
        `<rect x="${40 + i * 16}" y="28" width="12" height="12" rx="3" fill="${theme.squares[i]}" class="sq" style="animation-delay:${(0.05 + i * 0.06).toFixed(2)}s"/>`,
    )
    .join("\n  ");

  const body = `
  ${squares}
  <text x="132" y="42" font-size="20" font-weight="700" fill="${theme.text}" class="t fade" style="animation-delay:0.15s">${title}</text>
  `;
  return cardShell({ width, height, theme, fontCss, body });
}

async function renderProjectCard(project, index, theme) {
  const width = 630;
  const height = 210;
  const descLines = wrapLines(project.description, 52, 2);
  const tags = project.tags.slice(0, 3);
  const textUsed =
    project.name + descLines.join("") + project.language + tags.join("");
  const fontCss = await buildEmbeddedFontCss(textUsed);

  const baseDelay = index * 0.12;
  const topSquares = Array.from({ length: 12 }, (_, i) => {
    const fill = theme.squares[Math.min(4, Math.floor((i / 12) * 5))];
    return `<rect x="${32 + i * 16}" y="24" width="11" height="11" rx="2.5" fill="${fill}" class="sq" style="animation-delay:${(baseDelay + i * 0.03).toFixed(2)}s"/>`;
  }).join("\n  ");

  const descSvg = descLines
    .map(
      (line, i) =>
        `<text x="32" y="${108 + i * 22}" font-size="14" font-weight="400" fill="${theme.secondary}" class="t fade" style="animation-delay:${(baseDelay + 0.18 + i * 0.08).toFixed(2)}s">${escapeXml(line)}</text>`,
    )
    .join("\n  ");

  let tagX = 165;
  const tagsSvg = tags
    .map((tag, i) => {
      const w = Math.max(58, tag.length * 8.5 + 20);
      const x = tagX;
      tagX += w + 8;
      return `<g class="fade" style="animation-delay:${(baseDelay + 0.25 + i * 0.06).toFixed(2)}s">
        <rect x="${x}" y="154" width="${w}" height="24" rx="6" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1"/>
        <text x="${x + w / 2}" y="170" text-anchor="middle" font-size="11.5" font-weight="600" fill="${theme.text}" class="t">${escapeXml(tag)}</text>
      </g>`;
    })
    .join("\n  ");

  const body = `
  ${topSquares}
  <text x="32" y="74" font-size="20" font-weight="700" fill="${theme.text}" class="t fade" style="animation-delay:${(baseDelay + 0.1).toFixed(2)}s">${escapeXml(project.name)}</text>
  ${descSvg}
  <g class="fade" style="animation-delay:${(baseDelay + 0.22).toFixed(2)}s">
    <circle cx="40" cy="166" r="6" fill="${project.languageColor || theme.squares[3]}"/>
    <text x="54" y="170" font-size="13.5" font-weight="600" fill="${theme.text}" class="t">${escapeXml(project.language)}</text>
  </g>
  ${tagsSvg}
  `;
  return cardShell({ width, height, theme, fontCss, body });
}

async function renderLinkCard(link, index, theme) {
  const width = 300;
  const height = 96;
  const textUsed = link.label + link.handle;
  const fontCss = await buildEmbeddedFontCss(textUsed);
  const delay = (0.1 + index * 0.1).toFixed(2);
  const iconPath = getIconPath(link.slug);

  const body = `
  <g class="flip" style="animation-delay:${delay}s">
    <rect x="20" y="22" width="52" height="52" rx="12" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1"/>
    <g transform="translate(34, 36)">
      <path d="${iconPath}" fill="${theme.squares[3]}"/>
    </g>
    <text x="88" y="44" font-size="16" font-weight="700" fill="${theme.text}" class="t">${escapeXml(link.label)}</text>
    <text x="88" y="66" font-size="12.5" font-weight="400" fill="${theme.secondary}" class="t">${escapeXml(link.handle)}</text>
  </g>
  `;
  return cardShell({ width, height, theme, fontCss, body });
}

async function renderFooterCard(theme) {
  const width = 1280;
  const height = 140;
  const cmd = "$ git push origin main";
  const done = "Everything up-to-date";
  const fontCss = await buildEmbeddedFontCss(cmd + done);

  const blocks = Array.from({ length: 28 }, (_, i) => {
    const shade = theme.squares[Math.min(4, Math.floor((i / 28) * 5))];
    const delay = (0.15 + i * 0.045).toFixed(2);
    return `<rect x="${42 + i * 24}" y="70" width="18" height="18" rx="4" fill="${shade}" class="sq" style="animation-delay:${delay}s"/>`;
  }).join("\n  ");

  const body = `
  <text x="42" y="44" font-size="16" font-weight="700" fill="${theme.text}" class="t fade" style="animation-delay:0.05s">${escapeXml(cmd)}</text>
  ${blocks}
  <text x="742" y="85" font-size="15" font-weight="700" fill="${theme.squares[4]}" class="t fade" style="animation-delay:1.45s">${escapeXml(done)}</text>
  `;
  return cardShell({ width, height, theme, fontCss, body });
}

function pictureTag(name, alt, widthAttr) {
  return `<picture>
    <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg" />
    <img src="profile/cards/${name}-dark.svg" alt="${escapeXml(alt)}" width="${widthAttr}" />
  </picture>`;
}

function linkedPictureTag(name, alt, widthAttr, url) {
  return `<a href="${escapeXml(url)}">${pictureTag(name, alt, widthAttr)}</a>`;
}

function buildReadme(config) {
  const projectPairs = [];
  for (let i = 0; i < 4; i += 2) {
    const p1 = config.projects[i];
    const p2 = config.projects[i + 1];
    projectPairs.push(
      `<p align="center">\n  ${linkedPictureTag(`7-project-${i + 1}`, `${p1.name}: ${p1.description}`, "49%", p1.url)}\n  ${linkedPictureTag(`7-project-${i + 2}`, `${p2.name}: ${p2.description}`, "49%", p2.url)}\n</p>`,
    );
  }

  const linkRow = config.links
    .slice(0, 4)
    .map((link, idx) =>
      linkedPictureTag(`8-link-${idx + 1}`, `${link.label} (${link.handle})`, "23%", link.url),
    )
    .join("\n  ");

  return `<p align="center">
  ${pictureTag("1-header", `${config.shortName} — ${config.role}`, "100%")}
</p>

<p align="center">
  ${pictureTag("2-about", "About commit history log", "100%")}
</p>

<p align="center">
  ${pictureTag("3-stack", "Technology stack grid", "100%")}
</p>

<p align="center">
  ${pictureTag("4-stats", "GitHub activity statistics", "49%")}
  ${pictureTag("5-languages", "Programming language breakdown", "49%")}
</p>

<p align="center">
  ${pictureTag("6-streak", "Annual GitHub contribution streak", "100%")}
</p>

<p align="center">
  ${pictureTag("7-projects-heading", "Featured Projects", "100%")}
</p>

${projectPairs.join("\n\n")}

<p align="center">
  ${linkRow}
</p>

<p align="center">
  ${pictureTag("9-footer", "Git push status footer", "100%")}
</p>
`;
}

async function loadData(username) {
  try {
    await access(DATA_PATH);
    const raw = JSON.parse(await readFile(DATA_PATH, "utf8"));
    return raw;
  } catch {
    return buildSampleData(username);
  }
}

async function main() {
  const config = JSON.parse(await readFile(CONFIG_PATH, "utf8"));
  const data = await loadData(config.username);
  await mkdir(CARDS_DIR, { recursive: true });

  const outputs = [];
  for (const mode of ["light", "dark"]) {
    const theme = config.colors[mode];
    outputs.push(["1-header", mode, await renderHeaderCard(config, theme, mode)]);
    outputs.push(["2-about", mode, await renderAboutCard(config, theme)]);
    outputs.push(["3-stack", mode, await renderStackCard(config, theme)]);
    outputs.push(["4-stats", mode, await renderStatsCard(data, theme)]);
    outputs.push(["5-languages", mode, await renderLanguagesCard(data, theme)]);
    outputs.push(["6-streak", mode, await renderStreakCard(data, theme)]);
    outputs.push(["7-projects-heading", mode, await renderProjectsHeadingCard(theme)]);
    for (let i = 0; i < 4; i += 1) {
      outputs.push([
        `7-project-${i + 1}`,
        mode,
        await renderProjectCard(config.projects[i], i, theme),
      ]);
    }
    for (let i = 0; i < 4; i += 1) {
      outputs.push([
        `8-link-${i + 1}`,
        mode,
        await renderLinkCard(config.links[i], i, theme),
      ]);
    }
    outputs.push(["9-footer", mode, await renderFooterCard(theme)]);
  }

  for (const [name, mode, svg] of outputs) {
    const fileName = `${name}-${mode}.svg`;
    validateSvg(svg, fileName);
    await writeFile(path.join(CARDS_DIR, fileName), svg, "utf8");
  }

  const readme = buildReadme(config);
  await writeFile(README_PATH, readme, "utf8");
  console.log(
    `Rendered and validated ${outputs.length} SVG cards (${data.sample ? "sample data" : "real GitHub data"}) and updated README.md.`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
