import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { PublicKey, SystemProgram } from "@solana/web3.js";
import { assert } from "chai";
import { PredarenaBlitz } from "../target/types/predarena_blitz";

// Localnet unit coverage for the base-layer instructions. The Ephemeral
// Rollup lifecycle (delegate -> increment in ER -> commit -> undelegate)
// cannot run on a plain local validator; it is proven against devnet by
// scripts/er-proof.mjs, with signatures recorded in evidence/.
describe("predarena-blitz (base layer)", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);
  const program = anchor.workspace.PredarenaBlitz as Program<PredarenaBlitz>;
  const payer = provider.wallet.publicKey;
  const [counter] = PublicKey.findProgramAddressSync(
    [Buffer.from("counter"), payer.toBuffer()],
    program.programId
  );

  it("initializes the counter at 0", async () => {
    await program.methods
      .initialize()
      .accounts({ payer, counter, systemProgram: SystemProgram.programId })
      .rpc();
    const account = await program.account.counter.fetch(counter);
    assert.equal(account.count.toNumber(), 0);
    assert.equal(account.authority.toBase58(), payer.toBase58());
  });

  it("increments the counter", async () => {
    await program.methods.increment().accounts({ payer, counter }).rpc();
    const account = await program.account.counter.fetch(counter);
    assert.equal(account.count.toNumber(), 1);
  });
});
