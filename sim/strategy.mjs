/**
 * Ultimate Hold'em simulator: the decisions.
 *
 * Three policies, so the sheet can show a floor, a ceiling and a real player:
 *   random  - every legal action equally likely
 *   basic   - the published basic strategy card, encoded
 *   raise4  - a naive "always take the big raise" reference
 */

import { CAT, categoryOf, score7 } from './eval7.mjs';
import { blindPay, mulberry32, settle } from './game.mjs';

const rank = (card) => 2 + (card >> 2);
const suit = (card) => card & 3;

function boardPaired(board) {
  for (let i = 0; i < board.length; i += 1) {
    for (let j = i + 1; j < board.length; j += 1) {
      if (rank(board[i]) === rank(board[j])) return true;
    }
  }
  return false;
}

function maxSuitCount(cards) {
  const counts = [0, 0, 0, 0];
  for (const card of cards) counts[suit(card)] += 1;
  return Math.max(...counts);
}

/** Four consecutive ranks present, which is the open end of a straight draw. */
function openEnded(cards) {
  let mask = 0;
  for (const card of cards) mask |= 1 << rank(card);
  for (let hi = 14; hi >= 6; hi -= 1) {
    const run = [hi, hi - 1, hi - 2, hi - 3];
    if (run.every((r) => (mask & (1 << r)) !== 0)) return hi;
  }
  return 0;
}

/** The preflop four-times raise range from the published card. */
function preflopRaises(hole, mode = 'card') {
  const a = rank(hole[0]);
  const b = rank(hole[1]);
  const high = Math.max(a, b);
  const low = Math.min(a, b);
  const suited = suit(hole[0]) === suit(hole[1]);

  if (mode === 'tight') {
    if (a === b) return high >= 5;
    if (high === 14) return low >= 9;
    if (high === 13) return (suited && low >= 10) || low >= 12;
    if (high === 12 && suited) return low >= 11;
    return false;
  }

  if (a === b) return high >= 3; // pair of threes or better
  if (high === 14) return true; // ace with anything
  if (high === 13) return suited || low >= 5; // any suited king, or king with five or better
  if (high === 12) return (suited && low >= 6) || low >= 8; // queen-six suited, queen-eight or better
  if (high === 11) return (suited && low >= 8) || low === 10; // jack-eight suited, jack-ten
  return false;
}

export function basicPolicy(options = {}) {
  const riverMinCat = options.riverMinCat ?? 1;
  const flopDraws = options.flopDraws ?? true;
  const flopPairs = options.flopPairs ?? true;
  const riverTight = options.riverTight ?? false;
  const flushMinTop = options.flushMinTop ?? 2;
  const gutshotNut = options.gutshotNut ?? false;
  const name = options.name ?? 'basic';
  return {
    name,
    preflop(hole) {
      return preflopRaises(hole, options.preflopMode) ? 4 : 0;
    },
    flop(hole, board3) {
      const made = score7([hole[0], hole[1], ...board3]);
      const cat = categoryOf(made);
      const bPaired = boardPaired(board3);

      // A pair only counts when a hole card makes it. A paired board with two random
      // hole cards is a pair on the board, not a hand worth doubling the bet.
      const holePaired =
        rank(hole[0]) === rank(hole[1]) ||
        board3.some((card) => rank(card) === rank(hole[0]) || rank(card) === rank(hole[1]));

      if (flopPairs && cat >= CAT.PAIR && holePaired) {
        // A small pocket pair checks when the board is paired and every board card is higher.
        if (rank(hole[0]) === rank(hole[1]) && rank(hole[0]) <= 4 && bPaired) {
          const biggest = Math.min(...board3.map(rank));
          if (biggest > rank(hole[0])) return 0;
        }
        return 2;
      }

      if (!flopDraws) return bPaired && hole.some((card) => rank(card) === 14) ? 2 : 0;

      // Flush draw, four to a suit using at least one hole card. The threshold is the
      // rank of our own highest card in that suit, which is the nut level of the draw.
      const holeSuits = [suit(hole[0]), suit(hole[1])];
      const all = [...hole, ...board3];
      const counts = [0, 0, 0, 0];
      for (const card of all) counts[suit(card)] += 1;
      for (let s = 0; s < 4; s += 1) {
        if (counts[s] !== 4 || !holeSuits.includes(s)) continue;
        const top = Math.max(...all.filter((card) => suit(card) === s).map(rank));
        const under = board3.some((card) => rank(card) < Math.min(...hole.map(rank)));
        if (top >= flushMinTop || (flushMinTop > 14 && under)) return 2;
      }

      // Open ended straight draw using both hole cards, not the low end.
      const draw = openEnded(all);
      if (draw >= 10) {
        const used = [rank(hole[0]), rank(hole[1])];
        if (used.every((r) => r <= draw && r >= draw - 3) && !(used[0] === 8 && used[1] === 9)) {
          return 2;
        }
      }

      // A gutshot with the nut kicker is a bet in the published card.
      if (gutshotNut) {
        let mask = 0;
        for (const card of all) mask |= 1 << rank(card);
        for (let hi = 14; hi >= 6; hi -= 1) {
          const run = [hi, hi - 1, hi - 2, hi - 3, hi - 4];
          const present = run.filter((r) => (mask & (1 << r)) !== 0).length;
          if (present === 4 && hole.some((card) => rank(card) === 14)) return 2;
        }
      }

      // Paired board with an ace in hand.
      if (bPaired && hole.some((card) => rank(card) === 14)) return 2;
      return 0;
    },
    river(hole, board5) {
      const hand = score7([hole[0], hole[1], ...board5]);
      const cat = categoryOf(hand);
      const boardHand = score7(board5);
      const boardCat = categoryOf(boardHand);

      if (boardCat >= CAT.STRAIGHT) return 1; // a made hand on the board, call to play it

      const scary =
        maxSuitCount(board5) >= 4 ||
        (() => {
          let mask = 0;
          for (const card of board5) mask |= 1 << rank(card);
          for (let hi = 14; hi >= 6; hi -= 1) {
            const run = [hi, hi - 1, hi - 2, hi - 3];
            if (run.every((r) => (mask & (1 << r)) !== 0)) return true;
          }
          return false;
        })();

      if (cat >= riverMinCat && cat >= CAT.PAIR) {
        if (scary && cat === CAT.PAIR) {
          if (riverTight) return 0;
          const pairRank = Math.max(...hole.map(rank));
          const boardTop = Math.max(...board5.map(rank));
          return pairRank >= boardTop ? 1 : 0;
        }
        return 1;
      }

      if (!scary && Math.max(...hole.map(rank)) >= 11) return 1; // a jack or better kicker
      return 0;
    },
  };
}


