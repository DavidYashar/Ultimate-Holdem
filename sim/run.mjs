/**
 * Ultimate Hold'em simulator: run N seeded rounds under one policy and report the
 * numbers a math sheet needs.
 *
 *   node sim/run.mjs --policy river --rounds 10000000 --seed 20261203
 *   node sim/run.mjs --policy basic --rounds 1000000 --seed 20261203 --preflop tight
 */

import { deal, mulberry32, settle } from './game.mjs';
import { basicPolicy, exactRiverPolicy, raise4Policy, randomPolicy, sampledFlopPolicy } from './strategy.mjs';

function parseArgs(argv) {
  const out = {
    policy: 'basic',
    rounds: 1_000_000,
    seed: 20261203,
    preflopMode: 'card',
    riverMinCat: 1,
    flopDraws: true,
    flopPairs: true,
    riverTight: false,
    flushMinTop: 2,
    gutshotNut: false,
  };
  for (let i = 2; i < argv.length; i += 1) {
    const key = argv[i];
    const value = argv[i + 1];
    if (key === '--policy') { out.policy = value; i += 1; }
    else if (key === '--rounds') { out.rounds = Number(value); i += 1; }
    else if (key === '--seed') { out.seed = Number(value); i += 1; }
    else if (key === '--preflop') { out.preflopMode = value; i += 1; }
    else if (key === '--riverMinCat') { out.riverMinCat = Number(value); i += 1; }
    else if (key === '--noFlopDraws') { out.flopDraws = false; }
    else if (key === '--noFlopPairs') { out.flopPairs = false; }
    else if (key === '--riverTight') { out.riverTight = true; }
    else if (key === '--flushMinTop') { out.flushMinTop = Number(value); i += 1; }
    else if (key === '--gutshotNut') { out.gutshotNut = true; }
  }
  return out;
}

const args = parseArgs(process.argv);
const rng = mulberry32(args.seed);
const options = {
  preflopMode: args.preflopMode,
  riverMinCat: args.riverMinCat,
  flopDraws: args.flopDraws,
  flopPairs: args.flopPairs,
  riverTight: args.riverTight,
  flushMinTop: args.flushMinTop,
  gutshotNut: args.gutshotNut,
};
const policy =
  args.policy === 'random' ? randomPolicy(rng)
    : args.policy === 'raise4' ? raise4Policy()
      : args.policy === 'sampled' ? sampledFlopPolicy(args.seed, options)
        : args.policy === 'river' ? exactRiverPolicy(options)
        : basicPolicy(options);

let sumNet = 0;
let sumWager = 0;
let sumSq = 0;
let hits = 0;
let maxWin = 0;
let sumAnte = 0;
let sumPlay = 0;
let sumBlind = 0;
const bySource = { pre: 0, flop: 0, river: 0, fold: 0 };
const countSource = { pre: 0, flop: 0, river: 0, fold: 0 };
const netSource = { pre: 0, flop: 0, river: 0, fold: 0 };
let qualifiedCount = 0;
const betOutcomes = {
  anteWin: 0, antePush: 0, anteLose: 0,
  playWin: 0, playPush: 0, playLose: 0,
  blindWin: 0, blindPush: 0, blindLose: 0,
};
let wins = 0;
let losses = 0;
let pushes = 0;
const blindPays = { 0: 0, 1: 0, 1.5: 0, 3: 0, 10: 0, 50: 0, 500: 0 };

const started = Date.now();
for (let round = 0; round < args.rounds; round += 1) {
  const cards = deal(rng);
  let play = policy.preflop(cards.hole);
  let source = 'pre';
  if (play === 0) {
    play = policy.flop(cards.hole, cards.board.slice(0, 3));
    source = 'flop';
  }
  let folded = false;
  if (play === 0) {
    play = policy.river(cards.hole, cards.board);
    source = 'river';
    folded = play === 0;
    if (folded) source = 'fold';
  }

  const result = settle(cards.hole, cards.dealer, cards.board, play, folded);
  sumNet += result.net;
  sumWager += result.wager;
  sumSq += result.net * result.net;
  sumAnte += result.ante;
  sumPlay += result.play;
  sumBlind += result.blind;
  bySource[source] += result.play;
  netSource[source] += result.net;
  countSource[source] += 1;
  if (result.net > 0) hits += 1;
  if (result.qualified) qualifiedCount += 1;
  if (result.ante > 0) betOutcomes.anteWin += 1; else if (result.ante < 0) betOutcomes.anteLose += 1; else betOutcomes.antePush += 1;
  if (result.play > 0) betOutcomes.playWin += 1; else if (result.play < 0) betOutcomes.playLose += 1; else betOutcomes.playPush += 1;
  if (result.blind > 0) betOutcomes.blindWin += 1; else if (result.blind < 0) betOutcomes.blindLose += 1; else betOutcomes.blindPush += 1;
  if (result.playerScore > result.dealerScore) wins += 1;
  else if (result.playerScore < result.dealerScore) losses += 1;
  else if (result.playerScore > 0) pushes += 1;
  if (result.blind > 0) {
    const key = result.blind === 1 ? 1 : result.blind === 1.5 ? 1.5 : result.blind === 3 ? 3 : result.blind === 10 ? 10 : result.blind === 50 ? 50 : 500;
    blindPays[key] += 1;
  }
  if (result.net > maxWin) maxWin = result.net;
}

const n = args.rounds;
const meanNet = sumNet / n;
const meanWager = sumWager / n;
const variance = Math.max(0, sumSq / n - meanNet * meanNet);
const sd = Math.sqrt(variance);
const se = sd / Math.sqrt(n);

console.log(JSON.stringify({
  policy: policy.name,
  rounds: n,
  seed: args.seed,
  options,
  seconds: Number(((Date.now() - started) / 1000).toFixed(1)),
  rtpOfAnte: Number((1 + meanNet).toFixed(5)),
  houseEdgeOfAnte: Number((-meanNet * 100).toFixed(4)),
  rtpOfTotal: Number(((meanWager + meanNet) / meanWager).toFixed(5)),
  meanWager: Number(meanWager.toFixed(4)),
  hitFrequency: Number((hits / n).toFixed(5)),
  sdOfNet: Number(sd.toFixed(4)),
  ci95OfMeanNet: Number((1.96 * se).toFixed(5)),
  maxWin,
  dealerQualifies: Number((qualifiedCount / n).toFixed(4)),
  betOutcomes: Object.fromEntries(Object.entries(betOutcomes).map(([k, v]) => [k, Number((v / n).toFixed(4))])),
  showdown: {
    playerWins: Number((wins / n).toFixed(4)),
    dealerWins: Number((losses / n).toFixed(4)),
    pushes: Number((pushes / n).toFixed(4)),
  },
  blindHits: Object.fromEntries(Object.entries(blindPays).map(([k, v]) => [k, Number((v / n).toFixed(5))])),
  bySource: Object.fromEntries(Object.keys(bySource).map((k) => [k, {
    share: Number((countSource[k] / n).toFixed(4)),
    playPerRound: Number((bySource[k] / n).toFixed(5)),
    netPerDecision: countSource[k] ? Number((netSource[k] / countSource[k]).toFixed(4)) : 0,
  }])),
  components: {
    antePerRound: Number((sumAnte / n).toFixed(5)),
    playPerRound: Number((sumPlay / n).toFixed(5)),
    blindPerRound: Number((sumBlind / n).toFixed(5)),
  },
}, null, 2));
