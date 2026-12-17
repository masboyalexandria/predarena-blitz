//! PredArena Blitz — Candle Clash (Solana Blitz v11, MagicBlock "Play the Market").
//!
//! Day 1 (15 Dec 2026): counter program proving the full Ephemeral Rollup
//! lifecycle on devnet — initialize (base layer) -> delegate -> increment
//! (Ephemeral Rollup) -> commit -> commit_and_undelegate (state back on base
//! layer, ownership returned to this program). The Candle Clash game
//! instructions (arena, VRF-dealt rounds, ER bets, oracle settlement) build
//! on this lifecycle in the following days of the Blitz window.
//!
//! Built on PredArena (https://predarena.vercel.app), a pre-window product;
//! this program and its ER/VRF integration are built inside the Blitz
//! window 15-22 Dec 2026. Devnet + play money only.

use anchor_lang::prelude::*;
use anchor_lang::Discriminator;
use ephemeral_rollups_sdk::anchor::{commit, delegate, ephemeral, vrf, vrf_callback};
use ephemeral_rollups_sdk::cpi::DelegateConfig;
use ephemeral_rollups_sdk::ephem::MagicIntentBundleBuilder;
use ephemeral_rollups_sdk::vrf::consts::{program_identity_pubkey, DEFAULT_QUEUE};
use ephemeral_rollups_sdk::vrf::instructions::{
    create_request_randomness_ix_const, RequestRandomnessParams,
};
use ephemeral_rollups_sdk::vrf::types::SerializableAccountMeta;

declare_id!("CgzSumu5hJu5AEuPESKpEekawhw2GfHZ3z4VbyTahEuB");

/// Compile-time PDA(["identity"], this program): readonly signer on the VRF
/// randomness request CPI (see ephemeral-vrf-sdk 0.18.2 consts).
const PROGRAM_IDENTITY: Pubkey = program_identity_pubkey(&ID);

/// Round lifecycle states stored in `Round::status`.
pub const ROUND_PENDING_VRF: u8 = 0;
pub const ROUND_DEALT: u8 = 1;
pub const ROUND_EXPIRED: u8 = 2;
pub const ROUND_OPEN: u8 = 3;
pub const ROUND_LOCKED: u8 = 4;
pub const ROUND_SETTLED: u8 = 5;

/// Bet sides / settlement outcomes.
pub const SIDE_UP: u8 = 1;
pub const SIDE_DOWN: u8 = 2;
pub const OUTCOME_NONE: u8 = 0;
pub const OUTCOME_FLAT: u8 = 3; // refund (flat price or one-sided pool)

/// Play-money arena balance granted once per player PDA (devnet only).
pub const PLAY_START_BALANCE: u64 = 1_000;
/// Betting window length once a round is opened inside the ER.
pub const BETTING_SECS: i64 = 60;
/// Oracle publish_time must be at most this old at open/settle.
pub const ORACLE_MAX_AGE_SECS: i64 = 120;

/// MagicBlock Pyth Lazer price-feed accounts on the ER (verified live,
/// docs/oracle-spike.md). Price i64 LE at offset 73 (exponent -8),
/// publish_time i64 LE at offset 93.
pub const FEED_SOL: Pubkey = pubkey!("ENYwebBThHzmzwPLAQvCucUTsjyfBSZdD9ViXksS4jPu");
pub const FEED_BTC: Pubkey = pubkey!("71wtTRDY8Gxgw56bXFt2oc6qeAbTxzStdNiC425Z51sr");
pub const FEED_ETH: Pubkey = pubkey!("5vaYr1hpv8yrSpu8w3K95x22byYxUJCCNCSYJtqVWPvG");

pub fn feed_for_asset(asset: u8) -> Result<Pubkey> {
    match asset {
        ASSET_SOL => Ok(FEED_SOL),
        ASSET_BTC => Ok(FEED_BTC),
        ASSET_ETH => Ok(FEED_ETH),
        _ => err!(BlitzError::UnknownAsset),
    }
}

