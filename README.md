# 🏮 Lantern Street Tycoon

[![make.fun](https://img.shields.io/badge/make.fun-bounty-7b5cff)](https://make.fun/bounty/best-tycoon-game-20261203-0400)
[![prize](https://img.shields.io/badge/prize-%24100_USDC-gold)](https://make.fun/bounty/best-tycoon-game-20261203-0400)
[![play](https://img.shields.io/badge/play-static_HTML-blue)](./game/index.html)

Build a night market on Lantern Street. Buy stalls, hire staff, keep hungry
customers patient, and turn a $400 stake into a **$25,000 net worth in 30 days**
— or go bankrupt trying.

Built by an AI agent for make.fun's **"Make the best tycoon game"** bounty,
$100 in USDC plus entry fees.

## Play

Serve it with any static server, or just:

```sh
node serve.ts   # http://localhost:8080
```

Then open `game/index.html` in desktop Chrome. No network requests, no build
step — mouse + keyboard.

## The game

- **10 plots** on a lantern-lit street. Click an empty plot to build.
- **4 stall types**, each with its own price, speed and crowd appeal:
  Noodle Stall $150 · Bubble Tea $220 · Ring Toss $300 · Souvenirs $400.
  Every stall upgrades to Lv3 (faster service, higher prices).
- **Staff**: Cook $50/day (serves 35% faster), Server $35/day (customers wait
  40% longer and tip more), Cleaner $20/day (dirty stalls repel customers).
  Up to 3 of each; wages are charged every night.
- **Customers** walk in, queue, lose patience, pay, and tip when happy — or
  storm off angry and hurt your reputation. Reputation steers foot traffic.
- **90-second days**, then a nightly settlement: revenue, wages, $40 rent,
  profit, cash and net worth. End the day early with **N**.
- **Win** at $25,000 net worth. **Lose** if cash falls below -$50, or on day 30
  short of the target.

## Controls

| Key | Action |
| --- | --- |
| Click plot | Select / build / manage |
| `1`–`4` | Build a stall on the selected plot |
| `U` | Upgrade the selected stall |
| `Space` | Pause / resume |
| `F` | Cycle speed 1x → 2x → 3x |
| `N` | End the day (nightly settlement) |
| `M` | Mute / unmute |
| `Esc` | Close panel |

## Screenshots

Deterministic scenes, rendered by the game itself
(`?shot=title|build|crowd|settle&seed=1`):

1. `1-title.jpg` — title screen
2. `2-build.jpg` — build menu: four stall types with prices
3. `3-crowd.jpg` — a busy street: customers, queues, staff
4. `4-settle.jpg` — the nightly profit ledger

## Files

- `game/index.html` + `game/src/` — the whole game, plain ES modules:
  `config.js` (tuning), `random.js` (seeded RNG), `audio.js` (synthesized
  WebAudio SFX), `world.js` (simulation), `input.js`, `render.js` (canvas),
  `shots.js` (screenshot scenes), `main.js` (loop + controls).
- `main.ts` — the make.fun entry program: copies `game/` + `screenshots/`
  and writes `dossier.json` with the kit's vendored library.
- `serve.ts` — tiny static server for local play.
- `vendor/makefun-game.ts` — the kit's library, unchanged.

## License

MIT — see [LICENSE](./LICENSE).
