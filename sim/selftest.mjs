import { CAT, categoryOf, isRoyal, score7 } from "./eval7.mjs";

const card = (rank, suit) => (rank - 2) * 4 + suit;
const hand = (...specs) => specs.map(([r, s]) => card(r, s));

const cases = [
  ["royal", hand([14,0],[13,0],[12,0],[11,0],[10,0],[2,1],[3,2]), CAT.STRAIGHT_FLUSH],
  ["straight flush", hand([9,1],[8,1],[7,1],[6,1],[5,1],[14,0],[2,2]), CAT.STRAIGHT_FLUSH],
  ["quads", hand([7,0],[7,1],[7,2],[7,3],[14,0],[3,1],[2,2]), CAT.QUADS],
  ["full house", hand([9,0],[9,1],[9,2],[4,0],[4,1],[14,2],[2,3]), CAT.FULL_HOUSE],
  ["flush", hand([14,0],[11,0],[9,0],[6,0],[3,0],[2,1],[4,2]), CAT.FLUSH],
  ["straight", hand([10,0],[9,1],[8,2],[7,3],[6,0],[14,1],[2,2]), CAT.STRAIGHT],
  ["wheel", hand([14,0],[2,1],[3,2],[4,3],[5,0],[9,1],[13,2]), CAT.STRAIGHT],
  ["trips", hand([5,0],[5,1],[5,2],[14,0],[9,1],[2,2],[3,3]), CAT.TRIPS],
  ["two pair", hand([5,0],[5,1],[9,2],[9,3],[14,0],[2,1],[3,2]), CAT.TWO_PAIR],
  ["pair", hand([5,0],[5,1],[14,2],[9,3],[7,0],[2,1],[3,2]), CAT.PAIR],
  ["high", hand([14,0],[10,1],[8,2],[6,3],[4,0],[2,1],[3,2]), CAT.HIGH],
];

let bad = 0;
for (const [name, cards, want] of cases) {
  const got = categoryOf(score7(cards));
  if (got !== want) { bad += 1; console.log("FAIL", name, got, want); }
}
console.log(bad === 0 ? "evaluator: all cases pass" : `evaluator: ${bad} failures`);
console.log("royal detection:", isRoyal(score7(cases[0][1])));