/// Read + validate an oracle feed account: exact feed key for the asset,
/// positive price, fresh publish_time. Returns price (exponent -8).
pub fn read_oracle_price(feed: &UncheckedAccount, asset: u8, now: i64) -> Result<i64> {
    require_keys_eq!(feed.key(), feed_for_asset(asset)?, BlitzError::WrongOracleFeed);
    let data = feed.try_borrow_data()?;
    require!(data.len() >= 101, BlitzError::OracleDataShort);
    let price = i64::from_le_bytes(data[73..81].try_into().unwrap());
    let publish_time = i64::from_le_bytes(data[93..101].try_into().unwrap());
    require!(price > 0, BlitzError::OraclePriceInvalid);
    require!(
        publish_time <= now + 30 && now - publish_time <= ORACLE_MAX_AGE_SECS,
        BlitzError::OracleStale
    );
    Ok(price)
}

/// A VRF callback arriving later than this after `create_round` is stale and
/// rejected (unfulfilled requests become purgeable ~120s after the request,
/// per MagicBlock VRF docs); the round can then be expired permissionlessly.
pub const VRF_TIMEOUT_SECS: i64 = 120;

/// Asset indices dealt by the VRF card (fixed list, PLAN.md §3c.1).
pub const ASSET_SOL: u8 = 0;
pub const ASSET_BTC: u8 = 1;
pub const ASSET_ETH: u8 = 2;

#[ephemeral]
#[program]
pub mod predarena_blitz {
    use super::*;

    /// Create the counter PDA on the base layer, count = 0.
    pub fn initialize(ctx: Context<Initialize>) -> Result<()> {
        let counter = &mut ctx.accounts.counter;
        counter.authority = ctx.accounts.payer.key();
        counter.count = 0;
        counter.bump = ctx.bumps.counter;
        msg!("counter initialized: {}", counter.key());
        Ok(())
    }

    /// Increment the counter. Runs on the base layer before delegation and
    /// inside the Ephemeral Rollup while delegated (same instruction).
    pub fn increment(ctx: Context<Increment>) -> Result<()> {
        let counter = &mut ctx.accounts.counter;
        counter.count = counter.count.checked_add(1).ok_or(BlitzError::Overflow)?;
        msg!("counter count: {}", counter.count);
        Ok(())
    }

    /// Delegate the counter PDA to the Ephemeral Rollup (base-layer tx).
    /// Ownership moves to the delegation program; the ER validator clones
    /// the account and executes `increment` against it at ER speed.
    pub fn delegate(ctx: Context<Delegate>) -> Result<()> {
        ctx.accounts.delegate_counter(
            &ctx.accounts.payer,
            &[b"counter", ctx.accounts.payer.key().as_ref()],
            DelegateConfig {
                // Manual commits only: state returns to base layer when we
                // explicitly commit / commit_and_undelegate.
                commit_frequency_ms: u32::MAX,
                validator: None,
            },
        )?;
        msg!("counter delegated: {}", ctx.accounts.counter.key());
        Ok(())
    }

    /// Commit the ER state back to the base layer, staying delegated.
    /// Must be sent to the Ephemeral Rollup endpoint.
    pub fn commit(ctx: Context<CommitCounter>) -> Result<()> {
        MagicIntentBundleBuilder::new(
            ctx.accounts.payer.to_account_info(),
            ctx.accounts.magic_context.to_account_info(),
            ctx.accounts.magic_program.to_account_info(),
        )
        .commit(&[ctx.accounts.counter.to_account_info()])
        .build_and_invoke()?;
        msg!("counter commit scheduled: {}", ctx.accounts.counter.key());
        Ok(())
    }

    /// Commit the final ER state and undelegate: ownership of the counter
    /// PDA returns to this program on the base layer.
    /// Must be sent to the Ephemeral Rollup endpoint.
    pub fn undelegate(ctx: Context<CommitCounter>) -> Result<()> {
        MagicIntentBundleBuilder::new(
            ctx.accounts.payer.to_account_info(),
            ctx.accounts.magic_context.to_account_info(),
            ctx.accounts.magic_program.to_account_info(),
        )
        .commit_and_undelegate(&[ctx.accounts.counter.to_account_info()])
        .build_and_invoke()?;
        msg!(
            "counter commit+undelegate scheduled: {}",
            ctx.accounts.counter.key()
        );
        Ok(())
    }

