import { BLOCK_ID, isSolidBlock } from './world.js';

const ACTIVE_RANGE = 42;
const DESPAWN_SECONDS = 300;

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
      const bx = Math.floor(d.x), by = Math.floor(d.y), bz = Math.floor(d.z);
      if (!isSolidBlock(read(Math.floor(nextX), by, bz))) d.x = nextX;
      else d.dx *= -0.25;
      if (!isSolidBlock(read(bx, by, Math.floor(nextZ)))) d.z = nextZ;
      else d.dz *= -0.25;
      const submerged = read(bx, by, bz) === BLOCK_ID.WATER;
      d.dy = submerged ? Math.min(1.2, d.dy + dt * 5) : Math.max(-11, d.dy - dt * 19);
      if (submerged && read(bx, by + 1, bz) === BLOCK_ID.AIR && d.y + d.dy * dt > by + 0.89) {
        d.y = by + 0.89;
        d.dy = 0;
      } else {
        const nextY = d.y + d.dy * dt;
        const atY = Math.floor(nextY - (d.dy < 0 ? 0.12 : -0.12));
        if (!isSolidBlock(read(Math.floor(d.x), atY, Math.floor(d.z)))) d.y = nextY;
        else if (d.dy < 0) { d.y = atY + 1.12; d.dy = 0; }
        else d.dy = 0;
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
