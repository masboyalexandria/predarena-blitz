# Blitz v11 — checklist hari-1, Selasa 15 Des 2026 (disiapkan 14 Des malam)

Jendela resmi: 15 Des 18:00 WITA – 22 Des 18:00 WITA. Registrasi Luma sudah
selesai (participant 83). Build logika Blitz TIDAK dimulai sebelum 18:00.

## Terverifikasi malam ini (14 Des ~21:35 WITA)
- `anchor-cli 1.0.2` (via ~/.cargo/bin), `solana-cli 3.1.10` — cocok pin docs.
- Catatan: anchor/solana tidak ada di PATH default shell; pakai
  `export PATH="$HOME/.cargo/bin:$HOME/.local/share/solana/install/active_release/bin:$PATH"`.
- Oracle devnet: layout terverifikasi live 11 Des (docs/oracle-spike.md);
  harga hanya hidup di ER, baca wajib di instruksi terdelegasi.
- Folder scaffold ada: programs/predarena-blitz/, app/, tests/, scripts/, evidence/.

## Urutan 15 Des
1. 09:00-an: cek form submit event=18 di build.magicblock.app — field + syarat video persis; catat diff vs PLAN §1a-bis.
2. 18:00 kickoff: scaffold Anchor final, deploy counter ER ke devnet.
3. Buktikan delegate → increment di ER → commit/undelegate; catat tx di evidence/.
4. Gerbang Cadangan B: 16 Des 21:00 WITA bila delegasi ER belum terbukti.
5. Target submit 21 Des; deadline resmi 22 Des 18:00 WITA; wallet penerima hadiah = wallet Solana Mas (satu tap saat submit).
