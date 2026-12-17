// VRF proof for PredArena Blitz (Solana Blitz v11, Candle Clash).
//
// create_round (base layer, CPI request to MagicBlock VRF DEFAULT_QUEUE)
//   -> oracle fulfills, VRF program CPIs vrf_callback with the scoped
//      identity signer after on-chain proof verification
//   -> round PDA read back: status=dealt, card fields re-derived locally
//      from the stored randomness and checked against the stored card.
//
// Usage: node scripts/vrf-proof.mjs [roundId]
import * as anchor from "@coral-xyz/anchor";
import { Connection, Keypair, PublicKey, SystemProgram, SYSVAR_SLOT_HASHES_PUBKEY } from "@solana/web3.js";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BASE_RPC = "https://api.devnet.solana.com";
const VRF_PROGRAM = new PublicKey("Vrf1RNUjXmQGjmQrQLvJHs9SNkvDJEsRVFPkfSQUwGz");
const DEFAULT_QUEUE = new PublicKey("Cuj97ggrhhidhbu39TijNVqE74xvKJ69gDervRUXAxGh");
const ASSETS = ["SOL", "BTC", "ETH"];

const idl = JSON.parse(readFileSync(join(ROOT, "target/idl/predarena_blitz.json"), "utf8"));
const programId = new PublicKey(idl.address);
const payer = Keypair.fromSecretKey(
  Uint8Array.from(
    JSON.parse(readFileSync(join(homedir(), ".config/solana/predarena-devnet.json"), "utf8"))
  )
);
const conn = new Connection(BASE_RPC, "confirmed");
const program = new anchor.Program(
  idl,
  new anchor.AnchorProvider(conn, new anchor.Wallet(payer), { commitment: "confirmed" })
);

const roundId = new anchor.BN(process.argv[2] ?? Math.floor(Date.now() / 1000));
const roundIdBuf = roundId.toArrayLike(Buffer, "le", 8);
const [round] = PublicKey.findProgramAddressSync(
  [Buffer.from("round"), payer.publicKey.toBuffer(), roundIdBuf],
  programId
);
const [programIdentity] = PublicKey.findProgramAddressSync([Buffer.from("identity")], programId);
const [scopedVrfIdentity] = PublicKey.findProgramAddressSync(
  [Buffer.from("identity"), programId.toBuffer()],
  VRF_PROGRAM
);

const EVIDENCE_PATH = join(ROOT, "evidence/vrf-proof-2026-12-16.json");
const evidence = existsSync(EVIDENCE_PATH)
  ? JSON.parse(readFileSync(EVIDENCE_PATH, "utf8"))
  : { rounds: [] };
const save = () => writeFileSync(EVIDENCE_PATH, JSON.stringify(evidence, null, 2) + "\n");
const log = (...a) => console.log(new Date().toISOString(), ...a);

async function withRetry(fn, what, tries = 15) {
  let lastErr;
  for (let i = 0; i < tries; i++) {
    try {
      return await fn();
    } catch (e) {
      lastErr = e;
      log(`retry ${what} (${i + 1}/${tries}): ${e.message?.slice(0, 120)}`);
      await new Promise((r) => setTimeout(r, 3_000));
    }
  }
  throw lastErr;
}

// Same derivation as vrf_callback in programs/predarena-blitz/src/lib.rs.
function deriveCard(randomness) {
  const u64 = (off) => randomness.readBigUInt64LE(off);
  const asset = Number(u64(0) % 3n);
  const strikeOffsetBps = (Number(u64(8) % 21n) - 10) * 10;
  const bonusRoll = Number(u64(16) % 100n);
  const bonusBps = bonusRoll <= 49 ? 10000 : bonusRoll <= 79 ? 12500 : bonusRoll <= 94 ? 15000 : 20000;
  return { asset, assetName: ASSETS[asset], strikeOffsetBps, bonusBps };
}

