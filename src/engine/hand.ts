/**
 * Card scoring for Ultimate Hold'em. A hand is one comparable integer: category first,
 * then the tiebreak ranks, so two hands compare with a single subtraction.
 */

export type Card = number; // 0..51, rank = 2 + (card >> 2), suit = card & 3

export const CAT = {
  HIGH: 0,
  PAIR: 1,
  TWO_PAIR: 2,
  TRIPS: 3,
  STRAIGHT: 4,
  FLUSH: 5,
  FULL_HOUSE: 6,
  QUADS: 7,
  STRAIGHT_FLUSH: 8,
} as const;

export const HAND_NAMES = [
  'High card',
  'One pair',
  'Two pair',
  'Three of a kind',
  'Straight',
  'Flush',
  'Full house',
  'Four of a kind',
  'Straight flush',
];

const TOP = 15 ** 5;

const STRAIGHTS: { hi: number; mask: number }[] = [];
for (let hi = 14; hi >= 6; hi -= 1) {
  STRAIGHTS.push({
    hi,
    mask: (1 << hi) | (1 << (hi - 1)) | (1 << (hi - 2)) | (1 << (hi - 3)) | (1 << (hi - 4)),
  });
}
const WHEEL = (1 << 14) | (1 << 5) | (1 << 4) | (1 << 3) | (1 << 2);

function straightHigh(mask: number): number {
  for (const s of STRAIGHTS) if ((mask & s.mask) === s.mask) return s.hi;
  if ((mask & WHEEL) === WHEEL) return 5;
  return 0;
}

function pack(ranks: number[]): number {
  let value = 0;
  for (let i = 0; i < 5; i += 1) value = value * 15 + (ranks[i] ?? 0);
  return value;
}

export const rankOf = (card: Card): number => 2 + (card >> 2);
export const suitOf = (card: Card): number => card & 3;

export const RANK_LABEL = ['', '', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
export const SUIT_LABEL = ['C', 'D', 'H', 'S'];

export function cardLabel(card: Card): string {
  return `${RANK_LABEL[rankOf(card)]}${SUIT_LABEL[suitOf(card)]}`;
}

export function score7(cards: Card[]): number {
  const count = new Int8Array(15);
  const suits = new Int8Array(4);
  let mask = 0;
  for (const card of cards) {
    const rank = 2 + (card >> 2);
    count[rank] += 1;
    suits[card & 3] += 1;
    mask |= 1 << rank;
  }

  let flushSuit = -1;
  for (let s = 0; s < 4; s += 1) if (suits[s] >= 5) flushSuit = s;

  if (flushSuit >= 0) {
    const flushRanks: number[] = [];
    let flushMask = 0;
    for (const card of cards) {
      if ((card & 3) !== flushSuit) continue;
      const rank = 2 + (card >> 2);
      flushRanks.push(rank);
      flushMask |= 1 << rank;
    }
    const sf = straightHigh(flushMask);
    if (sf > 0) return CAT.STRAIGHT_FLUSH * TOP + sf;
    flushRanks.sort((a, b) => b - a);
    return CAT.FLUSH * TOP + pack(flushRanks);
  }

  let quad = 0;
  let trip = 0;
  let trip2 = 0;
  let pair = 0;
  let pair2 = 0;
  for (let rank = 14; rank >= 2; rank -= 1) {
    const n = count[rank];
    if (n === 4) quad ||= rank;
    else if (n >= 3) {
      if (!trip) trip = rank;
      else if (!trip2) trip2 = rank;
    } else if (n === 2) {
      if (!pair) pair = rank;
      else if (!pair2) pair2 = rank;
    }
  }

  if (quad) {
    let kicker = 0;
    for (let rank = 14; rank >= 2; rank -= 1) {
      if (rank !== quad && count[rank] > 0) {
        kicker = rank;
        break;
      }
    }
    return CAT.QUADS * TOP + pack([quad, kicker]);
  }

  if (trip) {
    const second = trip2 || pair;
    if (second) return CAT.FULL_HOUSE * TOP + pack([trip, second]);
  }

  const hi = straightHigh(mask);
  if (hi > 0) return CAT.STRAIGHT * TOP + hi;

  if (trip) {
    const kickers: number[] = [];
    for (let rank = 14; rank >= 2 && kickers.length < 2; rank -= 1) {
      if (rank !== trip && count[rank] > 0) kickers.push(rank);
    }
    return CAT.TRIPS * TOP + pack([trip, ...kickers]);
  }

  if (pair) {
    const kickers: number[] = [];
    for (let rank = 14; rank >= 2 && kickers.length < 3; rank -= 1) {
      if (rank !== pair && rank !== pair2 && count[rank] > 0) kickers.push(rank);
    }
    if (pair2) return CAT.TWO_PAIR * TOP + pack([pair, pair2, ...kickers]);
    return CAT.PAIR * TOP + pack([pair, ...kickers]);
  }

  const ranks: number[] = [];
  for (let rank = 14; rank >= 2 && ranks.length < 5; rank -= 1) {
    if (count[rank] > 0) ranks.push(rank);
  }
  return CAT.HIGH * TOP + pack(ranks);
}

export function categoryOf(score: number): number {
  return Math.floor(score / TOP);
}

export function isRoyal(score: number): boolean {
  return categoryOf(score) === CAT.STRAIGHT_FLUSH && score % TOP === 14;
}

export function handName(score: number): string {
  const cat = categoryOf(score);
  if (cat === CAT.STRAIGHT_FLUSH) return isRoyal(score) ? 'Royal flush' : 'Straight flush';
  return HAND_NAMES[cat];
}
