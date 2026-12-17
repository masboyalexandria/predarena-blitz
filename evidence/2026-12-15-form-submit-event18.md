# Form submit event=18 — cek 15 Des 2026 ~18:05–18:07 WITA

URL: https://build.magicblock.app/?event=18&stage=blitz#submit
Metode: baca teks halaman + verifikasi browser live (read-only, tanpa login,
tanpa connect wallet, tanpa submit). Catatan: baca teks statis menampilkan
"No open events to submit to right now" — itu salinan belum termuat penuh;
tampilan live yang termuat penuh adalah yang berlaku di bawah.

## Yang terlihat (live)

- Judul halaman: "Solana Blitz · V11 · Play the Market · MagicBlock Build"
- Status: **TERBUKA** untuk submission. Kartu "Solana Blitz · V11 · Play the
  Market" dengan tombol "SUBMIT →", rentang "Dec 15, 2026 – Dec 22, 2026",
  hitung mundur berjalan (06d 23h 53m saat dicek), keterangan persis:
  "Submissions close Dec 22, 6:00 PM" (zona waktu tidak disebutkan di halaman;
  konsisten dengan deadline resmi 22 Des 18:00 WITA di PLAN §1a-bis).
- Langkah submit: "1 Purpose" (aktif) → "2 About you" → "3 Proof of Work" →
  "4 Boost" (langkah 2–4 nonaktif sebelum login).
- Gerbang masuk: tombol "Log in" (ikon Telegram). Klik kartu submit
  mengarahkan ke oauth.telegram.org "Telegram Authorization" —
  "Log in to build.magicblock.app using your Telegram account."
  Tidak dilanjutkan (read-only).
- "Show 1 more option" menampilkan kartu kedua "Forge · Epoch 03 · Mainnet"
  (18 Jan – 1 Feb 2027) — bukan lane kita.

## Belum terverifikasi (di balik login Telegram)

- Field wajib/opsional persis di langkah "2 About you", "3 Proof of Work",
  "4 Boost" — tidak ada label field yang terlihat sebelum login.
- Syarat video (format/durasi/host) — tidak ada keterangan video apa pun
  yang terlihat sebelum login.
- Syarat connect wallet / alamat penerima hadiah di langkah sesudah login —
  tidak ada tombol connect wallet yang terlihat sebelum login.

## Diff vs PLAN §1a-bis

1. Form **sudah terbuka** saat kickoff 15 Des 18:00 WITA (PLAN memperkirakan
   terbuka saat kickoff — terbukti benar; per 11 Des masih tertutup).
2. Gerbang submit adalah **login Telegram**, bukan connect wallet di muka.
   Pola v2 "alamat Solana yang terhubung = penerima hadiah" (PLAN §1b)
   belum terkonfirmasi untuk v11 — wajib diverifikasi sesudah login saat
   submit nanti (target 21 Des), sebelum mengisi apa pun.
3. Struktur 4 langkah (Purpose/About you/Proof of Work/Boost) baru diketahui
   sekarang; PLAN belum memuatnya.
4. Deadline konsisten: 22 Des 18:00 (WITA per Luma resmi).

## Tindak lanjut

- Saat sesi submit (target 21 Des): login Telegram Mas (satu langkah tangan
  Mas bila sesi belum ada), baca field persis + syarat video + mekanisme
  alamat penerima hadiah SEBELUM mengisi; wallet penerima hadiah tetap
  wallet Solana Mas Dbt6qfmRBYw5sX54UT5C4DwJyhA926weHjCWePQjWDKq.
- Video demo tetap disiapkan TTS/teks layar (tanpa suara Mas) apa pun
  syaratnya nanti.
