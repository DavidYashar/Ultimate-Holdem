/**
 * Evaluator validation: deal 7-card hands at random and compare the category
 * distribution with the known combinatorial frequencies for 52-card 7-card hands.
 */

import { mulberry32 } from './game.mjs';
import { CAT, categoryOf, score7 } from './eval7.mjs';

const KNOWN = {
  [CAT.STRAIGHT_FLUSH]: 41584,
  [CAT.QUADS]: 224848,
  [CAT.FULL_HOUSE]: 3473184,
  [CAT.FLUSH]: 4047644,
  [CAT.STRAIGHT]: 6180020,
  [CAT.TRIPS]: 6461620,
  [CAT.TWO_PAIR]: 31433400,
  [CAT.PAIR]: 58627800,
  [CAT.HIGH]: 23294460,
};
const TOTAL = 133784560;

const NAMES = {
  [CAT.STRAIGHT_FLUSH]: 'straight flush',
  [CAT.QUADS]: 'four of a kind',
  [CAT.FULL_HOUSE]: 'full house',
  [CAT.FLUSH]: 'flush',
  [CAT.STRAIGHT]: 'straight',
  [CAT.TRIPS]: 'three of a kind',
  [CAT.TWO_PAIR]: 'two pair',
  [CAT.PAIR]: 'one pair',
  [CAT.HIGH]: 'high card',
};

const rounds = Number(process.argv[2] ?? 2_000_000);
const rng = mulberry32(1234567);
const counts = new Map();
const deck = new Uint8Array(52);
for (let i = 0; i < 52; i += 1) deck[i] = i;

let worst = 0;
for (let round = 0; round < rounds; round += 1) {
  for (let i = 0; i < 7; i += 1) {
    const j = i + Math.floor(rng() * (52 - i));
    const swap = deck[i];
    deck[i] = deck[j];
    deck[j] = swap;
  }
  const cat = categoryOf(score7(deck.subarray(0, 7)));
  counts.set(cat, (counts.get(cat) ?? 0) + 1);
}

console.log('category         measured     known    delta');
for (let cat = 8; cat >= 0; cat -= 1) {
  const measured = (counts.get(cat) ?? 0) / rounds;
  const known = KNOWN[cat] / TOTAL;
  const delta = measured - known;
  worst = Math.max(worst, Math.abs(delta));
  console.log(
    `${NAMES[cat].padEnd(16)} ${(measured * 100).toFixed(4).padStart(8)}% ${(known * 100).toFixed(4).padStart(8)}% ${(delta * 100).toFixed(4).padStart(8)}`,
  );
}
console.log(`worst absolute deviation: ${(worst * 100).toFixed(4)} points over ${rounds.toLocaleString()} hands`);
