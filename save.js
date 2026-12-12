import { CHUNK_LAYER, CHUNK_VOLUME, GENERATOR_VERSION, isBlock, normalizeSeed } from './world.js';

export const SAVE_KEY = 'terracraft_seeded_worlds_v2';
export const LEGACY_SAVE_KEY = 'terracraft_survival_save_v1';
export const SAVE_VERSION = 2;
export const FIRST_MORNING = 8 / 24;
export const emptyGuide = () => ({ logs: 0, pickaxe: false, torch: false, frostStaff: false, ice: false, grotto: false });

const bounded = (n, min, max, fallback) => Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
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
  const player = savedPlayer && Number.isFinite(savedPlayer.x) && Math.abs(savedPlayer.x) < Number.MAX_SAFE_INTEGER
    && Number.isFinite(savedPlayer.y) && savedPlayer.y >= 0 && savedPlayer.y < 200
    && Number.isFinite(savedPlayer.z) && Math.abs(savedPlayer.z) < Number.MAX_SAFE_INTEGER
    ? {
        x: savedPlayer.x, y: savedPlayer.y, z: savedPlayer.z,
        yaw: Number.isFinite(savedPlayer.yaw) ? savedPlayer.yaw % (Math.PI * 2) : 0,
        pitch: bounded(savedPlayer.pitch, -Math.PI / 2 + 0.01, Math.PI / 2 - 0.01, 0),
        health: bounded(savedPlayer.health, 1, 20, 20),
        hunger: bounded(savedPlayer.hunger, 0, 20, 20),
        hungerTimer: bounded(savedPlayer.hungerTimer, 0, 18, 0),
        regenTimer: bounded(savedPlayer.regenTimer, 0, 4, 0)
      }
    : null;
  const guide = emptyGuide();
  for (const key of Object.keys(guide)) {
    guide[key] = key === 'logs' ? integer(data.guide?.logs, 0, 2, 0) : data.guide?.[key] === true;
  }
  return {
    generator: GENERATOR_VERSION, seed, inventory: Array.from(inventory), hotbar, edits, player, guide,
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
