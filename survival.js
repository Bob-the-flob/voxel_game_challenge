import { BLOCK_ID, collisionBox, boxOverlapsPlayer } from './blocks.js';

export const STANDING_HEIGHT = 1.8;
export const CROUCH_HEIGHT = 1.5;
export const EYE_HEIGHT = 1.62;
export const CROUCH_EYE = 1.27;
export const PLAYER_RADIUS = 0.3;
export const WALK_SPEED = 4.317;
export const SPRINT_SPEED = 5.612;
export const SNEAK_SPEED = 1.31;
export const SWIM_SPEED = 2.35;
export const SWIM_HEIGHT = 0.6;
export const SWIM_EYE = 0.4;
export const GRAVITY = 30;
export const JUMP_SPEED = 8.9;

export function overlapsVoxel(read, px, py, pz, radius = PLAYER_RADIUS, height = STANDING_HEIGHT) {
  const minX = Math.floor(px - radius + 1e-6), maxX = Math.floor(px + radius - 1e-6);
  const minZ = Math.floor(pz - radius + 1e-6), maxZ = Math.floor(pz + radius - 1e-6);
  const minY = Math.floor(py + 1e-6), maxY = Math.floor(py + height - 1e-6);
  for (let y = minY; y <= maxY; y++) for (let z = minZ; z <= maxZ; z++) for (let x = minX; x <= maxX; x++) {
    if (boxOverlapsPlayer(collisionBox(read(x, y, z)), x, y, z, px, py, pz, radius, height)) return true;
  }
  return false;
}

// Sweep the feet vertically, stopping at the exact surface height of beds/slabs.
export function sweepVertical(read, px, y, pz, goalY, radius = PLAYER_RADIUS, height = STANDING_HEIGHT) {
  const down = goalY < y;
  if (goalY === y) return null;
  const start = down ? y : y + height;
  const end = down ? goalY : goalY + height;
  const minX = Math.floor(px - radius + 1e-6), maxX = Math.floor(px + radius - 1e-6);
  const minZ = Math.floor(pz - radius + 1e-6), maxZ = Math.floor(pz + radius - 1e-6);
  const minY = Math.floor(Math.min(start, end) - 1e-6), maxY = Math.floor(Math.max(start, end) + 1e-6);
  let stop = null;
  for (let by = minY; by <= maxY; by++) for (let bz = minZ; bz <= maxZ; bz++) for (let bx = minX; bx <= maxX; bx++) {
    const box = collisionBox(read(bx, by, bz));
    if (!box || bx + box[0] >= px + radius - 1e-6 || bx + box[3] <= px - radius + 1e-6
      || bz + box[2] >= pz + radius - 1e-6 || bz + box[5] <= pz - radius + 1e-6) continue;
    const plane = by + box[down ? 4 : 1];
    if (down && plane <= start + 1e-6 && plane >= end && (stop === null || plane > stop)) stop = plane;
    if (!down && plane >= start - 1e-6 && plane <= end && (stop === null || plane < stop)) stop = plane;
  }
  return stop === null ? null : stop - (down ? 0 : height);
}

export function shortStep(read, x, y, z, radius, height, rise = 0.6) {
  const above = y + rise;
  if (overlapsVoxel(read, x, above, z, radius, height)) return null;
  const top = sweepVertical(read, x, above, z, y, radius, height);
  return top !== null && top > y + 1e-5 ? top : null;
}

export function coveredByWater(read, px, py, pz) {
  const x = Math.floor(px), y = Math.floor(py), z = Math.floor(pz);
  return read(x, y, z) === BLOCK_ID.WATER && (py - y < 0.88 || read(x, y + 1, z) !== BLOCK_ID.AIR);
}

export function canMoveHorizontally(read, x, y, z, height, protectEdge) {
  if (overlapsVoxel(read, x, y, z, PLAYER_RADIUS, height)) return false;
  return !protectEdge || overlapsVoxel(read, x, y - 0.085, z, PLAYER_RADIUS, 0.07);
}

export function fallDamage(highestY, landingY, inWater) {
  return inWater ? 0 : Math.max(0, Math.ceil(highestY - landingY - 3 - 1e-6));
}

export function attackDamage(base, charge, critical) {
  const strength = Math.max(0, Math.min(1, charge));
  return base * (0.2 + strength * strength * 0.8) * (critical && strength >= 0.9 ? 1.5 : 1);
}

// Entry distance of a normalized ray into a player-sized box, bounded to this step.
export function rayBoxEntry(origin, dir, maxDistance, feet, radius, height) {
  let enter = 0, exit = maxDistance;
  for (const axis of ['x', 'y', 'z']) {
    const lo = feet[axis] - (axis === 'y' ? 0 : radius);
    const hi = feet[axis] + (axis === 'y' ? height : radius);
    const speed = dir[axis];
    const start = origin[axis];
    if (Math.abs(speed) < 1e-8) {
      if (start < lo || start > hi) return null;
      continue;
    }
    const a = (lo - start) / speed, b = (hi - start) / speed;
    enter = Math.max(enter, Math.min(a, b));
    exit = Math.min(exit, Math.max(a, b));
    if (enter > exit) return null;
  }
  return enter;
}

export function exhaust(player, amount) {
  player.exhaustion = Math.min(40, player.exhaustion + amount);
}

export function eatFood(player, food) {
  player.hunger = Math.min(player.maxHunger, player.hunger + food.hunger);
  player.saturation = Math.min(player.hunger, player.saturation + food.saturation);
}

// Update hunger and return the health change due to regeneration or starvation.
export function tickFood(player, dt) {
  while (player.exhaustion >= 4) {
    player.exhaustion -= 4;
    if (player.saturation > 0) player.saturation = Math.max(0, player.saturation - 1);
    else player.hunger = Math.max(0, player.hunger - 1);
  }
  const hungry = player.hunger === 0;
  const healing = player.hunger >= 18 && player.health < player.maxHealth;
  if (!hungry && !healing) {
    player.foodTimer = 0;
    return 0;
  }
  const wellFed = player.hunger >= player.maxHunger && player.saturation > 0;
  const interval = wellFed ? 0.5 : 4;
  player.foodTimer += dt;
  if (player.foodTimer + 1e-8 < interval) return 0;
  player.foodTimer = 0;
  if (hungry) return -Math.max(0, Math.min(1, player.health - 1));
  const cost = wellFed ? Math.min(6, player.saturation) : 6;
  exhaust(player, cost);
  return cost / 6;
}
