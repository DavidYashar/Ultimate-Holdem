/**
 * Ultimate Hold'em simulator: the deal, the qualification rule and the payouts.
 * One ante is one unit; the blind is one unit; the player's play bet is 0, 1, 2, 3 or 4.
 */

import { CAT, categoryOf, isRoyal, score7 } from './eval7.mjs';

/** A small seeded generator, so a run can be reproduced from its seed alone. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Nine cards drawn from a fresh deck: two hole, two dealer, five community. */
export function deal(rng) {
  const deck = new Uint8Array(52);
  for (let i = 0; i < 52; i += 1) deck[i] = i;
  for (let i = 0; i < 9; i += 1) {
    const j = i + Math.floor(rng() * (52 - i));
    const swap = deck[i];
    deck[i] = deck[j];
    deck[j] = swap;
  }
  return {
    hole: [deck[0], deck[1]],
    dealer: [deck[2], deck[3]],
    board: [deck[4], deck[5], deck[6], deck[7], deck[8]],
  };
}

/** The blind's paytable, in units of the blind, by category. */
export function blindPay(score) {
  const cat = categoryOf(score);
  if (cat === CAT.STRAIGHT_FLUSH) return isRoyal(score) ? 500 : 50;
  if (cat === CAT.QUADS) return 10;
  if (cat === CAT.FULL_HOUSE) return 3;
  if (cat === CAT.FLUSH) return 1.5;
  if (cat === CAT.STRAIGHT) return 1;
  return 0;
}

/**
 * Settle one round. `play` is the size of the play bet in ante units, 0 when the
 * player checked every street and folded.
 *
 * The dealer qualifies with a pair or better. A non-qualifying dealer pushes the ante
 * but does not protect the play or blind bets.
 */
export function settle(hole, dealer, board, play, folded = false) {
  // Folding at the river gives up the ante and the blind; the hand is never shown.
  if (folded) {
    return {
      playerScore: 0,
      dealerScore: 0,
      qualified: false,
      ante: -1,
      play: 0,
      blind: -1,
      net: -2,
      wager: 2,
    };
  }

  const board5 = [board[0], board[1], board[2], board[3], board[4]];
  const playerScore = score7([hole[0], hole[1], ...board5]);
  const dealerScore = score7([dealer[0], dealer[1], ...board5]);
  const qualified = categoryOf(dealerScore) >= CAT.PAIR;

  let ante = 0;
  let playNet = 0;
  let blind = 0;

  if (playerScore > dealerScore) {
    ante = qualified ? 1 : 0;
    playNet = play;
    blind = blindPay(playerScore);
  } else if (playerScore < dealerScore) {
    ante = qualified ? -1 : 0;
    playNet = -play;
    blind = -1;
  }

  return {
    playerScore,
    dealerScore,
    qualified,
    ante,
    play: playNet,
    blind,
    net: ante + playNet + blind,
    wager: 2 + play,
  };
}
