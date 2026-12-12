import { BLOCK_ID as B, isBlock, isSolidBlock, FULL_BOX, collisionBox, selectionBox, rayBlockBox } from './blocks.js';
export { BLOCK_ID, isBlock, isSolidBlock } from './blocks.js';

// Keep the original generator for existing worlds. New seeds use the latest version.
export const GENERATOR_VERSION = 2;
export const supportsGenerator = (version) => version === 1 || version === GENERATOR_VERSION;
export const CHUNK_SIZE = 16;
export const WORLD_HEIGHT = 64;
export const CHUNK_LAYER = CHUNK_SIZE * CHUNK_SIZE;
export const CHUNK_VOLUME = CHUNK_LAYER * WORLD_HEIGHT;
export const SEA_LEVEL = 21;
export const MAX_SEED_LENGTH = 48;

export const chunkCoord = (n) => Math.floor(n / CHUNK_SIZE);
export const chunkKey = (cx, cz) => `${cx},${cz}`;
export const localIndex = (lx, y, lz) => lx + lz * CHUNK_SIZE + y * CHUNK_LAYER;
export const normalizeSeed = (seed) => typeof seed === 'string' ? seed.trim().slice(0, MAX_SEED_LENGTH) : '';

export function randomSeed() {
  const [n] = globalThis.crypto.getRandomValues(new Uint32Array(1));
  return `terra-${n.toString(36).padStart(7, '0')}`;
}

function hashSeed(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return hash >>> 0;
}

