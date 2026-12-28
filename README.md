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
- **Give Up & Solution Reveal:** Reveal a valid serpentine solution order on the canvas at any time, or re-deal the heap to try again.

## Controls

| Action | Touch (Mobile) | Mouse / Keyboard (Desktop) |
| :--- | :--- | :--- |
| **Move Tile / String** | Tap & drag | Click & drag |
| **Rotate 90°** | Single tap or **Rotate 90°** button | Click, Right-click, `R`, or **Rotate 90°** button |
| **Snap / Link** | Drag matching open ends close & release | Drag matching open ends close & release |
| **De-link** | Toggle **De-link** → tap linked tile | Toggle **De-link** (or hold `X`) → click linked tile |
| **Pan Canvas** | Drag empty space / two-finger drag | Drag empty space / middle-drag / `Space` + drag |
| **Zoom Canvas** | Pinch | Mouse wheel |
| **Undo / Center** | Bottom pill bar buttons | `Ctrl/Cmd + Z` / `C` |

## Architecture

Zero-dependency static web app:

- `index.html` — Layout, minimalist HUD, and modals
- `style.css` — Light (`#EFECE6`) and Dark (`#1E1F24`) themes, responsive glassmorphic controls
- `script.js` — HTML5 Canvas renderer, level generator, heap physics, magnetic snap solver, BFS de-link graph splitter, and Web Audio API sound effects

## Running Locally

Open `index.html` directly in any modern browser, or serve the directory with any static server:

```bash
python3 -m http.server 8000
```
