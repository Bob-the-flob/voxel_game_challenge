import { RECIPES, FUELS, SMELTS, ITEM_DEFS, isKnownItem, stackLimit } from './items.js';

export const SLOT_COUNT = 36;
export const HOTBAR_COUNT = 9;
export const SMELT_SECONDS = 10;
export const slotsOf = (size = SLOT_COUNT) => Array(size).fill(null);
export const makeStack = (id, count = 1, wear = 0) => ({ id, count, wear });
const withCount = (stack, count) => count > 0 ? { ...stack, count } : null;
const canMerge = (a, b) => a && b && a.id === b.id && (a.wear || 0) === (b.wear || 0);

export function validateStack(raw, isItem = isKnownItem) {
  if (!raw || !isItem(raw.id) || !Number.isSafeInteger(raw.count) || raw.count < 1) return null;
  const durability = ITEM_DEFS[raw.id]?.durability ?? 1;
  const wear = Number.isSafeInteger(raw.wear) ? Math.max(0, Math.min(durability - 1, raw.wear)) : 0;
  return makeStack(raw.id, Math.min(raw.count, stackLimit(raw.id)), wear);
}

// Fill matching stacks first, then empty space. Return the count that did not fit.
export function insertStack(slots, stack, start = 0, end = slots.length) {
  if (!stack) return 0;
  let remaining = stack.count;
  const limit = stackLimit(stack.id);
  for (let i = start; i < end && remaining; i++) {
    const old = slots[i];
    if (!canMerge(old, stack) || old.count >= limit) continue;
    const moved = Math.min(remaining, limit - old.count);
    slots[i] = withCount(old, old.count + moved);
    remaining -= moved;
  }
  for (let i = start; i < end && remaining; i++) {
    if (slots[i]) continue;
    const moved = Math.min(remaining, limit);
    slots[i] = withCount(stack, moved);
    remaining -= moved;
  }
  return remaining;
}

export function countItem(slots, id) {
  return slots.reduce((total, stack) => total + (stack?.id === id ? stack.count : 0), 0);
}

export function takeSlot(slots, index, amount = 1) {
  const stack = slots[index];
  if (!stack || !Number.isInteger(amount) || amount < 1) return null;
  const n = Math.min(amount, stack.count);
  slots[index] = withCount(stack, stack.count - n);
  return withCount(stack, n);
}

export function clickStack(slot, cursor, split = false) {
  if (!cursor) {
    if (!slot) return [null, null];
    const grab = split ? Math.ceil(slot.count / 2) : slot.count;
    return [withCount(slot, slot.count - grab), withCount(slot, grab)];
  }
  if (!slot) {
    const drop = split ? 1 : cursor.count;
    return [withCount(cursor, drop), withCount(cursor, cursor.count - drop)];
  }
  if (!canMerge(slot, cursor)) return split ? [slot, cursor] : [cursor, slot];
  const moved = Math.min(stackLimit(slot.id) - slot.count, split ? 1 : cursor.count);
  return [withCount(slot, slot.count + moved), withCount(cursor, cursor.count - moved)];
}

export function transferStack(source, index, target, start = 0, end = target.length) {
  const stack = source[index];
  if (!stack) return 0;
  const left = insertStack(target, stack, start, end);
  source[index] = withCount(stack, left);
  return stack.count - left;
}

export function quickMove(slots, index) {
  const stack = slots[index];
  if (!stack) return;
  const toHotbar = index >= HOTBAR_COUNT;
  slots[index] = withCount(stack, insertStack(slots, stack, toHotbar ? 0 : HOTBAR_COUNT, toHotbar ? HOTBAR_COUNT : SLOT_COUNT));
}

export function legacyToSlots(items = [], hotbar = []) {
  const slots = slotsOf();
  const counts = new Map(items);
  for (let i = 0; i < HOTBAR_COUNT; i++) {
    const id = hotbar[i], count = counts.get(id) || 0;
    if (!count) continue;
    slots[i] = makeStack(id, Math.min(count, stackLimit(id)));
    counts.set(id, count - slots[i].count);
  }
  const overflow = [];
  for (const [id, count] of counts) {
    const left = insertStack(slots, makeStack(id, count));
    if (left) overflow.push(makeStack(id, left));
  }
  return { slots, overflow };
}

export function recipeFits(recipe, size) {
  return recipe.pattern.length <= size && recipe.pattern[0].length <= size;
}

export function ingredientCounts(recipe) {
  const counts = new Map();
  for (const row of recipe.pattern) for (const id of row) if (id) counts.set(id, (counts.get(id) || 0) + 1);
  return counts;
}

