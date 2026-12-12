import * as THREE from 'three';
import { FULL_BOX, isFullCube, selectionBox } from './blocks.js';
import { isBlockId } from './items.js';

function crackTexture(step) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext('2d');
  let seed = 3991;
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const line = (x, y, tx, ty, color) => {
    const n = Math.max(1, Math.ceil(Math.hypot(tx - x, ty - y)));
    ctx.fillStyle = color;
    for (let i = 0; i <= n; i++) ctx.fillRect(Math.round(x + (tx - x) * i / n), Math.round(y + (ty - y) * i / n), 1, 1);
  };
  for (let branch = 0; branch < 8; branch++) {
    let x = 15, y = 15;
    const angle = branch * Math.PI / 4 + rand() * 0.42;
    for (let j = 0; j <= step; j++) {
      const bearing = angle + (rand() - 0.5) * 1.32;
      const tx = x + Math.cos(bearing) * (2 + rand());
      const ty = y + Math.sin(bearing) * (2 + rand());
      line(x, y + 1, tx, ty + 1, 'rgba(240,249,233,.36)');
      line(x, y, tx, ty, 'rgba(12,20,23,.91)');
      if (j > 1 && rand() < 0.45) line(x, y, x + Math.cos(bearing + 1.1) * 3, y + Math.sin(bearing + 1.1) * 4, 'rgba(21,22,23,.7)');
      x = tx; y = ty;
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = texture.magFilter = THREE.NearestFilter;
  return texture;
}

export class WorldEffects {
  constructor(scene, getBlockMaterials, getIconMaterial) {
    this.getBlockMaterials = getBlockMaterials;
    this.getIconMaterial = getIconMaterial;
    this.viewScene = new THREE.Scene();
    this.viewCamera = new THREE.PerspectiveCamera(67, 1, 0.03, 8);
    this.fillLight = new THREE.HemisphereLight(0xfff5df, 0x58737d, 1.95);
    this.viewScene.add(this.fillLight);
    const key = new THREE.DirectionalLight(0xfff6dd, 1.15);
    key.position.set(-2, 3, 4);
    this.viewScene.add(key);
    this.grip = new THREE.Group();
    this.grip.rotation.order = 'YXZ';
    this.viewScene.add(this.grip);
    const skin = new THREE.MeshLambertMaterial({ color: 0xbd835e });
    const sleeve = new THREE.MeshLambertMaterial({ color: 0x397274 });
    const cuff = new THREE.MeshLambertMaterial({ color: 0x79ae9a });
    const arm = new THREE.Group();
    for (const [dim, y, material] of [[[0.19, 0.23, 0.185], 0.02, skin], [[0.2, 0.07, 0.192], -0.106, cuff], [[0.197, 0.32, 0.19], -0.294, sleeve]]) {
      const part = new THREE.Mesh(new THREE.BoxGeometry(...dim), material);
      part.position.y = y;
      arm.add(part);
    }
    arm.position.set(0.05, -0.17, 0.07);
    arm.rotation.set(-0.6, -0.23, 0.21);
    this.grip.add(arm);
    this.held = null;
    this.heldId = null;
    this.offhand = null;
    this.offhandId = null;
    this.swingTime = 1;
    this.equipTime = 0;
    this.stepPhase = 0;
    this.lookSway = [0, 0];
    this.wave = 0;
    this.blockGeometry = new THREE.BoxGeometry(0.33, 0.33, 0.33);
    this.spriteGeometry = new THREE.PlaneGeometry(0.54, 0.54);
    this.dropGeometry = new THREE.BoxGeometry(0.24, 0.24, 0.24);
    this.dropSprite = new THREE.PlaneGeometry(0.34, 0.34);
    this.crackStages = [];
    this.cracks = new THREE.Mesh(new THREE.BoxGeometry(1.005, 1.005, 1.005), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, alphaTest: 0.02, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    this.cracks.visible = false;
    scene.add(this.cracks);
    this.particles = [];
    this.position = new Float32Array(192 * 3);
    this.colors = new Float32Array(192 * 3);
    this.particleMesh = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ size: 0.085, vertexColors: true }));
    this.particleMesh.frustumCulled = false;
    this.particleMesh.geometry.setAttribute('position', new THREE.BufferAttribute(this.position, 3).setUsage(THREE.DynamicDrawUsage));
    this.particleMesh.geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3).setUsage(THREE.DynamicDrawUsage));
    this.particleMesh.geometry.setDrawRange(0, 0);
    scene.add(this.particleMesh);
  }

  setHeld(id) {
    if (id === this.heldId) return;
    this.heldId = id;
    this.equipTime = 0.19;
    if (this.held) this.grip.remove(this.held);
    this.held = null;
    if (!id) return;
    const cube = isBlockId(id) && isFullCube(id);
    this.held = new THREE.Mesh(cube ? this.blockGeometry : this.spriteGeometry, cube ? this.getBlockMaterials(id) : this.getIconMaterial(id));
    this.held.position.set(cube ? -0.015 : -0.04, cube ? 0.035 : 0.065, -0.045);
    this.held.rotation.set(cube ? 0.27 : -0.1, cube ? -0.57 : -0.2, cube ? -0.12 : -0.14);
    this.grip.add(this.held);
  }

  setOffhand(id) {
    if (id === this.offhandId) return;
    this.offhandId = id;
    if (this.offhand) this.viewScene.remove(this.offhand);
    this.offhand = id ? new THREE.Mesh(this.spriteGeometry, this.getIconMaterial(id)) : null;
    if (this.offhand) this.viewScene.add(this.offhand);
  }

  makeDrop(id) {
    return isBlockId(id) && isFullCube(id)
      ? new THREE.Mesh(this.dropGeometry, this.getBlockMaterials(id))
      : new THREE.Mesh(this.dropSprite, this.getIconMaterial(id));
  }

  swing() { this.swingTime = 0; }

  turn(x, y) {
    this.lookSway[0] = THREE.MathUtils.clamp(this.lookSway[0] + x * 0.0012, -0.08, 0.08);
    this.lookSway[1] = THREE.MathUtils.clamp(this.lookSway[1] + y * 0.0012, -0.06, 0.06);
  }

  setCrack(hit, progress) {
    this.cracks.visible = Boolean(hit && progress > 0.015);
    if (!this.cracks.visible) return;
    const stage = Math.min(7, Math.floor(progress * 8));
    if (!this.crackStages[stage]) this.crackStages[stage] = crackTexture(stage);
    if (this.cracks.material.map !== this.crackStages[stage]) {
      this.cracks.material.map = this.crackStages[stage];
      this.cracks.material.needsUpdate = true;
    }
    const box = selectionBox(hit.id) ?? FULL_BOX;
    this.cracks.position.set(hit.x + (box[0] + box[3]) / 2, hit.y + (box[1] + box[4]) / 2, hit.z + (box[2] + box[5]) / 2);
    this.cracks.scale.set(box[3] - box[0], box[4] - box[1], box[5] - box[2]);
  }

  burst(x, y, z, color, amount = 10, speed = 1) {
    const tint = new THREE.Color(color);
    for (let i = 0; i < amount; i++) {
      if (this.particles.length >= 192) this.particles.shift();
      const shade = 0.66 + Math.random() * 0.52;
      this.particles.push({ x: x + (Math.random() - 0.5) * 0.34, y: y + Math.random() * 0.22, z: z + (Math.random() - 0.5) * 0.34,
        dx: (Math.random() - 0.5) * 3 * speed, dy: (Math.random() * 3.2 + 0.6) * speed, dz: (Math.random() - 0.5) * 3 * speed,
        r: tint.r * shade, g: tint.g * shade, b: tint.b * shade, life: 0.18 + Math.random() * 0.34 });
    }
  }

  reset() {
    this.particles.length = 0;
    this.particleMesh.geometry.setDrawRange(0, 0);
    this.setCrack(null, 0);
    this.setHeld(null);
    this.setOffhand(null);
    this.swingTime = 1;
    this.stepPhase = this.wave = 0;
    this.lookSway = [0, 0];
  }

  update(dt, { aspect, distance, grounded, sprint, eat, touch, attack, bow = 0, blocking = 0, blockMain = false, brightness = 1 }) {
    if (this.viewCamera.aspect !== aspect) {
      this.viewCamera.aspect = aspect;
      this.viewCamera.updateProjectionMatrix();
    }
    this.stepPhase += distance * (sprint ? 4.9 : 5.3);
    this.swingTime = Math.min(1, this.swingTime + dt * (attack ? 3.4 : 4.7));
    const stroke = Math.sin(Math.PI * this.swingTime);
    this.equipTime = Math.max(0, this.equipTime - dt);
    this.wave += ((grounded ? Math.min(1, distance / Math.max(0.0001, dt * 4)) : 0) - this.wave) * Math.min(1, dt * 14);
    this.lookSway[0] *= Math.exp(-dt * 14);
    this.lookSway[1] *= Math.exp(-dt * 14);
    const bobX = Math.sin(this.stepPhase) * this.wave * 0.024;
    const bobY = Math.abs(Math.cos(this.stepPhase)) * this.wave * 0.018;
    const eatMotion = eat ? 0.14 + Math.sin(eat * 25) * 0.07 : 0;
    this.grip.position.set(aspect * (touch ? 0.385 : 0.39) + bobX - stroke * 0.27 - eatMotion * 0.8 - this.lookSway[0],
      -0.39 + bobY - this.equipTime * 1.2 + stroke * 0.055 + eatMotion + this.lookSway[1], -0.86 - 0.21 * stroke);
    this.grip.rotation.set(-stroke * 0.4 + eatMotion, stroke * 0.65 - this.lookSway[0] * 2, stroke * 0.34 - bobX * 1.4);
    if (bow) {
      this.grip.position.x -= bow * 0.23;
      this.grip.position.y += bow * 0.12;
      this.grip.rotation.y += bow * 0.34;
    }
    if (blockMain) {
      this.grip.position.x -= blocking * aspect * 0.19;
      this.grip.position.y += blocking * 0.26;
      this.grip.rotation.z -= blocking * 0.23;
    }
    if (this.offhand) {
      this.offhand.visible = !blockMain;
      const guard = blockMain ? 0 : blocking;
      this.offhand.position.set(aspect * (-0.42 + guard * 0.19) + bobX, -0.42 + guard * 0.26 + bobY, -0.83);
      this.offhand.rotation.set(guard * -0.2, 0.28 * (1 - guard), -0.17 + guard * 0.1);
      this.offhand.scale.setScalar(1 + guard * 0.4);
    }
    this.fillLight.intensity = 0.78 + brightness * 1.12;
    let count = 0;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) { this.particles.splice(i, 1); continue; }
      p.dy -= dt * 12;
      p.x += p.dx * dt; p.y += p.dy * dt; p.z += p.dz * dt;
      const j = count * 3;
      this.position[j] = p.x; this.position[j + 1] = p.y; this.position[j + 2] = p.z;
      this.colors[j] = p.r; this.colors[j + 1] = p.g; this.colors[j + 2] = p.b;
      count++;
    }
    this.particleMesh.geometry.setDrawRange(0, count);
    if (count) {
      this.particleMesh.geometry.attributes.position.needsUpdate = true;
      this.particleMesh.geometry.attributes.color.needsUpdate = true;
    }
  }

  render(renderer) {
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(this.viewScene, this.viewCamera);
    renderer.autoClear = true;
  }
}
