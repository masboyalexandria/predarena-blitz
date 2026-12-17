// Day-1 Ephemeral Rollup proof for PredArena Blitz (Solana Blitz v11).
//
// Lifecycle proven on devnet, in order, each step verified by reading the
// account back from the relevant endpoint:
//   initialize (base) -> delegate (base) -> increment x3 (ER)
//   -> commit (ER, state lands on base while still delegated)
//   -> increment x2 (ER) -> commit_and_undelegate (ER, ownership + final
//      state back on base)
//
// Signatures + observed state are written to evidence/er-proof-2026-12-15.json.
// Re-running is safe: steps already reflected on-chain are detected and
// skipped (initialize/delegate), counts are tracked relative to start.
//
// Usage: node scripts/er-proof.mjs
import * as anchor from "@coral-xyz/anchor";
import { Connection, Keypair, PublicKey, SystemProgram } from "@solana/web3.js";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BASE_RPC = "https://api.devnet.solana.com";
const ER_RPC = "https://devnet.magicblock.app";
const DELEGATION_PROGRAM = new PublicKey(
  "DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh"
);
const MAGIC_PROGRAM = new PublicKey("Magic11111111111111111111111111111111111111");
const MAGIC_CONTEXT = new PublicKey("MagicContext1111111111111111111111111111111");

const idl = JSON.parse(readFileSync(join(ROOT, "target/idl/predarena_blitz.json"), "utf8"));
const programId = new PublicKey(idl.address);
const payer = Keypair.fromSecretKey(
  Uint8Array.from(
    JSON.parse(readFileSync(join(homedir(), ".config/solana/predarena-devnet.json"), "utf8"))
  )
);
const wallet = new anchor.Wallet(payer);
const baseConn = new Connection(BASE_RPC, "confirmed");
const erConn = new Connection(ER_RPC, "confirmed");
const baseProgram = new anchor.Program(
  idl,
  new anchor.AnchorProvider(baseConn, wallet, { commitment: "confirmed" })
);
const erProgram = new anchor.Program(
  idl,
  new anchor.AnchorProvider(erConn, wallet, { commitment: "confirmed" })
);

const [counter] = PublicKey.findProgramAddressSync(
  [Buffer.from("counter"), payer.publicKey.toBuffer()],
  programId
);
const [bufferCounter] = PublicKey.findProgramAddressSync(
  [Buffer.from("buffer"), counter.toBuffer()],
  programId
);
const [delegationRecordCounter] = PublicKey.findProgramAddressSync(
  [Buffer.from("delegation"), counter.toBuffer()],
  DELEGATION_PROGRAM
);
const [delegationMetadataCounter] = PublicKey.findProgramAddressSync(
  [Buffer.from("delegation-metadata"), counter.toBuffer()],
  DELEGATION_PROGRAM
);

const EVIDENCE_PATH = join(ROOT, "evidence/er-proof-2026-12-15.json");
const evidence = existsSync(EVIDENCE_PATH)
  ? JSON.parse(readFileSync(EVIDENCE_PATH, "utf8"))
  : { steps: [] };
evidence.programId = programId.toBase58();
evidence.counter = counter.toBase58();
evidence.payer = payer.publicKey.toBase58();
evidence.baseRpc = BASE_RPC;
evidence.erRpc = ER_RPC;
const save = () => writeFileSync(EVIDENCE_PATH, JSON.stringify(evidence, null, 2) + "\n");
const log = (...a) => console.log(new Date().toISOString(), ...a);

