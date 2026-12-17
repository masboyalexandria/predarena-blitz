// Candle Clash on-chain mode: burner wallet -> VRF-dealt round -> delegate
// to MagicBlock Ephemeral Rollup -> real ER bet transactions -> oracle
// settlement -> claim -> commit/undelegate -> withdraw. Devnet play money.
(function () {
  const W = window.solanaWeb3;
  const $ = (id) => document.getElementById(id);
  if (!W) { $("ocLog").textContent = "web3.js failed to load (CDN). Practice mode above still works."; return; }
  const { Connection, Keypair, PublicKey, SystemProgram, Transaction, TransactionInstruction } = W;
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
  const data = (name, extra) => new Uint8Array([...DISC[name], ...(extra || [])]);
  const meta = (pubkey, isSigner, isWritable) => ({ pubkey, isSigner: !!isSigner, isWritable: !!isWritable });
  const pda = (seeds, prog) => PublicKey.findProgramAddressSync(seeds, prog || PID)[0];
  const ledgerOf = (kp) => pda([Buffer.from("player"), kp.publicKey.toBuffer()]);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function loadKp(key) {
    try {
      const raw = localStorage.getItem(key);
      if (raw) return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(raw)));
    } catch (e) { /* fall through */ }
    const kp = Keypair.generate();
    localStorage.setItem(key, JSON.stringify([...kp.secretKey]));
    return kp;
  }
  let burner = loadKp("cc-burner"), house = loadKp("cc-house");
  let round = null, roundId = null, card = null, deadline = 0, busy = false;

  function log(msg, sig) {
    const link = sig ? ` <a target="_blank" href="https://explorer.solana.com/tx/${sig}?cluster=devnet">${sig.slice(0, 8)}…</a>` : "";
    $("ocLog").innerHTML = `<div>${new Date().toLocaleTimeString()} · ${msg}${link}</div>` + $("ocLog").innerHTML;
  }
  async function refreshBalances() {
    $("ocBurner").textContent = burner.publicKey.toBase58().slice(0, 8) + "…";
    $("ocHouse").textContent = house.publicKey.toBase58().slice(0, 8) + "…";
    try {
      const [b1, b2] = await Promise.all([BASE.getBalance(burner.publicKey), BASE.getBalance(house.publicKey)]);
      $("ocBurner").textContent += ` (${(b1 / 1e9).toFixed(3)} SOL)`;
      $("ocHouse").textContent += ` (${(b2 / 1e9).toFixed(3)} SOL)`;
    } catch (e) { /* RPC hiccup */ }
  }
  async function send(conn, kp, ix, what) {
    const tx = new Transaction().add(ix);
    tx.recentBlockhash = (await conn.getLatestBlockhash("confirmed")).blockhash;
    tx.feePayer = kp.publicKey;
    tx.sign(kp);
    const sig = await conn.sendRawTransaction(tx.serialize(), { skipPreflight: false });
    for (let i = 0; i < 60; i++) {
      const st = (await conn.getSignatureStatus(sig, { searchTransactionHistory: true })).value;
      if (st && st.err) throw new Error(what + " failed: " + JSON.stringify(st.err));
      if (st && (st.confirmationStatus === "confirmed" || st.confirmationStatus === "finalized")) {
        log(what + " ✓", sig); return sig;
      }
      await sleep(1500);
    }
    throw new Error(what + " confirmation timeout " + sig);
  }
  const ix = (name, keys, extra) => new TransactionInstruction({ programId: PID, keys, data: Buffer.from(data(name, extra)) });
  function delegKeys(acct) {
    return [
      meta(pda([Buffer.from("buffer"), acct.toBuffer()]), false, true),
      meta(pda([Buffer.from("delegation"), acct.toBuffer()], DELEG), false, true),
      meta(pda([Buffer.from("delegation-metadata"), acct.toBuffer()], DELEG), false, true),
      meta(acct, false, true), meta(PID), meta(DELEG), meta(SystemProgram.programId),
    ];
  }
  function parseRound(buf) {
    const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    return {
      status: buf[48], asset: buf[49], offsetBps: dv.getInt16(50, true), bonusBps: dv.getUint16(52, true),
      poolUp: Number(dv.getBigUint64(134, true)), poolDown: Number(dv.getBigUint64(142, true)),
      strike: Number(dv.getBigInt64(158, true)) / 1e8, end: Number(dv.getBigInt64(166, true)) / 1e8,
      deadline: Number(dv.getBigInt64(182, true)), outcome: buf[198],
    };
  }
  function parsePlayer(buf) {
    const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    return { balance: Number(dv.getBigUint64(40, true)), activeAmount: Number(dv.getBigUint64(81, true)) };
  }
  async function fetchRound(conn) {
    const info = await conn.getAccountInfo(round, "confirmed");
    return info ? parseRound(info.data) : null;
  }
  async function ensureLedger(kp, label) {
    const ledger = ledgerOf(kp);
    const info = await BASE.getAccountInfo(ledger, "confirmed");
    if (!info) {
      await send(BASE, kp, ix("init_player",
        [meta(kp.publicKey, true, true), meta(ledger, false, true), meta(SystemProgram.programId)]),
        label + " init_player (1000 play)");
    }
    const info2 = await BASE.getAccountInfo(ledger, "confirmed");
    if (info2 && info2.owner.equals(PID)) {
      await send(BASE, kp, ix("delegate_player",
        [meta(kp.publicKey, true, true), ...delegKeys(ledger)]), label + " delegate_player → ER");
    } else log(label + " ledger already delegated");
    return ledger;
  }

  $("ocFund").onclick = async () => {
    if (busy) return; busy = true;
    try {
      for (const [kp, label] of [[burner, "burner"], [house, "house"]]) {
        const bal = await BASE.getBalance(kp.publicKey);
        if (bal > 0.05e9) { log(label + " already funded"); continue; }
        log("requesting devnet airdrop for " + label + "…");
        const sig = await BASE.requestAirdrop(kp.publicKey, 0.5e9);
        await BASE.confirmTransaction(sig, "confirmed");
        log(label + " airdrop ✓", sig);
      }
    } catch (e) {
      log("airdrop failed (" + e.message.slice(0, 80) + ") — fund manually at faucet.solana.com: " +
        burner.publicKey.toBase58() + " and " + house.publicKey.toBase58());
    }
    busy = false; refreshBalances();
  };

  $("ocStart").onclick = async () => {
    if (busy) return; busy = true;
    $("ocUp").disabled = $("ocDown").disabled = true;
    try {
      const ledgerB = await ensureLedger(burner, "burner");
      await ensureLedger(house, "house");
      roundId = Math.floor(Date.now() / 1000);
      round = pda([Buffer.from("round"), burner.publicKey.toBuffer(), Buffer.from(u64le(roundId))]);
      $("ocRound").textContent = round.toBase58().slice(0, 8) + "…";
      const identity = pda([Buffer.from("identity")]);
      await send(BASE, burner, ix("create_round", [
        meta(burner.publicKey, true, true), meta(round, false, true), meta(QUEUE, false, true),
        meta(identity), meta(VRF), meta(SLOT_HASHES), meta(SystemProgram.programId),
      ], u64le(roundId)), "create_round + VRF request (base)");
      log("waiting for VRF callback to deal the card…");
      for (let i = 0; i < 60; i++) {
        card = await fetchRound(BASE);
        if (card && card.status === 1) break;
        await sleep(2000);
      }
      if (!card || card.status !== 1) throw new Error("VRF callback did not land in time");
      log(`VRF dealt: ${ASSETS[card.asset]} strike offset ${card.offsetBps} bps, bonus ${(card.bonusBps / 10000).toFixed(2)}×`);
      await send(BASE, burner, ix("delegate_round", [
        meta(burner.publicKey, true, true), meta(burner.publicKey), ...delegKeys(round),
      ], u64le(roundId)), "delegate_round → ER");
      for (let i = 0; i < 40; i++) { const r = await fetchRound(ERC); if (r && r.status === 1) break; await sleep(1500); }
      await send(ERC, burner, ix("open_round", [
        meta(burner.publicKey, true, true), meta(round, false, true), meta(FEEDS[card.asset]),
      ]), "open_round from oracle (ER)");
      const opened = await fetchRound(ERC);
      deadline = opened.deadline;
      $("ocState").textContent = `${ASSETS[card.asset]} strike $${opened.strike.toFixed(2)} · bonus ${(card.bonusBps / 10000).toFixed(2)}× · pools UP ${opened.poolUp} / DOWN ${opened.poolDown}`;
      const led = await ERC.getAccountInfo(ledgerB, "confirmed");
      if (led) $("ocBalance").textContent = parsePlayer(led.data).balance + " play";
      log("betting open for 60s — place your bet");
      $("ocUp").disabled = $("ocDown").disabled = false;
    } catch (e) { log("ERROR: " + e.message.slice(0, 160)); }
    busy = false;
  };

  async function bet(side) {
    if (busy || !round) return; busy = true;
    $("ocUp").disabled = $("ocDown").disabled = true;
    try {
      const amt = Math.max(1, parseInt($("ocAmount").value || "100", 10));
      const t0 = Date.now();
      await send(ERC, burner, ix("place_bet", [
        meta(burner.publicKey, true, true), meta(ledgerOf(burner), false, true), meta(round, false, true),
      ], [side, ...u64le(amt)]), `place_bet ${side === 1 ? "UP" : "DOWN"} ${amt} (ER)`);
      log(`bet confirmed in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
      await send(ERC, house, ix("place_bet", [
        meta(house.publicKey, true, true), meta(ledgerOf(house), false, true), meta(round, false, true),
      ], [side === 1 ? 2 : 1, ...u64le(50)]), "house bot counter-bet 50 (ER)");
      const r = await fetchRound(ERC);
      $("ocState").textContent = `${ASSETS[card.asset]} strike $${r.strike.toFixed(2)} · pools UP ${r.poolUp} / DOWN ${r.poolDown}`;
      const waitMs = Math.max(0, deadline * 1000 - Date.now()) + 3000;
      log(`waiting ${Math.round(waitMs / 1000)}s for betting deadline…`);
      await sleep(waitMs);
      await send(ERC, burner, ix("lock_round", [meta(burner.publicKey, true, true), meta(round, false, true)]), "lock_round (ER)");
      await send(ERC, burner, ix("settle_round", [
        meta(burner.publicKey, true, true), meta(round, false, true), meta(FEEDS[card.asset]),
      ]), "settle_round from oracle (ER)");
      const s = await fetchRound(ERC);
      const outcome = s.outcome === 3 ? "FLAT — refund" : s.outcome === 1 ? "UP wins" : "DOWN wins";
      $("ocState").textContent = `strike $${s.strike.toFixed(2)} → end $${s.end.toFixed(2)} · ${outcome}`;
      log("settled: " + outcome);
      await send(ERC, burner, ix("claim_payout", [
        meta(burner.publicKey, true, true), meta(ledgerOf(burner), false, true), meta(round, false, true),
      ]), "claim_payout (ER)");
      await send(ERC, house, ix("claim_payout", [
        meta(house.publicKey, true, true), meta(ledgerOf(house), false, true), meta(round, false, true),
      ]), "house claim_payout (ER)");
      await send(ERC, burner, ix("commit_round", [
        meta(burner.publicKey, true, true), meta(round, false, true), meta(MAGIC), meta(MCTX, false, true),
      ]), "commit_round (ER → base)");
      await send(ERC, burner, ix("undelegate_round", [
        meta(burner.publicKey, true, true), meta(round, false, true), meta(MAGIC), meta(MCTX, false, true),
      ]), "undelegate_round (ER → base)");
      await send(ERC, burner, ix("undelegate_player", [
        meta(burner.publicKey, true, true), meta(ledgerOf(burner), false, true), meta(MAGIC), meta(MCTX, false, true),
      ]), "undelegate_player (ER → base)");
      await send(ERC, house, ix("undelegate_player", [
        meta(house.publicKey, true, true), meta(ledgerOf(house), false, true), meta(MAGIC), meta(MCTX, false, true),
      ]), "house undelegate_player (ER → base)");
      log("waiting for state to land back on base layer…");
      for (let i = 0; i < 60; i++) {
        const info = await BASE.getAccountInfo(ledgerOf(burner), "confirmed");
        if (info && info.owner.equals(PID)) {
          $("ocBalance").textContent = parsePlayer(info.data).balance + " play (base layer)";
          break;
        }
        await sleep(2500);
      }
      await send(BASE, burner, ix("withdraw", [
        meta(burner.publicKey, true, true), meta(ledgerOf(burner), false, true),
      ], u64le(10)), "withdraw 10 play (base)");
      const fin = await BASE.getAccountInfo(ledgerOf(burner), "confirmed");
      if (fin) $("ocBalance").textContent = parsePlayer(fin.data).balance + " play (base layer)";
      log("round complete ✓ — start another any time");
    } catch (e) { log("ERROR: " + e.message.slice(0, 200)); }
    busy = false; refreshBalances();
  }
  $("ocUp").onclick = () => bet(1);
  $("ocDown").onclick = () => bet(2);
  $("ocReset").onclick = () => {
    localStorage.removeItem("cc-burner"); localStorage.removeItem("cc-house");
    burner = loadKp("cc-burner"); house = loadKp("cc-house");
    round = null; log("burners reset — fund again"); refreshBalances();
  };
  refreshBalances();
})();
