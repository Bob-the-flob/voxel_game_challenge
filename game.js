import * as THREE from 'three';

// --- World & Player Constants ---
const WORLD_X = 32;
const WORLD_Y = 24;
const WORLD_Z = 32;
const TILE_SIZE = 16;

const PLAYER_RADIUS = 0.3;
const PLAYER_HEIGHT = 1.75;
const EYE_HEIGHT = 1.58;
const MOVE_SPEED = 5.4;
const GRAVITY = 24.0;
const JUMP_SPEED = 8.4;
const REACH_DIST = 6.0;

// --- Block Definitions (1..9) ---
const BLOCKS = [
  { id: 1, name: 'Grass',       top: '#5ca93b', side: '#6b8e3a', bottom: '#7b5537', accent: '#488c2c' },
  { id: 2, name: 'Dirt',        top: '#7b5537', side: '#7b5537', bottom: '#7b5537', accent: '#624229' },
  { id: 3, name: 'Stone',       top: '#868b90', side: '#868b90', bottom: '#868b90', accent: '#6d7277' },
  { id: 4, name: 'Cobblestone', top: '#73777c', side: '#73777c', bottom: '#73777c', accent: '#525559' },
  { id: 5, name: 'Wood',        top: '#9c7c54', side: '#6b4c2e', bottom: '#9c7c54', accent: '#4e351e' },
  { id: 6, name: 'Planks',      top: '#b98d56', side: '#b98d56', bottom: '#b98d56', accent: '#966e3d' },
  { id: 7, name: 'Leaves',      top: '#3b7d2c', side: '#3b7d2c', bottom: '#3b7d2c', accent: '#285c1d' },
  { id: 8, name: 'Sand',        top: '#dfd099', side: '#dfd099', bottom: '#dfd099', accent: '#cbb87b' },
  { id: 9, name: 'Brick',       top: '#a54a3f', side: '#a54a3f', bottom: '#a54a3f', accent: '#c9bfb5' }
];

// --- DOM Elements ---
const canvas = document.getElementById('game-canvas');
const toggleTouchBtn = document.getElementById('toggle-touch-btn');
const touchControlsEl = document.getElementById('touch-controls');
const joystickZone = document.getElementById('joystick-zone');
const joystickKnob = document.getElementById('joystick-knob');
const btnJump = document.getElementById('btn-jump');
const btnBreak = document.getElementById('btn-break');
const btnPlace = document.getElementById('btn-place');
const hotbarEl = document.getElementById('hotbar');

// --- Renderer, Scene, Camera ---
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0x87ceeb, 28, 64);

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 100);
camera.rotation.order = 'YXZ';

// Basic Lighting
const hemiLight = new THREE.HemisphereLight(0xffffff, 0x6b705c, 0.85);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xfff6e5, 0.75);
dirLight.position.set(24, 42, 18);
scene.add(dirLight);

// --- Procedural Texture Atlas ---
// 3 columns (top, side, bottom) x 9 rows (block types)
const ATLAS_COLS = 3;
const ATLAS_ROWS = BLOCKS.length;

function drawTile(ctx, ox, oy, baseColor, accentColor, style) {
  ctx.fillStyle = baseColor;
  ctx.fillRect(ox, oy, TILE_SIZE, TILE_SIZE);

  // Subtle deterministic pixel noise
  let seed = (ox * 31 + oy * 17) | 1;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let y = 0; y < TILE_SIZE; y++) {
    for (let x = 0; x < TILE_SIZE; x++) {
      if (style === 'brick') {
        const mortar = y % 4 === 0 || (x + (Math.floor(y / 4) % 2) * 4) % 8 === 0;
        if (mortar) {
          ctx.fillStyle = accentColor;
          ctx.fillRect(ox + x, oy + y, 1, 1);
          continue;
        }
      } else if (style === 'planks') {
        if (y % 4 === 0) {
          ctx.fillStyle = accentColor;
          ctx.fillRect(ox + x, oy + y, 1, 1);
          continue;
        }
      } else if (style === 'grass-side') {
        if (y < 4 || (y === 4 && rand() > 0.4)) {
          ctx.fillStyle = '#5ca93b';
          ctx.fillRect(ox + x, oy + y, 1, 1);
          continue;
        } else {
          ctx.fillStyle = '#7b5537';
          ctx.fillRect(ox + x, oy + y, 1, 1);
        }
      }

      const r = rand();
      if (r < 0.16) {
        ctx.fillStyle = accentColor;
        ctx.fillRect(ox + x, oy + y, 1, 1);
      } else if (r > 0.88) {
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(ox + x, oy + y, 1, 1);
      }
    }
  }
}

