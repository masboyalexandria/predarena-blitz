# Spike Oracle MagicBlock (Pyth Lazer di ER) — hasil verifikasi read-only

Tanggal: 11 Des 2026, ~03:40–03:45 WITA. Metode: baca docs resmi
(docs.magicblock.gg/pages/tools/oracle/introduction + /implementation,
diperbarui 19 Nov 2026) lalu verifikasi akun devnet nyata via JSON-RPC
`getAccountInfo` ke https://devnet.magicblock.app (ER) dan
https://api.devnet.solana.com (base layer). **Tidak ada transaksi dikirim.**

## Kesimpulan

Layout akun oracle **terverifikasi penuh** di devnet ER. Settlement harga
Candle Clash bisa memakai akun oracle MagicBlock langsung (jalur utama
PLAN §3c.4) — cadangan keeper-posted Pyth tidak diperlukan kecuali feed
mati saat build. Syarat kritisnya: **harga hanya hidup di dalam ER**;
salinan base-layer terdelegasi dan basi, jadi `lock_round`/`settle_round`
yang membaca harga wajib berjalan sebagai instruksi terdelegasi di ER
(sesuai desain: Round terdelegasi selama ronde berjalan).

## Program dan derivasi akun

- Program oracle (owner akun feed di ER):
  `PriCems5tHihc6UDXDjzjeawomAwBduWMGAi8ZUjppd`
- Akun feed = PDA program di atas, seeds:
  `["price_feed", "pyth-lazer", "<pyth_lazer_id desimal>"]`
- Daftar feed resmi: `pyth_lazer_list.json` di repo
  `magicblock-labs/real-time-pricing-oracle` (GitHub).
- Derivasi lokal (web3.js `findProgramAddressSync`) cocok persis dengan
  alamat contoh di docs untuk SOL/USD → metode derivasi terverifikasi.

| Feed | pyth_lazer_id | Eksponen (daftar resmi) | Alamat PDA feed | Bump |
|---|---|---|---|---|
| BTC/USD | 1 | −8 | `71wtTRDY8Gxgw56bXFt2oc6qeAbTxzStdNiC425Z51sr` | 254 |
| ETH/USD | 2 | −8 | `5vaYr1hpv8yrSpu8w3K95x22byYxUJCCNCSYJtqVWPvG` | 254 |
| SOL/USD | 6 | −8 | `ENYwebBThHzmzwPLAQvCucUTsjyfBSZdD9ViXksS4jPu` | 252 |
| USDC/USD | 7 | −8 | `Ekug3x6hs37Mf4XKCDptvRVCSCjJCAD7LKmKQXBAa541` | 254 |

Ketiganya (BTC/ETH/SOL) `min_channel: fixed_rate@50ms`, `state: stable`.

## Layout akun (134 byte, layout field sama dengan Pyth `PriceUpdateV2`)

Terverifikasi byte-per-byte dari akun devnet nyata:

| Offset | Field | Tipe | Nilai teramati (SOL/USD, ER) |
|---|---|---|---|
| 0..8 | discriminator (milik program oracle, bukan Pyth receiver) | [u8;8] | `eaa10e24acef0fe8` |
| 8..40 | write_authority | Pubkey | nol semua |
| 40 | verification_level (borsh enum) | u8 | `1` (= Full) |
| 41..73 | feed_id (berisi alamat akun feed itu sendiri) | [u8;32] | `c6ad3e84…6e8420` = bytes `ENYwebB…` |
| **73..81** | **price** | **i64 LE** | `5919085866` → $59,19085866 (×10⁻⁸) |
| 81..89 | conf | u64 LE | `0` (tidak diisi pusher) |
| 89..93 | exponent field akun | i32 LE | `+8` — **JANGAN dipakai** (docs: selalu +8, bukan skala harga; pakai eksponen daftar resmi −8) |
| **93..101** | **publish_time** | **i64 LE (unix detik)** | segar (umur 0–1 dtk saat dibaca) |
| 101..109 | prev_publish_time | i64 LE | sama dengan publish_time |
| 109..117 | ema_price | i64 LE | `0` (tidak diisi) |
| 117..125 | ema_conf | u64 LE | `0` (tidak diisi) |
| 125..133 | posted_slot | u64 LE | slot ER, maju ~140 slot/1,2 dtk (≈8–10 ms/slot) |
| 133 | padding | u8 | `0` |