function hashAt(seed, x, y, z) {
  let h = seed ^ Math.imul(x, 0x9e3779b1) ^ Math.imul(y, 0x85ebca77) ^ Math.imul(z, 0xc2b2ae3d);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const smoothstep = (lo, hi, n) => smooth(clamp((n - lo) / (hi - lo), 0, 1));

function noise2(seed, x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const tx = smooth(x - ix), tz = smooth(z - iz);
  return lerp(
    lerp(hashAt(seed, ix, 0, iz), hashAt(seed, ix + 1, 0, iz), tx),
    lerp(hashAt(seed, ix, 0, iz + 1), hashAt(seed, ix + 1, 0, iz + 1), tx), tz
  );
}

function noise3(seed, x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const tx = smooth(x - ix), ty = smooth(y - iy), tz = smooth(z - iz);
  const near = lerp(
    lerp(hashAt(seed, ix, iy, iz), hashAt(seed, ix + 1, iy, iz), tx),
    lerp(hashAt(seed, ix, iy + 1, iz), hashAt(seed, ix + 1, iy + 1, iz), tx), ty
  );
  const far = lerp(
    lerp(hashAt(seed, ix, iy, iz + 1), hashAt(seed, ix + 1, iy, iz + 1), tx),
    lerp(hashAt(seed, ix, iy + 1, iz + 1), hashAt(seed, ix + 1, iy + 1, iz + 1), tx), ty
  );
  return lerp(near, far, tz);
}

function biomeAndHeight(seed, x, z) {
  const coast = noise2(seed ^ 971, x / 88, z / 88);
  const hills = noise2(seed ^ 695, x / 30, z / 30);
  const detail = noise2(seed ^ 357, x / 10, z / 10);
  const temp = noise2(seed ^ 225, x / 108, z / 108) * 0.82 + noise2(seed ^ 94, x / 32, z / 32) * 0.18;
  const moisture = noise2(seed ^ 671, x / 91, z / 91) * 0.85 + noise2(seed ^ 160, x / 37, z / 37) * 0.15;
  const ridge = smoothstep(0.56, 0.9, hills) * smoothstep(0.39, 0.7, coast);
  const height = SEA_LEVEL + 5 + (coast - 0.5) * 26 + (hills - 0.5) * 8 + (detail - 0.5) * 3 + ridge * 19;
  const biome = temp < 0.35 || height > 42 ? 'Snowfields'
    : temp > 0.57 && moisture < 0.52 ? 'Dunes'
    : height > 34 ? 'Highlands'
    : moisture > 0.49 ? 'Pine Forest' : 'Meadow';
  return { biome, height };
}

function makeFrostmere(seed) {
  const forward = [[0, -1], [1, 0], [0, 1], [-1, 0]][seed & 3];
  const right = [-forward[1], forward[0]];
  const center = 24 + ((seed >>> 3) % 4);
  const length = 12 + ((seed >>> 6) % 3);
  const width = 10 + ((seed >>> 9) % 4);
  const entrance = center + length + 1;
  const chamber = entrance + 10;
  const outcropU = seed & 4 ? -7 : 7;
  const toWorld = (u, v) => ({ x: u * right[0] + v * forward[0], z: u * right[1] + v * forward[1] });
  const toLocal = (x, z) => ({ u: x * right[0] + z * right[1], v: x * forward[0] + z * forward[1] });
  return {
    toWorld, toLocal, center, length, width, entrance, chamber, outcropU,
    outcrop: toWorld(outcropU, 7), nearBank: toWorld(0, center - length - 2),
    cave: toWorld(0, entrance), facing: Math.atan2(-forward[0], -forward[1])
  };
}

function lakeDistance(seed, site, u, v, x, z) {
  return Math.hypot(u / site.width, (v - site.center) / site.length)
    + (noise2(seed ^ 822, x / 7, z / 7) - 0.5) * 0.12;
}

function isCave(seed, x, y, z, nearSurface) {
  // Two intersecting bands form winding tunnels. A coarser field opens rooms.
  const a = noise3(seed ^ 2741, x / 23, y / 15, z / 23);
  const b = noise3(seed ^ 9258, x / 16, y / 16, z / 16);
  if (nearSurface) return a > 0.73 && b > 0.73;
  return (Math.abs(a - 0.5) < 0.095 && Math.abs(b - 0.5) < 0.13)
    || (a > 0.7 && b > 0.59);
}

function stoneAt(seed, x, y, z, generator) {
  const roll = hashAt(seed ^ 1810, x, y, z);
  if (y <= 13 && roll < 0.019) return roll < 0.0095 ? B.RUBY_ORE : B.SAPPHIRE_ORE;
  if (y <= 18 && roll < 0.034) return B.GOLD_ORE;
  if (y <= 29 && roll < 0.073) return B.IRON_ORE;
  if (roll < 0.124) return B.COAL_ORE;
  if (generator >= 2) {
    if (y <= 13 && roll < 0.1295) return B.DIAMOND_ORE;
    if (y <= 27 && roll >= 0.13 && roll < 0.163) return B.GRAVEL;
  }
  return B.STONE;
}

const OUTCROP_TOP = new Map([
  ['-2,0', B.COAL_ORE], ['-1,-1', B.IRON_ORE], ['0,0', B.SAPPHIRE_ORE],
  ['1,0', B.SAPPHIRE_ORE], ['0,1', B.IRON_ORE], ['1,-1', B.COAL_ORE]
]);
const GROTTO_ORES = new Map([
  ['-2,-2', B.SAPPHIRE_ORE], ['2,-1', B.SAPPHIRE_ORE], ['-3,1', B.RUBY_ORE],
  ['2,2', B.RUBY_ORE], ['-2,3', B.RUBY_ORE], ['1,4', B.GOLD_ORE]
]);

export class VoxelWorld {
  constructor(seed, edits = [], generator = GENERATOR_VERSION) {
    this.seed = normalizeSeed(seed);
    if (!this.seed) throw new Error('A seed is required');
    if (!supportsGenerator(generator)) throw new Error('Unsupported terrain generator');
    this.generator = generator;
    this.hash = hashSeed(this.seed);
    this.site = makeFrostmere(this.hash);
    this.chunks = new Map();
    this.edits = new Map();
    for (const [cx, cz, blocks] of edits) this.edits.set(chunkKey(cx, cz), new Map(blocks));
    this.spawn = { x: 0.5, y: this.column(0, 0).height + 1, z: 0.5, yaw: this.site.facing };
  }

  column(x, z) {
    let { biome, height } = biomeAndHeight(this.hash, x, z);
    const { u, v } = this.site.toLocal(x, z);
    const basin = 1 - smoothstep(28, 47, Math.hypot(u, (v - 19) * 0.82));
    let lake = Infinity;
    let grottoHill = 0;
    const camp = Math.hypot(u, v);
    if (basin > 0) {
      const valley = SEA_LEVEL + 3 + (noise2(this.hash ^ 601, x / 17, z / 17) - 0.5) * 5;
      height = lerp(height, valley, basin);
      if (basin > 0.55) biome = 'Meadow';
      if (camp < 8) height = lerp(SEA_LEVEL + 2, height, smoothstep(5, 8, camp));
      const nearShore = this.site.center - this.site.length;
      if (v >= 0 && v <= nearShore && Math.abs(u) < 8) {
        const bankSlope = lerp(SEA_LEVEL + 2, SEA_LEVEL, smoothstep(4, nearShore, v));
        height = lerp(bankSlope, height, smoothstep(3, 8, Math.abs(u)));
      }
      lake = lakeDistance(this.hash, this.site, u, v, x, z);
      if (lake <= 1) height = SEA_LEVEL - 2 - (1 - lake) * 5;
      else if (lake < 1.21) height = lerp(SEA_LEVEL, height, smoothstep(1, 1.21, lake));
      if (v >= this.site.entrance) {
        const d = Math.hypot(u / 11, (v - this.site.chamber) / 17);
        grottoHill = Math.max(0, 1 - d * d);
        if (grottoHill > 0) height = Math.max(height, SEA_LEVEL + 1 + grottoHill * 16);
      }
    }
    height = clamp(Math.round(height), 5, WORLD_HEIGHT - 12);
    if (lake <= 1) biome = 'Frostmere';
    else if (height <= SEA_LEVEL) biome = 'Shallows';
    let surface = B.GRASS, subsoil = B.DIRT;
    if (grottoHill > 0.2 || biome === 'Highlands') surface = subsoil = B.STONE;
    else if (biome === 'Frostmere' || biome === 'Shallows' || biome === 'Dunes' || lake < 1.12) surface = subsoil = B.SAND;
    else if (biome === 'Snowfields') surface = B.SNOW;
    return { height, biome, surface, subsoil, u, v, camp, lake, grottoHill };
  }

  getBiomeAt(x, z) {
    const column = this.column(x, z);
    return column.grottoHill > 0.2 ? 'Crystal Grotto' : column.biome;
  }

  isFrostmere(x, z) {
    const { u, v } = this.site.toLocal(x, z);
    return lakeDistance(this.hash, this.site, u, v, x, z) < 1;
  }

  isGrotto(x, y, z) {
    const { u, v } = this.site.toLocal(x, z);
    return y > SEA_LEVEL && y < SEA_LEVEL + 6 && Math.hypot(u / 6, (v - this.site.chamber) / 7) < 0.85;
  }

  generateChunk(cx, cz) {
    const base = new Uint8Array(CHUNK_VOLUME);
    const startX = cx * CHUNK_SIZE;
    const startZ = cz * CHUNK_SIZE;
    for (let lz = 0; lz < CHUNK_SIZE; lz++) {
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        const x = startX + lx, z = startZ + lz;
        const col = this.column(x, z);
        const { height, surface, subsoil, u, v } = col;
        let i = localIndex(lx, 0, lz);
        base[i] = B.BEDROCK;
        for (let y = 1; y <= height; y++) {
          i += CHUNK_LAYER;
          const canCarve = y >= 3 && y <= height - (col.camp < 9 || col.lake < 1.2 ? 5 : 0)
            && (y < height - 2 || (col.grottoHill === 0 && height > SEA_LEVEL + 4));
          if (canCarve && isCave(this.hash, x, y, z, y >= height - 2)) continue;
          base[i] = y === height ? surface : y >= height - 2 ? subsoil : stoneAt(this.hash, x, y, z, this.generator);
        }
        for (let y = height + 1; y <= SEA_LEVEL; y++) base[localIndex(lx, y, lz)] = B.WATER;

        // A few exposed ore blocks on the near shore make the frost staff obtainable
        // before crossing the lake. The large geode on the far shore is the reward.
        const du = u - this.site.outcropU, dv = v - 7;
        if (Math.hypot(du, dv) < 2.6) {
          const ore = OUTCROP_TOP.get(`${du},${dv}`);
          if (ore || hashAt(this.hash, x, 2, z) < 0.62) {
            base[localIndex(lx, height + 1, lz)] = ore ?? B.STONE;
            if (ore === B.SAPPHIRE_ORE) base[localIndex(lx, height, lz)] = B.STONE;
          }
        }
        if (v >= this.site.entrance && v < this.site.chamber + 7) {
          const chamberDepth = v - this.site.chamber;
          const room = 1 - (u / 6) ** 2 - (chamberDepth / 7) ** 2;
          const tunnel = v <= this.site.chamber && Math.abs(u) <= (v > this.site.entrance + 4 ? 2 : 1);
          if (tunnel || room > 0) {
            base[localIndex(lx, SEA_LEVEL, lz)] = B.STONE;
            const ceiling = SEA_LEVEL + Math.max(tunnel ? 3 : 2, Math.floor(3 + room * 5));
            for (let y = SEA_LEVEL + 1; y <= ceiling; y++) base[localIndex(lx, y, lz)] = B.AIR;
            const ore = GROTTO_ORES.get(`${u},${chamberDepth}`);
            if (ore) {
              base[localIndex(lx, SEA_LEVEL + 1, lz)] = ore;
              base[localIndex(lx, SEA_LEVEL, lz)] = ore;
            }
          }
        }
      }
    }

    // Tree origins are chosen on a global grid. Include neighbor origins so a
    // canopy is identical on either side of a chunk seam, however we load it.
    const setTrunk = (x, y, z, id) => {
      if (x < startX || x >= startX + CHUNK_SIZE || z < startZ || z >= startZ + CHUNK_SIZE) return;
      const at = localIndex(x - startX, y, z - startZ);
      if (base[at] === B.AIR || base[at] === B.LEAVES || base[at] === B.PINE_LEAVES) base[at] = id;
    };
    const setLeaf = (x, y, z, id) => {
      if (x < startX || x >= startX + CHUNK_SIZE || z < startZ || z >= startZ + CHUNK_SIZE) return;
      const at = localIndex(x - startX, y, z - startZ);
      if (base[at] === B.AIR) base[at] = id;
    };
    const plant = (x, z, col, size, pine, cactus = false) => {
      for (let h = 1; h <= size; h++) setTrunk(x, col.height + h, z, cactus ? B.CACTUS : B.WOOD);
      if (cactus) return;
      for (let h = size - (pine ? 3 : 1); h <= size + 1; h++) {
        const r = pine ? (h < size - 1 ? 2 : h <= size ? 1 : 0) : h < size + 1 ? 2 : 1;
        for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) + Math.abs(dz) <= r + (pine ? 0 : 1)) {
            setLeaf(x + dx, col.height + h, z + dz, pine ? B.PINE_LEAVES : B.LEAVES);
          }
        }
      }
    };
    const step = 5;
    for (let gz = Math.floor((startZ - 2) / step); gz <= Math.floor((startZ + CHUNK_SIZE + 1) / step); gz++) {
      for (let gx = Math.floor((startX - 2) / step); gx <= Math.floor((startX + CHUNK_SIZE + 1) / step); gx++) {
        const x = gx * step + Math.floor(hashAt(this.hash ^ 392, gx, 0, gz) * step);
        const z = gz * step + Math.floor(hashAt(this.hash ^ 212, gx, 0, gz) * step);
        if (x < startX - 2 || x > startX + CHUNK_SIZE + 1 || z < startZ - 2 || z > startZ + CHUNK_SIZE + 1) continue;
        const col = this.column(x, z);
        if (col.height <= SEA_LEVEL || col.camp < 10 || col.lake < 1.23 || col.grottoHill > 0) continue;
        const rate = col.biome === 'Pine Forest' ? 0.82 : col.biome === 'Snowfields' ? 0.42 : col.biome === 'Dunes' ? 0.24 : 0.33;
        const roll = hashAt(this.hash ^ 522, gx, 0, gz);
        if (roll > rate || (col.surface !== B.GRASS && col.surface !== B.SNOW && col.biome !== 'Dunes')) continue;
        const pine = col.biome === 'Pine Forest' || col.biome === 'Snowfields';
        plant(x, z, col, col.biome === 'Dunes' ? 2 + (roll < 0.1 ? 1 : 0) : (pine ? 5 : 4) + Math.floor(roll * 3), pine, col.biome === 'Dunes');
      }
    }
    for (const [u, v, height] of [[-1, 4, 7], [5, 5, 6], [-6, -3, 5]]) {
      const { x, z } = this.site.toWorld(u, v);
      if (x >= startX - 2 && x < startX + CHUNK_SIZE + 2 && z >= startZ - 2 && z < startZ + CHUNK_SIZE + 2) {
        plant(x, z, this.column(x, z), height, false);
      }
    }
    if (this.generator >= 2) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        const x = startX + lx, z = startZ + lz;
        const { height, surface, camp, u, v } = this.column(x, z);
        if (surface !== B.GRASS || height <= SEA_LEVEL) continue;
        const starter = (Math.abs(u) === 3 && v === 2) || (u === 2 && v === -2);
        if (!starter && (camp < 5 || hashAt(this.hash ^ 1721, x, 4, z) > 0.15)) continue;
        const index = localIndex(lx, height + 1, lz);
        if (base[index] === B.AIR) base[index] = B.TALL_GRASS;
      }
    }
    return base;
  }

  getChunk(cx, cz) {
    const key = chunkKey(cx, cz);
    let chunk = this.chunks.get(key);
    if (!chunk) {
      const base = this.generateChunk(cx, cz);
      const edits = this.edits.get(key);
      const voxels = edits ? base.slice() : base;
      if (edits) for (const [i, id] of edits) voxels[i] = id;
      chunk = { cx, cz, base, voxels };
      this.chunks.set(key, chunk);
    }
    return chunk;
  }

  getBlock(x, y, z) {
    if (y < 0) return B.BEDROCK;
    if (y >= WORLD_HEIGHT) return B.AIR;
    const cx = chunkCoord(x), cz = chunkCoord(z);
    return this.getChunk(cx, cz).voxels[localIndex(x - cx * CHUNK_SIZE, y, z - cz * CHUNK_SIZE)];
  }

  setBlock(x, y, z, id) {
    if (!Number.isInteger(y) || y <= 0 || y >= WORLD_HEIGHT || !isBlock(id)) return false;
    const cx = chunkCoord(x), cz = chunkCoord(z);
    const chunk = this.getChunk(cx, cz);
    const i = localIndex(x - cx * CHUNK_SIZE, y, z - cz * CHUNK_SIZE);
    if (chunk.voxels[i] === id) return false;
    const key = chunkKey(cx, cz);
    let edits = this.edits.get(key);
    if (chunk.base[i] === id) {
      edits.delete(i);
      if (edits.size === 0) this.edits.delete(key);
    } else {
      if (!edits) this.edits.set(key, edits = new Map());
      edits.set(i, id);
    }
    if (chunk.voxels === chunk.base) chunk.voxels = chunk.base.slice();
    chunk.voxels[i] = id;
    return true;
  }

  prune(cx, cz, radius) {
    for (const [key, chunk] of this.chunks) {
      if (Math.abs(chunk.cx - cx) > radius || Math.abs(chunk.cz - cz) > radius) this.chunks.delete(key);
    }
  }

  exportEdits() {
    return Array.from(this.edits, ([key, edits]) => [...key.split(',').map(Number), Array.from(edits)]);
  }
}