function createTextureAtlas() {
  const atlasCanvas = document.createElement('canvas');
  atlasCanvas.width = ATLAS_COLS * TILE_SIZE;
  atlasCanvas.height = ATLAS_ROWS * TILE_SIZE;
  const ctx = atlasCanvas.getContext('2d');

  BLOCKS.forEach((b, row) => {
    const oy = row * TILE_SIZE;
    const baseStyle = b.name === 'Brick' ? 'brick' : b.name === 'Planks' ? 'planks' : 'noise';
    drawTile(ctx, 0 * TILE_SIZE, oy, b.top, b.accent, baseStyle);
    drawTile(ctx, 1 * TILE_SIZE, oy, b.side, b.accent, b.name === 'Grass' ? 'grass-side' : baseStyle);
    drawTile(ctx, 2 * TILE_SIZE, oy, b.bottom, b.accent, baseStyle);
  });

  const texture = new THREE.CanvasTexture(atlasCanvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  return { texture, atlasCanvas };
}

const { texture: atlasTexture, atlasCanvas } = createTextureAtlas();
const worldMaterial = new THREE.MeshLambertMaterial({ map: atlasTexture });

// --- Voxel World Data ---
const worldData = new Uint8Array(WORLD_X * WORLD_Y * WORLD_Z);

function inBounds(x, y, z) {
  return x >= 0 && x < WORLD_X && y >= 0 && y < WORLD_Y && z >= 0 && z < WORLD_Z;
}

function getBlock(x, y, z) {
  if (!inBounds(x, y, z)) return 0;
  return worldData[x + WORLD_X * (z + WORLD_Z * y)];
}

function setBlock(x, y, z, id) {
  if (!inBounds(x, y, z)) return;
  worldData[x + WORLD_X * (z + WORLD_Z * y)] = id;
}

function generateWorld() {
  for (let x = 0; x < WORLD_X; x++) {
    for (let z = 0; z < WORLD_Z; z++) {
      // Gentle rolling hills
      const h = Math.floor(
        5 +
        Math.sin(x * 0.22) * 1.6 +
        Math.cos(z * 0.22) * 1.6 +
        Math.sin((x + z) * 0.14) * 1.2
      );
      const surfaceY = Math.max(2, Math.min(WORLD_Y - 6, h));

      for (let y = 0; y <= surfaceY; y++) {
        if (y === surfaceY) {
          setBlock(x, y, z, surfaceY <= 3 ? 8 : 1); // Sand in low spots, Grass elsewhere
        } else if (y >= surfaceY - 2) {
          setBlock(x, y, z, 2); // Dirt
        } else {
          setBlock(x, y, z, 3); // Stone
        }
      }
    }
  }

  // Add a couple of simple trees
  const treeCoords = [[8, 9], [22, 10], [15, 24], [25, 23]];
  for (const [tx, tz] of treeCoords) {
    let groundY = WORLD_Y - 1;
    while (groundY > 0 && getBlock(tx, groundY, tz) === 0) groundY--;
    if (getBlock(tx, groundY, tz) !== 1) continue;

    for (let i = 1; i <= 4; i++) setBlock(tx, groundY + i, tz, 5);
    for (let lx = -2; lx <= 2; lx++) {
      for (let lz = -2; lz <= 2; lz++) {
        for (let ly = 3; ly <= 5; ly++) {
          if (Math.abs(lx) + Math.abs(lz) + (ly === 5 ? 1 : 0) <= 3) {
            if (getBlock(tx + lx, groundY + ly, tz + lz) === 0) {
              setBlock(tx + lx, groundY + ly, tz + lz, 7);
            }
          }
        }
      }
    }
  }
}

// --- Face-Culled Chunk Mesh Builder ---
const FACES = [
  { dir: [ 0,  1,  0], tileCol: 0, corners: [[0,1,1], [1,1,1], [1,1,0], [0,1,0]] }, // Top (+Y)
  { dir: [ 0, -1,  0], tileCol: 2, corners: [[0,0,0], [1,0,0], [1,0,1], [0,0,1]] }, // Bottom (-Y)
  { dir: [ 1,  0,  0], tileCol: 1, corners: [[1,0,1], [1,0,0], [1,1,0], [1,1,1]] }, // Right (+X)
  { dir: [-1,  0,  0], tileCol: 1, corners: [[0,0,0], [0,0,1], [0,1,1], [0,1,0]] }, // Left (-X)
  { dir: [ 0,  0,  1], tileCol: 1, corners: [[0,0,1], [1,0,1], [1,1,1], [0,1,1]] }, // Front (+Z)
  { dir: [ 0,  0, -1], tileCol: 1, corners: [[1,0,0], [0,0,0], [0,1,0], [1,1,0]] }  // Back (-Z)
];

let worldMesh = null;

function rebuildWorldMesh() {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  let vertexCount = 0;

  const uStep = 1 / ATLAS_COLS;
  const vStep = 1 / ATLAS_ROWS;
  const pad = 0.001; // Prevents texture bleeding

  for (let y = 0; y < WORLD_Y; y++) {
    for (let z = 0; z < WORLD_Z; z++) {
      for (let x = 0; x < WORLD_X; x++) {
        const blockId = getBlock(x, y, z);
        if (blockId === 0) continue;

        const row = blockId - 1;
        // Canvas Y is top-down, WebGL UV Y is bottom-up
        const vMax = 1 - row * vStep - pad;
        const vMin = 1 - (row + 1) * vStep + pad;

        for (let f = 0; f < 6; f++) {
          const face = FACES[f];
          const nx = x + face.dir[0];
          const ny = y + face.dir[1];
          const nz = z + face.dir[2];

          // Face culling: skip faces hidden by an adjacent solid block
          if (getBlock(nx, ny, nz) !== 0) continue;

          const uMin = face.tileCol * uStep + pad;
          const uMax = (face.tileCol + 1) * uStep - pad;

          for (let c = 0; c < 4; c++) {
            const corner = face.corners[c];
            positions.push(x + corner[0], y + corner[1], z + corner[2]);
            normals.push(face.dir[0], face.dir[1], face.dir[2]);
          }

          uvs.push(
            uMin, vMin,
            uMax, vMin,
            uMax, vMax,
            uMin, vMax
          );

          indices.push(
            vertexCount, vertexCount + 1, vertexCount + 2,
            vertexCount, vertexCount + 2, vertexCount + 3
          );
          vertexCount += 4;
        }
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);

  if (worldMesh) {
    worldMesh.geometry.dispose();
    worldMesh.geometry = geometry;
  } else {
    worldMesh = new THREE.Mesh(geometry, worldMaterial);
    scene.add(worldMesh);
  }
}

// Target Block Wireframe Highlight
const highlightGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.005, 1.005, 1.005));
const highlightMat = new THREE.LineBasicMaterial({ color: 0x000000 });
const highlightBox = new THREE.LineSegments(highlightGeo, highlightMat);
highlightBox.visible = false;
scene.add(highlightBox);

// --- Player State & Physics ---
const player = {
  pos: new THREE.Vector3(16.5, 12, 16.5),
  vel: new THREE.Vector3(0, 0, 0),
  yaw: 0,
  pitch: -0.2,
  onGround: false
};

function collidesAt(px, py, pz) {
  const minX = Math.floor(px - PLAYER_RADIUS);
  const maxX = Math.floor(px + PLAYER_RADIUS);
  const minY = Math.floor(py);
  const maxY = Math.floor(py + PLAYER_HEIGHT - 0.01);
  const minZ = Math.floor(pz - PLAYER_RADIUS);
  const maxZ = Math.floor(pz + PLAYER_RADIUS);

  for (let y = minY; y <= maxY; y++) {
    for (let z = minZ; z <= maxZ; z++) {
      for (let x = minX; x <= maxX; x++) {
        if (getBlock(x, y, z) !== 0) return true;
      }
    }
  }
  return false;
}

function blockOverlapsPlayer(bx, by, bz) {
  const pMinX = player.pos.x - PLAYER_RADIUS;
  const pMaxX = player.pos.x + PLAYER_RADIUS;
  const pMinY = player.pos.y;
  const pMaxY = player.pos.y + PLAYER_HEIGHT;
  const pMinZ = player.pos.z - PLAYER_RADIUS;
  const pMaxZ = player.pos.z + PLAYER_RADIUS;

  return (
    bx + 1 > pMinX && bx < pMaxX &&
    by + 1 > pMinY && by < pMaxY &&
    bz + 1 > pMinZ && bz < pMaxZ
  );
}

// --- Raycasting & Block Interaction ---
const raycaster = new THREE.Raycaster();
const centerNDC = new THREE.Vector2(0, 0);
let selectedBlockId = 1;

function getTargetHit() {
  if (!worldMesh) return null;
  raycaster.setFromCamera(centerNDC, camera);
  raycaster.far = REACH_DIST;
  const hits = raycaster.intersectObject(worldMesh, false);
  if (hits.length === 0) return null;

  const hit = hits[0];
  const n = hit.face.normal;
  const breakPos = {
    x: Math.floor(hit.point.x - n.x * 0.01),
    y: Math.floor(hit.point.y - n.y * 0.01),
    z: Math.floor(hit.point.z - n.z * 0.01)
  };
  const placePos = {
    x: Math.floor(hit.point.x + n.x * 0.01),
    y: Math.floor(hit.point.y + n.y * 0.01),
    z: Math.floor(hit.point.z + n.z * 0.01)
  };
  return { breakPos, placePos };
}

function breakBlock() {
  const target = getTargetHit();
  if (!target) return;
  const { x, y, z } = target.breakPos;
  if (getBlock(x, y, z) !== 0) {
    setBlock(x, y, z, 0);
    rebuildWorldMesh();
  }
}

function placeBlock() {
  const target = getTargetHit();
  if (!target) return;
  const { x, y, z } = target.placePos;
  if (!inBounds(x, y, z) || getBlock(x, y, z) !== 0) return;
  if (blockOverlapsPlayer(x, y, z)) return;

  setBlock(x, y, z, selectedBlockId);
  rebuildWorldMesh();
}

// --- Hotbar UI ---
function buildHotbar() {
  hotbarEl.innerHTML = '';
  BLOCKS.forEach((b, index) => {
    const slot = document.createElement('button');
    slot.type = 'button';
    slot.className = 'hotbar-slot' + (b.id === selectedBlockId ? ' active' : '');
    slot.title = b.name;
    slot.dataset.blockId = String(b.id);

    const icon = document.createElement('canvas');
    icon.width = TILE_SIZE;
    icon.height = TILE_SIZE;
    const ictx = icon.getContext('2d');
    ictx.drawImage(
      atlasCanvas,
      1 * TILE_SIZE, index * TILE_SIZE, TILE_SIZE, TILE_SIZE,
      0, 0, TILE_SIZE, TILE_SIZE
    );

    const keyLabel = document.createElement('span');
    keyLabel.className = 'hotbar-key';
    keyLabel.textContent = String(index + 1);

    slot.appendChild(icon);
    slot.appendChild(keyLabel);

    const selectHandler = (e) => {
      e.stopPropagation();
      selectHotbarSlot(b.id);
    };
    slot.addEventListener('click', selectHandler);
    slot.addEventListener('touchstart', (e) => {
      e.preventDefault();
      e.stopPropagation();
      showTouchControls();
      selectHotbarSlot(b.id);
    }, { passive: false });

    hotbarEl.appendChild(slot);
  });
}

function selectHotbarSlot(blockId) {
  selectedBlockId = blockId;
  for (const child of hotbarEl.children) {
    child.classList.toggle('active', Number(child.dataset.blockId) === blockId);
  }
}

// --- Input State ---
const keys = Object.create(null);
const joyInput = { x: 0, y: 0 };
let touchJumpHeld = false;
let touchUIVisible = false;
let userManuallyToggledTouch = false;

function setTouchUIVisible(visible) {
  touchUIVisible = visible;
  touchControlsEl.classList.toggle('hidden', !visible);
  toggleTouchBtn.textContent = visible ? 'Touch UI: On' : 'Touch UI: Off';
}

function showTouchControls() {
  if (!touchUIVisible && !userManuallyToggledTouch) {
    setTouchUIVisible(true);
  }
}

toggleTouchBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  userManuallyToggledTouch = true;
  setTouchUIVisible(!touchUIVisible);
});

