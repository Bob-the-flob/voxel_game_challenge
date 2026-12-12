# TerraCraft — Voxel Survival

Start with an empty pack in a first-person, seed-generated world. Gather wood, build a shelter, and work your way from wooden tools to diamond. Terrain streams as you travel in any horizontal direction through forests, dunes, snowfields, highlands and caves. Worlds are 64 blocks tall. TerraCraft takes inspiration from modern Minecraft survival, with its own world generation, elemental staves, and the Frostmere route. Its textures, sprites, models and sound effects are generated in code; no Minecraft assets are bundled or loaded.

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
| Swim / climb | Space to rise, Shift to dive; sprint and aim to swim faster. Space climbs ladders. | Jump to rise or climb; Sneak to dive; Sprint to swim along your aim |
| Mine / attack | Hold left click to mine; click to attack. Let the charge indicator refill for a strong hit. | Hold Mine / Hit to mine; tap to attack |
| Place or use | Right click or F. Hold to eat or guard; hold then release to fire a bow. Sneak to build against an interactive block. | Place / Use. Hold or release the same way. |
| Select / drop items | 1–9 or scroll / Q drops one, Ctrl+Q drops the whole stack | Tap a slot to select it |
| Inventory / pause menu | E / Esc or P | Pack / World |
| Creative flight | Double-tap Space to toggle flight; Space rises and Shift descends. Middle-click picks a block. | Double-tap Jump to toggle flight; Jump rises and Sneak descends |

## First night and Frostmere

1. Break three logs by hand and walk over the drops. Use the **2×2** inventory grid to turn them into planks, sticks and a crafting table. The searchable recipe book can lay out ingredients you already own.
2. Place the table and use it to access **3×3** crafting. Make a wooden pickaxe, mine coal, and craft torches for your shelter. Right-click slots to split stacks, Shift-click to move them quickly, or tap **Split** on touch. The nine hotbar slots are part of your 36-slot inventory.
3. Use the wooden pickaxe on stone to gather cobblestone for a stone pickaxe and furnace. Use the stone pickaxe to mine raw iron and sapphire at the near-shore outcrop. The furnace smelts one item every 10 seconds when fueled; it can also cook meat, make charcoal, and turn sand into glass or cobblestone into stone.
4. Craft the frost staff from two sapphires, two iron ingots and two logs. Aim it low across Frostmere to freeze a surface trail into the Crystal Grotto.

## Build a home and grow food

- Craft a **chest** from eight planks. Use it to open 27 storage slots; leave room above the lid. Move items by clicking or tapping slots, or Shift-click to transfer quickly. Breaking a chest spills its contents, including worn gear.
- Craft a **bed** from three wool and three planks. It needs two supported spaces and safe ground beside it. Use it to set your respawn; using it at night skips to dawn if no monsters are nearby. If the bed is missing or blocked when you die, you return to camp. **World** shows where you last died so you can retrieve your items.
- Use timber doors, wall-mounted ladders, and half-height slabs to finish your shelter. Aim at the lower or upper half of a block face to place a half slab there; place against its flat face to combine the two halves. Stone bricks, smooth stone, sandstone and wool add more building options.
- Break wild grass for **seeds** (on older terrain, grass blocks can drop seeds). Use a hoe on bare grass or dirt, then plant the seeds on the tilled soil. A bucket can carry water to your plot. Wheat grows faster within four blocks of water and needs daylight or a nearby torch. Harvest ripe wheat and seeds, then use three wheat in the crafting table to make bread. Healthy crops and saplings grow while their area is loaded and you play. Plant a sapling on soil and leave room above and around it for a tree.

## Gear and Creative

- Put leather, iron or diamond armor in **Equipment**. Hold Use to raise a shield from your hand or offhand when you are not using another item. It blocks hits from the front and wears down with use.
- Spiders drop string for bows. Skeletons drop arrows, and you can craft more from flint, sticks and chicken feathers. Hold Use to draw a bow and release to fire. Cows drop leather; shears let you gather wool from sheep without killing them. On new terrain, look for diamond ore below Y 14 and bring an iron pickaxe.
- Choose **Creative** when creating a world to get a searchable item catalog in Pack, unlimited placement, instant mining of breakable blocks, flight, and no survival damage. Your previous world can still be restored.

Food restores hunger and saturation; being well fed lets you recover health. Inventory, chests, crafting and World settings pause survival. An open furnace continues smelting while everything else is paused.

## Seeds and saves

- Use **World** to view or copy your seed, enter a new one, or generate a random one. Terrain is reproducible for the same seed and generator version. New worlds use terrain v2. Existing v1 worlds keep their original terrain and edits; creating a new world uses v2 even if you enter the same seed.
- The game saves to this browser while you play and when the tab is hidden. **Save** in Pack saves immediately. Saves include equipment and wear, loose drops, chest and furnace contents, planted crop progress, bed spawn and game mode. Earlier seeded saves migrate into the slot-based inventory.
- Creating or resetting a world asks for confirmation and keeps the replaced world in one **Restore previous world** slot. Restoring swaps the slots. Saves do not sync between browsers or origins.
- The earlier fixed-map save cannot be applied to seeded terrain. If present, it stays untouched and can be downloaded from World settings. Original sound effects can be toggled there too.

## Checks

```sh
npm test
npm run build
```

`world.js` handles terrain and voxel queries, and `blocks.js` defines block shapes and directional states. `homestead.js`, `farming.js`, `gear.js`, `inventory.js` and `survival.js` contain the game rules; `save.js` validates snapshots, and `game.js` connects the systems to rendering and controls.
