# skylens

Final logo and favicon assets for skylens.

## Ready-to-use files

| File | Format / dimensions | Use |
| --- | --- | --- |
| logo.svg | SVG, 1024 × 320 viewBox | Horizontal logo on a filled #05060a background |
| logo-light.svg | SVG, 1024 × 320 viewBox | Horizontal logo on white, with #0b1730 rings and lettering |
| logo-mark.svg | SVG, 512 × 512 viewBox | Standalone symbol, transparent outside the lens, for dark surfaces |
| favicon.svg | SVG, 32 × 32 viewBox | Simplified favicon, authored with whole-number geometry |
| favicon-16.png | PNG, 16 × 16 | Individually drawn small browser icon |
| favicon-32.png | PNG, 32 × 32 | Individually drawn browser icon |
| apple-touch-icon.png | PNG, 180 × 180 | Full symbol on a near-black rounded square |
| icon-512.png | PNG, 512 × 512 | Full symbol on a near-black rounded square |

## Design

The front-facing lens has concentric rings and a flat navy sky with three faint stars. A single orbit starts within the lens and exits through a small opening at the upper right. The glowing satellite lies at two-thirds of the measured curve length: its past is dashed and its future is solid. Four short aiming ticks include the longer red north tick. A short, slightly heavier upper-left arc supplies the glass glint without a gradient.

The wordmark uses Outfit Medium (500), native kerning, and 0.012 em extra tracking. The tiny blue accent sits in the bowl of the e. All lettering is converted to paths, so no font installation or network request is needed. The light version retains the navy sky; the narrow inset around that sky keeps both navy rings distinct on white.

## Exact authored palette

| Use | Hex |
| --- | --- |
| Night background | #05060a |
| Sky centre; light-version rings and wordmark | #0b1730 |
| Dark-version rings and wordmark; stars | #e8ecf4 |
| Satellite, orbit, and wordmark accent | #5cc8ff |
| North tick | #ff6b6b |
| Explicitly requested light background | #ffffff |

The optional yellow, violet, and green stars are omitted to keep the identity restrained. Opacity is limited to faint stars, the past orbit, and the satellite glow. Raster antialiasing naturally blends the exact authored colours at edges. There are no photographic elements, embedded raster images, or gradients in any SVG.

## Small-size and padding decisions

- The 16 px and 32 px icons each have their own geometry, stroke sizing, and blue point. They contain only the dark circular backing, one lens ring, a continuous orbit, and the satellite.
- The 16 px satellite has a 3 px diameter and a solid 2 × 2 exact-blue pixel core in the native export.
- The 180 px full icon is independently adjusted for its canvas, with stronger relative strokes and a larger relative satellite than the 512 px icon.
- The outermost orbit stroke retains approximately 12.4% clearance at 180 px and 12.0% at 512 px. The circular lens has more clearance.
- Rounded-square PNGs have transparent pixels outside the rounded background. The small PNGs have transparent corners outside their dark circles.

## Website setup

Place the favicon and icon files at the URLs used below, then include:

```html
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png">
<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16.png">
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
```

## Editable sources and font license

The sources folder includes separate SVG production drawings for the 16 px, 32 px, 180 px, and 512 px PNGs. The three main logos and the favicon SVG are already editable vector sources. Native Inkscape PNG exports were checked at the requested dimensions.

The Outfit font license is included in license/OFL-Outfit.txt. Font source: https://github.com/google/fonts/tree/main/ofl/outfit. The font file itself is not required or bundled.
