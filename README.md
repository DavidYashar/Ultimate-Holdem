# Ultimate Hold'em

A one-table Ultimate Hold'em game for the browser. Play money only, no account and no wallet. You get two cards, the dealer gets two, five community cards follow, and you check or raise before the flop, after the flop, or on the river.

## Run locally

Requires Node 20 or newer.

```
npm ci
npm run dev
```

The dev server runs at http://localhost:5178.

To build and preview the production bundle:

```
npm run build
npm run preview
```

## Deploy on Render

The app is a static Vite build, so a Render static site is enough. There is no server, database, API, or environment variable.

- Runtime: static
- Build command: `npm ci --include=dev && npm run build`
- Publish directory: `dist`
- Node version: 22, from `.node-version`

The included `render.yaml` describes the service. If the repo root is this folder, Render can load it as a Blueprint. If the game sits in a subfolder, point Render's Root Directory at that folder.

Keep the site on a domain root or subdomain. Card images load from `/cards/...`; a subpath deployment would need a Vite `base` and relative card paths.

## Rules

Ante and blind are equal. The player may raise 4x preflop, 2x on the flop, 1x on the river, or fold. The dealer qualifies with a pair or better; a non-qualifying dealer pushes the ante while the play and blind still settle. The blind pays on a straight or better. Ties push all bets.

Trips is an optional side bet, one ante with the ante. It pays on the player's own seven cards: three of a kind 3 to 1, straight 4 to 1, flush 7 to 1, full house 8 to 1, four of a kind 30 to 1, straight flush 40 to 1, royal flush 50 to 1. Two pair or worse loses. Its exact return is 96.50% with a 3.50% house edge, separate from the main game.

## Notes

The headless simulator and the one-page math sheet live with the wider project source, outside this app. The main game's measured return is 97.4% over ten million seeded rounds; the sheet covers the main bets and excludes Trips, as its note says.
