# PredArena Blitz — Candle Clash

**60-second price-direction rounds: MagicBlock VRF deals the card, bets run
real-time in the Ephemeral Rollup, the MagicBlock oracle settles.**

- ▶ **Live demo:** https://masboyalexandria.github.io/candle-clash/
  (practice mode instantly; on-chain panel below it plays a real devnet
  round with a browser burner wallet)
- ▶ **Demo video (67s, TTS narration):**
  https://masboyalexandria.github.io/candle-clash/demo.mp4
- **Program (devnet):** `CgzSumu5hJu5AEuPESKpEekawhw2GfHZ3z4VbyTahEuB`
  ([explorer](https://explorer.solana.com/address/CgzSumu5hJu5AEuPESKpEekawhw2GfHZ3z4VbyTahEuB?cluster=devnet))
- **Proven full round:** round PDA
  `ExR9sm2fyqcLJbWDSXUhK1sEnqizt7dnGdosrA3KfYoi` — VRF dealt BTC +30 bps /
  1.5× bonus, ER bets UP 100 vs DOWN 50, oracle settlement DOWN, winner
  claimed 225 play, commit + undelegate + withdraw verified
  (`evidence/game-e2e-2026-12-18.json`)
- Built on PredArena (https://predarena.vercel.app), a pre-window product;
  the Candle Clash program + ER/VRF integration were built inside the
  Solana Blitz v11 window, 15–22 Dec 2026.

## How a round works

1. `create_round` (base layer) requests MagicBlock VRF randomness;
   `vrf_callback` deals the card — asset (SOL/BTC/ETH), strike offset
   (−100…+100 bps), bonus tier (1.0×/1.25×/1.5×/2.0×). Nobody, including
   us, can choose the card; stale callbacks (>120s) are rejected.
2. The round and player play-money ledgers delegate to the Ephemeral
   Rollup (`delegate_round` / `delegate_player`).
3. `open_round` in the ER reads the MagicBlock Pyth Lazer feed for the
   dealt asset (feed key + freshness enforced in-program), fixes
   strike = spot × (1 + dealt offset), opens a 60s betting window.
4. `place_bet` in the ER debits the ledger and grows parimutuel UP/DOWN
   pools — odds are implied probabilities, PredArena-style. Bet confirmed
   in 0.7s in the judge rehearsal.
5. `lock_round` after the deadline, `settle_round` reads the same feed:
   end vs strike decides; flat price or one-sided pool refunds everyone.
6. `claim_payout` pays parimutuel share × bonus tier;
   `commit_round` / `undelegate_*` return state to the base layer;
   `withdraw` burns play balance there.

## On-chain proof (devnet)

- Deploy/upgrade: tx
  `5RVwUKVZ8in4Tw8jxvswwVqNSjaF1XYCkiBAz6suuCQedBHy6dvWvKgfLyWv5D4zTAk5m9J6DBD7CB3sdo4HT8CP`
  (slot 534209124)
- ER lifecycle day 1 (delegate → increment in ER → commit → undelegate):
  `evidence/2026-12-15-hari1.md`, delegate tx
  `64zTFm9sSBuCSYVEyMkSxfJcWub4j9UsrviWAaELu3Xp8SUwBjnSyyJwTTkQZUANyKWLrswB6CH43iH2w8eqPPoz`
- VRF deal day 2: create_round
  `YyCVqkmcbXHNU5LVzggk9BN6Zc1zDbBiRSGCt5eBGpWpnkDnJjd1GUMwiTWzY7BzbqtFh1JAeUZGNQjEs78PnJu`
  → callback 2 slots later
  `4c7DVHcpsdS6b94noEcTA3rEyQf4bcyJxBzNTqredjYufoxRrf5RQ8424dd3Qma6HSdeFNmKQjSknE4fUFYL97sD`
  (`evidence/vrf-proof-2026-12-16.json`)
- Full game e2e, 2 players, every signature:
  `evidence/game-e2e-2026-12-18.json`
- Judge-path rehearsal, fresh burners, raw instruction encoding identical
  to the web UI: `evidence/frontend-rehearsal-2026-12-18.json`

## Run it locally

```bash
export PATH="$HOME/.cargo/bin:$HOME/.local/share/solana/install/active_release/bin:$PATH"
./scripts/build.sh            # anchor build + sbpf v3 + deploy devnet
node scripts/er-proof.mjs     # ER lifecycle proof
node scripts/vrf-proof.mjs    # VRF deal proof
node scripts/game-e2e.mjs     # full 2-player round, end to end
node scripts/frontend-rehearsal.mjs  # fresh-burner judge path
# frontend: app/index.html + app/onchain.js (static, GitHub Pages)
```

## Honest limits

- Devnet + play money only. The ledger is play credit (1,000 per player
  PDA); the bonus above the pool is house play credit, and `withdraw`
  burns ledger balance — no SPL token moves yet.
- Settlement source is the MagicBlock oracle feed account read inside the
  ER (layout verified live, `docs/oracle-spike.md`); the program enforces
  the exact feed key per asset, positive price, and ≤120s freshness.
- The web demo's practice mode deals locally for instant play; the
  on-chain panel is the real loop. Devnet SOL for burner fees comes from
  the faucet (RPC airdrop was closed during rehearsal, so the rehearsal
  burners were funded from the builder wallet; the UI links
  faucet.solana.com as fallback).
- One active bet per player; the house bot in the UI is a second burner
  in the same browser betting the opposite side, labelled as such.
