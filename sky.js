import * as THREE from 'three';

// Pixel-edged celestial shapes and cloud clusters, all drawn from code.
function diskTexture(moon) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext('2d');
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const distance = Math.hypot(x - 15.5, y - 15.5);
    if (distance > 15.5) continue;
    if (distance > 10.5) {
      ctx.fillStyle = moon ? `rgba(151,198,245,${(15.5 - distance) * 0.038})` : `rgba(255,219,139,${(15.5 - distance) * 0.083})`;
    } else if (moon) {
      if (Math.hypot(x - 11, y - 11.3) < 9.5) ctx.fillStyle = '#a5c9e6';
      else if ((x + 2 * y) % 11 < 3) ctx.fillStyle = '#bdccdd';
      else ctx.fillStyle = '#e9f4fd';
    } else ctx.fillStyle = distance > 8 ? '#ffdd91' : '#ffefb7';
    ctx.fillRect(x, y, 1, 1);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.minFilter = map.magFilter = THREE.NearestFilter;
  return map;
}

function hash(x, y, seed) {
  let n = Math.imul(x, 27_644_437) ^ Math.imul(y, 695_973) ^ seed;
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export class VoxelSky {
  constructor(scene, distance) {
    this.radius = distance + 3;
    this.sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: diskTexture(false), fog: false, depthWrite: false }));
    this.sun.scale.set(13, 13, 1);
    this.moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: diskTexture(true), fog: false, depthWrite: false }));
    this.moon.scale.set(8, 8, 1);
    const positions = [];
    for (let i = 0; i < 160; i++) {
      const angle = hash(i, 1, 99) * Math.PI * 2, y = hash(i, 2, 99) * 0.94 + 0.05;
      const r = Math.sqrt(1 - y * y);
      positions.push(this.radius * r * Math.cos(angle), this.radius * y, this.radius * r * Math.sin(angle));
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    this.stars = new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0xcddaf8, size: 1.8, sizeAttenuation: false, fog: false, transparent: true, depthWrite: false }));
    this.clouds = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial({ color: 0xc9e1dc }), 75);
    this.clouds.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.clouds.frustumCulled = false;
    this.temp = new THREE.Object3D();
    this.cellX = this.cellZ = this.hash = null;
    this.cloudDrift = 0;
    scene.add(this.sun, this.moon, this.stars, this.clouds);
  }

  update(pos, sunAngle, daylight, dt, seed, submerged) {
    const phase = sunAngle * 0.68 + 0.5;
    const altitude = Math.sin(sunAngle);
    const flat = Math.sqrt(Math.max(0, 1 - altitude * altitude));
    const x = Math.cos(phase) * flat * this.radius, y = altitude * this.radius, z = Math.sin(phase) * flat * this.radius;
    this.sun.position.set(pos.x + x, pos.y + y, pos.z + z);
    this.moon.position.set(pos.x - x, pos.y - y, pos.z - z);
    this.sun.visible = !submerged && altitude > -0.11;
    this.moon.visible = !submerged && altitude < 0.05;
    this.stars.position.copy(pos);
    this.stars.visible = !submerged && altitude < -0.15;
    this.stars.material.opacity = THREE.MathUtils.clamp(-altitude * 1.55 - 0.16, 0, 0.84);
    this.clouds.visible = !submerged;
    if (this.hash !== seed) this.cloudDrift = 0;
    this.cloudDrift += dt * 0.32;
    const cx = Math.floor((pos.x - this.cloudDrift) / 24), cz = Math.floor(pos.z / 24);
    this.clouds.position.x = this.cloudDrift;
    this.clouds.material.color.setRGB(0.20 + daylight * 0.79, 0.26 + daylight * 0.72, 0.34 + daylight * 0.66);
    if (cx === this.cellX && cz === this.cellZ && this.hash === seed) return;
    this.cellX = cx; this.cellZ = cz; this.hash = seed;
    let count = 0;
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
      const gx = cx + dx, gz = cz + dz, n = hash(gx, gz, seed);
      if (n < 0.39) continue;
      const px = gx * 24 + 4 + hash(gx + 3, gz, seed) * 9;
      const pz = gz * 24 + 5 + hash(gx, gz - 7, seed) * 9;
      const py = 46 + (n > 0.72 ? 4 : 0);
      for (const [ox, oz, sx, sz] of [[0, 0, 12, 4], [3, 3, 10, 4], [-3, -2, 9, 3]]) {
        this.temp.position.set(px + ox, py, pz + oz);
        this.temp.scale.set(sx + n * 3, 0.82, sz + n);
        this.temp.updateMatrix();
        this.clouds.setMatrixAt(count++, this.temp.matrix);
      }
    }
    this.clouds.count = count;
    this.clouds.instanceMatrix.needsUpdate = true;
  }
}
