# TerraCraft — Voxel Survival

A first-person browser voxel game. Start at a dry campsite, gather wood, and build before dark. Beyond camp, explore seed-generated forests, dunes, snowfields, highlands, and underground caves. Terrain streams as you travel in any horizontal direction; only nearby chunks stay loaded. Worlds are 64 blocks tall.

## Play locally

With Node.js 20.19+ or 22.12+:

```sh
npm ci
npm run dev
```

Open the URL printed by Vite in a WebGL-enabled browser. `npm run build` produces a static site in `dist/`; `npm run preview` serves that build. The source can also be served by an ordinary static HTTP server if the browser can load Three.js from the pinned CDN import map.

| Action | Desktop | Touch |
| --- | --- | --- |
| Look | Click the world, then move the mouse | Drag the view |
| Move / jump or swim | WASD or arrows / Space | Left stick / Jump |
| Mine or hit | Hold left click to mine; click to hit | Mine / Hit |
| Place a block, eat, or cast | Right click or F | Place / Use |
| Pick a hotbar slot | 1–9 or scroll | Tap a slot |
| Open crafting or world settings | E or P | Craft or World |

Crafting and World settings pause the game. The collapsible field guide takes you from your first pickaxe to Frostmere: gather staff ingredients at the near-shore outcrop, then aim the frost staff low over the lake. It freezes surface water into a path toward the crystal grotto.

## Seeds and saves

- Use **World** to view or copy the current seed, enter a new seed, or pick a random one. The same seed regenerates the same terrain, trees, caves, and ore. Player edits and roaming mobs can differ.
- The game autosaves to this browser while you play and when the tab is hidden. The **Save** button in Craft saves immediately.
- Creating or resetting a world asks for confirmation and keeps the replaced world in a single **Restore previous world** slot. Restoring swaps the slots. Saves do not sync across browsers or origins.
- The previous fixed-map save format is not applied to seeded terrain. If it exists on this browser origin, it is left untouched and can be downloaded from World settings.

## Checks

```sh
npm test
npm run build
```

`world.js` contains the deterministic terrain and grid queries. `save.js` validates saved snapshots. `game.js` streams and renders chunks, runs the simulation, and connects the HUD to it.
