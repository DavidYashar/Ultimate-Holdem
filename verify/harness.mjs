// src/engine/hand.ts
var CAT = {
  HIGH: 0,
  PAIR: 1,
  TWO_PAIR: 2,
  TRIPS: 3,
  STRAIGHT: 4,
  FLUSH: 5,
  FULL_HOUSE: 6,
  QUADS: 7,
  STRAIGHT_FLUSH: 8
};
var TOP = 15 ** 5;
var STRAIGHTS = [];
for (let hi = 14; hi >= 6; hi -= 1) {
  STRAIGHTS.push({
    hi,
    mask: 1 << hi | 1 << hi - 1 | 1 << hi - 2 | 1 << hi - 3 | 1 << hi - 4
  });
}
var WHEEL = 1 << 14 | 1 << 5 | 1 << 4 | 1 << 3 | 1 << 2;
function straightHigh(mask) {
  for (const s of STRAIGHTS) if ((mask & s.mask) === s.mask) return s.hi;
  if ((mask & WHEEL) === WHEEL) return 5;
  return 0;
}
function pack(ranks) {
  let value = 0;
  for (let i = 0; i < 5; i += 1) value = value * 15 + (ranks[i] ?? 0);
  return value;
}
function score7(cards) {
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
    const flushRanks = [];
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
    const kickers = [];
    for (let rank = 14; rank >= 2 && kickers.length < 2; rank -= 1) {
      if (rank !== trip && count[rank] > 0) kickers.push(rank);
    }
    return CAT.TRIPS * TOP + pack([trip, ...kickers]);
  }
  if (pair) {
    const kickers = [];
    for (let rank = 14; rank >= 2 && kickers.length < 3; rank -= 1) {
      if (rank !== pair && rank !== pair2 && count[rank] > 0) kickers.push(rank);
    }
    if (pair2) return CAT.TWO_PAIR * TOP + pack([pair, pair2, ...kickers]);
    return CAT.PAIR * TOP + pack([pair, ...kickers]);
  }
  const ranks = [];
  for (let rank = 14; rank >= 2 && ranks.length < 5; rank -= 1) {
    if (count[rank] > 0) ranks.push(rank);
  }
  return CAT.HIGH * TOP + pack(ranks);
}

// verify/harness.ts
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
var rng = mulberry32(12345);
var deck = Array.from({ length: 52 }, (_, i) => i);
var scores = [];
for (let n = 0; n < 1e5; n += 1) {
  for (let i = 0; i < 7; i += 1) {
    const j = i + Math.floor(rng() * (52 - i));
    const swap = deck[i];
    deck[i] = deck[j];
    deck[j] = swap;
  }
  scores.push(score7(deck.slice(0, 7)));
}
console.log(JSON.stringify(scores));
