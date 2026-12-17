#!/usr/bin/env bash
# Reproducible build+deploy recipe, proven 15 Dec 2026 (day 1).
#
# Why not plain `anchor build && anchor deploy`:
# - Devnet cluster (solana-core 4.5.0) rejects sbpf v0/v2 executables at
#   deploy finalization: "Detected sbpf_version required by the executable
#   which are not enabled". Only sbpf v3 deployed successfully.
# - cargo-build-sbf from Solana 3.1.10 defaults to --arch v0 and its
#   platform-tools v1.52 cannot compile --arch v3; platform-tools v1.57 can.
# - Solana CLI 3.1.10 refuses to deploy a v3 ELF locally; CLI 4.4.2 deploys it.
# - anchor-lang is pinned =1.0.2 (MagicBlock docs + ephemeral-rollups-sdk
#   0.18.2 lockfile); transitive anchor-* crates are pinned to 1.0.2 in
#   Cargo.lock — do not `cargo update` them loose.
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$HOME/.cargo/bin:$HOME/.local/share/solana/install/active_release/bin:$PATH"
export TMPDIR="$PWD/.tmp"
mkdir -p .tmp

# 1. IDL + TS types (also builds a v0 .so, overwritten in step 2).
anchor build

# 2. Final executable: sbpf v3 via platform-tools v1.57.
cargo build-sbf --tools-version v1.57 --arch v3

# 3. Deploy/upgrade on devnet with Solana CLI 4.4.2 (builder wallet).
SOL4="$HOME/.local/share/solana/install/releases/stable-1def29ed73e3b6ab84dae0a0df02658b412ae67a/solana-release/bin/solana"
"$SOL4" -k "$HOME/.config/solana/predarena-devnet.json" program deploy \
  --use-rpc \
  --program-id target/deploy/predarena_blitz-keypair.json \
  target/deploy/predarena_blitz.so \
  --url devnet
