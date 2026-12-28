<div align="center">

<img src="icons/icon128.png" alt="XezChess" width="92" height="92" />

# XezChess

**Local Chess Analysis Assistant for `chess.com` — Stockfish 19 NNUE, 3,863 ECO Openings, & Human-Like Auto-Move**

[![Release](https://img.shields.io/github/v/release/Xez0/XezChess?style=for-the-badge&color=ff6b3d&label=Release)](https://github.com/Xez0/XezChess/releases/latest)
[![Manifest V3](https://img.shields.io/badge/Chrome-Manifest%20V3-3fb5ff?style=for-the-badge&logo=googlechrome&logoColor=white)](manifest.json)
[![Stockfish 19](https://img.shields.io/badge/Engine-Stockfish%2019%20NNUE-34d399?style=for-the-badge)](engine/Copying.txt)
[![Bilingual](https://img.shields.io/badge/Language-EN%20%7C%20ID-a78bfa?style=for-the-badge)](README.md)
[![License](https://img.shields.io/badge/License-MIT-f4f4f5?style=for-the-badge)](LICENSE)

**English** · [Bahasa Indonesia](README.md) · [Download Latest Release](https://github.com/Xez0/XezChess/releases/latest)

</div>

---

## ✨ Key Features

<table>
<tr>
<td width="50%" valign="top">

### ⚡ 100% Offline Local Engine
Runs **Stockfish 19 NNUE (WebAssembly)** inside an isolated Blob Web Worker with zero external API calls, adapting search time to board complexity and clock pressure.

### 🎨 10 Arrow Styles & Color Picker
Choose from **10 tactical arrow designs** (Classic, Slim, Neon, Pill, Dashed, Hollow, Faded Tail, Chevron, Laser Target, Tapered), dynamic `1–4` arrows, and a **custom color palette**.

### 🎯 Threat & Tactical Motifs
Displays the **opponent's best threat** in a distinct crimson ghost/dashed style, and detects **Forks**, **Pins**, **Skewers**, **Free pieces**, **Brilliant (`!!`)** sacrifices, and **Blunder / Mistake** alerts.

</td>
<td width="50%" valign="top">

### 📖 3,863 ECO Openings + 1,735 Book
Built-in offline opening database (`lichess-org/chess-openings`) paired with a **1,735-position weighted opening book (up to 12 plies)** and persistent opening tracking throughout the game.

### 📊 Live Eval, PV & Copy FEN
Live popup card displays position evaluation, **Win / Draw / Loss (WDL)** bars, real-time **Accuracy (%)**, a **4-move continuation (PV)**, and one-click **Copy FEN**.

### 🖱️ Human-Like (Desktop & Mobile)
Automatically detects **mouse** (PC/laptop) vs **touch** (phone/tablet) input, mixes click-to-move with curved Bezier drags, and speeds up naturally under low clock time.

</td>
</tr>
</table>

---

## 🚀 Installation

### 💻 Desktop / Laptop (Chrome, Brave, Edge, Opera, Firefox)
1. Download **`XezChess-v1.0.0.zip`** from the [Releases](https://github.com/Xez0/XezChess/releases/latest) page and **extract** it into a permanent folder (e.g., `Documents/XezChess`). *(Do not delete this folder after installing).*
2. **Chromium Browsers (Chrome / Brave / Edge / Opera):**
   - Open `chrome://extensions` (`brave://extensions` / `edge://extensions`).
   - Turn on **Developer mode** in the top-right corner.
   - Click **Load unpacked** and select the extracted `XezChess` folder *(containing `manifest.json`)*.
3. **Mozilla Firefox (Desktop ≥ 128):**
   - Open `about:debugging#/runtime/this-firefox`.
   - Click **Load Temporary Add-on…** and select `manifest.json` inside the `XezChess` folder *(for permanent unsigned installs, use Firefox Developer Edition / Nightly with `xpinstall.signatures.required = false`)*.
4. Click the **Extensions (🧩)** icon in the toolbar and **Pin** **XezChess** for quick access.
5. Open `https://www.chess.com` and enter a match, bot game, or analysis board.

> [!NOTE]
> When updating to a newer version, replace the extracted files, click **Reload (↻)** on the XezChess card in `chrome://extensions`, and refresh (`F5`) `chess.com`.

### 📱 Mobile (Android)
> [!IMPORTANT]
> Stock Chrome on Android and iOS browsers **do not support** Chrome MV3 extensions. On Android, use a Chromium browser with extension support such as **Kiwi Browser**, **Mises Browser**, or **Lemur Browser**.

1. Install one of the Android browsers that support Chrome MV3 extensions:

| Browser | Status | Official Link |
| :--- | :--- | :--- |
| **Lemur Browser** ⭐ | Active (`.zip` / Web Store) | [Google Play](https://play.google.com/store/apps/details?id=com.lemurbrowser.exts) |
| **Mises Browser** ⭐ | Active (`.zip` / Full MV3) | [GitHub](https://github.com/mises-id/mises-browser-core) |
| **Quetta Browser** ⭐ | Active (Web Store / Edge) | [Google Play](https://play.google.com/store/apps/details?id=net.quetta.browser) |
| **Ultimatum Browser** ⭐ | Open-source (WebExtensions) | [GitHub](https://github.com/gonzazoid/Ultimatum) |
| **Kiwi Browser** | Legacy / Archived (`.zip`) | [GitHub](https://github.com/kiwibrowser/src.next) |
| **Microsoft Edge** | Official (curated extension catalog) | [Google Play](https://play.google.com/store/apps/details?id=com.microsoft.emmx) |
| **Edge Canary** | Experimental (`edge://flags` / `.crx`) | [Google Play](https://play.google.com/store/apps/details?id=com.microsoft.emmx.canary) |
| **Yandex Browser** | Limited (build-dependent) | [Google Play](https://play.google.com/store/apps/details?id=com.yandex.browser) · [GitHub](https://github.com/yandex/browser-extensions) |
| **Firefox Nightly** | Gecko MV3 (Custom Collection / Debug) | [Google Play](https://play.google.com/store/apps/details?id=org.mozilla.fenix) |
| **Firefox Android** | Gecko (requires AMO-signed `.xpi`) | [Google Play](https://play.google.com/store/apps/details?id=org.mozilla.firefox) |

> *Note on **Firefox Android**:* `manifest.json` includes `browser_specific_settings.gecko` (`>= 128.0`). On mobile, unsigned add-ons can be sideloaded via **Firefox Nightly** (*Settings → About Firefox Nightly* tap logo 5× → *Custom Add-on collection* / *Install extension from file*).

2. Download **`XezChess-v1.0.0.zip`** from the [Releases](https://github.com/Xez0/XezChess/releases/latest) page *(saved in your `Downloads` folder)*.
3. Open the browser menu (⋮) → **Extensions**.
4. Enable **Developer mode** at the top of the Extensions page.
5. Tap **+(from .zip/.crx/.user.js)** and select **`XezChess-v1.0.0.zip`** directly *(or extract first and use **Load** if required by your browser)*.
6. Open `https://www.chess.com` in that browser — XezChess automatically switches to **touch input** mode. To open the settings panel, tap the browser menu (⋮), scroll down, and tap **XezChess**.

### 🛠️ For Developers (Git Clone)
```bash
git clone https://github.com/Xez0/XezChess.git
```
Then load the `XezChess` folder via **Load unpacked** in `chrome://extensions`.

---

## ⌨️ Keyboard Shortcuts & Controls

| Shortcut | Action |
| :---: | :--- |
| <kbd>Alt</kbd> + <kbd>X</kbd> | Toggle hint arrows |
| <kbd>Alt</kbd> + <kbd>A</kbd> | Toggle Auto move |

> [!TIP]
> Click the **XezChess** toolbar icon anytime to configure **Elo strength** (`1500` / `2000` / `2500` / `Max`), **Analysis mode** (`Fast` / `Balanced` / `Deep`), UI language (**English** / **Indonesia**), and arrow styles/colors live.

---

<details>
<summary><b>🗂️ Project Structure & Technical Notes</b></summary>

| File / Folder | Responsibility |
| :--- | :--- |
| `manifest.json` | Manifest V3 config, `storage` permission, and `web_accessible_resources` |
| `src/config.js` | Default settings and browser language detection (`id` / `en`) |
| `src/openings.js` | Offline database of 3,863 ECO openings and 1,735 weighted book positions (12 plies) |
| `src/bridge.js` | MAIN-world script for FEN/color sync and human-like mouse/touch simulation |
| `src/advisor.js` | Stockfish WASM orchestration, adaptive search, tactic/blunder detection, & SVG rendering |
| `src/overlay.css` | Board overlay styles and dark-theme eval bar restyling |
| `ui/` | Dark popup panel (`panel.html`, `panel.css`, `panel.js`, `hero.jpg`) |
| `_locales/` | Extension metadata localization (`id` and `en`) |
| `icons/` | Extension icons (`16`, `48`, `128` px) |
| `engine/` | Bundled `stockfish.js` and `stockfish.wasm` binaries |
| `tests/advisor.test.js` | Local unit test suite (`node tests/advisor.test.js`) |

- No persistent background service worker is used; scripts only run on `https://www.chess.com/*`.
- Uses **single-threaded Stockfish WASM** for universal MV3 stability without requiring `COOP/COEP` headers.

</details>

---

## ⚖️ License & Fair Play

- **License:** XezChess extension code is licensed under [MIT](LICENSE). The bundled Stockfish engine in `engine/` is licensed under GPLv3 ([engine/Copying.txt](engine/Copying.txt)).

> [!WARNING]
> **Fair Play:** Use XezChess strictly for study, post-game analysis, tactical training, or bot matches. Using engine assistance in live or rated games violates `chess.com` Fair Play policies and may result in account suspension. Use at your own risk.
