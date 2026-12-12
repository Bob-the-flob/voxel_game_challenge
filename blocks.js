// Block state IDs are stored directly in Uint8Array chunks and sparse save edits.
// Existing IDs are permanent. Directional and growing blocks occupy contiguous ranges.
export const BLOCK_ID = Object.freeze({
  AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, COBBLESTONE: 4, WOOD: 5,
  PLANKS: 6, LEAVES: 7, SAND: 8, SNOW: 9, WATER: 10, ICE: 11,
  COAL_ORE: 12, IRON_ORE: 13, GOLD_ORE: 14, RUBY_ORE: 15, SAPPHIRE_ORE: 16,
  WORKBENCH: 17, TORCH: 18, BEDROCK: 19, PINE_LEAVES: 20, CACTUS: 21, FURNACE: 22,
  GLASS: 23, CHEST: 24, FARMLAND: 25, WET_FARMLAND: 26, TALL_GRASS: 27,
  WHEAT_0: 28, WHEAT_1: 29, WHEAT_2: 30, WHEAT_3: 31, WHEAT_4: 32, WHEAT_5: 33, WHEAT_6: 34, WHEAT_7: 35,
  SAPLING: 36, STONE_BRICKS: 37, GRAVEL: 38, DIAMOND_ORE: 39, WOOL_BLOCK: 40,
  OAK_SLAB: 41, TOP_OAK_SLAB: 42, SMOOTH_STONE: 43,
  LADDER_N: 44, LADDER_E: 45, LADDER_S: 46, LADDER_W: 47,
  BED_N_FOOT: 48, BED_N_HEAD: 49, BED_E_FOOT: 50, BED_E_HEAD: 51,
  BED_S_FOOT: 52, BED_S_HEAD: 53, BED_W_FOOT: 54, BED_W_HEAD: 55,
  DOOR_N_LOWER: 56, DOOR_N_UPPER: 57, DOOR_N_OPEN_LOWER: 58, DOOR_N_OPEN_UPPER: 59,
  DOOR_E_LOWER: 60, DOOR_E_UPPER: 61, DOOR_E_OPEN_LOWER: 62, DOOR_E_OPEN_UPPER: 63,
  DOOR_S_LOWER: 64, DOOR_S_UPPER: 65, DOOR_S_OPEN_LOWER: 66, DOOR_S_OPEN_UPPER: 67,
  DOOR_W_LOWER: 68, DOOR_W_UPPER: 69, DOOR_W_OPEN_LOWER: 70, DOOR_W_OPEN_UPPER: 71,
  SANDSTONE: 72
});

const B = BLOCK_ID;
export const DIRECTIONS = Object.freeze([[0, -1], [1, 0], [0, 1], [-1, 0]]);
export const FULL_BOX = Object.freeze([0, 0, 0, 1, 1, 1]);
export const CROP_MAX_STAGE = 7;
export const cropStage = (id) => id >= B.WHEAT_0 && id <= B.WHEAT_7 ? id - B.WHEAT_0 : -1;
export const isFarmland = (id) => id === B.FARMLAND || id === B.WET_FARMLAND;
export const isPlant = (id) => id === B.TALL_GRASS || id === B.SAPLING || cropStage(id) >= 0;
export const isReplaceable = (id) => id === B.AIR || id === B.TALL_GRASS;
export const isLadder = (id) => id >= B.LADDER_N && id <= B.LADDER_W;
export const isBed = (id) => id >= B.BED_N_FOOT && id <= B.BED_W_HEAD;
export const isDoor = (id) => id >= B.DOOR_N_LOWER && id <= B.DOOR_W_OPEN_UPPER;
export const ladderID = (facing) => B.LADDER_N + facing;
export const bedID = (facing, head) => B.BED_N_FOOT + facing * 2 + Number(Boolean(head));
export const doorID = (facing, upper, open) => B.DOOR_N_LOWER + facing * 4 + (open ? 2 : 0) + Number(Boolean(upper));
export const bedState = (id) => isBed(id) ? { facing: (id - B.BED_N_FOOT) >> 1, head: (id - B.BED_N_FOOT) % 2 === 1 } : null;
export const doorState = (id) => isDoor(id) ? { facing: (id - B.DOOR_N_LOWER) >> 2, upper: Boolean((id - B.DOOR_N_LOWER) & 1), open: Boolean((id - B.DOOR_N_LOWER) & 2) } : null;

