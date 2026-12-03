# Ultimate Hold'em

A browser table game with a seeded simulator and a one-page math sheet. Play money only, no account and no wallet.

![The game table](docs/game.png)

## Play

The game is a static Vite site. Deploy it on Render with the included `render.yaml`; the live URL can go here once the Render site is connected. No server, database, API or environment variable is needed.

## Rules

- Ante and blind post equal, before any card.
- Player and dealer receive two cards each; five community cards follow.
- The player raises 4x preflop, 2x on the flop, 1x on the river, or folds.
- The dealer must qualify with a pair or better. A non-qualifying dealer pushes the ante only; the play and blind still settle.
- Best five-card hand wins. Equal hands push all bets.
- The blind pays on a straight or better: 1 to 1, 3 to 2, 3 to 1, 10 to 1, 50 to 1, 500 to 1.
- Maximum exposure on the main bets is six antes. Maximum win is 505 times the ante.

### Trips side bet

Trips is optional and one ante with the ante. It pays on the player's own seven cards, whatever the dealer holds, and it stays live if the main hand is folded.

| Trips hand | Pays | Chance |
| --- | ---: | ---: |
| Three of a kind | 3 to 1 | 4.8299% |
| Straight | 4 to 1 | 4.6194% |
| Flush | 7 to 1 | 3.0255% |
| Full house | 8 to 1 | 2.5961% |
| Four of a kind | 30 to 1 | 0.1681% |
| Straight flush | 40 to 1 | 0.0279% |
| Royal flush | 50 to 1 | 0.0032% |
| Two pair or worse | loses | 84.7300% |

Return 96.5021%, house edge 3.4979%, hit frequency 15.27%, maximum 50 times the stake. The main figures below and the math sheet exclude Trips; it is an optional side bet with a higher edge than the main game.

## The numbers

The main game, measured over 10,000,000 seeded rounds with seed 20261203 and the sampled flop plus exact river policy:

| Policy | Rounds | Return of ante | House edge | Mean wager |
| --- | ---: | ---: | ---: | ---: |
| Sampled flop, exact river | 10,000,000 | 97.427% | 2.573% | 4.158 |
| Fixed flop, exact river | 10,000,000 | 96.882% | 3.118% | 4.172 |
| Random decisions | 10,000,000 | 45.432% | 54.568% | 4.750 |
| Always raise 4x | 1,000,000 | 59.082% | 40.918% | 6.000 |

- RTP 97.427% of the ante, 97.815% at the published perfect play.
- Element of risk 0.619% of the total wagered; mean wager 4.158 antes.
- Hit frequency 47.09%; standard deviation 4.871 antes per round; maximum win 505 times the ante.
- Components under the measured strategy: ante -0.1653, blind -0.3209, play +0.4604, total -0.0257 units of the ante.
- The published optimum is ante -0.166, blind -0.315, play +0.459, total -0.022. The measured strategy is 0.39 points of the ante below it.
- The skill gap between perfect and random play is 52.38 points. Random play returns 45.432%; the relative skill factor is 53.6% of the perfect return, and random play loses 54.6% of the ante.

The full outcomes, blind hit rates, method and Trips row are in the [one-page math sheet (PDF)](sheet/ultimate-holdem-math-sheet.pdf), version 1.1.

![The math sheet](sheet/preview.png)

## Reproduce the figures

```
node sim/selftest.mjs
node sim/run.mjs --policy sampled --rounds 10000000 --seed 20261203
node sim/run.mjs --policy river --rounds 10000000 --seed 20261203
node sim/run.mjs --policy random --rounds 10000000 --seed 20261203
node sim/run.mjs --policy raise4 --rounds 1000000 --seed 20261203
```

The generator is mulberry32 seeded from `--seed`; one fresh shuffle per round; the same seed, policy and rules reproduce the figures. The checked result files are in `sim/`.

## Run the game locally

Requires Node 20 or newer.

```
npm ci
npm run dev
```

The dev server runs at http://localhost:5178. Build and preview the production bundle with:

```
npm run build
npm run preview
```

## Deploy on Render

Static site, no environment variables.

- Build command: `npm ci --include=dev && npm run build`
- Publish directory: `dist`
- Node version: 22.11.0, from `.node-version`
- The included `render.yaml` sets these and rewrites unknown paths to `index.html`.

Keep the site on a domain root or subdomain. Card images load from `/cards/...`; a subpath deployment would need a Vite `base` and relative card paths.

## Layout

This repo root is the game.

- `src/` for the game source and engine
- `public/cards/` for the card art
- `sim/` for the seeded simulator and result files
- `sheet/` for the math sheet HTML, PDF and preview
- `docs/game.png` for the game screenshot
- `render.yaml`, `.node-version`, `.gitignore`
- `verify/` for the development verification harness