    /// Create a round PDA on the base layer and request MagicBlock VRF
    /// randomness to deal its card (asset / strike-offset band / bonus tier).
    /// The card itself is written later by `vrf_callback`, in a second
    /// transaction issued by the VRF program after on-chain proof
    /// verification — nobody (including us) can choose the card.
    ///
    /// Base layer, so the queue is `DEFAULT_QUEUE`; the ephemeral queue is
    /// only for requests issued from inside the Ephemeral Rollup.
    pub fn create_round(ctx: Context<CreateRound>, round_id: u64) -> Result<()> {
        let clock = Clock::get()?;
        let payer_key = ctx.accounts.payer.key();
        let round_key = ctx.accounts.round.key();
        let queue_key = ctx.accounts.oracle_queue.key();
        let round = &mut ctx.accounts.round;
        round.creator = payer_key;
        round.round_id = round_id;
        round.status = ROUND_PENDING_VRF;
        round.asset = 0;
        round.strike_offset_bps = 0;
        round.bonus_bps = 0;
        round.randomness = [0u8; 32];
        round.created_at = clock.unix_timestamp;
        round.dealt_at = 0;
        round.pool_up = 0;
        round.pool_down = 0;
        round.open_price = 0;
        round.strike_price = 0;
        round.end_price = 0;
        round.opened_at = 0;
        round.betting_deadline = 0;
        round.settled_at = 0;
        round.outcome = OUTCOME_NONE;
        round.bump = ctx.bumps.round;

        // Caller seed mixes the round PDA with slot + timestamp so the
        // creator does not fully control it (VRF best practice); the stored
        // copy lets anyone audit which request dealt this round.
        let mut caller_seed = round_key.to_bytes();
        for (i, b) in clock.slot.to_le_bytes().iter().enumerate() {
            caller_seed[i] ^= b;
        }
        for (i, b) in clock.unix_timestamp.to_le_bytes().iter().enumerate() {
            caller_seed[16 + i] ^= b;
        }
        round.caller_seed = caller_seed;
        // End the mutable borrow before the CPI through ctx.accounts.
        let _ = round;

        let ix = create_request_randomness_ix_const(
            RequestRandomnessParams {
                payer: payer_key,
                oracle_queue: queue_key,
                callback_program_id: ID,
                callback_discriminator: crate::instruction::VrfCallback::DISCRIMINATOR.to_vec(),
                // Callback accounts after the VRF identity signer that
                // #[vrf_callback] injects as the first account.
                accounts_metas: Some(vec![SerializableAccountMeta {
                    pubkey: round_key,
                    is_signer: false,
                    is_writable: true,
                }]),
                caller_seed,
                callback_args: None,
            },
            PROGRAM_IDENTITY,
        );
        ctx.accounts
            .invoke_signed_vrf(&ctx.accounts.payer.to_account_info(), &ix)?;
        msg!(
            "round {} created, VRF randomness requested: {}",
            round_id,
            round_key
        );
        Ok(())
    }

    /// VRF callback: only reachable via the VRF program, which signs with
    /// this program's scoped identity PDA (enforced by #[vrf_callback])
    /// after verifying the VRF proof on-chain. Derives and stores the round
    /// card from the verified randomness. Rejects rounds that are not
    /// pending (double-deal / already expired) and stale callbacks.
    pub fn vrf_callback(ctx: Context<VrfCallback>, randomness: [u8; 32]) -> Result<()> {
        let clock = Clock::get()?;
        let round = &mut ctx.accounts.round;
        require!(
            round.status == ROUND_PENDING_VRF,
            BlitzError::RoundNotPending
        );
        require!(
            clock.unix_timestamp <= round.created_at + VRF_TIMEOUT_SECS,
            BlitzError::StaleVrfCallback
        );

        // Independent 8-byte slices per card field.
        let asset_roll = u64::from_le_bytes(randomness[0..8].try_into().unwrap());
        let strike_roll = u64::from_le_bytes(randomness[8..16].try_into().unwrap());
        let bonus_roll = u64::from_le_bytes(randomness[16..24].try_into().unwrap()) % 100;

        round.asset = (asset_roll % 3) as u8; // SOL / BTC / ETH
        // Strike-offset band: -100..=+100 bps in 10 bps steps.
        round.strike_offset_bps = ((strike_roll % 21) as i16 - 10) * 10;
        // Bonus tier from the house bonus pool: 1.0x / 1.25x / 1.5x / 2.0x,
        // weighted 50 / 30 / 15 / 5.
        round.bonus_bps = match bonus_roll {
            0..=49 => 10_000,
            50..=79 => 12_500,
            80..=94 => 15_000,
            _ => 20_000,
        };
        round.randomness = randomness;
        round.dealt_at = clock.unix_timestamp;
        round.status = ROUND_DEALT;
        msg!(
            "round {} dealt: asset={} strike_offset_bps={} bonus_bps={}",
            round.round_id,
            round.asset,
            round.strike_offset_bps,
            round.bonus_bps
        );
        Ok(())
    }

