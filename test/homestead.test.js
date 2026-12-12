import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { BLOCK_ID as B, VoxelWorld, GENERATOR_VERSION, castVoxelRay, canMeleeAttack } from '../world.js';
import { bedID, doorID, ladderID, selectionBox, cropStage } from '../blocks.js';
import { planBedPlacement, planDoorPlacement, planDoorToggle, pairedCells, findBedRespawn, canSleepAt, dawnAfterSleep } from '../homestead.js';
import { Garden, isIrrigated, planTree } from '../farming.js';
import { ITEM_ID as I, RECIPES, FUELS, SMELTS, isKnownItem, miningStats } from '../items.js';
import { insertStack, loadRecipe, matchRecipe, makeStack, slotsOf, transferStack, newFurnace, stepFurnace } from '../inventory.js';
import { armorStats, reduceDamage, facingSource, bowPower, appliedWear, equipmentSlot } from '../gear.js';
import { overlapsVoxel, sweepVertical, shortStep } from '../survival.js';
import { emptyGuide, encodeSave, parseSave } from '../save.js';
import { ItemDrops } from '../drops.js';

function field(...cells) {
  const data = new Map(cells.map(([x, y, z, id]) => [`${x},${y},${z}`, id]));
  const read = (x, y, z) => data.get(`${x},${y},${z}`) ?? B.AIR;
  const write = (x, y, z, id) => data.set(`${x},${y},${z}`, id);
  const apply = (plan) => plan.forEach(({ x, y, z, id }) => write(x, y, z, id));
  return { read, write, apply };
}

test('generator v1 chunks match the original terrain; v2 adds camp grass and deep diamond', () => {
  const cases = [
    ['42', 0, 0, '9762323e17bba26acca0074447da1d910144ec88449c1c0b291fe11aac346b98'],
    ['42', -1, 1, 'afcf1664286c2b42cfc044e68759c94f9b44c9c723f2a1fd865e343248fdb1c7'],
    ['birch coast', -21, 14, 'd218d897e0efe6683cc40868bebf1200e9f1f8a47e24b510263310e5efd06a84']
  ];
  for (const [seed, x, z, expected] of cases) {
    const old = new VoxelWorld(seed, [], 1);
    assert.equal(createHash('sha256').update(old.getChunk(x, z).base).digest('hex'), expected);
  }
  const w = new VoxelWorld('42');
  assert.equal(w.generator, GENERATOR_VERSION);
  const { x, z } = w.site.toWorld(2, -2);
  assert.equal(w.getBlock(x, w.column(x, z).height + 1, z), B.TALL_GRASS);
  let diamonds = 0, gravel = 0;
  for (let cz = -1; cz <= 1; cz++) for (let cx = -1; cx <= 1; cx++) {
    w.getChunk(cx, cz).base.forEach((id, i) => {
      if (id === B.GRAVEL) gravel++;
      if (id !== B.DIAMOND_ORE) return;
      diamonds++;
      assert.ok(Math.floor(i / 256) <= 13);
    });
  }
  assert.ok(diamonds > 10 && gravel > 20);
  assert.equal(miningStats(B.DIAMOND_ORE, I.STONE_PICKAXE).harvest, false);
  assert.equal(miningStats(B.DIAMOND_ORE, I.IRON_PICKAXE).harvest, true);
  assert.ok(miningStats(B.DIAMOND_ORE, I.DIAMOND_PICKAXE).duration < miningStats(B.DIAMOND_ORE, I.IRON_PICKAXE).duration);
});

test('slabs have distinct space above and below, with exact step/landing and ceiling heights', () => {
  const { read, write } = field([0, 10, 0, B.OAK_SLAB]);
  assert.equal(sweepVertical(read, 0.5, 11.1, 0.5, 10.1), 10.5);
  assert.equal(shortStep(read, 0.5, 10, 0.5, 0.3, 1.8), 10.5);
  assert.equal(overlapsVoxel(read, 0.5, 10.5, 0.5), false);
  assert.equal(overlapsVoxel(read, 0.5, 10.49, 0.5), true);
  write(0, 10, 0, B.TOP_OAK_SLAB);
  assert.equal(shortStep(read, 0.5, 10, 0.5, 0.3, 1.8), null);
  assert.equal(sweepVertical(read, 0.5, 8.4, 0.5, 9.1), 10.5 - 1.8);
  write(1, 10, 0, ladderID(1));
  assert.equal(overlapsVoxel(read, 1.95, 10, 0.5), false);
  assert.deepEqual(selectionBox(ladderID(1)), [0.9, 0, 0, 1, 1, 1]);
});