function parseCount(data) {
  // Counter layout: 8 disc + 32 authority + u64 count (LE) + u8 bump
  return Number(data.readBigUInt64LE(40));
}
// Devnet RPC from this VM times out in waves; every read retries, and sends
// re-broadcast the SAME signed transaction (same signature = idempotent,
// never a duplicate increment).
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
async function readCounter(conn, label) {
  const info = await withRetry(
    () => conn.getAccountInfo(counter, "confirmed"),
    `readCounter ${label}`
  );
  if (!info) return null;
  return { owner: info.owner.toBase58(), count: parseCount(info.data), lamports: info.lamports, label };
}
async function sendMethod(conn, methodBuilder, what) {
  const tx = await methodBuilder.transaction();
  const { blockhash, lastValidBlockHeight } = await withRetry(
    () => conn.getLatestBlockhash("confirmed"),
    `blockhash ${what}`
  );
  tx.recentBlockhash = blockhash;
  tx.feePayer = payer.publicKey;
  tx.sign(payer);
  const raw = tx.serialize();
  const signature = await withRetry(
    () => conn.sendRawTransaction(raw, { skipPreflight: false, maxRetries: 0 }),
    `send ${what}`
  ).catch(async (e) => {
    // A timeout may mean the tx landed anyway; the signature is derivable
    // from the signed tx, so confirm by signature instead of resending a
    // fresh transaction.
    log(`send ${what} errored (${e.message?.slice(0, 120)}); checking by signature`);
    return anchor.utils.bytes.bs58.encode(tx.signature);
  });
  await waitFor(
    async () => {
      const st = await withRetry(
        () => conn.getSignatureStatus(signature, { searchTransactionHistory: true }),
        `status ${what}`,
        5
      ).catch(() => null);
      if (!st?.value) {
        // Re-broadcast the identical signed tx while blockhash may live.
        await conn.sendRawTransaction(raw, { skipPreflight: true, maxRetries: 0 }).catch(() => {});
        return null;
      }
      if (st.value.err) throw new Error(`${what} tx ${signature} failed: ${JSON.stringify(st.value.err)}`);
      return ["confirmed", "finalized"].includes(st.value.confirmationStatus) ? st.value : null;
    },
    `${what} tx ${signature} confirmed (lastValidBlockHeight ${lastValidBlockHeight})`,
    240_000,
    2_500
  );
  return signature;
}
async function waitFor(fn, what, timeoutMs = 120_000, intervalMs = 2_000) {
  const start = Date.now();
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() - start > timeoutMs) throw new Error(`timeout waiting for ${what}`);
    await new Promise((r) => setTimeout(r, intervalMs));
  }
}
async function recordStep(name, where, signature, extra = {}) {
  const step = { name, where, signature, at: new Date().toISOString(), ...extra };
  evidence.steps.push(step);
  save();
  log(name, where, signature, JSON.stringify(extra));
  return step;
}
async function verifyTx(conn, signature, where) {
  const tx = await waitFor(
    async () => withRetry(() => conn.getTransaction(signature, { commitment: "confirmed", maxSupportedTransactionVersion: 0 }), `getTransaction ${where}`, 5).catch(() => null),
    `${where} tx ${signature} to be readable`,
    60_000
  );
  if (tx.meta?.err) throw new Error(`${where} tx ${signature} failed on-chain: ${JSON.stringify(tx.meta.err)}`);
  log("verified tx", where, signature, "slot", tx.slot);
  return tx.slot;
}