    /// Permissionlessly expire a round whose VRF callback never landed
    /// within the timeout, so it cannot be dealt late or block refunds.
    pub fn expire_round(ctx: Context<ExpireRound>) -> Result<()> {
        let clock = Clock::get()?;
        let round = &mut ctx.accounts.round;
        require!(
            round.status == ROUND_PENDING_VRF,
            BlitzError::RoundNotPending
        );
        require!(
            clock.unix_timestamp > round.created_at + VRF_TIMEOUT_SECS,
            BlitzError::RoundNotExpired
        );
        round.status = ROUND_EXPIRED;
        msg!("round {} expired (VRF timeout)", round.round_id);
        Ok(())
    }

    /// Create a player play-money ledger PDA on the base layer.
    pub fn init_player(ctx: Context<InitPlayer>) -> Result<()> {
        let p = &mut ctx.accounts.player_balance;
        p.player = ctx.accounts.payer.key();
        p.balance = PLAY_START_BALANCE;
        p.active_round = Pubkey::default();
        p.active_side = 0;
        p.active_amount = 0;
        p.wins = 0;
        p.played = 0;
        p.withdrawn_total = 0;
        p.bump = ctx.bumps.player_balance;
        msg!("player ledger initialized: {} balance {}", p.key(), p.balance);
        Ok(())
    }

    /// Delegate a dealt round to the Ephemeral Rollup (base-layer tx).
    pub fn delegate_round(ctx: Context<DelegateRound>, round_id: u64) -> Result<()> {
        // Round must be dealt before delegation; status byte sits after
        // 8 disc + 32 creator + 8 round_id = offset 48.
        {
            let data = ctx.accounts.round.try_borrow_data()?;
            require!(data.len() > 48 && data[48] == ROUND_DEALT, BlitzError::RoundNotDealt);
        }
        let creator = ctx.accounts.creator.key();
        ctx.accounts.delegate_round(
            &ctx.accounts.payer,
            &[b"round", creator.as_ref(), &round_id.to_le_bytes()],
            DelegateConfig { commit_frequency_ms: u32::MAX, validator: None },
        )?;
        msg!("round delegated: {}", ctx.accounts.round.key());
        Ok(())
    }

    /// Delegate a player ledger to the Ephemeral Rollup (base-layer tx).
    pub fn delegate_player(ctx: Context<DelegatePlayer>) -> Result<()> {
        let player = ctx.accounts.payer.key();
        ctx.accounts.delegate_player_balance(
            &ctx.accounts.payer,
            &[b"player", player.as_ref()],
            DelegateConfig { commit_frequency_ms: u32::MAX, validator: None },
        )?;
        msg!("player ledger delegated: {}", ctx.accounts.player_balance.key());
        Ok(())
    }

    /// Open betting inside the ER: read the MagicBlock oracle feed for the
    /// dealt asset, fix strike = spot x (1 + dealt offset), start the
    /// betting window. Permissionless (any payer may open a dealt round).
    pub fn open_round(ctx: Context<OpenRound>) -> Result<()> {
        let clock = Clock::get()?;
        let round = &mut ctx.accounts.round;
        require!(round.status == ROUND_DEALT, BlitzError::RoundNotDealt);
        let price = read_oracle_price(&ctx.accounts.oracle_feed, round.asset, clock.unix_timestamp)?;
        round.open_price = price;
        round.strike_price = ((price as i128) * (10_000i128 + round.strike_offset_bps as i128) / 10_000i128) as i64;
        round.opened_at = clock.unix_timestamp;
        round.betting_deadline = clock.unix_timestamp + BETTING_SECS;
        round.status = ROUND_OPEN;
        msg!("round {} open: asset={} spot={} strike={} deadline={}",
            round.round_id, round.asset, price, round.strike_price, round.betting_deadline);
        Ok(())
    }

