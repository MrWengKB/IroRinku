# IroRinku (色リンク)

A minimalist, tactile color-matching domino puzzle sandbox for desktop and mobile browsers.

**Live:** https://irorinku.mrwengkb.com

## Overview

Pull elongated dual-color tiles dealt one by one from the bottom tray, rotate them in strict 90° increments, and snap matching colors together into a single, non-branching chain—or park unlinked tiles anywhere on the canvas for later. Shape your linked string freely across an open canvas—lines, C-shapes, zigzags, spirals, or frames—until every tile is connected.

## Gameplay & Mechanics

- **Progressive Levels (`N + 3` tiles):** Level 1 starts with 4 tiles, Level 2 with 5, scaling upward with no hard cap.
- **One-by-One Tile Dealing:** Tiles are dealt one at a time into the bottom staging tray. Link the tile to an open end or drag it onto the canvas to park it for later—the next tile appears automatically, or tap **Next** (`D`) at any time.
- **10-Color Palette:** Red, Orange, Yellow, Green, Blue, Violet, Black, White, Pink, and Teal.
- **2.5:1 Tile Geometry:** Elongated `125 × 50` dual-color dominoes leave clean breathing room between parallel rows on turns and zigzags.
- **Magnetic Non-Branching Snapping:** Matching free ends snap magnetically (straight or 90° flush L-corners) with a pulsing preview halo. Each tile end holds at most one connection.
- **Rigid String Movement:** Dragging any tile in a linked chain moves the entire string together; bringing matching open ends of two strings together merges them.
- **De-link Tool:** Toggle **De-link** (or hold `X`) and click/tap any linked tile to disconnect it and split the chain so you can reroute around dead ends.
- **Give Up & Solution Reveal:** Reveal a valid serpentine solution order on the canvas at any time, or re-deal the deck to try again.

## Controls

| Action | Touch (Mobile) | Mouse / Keyboard (Desktop) |
| :--- | :--- | :--- |
| **Deal Next Tile** | Drag current tile off tray or tap **Next** | Drag current tile off tray, click **Next**, or press `D` |
| **Move Tile / String** | Tap & drag | Click & drag |
| **Rotate 90°** | Single tap or **Rotate 90°** button | Click, Right-click, `R`, or **Rotate 90°** button |
| **Snap / Link** | Drag matching open ends close & release | Drag matching open ends close & release |
| **De-link** | Toggle **De-link** → tap linked tile | Toggle **De-link** (or hold `X`) → click linked tile |
| **Pan Canvas** | Drag empty space / two-finger drag | Drag empty space / middle-drag / `Space` + drag |
| **Zoom Canvas** | Pinch | Mouse wheel |
| **Undo / Shuffle / Center** | Bottom pill bar buttons | `Ctrl/Cmd + Z` / **Shuffle** / `C` |

## Architecture

Zero-dependency static web app:

- `index.html` — Layout, minimalist HUD, modals, PWA manifest, and favicon links
- `style.css` — Light (`#EFECE6`) and Dark (`#1E1F24`) themes, responsive glassmorphic controls
- `script.js` — On-demand HTML5 Canvas renderer with cached shadow sprites, level generator, one-by-one deck dealing, magnetic snap solver, BFS de-link graph splitter, Web Audio API sound effects, and service worker registration
- `manifest.webmanifest` / `sw.js` — Installable PWA manifest and offline-capable service worker
- `favicon.svg` / `favicon.png` / `favicon.ico` / `icon-*.png` — 45° Violet & Pink tile icons on a Teal background (including 192×192, 512×512, and maskable PWA icons)

## Running Locally

Open `index.html` directly in any modern browser, or serve the directory with any static server:

```bash
python3 -m http.server 8000
```