test('voxel rays hit actual slab and plant geometry, not empty parts of their cells', () => {
  const { read } = field([0, 10, 0, B.OAK_SLAB], [0, 10, -1, B.TALL_GRASS], [0, 10, -2, B.STONE]);
  const north = { x: 0, y: 0, z: -1 };
  assert.equal(castVoxelRay(read, { x: 0.5, y: 10.3, z: 1.5 }, north, 6).id, B.OAK_SLAB);
  assert.equal(castVoxelRay(read, { x: 0.5, y: 10.6, z: 1.5 }, north, 6).id, B.STONE);
  assert.equal(castVoxelRay(read, { x: 0.5, y: 10.6, z: 1.5 }, north, 6, (id) => id !== B.AIR, true).id, B.TALL_GRASS);
  const top = castVoxelRay(read, { x: 0.5, y: 12, z: 0.5 }, { x: 0, y: -1, z: 0 }, 4);
  assert.equal(top.normalY, 1);
  assert.equal(top.distance, 1.5);
});

test('both door halves place, open and close together; their real shape stops a hostile hit', () => {
  const { read, write, apply } = field([0, 10, 0, B.PLANKS], [0, 12, 0, B.STONE]);
  assert.equal(planDoorPlacement(read, 0, 11, 0, 0), null);
  write(0, 12, 0, B.AIR);
  const plan = planDoorPlacement(read, 0, 11, 0, 0);
  apply(plan);
  assert.deepEqual(plan.map((p) => p.id), [doorID(0, false, false), doorID(0, true, false)]);
  const attacker = { x: 0.5, y: 11, z: -0.18 }, player = { x: 0.5, y: 11, z: 1.03 };
  assert.equal(canMeleeAttack(read, attacker, player), false);
  assert.equal(planDoorToggle(read, 0, 12, 0, (x, y, z) => y === 11), null);
  apply(planDoorToggle(read, 0, 12, 0));
  assert.deepEqual(pairedCells(read, 0, 12, 0), [{ x: 0, y: 11, z: 0 }, { x: 0, y: 12, z: 0 }]);
  assert.equal(canMeleeAttack(read, attacker, player), true);
  assert.equal(canMeleeAttack(read, { ...attacker, x: 0.9 }, { ...player, x: 0.9 }), false);
});

test('bed placement requires both supports; respawn needs dry clearance beside the pair', () => {
  const { read, write, apply } = field([5, 10, -1, B.DIRT]);
  assert.equal(planBedPlacement(read, 5, 11, -1, 2), null);
  write(5, 10, 0, B.STONE);
  const plan = planBedPlacement(read, 5, 11, -1, 2);
  apply(plan);
  assert.deepEqual(plan.map((p) => p.id), [bedID(2, false), bedID(2, true)]);
  assert.equal(pairedCells(read, 5, 11, 0).length, 2);
  const anchor = { x: 5, y: 11, z: -1 };
  assert.equal(findBedRespawn(read, anchor), null);
  write(5, 10, -2, B.STONE);
  assert.deepEqual(findBedRespawn(read, anchor), { x: 5.5, y: 11, z: -1.5 });
  write(5, 12, -2, B.STONE);
  assert.equal(findBedRespawn(read, anchor), null);
  write(5, 12, -2, B.AIR);
  write(5, 11, -2, B.WATER);
  assert.equal(findBedRespawn(read, anchor), null);
  assert.equal(canSleepAt(0.5), false);
  assert.equal(canSleepAt(0.79), true);
  assert.deepEqual(dawnAfterSleep(6, 0.79), { day: 7, time: 6.5 / 24 });
  assert.deepEqual(dawnAfterSleep(6, 0.03), { day: 6, time: 6.5 / 24 });
});