async function main() {
  log("program", programId.toBase58(), "round", round.toBase58(), "roundId", roundId.toString());
  log("payer", payer.publicKey.toBase58(), "scopedVrfIdentity", scopedVrfIdentity.toBase58());
  const bal = await withRetry(() => conn.getBalance(payer.publicKey), "getBalance");
  log("payer devnet balance SOL", bal / 1e9);

  const existing = await withRetry(
    () => program.account.round.fetchNullable(round),
    "fetch round (pre)"
  );
  let createSig = null;
  if (!existing) {
    // Retry-safe: a timed-out send may still have landed; check for the
    // round PDA before re-sending (init would fail on an existing round).
    for (let attempt = 1; ; attempt++) {
      try {
        createSig = await program.methods
          .createRound(roundId)
          .accounts({
            payer: payer.publicKey,
            round,
            oracleQueue: DEFAULT_QUEUE,
            programIdentity,
            vrfProgram: VRF_PROGRAM,
            slotHashes: SYSVAR_SLOT_HASHES_PUBKEY,
            systemProgram: SystemProgram.programId,
          })
          .rpc();
        break;
      } catch (e) {
        log(`createRound attempt ${attempt} failed: ${e.message?.slice(0, 160)}`);
        if (e.logs) log(e.logs.join("\n"));
        const landed = await program.account.round.fetchNullable(round).catch(() => null);
        if (landed) {
          log("round exists after failed send (tx landed), continuing");
          break;
        }
        if (attempt >= 8) throw e;
        await new Promise((r) => setTimeout(r, 5_000));
      }
    }
    log("create_round tx", createSig);
  } else {
    log("round already exists, status", existing.status);
  }

  // Wait for the oracle callback to deal the card (status 0 -> 1).
  const start = Date.now();
  let acct = null;
  for (;;) {
    acct = await withRetry(() => program.account.round.fetch(round), "fetch round");
    if (acct.status === 1) break;
    if (acct.status === 2) throw new Error("round expired before VRF callback landed");
    if (Date.now() - start > 150_000) throw new Error("timeout waiting for vrf_callback");
    log("waiting for vrf_callback, status", acct.status);
    await new Promise((r) => setTimeout(r, 3_000));
  }
  const callbackLatencyMs = Date.now() - start;

  const randomness = Buffer.from(acct.randomness);
  const derived = deriveCard(randomness);
  const stored = {
    asset: acct.asset,
    assetName: ASSETS[acct.asset],
    strikeOffsetBps: acct.strikeOffsetBps,
    bonusBps: acct.bonusBps,
  };
  if (JSON.stringify(derived) !== JSON.stringify(stored)) {
    throw new Error(`card mismatch: derived ${JSON.stringify(derived)} stored ${JSON.stringify(stored)}`);
  }
  if (randomness.every((b) => b === 0)) throw new Error("randomness is all zero");

  const record = {
    roundId: roundId.toString(),
    round: round.toBase58(),
    creator: payer.publicKey.toBase58(),
    createRoundTx: createSig,
    status: acct.status,
    card: stored,
    randomnessHex: randomness.toString("hex"),
    callerSeedHex: Buffer.from(acct.callerSeed).toString("hex"),
    createdAt: acct.createdAt.toNumber(),
    dealtAt: acct.dealtAt.toNumber(),
    callbackLatencyMs,
    queue: DEFAULT_QUEUE.toBase58(),
    scopedVrfIdentity: scopedVrfIdentity.toBase58(),
    verifiedAt: new Date().toISOString(),
  };
  evidence.programId = programId.toBase58();
  evidence.rounds.push(record);
  save();
  log("VRF PROOF COMPLETE", JSON.stringify(record, null, 2));
  process.exit(0); // anchor provider websocket would otherwise keep node alive
}

main().catch((e) => {
  console.error("VRF PROOF FAILED:", e?.message ?? e);
  if (e?.logs) console.error(e.logs.join("\n"));
  process.exit(1);
});
