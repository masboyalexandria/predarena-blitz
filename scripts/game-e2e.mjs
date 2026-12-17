// Full Candle Clash game e2e on devnet (Solana Blitz v11).
//
// Two players, one complete round, every step verified by reading state
// back from the relevant endpoint:
//   init_player x2 (base) -> create_round + VRF deal (base)
//   -> delegate_round + delegate_player x2 (base)
//   -> open_round from oracle feed (ER) -> place_bet UP 100 / DOWN 50 (ER)
//   -> lock_round -> settle_round from oracle (ER) -> claim_payout x2 (ER)
//   -> commit_round + undelegate_round/player (ER, state back on base)
//   -> withdraw (base)
//
// Evidence: evidence/game-e2e-2026-12-18.json
// Usage: node scripts/game-e2e.mjs
import * as anchor from "@coral-xyz/anchor";
import {
  Connection, Keypair, PublicKey, SystemProgram, SYSVAR_SLOT_HASHES_PUBKEY,
  Transaction, LAMPORTS_PER_SOL,
} from "@solana/web3.js";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BASE_RPC = "https://api.devnet.solana.com";
const ER_RPC = "https://devnet.magicblock.app";
const DELEGATION_PROGRAM = new PublicKey("DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh");
const MAGIC_PROGRAM = new PublicKey("Magic11111111111111111111111111111111111111");
const MAGIC_CONTEXT = new PublicKey("MagicContext1111111111111111111111111111111");
const VRF_PROGRAM = new PublicKey("Vrf1RNUjXmQGjmQrQLvJHs9SNkvDJEsRVFPkfSQUwGz");
const DEFAULT_QUEUE = new PublicKey("Cuj97ggrhhidhbu39TijNVqE74xvKJ69gDervRUXAxGh");
const FEEDS = [
  new PublicKey("ENYwebBThHzmzwPLAQvCucUTsjyfBSZdD9ViXksS4jPu"), // SOL
  new PublicKey("71wtTRDY8Gxgw56bXFt2oc6qeAbTxzStdNiC425Z51sr"), // BTC
  new PublicKey("5vaYr1hpv8yrSpu8w3K95x22byYxUJCCNCSYJtqVWPvG"), // ETH
];
const ASSETS = ["SOL", "BTC", "ETH"];

const idl = JSON.parse(readFileSync(join(ROOT, "target/idl/predarena_blitz.json"), "utf8"));
const programId = new PublicKey(idl.address);
const payer = Keypair.fromSecretKey(Uint8Array.from(
  JSON.parse(readFileSync(join(homedir(), ".config/solana/predarena-devnet.json"), "utf8"))));
const player2Path = join(ROOT, "scripts/.player2-devnet.json");
const player2 = existsSync(player2Path)
  ? Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(player2Path, "utf8"))))
  : Keypair.generate();
if (!existsSync(player2Path)) writeFileSync(player2Path, JSON.stringify([...player2.secretKey]));

const baseConn = new Connection(BASE_RPC, "confirmed");
const erConn = new Connection(ER_RPC, "confirmed");
const mkProgram = (conn, kp) => new anchor.Program(
  idl, new anchor.AnchorProvider(conn, new anchor.Wallet(kp), { commitment: "confirmed" }));
const base = mkProgram(baseConn, payer);
const base2 = mkProgram(baseConn, player2);
const er = mkProgram(erConn, payer);
const er2 = mkProgram(erConn, player2);

const EVIDENCE_PATH = join(ROOT, "evidence/game-e2e-2026-12-18.json");
const evidence = { programId: programId.toBase58(), steps: [], startedAt: new Date().toISOString() };
const save = () => writeFileSync(EVIDENCE_PATH, JSON.stringify(evidence, null, 2) + "\n");
const log = (...a) => console.log(new Date().toISOString(), ...a);