// Keyboard Controls
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;

  if (e.code === 'KeyE') {
    placeBlock();
  }

  if (e.code.startsWith('Digit')) {
    const num = Number(e.code.slice(5));
    if (num >= 1 && num <= 9) {
      selectHotbarSlot(num);
    }
  }
});

window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

// Mouse & Pointer Lock Controls
canvas.addEventListener('click', () => {
  if (document.pointerLockElement !== canvas && canvas.requestPointerLock) {
    canvas.requestPointerLock();
  }
});

window.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== canvas) return;
  const sensitivity = 0.0022;
  player.yaw -= e.movementX * sensitivity;
  player.pitch = Math.max(-Math.PI / 2 + 0.01, Math.min(Math.PI / 2 - 0.01, player.pitch - e.movementY * sensitivity));
});

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
});

canvas.addEventListener('mousedown', (e) => {
  if (document.pointerLockElement !== canvas) return;
  if (e.button === 0) {
    breakBlock();
  } else if (e.button === 2) {
    e.preventDefault();
    placeBlock();
  }
});

// --- Touch Controls (Auto-Show, Virtual Thumbstick, Drag-to-Look, Action Buttons) ---
window.addEventListener('touchstart', () => {
  showTouchControls();
}, { passive: true });

// Virtual Thumbstick
let joyTouchId = null;
const JOY_MAX_RADIUS = 38;

