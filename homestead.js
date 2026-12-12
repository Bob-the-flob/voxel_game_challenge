import { BLOCK_ID as B, DIRECTIONS, bedID, bedState, doorID, doorState, isReplaceable, collisionBox } from './blocks.js';
import { WORLD_HEIGHT } from './world.js';
import { overlapsVoxel, PLAYER_RADIUS, STANDING_HEIGHT } from './survival.js';

export const cellKey = (x, y, z) => `${x},${y},${z}`;
const inBounds = (y) => y > 0 && y < WORLD_HEIGHT;
const cell = (x, y, z, id) => ({ x, y, z, id });

export function supportsOnTop(id) {
  const box = collisionBox(id);
  return Boolean(box && box[0] === 0 && box[2] === 0 && box[3] === 1 && box[4] === 1 && box[5] === 1);
}

function canPlace(read, positions, blocked) {
  return positions.every(({ x, y, z, id }) => inBounds(y) && isReplaceable(read(x, y, z)) && !blocked(x, y, z, id));
}

export function planDoorPlacement(read, x, y, z, facing, blocked = () => false) {
  const cells = [cell(x, y, z, doorID(facing, false, false)), cell(x, y + 1, z, doorID(facing, true, false))];
  return supportsOnTop(read(x, y - 1, z)) && canPlace(read, cells, blocked) ? cells : null;
}

export function doorPair(read, x, y, z) {
  const state = doorState(read(x, y, z));
  if (!state) return null;
  const by = y - Number(state.upper);
  const lower = doorID(state.facing, false, state.open), upper = doorID(state.facing, true, state.open);
  if (read(x, by, z) !== lower || read(x, by + 1, z) !== upper) return null;
  return { ...state, x, y: by, z };
}

export function planDoorToggle(read, x, y, z, blocked = () => false) {
  const door = doorPair(read, x, y, z);
  if (!door) return null;
  const cells = [cell(x, door.y, z, doorID(door.facing, false, !door.open)), cell(x, door.y + 1, z, doorID(door.facing, true, !door.open))];
  return cells.some((p) => blocked(p.x, p.y, p.z, p.id)) ? null : cells;
}

export function planBedPlacement(read, x, y, z, facing, blocked = () => false) {
  const [dx, dz] = DIRECTIONS[facing];
  const cells = [cell(x, y, z, bedID(facing, false)), cell(x + dx, y, z + dz, bedID(facing, true))];
  return canPlace(read, cells, blocked) && cells.every((p) => supportsOnTop(read(p.x, p.y - 1, p.z))) ? cells : null;
}

export function bedPair(read, x, y, z) {
  const state = bedState(read(x, y, z));
  if (!state) return null;
  const [dx, dz] = DIRECTIONS[state.facing];
  const fx = x - (state.head ? dx : 0), fz = z - (state.head ? dz : 0);
  if (read(fx, y, fz) !== bedID(state.facing, false) || read(fx + dx, y, fz + dz) !== bedID(state.facing, true)) return null;
  return { x: fx, y, z: fz, dx, dz, facing: state.facing };
}

export function pairedCells(read, x, y, z) {
  const door = doorPair(read, x, y, z);
  if (door) return [{ x, y: door.y, z }, { x, y: door.y + 1, z }];
  const bed = bedPair(read, x, y, z);
  return bed ? [{ x: bed.x, y, z: bed.z }, { x: bed.x + bed.dx, y, z: bed.z + bed.dz }] : [{ x, y, z }];
}

export function findBedRespawn(read, anchor) {
  if (!anchor) return null;
  const bed = bedPair(read, anchor.x, anchor.y, anchor.z);
  if (!bed) return null;
  const { x, y, z, dx, dz } = bed;
  for (const [ox, oz] of [[-dx, -dz], [dz, -dx], [-dz, dx], [dx + dz, dz - dx], [dx - dz, dx + dz], [dx * 2, dz * 2]]) {
    const sx = x + ox, sz = z + oz;
    if (!supportsOnTop(read(sx, y - 1, sz)) || read(sx, y, sz) === B.WATER || read(sx, y + 1, sz) === B.WATER) continue;
    if (!overlapsVoxel(read, sx + 0.5, y, sz + 0.5, PLAYER_RADIUS, STANDING_HEIGHT)) return { x: sx + 0.5, y, z: sz + 0.5 };
  }
  return null;
}

export const canSleepAt = (time) => time >= 0.77 || time < 0.23;
export const dawnAfterSleep = (day, time) => ({ day: day + Number(time >= 0.77), time: 6.5 / 24 });