/**
 * The exact river: all 990 dealer hands are enumerated, so the call or fold on the
 * last street is optimal rather than a rule of thumb. Slower, and used to measure how
 * much a better river is worth.
 */
export function exactRiverPolicy(options = {}) {
  const base = basicPolicy(options);
  return {
    ...base,
    name: 'basic+river',
    river(hole, board5) {
      const player = score7([hole[0], hole[1], ...board5]);
      const unseen = [];
      for (let card = 0; card < 52; card += 1) {
        if (hole.includes(card) || board5.includes(card)) continue;
        unseen.push(card);
      }
      let sum = 0;
      let n = 0;
      for (let i = 0; i < unseen.length; i += 1) {
        for (let j = i + 1; j < unseen.length; j += 1) {
          const dealer = score7([unseen[i], unseen[j], ...board5]);
          const qualified = categoryOf(dealer) >= CAT.PAIR;
          let net;
          if (player > dealer) net = (qualified ? 1 : 0) + 1 + blindPay(player);
          else if (player < dealer) net = (qualified ? -1 : 0) - 1 - 1;
          else net = 0;
          sum += net;
          n += 1;
        }
      }
      // Folding costs the ante and the blind, so the call only has to beat minus two.
      return sum / n > -2 ? 1 : 0;
    },
  };
}


/**
 * A flop decision by sampled expected value: the bet is compared with checking, using
 * the basic river to complete the check line. The river itself is still exact.
 */
export function sampledFlopPolicy(seed = 1, options = {}) {
  const base = exactRiverPolicy(options);
  // The rollout uses the cheap river rule; the exact enumeration is only the final call.
  const riverRule = basicPolicy(options);
  const rng = mulberry32((seed ^ 0x9e3779b9) >>> 0);
  const SAMPLES = 160;

  const sampleNet = (hole, board3, dealer, board5, play) =>
    settle(hole, dealer, board5, play, false).net;

  return {
    ...base,
    name: 'sampled flop + exact river',
    flop(hole, board3) {
      const unseen = [];
      for (let card = 0; card < 52; card += 1) {
        if (hole.includes(card) || board3.includes(card)) continue;
        unseen.push(card);
      }
      let betSum = 0;
      let checkSum = 0;
      for (let s = 0; s < SAMPLES; s += 1) {
        // Four cards without replacement: turn, river, dealer, dealer.
        const pick = [0, 1, 2, 3];
        for (let i = 0; i < 4; i += 1) {
          const j = i + Math.floor(rng() * (unseen.length - i));
          const swap = unseen[i];
          unseen[i] = unseen[j];
          unseen[j] = swap;
          pick[i] = unseen[i];
        }
        const board5 = [board3[0], board3[1], board3[2], pick[0], pick[1]];
        const dealer = [pick[2], pick[3]];
        betSum += sampleNet(hole, board3, dealer, board5, 2);
        const call = riverRule.river(hole, board5) === 1;
        checkSum += call ? sampleNet(hole, board3, dealer, board5, 1) : -2;
      }
      return betSum >= checkSum ? 2 : 0;
    },
  };
}

export function randomPolicy(rng) {
  return {
    name: 'random',
    preflop() {
      const choices = [0, 3, 4];
      return choices[Math.floor(rng() * choices.length)];
    },
    flop() {
      return rng() < 0.5 ? 2 : 0;
    },
    river() {
      return rng() < 0.5 ? 1 : 0;
    },
  };
}

export function raise4Policy() {
  return {
    name: 'raise4',
    preflop() {
      return 4;
    },
    flop() {
      return 2;
    },
    river() {
      return 1;
    },
  };
}
