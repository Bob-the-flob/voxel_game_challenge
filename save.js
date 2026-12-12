import { CHUNK_LAYER, CHUNK_VOLUME, WORLD_HEIGHT, GENERATOR_VERSION, VoxelWorld, supportsGenerator, isBlock, normalizeSeed, randomSeed } from './world.js';
import { SLOT_COUNT, HOTBAR_COUNT, SMELT_SECONDS, legacyToSlots, slotsOf, validateStack } from './inventory.js';
import { isKnownItem } from './items.js';
import { EQUIPMENT_SLOTS, equipmentSlot } from './gear.js';
import { SAPLING_SECONDS } from './farming.js';

// Keep this key stable for future schema versions. Older builds only write to the old keys.
export const SAVE_KEY = 'terracraft_seeded_worlds';
export const SEEDED_V2_SAVE_KEY = 'terracraft_seeded_worlds_v2';
export const LEGACY_SAVE_KEY = 'terracraft_survival_save_v1';
export const CURRENT_SAVE_VERSION = 3;
export const FIRST_MORNING = 8 / 24;
export const emptyGuide = () => ({ logs: 0, pickaxe: false, torch: false, frostStaff: false, ice: false, grotto: false, bed: false, chest: false, wheat: false, diamond: false });

export function freshWorldState(seed, mode = 'survival', generator = GENERATOR_VERSION) {
  return {
    seed, generator, mode, edits: [], slots: slotsOf(), activeSlot: 0, pendingItems: [],
    equipment: slotsOf(EQUIPMENT_SLOTS), furnaces: [], chests: [], plants: [], drops: [],
    bed: null, player: null, lastDeath: null, guide: emptyGuide(), worldTime: FIRST_MORNING, day: 1
  };
}

const createSave = (active = null, previous = null) => ({ version: CURRENT_SAVE_VERSION, active, previous });
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

const bounded = (n, min, max, fallback) => Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
const isCoordinate = (n) => Number.isFinite(n) && Math.abs(n) < Number.MAX_SAFE_INTEGER;
const validCell = (p) => Boolean(p && Number.isSafeInteger(p.x) && Number.isSafeInteger(p.y) && p.y >= 1 && p.y < WORLD_HEIGHT && Number.isSafeInteger(p.z));
const integer = (n, min, max, fallback) => Number.isSafeInteger(n) && n >= min && n <= max ? n : fallback;

