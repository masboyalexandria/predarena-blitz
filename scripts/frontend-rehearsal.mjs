// Judge-path rehearsal: fresh burner + house keypairs, raw instruction
// encoding identical to app/onchain.js (no Anchor client), funded with
// devnet SOL from the builder wallet (RPC airdrop faucet is closed;
// the web UI falls back to faucet.solana.com). Full round, verified.
import { Connection, Keypair, PublicKey, SystemProgram, Transaction, TransactionInstruction, LAMPORTS_PER_SOL } from "@solana/web3.js";
import { readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BASE = new Connection("https://api.devnet.solana.com", "confirmed");
const ERC = new Connection("https://devnet.magicblock.app", "confirmed");
const PID = new PublicKey("CgzSumu5hJu5AEuPESKpEekawhw2GfHZ3z4VbyTahEuB");
const DELEG = new PublicKey("DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh");
const MAGIC = new PublicKey("Magic11111111111111111111111111111111111111");
const MCTX = new PublicKey("MagicContext1111111111111111111111111111111");
const VRF = new PublicKey("Vrf1RNUjXmQGjmQrQLvJHs9SNkvDJEsRVFPkfSQUwGz");
const QUEUE = new PublicKey("Cuj97ggrhhidhbu39TijNVqE74xvKJ69gDervRUXAxGh");
const SLOT_HASHES = new PublicKey("SysvarS1otHashes111111111111111111111111111");
const FEEDS = ["ENYwebBThHzmzwPLAQvCucUTsjyfBSZdD9ViXksS4jPu",
  "71wtTRDY8Gxgw56bXFt2oc6qeAbTxzStdNiC425Z51sr",
  "5vaYr1hpv8yrSpu8w3K95x22byYxUJCCNCSYJtqVWPvG"].map((s) => new PublicKey(s));
const ASSETS = ["SOL", "BTC", "ETH"];
const DISC = {
  init_player: [114,27,219,144,50,15,228,66], create_round: [229,218,236,169,231,80,134,112],
  delegate_round: [4,60,37,224,19,130,106,111], delegate_player: [235,159,245,102,161,199,254,89],
  open_round: [66,235,123,240,8,35,185,159], place_bet: [222,62,67,220,63,166,126,33],
  lock_round: [68,124,43,230,30,44,248,227], settle_round: [40,101,18,1,31,129,52,77],
  claim_payout: [127,240,132,62,227,198,146,133], commit_round: [229,102,157,34,152,217,15,70],
  undelegate_round: [158,187,73,237,216,44,132,162],
  undelegate_player: [230,242,176,199,120,26,119,243], withdraw: [183,18,70,156,148,109,161,34],
};
const u64le = (n) => { const b = new Uint8Array(8); new DataView(b.buffer).setBigUint64(0, BigInt(n), true); return b; };
const meta = (pubkey, s, w) => ({ pubkey, isSigner: !!s, isWritable: !!w });
const pda = (seeds, prog) => PublicKey.findProgramAddressSync(seeds, prog || PID)[0];
const ledgerOf = (kp) => pda([Buffer.from("player"), kp.publicKey.toBuffer()]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ix = (name, keys, extra) => new TransactionInstruction({
  programId: PID, keys, data: Buffer.from([...DISC[name], ...(extra || [])]) });
const delegKeys = (acct) => [
  meta(pda([Buffer.from("buffer"), acct.toBuffer()]), false, true),
  meta(pda([Buffer.from("delegation"), acct.toBuffer()], DELEG), false, true),
  meta(pda([Buffer.from("delegation-metadata"), acct.toBuffer()], DELEG), false, true),
  meta(acct, false, true), meta(PID), meta(DELEG), meta(SystemProgram.programId),
];
function parseRound(buf) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  return { status: buf[48], asset: buf[49], offsetBps: dv.getInt16(50, true),
    bonusBps: dv.getUint16(52, true), poolUp: Number(dv.getBigUint64(134, true)),
    poolDown: Number(dv.getBigUint64(142, true)), strike: Number(dv.getBigInt64(158, true)) / 1e8,
    end: Number(dv.getBigInt64(166, true)) / 1e8, deadline: Number(dv.getBigInt64(182, true)),
    outcome: buf[198] };
}
function parsePlayer(buf) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  return { balance: Number(dv.getBigUint64(40, true)) };
}
const builder = Keypair.fromSecretKey(Uint8Array.from(
  JSON.parse(readFileSync(join(homedir(), ".config/solana/predarena-devnet.json"), "utf8"))));
