/**
 * The round: deal, settle, and the blind paytable. Amounts are in units of the ante,
 * so the UI only multiplies by the chosen bet at the end.
 */

import { CAT, categoryOf, handName, isRoyal, score7, type Card } from './hand';

export type Deal = {
  player: [Card, Card];
  dealer: [Card, Card];
  board: Card[];
};

export type Settlement = {
  playerScore: number;
  dealerScore: number;
  qualified: boolean;
  playerHand: string;
  dealerHand: string;
  /** Ante result in ante units. */
  ante: number;
  /** Play result in ante units. */
  play: number;
  /** Blind result in ante units. */
  blind: number;
  /** Total in ante units. */
  net: number;
  folded: boolean;
};

export type Rng = () => number;

export function createDeck(): Card[] {
  return Array.from({ length: 52 }, (_, i) => i);
}

export function shuffle(deck: Card[], rng: Rng): Card[] {
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function deal(rng: Rng = Math.random): Deal {
  const deck = shuffle(createDeck(), rng);
  return {
    player: [deck[0], deck[1]],
    dealer: [deck[2], deck[3]],
    board: [deck[4], deck[5], deck[6], deck[7], deck[8]],
  };
}

/** The Trips side bet pays on the player's own hand, whatever the dealer holds. */
export function tripsPay(score: number): number {
  const cat = categoryOf(score);
  if (cat === CAT.STRAIGHT_FLUSH) return isRoyal(score) ? 50 : 40;
  if (cat === CAT.QUADS) return 30;
  if (cat === CAT.FULL_HOUSE) return 8;
  if (cat === CAT.FLUSH) return 7;
  if (cat === CAT.STRAIGHT) return 4;
  if (cat === CAT.TRIPS) return 3;
  return 0;
}

/** The blind pays on a straight or better. */
export function blindPay(score: number): number {
  const cat = categoryOf(score);
  if (cat === CAT.STRAIGHT_FLUSH) return isRoyal(score) ? 500 : 50;
  if (cat === CAT.QUADS) return 10;
  if (cat === CAT.FULL_HOUSE) return 3;
  if (cat === CAT.FLUSH) return 1.5;
  if (cat === CAT.STRAIGHT) return 1;
  return 0;
}

export function settle(
  player: [Card, Card],
  dealer: [Card, Card],
  board: Card[],
  play: number,
  folded = false,
): Settlement {
  const playerScore = score7([...player, ...board]);
  const dealerScore = score7([...dealer, ...board]);
  const qualified = categoryOf(dealerScore) >= CAT.PAIR;
  const playerHand = handName(playerScore);
  const dealerHand = handName(dealerScore);

  if (folded) {
    return {
      playerScore,
      dealerScore,
      qualified,
      playerHand,
      dealerHand,
      ante: -1,
      play: 0,
      blind: -1,
      net: -2,
      folded: true,
    };
  }

  if (playerScore > dealerScore) {
    const ante = qualified ? 1 : 0;
    const blind = blindPay(playerScore);
    return {
      playerScore,
      dealerScore,
      qualified,
      playerHand,
      dealerHand,
      ante,
      play,
      blind,
      net: ante + play + blind,
      folded: false,
    };
  }

  if (playerScore < dealerScore) {
    const ante = qualified ? -1 : 0;
    return {
      playerScore,
      dealerScore,
      qualified,
      playerHand,
      dealerHand,
      ante,
      play: -play,
      blind: -1,
      net: ante - play - 1,
      folded: false,
    };
  }

  return {
    playerScore,
    dealerScore,
    qualified,
    playerHand,
    dealerHand,
    ante: 0,
    play: 0,
    blind: 0,
    net: 0,
    folded: false,
  };
}

/**
 * The exact value of calling the river, in ante units, over the 990 possible dealer
 * hands. Used for the decision grade the table shows after the hand.
 */
export function riverCallValue(player: [Card, Card], board: Card[]): number {
  const playerScore = score7([...player, ...board]);
  const unseen: Card[] = [];
  for (let card = 0; card < 52; card += 1) {
    if (player.includes(card) || board.includes(card)) continue;
    unseen.push(card);
  }
  let sum = 0;
  let n = 0;
  for (let i = 0; i < unseen.length; i += 1) {
    for (let j = i + 1; j < unseen.length; j += 1) {
      const dealerScore = score7([unseen[i], unseen[j], ...board]);
      const qualified = categoryOf(dealerScore) >= CAT.PAIR;
      if (playerScore > dealerScore) sum += (qualified ? 1 : 0) + 1 + blindPay(playerScore);
      else if (playerScore < dealerScore) sum += (qualified ? -1 : 0) - 2;
      n += 1;
    }
  }
  return sum / n;
}