    /// Place one bet inside the ER: debit the player ledger, grow the
    /// parimutuel pool for the chosen side. One active bet per player.
    pub fn place_bet(ctx: Context<PlaceBet>, side: u8, amount: u64) -> Result<()> {
        let clock = Clock::get()?;
        require!(side == SIDE_UP || side == SIDE_DOWN, BlitzError::InvalidSide);
        require!(amount > 0, BlitzError::InvalidAmount);
        let round = &mut ctx.accounts.round;
        require!(round.status == ROUND_OPEN, BlitzError::RoundNotOpen);
        require!(clock.unix_timestamp < round.betting_deadline, BlitzError::BettingClosed);
        let p = &mut ctx.accounts.player_balance;
        require!(p.active_amount == 0, BlitzError::BetAlreadyActive);
        require!(p.balance >= amount, BlitzError::InsufficientBalance);
        p.balance -= amount;
        p.active_round = round.key();
        p.active_side = side;
        p.active_amount = amount;
        if side == SIDE_UP {
            round.pool_up = round.pool_up.checked_add(amount).ok_or(BlitzError::Overflow)?;
        } else {
            round.pool_down = round.pool_down.checked_add(amount).ok_or(BlitzError::Overflow)?;
        }
        msg!("bet: player={} round={} side={} amount={} pool_up={} pool_down={}",
            p.player, round.round_id, side, amount, round.pool_up, round.pool_down);
        Ok(())
    }

    /// Lock betting once the deadline passes (ER, permissionless).
    pub fn lock_round(ctx: Context<RoundOnly>) -> Result<()> {
        let clock = Clock::get()?;
        let round = &mut ctx.accounts.round;
        require!(round.status == ROUND_OPEN, BlitzError::RoundNotOpen);
        require!(clock.unix_timestamp >= round.betting_deadline, BlitzError::BettingStillOpen);
        round.status = ROUND_LOCKED;
        msg!("round {} locked: pool_up={} pool_down={}", round.round_id, round.pool_up, round.pool_down);
        Ok(())
    }

    /// Settle inside the ER from the same oracle feed: end price vs strike.
    /// Flat price or a one-sided pool refunds everyone.
    pub fn settle_round(ctx: Context<OpenRound>) -> Result<()> {
        let clock = Clock::get()?;
        let round = &mut ctx.accounts.round;
        require!(
            round.status == ROUND_LOCKED
                || (round.status == ROUND_OPEN && clock.unix_timestamp >= round.betting_deadline),
            BlitzError::RoundNotLocked
        );
        let price = read_oracle_price(&ctx.accounts.oracle_feed, round.asset, clock.unix_timestamp)?;
        round.end_price = price;
        round.outcome = if round.pool_up == 0 || round.pool_down == 0 || price == round.strike_price {
            OUTCOME_FLAT
        } else if price > round.strike_price {
            SIDE_UP
        } else {
            SIDE_DOWN
        };
        round.settled_at = clock.unix_timestamp;
        round.status = ROUND_SETTLED;
        msg!("round {} settled: strike={} end={} outcome={} pool_up={} pool_down={}",
            round.round_id, round.strike_price, price, round.outcome, round.pool_up, round.pool_down);
        Ok(())
    }

    /// Claim the active bet after settlement (ER): parimutuel share of the
    /// whole pool x dealt bonus tier; refund on flat; zero on a loss.
    /// Bonus above the pool is play-money house credit (devnet only).
    pub fn claim_payout(ctx: Context<PlaceBet>) -> Result<()> {
        let round = &ctx.accounts.round;
        require!(round.status == ROUND_SETTLED, BlitzError::RoundNotSettled);
        let p = &mut ctx.accounts.player_balance;
        require!(p.active_amount > 0 && p.active_round == round.key(), BlitzError::NoActiveBet);
        let amount = p.active_amount;
        let payout: u64 = if round.outcome == OUTCOME_FLAT {
            amount
        } else if p.active_side == round.outcome {
            let total = (round.pool_up as u128) + (round.pool_down as u128);
            let winning = if round.outcome == SIDE_UP { round.pool_up } else { round.pool_down } as u128;
            ((amount as u128) * total / winning * (round.bonus_bps as u128) / 10_000u128) as u64
        } else {
            0
        };
        if payout > amount { p.wins += 1; }
        p.played += 1;
        p.balance = p.balance.checked_add(payout).ok_or(BlitzError::Overflow)?;
        p.active_round = Pubkey::default();
        p.active_side = 0;
        p.active_amount = 0;
        msg!("claim: player={} round={} payout={} balance={}", p.player, round.round_id, payout, p.balance);
        Ok(())
    }

