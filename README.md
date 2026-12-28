<div align="center">

<img src="icons/icon128.png" alt="XezChess" width="92" height="92" />

# XezChess

**Asisten Analisis Catur Lokal untuk `chess.com` — Stockfish 19 NNUE, 3.863 Pembukaan ECO, & Auto-Move Human-Like**

[![Release](https://img.shields.io/github/v/release/Xez0/XezChess?style=for-the-badge&color=ff6b3d&label=Rilis)](https://github.com/Xez0/XezChess/releases/latest)
[![Manifest V3](https://img.shields.io/badge/Chrome-Manifest%20V3-3fb5ff?style=for-the-badge&logo=googlechrome&logoColor=white)](manifest.json)
[![Stockfish 19](https://img.shields.io/badge/Engine-Stockfish%2019%20NNUE-34d399?style=for-the-badge)](engine/Copying.txt)
[![Bilingual](https://img.shields.io/badge/Bahasa-ID%20%7C%20EN-a78bfa?style=for-the-badge)](README.en.md)
[![License](https://img.shields.io/badge/Lisensi-MIT-f4f4f5?style=for-the-badge)](LICENSE)

[English](README.en.md) · **Bahasa Indonesia** · [Unduh Rilis Terbaru](https://github.com/Xez0/XezChess/releases/latest)

</div>

---

## ✨ Fitur Unggulan

<table>
<tr>
<td width="50%" valign="top">

### ⚡ Mesin Lokal 100% Offline
Menjalankan **Stockfish 19 NNUE (WebAssembly)** di dalam Blob Web Worker terisolasi tanpa server eksternal, lengkap dengan adaptasi waktu berbasis kompleksitas posisi & sisa jam papan.

### 🎨 10 Gaya Panah & Color Picker
Pilih dari **10 desain panah taktis** (Klasik, Ramping, Neon, Kapsul, Putus-putus, Hollow, Gradasi, Chevron, Laser Target, Tapered), jumlah otomatis `1–4`, serta **palet warna bebas**.

### 🎯 Ancaman & Motif Taktik
Menampilkan **panah ancaman lawan** (*ghost/dashed*), mendeteksi **Garpu (Fork)**, **Paku (Pin)**, **Tusuk Sate (Skewer)**, **Perwira Gratis**, langkah **Brilliant (`!!`)**, serta peringatan **Blunder / Kesalahan**.

</td>
<td width="50%" valign="top">

### 📖 3.863 Pembukaan ECO + 1.735 Book
Basis data pembukaan resmi offline (`lichess-org/chess-openings`) ditambah **1.735 posisi *weighted opening book* hingga 12 ply** dengan persistensi nama pembukaan sepanjang permainan.

### 📊 Evaluasi, PV & Salin FEN
Kartu evaluasi langsung menampilkan skor posisi, peluang **Menang / Seri / Kalah (WDL)**, estimasi **Akurasi (%)**, kelanjutan rencana **4 langkah (PV)**, dan tombol **Salin FEN** sekali klik.

### 🖱️ Human-Like (PC & Mobile)
Otomatis mendeteksi input **mouse** (laptop/PC) atau **sentuhan** (HP/tablet), memvariasikan gaya klik & seret kurva Bezier, serta menyesuaikan kecepatan saat jam kritis.

</td>
</tr>
</table>

---

## 🚀 Cara Pemasangan

### 💻 Laptop / PC (Chrome, Brave, Edge, Opera, Firefox)
1. Unduh **`XezChess-v1.0.0.zip`** di halaman [Releases](https://github.com/Xez0/XezChess/releases/latest), lalu **ekstrak** ke folder permanen (misal `Documents/XezChess`). *(Jangan hapus folder ini setelah dipasang).*
2. **Browser Chromium (Chrome / Brave / Edge / Opera):**
   - Buka `chrome://extensions` (`brave://extensions` / `edge://extensions`).
   - Aktifkan sakelar **Developer mode** (Mode pengembang) di pojok kanan atas.
   - Klik **Load unpacked** dan pilih folder `XezChess` hasil ekstrak *(pastikan di dalamnya langsung terlihat file `manifest.json`)*.
3. **Mozilla Firefox (Desktop ≥ 128):**
   - Buka `about:debugging#/runtime/this-firefox`.
   - Klik **Load Temporary Add-on…** dan pilih file `manifest.json` di dalam folder `XezChess` *(untuk pemasangan permanen tanpa tanda tangan AMO, gunakan Firefox Developer Edition / Nightly dengan `xpinstall.signatures.required = false`)*.
4. Klik ikon **Extensions / Puzzle (🧩)** di kanan atas browser → **Pin** **XezChess** agar mudah dibuka.
5. Buka `https://www.chess.com`, masuk ke permainan / bot / analisis, dan selesai!

> [!NOTE]
> Jika ada pembaruan versi, cukup timpa folder hasil ekstrak lalu klik tombol **Reload (↻)** di kartu XezChess pada `chrome://extensions` dan **F5** halaman `chess.com`.

### 📱 HP / Mobile (Android)
> [!IMPORTANT]
> Chrome bawaan Android dan browser iPhone/iOS **tidak mendukung** ekstensi Chrome MV3. Di Android, gunakan browser berbasis Chromium yang mendukung ekstensi desktop seperti **Kiwi Browser**, **Mises Browser**, atau **Lemur Browser**.

1. Pasang salah satu browser Android yang mendukung ekstensi Chrome MV3:

| Browser | Status | Link Resmi |
| :--- | :--- | :--- |
| **Lemur Browser** ⭐ | Aktif (`.zip` / Web Store) | [Google Play](https://play.google.com/store/apps/details?id=com.lemurbrowser.exts) |
| **Mises Browser** ⭐ | Aktif (`.zip` / MV3 penuh) | [GitHub](https://github.com/mises-id/mises-browser-core) |
| **Quetta Browser** ⭐ | Aktif (Web Store / Edge) | [Google Play](https://play.google.com/store/apps/details?id=net.quetta.browser) |
| **Ultimatum Browser** ⭐ | Open-source (WebExtensions) | [GitHub](https://github.com/gonzazoid/Ultimatum) |
| **Kiwi Browser** | Legacy / Archived (`.zip`) | [GitHub](https://github.com/kiwibrowser/src.next) |
| **Microsoft Edge** | Resmi (katalog ekstensi terbatas) | [Google Play](https://play.google.com/store/apps/details?id=com.microsoft.emmx) |
| **Edge Canary** | Eksperimental (`edge://flags` / `.crx`) | [Google Play](https://play.google.com/store/apps/details?id=com.microsoft.emmx.canary) |
| **Yandex Browser** | Terbatas (per versi) | [Google Play](https://play.google.com/store/apps/details?id=com.yandex.browser) · [GitHub](https://github.com/yandex/browser-extensions) |
| **Firefox Nightly** | Gecko MV3 (Custom Collection / Debug) | [Google Play](https://play.google.com/store/apps/details?id=org.mozilla.fenix) |
| **Firefox Android** | Gecko (butuh rilis tertandatangani AMO) | [Google Play](https://play.google.com/store/apps/details?id=org.mozilla.firefox) |

> *Catatan **Firefox Android**:* `manifest.json` sudah menyertakan `browser_specific_settings.gecko` (`>= 128.0`). Di HP, add-on yang belum ditandatangani AMO dapat dipasang lewat **Firefox Nightly** (*Settings → About Firefox Nightly* ketuk logo 5× → *Custom Add-on collection* / *Install extension from file*).

2. Unduh **`XezChess-v1.0.0.zip`** dari halaman [Releases](https://github.com/Xez0/XezChess/releases/latest) *(simpan di folder `Download`)*.
3. Buka menu browser (⋮) → pilih **Extensions** (Ekstensi).
4. Aktifkan **Developer mode** di bagian atas halaman Ekstensi.
5. Pilih **+(from .zip/.crx/.user.js)** lalu pilih langsung file **`XezChess-v1.0.0.zip`** *(atau ekstrak dulu lalu pilih folder lewat **Load** jika browser memintanya)*.
6. Buka `https://www.chess.com` di browser tersebut — XezChess otomatis aktif dan menyesuaikan input **sentuhan (touch)** secara otomatis. Untuk membuka panel pengaturannya, ketuk menu (⋮) → gulir ke bawah → ketuk **XezChess**.

### 🛠️ Untuk Developer (Git Clone)
```bash
git clone https://github.com/Xez0/XezChess.git
```
Lalu muat folder `XezChess` melalui **Load unpacked** di `chrome://extensions`.

---

## ⌨️ Pintasan Keyboard & Pengaturan

| Pintasan | Fungsi |
| :---: | :--- |
| <kbd>Alt</kbd> + <kbd>X</kbd> | Aktif / nonaktifkan panah saran |
| <kbd>Alt</kbd> + <kbd>A</kbd> | Aktif / nonaktifkan Auto jalan |

> [!TIP]
> Klik ikon **XezChess** di toolbar untuk mengatur kekuatan **Elo** (`1500` / `2000` / `2500` / `Max`), **Mode analisis** (`Cepat` / `Seimbang` / `Dalam`), bahasa (**Indonesia** / **English**), serta warna & gaya panah secara langsung.

---

<details>
<summary><b>🗂️ Arsitektur Berkas & Catatan Teknis</b></summary>

| Berkas / Folder | Peran |
| :--- | :--- |
| `manifest.json` | Konfigurasi Manifest V3, izin `storage`, dan `web_accessible_resources` |
| `src/config.js` | Pengaturan default & deteksi bahasa awal (`id` / `en`) |
| `src/openings.js` | Basis data offline 3.863 pembukaan ECO & 1.735 posisi *opening book* (12 ply) |
| `src/bridge.js` | Skrip *MAIN world* untuk sinkronisasi FEN/warna & simulasi input mouse/touch |
| `src/advisor.js` | Orkestrasi Stockfish WASM, analisis adaptif, detektor taktik/blunder, & render SVG |
| `src/overlay.css` | Gaya overlay papan dan penyesuaian tema gelap eval bar `chess.com` |
| `ui/` | Antarmuka panel popup gelap (`panel.html`, `panel.css`, `panel.js`, `hero.jpg`) |
| `_locales/` | Terjemahan metadata ekstensi (`id` dan `en`) |
| `icons/` | Ikon ekstensi (`16`, `48`, `128` px) |
| `engine/` | Biner lokal `stockfish.js` dan `stockfish.wasm` |
| `tests/advisor.test.js` | Pengujian unit lokal (`node tests/advisor.test.js`) |

- Ekstensi ini **tidak** menjalankan *background service worker* dan hanya aktif pada `https://www.chess.com/*`.
- Menggunakan **Stockfish WASM single-thread** agar stabil di semua lingkungan MV3 tanpa memerlukan header `COOP/COEP`.

</details>

---

## ⚖️ Lisensi & Fair Play

- **Lisensi:** Kode ekstensi XezChess berlisensi [MIT](LICENSE). Mesin Stockfish di folder `engine/` berlisensi GPLv3 ([engine/Copying.txt](engine/Copying.txt)).

> [!WARNING]
> **Fair Play:** Gunakan XezChess untuk belajar, analisis pasca-permainan, latihan taktik, atau bermain melawan bot/komputer. Menggunakan bantuan mesin pada pertandingan *live* atau *rated* melanggar ketentuan *Fair Play* `chess.com` dan dapat berujung pemblokiran akun. Risiko sepenuhnya ditanggung pengguna.