function updateJoystick(clientX, clientY) {
  const rect = joystickZone.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  let dx = clientX - cx;
  let dy = clientY - cy;
  const dist = Math.hypot(dx, dy);

  if (dist > JOY_MAX_RADIUS) {
    dx = (dx / dist) * JOY_MAX_RADIUS;
    dy = (dy / dist) * JOY_MAX_RADIUS;
  }

  joystickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  joyInput.x = dx / JOY_MAX_RADIUS;
  joyInput.y = dy / JOY_MAX_RADIUS;
}

joystickZone.addEventListener('touchstart', (e) => {
  e.preventDefault();
  e.stopPropagation();
  showTouchControls();
  if (joyTouchId === null && e.changedTouches.length > 0) {
    const t = e.changedTouches[0];
    joyTouchId = t.identifier;
    updateJoystick(t.clientX, t.clientY);
  }
}, { passive: false });

joystickZone.addEventListener('touchmove', (e) => {
  e.preventDefault();
  e.stopPropagation();
  for (const t of e.changedTouches) {
    if (t.identifier === joyTouchId) {
      updateJoystick(t.clientX, t.clientY);
      break;
    }
  }
}, { passive: false });

function endJoystick(e) {
  for (const t of e.changedTouches) {
    if (t.identifier === joyTouchId) {
      joyTouchId = null;
      joyInput.x = 0;
      joyInput.y = 0;
      joystickKnob.style.transform = 'translate(0px, 0px)';
      break;
    }
  }
}