async function withRetry(fn, what, tries = 15) {
  let lastErr;
  for (let i = 0; i < tries; i++) {
    try { return await fn(); } catch (e) {
      lastErr = e;
      log(`retry ${what} (${i + 1}/${tries}): ${e.message?.slice(0, 120)}`);
      await new Promise((r) => setTimeout(r, 3_000));
    }
  }
  throw lastErr;
}
async function waitFor(fn, what, timeoutMs = 180_000, intervalMs = 2_500) {
  const start = Date.now();
  for (;;) {
    const v = await fn().catch(() => null);
    if (v) return v;
    if (Date.now() - start > timeoutMs) throw new Error(`timeout waiting for ${what}`);
    await new Promise((r) => setTimeout(r, intervalMs));
  }
}
// Send a signed tx idempotently: same signature re-broadcast on timeout.
async function sendMethod(conn, methodBuilder, signer, what) {
  const tx = await methodBuilder.transaction();
  const { blockhash } = await withRetry(() => conn.getLatestBlockhash("confirmed"), `blockhash ${what}`);
  tx.recentBlockhash = blockhash;
  tx.feePayer = signer.publicKey;
  tx.sign(signer);
  const raw = tx.serialize();
  const signature = anchor.utils.bytes.bs58.encode(tx.signature);
  await conn.sendRawTransaction(raw, { skipPreflight: false, maxRetries: 0 }).catch((e) => {
    log(`send ${what} errored (${e.message?.slice(0, 140)}); confirming by signature ${signature}`);
    if (e.logs) log(e.logs.join("\n"));
  });
  await waitFor(async () => {
    const st = await conn.getSignatureStatus(signature, { searchTransactionHistory: true })
      .then((r) => r.value).catch(() => null);
    if (!st) {
      await conn.sendRawTransaction(raw, { skipPreflight: true, maxRetries: 0 }).catch(() => {});
      return null;
    }
    if (st.err) throw new Error(`${what} tx ${signature} failed: ${JSON.stringify(st.err)}`);
    return ["confirmed", "finalized"].includes(st.confirmationStatus) ? st : null;
  }, `${what} tx ${signature} confirmed`, 240_000);
  evidence.steps.push({ name: what, signature, at: new Date().toISOString() });
  save();
  log(what, signature);
  return signature;
}
const pda = (seeds) => PublicKey.findProgramAddressSync(seeds, programId)[0];
const delegationAccounts = (acct) => ({
  buffer: pda([Buffer.from("buffer"), acct.toBuffer()]),
  delegationRecord: PublicKey.findProgramAddressSync(
    [Buffer.from("delegation"), acct.toBuffer()], DELEGATION_PROGRAM)[0],
  delegationMetadata: PublicKey.findProgramAddressSync(
    [Buffer.from("delegation-metadata"), acct.toBuffer()], DELEGATION_PROGRAM)[0],
  ownerProgram: programId,
  delegationProgram: DELEGATION_PROGRAM,
  systemProgram: SystemProgram.programId,
});
// Anchor delegate macro names buffer/delegation accounts after the field.
function delegateAccountsFor(field, acct) {
  const d = delegationAccounts(acct);
  const cap = field[0].toUpperCase() + field.slice(1);
  return {
    [`buffer${cap}`]: d.buffer,
    [`delegationRecord${cap}`]: d.delegationRecord,
    [`delegationMetadata${cap}`]: d.delegationMetadata,
    ownerProgram: d.ownerProgram,
    delegationProgram: d.delegationProgram,
    systemProgram: d.systemProgram,
  };
}
const roundView = (r) => ({
  status: r.status, asset: ASSETS[r.asset], strikeOffsetBps: r.strikeOffsetBps,
  bonusBps: r.bonusBps, poolUp: r.poolUp.toString(), poolDown: r.poolDown.toString(),
  openPrice: r.openPrice.toString(), strikePrice: r.strikePrice.toString(),
  endPrice: r.endPrice.toString(), outcome: r.outcome,
  bettingDeadline: r.bettingDeadline.toNumber(),
});
const playerView = (p) => ({
  balance: p.balance.toString(), activeAmount: p.activeAmount.toString(),
  activeSide: p.activeSide, wins: p.wins, played: p.played,
  withdrawnTotal: p.withdrawnTotal.toString(),
});