function validateWorld(data, isItem) {
  if (!isRecord(data) || !supportsGenerator(data.generator)) return null;
  const seed = normalizeSeed(data.seed);
  if (!seed) return null;
  const defaults = freshWorldState(seed, data.mode === 'creative' ? 'creative' : 'survival', data.generator);
  const hasSlots = Array.isArray(data.slots);
  let pack = { slots: defaults.slots, overflow: [] };
  if (hasSlots) {
    pack.slots = Array.from({ length: SLOT_COUNT }, (_, i) => validateStack(data.slots[i], isItem));
  } else if (Array.isArray(data.inventory)) {
    const inventory = new Map();
    for (const entry of data.inventory) {
      if (!Array.isArray(entry)) continue;
      const [id, count] = entry;
      if (isItem(id) && Number.isSafeInteger(count) && count > 0) inventory.set(id, count);
    }
    const assigned = new Set();
    const hotbar = Array.from({ length: HOTBAR_COUNT }, (_, i) => {
      const id = Array.isArray(data.hotbar) ? data.hotbar[i] : null;
      if (!inventory.has(id) || assigned.has(id)) return null;
      assigned.add(id);
      return id;
    });
    pack = legacyToSlots(inventory, hotbar);
  }
  const edits = [];
  if (Array.isArray(data.edits)) {
    for (const entry of data.edits) {
      if (!Array.isArray(entry)) continue;
      const [cx, cz, blocks] = entry;
      if (!Number.isSafeInteger(cx) || !Number.isSafeInteger(cz) || !Array.isArray(blocks)) continue;
      const valid = blocks.filter((block) => Array.isArray(block)
        && Number.isInteger(block[0]) && block[0] >= CHUNK_LAYER && block[0] < CHUNK_VOLUME && isBlock(block[1]));
      if (valid.length > 0) edits.push([cx, cz, valid]);
    }
  }
  const savedPlayer = data.player;
  const hunger = bounded(savedPlayer?.hunger, 0, 20, 20);
  const player = savedPlayer && Number.isFinite(savedPlayer.x) && Math.abs(savedPlayer.x) < Number.MAX_SAFE_INTEGER
    && Number.isFinite(savedPlayer.y) && savedPlayer.y >= 0 && savedPlayer.y < 200
    && Number.isFinite(savedPlayer.z) && Math.abs(savedPlayer.z) < Number.MAX_SAFE_INTEGER
    ? {
        x: savedPlayer.x, y: savedPlayer.y, z: savedPlayer.z,
        yaw: Number.isFinite(savedPlayer.yaw) ? savedPlayer.yaw % (Math.PI * 2) : 0,
        pitch: bounded(savedPlayer.pitch, -Math.PI / 2 + 0.01, Math.PI / 2 - 0.01, 0),
        health: bounded(savedPlayer.health, Number.EPSILON, 20, 20),
        hunger, saturation: bounded(savedPlayer.saturation, 0, hunger, Math.min(5, hunger)),
        exhaustion: bounded(savedPlayer.exhaustion, 0, 40, 0),
        foodTimer: bounded(savedPlayer.foodTimer, 0, 4, 0),
        air: bounded(savedPlayer.air, 0, 15, 15),
        peakY: bounded(savedPlayer.peakY, savedPlayer.y, 200, savedPlayer.y),
        vy: bounded(savedPlayer.vy, -22, 9, 0),
        swimming: savedPlayer.swimming === true,
        sneaking: savedPlayer.sneaking === true,
        flying: data.mode === 'creative' && savedPlayer.flying === true
      }
    : null;
  const equipment = Array.from({ length: EQUIPMENT_SLOTS }, (_, i) => {
    const stack = validateStack(data.equipment?.[i], isItem);
    return stack && equipmentSlot(stack.id) === i ? stack : null;
  });
  const pendingItems = Array.isArray(data.pendingItems) ? data.pendingItems.map((s) => validateSpill(s, isItem)).filter(Boolean) : [];
  pendingItems.push(...pack.overflow);
  const drops = [];
  if (Array.isArray(data.drops)) for (const drop of data.drops) {
    if (!drop || !isCoordinate(drop.x) || !isCoordinate(drop.z) || !Number.isFinite(drop.y) || drop.y < 0 || drop.y > 200) continue;
    const stack = validateSpill(drop.stack, isItem);
    if (!stack) continue;
    drops.push({ stack, x: drop.x, y: drop.y, z: drop.z, age: bounded(drop.age, 0, 299, 0), mined: drop.mined === true });
  }
  const furnaces = [];
  if (Array.isArray(data.furnaces)) for (const f of data.furnaces) {
    if (!validCell(f)) continue;
    furnaces.push({ x: f.x, y: f.y, z: f.z, facing: integer(f.facing, 2, 5, 4), slots: Array.from({ length: 3 }, (_, i) => validateStack(f.slots?.[i], isItem)),
      burn: bounded(f.burn, 0, 80, 0), burnMax: bounded(f.burnMax, 0, 80, 0), progress: bounded(f.progress, 0, SMELT_SECONDS, 0),
      recipeItem: isItem(f.recipeItem) ? f.recipeItem : null });
  }
  const chests = [];
  if (Array.isArray(data.chests)) for (const c of data.chests) {
    if (!validCell(c)) continue;
    chests.push({ x: c.x, y: c.y, z: c.z, facing: integer(c.facing, 2, 5, 4),
      slots: Array.from({ length: 27 }, (_, i) => validateStack(c.slots?.[i], isItem)) });
  }
  const plants = [];
  if (Array.isArray(data.plants)) for (const plant of data.plants) {
    if (validCell(plant)) plants.push({ x: plant.x, y: plant.y, z: plant.z, progress: bounded(plant.progress, 0, SAPLING_SECONDS, 0) });
  }
  const bed = validCell(data.bed) ? { x: data.bed.x, y: data.bed.y, z: data.bed.z } : null;
  const guide = emptyGuide();
  for (const key of Object.keys(guide)) {
    guide[key] = key === 'logs' ? integer(data.guide?.logs, 0, 3, 0) : data.guide?.[key] === true;
  }
  if (!hasSlots && guide.logs === 2) guide.logs = 3; // Honor the old two-log timber goal.
  return {
    ...defaults, slots: pack.slots, pendingItems, equipment, drops, furnaces, chests, plants, bed, edits, player, guide,
    lastDeath: data.lastDeath && isCoordinate(data.lastDeath.x) && isCoordinate(data.lastDeath.z) ? { x: data.lastDeath.x, z: data.lastDeath.z } : null,
    activeSlot: integer(data.activeSlot, 0, 8, 0),
    day: integer(data.day, 1, Number.MAX_SAFE_INTEGER, 1),
    worldTime: Number.isFinite(data.worldTime) && data.worldTime >= 0 && data.worldTime < 1 ? data.worldTime : FIRST_MORNING
  };
}

// An aggregate legacy pack can spill more than one stack's worth of an item.
// Preserve the full quantity in pending and loose items, but not in regular slots.
function validateSpill(raw, isItem) {
  const stack = validateStack(raw, isItem);
  return stack && { ...stack, count: raw.count };
}

class SaveFormatError extends Error {
  constructor(message, issue = 'invalid') {
    super(message);
    this.issue = issue;
  }
}

