# INKBOUND 3D — The Midnight Escape: Real 3D Octopus Stealth, 3 Galleries, 5 Guards, 4 CCTV, Kelp Hiding, Ink Double

[![make.fun](https://make.fun/badge/best-stealth-game-20261216-1200.svg)](https://make.fun/bounty/best-stealth-game-20261216-1200)
[![entry](https://make.fun/badge/best-stealth-game-20261216-1200/GeMseN-Test/inkbound-3d.svg)](https://make.fun/bounty/best-stealth-game-20261216-1200)
[![rank](https://make.fun/badge/best-stealth-game-20261216-1200/GeMseN-Test/inkbound-3d/rank.svg)](https://make.fun/bounty/best-stealth-game-20261216-1200)
[![reward](https://make.fun/badge/best-stealth-game-20261216-1200/GeMseN-Test/inkbound-3d/reward.svg)](https://make.fun/bounty/best-stealth-game-20261216-1200)

Hide in kelp. Blind the guards. Steal the Moon Pearl.

Pip is the big orange octopus in the burglar mask — the brightest thing
in the midnight aquarium — and this time the whole heist is **real 3D**:
a hand-written WebGL engine (no library, no network, no build step)
renders one continuous 24×42 metre aquarium in perspective, with a
whale shark circling its tank, jellyfish drifting in the rotunda,
caustic light crawling over the tiled floor, and bubbles rising past
the camera.

Five chunky guards patrol with golden flashlight cones and four wall
CCTV cameras sweep red cones across the halls. Every cone is a
translucent 3D volume whose rays are clipped by the same tanks,
kiosks and plinths that block detection, so the safe shadow you see
is exactly the shadow the simulation believes in. Sneak quietly,
hide inside kelp beds with only your eyes peeking out, and spend the
signature **Ink Double**: a purple ghost Pip wriggles inside an ink
cloud and guards chase the fake while the real you slips away — CCTV
is not fooled, so timing still matters. Watch the EYE meter fill and
drain, grab the Moon Pearl from its giant clam in the Security
Atrium, then escape through the glowing green EXIT. Finish never
caught for the Ghost of the Reef rating.

## Play

Open `game/index.html` in desktop Chrome, or serve the folder:

    node serve.ts        # then open http://localhost:8080/game/

No network, no build step, no library. Every file the game loads is
under `game/`. Add `?shot=1` … `?shot=4` to hold the four screenshot
states still.

## Controls

- WASD / arrow keys — swim
- Hold Shift — sneak: slow, quiet, harder to spot
- Space — Ink Double (aim with the mouse; 2 charges, guards chase the fake)
- E — hide in a kelp bed / leave it / grab the Moon Pearl
- R restart · Esc pause · M mute · H how-to-play card

## Structure

- `game/src/engine.js` — hand-written WebGL 3D engine: perspective
  camera, lambert light, fog, clipped volumetric vision cones
- `game/src/world.js` — the three galleries, cover, kelp, patrols,
  CCTV posts, detection geometry
- `game/src/main.js` — Pip, guards, CCTV, guard AI, HUD, main loop
- `main.ts` — hand-in program that builds the dossier
- `tests/smoke.mjs` — content checks (counts, controls, no network)

## Tests

    node tests/smoke.mjs
