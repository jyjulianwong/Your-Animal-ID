#!/usr/bin/env bash
# Regenerates the favicon and app-icon set in client/public from client/public/favicon.svg
# (the paw on a rounded orange square). Needs ImageMagick (`brew install imagemagick`) and the
# client's Playwright Chromium (`cd client && npm install && npx playwright install chromium`).
#
#   ./scripts/make_icons.sh
#
#   favicon.ico (16, 32, 48), favicon-16x16.png, favicon-32x32.png
#   apple-touch-icon.png      180x180, opaque: iOS paints transparency black
#   android-chrome-192x192.png, android-chrome-512x512.png   rounded, purpose "any"
#   maskable-icon-512x512.png  full bleed, purpose "maskable"
set -euo pipefail
cd "$(dirname "$0")/.."

OUT="client/public"
SRC="$OUT/favicon.svg"

[[ -f $SRC ]] || { echo "missing $SRC" >&2; exit 1; }
command -v magick >/dev/null || { echo "ImageMagick (magick) is required" >&2; exit 1; }

# Chromium draws the SVG: ImageMagick's own SVG reader misplaces the rotated toes.
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
ROUNDED="$WORK/rounded.png"
SQUARE="$WORK/square.png" # square corners, for icons that the phone crops itself

(cd client && node - "../$SRC" "$ROUNDED" "$SQUARE") <<'JS'
const { chromium } = require("@playwright/test");
const { readFileSync } = require("node:fs");
const [src, rounded, square] = process.argv.slice(2);
const svg = readFileSync(src, "utf8");
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1024, height: 1024 } });
  // The paw stays within the middle 80% of the square, which is the maskable safe zone.
  for (const [drawing, path] of [[svg, rounded], [svg.replace(' rx="16"', ""), square]]) {
    await page.setContent(`<style>body{margin:0}svg{display:block;width:1024px;height:1024px}</style>${drawing}`);
    await page.screenshot({ path, omitBackground: true });
  }
  await browser.close();
})();
JS

render() { # master png, size, output
  magick "$1" -filter Lanczos -resize "${2}x${2}" -depth 8 -strip "$3"
}

render "$ROUNDED" 16 "$OUT/favicon-16x16.png"
render "$ROUNDED" 32 "$OUT/favicon-32x32.png"
render "$ROUNDED" 192 "$OUT/android-chrome-192x192.png"
render "$ROUNDED" 512 "$OUT/android-chrome-512x512.png"
render "$SQUARE" 180 "$OUT/apple-touch-icon.png"
render "$SQUARE" 512 "$OUT/maskable-icon-512x512.png"

# favicon.ico bundles three sizes; browsers pick the nearest.
magick "$ROUNDED" -filter Lanczos -define icon:auto-resize=48,32,16 -depth 8 -strip "$OUT/favicon.ico"

echo "wrote icons to $OUT:"; ls -1 "$OUT" | grep -E "favicon|icon"
