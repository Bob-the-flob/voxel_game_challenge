import test from 'node:test';
import assert from 'node:assert/strict';
import { BLOCK_ID as B, CHUNK_LAYER, GENERATOR_VERSION, VoxelWorld } from '../world.js';
import { ITEM_ID as I } from '../items.js';
import { SLOT_COUNT, countItem, makeStack, slotsOf } from '../inventory.js';
import {
  CURRENT_SAVE_VERSION, FIRST_MORNING, SAVE_KEY, SEEDED_V2_SAVE_KEY, LEGACY_SAVE_KEY,
  encodeSave, freshWorldState, migrateSave, openSaveStore, parseSave
} from '../save.js';

function memoryStorage(entries = {}) {
  const contents = new Map(Object.entries(entries));
  return {
    writes: [], failWrites: false,
    getItem: (key) => contents.get(key) ?? null,
    setItem(key, raw) {
      if (this.failWrites) throw new Error('Storage quota exceeded');
      this.writes.push(key);
      contents.set(key, raw);
    }
  };
}
const open = (storage, options = {}) => openSaveStore({ getStorage: () => storage, ...options });
const world = (seed, extra) => ({ generator: 1, seed, ...extra });

const smallV2Save = JSON.stringify({ version: 2, active: world('birch shore'), previous: null });

test('a new player gets a v3 save on the stable storage key', () => {
  const storage = memoryStorage();
  const store = open(storage);
  assert.deepEqual(store.snapshot, { version: CURRENT_SAVE_VERSION, active: null, previous: null });
  assert.deepEqual(storage.writes, []);
  assert.equal(store.write(freshWorldState('camp'), null), true);
  assert.deepEqual(storage.writes, [SAVE_KEY]);
  const saved = JSON.parse(storage.getItem(SAVE_KEY));
  assert.equal(saved.version, CURRENT_SAVE_VERSION);
  assert.equal(saved.active.generator, GENERATOR_VERSION);
  assert.deepEqual(saved.active.slots, slotsOf());
});

test('unversioned seeded worlds and explicit v1 snapshots migrate with v1 terrain and current defaults', () => {
  const old = {
    seed: '  legacy valley ', edits: [[-2, 3, [[CHUNK_LAYER, B.PLANKS]]]],
    inventory: [[B.WOOD, 13], [I.FROST_STAFF, 1], [999, 1], null], hotbar: [null, I.FROST_STAFF, B.WOOD, B.WOOD],
    guide: { logs: 2, pickaxe: true }, activeSlot: 1,
    player: { x: 1.5, y: 28, z: -5.5, yaw: 1, pitch: 0.2, hunger: 12, health: 16 }
  };
  for (const input of [old, { version: 1, ...old }, { active: old, previous: world('backup') }]) {
    const saved = migrateSave(input);
    assert.equal(saved.version, CURRENT_SAVE_VERSION);
    assert.equal(saved.active.seed, 'legacy valley');
    assert.equal(saved.active.generator, 1);
    assert.deepEqual(saved.active.edits, old.edits);
    assert.deepEqual(saved.active.slots[1], makeStack(I.FROST_STAFF));
    assert.deepEqual(saved.active.slots[2], makeStack(B.WOOD, 13));
    assert.equal(saved.active.slots.length, SLOT_COUNT);
    assert.equal(saved.active.slots[3], null);
    assert.equal(saved.active.activeSlot, 1);
    assert.equal(saved.active.player.health, 16);
    assert.equal(saved.active.player.hunger, 12);
    assert.equal(saved.active.player.air, 15);
    assert.equal(saved.active.player.x, 1.5);
    assert.equal(saved.active.player.z, -5.5);
    assert.equal(saved.active.guide.logs, 3);
    assert.equal(saved.active.guide.pickaxe, true);
    assert.equal(saved.active.worldTime, FIRST_MORNING);
    assert.equal(saved.active.day, 1);
    assert.deepEqual(saved.active.equipment, slotsOf(5));
    assert.deepEqual(saved.active.chests, []);
    assert.equal(saved.active.bed, null);
    const terrain = new VoxelWorld(saved.active.seed, saved.active.edits, saved.active.generator);
    assert.equal(terrain.getBlock(-32, 1, 48), B.PLANKS);
    if (input.previous) assert.equal(saved.previous.seed, 'backup');
  }
  assert.equal(Object.hasOwn(old, 'version'), false);
  assert.equal(Object.hasOwn(old, 'slots'), false);
});