async function main() {
  log("program", programId.toBase58(), "counter", counter.toBase58(), "payer", payer.publicKey.toBase58());
  const bal = await withRetry(() => baseConn.getBalance(payer.publicKey), "getBalance");
  log("payer devnet balance SOL", bal / 1e9);
  evidence.payerBalanceSolAtStart = bal / 1e9;
  save();

  // 1. initialize (base)
  let base = await readCounter(baseConn, "base");
  if (!base) {
    const sig = await sendMethod(
      baseConn,
      baseProgram.methods
        .initialize()
        .accounts({ payer: payer.publicKey, counter, systemProgram: SystemProgram.programId }),
      "initialize"
    );
    await recordStep("initialize", "base", sig);
    await verifyTx(baseConn, sig, "base");
    base = await readCounter(baseConn, "base");
  } else {
    log("counter already exists on base, skipping initialize", JSON.stringify(base));
  }
  log("base after initialize", JSON.stringify(base));
  const startCount = base.owner === programId.toBase58() ? base.count : null;

  // 2. delegate (base)
  if (base.owner === programId.toBase58()) {
    const sig = await sendMethod(
      baseConn,
      baseProgram.methods.delegate().accounts({
        payer: payer.publicKey,
        counter,
        bufferCounter,
        delegationRecordCounter,
        delegationMetadataCounter,
        ownerProgram: programId,
        delegationProgram: DELEGATION_PROGRAM,
        systemProgram: SystemProgram.programId,
      }),
      "delegate"
    );
    await recordStep("delegate", "base", sig);
    await verifyTx(baseConn, sig, "base");
  } else {
    log("counter already delegated (owner != program), skipping delegate", base.owner);
  }
  base = await waitFor(async () => {
    const b = await readCounter(baseConn, "base");
    return b && b.owner === DELEGATION_PROGRAM.toBase58() ? b : null;
  }, "base owner == delegation program");
  log("base after delegate (owner=delegation program)", JSON.stringify(base));
  evidence.baseAfterDelegate = base;
  save();

  // ER view: account cloned, owned by our program again inside the ER.
  const er0 = await waitFor(async () => {
    const e = await readCounter(erConn, "er");
    return e && e.owner === programId.toBase58() ? e : null;
  }, "counter visible in ER owned by program", 120_000);
  log("ER initial view", JSON.stringify(er0));
  evidence.erInitial = er0;
  save();
  const erStart = er0.count;
  if (startCount !== null && erStart !== startCount) {
    log("note: ER start count differs from base start count", erStart, startCount);
  }

  // 3. increment x3 in ER (measure latency)
  for (let i = 1; i <= 3; i++) {
    const t0 = Date.now();
    const sig = await sendMethod(
      erConn,
      erProgram.methods.increment().accounts({ payer: payer.publicKey, counter }),
      `increment-er-${i}`
    );
    const ms = Date.now() - t0;
    await recordStep(`increment-er-${i}`, "er", sig, { latencyMs: ms });
    await verifyTx(erConn, sig, "er");
  }
  const erAfter3 = await readCounter(erConn, "er");
  log("ER after 3 increments", JSON.stringify(erAfter3), "expected", erStart + 3);
  if (erAfter3.count !== erStart + 3) throw new Error("ER count mismatch after increments");
  evidence.erAfterIncrements = erAfter3;
  save();

  // 4. commit from ER: base state updates while still delegated
  const commitSig = await sendMethod(
    erConn,
    erProgram.methods.commit().accounts({
      payer: payer.publicKey,
      counter,
      magicContext: MAGIC_CONTEXT,
      magicProgram: MAGIC_PROGRAM,
    }),
    "commit"
  );
  await recordStep("commit", "er", commitSig);
  await verifyTx(erConn, commitSig, "er");
  const baseAfterCommit = await waitFor(async () => {
    const b = await readCounter(baseConn, "base");
    return b && b.count === erStart + 3 && b.owner === DELEGATION_PROGRAM.toBase58() ? b : null;
  }, "base count == ER count after commit (still delegated)", 180_000);
  log("base after commit (still delegated)", JSON.stringify(baseAfterCommit));
  evidence.baseAfterCommit = baseAfterCommit;
  save();

  // 5. increment x2 more in ER, then commit_and_undelegate
  for (let i = 4; i <= 5; i++) {
    const t0 = Date.now();
    const sig = await sendMethod(
      erConn,
      erProgram.methods.increment().accounts({ payer: payer.publicKey, counter }),
      `increment-er-${i}`
    );
    const ms = Date.now() - t0;
    await recordStep(`increment-er-${i}`, "er", sig, { latencyMs: ms });
    await verifyTx(erConn, sig, "er");
  }
  const erFinal = await readCounter(erConn, "er");
  log("ER final before undelegate", JSON.stringify(erFinal), "expected", erStart + 5);
  if (erFinal.count !== erStart + 5) throw new Error("ER final count mismatch");

  const undelegateSig = await sendMethod(
    erConn,
    erProgram.methods.undelegate().accounts({
      payer: payer.publicKey,
      counter,
      magicContext: MAGIC_CONTEXT,
      magicProgram: MAGIC_PROGRAM,
    }),
    "commit-and-undelegate"
  );
  await recordStep("commit-and-undelegate", "er", undelegateSig);
  await verifyTx(erConn, undelegateSig, "er");

  const baseFinal = await waitFor(async () => {
    const b = await readCounter(baseConn, "base");
    return b && b.owner === programId.toBase58() && b.count === erStart + 5 ? b : null;
  }, "base owner back to program with final count", 180_000);
  log("base final (owner=program, final count)", JSON.stringify(baseFinal));
  evidence.baseFinal = baseFinal;
  evidence.completedAt = new Date().toISOString();
  evidence.result =
    "delegate -> increment in ER -> commit -> commit_and_undelegate proven on devnet";
  save();
  log("ER PROOF COMPLETE", JSON.stringify(evidence, null, 2));
}

main().catch((e) => {
  console.error("ER PROOF FAILED:", e?.message ?? e);
  if (e?.logs) console.error(e.logs.join("\n"));
  evidence.failure = { at: new Date().toISOString(), message: String(e?.message ?? e), logs: e?.logs ?? null };
  save();
  process.exit(1);
});