function readVersion(data) {
  if (!isRecord(data)) throw new SaveFormatError('Invalid save object');
  const version = Object.hasOwn(data, 'version') ? data.version : 0;
  if (!Number.isSafeInteger(version) || version < 0) throw new SaveFormatError('Invalid save version');
  if (version > CURRENT_SAVE_VERSION) throw new SaveFormatError('Save is from a newer version', 'newer');
  return version;
}

const asEnvelope = (data) => Object.hasOwn(data, 'active') ? data : { active: data, previous: data.previous ?? null };
const withSeededV1 = (world) => isRecord(world) && !Object.hasOwn(world, 'generator') ? { ...world, generator: 1 } : world;

// Keys are the FROM versions. Add a step here before increasing CURRENT_SAVE_VERSION.
const MIGRATIONS = {
  0: asEnvelope, // Unversioned seeded saves may store a world directly.
  1: asEnvelope, // v1 saves are accepted as either a single world or a pair.
  2: ({ active, previous }) => ({ active: withSeededV1(active), previous: withSeededV1(previous) })
};

export function migrateSave(oldSave, isItem = isKnownItem) {
  let data = oldSave;
  for (let version = readVersion(data); version < CURRENT_SAVE_VERSION; version++) {
    const migrate = MIGRATIONS[version];
    if (!migrate) throw new SaveFormatError(`No migration from save v${version}`);
    data = migrate(data);
  }
  const active = validateWorld(data.active, isItem);
  if (!active) throw new SaveFormatError('Invalid world data');
  return createSave(active, validateWorld(data.previous, isItem));
}

export function parseSave(raw, isItem = isKnownItem) {
  return raw == null ? createSave() : migrateSave(JSON.parse(raw), isItem);
}

export function encodeSave(active, previous) {
  return JSON.stringify(createSave(active, previous));
}

function isPresetSave(data) {
  return isRecord(data) && !Object.hasOwn(data, 'active') && !Object.hasOwn(data, 'seed')
    && (isRecord(data.modifiedBlocks) || Array.isArray(data.inventory));
}

function migratePreset(data, seed) {
  // Fixed-map coordinates do not describe the same terrain. Keep the original
  // file intact and carry compatible inventory, vitals and time to a dry camp.
  const { x, y, z, yaw } = new VoxelWorld(seed).spawn;
  return migrateSave({
    seed, generator: GENERATOR_VERSION, inventory: data.inventory, hotbar: data.hotbar,
    activeSlot: data.activeSlot, worldTime: data.worldTime,
    player: { x, y, z, yaw, health: data.player?.health, hunger: data.player?.hunger }
  });
}

// Read/upgrade once at startup. The original key is never changed or deleted.
// If a newer build/another tab writes after this read, don't replace its save.
export function openSaveStore({ getStorage = () => globalThis.localStorage, createSeed = randomSeed } = {}) {
  let storage, expected = null, original = null, legacyRaw = null;
  let snapshot = createSave(), migrated = null, issue = null, blocked = false, recoveryRaw = null;
  const protect = (reason, raw = null) => {
    issue = reason;
    blocked = true;
    recoveryRaw = raw;
  };

  const write = (active, previous) => {
    if (blocked) return false;
    try {
      if (storage.getItem(SAVE_KEY) !== expected) {
        protect('changed');
        return false;
      }
      const raw = encodeSave(active, previous);
      storage.setItem(SAVE_KEY, raw);
      expected = raw;
      issue = null;
      return true;
    } catch {
      issue = 'write-failed';
      return false;
    }
  };

  let fromPresetKey = false;
  try {
    storage = getStorage();
    legacyRaw = storage.getItem(LEGACY_SAVE_KEY);
    expected = storage.getItem(SAVE_KEY);
    const seededRaw = expected ?? storage.getItem(SEEDED_V2_SAVE_KEY);
    fromPresetKey = seededRaw === null;
    original = seededRaw ?? legacyRaw;
  } catch {
    protect('unavailable');
  }

  if (!blocked && original !== null) {
    try {
      const old = JSON.parse(original);
      const version = readVersion(old);
      const preset = fromPresetKey && version <= 1 && isPresetSave(old);
      snapshot = preset ? migratePreset(old, createSeed()) : migrateSave(old);
      if (old.previous != null && !snapshot.previous) {
        // Let players load a valid active world without destroying an unreadable backup.
        protect('invalid-backup', original);
      } else if (expected === null || version !== CURRENT_SAVE_VERSION) {
        if (write(snapshot.active, snapshot.previous)) migrated = preset ? 'preset' : 'seeded';
      }
    } catch (error) {
      protect(error instanceof SaveFormatError ? error.issue : 'invalid', original);
    }
  }
  return {
    snapshot, migrated, legacyRaw, write,
    get issue() { return issue; },
    get canWrite() { return !blocked; },
    get recoveryRaw() { return recoveryRaw; }
  };
}
