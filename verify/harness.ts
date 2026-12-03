import { score7 } from '../src/engine/hand';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = mulberry32(12345);
const deck = Array.from({ length: 52 }, (_, i) => i);
const scores: number[] = [];
for (let n = 0; n < 100000; n += 1) {
  for (let i = 0; i < 7; i += 1) {
    const j = i + Math.floor(rng() * (52 - i));
    const swap = deck[i];
    deck[i] = deck[j];
    deck[j] = swap;
  }
  scores.push(score7(deck.slice(0, 7)));
}
console.log(JSON.stringify(scores));
