# TerraCraft — Voxel Survival

Start with an empty pack in a first-person, seed-generated world. Gather wood, build a shelter, and work your way from wooden tools to iron. Terrain streams as you travel in any horizontal direction through forests, dunes, snowfields, highlands and caves. Worlds are 64 blocks tall. TerraCraft takes inspiration from modern Minecraft survival, but has its own world generation, recipes for elemental staves, and Frostmere route. The visuals and sound effects are generated in code; no Minecraft assets are bundled or loaded.

## Play locally

With Node.js 20.19+ or 22.12+:

```sh
npm ci
npm run dev
```

Open the URL printed by Vite in a WebGL-enabled browser. `npm run build` produces a static site in `dist/`; `npm run preview` serves that build. You can also serve the source over HTTP if Three.js is available through the pinned CDN import map.

| Action | Desktop | Touch |
| --- | --- | --- |
| Look | Click the world, then move the mouse | Drag the view |
| Move / jump | WASD or arrows / Space | Left stick / Jump |
| Sprint / sneak | Ctrl or double-tap W / Shift | Sprint / Sneak toggles |
| Swim | Space to rise, Shift to dive; sprint and aim to swim faster | Jump to rise, Sneak to dive; Sprint to swim along your aim |
| Mine / attack | Hold left click to mine; click to attack. Let the charge indicator refill for a strong hit. | Hold Mine / Hit to mine; tap to attack |
| Place or use | Right click or F. Hold to eat. Sneak to place against a station rather than opening it. | Place / Use. Hold to eat. |
| Select / drop items | 1–9 or scroll / Q drops one, Ctrl+Q drops the whole stack | Tap a slot to select it |
| Inventory / pause menu | E / Esc or P | Pack / World |

## First night and Frostmere

1. Break three logs by hand and walk over the drops. Use the **2×2** inventory grid to turn them into planks, sticks and a crafting table. The recipe book can lay out ingredients you already own.
2. Place the table and use it to access **3×3** crafting. Make a wooden pickaxe, mine coal, and craft torches for your shelter. Right-click slots to split stacks, Shift-click to move them quickly, or tap **Split** on touch. The nine hotbar slots are part of your 36-slot inventory.
3. Use the wooden pickaxe on stone to gather cobblestone for a stone pickaxe and furnace. Use the stone pickaxe to mine raw iron and sapphire at the near-shore outcrop. Use the furnace with fuel to smelt the iron (10 seconds each); it also cooks meat and makes charcoal.
4. Craft the frost staff from two sapphires, two iron ingots and two logs. Aim it low across Frostmere to freeze a surface trail into the Crystal Grotto.

Food restores hunger and saturation; being well fed lets you recover health. Your items drop where you die. **World** shows the last death coordinates, so you can go back for them. Inventory, crafting and World settings pause survival. When you have a furnace open, that furnace keeps running while everything else is paused.

## Seeds and saves

- Use **World** to view or copy the current seed, enter a new one, or generate a random one. Terrain is reproducible; your edits and roaming mobs can differ.
- The game saves to this browser while you play and when the tab is hidden. **Save** in Pack saves immediately. Saves include item durability, loose drops and furnace contents. Earlier seeded saves migrate into the new slot-based inventory.
- Creating or resetting a world asks for confirmation and keeps the replaced world in one **Restore previous world** slot. Restoring swaps the slots. Saves do not sync between browsers or origins.
- The earlier fixed-map save cannot be applied to seeded terrain. If present, it stays untouched and can be downloaded from World settings. Original sound effects can be toggled there too.

## Checks

```sh
npm test
npm run build
```

`world.js` handles terrain and voxel queries; `save.js` validates snapshots. `items.js`, `inventory.js` and `survival.js` implement tested progression and survival rules. `game.js` ties those systems to rendering, controls and the UI.