const burner = Keypair.generate(), house = Keypair.generate();
const evidence = { burner: burner.publicKey.toBase58(), house: house.publicKey.toBase58(),
  steps: [], startedAt: new Date().toISOString(),
  note: "fresh burners, raw ix encoding identical to app/onchain.js; funded from builder (RPC airdrop faucet closed)" };
const save = () => writeFileSync(join(ROOT, "evidence/frontend-rehearsal-2026-12-18.json"),
  JSON.stringify(evidence, null, 2) + "\n");
const log = (...a) => console.log(new Date().toISOString(), ...a);

async function send(conn, kp, instruction, what) {
  const tx = new Transaction().add(instruction);
  tx.recentBlockhash = (await conn.getLatestBlockhash("confirmed")).blockhash;
  tx.feePayer = kp.publicKey; tx.sign(kp);
  const sig = await conn.sendRawTransaction(tx.serialize(), { skipPreflight: false });
  for (let i = 0; i < 80; i++) {
    const st = (await conn.getSignatureStatus(sig, { searchTransactionHistory: true }).catch(() => ({ value: null }))).value;
    if (st?.err) throw new Error(what + " failed " + JSON.stringify(st.err));
    if (st && ["confirmed", "finalized"].includes(st.confirmationStatus)) {
      evidence.steps.push({ name: what, signature: sig }); save(); log(what, sig); return sig;
    }
    await sleep(1500);
  }
  throw new Error(what + " timeout " + sig);
}
async function ensureLedger(kp, label) {
  const ledger = ledgerOf(kp);
  if (!(await BASE.getAccountInfo(ledger, "confirmed"))) {
    await send(BASE, kp, ix("init_player",
      [meta(kp.publicKey, true, true), meta(ledger, false, true), meta(SystemProgram.programId)]),
      label + " init_player");
  }
  const info = await BASE.getAccountInfo(ledger, "confirmed");
  if (info?.owner.equals(PID)) {
    await send(BASE, kp, ix("delegate_player",
      [meta(kp.publicKey, true, true), ...delegKeys(ledger)]), label + " delegate_player");
  }
  return ledger;
}