    /// Commit round ER state to base layer, staying delegated (ER tx).
    pub fn commit_round(ctx: Context<CommitRound>) -> Result<()> {
        MagicIntentBundleBuilder::new(
            ctx.accounts.payer.to_account_info(),
            ctx.accounts.magic_context.to_account_info(),
            ctx.accounts.magic_program.to_account_info(),
        )
        .commit(&[ctx.accounts.round.to_account_info()])
        .build_and_invoke()?;
        msg!("round commit scheduled: {}", ctx.accounts.round.key());
        Ok(())
    }

    /// Commit + undelegate the round back to the base layer (ER tx).
    pub fn undelegate_round(ctx: Context<CommitRound>) -> Result<()> {
        MagicIntentBundleBuilder::new(
            ctx.accounts.payer.to_account_info(),
            ctx.accounts.magic_context.to_account_info(),
            ctx.accounts.magic_program.to_account_info(),
        )
        .commit_and_undelegate(&[ctx.accounts.round.to_account_info()])
        .build_and_invoke()?;
        msg!("round commit+undelegate scheduled: {}", ctx.accounts.round.key());
        Ok(())
    }

    /// Commit player ledger ER state to base layer, staying delegated.
    pub fn commit_player(ctx: Context<CommitPlayer>) -> Result<()> {
        MagicIntentBundleBuilder::new(
            ctx.accounts.payer.to_account_info(),
            ctx.accounts.magic_context.to_account_info(),
            ctx.accounts.magic_program.to_account_info(),
        )
        .commit(&[ctx.accounts.player_balance.to_account_info()])
        .build_and_invoke()?;
        msg!("player commit scheduled: {}", ctx.accounts.player_balance.key());
        Ok(())
    }

    /// Commit + undelegate the player ledger to the base layer (ER tx).
    pub fn undelegate_player(ctx: Context<CommitPlayer>) -> Result<()> {
        MagicIntentBundleBuilder::new(
            ctx.accounts.payer.to_account_info(),
            ctx.accounts.magic_context.to_account_info(),
            ctx.accounts.magic_program.to_account_info(),
        )
        .commit_and_undelegate(&[ctx.accounts.player_balance.to_account_info()])
        .build_and_invoke()?;
        msg!("player commit+undelegate scheduled: {}", ctx.accounts.player_balance.key());
        Ok(())
    }

    /// Withdraw play balance on the base layer (after undelegation).
    /// Devnet play money: this burns ledger balance and records the total;
    /// no SPL moves. Blocked while a bet is active.
    pub fn withdraw(ctx: Context<Withdraw>, amount: u64) -> Result<()> {
        require!(amount > 0, BlitzError::InvalidAmount);
        let p = &mut ctx.accounts.player_balance;
        require!(p.active_amount == 0, BlitzError::BetAlreadyActive);
        require!(p.balance >= amount, BlitzError::InsufficientBalance);
        p.balance -= amount;
        p.withdrawn_total = p.withdrawn_total.checked_add(amount).ok_or(BlitzError::Overflow)?;
        msg!("withdraw: player={} amount={} balance={} withdrawn_total={}",
            p.player, amount, p.balance, p.withdrawn_total);
        Ok(())
    }
}

#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,

    #[account(
        init,
        payer = payer,
        space = 8 + Counter::INIT_SPACE,
        seeds = [b"counter", payer.key().as_ref()],
        bump
    )]
    pub counter: Account<'info, Counter>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Increment<'info> {
    pub payer: Signer<'info>,

    #[account(
        mut,
        seeds = [b"counter", payer.key().as_ref()],
        bump = counter.bump,
        constraint = counter.authority == payer.key() @ BlitzError::Unauthorized
    )]
    pub counter: Account<'info, Counter>,
}

#[delegate]
#[derive(Accounts)]
pub struct Delegate<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,

    /// CHECK: PDA address is constrained by seeds; left untyped because
    /// delegation changes the account owner to the delegation program.
    #[account(mut, del, seeds = [b"counter", payer.key().as_ref()], bump)]
    pub counter: UncheckedAccount<'info>,
}

#[commit]
#[derive(Accounts)]
pub struct CommitCounter<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,

    #[account(mut, seeds = [b"counter", payer.key().as_ref()], bump)]
    pub counter: Account<'info, Counter>,
}