test('loading v2 immediately persists the upgraded active and backup worlds without touching the old key', () => {
  const active = world('orchard', {
    generator: 2, mode: 'creative', day: 6, equipment: [makeStack(I.IRON_HELMET, 1, 8)],
    chests: [{ x: 4, y: 36, z: -3, facing: 5, slots: [makeStack(I.DIAMOND_PICKAXE, 1, 7)] }],
    plants: [{ x: 10, y: 28, z: -8, progress: 3.5 }], bed: { x: 2, y: 24, z: 30 },
    player: { x: 1.5, y: 46, z: -2.5, flying: true }, slots: [makeStack(I.SHIELD, 1, 19)]
  });
  const previous = world('original terrain', { worldTime: 0.4, inventory: [[B.WOOD, 82]], hotbar: [B.WOOD] });
  const raw = JSON.stringify({ version: 2, active, previous });
  const storage = memoryStorage({ [SEEDED_V2_SAVE_KEY]: raw });
  const store = open(storage);
  assert.equal(store.migrated, 'seeded');
  assert.equal(store.issue, null);
  assert.deepEqual(storage.writes, [SAVE_KEY]);
  assert.equal(storage.getItem(SEEDED_V2_SAVE_KEY), raw);
  const persisted = JSON.parse(storage.getItem(SAVE_KEY));
  assert.deepEqual(persisted, store.snapshot);
  assert.equal(persisted.active.chests[0].slots[0].wear, 7);
  assert.equal(persisted.active.slots[0].wear, 19);
  assert.equal(persisted.active.equipment[0].wear, 8);
  assert.equal(persisted.active.player.flying, true);
  assert.equal(persisted.active.generator, 2);
  assert.equal(persisted.active.day, 6);
  assert.deepEqual(persisted.active.plants, active.plants);
  assert.deepEqual(persisted.active.bed, active.bed);
  assert.equal(persisted.previous.generator, 1);
  assert.equal(countItem(persisted.previous.slots, B.WOOD), 82);
  assert.equal(Object.hasOwn(persisted.previous, 'inventory'), false);
  // An older, still-open tab can update its own key but cannot overwrite v3.
  storage.setItem(SEEDED_V2_SAVE_KEY, smallV2Save);
  const restored = open(storage);
  assert.equal(restored.migrated, null);
  assert.deepEqual(restored.snapshot, persisted);
  assert.deepEqual(storage.writes, [SAVE_KEY, SEEDED_V2_SAVE_KEY]);
});

test('overfull aggregate inventory remains recoverable across migration and reload', () => {
  const amount = SLOT_COUNT * 64 + 512;
  const storage = memoryStorage({ [SEEDED_V2_SAVE_KEY]: JSON.stringify({
    active: world('timber', { inventory: [[B.WOOD, amount]], hotbar: [B.WOOD] })
  }) });
  const store = open(storage);
  assert.equal(store.migrated, 'seeded');
  assert.equal(countItem(store.snapshot.active.slots, B.WOOD), SLOT_COUNT * 64);
  assert.deepEqual(store.snapshot.active.pendingItems, [makeStack(B.WOOD, 512)]);
  assert.deepEqual(open(storage).snapshot.active.pendingItems, [makeStack(B.WOOD, 512)]);
});

test('an older schema on the stable key is upgraded in place', () => {
  const storage = memoryStorage({ [SAVE_KEY]: JSON.stringify({ version: 1, seed: 'unwrapped' }) });
  const store = open(storage);
  assert.equal(store.snapshot.active.seed, 'unwrapped');
  assert.equal(store.migrated, 'seeded');
  assert.equal(JSON.parse(storage.getItem(SAVE_KEY)).version, CURRENT_SAVE_VERSION);
  assert.deepEqual(storage.writes, [SAVE_KEY]);
});