test('hydrated wheat grows in light in active chunks, persists progress, and requires tilled soil', () => {
  const { read, write } = field([0, 20, 0, B.FARMLAND], [0, 21, 0, B.WHEAT_0], [4, 20, 4, B.WATER]);
  assert.equal(isIrrigated(read, 0, 20, 0), true);
  assert.equal(isIrrigated(read, -1, 20, 0), false);
  const makeContext = (active, lit) => ({ read, write, active: () => active, lit: () => lit, blocked: () => false });
  const crops = new Garden();
  crops.plant(0, 20, 0);
  crops.plant(0, 21, 0);
  crops.update(45, makeContext(false, true));
  crops.update(45, makeContext(true, false));
  assert.equal(read(0, 20, 0), B.WET_FARMLAND);
  assert.equal(cropStage(read(0, 21, 0)), 0);
  crops.update(8, makeContext(true, true));
  assert.equal(cropStage(read(0, 21, 0)), 1);
  const loaded = new Garden(); loaded.restore(crops.snapshot());
  loaded.update(4, makeContext(true, true));
  assert.equal(cropStage(read(0, 21, 0)), 2);
  write(4, 20, 4, B.AIR);
  loaded.update(6, makeContext(true, true));
  assert.equal(read(0, 20, 0), B.FARMLAND);
  assert.equal(cropStage(read(0, 21, 0)), 2);
  loaded.update(120, makeContext(true, true));
  assert.equal(cropStage(read(0, 21, 0)), 7);
  write(0, 20, 0, B.DIRT);
  loaded.update(1, makeContext(true, true));
  assert.equal(read(0, 21, 0), B.AIR);
  assert.deepEqual(loaded.snapshot(), []);
});

test('saplings wait until the whole tree footprint is clear, without overwriting blocks', () => {
  const { read, write } = field([-1, 24, 0, B.DIRT], [-1, 25, 0, B.SAPLING], [0, 27, 0, B.GLASS]);
  const garden = new Garden(); garden.plant(-1, 25, 0);
  const context = { read, write, active: () => true, lit: () => true, blocked: () => false };
  assert.equal(planTree(read, -1, 25, 0), null);
  garden.update(60, context);
  assert.equal(read(-1, 25, 0), B.SAPLING);
  assert.equal(read(0, 27, 0), B.GLASS);
  write(0, 27, 0, B.AIR);
  garden.update(1, { ...context, blocked: (x, y, z) => x === -1 && y === 25 && z === 0 });
  assert.equal(read(-1, 25, 0), B.SAPLING);
  garden.update(1, context);
  assert.equal(read(-1, 25, 0), B.WOOD);
  assert.equal(read(-1, 29, 0), B.LEAVES);
  assert.deepEqual(garden.snapshot(), []);
});

test('chest transfers fill available capacity without losing items or worn tools', () => {
  const chest = slotsOf(27).fill(makeStack(B.STONE, 64));
  chest[3] = makeStack(B.PLANKS, 63);
  const bag = slotsOf(); bag[0] = makeStack(B.PLANKS, 22);
  assert.equal(transferStack(bag, 0, chest), 1);
  assert.equal(chest[3].count, 64);
  assert.equal(bag[0].count, 21);
  bag[1] = makeStack(I.DIAMOND_PICKAXE, 1, 541);
  assert.equal(transferStack(bag, 1, chest), 0);
  chest[4] = null;
  assert.equal(transferStack(bag, 1, chest), 1);
  assert.equal(chest[4].wear, 541);
  assert.equal(transferStack(chest, 4, bag), 1);
  assert.equal(bag[1].wear, 541);
});

test('all recipes have unique, usable patterns and public inventory items; new smelts produce building supplies', () => {
  for (const recipe of RECIPES) {
    const bag = slotsOf(), grid = slotsOf(9);
    for (const id of recipe.pattern.flat().filter(Boolean)) {
      assert.ok(isKnownItem(id), recipe.id);
      assert.equal(insertStack(bag, makeStack(id)), 0);
    }
    assert.ok(isKnownItem(recipe.output));
    assert.equal(loadRecipe(bag, grid, 3, recipe), true, recipe.id);
    assert.equal(matchRecipe(grid, 3)?.id, recipe.id);
  }
  assert.equal(isKnownItem(B.WET_FARMLAND), false);
  assert.equal(isKnownItem(doorID(0, false, false)), false);
  for (const input of [B.SAND, B.COBBLESTONE, B.STONE, I.RAW_PORK, I.RAW_CHICKEN]) {
    const f = newFurnace();
    f.slots[0] = makeStack(input, 2);
    f.slots[1] = makeStack(I.CHARCOAL);
    stepFurnace(f, 20);
    assert.deepEqual(f.slots[2], makeStack(SMELTS[input], 2));
    assert.equal(f.burn, FUELS[I.CHARCOAL] - 20);
  }
});