joystickZone.addEventListener('touchend', endJoystick);
joystickZone.addEventListener('touchcancel', endJoystick);

// Touch Drag-to-Look on Canvas
let lookTouchId = null;
let lastLookX = 0;
let lastLookY = 0;

canvas.addEventListener('touchstart', (e) => {
  e.preventDefault();
  showTouchControls();
  if (lookTouchId === null && e.changedTouches.length > 0) {
    const t = e.changedTouches[0];
    lookTouchId = t.identifier;
    lastLookX = t.clientX;
    lastLookY = t.clientY;
  }
}, { passive: false });

canvas.addEventListener('touchmove', (e) => {
  e.preventDefault();
  for (const t of e.changedTouches) {
    if (t.identifier === lookTouchId) {
      const dx = t.clientX - lastLookX;
      const dy = t.clientY - lastLookY;
      lastLookX = t.clientX;
      lastLookY = t.clientY;

      const touchSens = 0.0055;
      player.yaw -= dx * touchSens;
      player.pitch = Math.max(-Math.PI / 2 + 0.01, Math.min(Math.PI / 2 - 0.01, player.pitch - dy * touchSens));
      break;
    }
  }
}, { passive: false });

function endLook(e) {
  for (const t of e.changedTouches) {
    if (t.identifier === lookTouchId) {
      lookTouchId = null;
      break;
    }
  }
}

canvas.addEventListener('touchend', endLook);
canvas.addEventListener('touchcancel', endLook);

// Touch Action Buttons
btnJump.addEventListener('touchstart', (e) => {
  e.preventDefault();
  e.stopPropagation();
  touchJumpHeld = true;
  btnJump.classList.add('pressed');
}, { passive: false });