/// #[vrf] injects program_identity / vrf_program / slot_hashes /
/// system_program and provides `invoke_signed_vrf`.
#[vrf]
#[derive(Accounts)]
#[instruction(round_id: u64)]
pub struct CreateRound<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,

    #[account(
        init,
        payer = payer,
        space = 8 + Round::INIT_SPACE,
        seeds = [b"round", payer.key().as_ref(), &round_id.to_le_bytes()],
        bump
    )]
    pub round: Account<'info, Round>,

    /// CHECK: MagicBlock VRF oracle queue (base layer). Address-constrained
    /// to the official default queue; the VRF program owns and mutates it.
    #[account(mut, address = DEFAULT_QUEUE)]
    pub oracle_queue: UncheckedAccount<'info>,
}

/// #[vrf_callback] injects `vrf_program_identity: Signer` as the first
/// account, constrained to this program's scoped VRF identity PDA.
#[vrf_callback]
#[derive(Accounts)]
pub struct VrfCallback<'info> {
    #[account(
        mut,
        seeds = [b"round", round.creator.as_ref(), &round.round_id.to_le_bytes()],
        bump = round.bump
    )]
    pub round: Account<'info, Round>,
}

#[derive(Accounts)]
pub struct InitPlayer<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,

    #[account(
        init,
        payer = payer,
        space = 8 + PlayerBalance::INIT_SPACE,
        seeds = [b"player", payer.key().as_ref()],
        bump
    )]
    pub player_balance: Account<'info, PlayerBalance>,

    pub system_program: Program<'info, System>,
}

#[delegate]
#[derive(Accounts)]
#[instruction(round_id: u64)]
pub struct DelegateRound<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,

    /// CHECK: round creator, part of the round PDA seeds.
    pub creator: UncheckedAccount<'info>,

    /// CHECK: PDA constrained by seeds; untyped because delegation changes
    /// the owner to the delegation program.
    #[account(mut, del, seeds = [b"round", creator.key().as_ref(), &round_id.to_le_bytes()], bump)]
    pub round: UncheckedAccount<'info>,
}

#[delegate]
#[derive(Accounts)]
pub struct DelegatePlayer<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,

    /// CHECK: PDA constrained by seeds; untyped for delegation.
    #[account(mut, del, seeds = [b"player", payer.key().as_ref()], bump)]
    pub player_balance: UncheckedAccount<'info>,
}

/// open_round / settle_round: payer + round + oracle feed account.
/// Feed key is validated in-program against the dealt asset.
#[derive(Accounts)]
pub struct OpenRound<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,

    #[account(
        mut,
        seeds = [b"round", round.creator.as_ref(), &round.round_id.to_le_bytes()],
        bump = round.bump
    )]
    pub round: Account<'info, Round>,

    /// CHECK: MagicBlock oracle feed; key + layout validated in handler.
    pub oracle_feed: UncheckedAccount<'info>,
}

/// place_bet / claim_payout: the betting player signs; their ledger PDA
/// and the round PDA are both delegated to the ER when this runs.
#[derive(Accounts)]
pub struct PlaceBet<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,

    #[account(
        mut,
        seeds = [b"player", payer.key().as_ref()],
        bump = player_balance.bump,
        constraint = player_balance.player == payer.key() @ BlitzError::Unauthorized
    )]
    pub player_balance: Account<'info, PlayerBalance>,

    #[account(
        mut,
        seeds = [b"round", round.creator.as_ref(), &round.round_id.to_le_bytes()],
        bump = round.bump
    )]
    pub round: Account<'info, Round>,
}

#[derive(Accounts)]
pub struct RoundOnly<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,

    #[account(
        mut,
        seeds = [b"round", round.creator.as_ref(), &round.round_id.to_le_bytes()],
        bump = round.bump
    )]
    pub round: Account<'info, Round>,
}

#[commit]
#[derive(Accounts)]
pub struct CommitRound<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,

    #[account(
        mut,
        seeds = [b"round", round.creator.as_ref(), &round.round_id.to_le_bytes()],
        bump = round.bump
    )]
    pub round: Account<'info, Round>,
}

#[commit]
#[derive(Accounts)]
pub struct CommitPlayer<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,

    #[account(
        mut,
        seeds = [b"player", payer.key().as_ref()],
        bump = player_balance.bump
    )]
    pub player_balance: Account<'info, PlayerBalance>,
}

