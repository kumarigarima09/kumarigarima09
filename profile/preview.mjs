import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const CARDS_DIR = path.join(__dirname, "cards");
const CONFIG_PATH = path.join(__dirname, "config.json");

const PORT = Number(process.env.PORT || 4173);

function buildPreviewHtml(config, mode) {
  const isDark = mode === "dark";
  const bg = isDark ? "#0d1117" : "#ffffff";
  const surface = isDark ? "#161b22" : "#f6f8fa";
  const border = isDark ? "#30363d" : "#d0d7de";
  const text = isDark ? "#e6edf3" : "#1f2328";
  const suffix = mode;

  const projectRows = [0, 2]
    .map((start) => {
      const pair = config.projects.slice(start, start + 2);
      return `<div class="pair">
        ${pair
          .map(
            (p, idx) =>
              `<a href="${p.url}" target="_blank" rel="noreferrer"><img src="/cards/7-project-${start + idx + 1}-${suffix}.svg" alt="${p.name}" /></a>`,
          )
          .join("")}
      </div>`;
    })
    .join("\n");

  const linkRow = config.links
    .slice(0, 4)
    .map(
      (link, idx) =>
        `<a href="${link.url}" target="_blank" rel="noreferrer"><img src="/cards/8-link-${idx + 1}-${suffix}.svg" alt="${link.label}" /></a>`,
    )
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${config.username} — Profile README Preview (${mode})</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px 16px 48px;
      background: ${bg};
      color: ${text};
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
    }
    header {
      max-width: 896px;
      margin: 0 auto 16px;
      padding: 12px 16px;
      background: ${surface};
      border: 1px solid ${border};
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    h1 { font-size: 16px; margin: 0; }
    .modes { display: flex; gap: 8px; }
    .modes a {
      padding: 8px 14px;
      border-radius: 6px;
      border: 1px solid ${border};
      color: ${text};
      text-decoration: none;
      font-weight: 600;
      font-size: 14px;
    }
    .modes a[aria-current="page"] {
      background: #E1141A;
      border-color: #E1141A;
      color: #ffffff;
    }
    main {
      max-width: 896px;
      margin: 0 auto;
      padding: 24px;
      border: 1px solid ${border};
      border-radius: 8px;
      display: grid;
      gap: 12px;
    }
    img { display: block; width: 100%; height: auto; }
    .pair {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }
    .links {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 12px;
    }
  </style>
</head>
<body>
  <header>
    <h1>GitHub Profile README Preview (${config.username} · ${mode} mode · 896px)</h1>
    <nav class="modes" aria-label="Theme mode">
      <a href="/?mode=dark" ${isDark ? 'aria-current="page"' : ""}>Dark mode</a>
      <a href="/?mode=light" ${!isDark ? 'aria-current="page"' : ""}>Light mode</a>
    </nav>
  </header>
  <main>
    <img src="/cards/1-header-${suffix}.svg" alt="Header card" />
    <img src="/cards/2-about-${suffix}.svg" alt="About card" />
    <img src="/cards/3-stack-${suffix}.svg" alt="Stack card" />
    <div class="pair">
      <img src="/cards/4-stats-${suffix}.svg" alt="Stats card" />
      <img src="/cards/5-languages-${suffix}.svg" alt="Languages card" />
    </div>
    <img src="/cards/6-streak-${suffix}.svg" alt="Streak card" />
    <img src="/cards/7-projects-heading-${suffix}.svg" alt="Projects heading" />
    ${projectRows}
    <div class="links">${linkRow}</div>
    <img src="/cards/9-footer-${suffix}.svg" alt="Footer card" />
  </main>
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);
    if (url.pathname === "/" || url.pathname === "/index.html") {
      const mode = url.searchParams.get("mode") === "light" ? "light" : "dark";
      const config = JSON.parse(await readFile(CONFIG_PATH, "utf8"));
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(buildPreviewHtml(config, mode));
      return;
    }

    if (url.pathname.startsWith("/cards/") && url.pathname.endsWith(".svg")) {
      const fileName = path.basename(url.pathname);
      const svg = await readFile(path.join(CARDS_DIR, fileName), "utf8");
      res.writeHead(200, { "Content-Type": "image/svg+xml; charset=utf-8" });
      res.end(svg);
      return;
    }

    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("Not found");
  } catch (err) {
    res.writeHead(500, { "Content-Type": "text/plain" });
    res.end(String(err));
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Preview server running at http://127.0.0.1:${PORT}/?mode=dark`);
  console.log(`Light mode preview:    http://127.0.0.1:${PORT}/?mode=light`);
  console.log(`Repo root: ${ROOT_DIR}`);
});
