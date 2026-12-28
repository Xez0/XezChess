# XezChess

[English](README.en.md) · **Bahasa Indonesia**

Ekstensi Chrome (Manifest V3) untuk `chess.com` yang menghadirkan asisten analisis catur lokal berbasis **Stockfish 19 NNUE (WebAssembly)** langsung di peramban—lengkap dengan 10 gaya panah taktis, deteksi 3.863 pembukaan ECO, pengenalan motif taktik, akurasi permainan langsung, dan auto-move bergaya manusia untuk desktop maupun perangkat sentuh.

---

## Fitur Utama

- **Mesin Lokal 100% Offline** — Menjalankan Stockfish 19 WASM di dalam Blob Web Worker terisolasi tanpa mengirim data ke server luar.
- **10 Gaya Panah & Jumlah Adaptif** — Pilih 10 desain panah (Klasik Tajam, Ramping, Neon Glow, Kapsul, Putus-putus, Hollow, Gradasi, Chevron, Laser Target, Tapered) dengan jumlah otomatis `1–4` atau batas manual `1–4`.
- **Panah Ancaman Lawan** — Menampilkan balasan terbaik lawan dengan gaya *ghost/putus-putus* merah agar langsung terbedakan dari panah saran utama.
- **3.863 Pembukaan ECO + Opening Book** — Mengenali ribuan variasi pembukaan resmi secara offline serta opsi variasi *weighted opening book* (561 posisi awal).
- **Detektor Taktik & Akurasi Langsung** — Mendeteksi motif **Garpu (Fork)**, **Paku (Pin)**, **Tusuk Sate (Skewer)**, langkah pengorbanan **Brilliant (`!!`)**, peringatan **Blunder/Kesalahan**, serta estimasi **Akurasi (%)** dan peluang Menang/Seri/Kalah (WDL) di kartu live popup.
- **Auto-Move Human-Like (PC & Mobile)** — Otomatis mendeteksi input **mouse** (laptop/PC) atau **sentuhan** (HP/tablet), memvariasikan gaya klik-dan-tarik berlintasan lengkung Bezier, menyesuaikan kecepatan berdasarkan sisa jam papan, dan menangani promosi pion secara natural.
- **Kontrol Kekuatan & Tempo** — Pilihan kekuatan **Elo** (`1500`, `2000`, `2500`, `Max`), mode analisis (**Cepat** Depth 14, **Seimbang** Depth 22, **Dalam** Depth 26), *Pre-analisis (Ponder)*, serta dukungan **2 bahasa (Indonesia / English)**.

---

## Cara Pemasangan

1. Unduh atau clone repositori ini:
   ```bash
   git clone https://github.com/Xez0/XezChess.git
   ```
2. Buka `chrome://extensions` di browser berbasis Chromium, lalu aktifkan **Developer mode**.
3. Klik **Load unpacked** dan pilih folder `XezChess`.
4. Buka `chess.com` dan mulai permainan atau papan analisis.

---

## Pintasan Keyboard

| Pintasan | Fungsi |
|---|---|
| `Alt + X` | Aktif / nonaktifkan saran panah |
| `Alt + A` | Aktif / nonaktifkan Auto jalan |

---

## Arsitektur Berkas

| Berkas / Folder | Peran |
|---|---|
| `manifest.json` | Konfigurasi Manifest V3, izin `storage`, dan `web_accessible_resources` |
| `src/config.js` | Nilai awal pengaturan dan deteksi bahasa browser (`id` / `en`) |
| `src/openings.js` | Basis data offline 3.863 pembukaan ECO dan 561 posisi *opening book* |
| `src/bridge.js` | Skrip *MAIN world* untuk sinkronisasi FEN/warna dan simulasi input mouse/touch |
| `src/advisor.js` | Orkestrasi Stockfish WASM, analisis adaptif, detektor taktik/blunder, dan render SVG |
| `src/overlay.css` | Gaya overlay papan dan penyesuaian tema gelap eval bar `chess.com` |
| `ui/` | Antarmuka panel popup gelap (`panel.html`, `panel.css`, `panel.js`, `hero.jpg`) |
| `_locales/` | Terjemahan metadata ekstensi (`id` dan `en`) |
| `icons/` | Aset ikon ekstensi (`16`, `48`, `128` px) |
| `engine/` | Biner lokal `stockfish.js` dan `stockfish.wasm` |
| `tests/advisor.test.js` | Pengujian unit lokal (`node tests/advisor.test.js`) |

Ekstensi ini tidak menggunakan *background service worker* yang berjalan terus-menerus dan hanya aktif pada domain `https://www.chess.com/*`.

---

## Catatan Teknis & Lisensi

- **Batasan cadangan DOM:** Jika objek internal papan tidak tersedia, pembacaan FEN dari DOM tetap berjalan tanpa hak rokade dan *en passant*.
- **Single-thread WASM:** Menggunakan Stockfish WASM single-thread agar stabil di semua lingkungan MV3 tanpa memerlukan header `Cross-Origin-Embedder-Policy` pada situs target.
- **Lisensi:** Kode ekstensi XezChess berlisensi [MIT](LICENSE). Mesin Stockfish di folder `engine/` berlisensi GPLv3 ([engine/Copying.txt](engine/Copying.txt)).

## Fair Play

Gunakan XezChess untuk pembelajaran, analisis pasca-permainan, atau bermain melawan komputer/bot. Menggunakan bantuan mesin pada pertandingan *live* atau *rated* melanggar ketentuan *Fair Play* `chess.com` dan berisiko pemblokiran akun. Segala risiko penggunaan ditanggung oleh pengguna.