test('equipment goes to its proper slot, armor reduces combat damage, and guard has a front arc', () => {
  assert.equal(equipmentSlot(I.SHIELD), 4);
  assert.equal(equipmentSlot(I.DIAMOND_BOOTS), 3);
  assert.equal(equipmentSlot(I.BOW), -1);
  const armor = armorStats([I.DIAMOND_HELMET, I.DIAMOND_CHEST, I.DIAMOND_LEGS, I.DIAMOND_BOOTS, I.SHIELD].map((id) => makeStack(id)));
  assert.deepEqual(armor, { points: 20, toughness: 8 });
  assert.ok(reduceDamage(8, armor) < reduceDamage(8, { points: 8, toughness: 0 }));
  assert.equal(reduceDamage(8, { points: 0, toughness: 0 }), 8);
  const player = { x: 1, z: 1 };
  assert.ok(facingSource(player, 0, { x: 2, z: 0 }));
  assert.equal(facingSource(player, 0, { x: 0, z: 3 }), false);
  assert.equal(facingSource(player, Math.PI / 2, { x: 2, z: 1 }), false);
  assert.ok(bowPower(0.5) > bowPower(0.2));
  assert.equal(bowPower(1.5), 1);
  assert.equal(appliedWear(makeStack(I.SHIELD, 1, 335), 1), null);
});

test('both save slots keep terrain versions; expansion state round-trips and rejects misplaced gear', () => {
  const active = {
    generator: 2, mode: 'creative', seed: 'orchard', guide: { ...emptyGuide(), bed: true },
    player: { x: 0.5, y: 44, z: 2.5, flying: true },
    bed: { x: 8, y: 32, z: -10 },
    plants: [{ x: -2, y: 21, z: 16, progress: 4.8 }, { x: 0, y: 90, z: 0, progress: 99 }],
    equipment: [makeStack(I.IRON_HELMET, 1, 17), null, makeStack(I.DIAMOND_BOOTS), null, makeStack(I.SHIELD, 1, 2)],
    chests: [{ x: 4, y: 31, z: -6, facing: 3, slots: [makeStack(I.DIAMOND_PICKAXE, 1, 23), makeStack(B.PLANKS, 23)] }]
  };
  const result = parseSave(encodeSave(active, { generator: 1, seed: 'older' }), isKnownItem);
  assert.equal(result.active.player.flying, true);
  assert.equal(result.active.mode, 'creative');
  assert.deepEqual(result.active.bed, active.bed);
  assert.equal(result.active.guide.bed, true);
  assert.equal(result.active.plants.length, 1);
  assert.equal(result.active.plants[0].progress, 4.8);
  assert.equal(result.active.equipment[0].wear, 17);
  assert.equal(result.active.equipment[2], null);
  assert.deepEqual(result.active.equipment[4], active.equipment[4]);
  assert.equal(result.active.chests[0].facing, 3);
  assert.equal(result.active.chests[0].slots.length, 27);
  assert.deepEqual(result.active.chests[0].slots.slice(0, 2), active.chests[0].slots);
  assert.equal(result.previous.generator, 1);
  assert.equal(result.previous.mode, 'survival');
  assert.throws(() => parseSave(encodeSave({ ...active, generator: 3 }, null), isKnownItem), /Invalid world/);
});

test('loose items settle at the actual height of a slab', () => {
  const { read } = field([0, 10, 0, B.OAK_SLAB]);
  const loot = new ItemDrops({}, () => null);
  loot.spawn(makeStack(I.SEEDS), 0.5, 11.6, 0.5, { dy: 0 });
  for (let tick = 0; tick < 30; tick++) loot.update(0.033, { x: 0, y: 11, z: 30 }, read, () => 1);
  assert.ok(Math.abs(loot.snapshot()[0].y - 10.62) < 1e-6);
});
