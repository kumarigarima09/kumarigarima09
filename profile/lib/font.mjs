import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import subsetFont from "subset-font";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "../..");

const FONT_REGULAR_PATH = path.join(
  ROOT_DIR,
  "node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2",
);
const FONT_BOLD_PATH = path.join(
  ROOT_DIR,
  "node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2",
);

let regularBufPromise = null;
let boldBufPromise = null;

async function getFontBuffers() {
  if (!regularBufPromise) regularBufPromise = readFile(FONT_REGULAR_PATH);
  if (!boldBufPromise) boldBufPromise = readFile(FONT_BOLD_PATH);
  return Promise.all([regularBufPromise, boldBufPromise]);
}

export async function buildEmbeddedFontCss(textUsed, { includeBold = true } = {}) {
  const uniqueChars = Array.from(new Set((textUsed + " ").split(""))).sort().join("");
  const [regularBuf, boldBuf] = await getFontBuffers();

  const regularSubset = await subsetFont(regularBuf, uniqueChars, { targetFormat: "woff2" });
  let css = `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:400;src:url(data:font/woff2;base64,${regularSubset.toString("base64")}) format('woff2');}`;

  if (includeBold) {
    const boldSubset = await subsetFont(boldBuf, uniqueChars, { targetFormat: "woff2" });
    css += `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:700;src:url(data:font/woff2;base64,${boldSubset.toString("base64")}) format('woff2');}`;
  }
  return css;
}