async function main() {
  log("program", programId.toBase58(), "payer", payer.publicKey.toBase58(),
      "player2", player2.publicKey.toBase58());
  evidence.payer = payer.publicKey.toBase58();
  evidence.player2 = player2.publicKey.toBase58();

  // Fund player2 with devnet SOL for fees (from builder wallet, devnet only).
  const bal2 = await withRetry(() => baseConn.getBalance(player2.publicKey), "player2 balance");
  if (bal2 < 0.02 * LAMPORTS_PER_SOL) {
    const tx = new Transaction().add(SystemProgram.transfer({
      fromPubkey: payer.publicKey, toPubkey: player2.publicKey,
      lamports: 0.05 * LAMPORTS_PER_SOL,
    }));
    const { blockhash } = await baseConn.getLatestBlockhash("confirmed");
    tx.recentBlockhash = blockhash; tx.feePayer = payer.publicKey; tx.sign(payer);
    const sig = await baseConn.sendRawTransaction(tx.serialize());
    await waitFor(async () => {
      const st = (await baseConn.getSignatureStatus(sig, { searchTransactionHistory: true })).value;
      if (st?.err) throw new Error("fund tx failed " + JSON.stringify(st.err));
      return st && ["confirmed", "finalized"].includes(st.confirmationStatus) ? st : null;
    }, "fund-player2 confirmed", 120_000);
    evidence.steps.push({ name: "fund-player2-devnet-sol", signature: sig, at: new Date().toISOString() });
    log("fund-player2", sig);
  }

  const ledger1 = pda([Buffer.from("player"), payer.publicKey.toBuffer()]);
  const ledger2 = pda([Buffer.from("player"), player2.publicKey.toBuffer()]);
  evidence.ledger1 = ledger1.toBase58();
  evidence.ledger2 = ledger2.toBase58();

  for (const [prog, kp, ledger, label] of [
    [base, payer, ledger1, "init-player-1"], [base2, player2, ledger2, "init-player-2"],
  ]) {
    const existing = await withRetry(() => prog.account.playerBalance.fetchNullable(ledger), label);
    if (!existing) {
      await sendMethod(baseConn, prog.methods.initPlayer().accounts({
        payer: kp.publicKey, playerBalance: ledger, systemProgram: SystemProgram.programId,
      }), kp, label);
    } else log(label, "already exists", JSON.stringify(playerView(existing)));
  }

  // Create round + VRF deal.
  const roundId = new anchor.BN(Math.floor(Date.now() / 1000));
  const round = pda([Buffer.from("round"), payer.publicKey.toBuffer(), roundId.toArrayLike(Buffer, "le", 8)]);
  const [programIdentity] = PublicKey.findProgramAddressSync([Buffer.from("identity")], programId);
  evidence.roundId = roundId.toString();
  evidence.round = round.toBase58();
  save();
  await sendMethod(baseConn, base.methods.createRound(roundId).accounts({
    payer: payer.publicKey, round, oracleQueue: DEFAULT_QUEUE, programIdentity,
    vrfProgram: VRF_PROGRAM, slotHashes: SYSVAR_SLOT_HASHES_PUBKEY,
    systemProgram: SystemProgram.programId,
  }), payer, "create-round");
  const dealt = await waitFor(async () => {
    const r = await base.account.round.fetch(round);
    return r.status === 1 ? r : null;
  }, "VRF callback deals the round", 150_000, 3_000);
  evidence.dealtCard = roundView(dealt);
  save();
  log("dealt", JSON.stringify(evidence.dealtCard));
  const feed = FEEDS[dealt.asset];

  // Delegate round + both ledgers to the ER.
  await sendMethod(baseConn, base.methods.delegateRound(roundId).accounts({
    payer: payer.publicKey, creator: payer.publicKey, round,
    ...delegateAccountsFor("round", round),
  }), payer, "delegate-round");
  await sendMethod(baseConn, base.methods.delegatePlayer().accounts({
    payer: payer.publicKey, playerBalance: ledger1,
    ...delegateAccountsFor("playerBalance", ledger1),
  }), payer, "delegate-player-1");
  await sendMethod(baseConn, base2.methods.delegatePlayer().accounts({
    payer: player2.publicKey, playerBalance: ledger2,
    ...delegateAccountsFor("playerBalance", ledger2),
  }), player2, "delegate-player-2");

  await waitFor(async () => {
    const r = await er.account.round.fetch(round);
    return r.status === 1 ? r : null;
  }, "round visible in ER", 120_000);
  await waitFor(() => er.account.playerBalance.fetch(ledger1), "ledger1 visible in ER", 120_000);
  await waitFor(() => er.account.playerBalance.fetch(ledger2), "ledger2 visible in ER", 120_000);

  // Open from oracle + bets, all inside the ER. Measure bet latency.
  await sendMethod(erConn, er.methods.openRound().accounts({
    payer: payer.publicKey, round, oracleFeed: feed,
  }), payer, "open-round-er");
  const opened = await er.account.round.fetch(round);
  evidence.opened = roundView(opened);
  save();
  log("opened", JSON.stringify(evidence.opened));

  let t0 = Date.now();
  await sendMethod(erConn, er.methods.placeBet(1, new anchor.BN(100)).accounts({
    payer: payer.publicKey, playerBalance: ledger1, round,
  }), payer, "place-bet-up-100-er");
  evidence.betLatencyMs = Date.now() - t0;
  t0 = Date.now();
  await sendMethod(erConn, er2.methods.placeBet(2, new anchor.BN(50)).accounts({
    payer: player2.publicKey, playerBalance: ledger2, round,
  }), player2, "place-bet-down-50-er");
  evidence.bet2LatencyMs = Date.now() - t0;
  const afterBets = await er.account.round.fetch(round);
  evidence.afterBets = roundView(afterBets);
  if (afterBets.poolUp.toNumber() !== 100 || afterBets.poolDown.toNumber() !== 50) {
    throw new Error(`pool mismatch: ${JSON.stringify(evidence.afterBets)}`);
  }
  save();
  log("pools verified", JSON.stringify(evidence.afterBets), "bet latency ms", evidence.betLatencyMs);

  // Wait out the 60s betting window, then lock + settle from oracle.
  const waitMs = Math.max(0, opened.bettingDeadline.toNumber() * 1000 - Date.now()) + 3_000;
  log(`waiting ${Math.round(waitMs / 1000)}s for betting deadline`);
  await new Promise((r) => setTimeout(r, waitMs));
  await sendMethod(erConn, er.methods.lockRound().accounts({
    payer: payer.publicKey, round,
  }), payer, "lock-round-er");
  await sendMethod(erConn, er.methods.settleRound().accounts({
    payer: payer.publicKey, round, oracleFeed: feed,
  }), payer, "settle-round-er");
  const settled = await er.account.round.fetch(round);
  evidence.settled = roundView(settled);
  save();
  log("settled", JSON.stringify(evidence.settled));

  await sendMethod(erConn, er.methods.claimPayout().accounts({
    payer: payer.publicKey, playerBalance: ledger1, round,
  }), payer, "claim-payout-1-er");
  await sendMethod(erConn, er2.methods.claimPayout().accounts({
    payer: player2.publicKey, playerBalance: ledger2, round,
  }), player2, "claim-payout-2-er");
  evidence.ledger1AfterClaim = playerView(await er.account.playerBalance.fetch(ledger1));
  evidence.ledger2AfterClaim = playerView(await er.account.playerBalance.fetch(ledger2));
  save();
  log("claims", JSON.stringify(evidence.ledger1AfterClaim), JSON.stringify(evidence.ledger2AfterClaim));

  // Commit + undelegate everything back to base layer.
  await sendMethod(erConn, er.methods.commitRound().accounts({
    payer: payer.publicKey, round, magicContext: MAGIC_CONTEXT, magicProgram: MAGIC_PROGRAM,
  }), payer, "commit-round-er");
  await sendMethod(erConn, er.methods.undelegateRound().accounts({
    payer: payer.publicKey, round, magicContext: MAGIC_CONTEXT, magicProgram: MAGIC_PROGRAM,
  }), payer, "undelegate-round-er");
  await sendMethod(erConn, er.methods.undelegatePlayer().accounts({
    payer: payer.publicKey, playerBalance: ledger1,
    magicContext: MAGIC_CONTEXT, magicProgram: MAGIC_PROGRAM,
  }), payer, "undelegate-player-1-er");
  await sendMethod(erConn, er2.methods.undelegatePlayer().accounts({
    payer: player2.publicKey, playerBalance: ledger2,
    magicContext: MAGIC_CONTEXT, magicProgram: MAGIC_PROGRAM,
  }), player2, "undelegate-player-2-er");

  const baseRound = await waitFor(async () => {
    const info = await baseConn.getAccountInfo(round, "confirmed");
    if (!info || info.owner.toBase58() !== programId.toBase58()) return null;
    const r = await base.account.round.fetch(round);
    return r.status === 5 ? r : null;
  }, "round back on base layer settled", 240_000);
  evidence.baseRoundFinal = roundView(baseRound);
  const baseLedger1 = await waitFor(async () => {
    const info = await baseConn.getAccountInfo(ledger1, "confirmed");
    if (!info || info.owner.toBase58() !== programId.toBase58()) return null;
    return base.account.playerBalance.fetch(ledger1);
  }, "ledger1 back on base layer", 240_000);
  evidence.ledger1BaseFinal = playerView(baseLedger1);
  save();
  log("base final", JSON.stringify(evidence.baseRoundFinal), JSON.stringify(evidence.ledger1BaseFinal));

  // Withdraw play balance on base layer.
  await sendMethod(baseConn, base.methods.withdraw(new anchor.BN(10)).accounts({
    payer: payer.publicKey, playerBalance: ledger1,
  }), payer, "withdraw-10-base");
  evidence.ledger1AfterWithdraw = playerView(await base.account.playerBalance.fetch(ledger1));
  evidence.completedAt = new Date().toISOString();
  evidence.result = "full game round proven: VRF deal -> delegate -> ER open/bets/lock/settle/claim -> commit+undelegate -> withdraw";
  save();
  log("GAME E2E COMPLETE", JSON.stringify(evidence, null, 2));
  process.exit(0);
}

main().catch((e) => {
  console.error("GAME E2E FAILED:", e?.message ?? e);
  if (e?.logs) console.error(e.logs.join("\n"));
  evidence.failure = { at: new Date().toISOString(), message: String(e?.message ?? e), logs: e?.logs ?? null };
  save();
  process.exit(1);
});
