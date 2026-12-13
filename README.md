# Emberwater — one evening on the lake

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/Luxvoo/best-fishing-game-20261213-1200/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/Luxvoo/best-fishing-game-20261213-1200/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

An original fishing game built for the [make.fun best fishing game bounty](https://make.fun/bounty/best-fishing-game-20261213-1200).
It plays offline in a desktop browser from the static files in `game/` — no
network, no build step, keyboard and mouse.

You have one evening, from late afternoon to nightfall, on a small lake with
three places to cast: the reed shallows, the drop-off, and the deep hole.
Aim with the mouse, hold to charge the cast, and set your lure depth with
W/S. Choose bait (garden worm, silver minnow, glow grub) for the fish you
are after, read the bobber through nibbles to the strike, then play the
fish on a singing line — hold to reel, ease off when it runs, or the line
parts. Every catch is weighed, valued and written into the catch log;
coins buy better rods, stronger line, surer tackle and a fresher creel in
the tackle shop. As the sun sets the perch stop feeding, the trout rise,
and by dark the catfish, golden koi and moon eels come out — if your bait
and your nerve hold.

## How to play

Serve `game/` with any static file server and open `index.html`, or simply
open the file in Chrome.

- **Mouse** aims, **hold and release** casts
- **Click / Space** on the bite hooks the fish; **hold** to reel
- **W/S** or mouse wheel sets lure depth while waiting
- **1/2/3** picks bait, **L** catch log, **B** tackle shop, **M** mute

## Layout

- `game/` — the playable game (`index.html`, `styles.css`, `src/` split by job:
  species, world, fish, angler, fight, render, hud, audio, main)
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to the
  output and writes `dossier.json` with `buildDossier`
- `vendor/makefun-game.ts` — the kit's library, copied unchanged
- `screenshots/` — real renders of the game

MIT licensed. All art is drawn in code, all sound is synthesised in the
browser, and every fish, name and place is original to this lake.
