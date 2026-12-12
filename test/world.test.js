import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BLOCK_ID as B, CHUNK_SIZE, CHUNK_LAYER, GENERATOR_VERSION, SEA_LEVEL,
  VoxelWorld, castVoxelRay, canMeleeAttack, freezeSurface, chunkCoord
} from '../world.js';
import { emptyGuide, encodeSave, FIRST_MORNING, parseSave } from '../save.js';

const knownItem = (id) => id === B.WOOD || id === B.TORCH;

function newSave(world, patch = {}) {
  return {
    generator: GENERATOR_VERSION, seed: world.seed, edits: world.exportEdits(), inventory: [[B.WOOD, 2]],
    hotbar: [B.WOOD], activeSlot: 0, guide: emptyGuide(), player: null, day: 1, worldTime: FIRST_MORNING, ...patch
  };
}

test('seeded chunks are order-independent, including at negative and distant coordinates', () => {
  const a = new VoxelWorld('birch coast');
  const b = new VoxelWorld('  birch coast  ');
  const c = new VoxelWorld('copper mountains');
  for (const [x, z] of [[-1, -1], [0, -1], [49_999, -82_030]]) {
    b.getChunk(x + 1, z);
    b.getChunk(x, z - 1);
    assert.deepEqual(a.getChunk(x, z).voxels, b.getChunk(x, z).voxels);
    assert.notDeepEqual(a.getChunk(x, z).voxels, c.getChunk(x, z).voxels);
  }
});

test('chunk eviction keeps edits on both sides of a seam and discards unedited terrain', () => {
  const world = new VoxelWorld('westward');
  const y = 51;
  assert.equal(chunkCoord(-1), -1);
  assert.equal(chunkCoord(0), 0);
  assert.equal(world.getBlock(-1, y, 0), B.AIR);
  assert.equal(world.setBlock(-1, y, 0, B.TORCH), true);
  assert.equal(world.setBlock(0, y, 0, B.PLANKS), true);
  world.prune(1_200, -450, 3);
  assert.equal(world.chunks.size, 0);
  assert.equal(world.getBlock(-1, y, 0), B.TORCH);
  assert.equal(world.getBlock(0, y, 0), B.PLANKS);
  assert.equal(world.setBlock(-1, y, 0, B.AIR), true);
  const restored = new VoxelWorld(world.seed, world.exportEdits());
  assert.equal(restored.getBlock(-1, y, 0), B.AIR);
  assert.equal(restored.getBlock(0, y, 0), B.PLANKS);
  assert.equal(world.exportEdits().length, 1);
  assert.equal(world.setBlock(-1, 0, 0, B.AIR), false);
});

test('new seeds provide dry land, standing room, three logs, ore and a traversable grotto', () => {
  for (const seed of ['birch coast', 'north', '0', 'snow-village', 'álpine 62']) {
    const w = new VoxelWorld(seed);
    const { x, y, z } = w.spawn;
    assert.equal(w.getBlock(Math.floor(x), y - 1, Math.floor(z)), B.GRASS);
    assert.equal(w.getBlock(Math.floor(x), y, Math.floor(z)), B.AIR);
    assert.equal(w.getBlock(Math.floor(x), y + 1, Math.floor(z)), B.AIR);
    const tree = w.site.toWorld(-1, 4);
    const ground = w.column(tree.x, tree.z).height;
    assert.equal(w.getBlock(tree.x, ground + 1, tree.z), B.WOOD);
    assert.equal(w.getBlock(tree.x, ground + 2, tree.z), B.WOOD);
    assert.equal(w.getBlock(tree.x, ground + 3, tree.z), B.WOOD);
    const counts = new Map();
    for (let du = -2; du <= 2; du++) for (let dv = -2; dv <= 2; dv++) {
      const p = w.site.toWorld(w.site.outcropU + du, 7 + dv);
      const ore = w.getBlock(p.x, w.column(p.x, p.z).height + 1, p.z);
      counts.set(ore, (counts.get(ore) ?? 0) + 1);
    }
    assert.ok(counts.get(B.IRON_ORE) >= 2);
    assert.ok(counts.get(B.SAPPHIRE_ORE) >= 2);
    for (let v = w.site.entrance; v < w.site.chamber + 3; v++) {
      const p = w.site.toWorld(0, v);
      assert.equal(w.getBlock(p.x, SEA_LEVEL, p.z), B.STONE);
      assert.equal(w.getBlock(p.x, SEA_LEVEL + 1, p.z), B.AIR);
      assert.equal(w.getBlock(p.x, SEA_LEVEL + 2, p.z), B.AIR);
    }
  }
});

