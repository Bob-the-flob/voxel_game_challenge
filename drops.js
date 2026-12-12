import { BLOCK_ID } from './blocks.js';
import { coveredByWater, overlapsVoxel, sweepVertical } from './survival.js';

const ACTIVE_RANGE = 42;
const DESPAWN_SECONDS = 300;
const DROP_HALF_HEIGHT = 0.12;
const DROP_RADIUS = 0.09;

export class ItemDrops {
  constructor(scene, makeMesh) {
    this.scene = scene;
    this.makeMesh = makeMesh;
    this.entries = [];
  }

  spawn(stack, x, y, z, { dx = 0, dy = 2.2, dz = 0, age = 0, delay = 0.32, mined = false } = {}) {
    if (!stack?.count) return;
    this.entries.push({ stack: { ...stack }, x, y, z, dx, dy, dz, age, delay, mined, mesh: null });
  }

  clear() {
    for (const entry of this.entries) if (entry.mesh) this.scene.remove(entry.mesh);
    this.entries.length = 0;
  }

  snapshot() {
    return this.entries.map(({ stack, x, y, z, age, mined }) => ({ stack: { ...stack }, x, y, z, age, mined }));
  }

  update(dt, player, read, pickup) {
    let visible = 0;
    for (let i = this.entries.length - 1; i >= 0; i--) {
      const d = this.entries[i];
      const distanceSq = (d.x - player.x) ** 2 + (d.y - player.y) ** 2 + (d.z - player.z) ** 2;
      if (distanceSq > ACTIVE_RANGE ** 2) {
        if (d.mesh) { this.scene.remove(d.mesh); d.mesh = null; }
        continue;
      }
      d.age += dt;
      d.delay = Math.max(0, d.delay - dt);
      if (d.age >= DESPAWN_SECONDS || d.y < 0) {
        if (d.mesh) this.scene.remove(d.mesh);
        this.entries.splice(i, 1);
        continue;
      }
      const nextX = d.x + d.dx * dt, nextZ = d.z + d.dz * dt;
      const feet = d.y - DROP_HALF_HEIGHT;
      if (!overlapsVoxel(read, nextX, feet, d.z, DROP_RADIUS, DROP_HALF_HEIGHT * 2)) d.x = nextX;
      else d.dx *= -0.25;
      if (!overlapsVoxel(read, d.x, feet, nextZ, DROP_RADIUS, DROP_HALF_HEIGHT * 2)) d.z = nextZ;
      else d.dz *= -0.25;
      const bx = Math.floor(d.x), by = Math.floor(d.y), bz = Math.floor(d.z);
      const submerged = coveredByWater(read, d.x, d.y - 0.04, d.z);
      d.dy = submerged ? Math.min(1.2, d.dy + dt * 5) : Math.max(-11, d.dy - dt * 19);
      if (submerged && read(bx, by + 1, bz) === BLOCK_ID.AIR && d.y + d.dy * dt > by + 0.89) {
        d.y = by + 0.89;
        d.dy = 0;
      } else {
        const stop = sweepVertical(read, d.x, feet, d.z, feet + d.dy * dt, DROP_RADIUS, DROP_HALF_HEIGHT * 2);
        d.y = stop === null ? d.y + d.dy * dt : stop + DROP_HALF_HEIGHT;
        if (stop !== null) d.dy = 0;
      }
      const settle = Math.exp(-dt * (d.dy === 0 ? 7 : 1.8));
      d.dx *= settle; d.dz *= settle;
      const pickupY = player.y + 0.5;
      if (d.delay === 0 && Math.abs(d.y - pickupY) < 1.0 && (player.x - d.x) ** 2 + (player.z - d.z) ** 2 < 1.05 ** 2) {
        const left = pickup(d.stack, d.mined);
        if (!left) {
          if (d.mesh) this.scene.remove(d.mesh);
          this.entries.splice(i, 1);
          continue;
        }
        d.stack.count = left;
        d.delay = 0.3;
      }
      if (distanceSq < 25 ** 2 && visible++ < 52) {
        if (!d.mesh) { d.mesh = this.makeMesh(d.stack.id); this.scene.add(d.mesh); }
        d.mesh.position.set(d.x, d.y + 0.026 + Math.sin(d.age * 4) * 0.042, d.z);
        d.mesh.rotation.y = (d.age * 1.55) % (Math.PI * 2);
      } else if (d.mesh) { this.scene.remove(d.mesh); d.mesh = null; }
    }
  }
}
