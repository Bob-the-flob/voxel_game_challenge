import { BLOCK_ID as B, CROP_MAX_STAGE, cropStage, isFarmland, isReplaceable } from './blocks.js';
import { WORLD_HEIGHT } from './world.js';
import { cellKey } from './homestead.js';

export const CROP_STAGE_SECONDS = 6;
export const SAPLING_SECONDS = 38;

export function isIrrigated(read, x, y, z) {
  for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) {
    if (read(x + dx, y, z + dz) === B.WATER || read(x + dx, y + 1, z + dz) === B.WATER) return true;
  }
  return false;
}

export const supportsSapling = (id) => id === B.GRASS || id === B.DIRT || id === B.SNOW;

// Check all cells up front, so growth cannot erase a build or produce half a tree.
export function planTree(read, x, y, z, blocked = () => false) {
  if (y < 1 || y + 4 >= WORLD_HEIGHT || !supportsSapling(read(x, y - 1, z)) || read(x, y, z) !== B.SAPLING) return null;
  const plan = [];
  for (let h = 0; h <= 4; h++) {
    const radius = h < 2 ? 0 : h === 4 ? 1 : 2;
    for (let dz = -radius; dz <= radius; dz++) for (let dx = -radius; dx <= radius; dx++) {
      if (Math.abs(dx) + Math.abs(dz) > radius + 1 || (h === 4 && Math.abs(dx) + Math.abs(dz) > 1)) continue;
      const id = dx === 0 && dz === 0 && h < 4 ? B.WOOD : B.LEAVES;
      const bx = x + dx, by = y + h, bz = z + dz, old = read(bx, by, bz);
      if (old === B.LEAVES && id === B.LEAVES) continue;
      if (!(isReplaceable(old) || (h === 0 && old === B.SAPLING)) || blocked(bx, by, bz, id)) return null;
      plan.push({ x: bx, y: by, z: bz, id });
    }
  }
  return plan;
}

export class Garden {
  constructor() {
    this.plants = new Map();
    this.elapsed = 0;
  }

  plant(x, y, z, progress = 0) {
    this.plants.set(cellKey(x, y, z), { x, y, z, progress });
  }

  remove(x, y, z) { this.plants.delete(cellKey(x, y, z)); }

  snapshot() { return Array.from(this.plants.values(), (plant) => ({ ...plant })); }

  restore(plants = []) {
    this.plants.clear();
    this.elapsed = 0;
    for (const { x, y, z, progress } of plants) this.plant(x, y, z, progress);
  }

  update(dt, { read, write, active, lit, blocked }) {
    this.elapsed += dt;
    if (this.elapsed < 1) return;
    const elapsed = this.elapsed;
    this.elapsed = 0;
    for (const [key, plant] of this.plants) {
      const { x, y, z } = plant;
      if (!active(x, z)) continue;
      const id = read(x, y, z), stage = cropStage(id);
      if (isFarmland(id)) {
        const hydrated = isIrrigated(read, x, y, z) ? B.WET_FARMLAND : B.FARMLAND;
        if (id !== hydrated) write(x, y, z, hydrated);
        continue;
      }
      if (stage < 0 && id !== B.SAPLING) { this.plants.delete(key); continue; }
      if (!lit(x, y, z)) continue;
      if (id === B.SAPLING) {
        plant.progress = Math.min(SAPLING_SECONDS, plant.progress + elapsed);
        if (plant.progress < SAPLING_SECONDS) continue;
        const plan = planTree(read, x, y, z, blocked);
        if (!plan) continue;
        this.plants.delete(key);
        for (const p of plan) write(p.x, p.y, p.z, p.id);
        continue;
      }
      const soil = read(x, y - 1, z);
      if (!isFarmland(soil)) { this.plants.delete(key); write(x, y, z, B.AIR); continue; }
      const wet = isIrrigated(read, x, y - 1, z);
      const surface = wet ? B.WET_FARMLAND : B.FARMLAND;
      if (soil !== surface) write(x, y - 1, z, surface);
      if (stage === CROP_MAX_STAGE) continue;
      plant.progress += elapsed * (wet ? 1 : 0.34);
      const steps = Math.floor(plant.progress / CROP_STAGE_SECONDS);
      if (steps > 0) {
        const next = Math.min(CROP_MAX_STAGE, stage + steps);
        write(x, y, z, B.WHEAT_0 + next);
        plant.progress = next === CROP_MAX_STAGE ? 0 : plant.progress % CROP_STAGE_SECONDS;
      }
    }
  }
}
