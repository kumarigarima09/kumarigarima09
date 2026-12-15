import * as simpleIcons from "simple-icons";

const ICON_BY_SLUG = new Map(
  Object.values(simpleIcons)
    .filter((entry) => entry && typeof entry === "object" && "slug" in entry && "path" in entry)
    .map((entry) => [entry.slug, entry]),
);

const CUSTOM_FALLBACK_PATHS = {
  // Clean geometric X / boosted tree node mark for XGBoost
  xgboost:
    "M3.5 4.5h4.2l4.3 5.7 4.3-5.7h4.2l-6.3 7.5 6.5 7.5h-4.3l-4.4-5.7-4.4 5.7H3.3l6.5-7.5L3.5 4.5Z",
  // Clean LinkedIn "in" monogram inside rounded square outline
  linkedin:
    "M4.98 3.5a2.48 2.48 0 1 0 0 4.96 2.48 2.48 0 0 0 0-4.96ZM3 9.75h3.96V21H3V9.75Zm6.5 0h3.8v1.54h.05c.53-1 1.82-2.06 3.75-2.06 4.01 0 4.75 2.64 4.75 6.07V21h-3.96v-5.05c0-1.2-.02-2.75-1.68-2.75-1.68 0-1.94 1.31-1.94 2.66V21H9.5V9.75Z",
  // Clean envelope icon for Email
  mail: "M3 5.5A2.5 2.5 0 0 1 5.5 3h13A2.5 2.5 0 0 1 21 5.5v13a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 18.5v-13Zm2.2.5L12 11.4 18.8 6H5.2Zm13.8 2.2-6.4 5.1a1 1 0 0 1-1.2 0L5 8.2v10.3c0 .28.22.5.5.5h13a.5.5 0 0 0 .5-.5V8.2Z",
  // Clean globe icon for Portfolio website
  globe:
    "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm6.93 6h-3.17a14.6 14.6 0 0 0-1.45-3.6A8.03 8.03 0 0 1 18.93 8ZM12 4.06c.9 1.2 1.63 2.55 2.13 3.94H9.87c.5-1.39 1.23-2.74 2.13-3.94ZM4.26 14a8.18 8.18 0 0 1 0-4h3.58a16.5 16.5 0 0 0 0 4H4.26Zm.81 2h3.17c.36 1.29.85 2.5 1.45 3.6A8.03 8.03 0 0 1 5.07 16Zm3.17-8H5.07a8.03 8.03 0 0 1 4.62-3.6A14.6 14.6 0 0 0 8.24 8ZM12 19.94c-.9-1.2-1.63-2.55-2.13-3.94h4.26c-.5 1.39-1.23 2.74-2.13 3.94ZM14.54 14H9.46a14.5 14.5 0 0 1 0-4h5.08a14.5 14.5 0 0 1 0 4Zm-.23 5.6c.6-1.1 1.09-2.31 1.45-3.6h3.17a8.03 8.03 0 0 1-4.62 3.6ZM16.16 14a16.5 16.5 0 0 0 0-4h3.58a8.18 8.18 0 0 1 0 4h-3.58Z",
};

export function getIconPath(slug) {
  const found = ICON_BY_SLUG.get(slug);
  if (found) return found.path;
  if (CUSTOM_FALLBACK_PATHS[slug]) return CUSTOM_FALLBACK_PATHS[slug];
  // Generic square-grid fallback icon
  return "M3 3h8v8H3V3Zm10 0h8v8h-8V3ZM3 13h8v8H3v-8Zm10 0h8v8h-8v-8Z";
}
