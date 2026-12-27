# XezChess

Extension Chrome (MV3) untuk chess.com: membaca posisi papan, menjalankan Stockfish 19 WASM secara lokal, menggambar 10 gaya panah taktis (1–4 panah), mendeteksi 3.863 pembukaan ECO, motif taktik (Fork/Pin/Skewer/Brilliant), akurasi live, dan auto-move human-like (mouse & sentuhan). Mendukung bahasa Indonesia dan Inggris.

Mesin di `engine/` adalah Stockfish 19 NNUE lite single-thread (`nmrugg/stockfish.js`), lisensi GPLv3 (`engine/Copying.txt`), terpisah dari lisensi MIT extension.

## Pasang

1. Buka `chrome://extensions`, nyalakan *Developer mode*.
2. *Load unpacked*, pilih folder ini.
3. Buka chess.com. Klik ikon XezChess untuk pengaturan, tekan **Alt+X** untuk nyala/mati panah, atau **Alt+A** untuk nyala/mati auto-move.

## Struktur

| File | Fungsi |
|---|---|
| `manifest.json` | Konfigurasi MV3, izin `storage`, dan `web_accessible_resources` |
| `defaults.js` | Pengaturan default & deteksi bahasa awal (`id`/`en`) |
| `eco.js` | Database offline 3.863 pembukaan ECO + 561 posisi opening book berbobot |
| `page.js` | Skrip MAIN world: sinkronisasi FEN/warna & simulasi input mouse/touch |
| `content.js` | Analisis Stockfish di Blob Worker, deteksi taktik/blunder, dan render panah |
| `content.css` | Gaya overlay papan (`xc-*`) dan restyle eval bar chess.com |
| `popup/` | Panel pengaturan UI gelap + live eval, akurasi, dan WDL |
| `_locales/` | Terjemahan deskripsi ekstensi (`id` & `en`) |
| `icons/` | Ikon Columbina (`16`/`48`/`128` px) |
| `engine/` | `stockfish.js` + `stockfish.wasm` (100% lokal tanpa kode remote) |

Tidak ada service worker yang berjalan di latar belakang. Content script hanya aktif di `https://www.chess.com/*`.

## Mode Analisis

`fast` (Depth 14, ~350 ms), `balanced` (Depth 22, ~1000 ms), `deep` (Depth 26, ~2500 ms), dengan adaptasi waktu otomatis untuk sisa jam papan, `SETTLE_MS` (300 ms), dan `PONDER_MS` (1400 ms).

## Batasan

- Cadangan DOM kehilangan hak rokade dan en passant jika `board.game` tidak tersedia.
- Hanya Stockfish single-thread (multi-thread butuh SharedArrayBuffer).

## Fair play

Pakai untuk analisis, latihan, dan lawan komputer. Bantuan mesin di game live atau rated melanggar aturan fair play chess.com dan bisa membuat akun diblokir. Risiko ada di pengguna.
