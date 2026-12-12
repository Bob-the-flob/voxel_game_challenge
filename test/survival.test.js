import test from 'node:test';
import assert from 'node:assert/strict';
import { BLOCK_ID as B, GENERATOR_VERSION } from '../world.js';
import { ITEM_ID as I, RECIPES, miningStats, isKnownItem } from '../items.js';
import {
  slotsOf, makeStack, insertStack, takeSlot, clickStack, quickMove, loadRecipe,
  takeCraftResult, matchRecipe, legacyToSlots, newFurnace, quickLoadFurnace, stepFurnace
} from '../inventory.js';
import { attackDamage, canMoveHorizontally, coveredByWater, fallDamage, rayBoxEntry, eatFood, exhaust, tickFood, STANDING_HEIGHT, CROUCH_HEIGHT } from '../survival.js';
import { encodeSave, parseSave } from '../save.js';
import { ItemDrops } from '../drops.js';

const recipe = (id) => RECIPES.find((r) => r.id === id);

test('stacks split and merge without bypassing the 64-item limit; worn tools stay separate', () => {
  let [slot, cursor] = clickStack(makeStack(B.COBBLESTONE, 63), null, true);
  assert.equal(slot.count, 31);
  assert.equal(cursor.count, 32);
  [slot, cursor] = clickStack(slot, cursor, true);
  assert.equal(slot.count, 32);
  assert.equal(cursor.count, 31);
  [slot, cursor] = clickStack(makeStack(B.COBBLESTONE, 60), cursor);
  assert.equal(slot.count, 64);
  assert.equal(cursor.count, 27);
  const slots = slotsOf();
  insertStack(slots, makeStack(I.WOOD_PICKAXE, 1, 22));
  insertStack(slots, makeStack(I.WOOD_PICKAXE));
  assert.equal(slots[0].wear, 22);
  assert.equal(slots[1].wear, 0);
  assert.equal(slots[0].count, 1);
  quickMove(slots, 0);
  assert.equal(slots[0], null);
  assert.equal(slots[9].wear, 22);
  assert.equal(takeSlot(slots, 9)?.wear, 22);
});

test('shaped recipes match only the right layout, including a shifted or mirrored tool', () => {
  const axe = slotsOf(9);
  [axe[1], axe[2], axe[4], axe[5], axe[7]] = [I.STICK, B.PLANKS, I.STICK, B.PLANKS, I.STICK].map((id) => makeStack(id));
  assert.equal(matchRecipe(axe, 3), null);
  axe[1] = makeStack(B.PLANKS);
  assert.equal(matchRecipe(axe, 3)?.id, 'wood_axe');
  const shifted = slotsOf(9);
  shifted[4] = makeStack(B.WOOD);
  assert.equal(matchRecipe(shifted, 3)?.id, 'planks');
  shifted[8] = makeStack(B.STONE);
  assert.equal(matchRecipe(shifted, 3), null);
});

test('recipe book and output are transactional with a full pack or the wrong cursor item', () => {
  const pack = slotsOf();
  const grid = slotsOf(4);
  insertStack(pack, makeStack(B.WOOD, 3));
  assert.equal(loadRecipe(pack, grid, 2, recipe('wood_pickaxe')), false);
  assert.equal(loadRecipe(pack, grid, 2, recipe('planks')), true);
  assert.equal(pack[0].count, 2);
  assert.equal(takeCraftResult(pack, grid, 2, makeStack(B.WOOD)), null);
  assert.equal(grid[0].id, B.WOOD);
  assert.equal(takeCraftResult(pack, grid, 2, null, true)?.quantity, 4);
  const full = slotsOf().fill(makeStack(B.STONE, 64));
  grid[0] = makeStack(B.WOOD);
  assert.equal(loadRecipe(full, grid, 2, recipe('planks')), false);
  assert.equal(takeCraftResult(full, grid, 2, null, true), null);
  assert.equal(grid[0].count, 1);
});

test('a furnace consumes fuel only for a valid recipe and keeps progress between ticks', () => {
  const f = newFurnace();
  f.slots[1] = makeStack(I.COAL);
  stepFurnace(f, 3);
  assert.equal(f.slots[1].count, 1);
  f.slots[0] = makeStack(I.RAW_IRON, 2);
  stepFurnace(f, 9.5);
  assert.equal(f.slots[1], null);
  assert.equal(f.slots[2], null);
  stepFurnace(f, 0.5);
  assert.deepEqual(f.slots[2], makeStack(I.IRON_INGOT));
  stepFurnace(f, 10);
  assert.equal(f.slots[0], null);
  assert.deepEqual(f.slots[2], makeStack(I.IRON_INGOT, 2));
  f.slots[0] = makeStack(I.RAW_GOLD);
  stepFurnace(f, 10);
  assert.equal(f.slots[0].id, I.RAW_GOLD);
  assert.equal(f.slots[2].count, 2);
});

