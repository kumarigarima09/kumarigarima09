import sharp from "sharp";

function hexToRgb(hex) {
  const clean = hex.replace("#", "");
  return [
    Number.parseInt(clean.slice(0, 2), 16),
    Number.parseInt(clean.slice(2, 4), 16),
    Number.parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbToHex(r, g, b) {
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    "#" +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}

function mixHex(hexA, hexB, t) {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  return rgbToHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

/**
 * Build 7 portrait shades from the 5 contribution square colors:
 * index 0 = empty/card bg, indices 1..6 = 6 graduated accent shades.
 */
export function buildSevenShades(themeColors, mode) {
  const [s0, s1, s2, s3, s4] = themeColors.squares;
  if (mode === "light") {
    // Light mode: shade 1 (softest) -> shade 6 (deepest dark red for hair/eyes/features)
    return [
      null,
      s0,
      s1,
      mixHex(s1, s2, 0.55),
      s2,
      s3,
      s4,
    ];
  }
  // Dark mode: shade 1 (subtle dark tint) -> shade 6 (brightest coral highlight for skin/features)
  return [
    null,
    s0,
    s1,
    s2,
    s3,
    mixHex(s3, s4, 0.55),
    s4,
  ];
}

/**
 * Reads avatar photo, tightly crops face, downsamples to 40x40,
 * suppresses plain background, and returns 40x40 matrix of shade indices [0..6].
 */
export async function buildPortraitMatrix(avatarConfig, mode) {
  const { path: avatarPath, crop, bgBrightnessCutoff = 205 } = avatarConfig;

  const { data, info } = await sharp(avatarPath)
    .extract({
      left: crop.left,
      top: crop.top,
      width: crop.width,
      height: crop.height,
    })
    .resize(40, 40, { fit: "cover", kernel: sharp.kernel.lanczos3 })
    .greyscale()
    .normalize()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const width = info.width;
  const height = info.height;

  // Estimate background flood-fill from top-left and top-right corners (plain light wall)
  const isBg = new Uint8Array(width * height);
  const queue = [];
  const tryPush = (x, y) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const idx = y * width + x;
    if (isBg[idx]) return;
    if (data[idx] >= bgBrightnessCutoff - 25) {
      isBg[idx] = 1;
      queue.push([x, y]);
    }
  };

  for (let x = 0; x < width; x += 1) {
    tryPush(x, 0);
  }
  for (let y = 0; y < 18; y += 1) {
    tryPush(0, y);
    tryPush(width - 1, y);
  }

  let head = 0;
  while (head < queue.length) {
    const [cx, cy] = queue[head++];
    tryPush(cx + 1, cy);
    tryPush(cx - 1, cy);
    tryPush(cx, cy + 1);
    tryPush(cx, cy - 1);
  }

  const matrix = [];
  for (let y = 0; y < height; y += 1) {
    const row = [];
    for (let x = 0; x < width; x += 1) {
      const idx = y * width + x;
      if (isBg[idx]) {
        row.push(0);
        continue;
      }
      // Luminance [0..255]: 0 = dark hair/eyes, 255 = bright skin highlight
      const lum = data[idx];
      let level;
      if (mode === "light") {
        // Flip for light mode: dark features -> high shade (6), light skin -> low shade (1..2)
        const darkness = 255 - lum;
        level = 1 + Math.min(5, Math.floor((darkness / 256) * 6));
      } else {
        // Dark mode: bright skin -> high shade (5..6), dark hair -> mid-low shade (1..2)
        level = 1 + Math.min(5, Math.floor((lum / 256) * 6));
      }
      row.push(level);
    }
    matrix.push(row);
  }
  return matrix;
}
