# XezChess

Extension Chrome (MV3) untuk chess.com: membaca posisi papan, menjalankan Stockfish (WASM) secara lokal, lalu menggambar panah langkah terbaik, persentase menang, dan HUD evaluasi.

Mesin di `engine/` adalah Stockfish 19 NNUE lite single-thread (nmrugg/stockfish.js), lisensi GPLv3 (`engine/Copying.txt`), terpisah dari lisensi MIT extension.

## Pasang

1. Buka `chrome://extensions`, nyalakan *Developer mode*.
2. *Load unpacked*, pilih folder ini.
3. Buka chess.com. Klik ikon XezChess untuk pengaturan, atau tekan **Alt+X** untuk nyala/mati.

## Struktur

| File | Fungsi |
|---|---|
| `content.js` | Baca FEN (`board.game.getFEN`, cadangan dari DOM), jalankan mesin di Blob Worker, gambar panah dan eval bar |
| `content.css` | Gaya overlay (`xc-*`) |
| `popup/` | Panel pengaturan di ikon toolbar |
| `icons/` | Ikon lingkaran Columbina (`16`/`48`/`128` px) |
| `engine/` | `stockfish.js` + `stockfish.wasm` (tanpa kode remote) |

Tidak ada service worker. Content script tidak bisa membuat Worker dari URL `chrome-extension://`, jadi file mesin diambil sebagai data, JS-nya dimasukkan ke Blob, dan wasm dikirim lewat pesan.

## Setelan

Konstanta di atas `content.js`: `DEPTH` (20), `MOVETIME` (800 ms), `MULTIPV` (5), `SETTLE_MS` (300), `WATCHDOG_MS` (9000).

## Batasan

- Cadangan DOM kehilangan hak rokade dan en passant.
- Hanya Stockfish single-thread (multi-thread butuh SharedArrayBuffer).

## Fair play

Pakai untuk analisis, latihan, dan lawan komputer. Bantuan mesin di game live atau rated melanggar aturan fair play chess.com dan bisa membuat akun diblokir. Risiko ada di pengguna.