Cara membaca harga SOL/USDC (TS): `getBigInt64(73, true) × 10^(−8)`.
Di program Anchor: `PriceUpdateV2::try_deserialize_unchecked` dari
`pyth-solana-receiver-sdk`, **tanpa** `Account<'info, PriceUpdateV2>`
(Anchor akan menolak: owner bukan Pyth receiver → error 3007). Program
wajib cek sendiri: kunci akun == PDA feed yang di-pin, owner ==
`PriCems5tHihc6UDXDjzjeawomAwBduWMGAi8ZUjppd`, price > 0, dan kesegaran
via `publish_time` (docs menyarankan `get_price_no_older_than` dengan
feed_id = bytes alamat akun feed). Peringatan docs: jangan percaya
`VerificationLevel::Full` saja — akun feed baru bisa dibuat siapa pun
dengan harga 0; pin alamat + cek owner + price>0 + freshness.

## Bukti live (11 Des 2026 ~03:40 WITA, ER devnet)

| Feed | price mentah (i64@73) | USD (×10⁻⁸) | publish_time | Umur |
|---|---|---|---|---|
| BTC/USD | 4737115293806 | 47.371,15293806 | 1796931615 | ≤1 dtk |
| ETH/USD | 146870058926 | 1.468,70058926 | 1796931616 | ≤1 dtk |
| SOL/USD | 5918028512 | 59,18028512 | 1796931616 | ≤1 dtk |
| USDC/USD | 99986140 | 0,99986140 | 1796931616 | ≤1 dtk |

- Sampling SOL/USD 5× selang ~1,2 dtk: harga bergerak
  (59,17927299 → 59,17862980 → 59,18018540 → 59,18000000 → 59,17862980),
  publish_time maju tiap baca, posted_slot maju 1295524509 → 1295525079.
  Feed benar-benar hidup, bukan snapshot beku.
- Sanity: USDC/USD = 0,99986 ≈ peg $1 → skala eksponen −8 benar.
- Cross-check Pyth Hermes dicoba dan ditolak (`unauthorized` dari
  endpoint Hermes) — tidak dipakai; sanity USDC + konsistensi antar-feed
  menjadi jangkar. Bila perlu cross-check eksternal saat build, pakai
  sumber publik lain (mis. CoinGecko) hanya sebagai sanity, bukan sumber
  settlement.

## Base layer vs ER (penting untuk desain)

Akun SOL/USD yang sama di base-layer devnet
(api.devnet.solana.com): owner =
`DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh` (delegation program →
akun sedang **terdelegasi**), price = 0, publish_time = 1745852560
(28 Apr 2025) — basi total. Sesuai docs: "Read feeds from an Ephemeral
Rollup endpoint… Their base-layer copies are not updated."

Konsekuensi desain Candle Clash:

1. Instruksi yang membaca harga (`lock_round` mencatat harga awal,
   `settle_round` membaca harga akhir) **wajib dieksekusi di ER** selagi
   Round terdelegasi — sudah sesuai desain PLAN §3c (taruhan + settlement
   di ER, commit/undelegate sesudahnya).
2. Akun feed diteruskan sebagai `AccountInfo` (bukan `Account<PriceUpdateV2>`)
   dengan cek kunci+owner manual seperti contoh resmi docs.
3. Aturan kesegaran di program: tolak harga dengan umur > ambang
   (mis. 5 dtk untuk ronde 90 dtk; docs contoh memakai 60 dtk) dan tolak
   price ≤ 0. Bila feed basi saat settle → ronde masuk jalur refund
   (sudah ada di desain: refund_round), jangan settle dengan harga basi.
4. Strike dicatat dari pembacaan oracle yang sama pada `lock_round`
   (publish_time tersimpan di Round), sehingga harga awal dan akhir
   berasal dari sumber yang sama dan bisa diaudit dari tx ER.
5. Cadangan keeper-posted Pyth (PLAN §3c.4) tetap disiapkan sebagai
   fallback kode bila feed devnet mati di tengah jendela build, dengan
   deklarasi kepercayaan keeper di README — tetapi bukti hari ini
   menunjukkan jalur oracle langsung layak jadi jalur utama.

## Gap / belum terverifikasi

- Perilaku feed saat ER devnet restart (apakah akun tetap terdelegasi dan
  pusher menulis lagi) — hanya bisa dibuktikan saat build 15–16 Des.
- `conf` dan EMA selalu 0 → jangan pakai interval kepercayaan dari akun
  ini; epsilon seri (PLAN §3c.4) harus ditetapkan sebagai konstanta
  program (mis. relatif terhadap strike), bukan dari conf.
- publish_time beresolusi detik → untuk ronde 90 dtk cukup; jangan
  mengklaim presisi sub-detik di submission.