// Grid traversal is independent of the rendered meshes (including during chunk loading).
// direction must be a unit vector so the returned distance is in blocks.
export function castVoxelRay(read, origin, direction, maxDistance, blocksRay = isSolidBlock, picking = false) {
  let x = Math.floor(origin.x), y = Math.floor(origin.y), z = Math.floor(origin.z);
  const { x: dx, y: dy, z: dz } = direction;
  const sx = Math.sign(dx), sy = Math.sign(dy), sz = Math.sign(dz);
  if (!sx && !sy && !sz) return null;
  const tx = sx === 0 ? Infinity : Math.abs(1 / dx);
  const ty = sy === 0 ? Infinity : Math.abs(1 / dy);
  const tz = sz === 0 ? Infinity : Math.abs(1 / dz);
  let nx = sx === 0 ? Infinity : (x + (sx > 0 ? 1 : 0) - origin.x) / dx;
  let ny = sy === 0 ? Infinity : (y + (sy > 0 ? 1 : 0) - origin.y) / dy;
  let nz = sz === 0 ? Infinity : (z + (sz > 0 ? 1 : 0) - origin.z) / dz;
  let distance = 0, normalX = 0, normalY = 0, normalZ = 0;
  while (distance <= maxDistance) {
    const id = read(x, y, z);
    if (blocksRay(id)) {
      const box = picking ? selectionBox(id) : collisionBox(id);
      if (box === FULL_BOX) return { x, y, z, id, distance, normalX, normalY, normalZ };
      if (box) {
        const hit = rayBlockBox(origin, direction, maxDistance, x, y, z, box);
        if (hit && hit.distance >= distance - 1e-8) return { x, y, z, id, ...hit };
      }
    }
    if (nx <= ny && nx <= nz) {
      distance = nx; nx += tx; x += sx;
      normalX = -sx; normalY = 0; normalZ = 0;
    } else if (ny <= nz) {
      distance = ny; ny += ty; y += sy;
      normalX = 0; normalY = -sy; normalZ = 0;
    } else {
      distance = nz; nz += tz; z += sz;
      normalX = 0; normalY = 0; normalZ = -sz;
    }
  }
  return null;
}

export function canMeleeAttack(read, from, to) {
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
  if (Math.abs(dy) > 1.05 || Math.hypot(dx, dz) > 1.35) return false;
  const distance = Math.hypot(dx, dy, dz);
  if (distance < 0.001) return true;
  return !castVoxelRay(read, { x: from.x, y: from.y + 1, z: from.z },
    { x: dx / distance, y: dy / distance, z: dz / distance }, distance);
}

// Only freeze exposed water, so a surface trail doesn't fill or trap swimmers below it.
export function freezeSurface(read, write, x, y, z, canFreeze = () => true) {
  let placed = 0;
  const bx = Math.floor(x), by = Math.floor(y), bz = Math.floor(z);
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    for (let dy = 1; dy >= -4; dy--) {
      const wx = bx + dx, wy = by + dy, wz = bz + dz;
      if (read(wx, wy, wz) === B.WATER && read(wx, wy + 1, wz) === B.AIR && canFreeze(wx, wy, wz)) {
        if (write(wx, wy, wz, B.ICE)) placed++;
        break;
      }
    }
  }
  return placed;
}