test('terrain beyond camp contains varied biomes and naturally hollow cave cells', () => {
  const w = new VoxelWorld('birch coast');
  const biomes = new Set();
  for (let x = -240; x <= 240; x += 16) for (let z = -240; z <= 240; z += 16) biomes.add(w.getBiomeAt(x, z));
  for (const name of ['Dunes', 'Pine Forest', 'Snowfields', 'Highlands', 'Meadow']) assert.ok(biomes.has(name), name);
  const cx = -21, cz = 14;
  const { voxels } = w.getChunk(cx, cz);
  let caveCells = 0;
  for (let z = 0; z < CHUNK_SIZE; z++) for (let x = 0; x < CHUNK_SIZE; x++) {
    const { height } = w.column(cx * CHUNK_SIZE + x, cz * CHUNK_SIZE + z);
    for (let y = 3; y < height - 4; y++) {
      if (voxels[x + z * CHUNK_SIZE + y * CHUNK_LAYER] === B.AIR) caveCells++;
    }
  }
  assert.ok(caveCells > 75, `only ${caveCells} cave cells found`);
});

test('a low frost shot makes a connected surface trail across Frostmere without solidifying the lake below', () => {
  const w = new VoxelWorld('birch coast');
  const read = w.getBlock.bind(w), write = w.setBlock.bind(w);
  let placed = 0;
  for (let v = w.site.center - w.site.length - 2; v <= w.site.entrance; v++) {
    const p = w.site.toWorld(0, v);
    placed += freezeSurface(read, write, p.x + 0.5, SEA_LEVEL + 2.5, p.z + 0.5);
    assert.notEqual(read(p.x, SEA_LEVEL, p.z), B.WATER);
  }
  const middle = w.site.toWorld(0, w.site.center);
  assert.ok(placed >= 20);
  assert.equal(read(middle.x, SEA_LEVEL, middle.z), B.ICE);
  assert.equal(read(middle.x, SEA_LEVEL - 1, middle.z), B.WATER);
});

test('voxel rays report the hit face and melee cannot pass through walls or floors', () => {
  const wall = (x, y, z) => x === -1 && y === 2 && z === 0 ? B.STONE : B.AIR;
  const hit = castVoxelRay(wall, { x: 0.2, y: 2.2, z: 0.5 }, { x: -1, y: 0, z: 0 }, 3);
  assert.equal(hit.x, -1);
  assert.equal(hit.normalX, 1);
  assert.equal(hit.distance, 0.2);
  const mob = { x: -1.15, y: 1, z: 0.5 };
  const player = { x: 0.08, y: 1, z: 0.5 };
  assert.equal(canMeleeAttack(wall, mob, player), false);
  assert.equal(canMeleeAttack(() => B.AIR, mob, player), true);
  assert.equal(canMeleeAttack(() => B.AIR, mob, { ...mob, y: 4 }), false);
});

test('active and backup worlds round-trip with seed, edits and player progress', () => {
  const active = new VoxelWorld('active');
  const previous = new VoxelWorld('previous');
  active.setBlock(-26, 50, 70, B.TORCH);
  previous.setBlock(8, 54, -41, B.WOOD);
  const player = { x: -19.25, y: 23, z: 702, yaw: 1, pitch: 0.1, health: 14, hunger: 7 };
  const saved = encodeSave(newSave(active, { player, day: 4, guide: { logs: 2, pickaxe: true } }), newSave(previous));
  const decoded = parseSave(saved, knownItem);
  assert.equal(decoded.active.day, 4);
  assert.equal(decoded.active.guide.pickaxe, true);
  assert.equal(decoded.active.player.z, 702);
  assert.equal(decoded.active.player.health, 14);
  assert.equal(new VoxelWorld(decoded.active.seed, decoded.active.edits).getBlock(-26, 50, 70), B.TORCH);
  assert.equal(new VoxelWorld(decoded.previous.seed, decoded.previous.edits).getBlock(8, 54, -41), B.WOOD);
  assert.throws(() => parseSave('not json', knownItem));
  assert.throws(() => parseSave(JSON.stringify({ version: 1 }), knownItem));
});