export function facingFromVector(dx, dz) {
  return Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : (dz > 0 ? 2 : 0);
}

function edgeBox(facing, depth) {
  const [dx, dz] = DIRECTIONS[facing];
  if (dx === 1) return [1 - depth, 0, 0, 1, 1, 1];
  if (dx === -1) return [0, 0, 0, depth, 1, 1];
  if (dz === 1) return [0, 0, 1 - depth, 1, 1, 1];
  return [0, 0, 0, 1, 1, depth];
}

const defined = new Set(Object.values(B));
const collision = [];
const selection = [];
for (const id of defined) {
  let box = FULL_BOX;
  let pick = null;
  if (id === B.AIR || id === B.WATER || id === B.TORCH || isPlant(id) || isLadder(id)) box = null;
  if (id === B.WATER) pick = FULL_BOX;
  if (id === B.TORCH) pick = [0.42, 0, 0.42, 0.58, 0.65, 0.58];
  if (id === B.TALL_GRASS) pick = [0.15, 0, 0.15, 0.85, 0.64, 0.85];
  if (id === B.SAPLING) pick = [0.23, 0, 0.23, 0.77, 0.72, 0.77];
  if (id === B.CHEST) box = [0.045, 0, 0.045, 0.955, 0.875, 0.955];
  if (isFarmland(id)) box = [0, 0, 0, 1, 0.9375, 1];
  if (id === B.OAK_SLAB) box = [0, 0, 0, 1, 0.5, 1];
  if (id === B.TOP_OAK_SLAB) box = [0, 0.5, 0, 1, 1, 1];
  if (isBed(id)) box = [0, 0, 0, 1, 0.5625, 1];
  if (isDoor(id)) {
    const { facing, open } = doorState(id);
    box = edgeBox(open ? (facing + 1) % 4 : facing, 0.1875);
  }
  if (isLadder(id)) pick = edgeBox(id - B.LADDER_N, 0.10);
  if (cropStage(id) >= 0) pick = [0.08, 0, 0.08, 0.92, 0.18 + cropStage(id) * 0.085, 0.92];
  collision[id] = box;
  selection[id] = pick ?? box;
}

export const isBlock = (id) => defined.has(id);
export const collisionBox = (id) => collision[id] ?? null;
export const selectionBox = (id) => selection[id] ?? null;
export const isSolidBlock = (id) => Boolean(collision[id]);
export const isFullCube = (id) => collision[id] === FULL_BOX;
export const isOpaqueCube = (id) => isFullCube(id) && id !== B.GLASS;

export function boxOverlapsPlayer(box, bx, by, bz, x, y, z, radius, height) {
  return Boolean(box && bx + box[3] > x - radius + 1e-6 && bx + box[0] < x + radius - 1e-6
    && by + box[4] > y + 1e-6 && by + box[1] < y + height - 1e-6
    && bz + box[5] > z - radius + 1e-6 && bz + box[2] < z + radius - 1e-6);
}

// Ray entry into a block's individual shape. Direction is normalized by the caller.
export function rayBlockBox(origin, direction, maxDistance, x, y, z, box) {
  let enter = 0, exit = maxDistance, axis = -1, sign = 0;
  const axes = ['x', 'y', 'z'];
  const coords = [x, y, z];
  for (let i = 0; i < 3; i++) {
    const start = origin[axes[i]] - coords[i], speed = direction[axes[i]];
    const lo = box[i], hi = box[i + 3];
    if (speed === 0) {
      if (start < lo || start > hi) return null;
      continue;
    }
    const a = (lo - start) / speed, b = (hi - start) / speed;
    const entry = Math.min(a, b);
    if (entry > enter) { enter = entry; axis = i; sign = speed < 0 ? 1 : -1; }
    exit = Math.min(exit, Math.max(a, b));
    if (enter > exit) return null;
  }
  return { distance: enter, normalX: axis === 0 ? sign : 0, normalY: axis === 1 ? sign : 0, normalZ: axis === 2 ? sign : 0 };
}
