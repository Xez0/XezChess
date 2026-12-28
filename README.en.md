# XezChess

**English** · [Bahasa Indonesia](README.md)

A Manifest V3 Chrome extension for `chess.com` that brings local **Stockfish 19 NNUE (WebAssembly)** analysis directly into your browser—featuring 10 tactical arrow styles, 3,863 offline ECO openings, tactical motif detection, live game accuracy, and human-like auto-move for both desktop and touch devices.

---

## Key Features

- **100% Local Offline Engine** — Runs Stockfish 19 WASM inside an isolated Blob Web Worker with zero external API calls.
- **10 Arrow Styles & Adaptive Count** — Choose from 10 distinct arrow designs (Sharp Classic, Slim, Neon Glow, Pill, Dashed, Hollow, Faded Tail, Chevron, Laser Target, Tapered) with dynamic `1–4` or manual `1–4` arrow limits.
- **Opponent Threat Arrow** — Displays the opponent's strongest reply in a distinct translucent/dashed crimson style so it never blends into your move hints.
- **3,863 ECO Openings + Opening Book** — Identifies thousands of official opening lines offline and supports optional weighted opening-book variety (561 early positions).
- **Tactical Motif & Live Accuracy** — Detects **Fork**, **Pin**, **Skewer**, **Brilliant (`!!`)** sacrifices, **Blunder/Mistake** alerts, plus real-time **Accuracy (%)** and Win/Draw/Loss (WDL) bars in the popup card.
- **Human-Like Auto-Move (Desktop & Mobile)** — Automatically detects **mouse** (PC/laptop) vs **touch** (phone/tablet) environments, mixes click-to-move and curved Bezier drags, adapts speed when low on clock time, and clicks pawn promotions naturally.
- **Strength & Tempo Controls** — Configurable **Elo** limits (`1500`, `2000`, `2500`, `Max`), analysis presets (**Fast** Depth 14, **Balanced** Depth 22, **Deep** Depth 26), background **Ponder**, and built-in **English / Indonesian** UI switching.

---

## Installation

1. Clone or download this repository:
   ```bash
   git clone https://github.com/Xez0/XezChess.git
   ```
2. Open `chrome://extensions` in your Chromium-based browser and enable **Developer mode**.
3. Click **Load unpacked** and select the `XezChess` folder.
4. Open `chess.com` and enter a game, bot match, puzzle, or analysis board.

---

## Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `Alt + X` | Toggle hint arrows |
| `Alt + A` | Toggle Auto move |

---

## Project Structure

| File / Folder | Responsibility |
|---|---|
| `manifest.json` | Manifest V3 config, `storage` permission, and `web_accessible_resources` |
| `src/config.js` | Default settings and browser language detection (`id` / `en`) |
| `src/openings.js` | Offline database of 3,863 ECO openings and 561 weighted book positions |
| `src/bridge.js` | MAIN-world script for FEN/color sync and human-like mouse/touch input simulation |
| `src/advisor.js` | Stockfish WASM worker orchestration, adaptive search, tactic/blunder detection, and SVG rendering |
| `src/overlay.css` | Board overlay styles and dark-theme eval bar restyling |
| `ui/` | Dark popup panel (`panel.html`, `panel.css`, `panel.js`, `hero.jpg`), SVG previews, and language switcher |
| `_locales/` | Extension metadata localization (`id` and `en`) |
| `icons/` | Extension icons (`16`, `48`, `128` px) |
| `engine/` | Bundled `stockfish.js` and `stockfish.wasm` binaries |
| `tests/advisor.test.js` | Local unit test suite (`node tests/advisor.test.js`) |

No persistent background service worker is used; scripts are injected solely on `https://www.chess.com/*`.

---

## Technical Notes & License

- **DOM fallback limit:** If the board's internal game object is unavailable, FEN reconstruction from DOM nodes remains active without castling or *en passant* rights.
- **Single-threaded WASM:** Uses single-threaded Stockfish WASM for universal MV3 stability without requiring `Cross-Origin-Embedder-Policy` headers on host pages.
- **License:** XezChess extension code is licensed under [MIT](LICENSE). The bundled Stockfish engine in `engine/` is licensed under GPLv3 ([engine/Copying.txt](engine/Copying.txt)).

## Fair Play

Use XezChess strictly for study, post-game analysis, puzzles, or playing against computer bots. Using engine assistance in live or rated games violates `chess.com` Fair Play policies and may result in account suspension. Use at your own risk.