test('pickaxe tiers affect mining drops and movement protects sneaking players from ledges', () => {
  assert.equal(miningStats(B.STONE, undefined).harvest, false);
  assert.equal(miningStats(B.STONE, I.WOOD_PICKAXE).harvest, true);
  assert.equal(miningStats(B.IRON_ORE, I.WOOD_PICKAXE).harvest, false);
  assert.equal(miningStats(B.IRON_ORE, I.STONE_PICKAXE).harvest, true);
  assert.equal(miningStats(B.GOLD_ORE, I.IRON_PICKAXE).harvest, true);
  assert.ok(miningStats(B.STONE, I.IRON_PICKAXE, { submerged: true }).duration > miningStats(B.STONE, I.IRON_PICKAXE).duration);
  const ledge = (x, y, z) => x === 0 && y === 0 && z === 0 ? B.STONE : B.AIR;
  assert.equal(canMoveHorizontally(ledge, 1.5, 1, 0.5, STANDING_HEIGHT, false), true);
  assert.equal(canMoveHorizontally(ledge, 1.5, 1, 0.5, CROUCH_HEIGHT, true), false);
  assert.equal(canMoveHorizontally(ledge, 1.2, 1, 0.5, CROUCH_HEIGHT, true), true);
  assert.equal(fallDamage(10, 5, false), 2);
  assert.equal(fallDamage(10, 5, true), 0);
  assert.equal(attackDamage(6, 1, true), 9);
  assert.ok(attackDamage(6, 0.33, false) < attackDamage(6, 1, false));
});

test('seeded saves preserve slotted gear, loose items, and furnace work; old packs migrate', () => {
  const slots = slotsOf();
  slots[1] = makeStack(I.IRON_PICKAXE, 1, 27);
  const raw = {
    generator: GENERATOR_VERSION, seed: 'same-seed', slots,
    player: { x: 2.5, y: 23, z: 4.5, health: 16.5, hunger: 14, saturation: 3, air: 6, vy: -2, swimming: true },
    pendingItems: [makeStack(B.PLANKS, 2)],
    lastDeath: { x: -19, z: 29 },
    drops: [{ x: -18.5, y: 22, z: 37.5, stack: makeStack(B.WOOD, 5), age: 4, mined: true }],
    furnaces: [{ x: 2, y: 27, z: 4, facing: 3, slots: [makeStack(I.RAW_IRON), null, null], burn: 17, burnMax: 80, progress: 2, recipeItem: I.RAW_IRON }]
  };
  const backup = { generator: GENERATOR_VERSION, seed: 'old-pack', inventory: [[B.WOOD, 122], [I.APPLE, 4]], hotbar: [I.APPLE, null, B.WOOD], guide: { logs: 2, pickaxe: true } };
  const saved = parseSave(encodeSave(raw, backup), isKnownItem);
  assert.equal(saved.active.slots[1].wear, 27);
  assert.equal(saved.active.player.swimming, true);
  assert.equal(saved.active.player.air, 6);
  assert.equal(saved.active.player.vy, -2);
  assert.equal(saved.active.player.saturation, 3);
  assert.deepEqual(saved.active.pendingItems, raw.pendingItems);
  assert.deepEqual(saved.active.lastDeath, raw.lastDeath);
  assert.deepEqual(saved.active.drops, raw.drops);
  assert.deepEqual(saved.active.furnaces, raw.furnaces);
  assert.equal(saved.previous.guide.logs, 3);
  const legacy = legacyToSlots(saved.previous.inventory, saved.previous.hotbar);
  assert.deepEqual(legacy.slots[0], makeStack(I.APPLE, 4));
  assert.deepEqual(legacy.slots[2], makeStack(B.WOOD, 64));
  assert.deepEqual(legacy.slots[1], makeStack(B.WOOD, 58));
  assert.deepEqual(legacy.overflow, []);
});