test('the original fixed-map save imports compatible progress into a new world and remains downloadable', () => {
  const original = {
    modifiedBlocks: { '8,16,9': B.PLANKS, '7,16,9': B.TORCH },
    inventory: [[B.WOOD, 14], [I.IRON_SWORD, 1]], hotbar: [B.WOOD, I.IRON_SWORD],
    activeSlot: 1, player: { x: 8.5, y: 16, z: 8.5, health: 16, hunger: 12 }, worldTime: 0.67
  };
  const raw = JSON.stringify(original);
  const storage = memoryStorage({ [LEGACY_SAVE_KEY]: raw });
  const store = open(storage, { createSeed: () => 'imported camp' });
  assert.equal(store.migrated, 'preset');
  assert.equal(store.legacyRaw, raw);
  assert.equal(storage.getItem(LEGACY_SAVE_KEY), raw);
  const { active } = store.snapshot;
  assert.equal(active.seed, 'imported camp');
  assert.deepEqual(active.edits, []);
  assert.deepEqual(active.slots.slice(0, 2), [makeStack(B.WOOD, 14), makeStack(I.IRON_SWORD)]);
  assert.equal(active.player.health, 16);
  assert.equal(active.player.hunger, 12);
  const spawn = new VoxelWorld(active.seed).spawn;
  assert.deepEqual([active.player.x, active.player.y, active.player.z], [spawn.x, spawn.y, spawn.z]);
  assert.equal(active.worldTime, 0.67);
  assert.equal(active.activeSlot, 1);
  assert.deepEqual(storage.writes, [SAVE_KEY]);
  assert.equal(open(storage).migrated, null);
  // A seeded save takes priority over the original preset even on the first load.
  const alreadySeeded = open(memoryStorage({ [LEGACY_SAVE_KEY]: raw, [SEEDED_V2_SAVE_KEY]: smallV2Save }));
  assert.equal(alreadySeeded.snapshot.active.seed, 'birch shore');
  assert.equal(alreadySeeded.legacyRaw, raw);
});

test('corrupt JSON, unknown versions and invalid terrain never get overwritten', () => {
  for (const [raw, issue] of [
    ['{broken', 'invalid'], ['', 'invalid'], ['null', 'invalid'],
    [JSON.stringify({ version: '2', active: world('unknown') }), 'invalid'],
    [JSON.stringify({ version: CURRENT_SAVE_VERSION + 1, active: world('later') }), 'newer'],
    [JSON.stringify({ version: 2, active: world('unknown terrain', { generator: 778 }) }), 'invalid']
  ]) {
    const storage = memoryStorage({ [SAVE_KEY]: raw, [SEEDED_V2_SAVE_KEY]: smallV2Save });
    const store = open(storage);
    assert.equal(store.issue, issue);
    assert.equal(store.snapshot.active, null);
    assert.equal(store.recoveryRaw, raw);
    assert.equal(store.canWrite, false);
    assert.equal(store.write(freshWorldState('replacement'), null), false);
    assert.equal(storage.getItem(SAVE_KEY), raw);
    assert.deepEqual(storage.writes, []);
  }
  const brokenOld = memoryStorage({ [SEEDED_V2_SAVE_KEY]: '{oops' });
  assert.equal(open(brokenOld).issue, 'invalid');
  assert.equal(brokenOld.getItem(SAVE_KEY), null);
});

test('an unreadable backup does not destroy a playable active world or the raw save', () => {
  const raw = encodeSave(world('live world'), world('unknown terrain', { generator: 771 }));
  const storage = memoryStorage({ [SAVE_KEY]: raw });
  const store = open(storage);
  assert.equal(store.snapshot.active.seed, 'live world');
  assert.equal(store.snapshot.previous, null);
  assert.equal(store.recoveryRaw, raw);
  assert.equal(store.issue, 'invalid-backup');
  assert.equal(store.write(store.snapshot.active, null), false);
  assert.equal(storage.getItem(SAVE_KEY), raw);
});

test('storage denial and migration quota failures do not crash or lose progress', () => {
  const denied = openSaveStore({ getStorage: () => { throw new Error('Storage denied'); } });
  assert.equal(denied.snapshot.active, null);
  assert.equal(denied.issue, 'unavailable');
  assert.equal(denied.write(freshWorldState('camp'), null), false);
  const storage = memoryStorage({ [SEEDED_V2_SAVE_KEY]: smallV2Save });
  storage.failWrites = true;
  const store = open(storage);
  assert.equal(store.snapshot.active.seed, 'birch shore');
  assert.equal(store.issue, 'write-failed');
  assert.equal(storage.getItem(SEEDED_V2_SAVE_KEY), smallV2Save);
  assert.equal(storage.getItem(SAVE_KEY), null);
  storage.failWrites = false;
  assert.equal(store.write(store.snapshot.active, store.snapshot.previous), true);
  assert.equal(store.issue, null);
  assert.equal(parseSave(storage.getItem(SAVE_KEY)).active.seed, 'birch shore');
});

test('saving from a stale tab does not silently replace a newer snapshot', () => {
  const storage = memoryStorage({ [SEEDED_V2_SAVE_KEY]: smallV2Save });
  const first = open(storage);
  const second = open(storage);
  assert.equal(second.write(freshWorldState('new build'), second.snapshot.active), true);
  assert.equal(first.write(freshWorldState('stale tab'), first.snapshot.active), false);
  assert.equal(first.issue, 'changed');
  assert.equal(open(storage).snapshot.active.seed, 'new build');
});
