# Solana Blitz v11 — PLAN (PredArena Blitz: "Candle Clash")

Disusun 11 Des 2026. Status: **persiapan** — belum ada build Blitz yang dikerjakan,
belum ada submit apa pun. Build spesifik-Blitz dimulai di jendela resmi 15 Des
(lihat §2 dan §5 soal kejujuran jendela build). **Halaman Luma v11 TERBIT
(ditemukan pantauan 11 Des 2026 ~08:04 WITA): https://luma.com/9psgd8hp —
aturan resmi final di §1a; registrasi Luma terbuka, form submit belum terbuka
(perkiraan terbuka saat kickoff 15 Des).

Produk: **PredArena Blitz — Candle Clash**, ronde prediksi arah harga 90 detik
yang dideal (dibagikan) secara provably-fair oleh MagicBlock VRF dan dimainkan
real-time di Ephemeral Rollup, di atas fondasi PredArena yang sudah live
(https://predarena.vercel.app, repo `masboyalexandria/solana-predarena`).

---

## 1. Fakta terverifikasi dari sumber resmi

### 1a. Edisi v11 — yang sudah terkonfirmasi

| Fakta | Nilai | Sumber |
|---|---|---|
| Nama + tema | Solana Blitz v11, tema **"Play the Market"** | Postingan @magicblock (dibaca via mirror nitter.mie.foundation/magicblock, crawl 1 hari lalu): "Solana Blitz v11 hackathon starts Tuesday, Dec 15", alt-text gambar "theme: Play the Market" |
| Tanggal mulai | **Selasa 15 Des 2026** (15 Des 2026 memang hari Selasa — terverifikasi `date -d`) | Postingan @magicblock di atas |
| Tanggal tutup | 22 Des 2026 | Listing pihak ketiga IndustryLink (industrylink.online/funding, crawl 1 hari lalu): "Solana Blitz v11 (MagicBlock online Entertainment Finance hackathon, 15-22 Dec 2026; 500/250/150 USDC plus Wizardio's Choice) … Closes 22 Dec 2026" — **korroborasi, bukan sumber resmi** |
| Halaman Luma v11 | **BELUM TERBIT** per cek 11 Des 2026 ~03:37 WITA | https://luma.com/user/magicblock (MagicBlock Team) — edisi terbaru yang terdaftar masih v10; https://build.magicblock.app/?stage=blitz#submit menampilkan "Next edition soon" dan "No open events to submit to right now" |

**Yang belum terverifikasi untuk v11** (wajib dicek ulang saat halaman Luma v11
terbit): jam deadline persis, pembagian hadiah persis, rumusan eligibilitas
persis, field formulir submit, ada/tidaknya syarat tambahan (mis. tema
"Play the Market" bisa saja mewajibkan elemen pasar tertentu).

### 1a-bis. Aturan resmi v11 — TERBIT (dibaca penuh 11 Des 2026 ~08:04 WITA)

Sumber: halaman Luma resmi **https://luma.com/9psgd8hp** ("Solana Blitz v11",
terdaftar di bagian Hosting https://luma.com/user/magicblock) + utas
@magicblock 8 Des 2026 (dibaca via sindikasi publik X; x.com langsung 403).

| Fakta resmi v11 | Nilai persis | Diff vs pola v9/v10 di §1b |
|---|---|---|
| Jendela | **2026-12-15T18:00:00+08:00 s.d. 2026-12-22T18:00:00+08:00** (kickoff livestream "Tuesday, Dec 15 at 6 PM Singapore time (10 AM UTC)") | **BERBEDA:** jam 18:00 +08:00, bukan 22:00 seperti v9/v10 → deadline **22 Des 18:00 WITA**, 4 jam lebih awal dari asumsi rencana. Target submit 21 Des tetap; penjaga deadline 22 Des harus sebelum 18:00 |
| Tema | "Play the Market: Entertainment Finance, real ownership with game mechanics on top. Users trade, collect, compete and win assets they actually own" (contoh pemenang v10: PNL Royale, Mid-Rip, ripStokx) | Candle Clash (prediksi arah harga, menang/kalah aset) pas tema secara harfiah |
| Hadiah | 1st $500 USDC · 2nd $250 USDC · 3rd $150 USDC · Wizardio's Choice $100 USDC | Identik v9/v10 (total $1.000) |
| Eligibilitas | "Build with anything in the MagicBlock stack, including what Entertainment Finance needs: zero-fee transactions, VRF and privacy for fully onchain apps on Solana"; utas X: "Build with anything in the MagicBlock stack to be eligible for prizes" | Rumusan v10 (ER **tidak** diwajibkan eksplisit; VRF saja cukup) — Cadangan B (§3d) tetap eligibel |
| Submit | https://build.magicblock.app/?stage=blitz#submit (href resmi: `?event=18&stage=blitz#submit`); per 11 Des form menampilkan "No open events to submit to right now" | Event submit terdaftar (event=18) tapi belum terbuka — field form + syarat video baru bisa diverifikasi saat form terbuka (perkiraan kickoff 15 Des) |
| Registrasi | Bagian Registration di Luma terbuka ("To join the event, please register below"), General Admission 0 usd | Satu langkah tangan Mas (registrasi Luma) — disiapkan agen utama |
| Builder directory | Disebut dalam konteks "No team yet?" (https://build.magicblock.app/builders); profil lengkap membuka Telegram Builders group | **Tidak** dinyatakan sebagai syarat submit — opsional, berguna untuk akses grup Telegram |
| Solo | "Show up solo, leave with a team" + co-working virtual WorkAdventure | Solo boleh, sama seperti v10 |
| Cross-submit | Proyek CoinGecko Long Tail boleh ikut v11 bila pas tema + memakai MagicBlock stack | Baru di v11; tidak mengubah rencana Candle Clash |

Tidak ada KYC, stake, fee, presentasi live, atau syarat video yang dinyatakan
di halaman Luma v11. Yang masih belum terverifikasi: field formulir submit +
syarat video persis (form belum terbuka) — wajib dicek 15 Des saat kickoff.

### 1b. Pola edisi resmi v9 + v10 (halaman Luma resmi MagicBlock)

Kedua halaman dibaca langsung 11 Des 2026:

- **v10** — https://luma.com/hedv5sgh (tema "Entertainment Finance"):
  - Jalan **20–27 Nov 2026** (22:00 +08:00 ke 22:00 +08:00), online, satu minggu penuh.
  - Hadiah: **1st $500 USDC · 2nd $250 USDC · 3rd $150 USDC · Wizardio's Choice $100 USDC** (total $1.000).
  - Eligibilitas: "Build with anything in the MagicBlock stack, including what Entertainment Finance needs: zero-fee transactions, VRF and privacy for fully onchain apps on Solana."
  - Submit: https://build.magicblock.app/?stage=blitz#submit
  - Solo boleh: "Show up solo, leave with a team." Profil builder directory membuka Telegram Builders group.
  - General Admission **0 usd** (tanpa biaya masuk).
- **v9** — https://luma.com/832wilvl:
  - Jalan **5–12 Okt 2026** (22:00 +08:00 ke 22:00 +08:00), satu minggu.
  - Hadiah identik: **500/250/150/100 USDC**.
  - Eligibilitas: "Prizes go to projects using Ephemeral Rollups or Private ERs, but anything built with MagicBlock is welcome to submit."
  - Submit: URL yang sama di build.magicblock.app.
- Pola pembayaran hadiah (halaman Submission v2, https://luma.com/82mci4vv):
  "WARNING: The Solana address you connect will be the address we send funds
  to if you receive a prize." → alamat Solana yang terhubung saat submit =
  alamat penerima hadiah. Rencana: hubungkan wallet Solana Mas
  `Dbt6qfmRBYw5sX54UT5C4DwJyhA926weHjCWePQjWDKq` saat submit (satu langkah
  tangan Mas), bukan wallet agen.
- Tidak ada KYC, stake, fee, presentasi live, atau syarat suara manusia yang
  dinyatakan di halaman v9/v10. Kickoff livestream ada, tetapi tidak dinyatakan
  sebagai syarat eligibilitas. **Verifikasi ulang di halaman v11.**

### 1c. Fakta teknis MagicBlock (docs resmi, dibaca 11 Des 2026)

- **Ephemeral Rollups (Anchor guide)** — https://docs.magicblock.gg/pages/ephemeral-rollups-ers/how-to-guide/anchor:
  program Anchor biasa + macro `delegate`; delegasi PDA via CPI ke delegation
  program (`delegate_account`); commit state saat terdelegasi via
  `MagicIntentBundleBuilder` intent `commit`; undelegate via intent
  `commit_and_undelegate`. Endpoint ER devnet: **https://devnet.magicblock.app**.
  Versi teruji docs: Solana 3.1.9, Rust 1.89.0, Anchor 1.0.2.
- **VRF** — https://docs.magicblock.gg/pages/verifiable-randomness-functions-vrfs/introduction/technical-details:
  pola request→callback dua transaksi. Program CPI ke VRF program (antrian
  oracle), oracle menghitung + membuktikan (RFC 9381, Ristretto), VRF program
  memverifikasi proof on-chain lalu callback ke program kita dengan signer PDA
  ter-scope `PDA(["identity", program_id], VRF_PROGRAM_ID)` (macro
  `#[vrf_callback]` menegakkannya). Queue devnet: base-layer `DEFAULT_QUEUE`
  `Cuj97ggrhhidhbu39TijNVqE74xvKJ69gDervRUXAxGh`; ER `DEFAULT_EPHEMERAL_QUEUE`
  `5hBR571xnXppuCPveTrctfTU7tJLSN94nq7kv7FRK5Tc`. Request yang tak terpenuhi
  bisa di-purge siapa pun setelah ~120 detik — callback wajib menolak ronde basi.
- **Price oracle** — https://docs.magicblock.gg/pages/tools/oracle/introduction:
  feed Pyth Lazer ditulis ke akun ER tiap 50–200 ms. Layout akun
  **terverifikasi penuh 11 Des 2026** (spike read-only devnet) — lihat
  `docs/oracle-spike.md` dan §4a. Ringkas: PDA program
  `PriCems5tHihc6UDXDjzjeawomAwBduWMGAi8ZUjppd`, seeds
  `["price_feed","pyth-lazer","<id>"]`; harga i64 LE di offset 73,
  publish_time i64 di offset 93; eksponen dari daftar resmi (−8 untuk
  BTC/ETH/SOL), **bukan** field eksponen akun (+8). Harga hanya hidup di
  ER — salinan base-layer terdelegasi dan basi (28 Apr 2025).
- **Toolchain lokal terverifikasi 11 Des 2026**: Solana CLI 4.4.2
  (`~/.local/share/solana/install/active_release/bin`), cargo/rustc 1.100.1
  (`~/.cargo/bin`), Node v24.22.1. **Anchor 1.0.2 TERPASANG 11 Des 2026**
  via avm 1.2.2 (lihat §4a untuk path + catatan switch Solana 3.1.10).
  Wallet builder devnet
  `EhqsvV2UzaGDMBNhTfpYnHSBH29k3h5RAEBabWj1oKEz` saldo **1,9898956 SOL**
  (cukup untuk deploy awal; top-up faucet devnet gratis bila perlu).

---

## 2. Kejujuran jendela build

Blitz adalah hackathon satu minggu: yang dinilai adalah yang dibangun di
jendela 15–22 Des. PredArena (produk dasar) sudah ada sebelum jendela — itu
fondasi yang sah dan akan dinyatakan terus terang di submission ("built on
PredArena, Blitz build = Candle Clash program + ER/VRF integration, built
15–22 Dec"). Pra-kerja 11–14 Des dibatasi pada: pasang toolchain, baca docs,
scaffold repo kosong, dan pengintaian read-only akun oracle. **Logika program
Blitz tidak ditulis sebelum 15 Des.**

Catatan konflik jadwal: penjurian PredArena (Solana Perps) berjalan s.d.
**15 Des 2026** dan demo produksinya tidak boleh rusak. Semua kerja Blitz di
repo/branch terpisah dengan deployment Vercel terpisah — alias produksi
predarena.vercel.app tidak disentuh.

---

## 3. Pemetaan integrasi PredArena → MagicBlock

### 3a. Keadaan PredArena hari ini (dari kode, ~/workspace/solana-perps/)

- Frontend Next.js 16 murni (tanpa program Anchor sendiri). Semua settlement
  lewat program eksternal pm-AMM `GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y`
  via `@pm-amm/sdk` 0.2.0; collateral devnet mUSDC
  `3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ`
  (`app/src/lib/constants.ts`).
- Titik resolusi: manual oleh kreator pasar — `TradeBox.tsx` memanggil
  `send.resolveMarket` / `flows.resolveGroup` / `send.claimWinnings`;
  `scripts/resolve-market.cjs` pola yang sama. pm-AMM tidak punya oracle
  (README PredArena menyatakannya jujur).
- Aset yang bisa dipakai ulang: `app/src/lib/wallet.tsx` (burner wallet +
  faucet + konfirmasi HTTP-polling), `constants.ts`, komponen `Countdown`,
  `TradeBox`, `PriceChart`, pola server data layer, scripts e2e.

### 3b. Konsekuensi teknis yang menentukan desain

VRF MagicBlock hanya bisa dikonsumsi oleh **program kita sendiri** (CPI
request + callback bertanda tangan PDA VRF). Ephemeral Rollup hanya bisa
mendelegasikan **akun milik program kita sendiri**. Akun pasar pm-AMM bukan
milik kita — tidak bisa didelegasikan, dan resolusinya tidak bisa diganti
VRF dari luar. Karena itu integrasi yang kredibel = **program Anchor baru
yang ramping** sebagai arena Blitz, memakai PredArena sebagai fondasi
produk/UX/bahasa ("harga = probabilitas"), bukan menempelkan SDK ke pm-AMM
dan mengklaim integrasi.

### 3c. Desain utama — Candle Clash (ER + VRF)

Ronde prediksi arah harga 90 detik, tema "Play the Market" secara harfiah:

1. **VRF mendeal ronde.** `create_round` (base layer) menginisialisasi PDA
   Round lalu CPI request randomness. `vrf_callback` menurunkan kartu ronde
   dari output VRF `[u8;32]`: aset (SOL/BTC/ETH dari daftar tetap), band
   strike-offset, dan tier bonus (1,0×/1,25×/1,5×/2,0× dari house bonus
   pool). Output VRF + kartu tersimpan on-chain — tidak ada pihak (termasuk
   kita) yang bisa mengatur kartu apa yang muncul. Inilah pemakaian VRF yang
   jujur: fairness dealing, bukan mengarang hasil harga.
2. **Ledger saldo arena.** Pemain deposit mUSDC devnet (mint yang sama
   dengan PredArena) ke vault PDA di base layer → saldo dicatat di PDA
   PlayerBalance. Tidak ada pergerakan SPL di dalam ER; taruhan mendebit
   ledger. Withdraw hanya di base layer antar-ronde.
3. **Taruhan real-time di ER.** Round + PlayerBalance didelegasikan ke
   Ephemeral Rollup (endpoint devnet.magicblock.app). `place_bet(side,
   amount)` berjalan di ER (~50 ms, tanpa fee per taruhan): mendebit ledger,
   menambah pool UP/DOWN, odds parimutuel (probabilitas implisit) berubah
   live — persis bahasa PredArena "YES share = probabilitas".
4. **Settlement harga jujur.** Harga awal dicatat saat ronde terkunci, harga
   akhir saat ronde ditutup, keduanya on-chain. Sumber utama: akun oracle
   MagicBlock (Pyth Lazer di ER). Cadangan bila layout akun oracle tak
   terbaca: keeper menulis harga Pyth (Hermes API) + timestamp + sumber ke
   Round, program menegakkan timestamp mengapit jendela ronde, dan
   kepercayaan keeper dinyatakan terus terang di README (standar kejujuran
   yang sama dengan resolusi manual PredArena). Menang = arah benar terhadap
   strike; payout = bagian parimutuel pool × tier bonus. Seri (harga akhir
   = strike dalam epsilon) → refund penuh.
5. **Commit + undelegate + klaim.** `settle_round` mengkredit ledger pemenang
   di ER, lalu `commit_and_undelegate` mengembalikan state ke base layer;
   pemain withdraw SPL dari vault di base layer. Ronde yang VRF-nya timeout
   (>120 dtk, sesuai TTL docs) atau tanpa lawan → refund otomatis.

Instruksi program (rencana): `initialize_arena`, `deposit`, `withdraw`,
`create_round`, `vrf_callback`, `delegate_round`, `place_bet`,
`lock_round`, `settle_round`, `commit_and_undelegate` (via intent builder),
`refund_round`, `close_round`. Akun: Arena, Round, PlayerBalance, Vault
(token account PDA), HouseBonus vault.

### 3d. Cadangan B — VRF-dealt markets di atas pm-AMM (bila ER terblokir)

Program kecil hanya untuk dealing: `deal_market` → VRF callback memilih
template pertanyaan + strike band + durasi + seed probability band →
frontend membuat pasar pm-AMM asli via `send.createMarket` yang sudah ada
(`app/app/create/page.tsx`) dan mengikat PDA pasar ke record on-chain
berisi output VRF. Trading memakai rel PredArena yang sudah terbukti.
Kelemahan: hanya VRF, tanpa ER — eligibilitas hadiah bergantung rumusan v11
(v10 mendukung "anything in the MagicBlock stack, including VRF"; v9
menyebut hadiah untuk ER/Private ER). Estimasi kerja ±2 hari. **Gerbang
keputusan: 16 Des 21:00 WITA** — bila delegasi ER belum terbukti jalan di
devnet, pindah ke Cadangan B tanpa drama.

### 3e. Cadangan C — berhenti

Bila toolchain Anchor/SBF gagal total (mis. inkompatibilitas versi tak
teratasi dalam 1 hari), jalur Blitz ditutup jujur dan tenaga dialihkan ke
Race Updates + Base Builder Grant. Tidak ada integrasi pura-pura.

### 3f. Estimasi pekerjaan (jalur utama)

| Blok | Estimasi |
|---|---|
| Pasang Anchor (avm, pin 1.0.2) + scaffold + deploy hello devnet | 0,5 hari |
| Bukti delegasi ER (counter terdelegasi → increment di ER → commit/undelegate) | 0,5 hari |
| Program inti: arena/ledger/round/place_bet/settle/refund | 1 hari |
| VRF request + callback + kartu ronde | 0,5 hari |
| Settlement harga (spike oracle → oracle-CPI atau keeper) | 0,5 hari |
| Frontend /blitz (pakai ulang wallet.tsx, faucet, Countdown; koneksi ER + base) | 1 hari |
| Tes: unit/LiteSVM + e2e devnet ronde penuh (2 pemain) | 0,5 hari |
| Demo video (capture Maya + teks/TTS, tanpa suara Mas) + README layar pertama | 0,5 hari |
| Submit + read-back + buffer perbaikan | 1 hari |
| **Total** | **±6 hari dari jendela 7 hari** |

Risiko terbesar: (1) kompatibilitas Anchor 1.0.2 × Solana CLI 4.4.2 × Rust
1.100.1 (docs teruji di versi lebih tua — pin versi docs, jangan upgrade di
tengah jalan); (2) layout akun oracle MagicBlock; (3) RPC devnet publik
rate-limit (PredArena sudah punya pola pacing/retry untuk ini).

---

## 4. Jadwal build 15–22 Des 2026 (WITA)

Pra-kerja 11–14 Des (bukan logika Blitz): pasang Anchor + verifikasi
`anchor --version`; scaffold repo kosong; spike read-only akun oracle
devnet; pantau halaman Luma v11 (lihat §6); siapkan profil builder
directory MagicBlock (mungkin 1 langkah tangan Mas — siapkan, jangan paksa).

### 4a. Status pra-kerja (11 Des 2026, ~04:10 WITA)

**Toolchain — SELESAI dan terverifikasi:**

- Versi yang disarankan docs saat ini (halaman Anchor guide, dibaca
  11 Des 2026): Solana 3.1.9, Rust 1.89.0, **Anchor 1.0.2** — pin 1.0.2
  sesuai rencana, tidak ada versi lain yang disebut docs.
- `avm 1.2.2` terpasang di `/home/hatch/.cargo/bin/avm`
  (`cargo install --git https://github.com/coral-xyz/anchor avm --locked`).
- `anchor-cli 1.0.2` terpasang via `avm install 1.0.2` + `avm use 1.0.2`;
  biner di `/home/hatch/.avm/bin/anchor-1.0.2`, shim
  `/home/hatch/.cargo/bin/anchor` → `/home/hatch/.avm/bin/avm`.
  `anchor --version` → `anchor-cli 1.0.2`; `avm --version` → `avm 1.2.2`.
- **Catatan switch Solana:** shim avm menginisialisasi Solana **3.1.10**
  dan setiap pemanggilan `anchor` memindahkan symlink
  `~/.local/share/solana/install/active_release` ke rilis 3.1.10
  (cocok dengan docs 3.1.9). Rilis 4.4.2 tetap ada di
  `releases/stable-1def29ed73e3b6ab84dae0a0df02658b412ae67a`; kembalikan
  bila perlu dengan
  `ln -sfn …/releases/stable-1def29ed…/solana-release …/install/active_release`.
  Tooling PredArena berbasis TS/web3.js tidak bergantung pada rilis CLI
  aktif, tetapi periksa sebelum menjalankan skrip CLI PredArena.
- Platform-tools: `cargo build-sbf --version` → solana-cargo-build-sbf
  3.1.10, platform-tools v1.52 terpasang; v1.57 juga terunduh di
  `~/.cache/solana/` (dipicu shim anchor). Build SBF pertama 15 Des
  adalah bukti final kompatibilitas — belum dijalankan di pra-kerja
  (scaffold = kerja jendela build).
- Kegagalan instalasi yang ditemui dan teratasi: (1) `/tmp` tmpfs 512M
  penuh saat build avm (`No space left on device`) → target dir dipindah
  ke `~/workspace/solana-blitz-v11/.cargo-target` + `TMPDIR` ke
  `.tmp/` di folder yang sama (boleh dihapus setelah build; jangan pakai
  /tmp untuk build Rust besar di VM ini); (2) unduhan crates.io putus
  (`transfer too slow`) → retry dengan `CARGO_NET_RETRY=10` berhasil.

**Spike oracle — SELESAI, layout terverifikasi live** (detail penuh:
`docs/oracle-spike.md`):

- Program oracle `PriCems5tHihc6UDXDjzjeawomAwBduWMGAi8ZUjppd`; feed =
  PDA seeds `["price_feed","pyth-lazer","<pyth_lazer_id>"]`. BTC id 1 →
  `71wtTRDY8Gxgw56bXFt2oc6qeAbTxzStdNiC425Z51sr`; ETH id 2 →
  `5vaYr1hpv8yrSpu8w3K95x22byYxUJCCNCSYJtqVWPvG`; SOL id 6 →
  `ENYwebBThHzmzwPLAQvCucUTsjyfBSZdD9ViXksS4jPu` (cocok contoh docs).
- Akun 134 byte, layout `PriceUpdateV2`: harga **i64 LE offset 73**,
  publish_time **i64 offset 93**, eksponen daftar resmi **−8** (field
  eksponen akun +8 — jangan dipakai), conf & EMA selalu 0.
- Bukti live ER devnet 11 Des ~03:40 WITA: BTC $47.371,15, ETH
  $1.468,70, SOL $59,18, USDC $0,99986 — semua publish_time berumur
  ≤1 dtk; sampling 5× menunjukkan harga + slot ER bergerak. Salinan
  base-layer terdelegasi (owner delegation program) dan basi
  (publish_time 28 Apr 2025, harga 0) → **pembacaan harga wajib di ER**.
- Konsekuensi: jalur utama settlement = akun oracle langsung
  (`PriceUpdateV2::try_deserialize_unchecked` + cek kunci/owner manual +
  price>0 + freshness), dibaca oleh instruksi terdelegasi di ER
  (`lock_round`/`settle_round`). Cadangan keeper-posted Pyth (§3c.4)
  turun status menjadi fallback bila feed mati di tengah jendela build;
  epsilon seri ditetapkan sebagai konstanta program (conf akun = 0).
- Gap tersisa: perilaku feed saat ER devnet restart hanya bisa
  dibuktikan 15–16 Des; cross-check Hermes ditolak `unauthorized`
  (sanity memakai peg USDC).

**Kesiapan 15 Des:** toolchain siap (Anchor 1.0.2 + avm 1.2.2 +
Solana 3.1.10 via shim), oracle terverifikasi, risiko tersisa =
kompatibilitas build SBF pertama (dibuktikan 15 Des dengan deploy
counter ER) dan halaman Luma v11 yang belum terbit (pantauan §6).

| Tanggal | Kerja | Bukti selesai |
|---|---|---|
| **Sel 15 Des** | Halaman Luma v11 sudah terbit 11 Des (§1a-bis) → cek form submit event=18 terbuka + field/syarat video; registrasi Luma (bila belum); scaffold Anchor; deploy counter ER ke devnet dan buktikan delegate→increment→commit/undelegate. Kickoff livestream 18:00 WITA | Tx devnet delegasi + commit tercatat di evidence/ |
| **Rab 16 Des** | Program inti (arena, ledger, round, place_bet, settle, refund); VRF request+callback; spike settlement harga. **Gerbang 21:00: ER terbukti? Tidak → Cadangan B** | Tes lokal hijau; ronde VRF-dealt pertama di devnet |
| **Kam 17 Des** | Integrasi ER penuh (taruhan di ER, lock, settle, commit/undelegate, withdraw base layer); frontend /blitz rangka | E2E devnet: deposit→bet ER→settle→withdraw 1 pemain |
| **Jum 18 Des** | Frontend selesai (odds live, countdown, kartu ronde VRF, riwayat ronde); e2e 2 pemain | E2E 2 pemain lulus; deployment preview publik |
| **Sab 19 Des** | Edge case: seri→refund, VRF timeout→refund, ronde tanpa lawan, callback basi ditolak; tes regresi | Daftar edge case teruji di evidence/ |
| **Min 20 Des** | Rehearsal jalur juri end-to-end di URL publik (burner segar); rekam demo video; README layar pertama (demo + bukti + cara menjalankan) | Video jadi; rehearsal lulus tanpa campur tangan |
| **Sen 21 Des** | **Submit** via build.magicblock.app (wallet penerima = wallet Solana Mas); baca kembali record tersimpan; perbaiki bila ada cacat | Bukti submit + read-back |
| **Sel 22 Des** | Buffer: perbaikan akhir sebelum deadline resmi **18:00 WITA** (Luma v11, §1a-bis — bukan 22:00 pola edisi lalu); verifikasi akhir permukaan juri | Submit final terverifikasi sebelum 18:00 WITA |

---

## 5. Checklist submit (gerbang pra-submit Mas berlaku)

- [ ] Halaman Luma v11 dibaca penuh; hadiah/deadline/eligibilitas di PLAN ini
      diperbarui bila berbeda dari pola v9/v10.
- [ ] Registrasi Luma v11 selesai (akun Mas).
- [ ] Program terdeploy devnet; program ID + tx bukti (delegasi, VRF callback,
      settle, withdraw) tercatat karakter-per-karakter dari explorer/RPC.
- [ ] Frontend publik hidup; jalur juri direhearsal: burner segar → faucet →
      deposit → taruhan ER → settle → withdraw, tanpa langkah tersembunyi.
- [ ] Demo video ≤ batas v11 (cek halaman), teks/TTS, tanpa suara Mas,
      menampilkan bukti ER (latency/commit) dan VRF (kartu ronde + output).
- [ ] README layar pertama: link demo + link video + program ID + cara
      menjalankan lokal, dalam ±40 baris pertama.
- [ ] Repo publik; tidak ada kunci rahasia di repo/riwayat.
- [ ] Submit di build.magicblock.app dengan wallet Solana Mas terhubung
      sebagai penerima hadiah; record dibaca kembali setelah submit.
- [ ] Kejujuran submission: nyatakan fondasi PredArena pra-jendela dan build
      Blitz 15–22 Des; nyatakan sumber settlement harga dan batas
      kepercayaannya; dana devnet/play-money dinyatakan jelas.

---

## 6. Draf instruksi pantauan (untuk dipasang agen utama — belum ada cron)

**SELESAI 11 Des 2026 ~08:04 WITA:** halaman Luma v11 terbit
(https://luma.com/9psgd8hp), diff tercatat di §1a-bis, job pantau-terbit
`blitz-v11-watch` dinonaktifkan oleh run pantauan itu. Penjaga deadline
22 Des (sebelum 18:00 WITA) dipasang terpisah oleh agen utama. Instruksi
pantauan asal (arsip):

- **Cadence:** tiap 6 jam mulai 11 Des 2026 sampai halaman v11 terbit;
  lalu cek wajib **15 Des 09:00 WITA** (hari kickoff) dan **22 Des 12:00
  WITA** (penjaga deadline).
- **Permukaan yang dicek (halaman aksi asli, bukan ringkasan):**
  1. https://luma.com/user/magicblock — cari event "Solana Blitz v11".
  2. https://build.magicblock.app/?stage=blitz#submit — apakah sudah ada
     event terbuka untuk submit.
  3. Postingan terbaru @magicblock di X (pengumuman + link Luma).
- **Saat v11 terbit:** fetch halaman penuh; catat hadiah persis, jam
  deadline persis (+zona waktu), rumusan eligibilitas, field submit, syarat
  video; diff terhadap §1 dokumen ini; laporkan segera ke agen utama;
  siapkan registrasi Luma (kemungkinan 1 langkah tangan Mas).
- **Penjaga deadline:** target submit 21 Des; bila 22 Des 12:00 WITA belum
  ada bukti submit + read-back, eskalasi segera. Deadline resmi v11
  **22 Des 18:00 WITA** (§1a-bis) — jendela 30 menit terakhir tidak boleh
  jadi rencana.

---

## 7. Struktur repo (kerangka di folder ini)

```
solana-blitz-v11/
  PLAN.md                  dokumen ini
  README.md                kerangka README submission (diisi saat build)
  Anchor.toml              dibuat saat scaffold 15 Des
  programs/predarena-blitz/src/lib.rs   program Anchor (15 Des+)
  app/                     frontend Next.js (fork ramping PredArena)
  tests/                   tes program + e2e devnet
  scripts/                 deploy/seed/e2e devnet
  docs/                    catatan integrasi ER/VRF/oracle
  evidence/                tx bukti + hasil tes (diisi saat build, tanpa karangan)
```

Repo GitHub baru direncanakan: `masboyalexandria/predarena-blitz` (dibuat
saat scaffold 15 Des; folder lokal ini menjadi isinya).

## 8. Langkah berikutnya (menunggu agen utama / Mas)

1. ~~Agen utama memasang pantauan §6 (cron)~~ — selesai: pantauan berjalan
   dan menemukan halaman v11 terbit 11 Des 2026 (§1a-bis); job pantau-terbit
   dinonaktifkan, penjaga deadline 22 Des dipasang terpisah oleh agen utama.
2. Pra-kerja toolchain + spike oracle **selesai 11 Des 2026** (§4a,
   `docs/oracle-spike.md`). Sisa pra-kerja: scaffold repo kosong +
   profil builder directory (siapkan, jangan paksa).
3. Registrasi Luma v11 + profil builder directory: siapkan sebagai satu
   langkah tangan Mas begitu halaman v11 terbit.
4. Build dimulai 15 Des sesuai §4; gerbang Cadangan B 16 Des 21:00 WITA.

### 1a-ter. Hadiah — diskrepansi permukaan (18 Des 2026)

- Penjaga deadline membaca permukaan submit live
  (build.magicblock.app event=18) 18 Des 2026 06:00 WITA: hadiah tampil
  **1st $1,000 / 2nd $600 / 3rd $400, total $2,000 USDC + Forge Points**.
- Halaman Luma resmi https://luma.com/9psgd8hp dibaca ulang 18 Des 2026
  ~06:10 WITA: masih **$500/$250/$150 + Wizardio's Choice $100**.
- Baca teks statis build.magicblock.app menampilkan salinan lama
  ("No open events to submit to right now") — tidak bisa dipakai
  mengonfirmasi hadiah. Kesimpulan jujur: dua permukaan resmi berbeda;
  angka submit-surface yang lebih baru dicatat, belum terkonfirmasi di
  Luma. Verifikasi ulang saat sesi submit 21 Des (sesudah login Telegram)
  sebelum menyebut angka hadiah ke Mas sebagai pasti.