const releaseJump = () => {
  touchJumpHeld = false;
  btnJump.classList.remove('pressed');
};
btnJump.addEventListener('touchend', releaseJump);
btnJump.addEventListener('touchcancel', releaseJump);

btnBreak.addEventListener('touchstart', (e) => {
  e.preventDefault();
  e.stopPropagation();
  btnBreak.classList.add('pressed');
  breakBlock();
}, { passive: false });
btnBreak.addEventListener('touchend', () => btnBreak.classList.remove('pressed'));
btnBreak.addEventListener('touchcancel', () => btnBreak.classList.remove('pressed'));

btnPlace.addEventListener('touchstart', (e) => {
  e.preventDefault();
  e.stopPropagation();
  btnPlace.classList.add('pressed');
  placeBlock();
}, { passive: false });
btnPlace.addEventListener('touchend', () => btnPlace.classList.remove('pressed'));
btnPlace.addEventListener('touchcancel', () => btnPlace.classList.remove('pressed'));

// --- Resize Handling ---
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// --- Main Loop ---
let lastTime = performance.now();

function updatePlayer(dt) {
  let forwardInput = 0;
  let rightInput = 0;

  if (keys['KeyW'] || keys['ArrowUp']) forwardInput += 1;
  if (keys['KeyS'] || keys['ArrowDown']) forwardInput -= 1;
  if (keys['KeyD'] || keys['ArrowRight']) rightInput += 1;
  if (keys['KeyA'] || keys['ArrowLeft']) rightInput -= 1;

  // Merge virtual thumbstick input
  forwardInput -= joyInput.y;
  rightInput += joyInput.x;

  const inputLen = Math.hypot(forwardInput, rightInput);
  if (inputLen > 1) {
    forwardInput /= inputLen;
    rightInput /= inputLen;
  }

  const sinYaw = Math.sin(player.yaw);
  const cosYaw = Math.cos(player.yaw);

  // Forward vector in Three.js camera space is (-sin(yaw), 0, -cos(yaw))
  const moveX = (-sinYaw * forwardInput + cosYaw * rightInput) * MOVE_SPEED;
  const moveZ = (-cosYaw * forwardInput - sinYaw * rightInput) * MOVE_SPEED;

  // Horizontal X collision
  const nextX = player.pos.x + moveX * dt;
  if (nextX >= PLAYER_RADIUS && nextX <= WORLD_X - PLAYER_RADIUS && !collidesAt(nextX, player.pos.y, player.pos.z)) {
    player.pos.x = nextX;
  }

  // Horizontal Z collision
  const nextZ = player.pos.z + moveZ * dt;
  if (nextZ >= PLAYER_RADIUS && nextZ <= WORLD_Z - PLAYER_RADIUS && !collidesAt(player.pos.x, player.pos.y, nextZ)) {
    player.pos.z = nextZ;
  }

  // Jump & Gravity
  if ((keys['Space'] || touchJumpHeld) && player.onGround) {
    player.vel.y = JUMP_SPEED;
    player.onGround = false;
  }

  player.vel.y -= GRAVITY * dt;
  const nextY = player.pos.y + player.vel.y * dt;

  if (collidesAt(player.pos.x, nextY, player.pos.z)) {
    if (player.vel.y < 0) {
      player.pos.y = Math.floor(player.pos.y);
      player.onGround = true;
    }
    player.vel.y = 0;
  } else {
    player.pos.y = nextY;
    player.onGround = false;
  }

  // Respawn if fallen below world
  if (player.pos.y < -10) {
    player.pos.set(16.5, 14, 16.5);
    player.vel.set(0, 0, 0);
  }

  camera.position.set(player.pos.x, player.pos.y + EYE_HEIGHT, player.pos.z);
  camera.rotation.y = player.yaw;
  camera.rotation.x = player.pitch;

  // Update target block wireframe
  const target = getTargetHit();
  if (target) {
    highlightBox.position.set(
      target.breakPos.x + 0.5,
      target.breakPos.y + 0.5,
      target.breakPos.z + 0.5
    );
    highlightBox.visible = true;
  } else {
    highlightBox.visible = false;
  }
}

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  updatePlayer(dt);
  renderer.render(scene, camera);
}

// --- Initialize ---
generateWorld();
rebuildWorldMesh();
buildHotbar();
requestAnimationFrame(animate);