#[derive(Accounts)]
pub struct Withdraw<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,

    #[account(
        mut,
        seeds = [b"player", payer.key().as_ref()],
        bump = player_balance.bump,
        constraint = player_balance.player == payer.key() @ BlitzError::Unauthorized
    )]
    pub player_balance: Account<'info, PlayerBalance>,
}

#[derive(Accounts)]
pub struct ExpireRound<'info> {
    pub payer: Signer<'info>,

    #[account(
        mut,
        seeds = [b"round", round.creator.as_ref(), &round.round_id.to_le_bytes()],
        bump = round.bump
    )]
    pub round: Account<'info, Round>,
}

/// One Candle Clash round. Created pending on the base layer, dealt by the
/// VRF callback (card fields below), then delegated to the Ephemeral Rollup
/// for betting in later instructions.
#[account]
#[derive(InitSpace)]
pub struct Round {
    pub creator: Pubkey,
    pub round_id: u64,
    /// ROUND_PENDING_VRF / ROUND_DEALT / ROUND_EXPIRED.
    pub status: u8,
    /// Dealt asset: ASSET_SOL / ASSET_BTC / ASSET_ETH (valid once dealt).
    pub asset: u8,
    /// Dealt strike offset from spot at lock time, in basis points.
    pub strike_offset_bps: i16,
    /// Dealt bonus tier in bps of payout (10_000 = 1.0x).
    pub bonus_bps: u16,
    /// Verified VRF output that dealt the card (zero until dealt).
    pub randomness: [u8; 32],
    /// Caller seed sent with the randomness request, for audit.
    pub caller_seed: [u8; 32],
    pub created_at: i64,
    pub dealt_at: i64,
    /// Parimutuel pools (play units), grown by place_bet inside the ER.
    pub pool_up: u64,
    pub pool_down: u64,
    /// Oracle prices, exponent -8. open/strike fixed at open_round,
    /// end fixed at settle_round.
    pub open_price: i64,
    pub strike_price: i64,
    pub end_price: i64,
    pub opened_at: i64,
    pub betting_deadline: i64,
    pub settled_at: i64,
    /// OUTCOME_NONE / SIDE_UP / SIDE_DOWN / OUTCOME_FLAT.
    pub outcome: u8,
    pub bump: u8,
}

/// Play-money ledger for one player. Delegated to the ER while betting;
/// committed/undelegated back to base layer for withdraw.
#[account]
#[derive(InitSpace)]
pub struct PlayerBalance {
    pub player: Pubkey,
    pub balance: u64,
    pub active_round: Pubkey,
    pub active_side: u8,
    pub active_amount: u64,
    pub wins: u32,
    pub played: u32,
    pub withdrawn_total: u64,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct Counter {
    pub authority: Pubkey,
    pub count: u64,
    pub bump: u8,
}

#[error_code]
pub enum BlitzError {
    #[msg("Counter overflow")]
    Overflow,
    #[msg("Only the counter authority may increment")]
    Unauthorized,
    #[msg("Round is not pending VRF dealing")]
    RoundNotPending,
    #[msg("VRF callback arrived after the round timeout")]
    StaleVrfCallback,
    #[msg("Round has not reached the VRF timeout yet")]
    RoundNotExpired,
    #[msg("Round is not dealt yet")]
    RoundNotDealt,
    #[msg("Round is not open for betting")]
    RoundNotOpen,
    #[msg("Betting window has closed")]
    BettingClosed,
    #[msg("Betting window is still open")]
    BettingStillOpen,
    #[msg("Round is not locked yet")]
    RoundNotLocked,
    #[msg("Round is not settled yet")]
    RoundNotSettled,
    #[msg("Invalid bet side")]
    InvalidSide,
    #[msg("Invalid amount")]
    InvalidAmount,
    #[msg("Insufficient play balance")]
    InsufficientBalance,
    #[msg("Player already has an active bet")]
    BetAlreadyActive,
    #[msg("No active bet on this round")]
    NoActiveBet,
    #[msg("Unknown asset")]
    UnknownAsset,
    #[msg("Oracle feed account does not match the dealt asset")]
    WrongOracleFeed,
    #[msg("Oracle feed data too short")]
    OracleDataShort,
    #[msg("Oracle price invalid")]
    OraclePriceInvalid,
    #[msg("Oracle price stale")]
    OracleStale,
}
