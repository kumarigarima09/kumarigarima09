import crypto from "node:crypto";

export function escapeXml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export function shortHash(input) {
  return crypto.createHash("sha1").update(String(input)).digest("hex").slice(0, 7);
}

// 5x7 bitmap pixel glyphs for crisp header block lettering
const PIXEL_FONT_5X7 = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10011", "10101", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  " ": ["000", "000", "000", "000", "000", "000", "000"],
};

export function renderPixelNameMask(text, cols, rows) {
  const upper = text.toUpperCase();
  const glyphs = upper.split("").map((ch) => PIXEL_FONT_5X7[ch] ?? PIXEL_FONT_5X7[" "]);
  const totalWidth = glyphs.reduce((sum, g) => sum + g[0].length, 0) + Math.max(0, glyphs.length - 1);
  const startCol = Math.max(1, Math.floor((cols - totalWidth) / 2));
  const startRow = Math.max(1, Math.floor((rows - 7) / 2));

  const mask = Array.from({ length: rows }, () => new Uint8Array(cols));
  let cursorX = startCol;
  for (const glyph of glyphs) {
    const gw = glyph[0].length;
    for (let r = 0; r < 7; r += 1) {
      for (let c = 0; c < gw; c += 1) {
        const y = startRow + r;
        const x = cursorX + c;
        if (y >= 0 && y < rows && x >= 0 && x < cols && glyph[r][c] === "1") {
          mask[y][x] = 1;
        }
      }
    }
    cursorX += gw + 1;
  }
  return mask;
}

export function allocate100Squares(languages) {
  const top = languages.slice(0, 5);
  const usedPct = top.reduce((s, l) => s + l.percent, 0);
  const items = [...top];
  if (usedPct < 99.5 && languages.length > 5) {
    items.push({ name: "Other", color: "#8B949E", percent: Math.max(0, 100 - usedPct) });
  }
  if (items.length === 0) {
    return [{ name: "Code", color: "#E1141A", count: 100, percent: 100 }];
  }

  const totalPct = items.reduce((s, l) => s + l.percent, 0) || 100;
  const raw = items.map((l) => (l.percent / totalPct) * 100);
  const floored = raw.map((v) => Math.floor(v));
  let remainder = 100 - floored.reduce((s, v) => s + v, 0);
  const order = raw
    .map((v, idx) => ({ idx, frac: v - floored[idx] }))
    .sort((a, b) => b.frac - a.frac);
  for (let i = 0; i < remainder; i += 1) {
    floored[order[i % order.length].idx] += 1;
  }

  return items.map((l, i) => ({
    name: l.name,
    color: l.color || "#8B949E",
    count: floored[i],
    percent: floored[i],
  }));
}

export function validateSvg(svgText, fileName) {
  if (!svgText.startsWith("<svg ") || !svgText.trim().endsWith("</svg>")) {
    throw new Error(`${fileName}: Invalid SVG root structure.`);
  }
  if (/<script\b/i.test(svgText) || /\son[a-z]+\s*=/i.test(svgText)) {
    throw new Error(`${fileName}: Forbidden JavaScript inside SVG.`);
  }
  if (/https?:\/\/(?!www\.w3\.org\/2000\/svg)/i.test(svgText)) {
    throw new Error(`${fileName}: Forbidden external URL inside SVG.`);
  }
  // Check balanced tags cleanly for self-closing vs open/close
  const tagRegex = /<\/?([a-zA-Z0-9:-]+)(?:\s[^<>]*?)?\s*(\/?)>/g;
  const stack = [];
  let inStyle = false;
  let match;
  while ((match = tagRegex.exec(svgText)) !== null) {
    const full = match[0];
    const tag = match[1];
    const selfClosing = match[2] === "/";
    if (full.startsWith("</")) {
      if (tag === "style") inStyle = false;
      const top = stack.pop();
      if (top !== tag) {
        throw new Error(`${fileName}: Mismatched closing tag </${tag}> (expected </${top}>).`);
      }
    } else if (!selfClosing && !inStyle) {
      stack.push(tag);
      if (tag === "style") inStyle = true;
    }
  }
  if (stack.length > 0) {
    throw new Error(`${fileName}: Unclosed SVG tags: ${stack.join(", ")}`);
  }
}