export function matchRecipe(grid, size) {
  let top = size, left = size, bottom = -1, right = -1;
  for (let i = 0; i < size * size; i++) {
    if (!grid[i]) continue;
    const x = i % size, y = Math.floor(i / size);
    left = Math.min(left, x); right = Math.max(right, x);
    top = Math.min(top, y); bottom = Math.max(bottom, y);
  }
  const w = right - left + 1, h = bottom - top + 1;
  if (w <= 0 || h <= 0) return null;
  for (const recipe of RECIPES) {
    if (recipe.pattern.length !== h || recipe.pattern[0].length !== w) continue;
    for (const mirror of [false, true]) {
      if (recipe.pattern.every((row, y) => row.every((id, x) => id === (grid[(top + y) * size + left + (mirror ? w - 1 - x : x)]?.id ?? 0)))) return recipe;
    }
  }
  return null;
}

// Recipe book places the actual ingredients, not a second copy of them. Stage all
// changes so a full backpack or missing ingredient never loses existing grid items.
export function loadRecipe(slots, grid, size, recipe, bulk = false) {
  if (!recipeFits(recipe, size)) return false;
  const next = slots.slice();
  for (const stack of grid) if (insertStack(next, stack)) return false;
  let batches = 1;
  if (bulk) {
    const counts = ingredientCounts(recipe);
    batches = Math.min(...Array.from(counts, ([id, needed]) => Math.min(stackLimit(id), Math.floor(countItem(next, id) / needed))));
    if (!batches) return false;
  }
  const placed = slotsOf(size * size);
  for (let y = 0; y < recipe.pattern.length; y++) for (let x = 0; x < recipe.pattern[y].length; x++) {
    const id = recipe.pattern[y][x];
    if (!id) continue;
    let need = batches;
    for (let i = 0; i < next.length && need; i++) if (next[i]?.id === id) need -= takeSlot(next, i, need).count;
    if (need) return false;
    placed[y * size + x] = makeStack(id, batches);
  }
  slots.splice(0, slots.length, ...next);
  grid.splice(0, grid.length, ...placed);
  return true;
}

export function takeCraftResult(slots, grid, size, cursor, intoPack = false) {
  const match = matchRecipe(grid, size);
  if (!match) return null;
  const result = makeStack(match.output, match.count);
  if (intoPack) {
    const next = slots.slice();
    if (insertStack(next, result)) return null;
    slots.splice(0, slots.length, ...next);
  } else {
    if (cursor && (!canMerge(cursor, result) || cursor.count + result.count > stackLimit(result.id))) return null;
    cursor = withCount(result, (cursor?.count ?? 0) + result.count);
  }
  for (let i = 0; i < grid.length; i++) takeSlot(grid, i);
  return { item: match.output, quantity: match.count, cursor };
}

export const newFurnace = () => ({ slots: slotsOf(3), burn: 0, burnMax: 0, progress: 0, recipeItem: null });

export function quickLoadFurnace(station, pack, index) {
  const stack = pack[index];
  if (!stack) return false;
  for (const [slot, accepts] of [[0, SMELTS], [1, FUELS]]) {
    if (!accepts[stack.id]) continue;
    const moved = stack.count - insertStack(station.slots, stack, slot, slot + 1);
    if (moved) {
      takeSlot(pack, index, moved);
      return true;
    }
  }
  return false;
}

export function stepFurnace(station, dt) {
  const { slots } = station;
  let changed = false;
  while (dt > 1e-8) {
    const inputId = slots[0]?.id ?? null;
    const outputId = SMELTS[inputId];
    const output = slots[2];
    const canSmelt = outputId && (!output || (output.id === outputId && output.count < stackLimit(outputId)));
    if (station.recipeItem !== inputId) {
      station.recipeItem = inputId;
      station.progress = 0;
    }
    if (canSmelt && station.burn < 1e-8 && FUELS[slots[1]?.id]) {
      station.burn = station.burnMax = FUELS[slots[1].id];
      takeSlot(slots, 1);
      changed = true;
    }
    if (!canSmelt || station.burn < 1e-8) {
      station.burn = Math.max(0, station.burn - dt);
      station.progress = Math.max(0, station.progress - dt * 2);
      break;
    }
    const hot = Math.min(station.burn, dt, SMELT_SECONDS - station.progress);
    station.burn -= hot;
    station.progress += hot;
    dt -= hot;
    if (station.progress + 1e-8 >= SMELT_SECONDS) {
      station.progress = 0;
      takeSlot(slots, 0);
      slots[2] = makeStack(outputId, (output?.count ?? 0) + 1);
      changed = true;
    }
  }
  return changed;
}