test('bulk crafting fills equal stacks across the shaped grid and consumes one recipe at a time', () => {
  const pack = slotsOf();
  const grid = slotsOf(4);
  pack[0] = makeStack(B.PLANKS, 5);
  pack[1] = makeStack(B.PLANKS, 4);
  assert.equal(loadRecipe(pack, grid, 2, recipe('sticks'), true), true);
  assert.equal(grid[0].count, 4);
  assert.equal(grid[2].count, 4);
  assert.equal(pack[1].count, 1);
  assert.equal(takeCraftResult(pack, grid, 2, null, true).quantity, 4);
  assert.equal(grid[0].count, 3);
  assert.equal(grid[2].count, 3);
});

test('quick-loading a furnace routes ingredients and fuel and progresses through multiple smelts', () => {
  const pack = slotsOf();
  pack[0] = makeStack(I.RAW_IRON, 3);
  pack[1] = makeStack(B.PLANKS, 2);
  const station = newFurnace();
  assert.equal(quickLoadFurnace(station, pack, 0), true);
  assert.equal(quickLoadFurnace(station, pack, 1), true);
  assert.deepEqual(pack, slotsOf());
  stepFurnace(station, 25);
  assert.equal(station.slots[2].count, 2);
  assert.equal(station.slots[0].count, 1);
  assert.equal(station.burn, 5);
  assert.equal(station.progress, 5);
  stepFurnace(station, 5);
  assert.equal(station.slots[2].count, 3);
  assert.equal(station.slots[0], null);
  assert.equal(station.burn, 0);
});

test('block breaking uses tier speed, hardness and 20 Hz mining times', () => {
  assert.equal(miningStats(B.WOOD).duration, 3);
  assert.equal(miningStats(B.WOOD, I.WOOD_AXE).duration, 1.5);
  assert.equal(miningStats(B.COBBLESTONE, I.STONE_PICKAXE).duration, 0.75);
  assert.equal(miningStats(B.DIRT, I.IRON_SHOVEL).duration, 0.15);
  assert.equal(miningStats(B.STONE, I.WOOD_PICKAXE, { submerged: true, airborne: true }).duration, 28.15);
});

test('hunger stays put at rest, saturation depletes first, and food enables healing', () => {
  const p = { health: 20, maxHealth: 20, hunger: 20, maxHunger: 20, saturation: 1, exhaustion: 0, foodTimer: 0 };
  assert.equal(tickFood(p, 90), 0);
  assert.equal(p.hunger, 20);
  exhaust(p, 8);
  assert.equal(tickFood(p, 0), 0);
  assert.equal(p.saturation, 0);
  assert.equal(p.hunger, 19);
  p.health = 13;
  eatFood(p, { hunger: 8, saturation: 12.8 });
  assert.equal(p.health, 13);
  assert.equal(p.hunger, 20);
  assert.equal(tickFood(p, 0.5), 1);
  p.hunger = 0;
  p.health = 1.5;
  assert.equal(tickFood(p, 4), -0.5);
});

test('water detects the rendered surface and an arrow hit is limited to the swept segment', () => {
  const water = (_x, y, _z) => y <= 4 ? B.WATER : B.AIR;
  assert.equal(coveredByWater(water, 0.5, 4.7, 0.5), true);
  assert.equal(coveredByWater(water, 0.5, 4.95, 0.5), false);
  const origin = { x: 0, y: 1.3, z: 0 };
  const forward = { x: 0, y: 0, z: 1 };
  const feet = { x: 0, y: 0, z: 3 };
  assert.equal(rayBoxEntry(origin, forward, 4, feet, 0.3, STANDING_HEIGHT), 2.7);
  assert.equal(rayBoxEntry(origin, forward, 2, feet, 0.3, STANDING_HEIGHT), null);
  assert.equal(rayBoxEntry(origin, forward, 4, feet, 0.3, 0.6), null);
});

test('loose items preserve partial pickups and despawn only while in range', () => {
  const scene = { add() {}, remove() {} };
  const drops = new ItemDrops(scene, () => ({ position: { set() {} }, rotation: {} }));
  const floor = (_x, y, _z) => y === 0 ? B.STONE : B.AIR;
  const pos = { x: 0.5, y: 1, z: 0.5 };
  drops.spawn(makeStack(B.WOOD, 3), 0.5, 1.2, 0.5, { delay: 0, mined: true });
  drops.update(0.03, pos, floor, (stack, mined) => { assert.equal(mined, true); return stack.count - 1; });
  assert.equal(drops.snapshot()[0].stack.count, 2);
  drops.update(300, { ...pos, x: 50 }, floor, () => 0);
  assert.equal(drops.snapshot().length, 1);
  drops.update(300, pos, floor, () => 0);
  assert.deepEqual(drops.snapshot(), []);
});