async function main() {
  log("burner", evidence.burner, "house", evidence.house);
  for (const kp of [burner, house]) {
    const tx = new Transaction().add(SystemProgram.transfer({
      fromPubkey: builder.publicKey, toPubkey: kp.publicKey, lamports: 0.05 * LAMPORTS_PER_SOL }));
    tx.recentBlockhash = (await BASE.getLatestBlockhash("confirmed")).blockhash;
    tx.feePayer = builder.publicKey; tx.sign(builder);
    const sig = await BASE.sendRawTransaction(tx.serialize());
    for (let i = 0; i < 80; i++) {
      const st = (await BASE.getSignatureStatus(sig, { searchTransactionHistory: true }).catch(() => ({ value: null }))).value;
      if (st && ["confirmed", "finalized"].includes(st.confirmationStatus)) break;
      if (i === 79) throw new Error("fund timeout");
      await sleep(1500);
    }
    evidence.steps.push({ name: "fund-" + kp.publicKey.toBase58().slice(0, 6), signature: sig });
    log("funded", kp.publicKey.toBase58(), sig);
  }
  await ensureLedger(burner, "burner");
  await ensureLedger(house, "house");
  const roundId = Math.floor(Date.now() / 1000);
  const round = pda([Buffer.from("round"), burner.publicKey.toBuffer(), Buffer.from(u64le(roundId))]);
  evidence.round = round.toBase58(); evidence.roundId = roundId; save();
  await send(BASE, burner, ix("create_round", [
    meta(burner.publicKey, true, true), meta(round, false, true), meta(QUEUE, false, true),
    meta(pda([Buffer.from("identity")])), meta(VRF), meta(SLOT_HASHES), meta(SystemProgram.programId),
  ], u64le(roundId)), "create_round");
  let card = null;
  for (let i = 0; i < 60; i++) {
    const info = await BASE.getAccountInfo(round, "confirmed");
    if (info) { card = parseRound(info.data); if (card.status === 1) break; }
    await sleep(2000);
  }
  if (card?.status !== 1) throw new Error("VRF deal timeout");
  evidence.card = { ...card, assetName: ASSETS[card.asset] }; save();
  log("dealt", JSON.stringify(evidence.card));
  await send(BASE, burner, ix("delegate_round", [
    meta(burner.publicKey, true, true), meta(burner.publicKey), ...delegKeys(round),
  ], u64le(roundId)), "delegate_round");
  for (let i = 0; i < 40; i++) {
    const info = await ERC.getAccountInfo(round, "confirmed").catch(() => null);
    if (info && parseRound(info.data).status === 1) break;
    await sleep(1500);
  }
  await send(ERC, burner, ix("open_round", [
    meta(burner.publicKey, true, true), meta(round, false, true), meta(FEEDS[card.asset]),
  ]), "open_round");
  const opened = parseRound((await ERC.getAccountInfo(round, "confirmed")).data);
  evidence.opened = opened; save(); log("opened", JSON.stringify(opened));
  const t0 = Date.now();
  await send(ERC, burner, ix("place_bet", [
    meta(burner.publicKey, true, true), meta(ledgerOf(burner), false, true), meta(round, false, true),
  ], [1, ...u64le(100)]), "place_bet UP 100");
  evidence.betLatencyMs = Date.now() - t0;
  await send(ERC, house, ix("place_bet", [
    meta(house.publicKey, true, true), meta(ledgerOf(house), false, true), meta(round, false, true),
  ], [2, ...u64le(50)]), "house place_bet DOWN 50");
  const waitMs = Math.max(0, opened.deadline * 1000 - Date.now()) + 3000;
  log("waiting", Math.round(waitMs / 1000), "s");
  await sleep(waitMs);
  await send(ERC, burner, ix("lock_round",
    [meta(burner.publicKey, true, true), meta(round, false, true)]), "lock_round");
  await send(ERC, burner, ix("settle_round", [
    meta(burner.publicKey, true, true), meta(round, false, true), meta(FEEDS[card.asset]),
  ]), "settle_round");
  const settled = parseRound((await ERC.getAccountInfo(round, "confirmed")).data);
  evidence.settled = settled; save(); log("settled", JSON.stringify(settled));
  await send(ERC, burner, ix("claim_payout", [
    meta(burner.publicKey, true, true), meta(ledgerOf(burner), false, true), meta(round, false, true),
  ]), "claim_payout");
  await send(ERC, house, ix("claim_payout", [
    meta(house.publicKey, true, true), meta(ledgerOf(house), false, true), meta(round, false, true),
  ]), "house claim_payout");
  await send(ERC, burner, ix("commit_round", [
    meta(burner.publicKey, true, true), meta(round, false, true), meta(MAGIC), meta(MCTX, false, true),
  ]), "commit_round");
  await send(ERC, burner, ix("undelegate_round", [
    meta(burner.publicKey, true, true), meta(round, false, true), meta(MAGIC), meta(MCTX, false, true),
  ]), "undelegate_round");
  await send(ERC, burner, ix("undelegate_player", [
    meta(burner.publicKey, true, true), meta(ledgerOf(burner), false, true), meta(MAGIC), meta(MCTX, false, true),
  ]), "undelegate_player");
  await send(ERC, house, ix("undelegate_player", [
    meta(house.publicKey, true, true), meta(ledgerOf(house), false, true), meta(MAGIC), meta(MCTX, false, true),
  ]), "house undelegate_player");
  for (let i = 0; i < 60; i++) {
    const info = await BASE.getAccountInfo(ledgerOf(burner), "confirmed");
    if (info?.owner.equals(PID)) { evidence.burnerBalanceBase = parsePlayer(info.data).balance; break; }
    await sleep(2500);
  }
  await send(BASE, burner, ix("withdraw", [
    meta(burner.publicKey, true, true), meta(ledgerOf(burner), false, true),
  ], u64le(10)), "withdraw 10");
  const fin = await BASE.getAccountInfo(ledgerOf(burner), "confirmed");
  evidence.burnerBalanceAfterWithdraw = parsePlayer(fin.data).balance;
  evidence.completedAt = new Date().toISOString();
  evidence.result = "judge-path rehearsal passed with fresh burners and frontend raw encoding";
  save();
  log("REHEARSAL COMPLETE", JSON.stringify(evidence, null, 2));
  process.exit(0);
}
main().catch((e) => {
  console.error("REHEARSAL FAILED:", e.message);
  evidence.failure = { at: new Date().toISOString(), message: e.message }; save();
  process.exit(1);
});
