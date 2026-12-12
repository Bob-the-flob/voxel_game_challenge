import { CHUNK_LAYER, CHUNK_VOLUME, WORLD_HEIGHT, GENERATOR_VERSION, isBlock, normalizeSeed } from './world.js';
import { SLOT_COUNT, SMELT_SECONDS, validateStack } from './inventory.js';

export const SAVE_KEY = 'terracraft_seeded_worlds_v2';
export const LEGACY_SAVE_KEY = 'terracraft_survival_save_v1';
export const SAVE_VERSION = 2;
export const FIRST_MORNING = 8 / 24;
export const emptyGuide = () => ({ logs: 0, pickaxe: false, torch: false, frostStaff: false, ice: false, grotto: false });

const bounded = (n, min, max, fallback) => Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
const isCoordinate = (n) => Number.isFinite(n) && Math.abs(n) < Number.MAX_SAFE_INTEGER;
const integer = (n, min, max, fallback) => Number.isSafeInteger(n) && n >= min && n <= max ? n : fallback;

export function validateWorld(data, isItem) {
  if (!data || typeof data !== 'object' || data.generator !== GENERATOR_VERSION) return null;
  const seed = normalizeSeed(data.seed);
  if (!seed) return null;
  const inventory = new Map();
  if (Array.isArray(data.inventory)) {
    for (const entry of data.inventory) {
      if (!Array.isArray(entry)) continue;
      const [id, count] = entry;
      if (isItem(id) && Number.isSafeInteger(count) && count > 0) inventory.set(id, count);
    }
  }
  const assigned = new Set();
  const hotbar = Array.from({ length: 9 }, (_, i) => {
    const id = Array.isArray(data.hotbar) ? data.hotbar[i] : null;
    if (!inventory.has(id) || assigned.has(id)) return null;
    assigned.add(id);
    return id;
  });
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
        sneaking: savedPlayer.sneaking === true
      }
    : null;
  const slots = Array.isArray(data.slots) ? Array.from({ length: SLOT_COUNT }, (_, i) => validateStack(data.slots[i], isItem)) : null;
  const pendingItems = Array.isArray(data.pendingItems) ? data.pendingItems.map((s) => validateStack(s, isItem)).filter(Boolean) : [];
  const drops = [];
  if (Array.isArray(data.drops)) for (const drop of data.drops) {
    if (!drop || !isCoordinate(drop.x) || !isCoordinate(drop.z) || !Number.isFinite(drop.y) || drop.y < 0 || drop.y > 200) continue;
    const stack = validateStack(drop.stack, isItem);
    if (!stack) continue;
    stack.count = drop.stack.count; // Old aggregated packs can spill a larger overflow stack.
    drops.push({ stack, x: drop.x, y: drop.y, z: drop.z, age: bounded(drop.age, 0, 299, 0), mined: drop.mined === true });
  }
  const furnaces = [];
  if (Array.isArray(data.furnaces)) for (const f of data.furnaces) {
    if (!f || !Number.isSafeInteger(f.x) || !Number.isSafeInteger(f.z) || integer(f.y, 1, WORLD_HEIGHT - 1, 0) === 0) continue;
    furnaces.push({ x: f.x, y: f.y, z: f.z, facing: integer(f.facing, 2, 5, 4), slots: Array.from({ length: 3 }, (_, i) => validateStack(f.slots?.[i], isItem)),
      burn: bounded(f.burn, 0, 80, 0), burnMax: bounded(f.burnMax, 0, 80, 0), progress: bounded(f.progress, 0, SMELT_SECONDS, 0),
      recipeItem: isItem(f.recipeItem) ? f.recipeItem : null });
  }
  const guide = emptyGuide();
  for (const key of Object.keys(guide)) {
    guide[key] = key === 'logs' ? integer(data.guide?.logs, 0, 3, 0) : data.guide?.[key] === true;
  }
  if (!slots && guide.logs === 2) guide.logs = 3; // Honor a completed legacy timber goal.
  return {
    generator: GENERATOR_VERSION, seed, inventory: Array.from(inventory), hotbar, slots, pendingItems, drops, furnaces, edits, player, guide,
    lastDeath: data.lastDeath && isCoordinate(data.lastDeath.x) && isCoordinate(data.lastDeath.z) ? { x: data.lastDeath.x, z: data.lastDeath.z } : null,
    activeSlot: integer(data.activeSlot, 0, 8, 0),
    day: integer(data.day, 1, Number.MAX_SAFE_INTEGER, 1),
    worldTime: Number.isFinite(data.worldTime) && data.worldTime >= 0 && data.worldTime < 1 ? data.worldTime : FIRST_MORNING
  };
}

export function parseSave(raw, isItem) {
  if (!raw) return { active: null, previous: null };
  const data = JSON.parse(raw);
  if (!data || data.version !== SAVE_VERSION) throw new Error('Unsupported save format');
  const active = validateWorld(data.active, isItem);
  if (!active) throw new Error('Invalid world data');
  return { active, previous: validateWorld(data.previous, isItem) };
}

export function encodeSave(active, previous) {
  return JSON.stringify({ version: SAVE_VERSION, active, previous });
}
