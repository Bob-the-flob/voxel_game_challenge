import * as THREE from 'three';

// ============================================================================
// 1. CONFIGURATION & ASSET-READY TEXTURE HOOKS
// ============================================================================
// Swap `usePngFiles` to `true` and place 16x16 PNG files in `basePath` to
// automatically load your teammate's textures with THREE.NearestFilter.
const TEXTURE_ASSET_CONFIG = {
  usePngFiles: false,
  basePath: './assets/textures/',
  files: {
    grass_top: 'grass_top.png',
    grass_side: 'grass_side.png',
    dirt: 'dirt.png',
    stone: 'stone.png',
    cobblestone: 'cobblestone.png',
    wood_top: 'wood_top.png',
    wood_side: 'wood_side.png',
    planks: 'planks.png',
    leaves: 'leaves.png',
    sand: 'sand.png',
    snow_top: 'snow_top.png',
    snow_side: 'snow_side.png',
    water: 'water.png',
    ice: 'ice.png',
    coal_ore: 'coal_ore.png',
    iron_ore: 'iron_ore.png',
    gold_ore: 'gold_ore.png',
    ruby_ore: 'ruby_ore.png',
    sapphire_ore: 'sapphire_ore.png',
    workbench_top: 'workbench_top.png',
    workbench_side: 'workbench_side.png',
    torch: 'torch.png'
  }
};

const WORLD_X = 48;
const WORLD_Y = 32;
const WORLD_Z = 48;
const CHUNK_SIZE = 16;
const CHUNKS_X = WORLD_X / CHUNK_SIZE;
const CHUNKS_Z = WORLD_Z / CHUNK_SIZE;
const TILE_SIZE = 16;

const PLAYER_RADIUS = 0.3;
const PLAYER_HEIGHT = 1.75;
const EYE_HEIGHT = 1.58;
const MOVE_SPEED = 5.4;
const WATER_SPEED = 3.1;
const GRAVITY = 24.0;
const JUMP_SPEED = 8.4;
const REACH_DIST = 6.0;
const DAY_LENGTH_SECONDS = 240; // 4-minute full day/night cycle
const SAVE_STORAGE_KEY = 'terracraft_survival_save_v1';

// ============================================================================
// 2. BLOCK & ITEM REGISTRY
// ============================================================================
const BLOCK_ID = {
  AIR: 0,
  GRASS: 1,
  DIRT: 2,
  STONE: 3,
  COBBLESTONE: 4,
  WOOD: 5,
  PLANKS: 6,
  LEAVES: 7,
  SAND: 8,
  SNOW: 9,
  WATER: 10,
  ICE: 11,
  COAL_ORE: 12,
  IRON_ORE: 13,
  GOLD_ORE: 14,
  RUBY_ORE: 15,
  SAPPHIRE_ORE: 16,
  WORKBENCH: 17,
  TORCH: 18
};

const ITEM_ID = {
  WOOD_PICKAXE: 101,
  IRON_PICKAXE: 102,
  WOOD_AXE: 103,
  IRON_AXE: 104,
  WOOD_SWORD: 105,
  IRON_SWORD: 106,
  FIRE_STAFF: 107,
  FROST_STAFF: 108,
  COAL: 109,
  IRON_INGOT: 110,
  GOLD_INGOT: 111,
  RUBY: 112,
  SAPPHIRE: 113,
  RAW_MEAT: 114,
  ROAST_MEAT: 115,
  WOOL: 116,
  APPLE: 117
};

const BLOCK_DEFS = {
  [BLOCK_ID.GRASS]: {
    name: 'Grass Block', hardness: 0.45, category: 'dirt', drop: BLOCK_ID.DIRT,
    tiles: ['grass_top', 'grass_side', 'dirt']
  },
  [BLOCK_ID.DIRT]: {
    name: 'Dirt', hardness: 0.4, category: 'dirt', drop: BLOCK_ID.DIRT,
    tiles: ['dirt', 'dirt', 'dirt']
  },
  [BLOCK_ID.STONE]: {
    name: 'Stone', hardness: 1.5, category: 'stone', drop: BLOCK_ID.COBBLESTONE,
    tiles: ['stone', 'stone', 'stone']
  },
  [BLOCK_ID.COBBLESTONE]: {
    name: 'Cobblestone', hardness: 1.4, category: 'stone', drop: BLOCK_ID.COBBLESTONE,
    tiles: ['cobblestone', 'cobblestone', 'cobblestone']
  },
  [BLOCK_ID.WOOD]: {
    name: 'Timber Log', hardness: 1.0, category: 'wood', drop: BLOCK_ID.WOOD,
    tiles: ['wood_top', 'wood_side', 'wood_top']
  },
  [BLOCK_ID.PLANKS]: {
    name: 'Wood Planks', hardness: 0.85, category: 'wood', drop: BLOCK_ID.PLANKS,
    tiles: ['planks', 'planks', 'planks']
  },
  [BLOCK_ID.LEAVES]: {
    name: 'Leaves', hardness: 0.2, category: 'foliage', drop: null,
    tiles: ['leaves', 'leaves', 'leaves']
  },
  [BLOCK_ID.SAND]: {
    name: 'Sand', hardness: 0.4, category: 'dirt', drop: BLOCK_ID.SAND,
    tiles: ['sand', 'sand', 'sand']
  },
  [BLOCK_ID.SNOW]: {
    name: 'Snow Turf', hardness: 0.4, category: 'dirt', drop: BLOCK_ID.DIRT,
    tiles: ['snow_top', 'snow_side', 'dirt']
  },
  [BLOCK_ID.WATER]: {
    name: 'Water', hardness: Infinity, category: 'liquid', drop: null, transparent: true,
    tiles: ['water', 'water', 'water']
  },
  [BLOCK_ID.ICE]: {
    name: 'Frosted Ice', hardness: 0.6, category: 'stone', drop: BLOCK_ID.ICE,
    tiles: ['ice', 'ice', 'ice']
  },
  [BLOCK_ID.COAL_ORE]: {
    name: 'Coal Seam', hardness: 1.8, category: 'stone', drop: ITEM_ID.COAL,
    tiles: ['coal_ore', 'coal_ore', 'coal_ore']
  },
  [BLOCK_ID.IRON_ORE]: {
    name: 'Iron Ore', hardness: 2.2, category: 'stone', drop: ITEM_ID.IRON_INGOT,
    tiles: ['iron_ore', 'iron_ore', 'iron_ore']
  },
  [BLOCK_ID.GOLD_ORE]: {
    name: 'Gold Ore', hardness: 2.4, category: 'stone', drop: ITEM_ID.GOLD_INGOT,
    tiles: ['gold_ore', 'gold_ore', 'gold_ore']
  },
  [BLOCK_ID.RUBY_ORE]: {
    name: 'Ruby Crystal', hardness: 2.6, category: 'stone', drop: ITEM_ID.RUBY,
    tiles: ['ruby_ore', 'ruby_ore', 'ruby_ore']
  },
  [BLOCK_ID.SAPPHIRE_ORE]: {
    name: 'Sapphire Crystal', hardness: 2.6, category: 'stone', drop: ITEM_ID.SAPPHIRE,
    tiles: ['sapphire_ore', 'sapphire_ore', 'sapphire_ore']
  },
  [BLOCK_ID.WORKBENCH]: {
    name: 'Workbench', hardness: 0.9, category: 'wood', drop: BLOCK_ID.WORKBENCH,
    tiles: ['workbench_top', 'workbench_side', 'planks']
  },
  [BLOCK_ID.TORCH]: {
    name: 'Torch', hardness: 0.1, category: 'torch', drop: BLOCK_ID.TORCH, transparent: true,
    tiles: ['torch', 'torch', 'torch']
  }
};

const ITEM_DEFS = {
  [ITEM_ID.WOOD_PICKAXE]: { name: 'Wood Pickaxe', type: 'tool', toolType: 'pickaxe', speedMult: 2.8, damage: 3, icon: 'wood_pickaxe' },
  [ITEM_ID.IRON_PICKAXE]: { name: 'Iron Pickaxe', type: 'tool', toolType: 'pickaxe', speedMult: 4.8, damage: 4, icon: 'iron_pickaxe' },
  [ITEM_ID.WOOD_AXE]:     { name: 'Wood Axe',     type: 'tool', toolType: 'axe',     speedMult: 2.8, damage: 4, icon: 'wood_axe' },
  [ITEM_ID.IRON_AXE]:     { name: 'Iron Axe',     type: 'tool', toolType: 'axe',     speedMult: 4.8, damage: 5, icon: 'iron_axe' },
  [ITEM_ID.WOOD_SWORD]:   { name: 'Wood Sword',   type: 'weapon', damage: 6, icon: 'wood_sword' },
  [ITEM_ID.IRON_SWORD]:   { name: 'Iron Sword',   type: 'weapon', damage: 10, icon: 'iron_sword' },
  [ITEM_ID.FIRE_STAFF]:   { name: 'Fire Staff',   type: 'staff', element: 'fire', damage: 4, icon: 'fire_staff' },
  [ITEM_ID.FROST_STAFF]:  { name: 'Frost Staff',  type: 'staff', element: 'frost', damage: 4, icon: 'frost_staff' },
  [ITEM_ID.COAL]:         { name: 'Coal',         type: 'material', icon: 'coal' },
  [ITEM_ID.IRON_INGOT]:   { name: 'Iron Ingot',   type: 'material', icon: 'iron_ingot' },
  [ITEM_ID.GOLD_INGOT]:   { name: 'Gold Ingot',   type: 'material', icon: 'gold_ingot' },
  [ITEM_ID.RUBY]:         { name: 'Ruby Crystal', type: 'material', icon: 'ruby' },
  [ITEM_ID.SAPPHIRE]:     { name: 'Sapphire',     type: 'material', icon: 'sapphire' },
  [ITEM_ID.RAW_MEAT]:     { name: 'Raw Meat',     type: 'food', hunger: 3, heal: 1, icon: 'raw_meat' },
  [ITEM_ID.ROAST_MEAT]:   { name: 'Roast Feast',  type: 'food', hunger: 8, heal: 5, icon: 'roast_meat' },
  [ITEM_ID.WOOL]:         { name: 'Soft Wool',    type: 'material', icon: 'wool' },
  [ITEM_ID.APPLE]:        { name: 'Wild Apple',   type: 'food', hunger: 4, heal: 2, icon: 'apple' }
};

const RECIPES = [
  {
    id: 'planks',
    output: BLOCK_ID.PLANKS,
    count: 4,
    needsWorkbench: false,
    desc: 'Basic building timber',
    cost: [{ id: BLOCK_ID.WOOD, count: 1 }]
  },
  {
    id: 'workbench',
    output: BLOCK_ID.WORKBENCH,
    count: 1,
    needsWorkbench: false,
    desc: 'Unlocks metal tools & elemental staves',
    cost: [{ id: BLOCK_ID.PLANKS, count: 4 }]
  },
  {
    id: 'torch',
    output: BLOCK_ID.TORCH,
    count: 4,
    needsWorkbench: false,
    desc: 'Emits warm light in caves & night',
    cost: [{ id: ITEM_ID.COAL, count: 1 }, { id: BLOCK_ID.PLANKS, count: 1 }]
  },
  {
    id: 'wood_pickaxe',
    output: ITEM_ID.WOOD_PICKAXE,
    count: 1,
    needsWorkbench: false,
    desc: 'Mines stone & ores 2.8x faster',
    cost: [{ id: BLOCK_ID.PLANKS, count: 3 }, { id: BLOCK_ID.WOOD, count: 1 }]
  },
  {
    id: 'wood_axe',
    output: ITEM_ID.WOOD_AXE,
    count: 1,
    needsWorkbench: false,
    desc: 'Chops timber & planks 2.8x faster',
    cost: [{ id: BLOCK_ID.PLANKS, count: 3 }, { id: BLOCK_ID.WOOD, count: 1 }]
  },
  {
    id: 'wood_sword',
    output: ITEM_ID.WOOD_SWORD,
    count: 1,
    needsWorkbench: false,
    desc: '6 melee damage with knockback',
    cost: [{ id: BLOCK_ID.PLANKS, count: 2 }, { id: BLOCK_ID.WOOD, count: 1 }]
  },
  {
    id: 'roast_meat',
    output: ITEM_ID.ROAST_MEAT,
    count: 1,
    needsWorkbench: false,
    desc: 'Restores +8 Hunger & +5 Health',
    cost: [{ id: ITEM_ID.RAW_MEAT, count: 1 }, { id: ITEM_ID.COAL, count: 1 }]
  },
  {
    id: 'iron_pickaxe',
    output: ITEM_ID.IRON_PICKAXE,
    count: 1,
    needsWorkbench: true,
    desc: 'Mines stone & crystals 4.8x faster',
    cost: [{ id: ITEM_ID.IRON_INGOT, count: 3 }, { id: BLOCK_ID.PLANKS, count: 2 }]
  },
  {
    id: 'iron_axe',
    output: ITEM_ID.IRON_AXE,
    count: 1,
    needsWorkbench: true,
    desc: 'Chops wood 4.8x faster',
    cost: [{ id: ITEM_ID.IRON_INGOT, count: 3 }, { id: BLOCK_ID.PLANKS, count: 2 }]
  },
  {
    id: 'iron_sword',
    output: ITEM_ID.IRON_SWORD,
    count: 1,
    needsWorkbench: true,
    desc: '10 melee damage against night mobs',
    cost: [{ id: ITEM_ID.IRON_INGOT, count: 2 }, { id: BLOCK_ID.PLANKS, count: 1 }]
  },
  {
    id: 'fire_staff',
    output: ITEM_ID.FIRE_STAFF,
    count: 1,
    needsWorkbench: true,
    desc: 'Fires glowing fireballs that damage & light caves',
    cost: [{ id: ITEM_ID.RUBY, count: 2 }, { id: ITEM_ID.GOLD_INGOT, count: 2 }, { id: BLOCK_ID.WOOD, count: 2 }]
  },
  {
    id: 'frost_staff',
    output: ITEM_ID.FROST_STAFF,
    count: 1,
    needsWorkbench: true,
    desc: 'Fires frost bolts that slow mobs & freeze water',
    cost: [{ id: ITEM_ID.SAPPHIRE, count: 2 }, { id: ITEM_ID.IRON_INGOT, count: 2 }, { id: BLOCK_ID.WOOD, count: 2 }]
  }
];

function getEntryName(id) {
  if (BLOCK_DEFS[id]) return BLOCK_DEFS[id].name;
  if (ITEM_DEFS[id]) return ITEM_DEFS[id].name;
  return 'Unknown';
}

function isBlockId(id) {
  return id > 0 && id < 100 && Boolean(BLOCK_DEFS[id]);
}

// ============================================================================
// 3. DOM REFERENCES
// ============================================================================
const canvas = document.getElementById('game-canvas');
const damageVignette = document.getElementById('damage-vignette');
const miningBarWrap = document.getElementById('mining-bar-wrap');
const miningBarFill = document.getElementById('mining-bar-fill');
const statusPill = document.getElementById('status-pill');
const btnCraftToggle = document.getElementById('btn-craft-toggle');
const toggleTouchBtn = document.getElementById('toggle-touch-btn');
const touchControlsEl = document.getElementById('touch-controls');
const joystickZone = document.getElementById('joystick-zone');
const joystickKnob = document.getElementById('joystick-knob');
const btnJump = document.getElementById('btn-jump');
const btnBreak = document.getElementById('btn-break');
const btnPlace = document.getElementById('btn-place');
const itemToastEl = document.getElementById('item-toast');
const healthBarFill = document.getElementById('health-bar-fill');
const healthText = document.getElementById('health-text');
const hungerBarFill = document.getElementById('hunger-bar-fill');
const hungerText = document.getElementById('hunger-text');
const hotbarEl = document.getElementById('hotbar');
const craftingModal = document.getElementById('crafting-modal');
const workbenchStatusEl = document.getElementById('workbench-status');
const btnSaveWorld = document.getElementById('btn-save-world');
const btnResetWorld = document.getElementById('btn-reset-world');
const btnCloseCraft = document.getElementById('btn-close-craft');
const inventoryGridEl = document.getElementById('inventory-grid');
const recipeListEl = document.getElementById('recipe-list');

// ============================================================================
// 4. THREE.JS RENDERER, SCENE, CAMERA & LIGHTING
// ============================================================================
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: false,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
const skyColor = new THREE.Color(0x87ceeb);
scene.background = skyColor;
scene.fog = new THREE.Fog(0x87ceeb, 26, 62);

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 100);
camera.rotation.order = 'YXZ';

const hemiLight = new THREE.HemisphereLight(0xffffff, 0x5c6450, 0.9);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff5e0, 0.8);
sunLight.position.set(28, 46, 20);
scene.add(sunLight);

// Dynamic PointLight pool (capped at 6 for smooth 60 FPS on Galaxy Tab A9)
const torchLightPool = [];
for (let i = 0; i < 6; i++) {
  const pl = new THREE.PointLight(0xffaa44, 0, 11, 1.6);
  pl.visible = false;
  scene.add(pl);
  torchLightPool.push(pl);
}

// ============================================================================
// 5. PROCEDURAL TEXTURE ATLAS & ASSET-READY PNG HOOKS
// ============================================================================
const TILE_KEYS = Object.keys(TEXTURE_ASSET_CONFIG.files);
const ATLAS_COLS = 8;
const ATLAS_ROWS = Math.ceil(TILE_KEYS.length / ATLAS_COLS);
const tileUVMap = new Map();

const atlasCanvas = document.createElement('canvas');
atlasCanvas.width = ATLAS_COLS * TILE_SIZE;
atlasCanvas.height = ATLAS_ROWS * TILE_SIZE;
const atlasCtx = atlasCanvas.getContext('2d');

const iconCanvasMap = new Map();

function seededRand(seed) {
  let s = (seed | 1) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function paintProceduralTile(ctx, ox, oy, key) {
  const rand = seededRand(key.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7));

  const fillBase = (hex, dark, light, specks = 0.18) => {
    ctx.fillStyle = hex;
    ctx.fillRect(ox, oy, TILE_SIZE, TILE_SIZE);
    for (let y = 0; y < TILE_SIZE; y++) {
      for (let x = 0; x < TILE_SIZE; x++) {
        const r = rand();
        if (r < specks) {
          ctx.fillStyle = dark;
          ctx.fillRect(ox + x, oy + y, 1, 1);
        } else if (r > 1 - specks * 0.65) {
          ctx.fillStyle = light;
          ctx.fillRect(ox + x, oy + y, 1, 1);
        }
      }
    }
  };

  switch (key) {
    case 'grass_top':
      fillBase('#5ba838', '#468928', '#73c24d', 0.22);
      break;
    case 'grass_side':
      fillBase('#7c5638', '#624229', '#946947', 0.18);
      for (let x = 0; x < TILE_SIZE; x++) {
        const depth = 3 + Math.floor(rand() * 3);
        ctx.fillStyle = '#5ba838';
        ctx.fillRect(ox + x, oy, 1, depth);
      }
      break;
    case 'dirt':
      fillBase('#7c5638', '#624229', '#946947', 0.2);
      break;
    case 'stone':
      fillBase('#83888e', '#6b7076', '#9ba0a6', 0.22);
      break;
    case 'cobblestone':
      fillBase('#72767b', '#4d5054', '#8f949a', 0.25);
      ctx.fillStyle = '#474a4e';
      for (let y = 0; y < TILE_SIZE; y += 4) ctx.fillRect(ox, oy + y, TILE_SIZE, 1);
      for (let x = 0; x < TILE_SIZE; x += 5) ctx.fillRect(ox + x, oy, 1, TILE_SIZE);
      break;
    case 'wood_top':
      fillBase('#a48256', '#7d5f39', '#be9b6d', 0.15);
      ctx.strokeStyle = '#6c4d2b';
      ctx.strokeRect(ox + 2.5, oy + 2.5, 11, 11);
      ctx.strokeRect(ox + 5.5, oy + 5.5, 5, 5);
      break;
    case 'wood_side':
      fillBase('#6b4c2e', '#4f361e', '#83603e', 0.14);
      ctx.fillStyle = '#4a321b';
      for (let x = 2; x < TILE_SIZE; x += 4) ctx.fillRect(ox + x, oy, 1, TILE_SIZE);
      break;
    case 'planks':
      fillBase('#ba8e56', '#946c3b', '#cfa36b', 0.14);
      ctx.fillStyle = '#7e592d';
      for (let y = 0; y < TILE_SIZE; y += 4) ctx.fillRect(ox, oy + y, TILE_SIZE, 1);
      break;
    case 'leaves':
      fillBase('#397c2b', '#25581b', '#4f993e', 0.28);
      break;
    case 'sand':
      fillBase('#e3d398', '#cbb97b', '#f1e4b3', 0.18);
      break;
    case 'snow_top':
      fillBase('#f2f7fb', '#d7e3ee', '#ffffff', 0.15);
      break;
    case 'snow_side':
      fillBase('#7c5638', '#624229', '#946947', 0.18);
      for (let x = 0; x < TILE_SIZE; x++) {
        const depth = 4 + Math.floor(rand() * 3);
        ctx.fillStyle = '#f2f7fb';
        ctx.fillRect(ox + x, oy, 1, depth);
      }
      break;
    case 'water':
      fillBase('#2b7de9', '#1e64c8', '#529bf7', 0.22);
      break;
    case 'ice':
      fillBase('#8fd3f4', '#6bbbe3', '#c2ebff', 0.2);
      ctx.fillStyle = '#e0f7ff';
      ctx.fillRect(ox + 3, oy + 3, 5, 1);
      ctx.fillRect(ox + 8, oy + 10, 5, 1);
      break;
    case 'coal_ore':
    case 'iron_ore':
    case 'gold_ore':
    case 'ruby_ore':
    case 'sapphire_ore': {
      fillBase('#83888e', '#6b7076', '#9ba0a6', 0.2);
      const speckColors = {
        coal_ore: '#1e2024',
        iron_ore: '#d8af93',
        gold_ore: '#facc15',
        ruby_ore: '#ef4444',
        sapphire_ore: '#38bdf8'
      };
      ctx.fillStyle = speckColors[key];
      const spots = [[3, 3], [10, 4], [6, 8], [11, 11], [3, 12]];
      for (const [sx, sy] of spots) {
        ctx.fillRect(ox + sx, oy + sy, 3, 2);
        ctx.fillRect(ox + sx + 1, oy + sy - 1, 2, 3);
      }
      break;
    }
    case 'workbench_top':
      fillBase('#a87946', '#7d552b', '#c6935c', 0.15);
      ctx.fillStyle = '#5c3c1b';
      ctx.fillRect(ox, oy, 16, 2);
      ctx.fillRect(ox, oy + 14, 16, 2);
      ctx.fillRect(ox + 5, oy + 2, 1, 12);
      ctx.fillRect(ox + 10, oy + 2, 1, 12);
      ctx.fillRect(ox + 2, oy + 5, 12, 1);
      ctx.fillRect(ox + 2, oy + 10, 12, 1);
      break;
    case 'workbench_side':
      fillBase('#9b6d3d', '#754f27', '#b88551', 0.15);
      ctx.fillStyle = '#475569';
      ctx.fillRect(ox + 3, oy + 4, 3, 6);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(ox + 10, oy + 3, 2, 7);
      break;
    case 'torch':
      ctx.fillStyle = '#78502b';
      ctx.fillRect(ox + 6, oy + 5, 4, 11);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(ox + 5, oy + 2, 6, 4);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(ox + 6, oy + 1, 4, 3);
      break;
    default:
      fillBase('#a855f7', '#7e22ce', '#c084fc', 0.2);
  }
}

const atlasTexture = new THREE.CanvasTexture(atlasCanvas);
atlasTexture.magFilter = THREE.NearestFilter;
atlasTexture.minFilter = THREE.NearestFilter;
atlasTexture.colorSpace = THREE.SRGBColorSpace;

const opaqueWorldMaterial = new THREE.MeshLambertMaterial({ map: atlasTexture });
const waterWorldMaterial = new THREE.MeshLambertMaterial({
  map: atlasTexture,
  transparent: true,
  opacity: 0.76,
  depthWrite: false
});

function initTextureAtlas() {
  const uStep = 1 / ATLAS_COLS;
  const vStep = 1 / ATLAS_ROWS;
  const pad = 0.0012;

  TILE_KEYS.forEach((key, idx) => {
    const col = idx % ATLAS_COLS;
    const row = Math.floor(idx / ATLAS_COLS);
    const ox = col * TILE_SIZE;
    const oy = row * TILE_SIZE;

    paintProceduralTile(atlasCtx, ox, oy, key);

    const uMin = col * uStep + pad;
    const uMax = (col + 1) * uStep - pad;
    const vMax = 1 - row * vStep - pad;
    const vMin = 1 - (row + 1) * vStep + pad;
    tileUVMap.set(key, { uMin, uMax, vMin, vMax });

    if (TEXTURE_ASSET_CONFIG.usePngFiles && TEXTURE_ASSET_CONFIG.files[key]) {
      const img = new Image();
      img.src = TEXTURE_ASSET_CONFIG.basePath + TEXTURE_ASSET_CONFIG.files[key];
      img.onload = () => {
        atlasCtx.clearRect(ox, oy, TILE_SIZE, TILE_SIZE);
        atlasCtx.drawImage(img, ox, oy, TILE_SIZE, TILE_SIZE);
        atlasTexture.needsUpdate = true;
        buildHotbar();
      };
    }
  });

  atlasTexture.needsUpdate = true;
}

function getItemIconCanvas(id) {
  if (iconCanvasMap.has(id)) return iconCanvasMap.get(id);

  const c = document.createElement('canvas');
  c.width = TILE_SIZE;
  c.height = TILE_SIZE;
  const ctx = c.getContext('2d');

  if (isBlockId(id)) {
    const sideKey = BLOCK_DEFS[id].tiles[1];
    const idx = TILE_KEYS.indexOf(sideKey);
    const col = idx % ATLAS_COLS;
    const row = Math.floor(idx / ATLAS_COLS);
    ctx.drawImage(
      atlasCanvas,
      col * TILE_SIZE, row * TILE_SIZE, TILE_SIZE, TILE_SIZE,
      0, 0, TILE_SIZE, TILE_SIZE
    );
  } else {
    const item = ITEM_DEFS[id];
    const icon = item ? item.icon : '';
    if (icon.includes('pickaxe')) {
      const head = icon.startsWith('iron') ? '#cbd5e1' : '#b88551';
      ctx.fillStyle = '#78502b';
      for (let i = 3; i <= 12; i++) ctx.fillRect(15 - i, i, 2, 2);
      ctx.fillStyle = head;
      ctx.fillRect(3, 2, 9, 2);
      ctx.fillRect(2, 4, 2, 3);
      ctx.fillRect(11, 4, 2, 3);
    } else if (icon.includes('axe')) {
      const head = icon.startsWith('iron') ? '#cbd5e1' : '#b88551';
      ctx.fillStyle = '#78502b';
      for (let i = 3; i <= 13; i++) ctx.fillRect(15 - i, i, 2, 2);
      ctx.fillStyle = head;
      ctx.fillRect(4, 2, 5, 5);
      ctx.fillRect(3, 3, 2, 4);
    } else if (icon.includes('sword')) {
      const blade = icon.startsWith('iron') ? '#e2e8f0' : '#c6935c';
      ctx.fillStyle = blade;
      for (let i = 2; i <= 10; i++) ctx.fillRect(15 - i, i, 2, 2);
      ctx.fillStyle = '#78502b';
      ctx.fillRect(3, 10, 5, 2);
      ctx.fillRect(2, 12, 2, 2);
    } else if (icon === 'fire_staff') {
      ctx.fillStyle = '#78502b';
      for (let i = 4; i <= 13; i++) ctx.fillRect(15 - i, i, 2, 2);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(9, 2, 5, 5);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(10, 3, 3, 3);
    } else if (icon === 'frost_staff') {
      ctx.fillStyle = '#cbd5e1';
      for (let i = 4; i <= 13; i++) ctx.fillRect(15 - i, i, 2, 2);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(9, 2, 5, 5);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(10, 3, 3, 3);
    } else if (icon === 'coal') {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(4, 4, 8, 8);
      ctx.fillStyle = '#334155';
      ctx.fillRect(5, 5, 4, 3);
    } else if (icon === 'iron_ingot' || icon === 'gold_ingot') {
      ctx.fillStyle = icon === 'gold_ingot' ? '#facc15' : '#cbd5e1';
      ctx.fillRect(3, 6, 10, 5);
      ctx.fillStyle = icon === 'gold_ingot' ? '#fef08a' : '#f1f5f9';
      ctx.fillRect(4, 5, 8, 2);
    } else if (icon === 'ruby' || icon === 'sapphire') {
      ctx.fillStyle = icon === 'ruby' ? '#ef4444' : '#38bdf8';
      ctx.fillRect(5, 3, 6, 10);
      ctx.fillRect(4, 5, 8, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(6, 5, 2, 2);
    } else if (icon === 'raw_meat' || icon === 'roast_meat') {
      ctx.fillStyle = icon === 'roast_meat' ? '#92400e' : '#f87171';
      ctx.fillRect(3, 5, 9, 6);
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(11, 7, 3, 2);
    } else if (icon === 'wool') {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(3, 3, 10, 10);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(4, 10, 8, 2);
    } else if (icon === 'apple') {
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(4, 5, 8, 8);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(7, 2, 3, 3);
    }
  }

  iconCanvasMap.set(id, c);
  return c;
}

// ============================================================================
// 6. VOXEL WORLD DATA, BIOMES, CAVES & CHUNKED FACE-CULLED MESHING
// ============================================================================
const baseWorldData = new Uint8Array(WORLD_X * WORLD_Y * WORLD_Z);
const worldData = new Uint8Array(WORLD_X * WORLD_Y * WORLD_Z);
const modifiedBlocks = new Map(); // "x,y,z" -> blockId
const torchPositions = new Set(); // "x,y,z"

const chunkOpaqueMeshes = new Array(CHUNKS_X * CHUNKS_Z).fill(null);
const chunkWaterMeshes = new Array(CHUNKS_X * CHUNKS_Z).fill(null);
const dirtyChunks = new Set();

function inBounds(x, y, z) {
  return x >= 0 && x < WORLD_X && y >= 0 && y < WORLD_Y && z >= 0 && z < WORLD_Z;
}

function idx3D(x, y, z) {
  return x + WORLD_X * (z + WORLD_Z * y);
}

function getBlock(x, y, z) {
  if (!inBounds(x, y, z)) return BLOCK_ID.AIR;
  return worldData[idx3D(x, y, z)];
}

function getBiomeAt(x, z) {
  const n = Math.sin(x * 0.085 + 0.4) + Math.cos(z * 0.085 - 0.3) + Math.sin((x - z) * 0.05) * 0.6;
  if (n < -0.55) return 'Desert';
  if (n > 0.65) return 'Snow';
  return 'Forest';
}

function markChunkDirtyAtBlock(x, z) {
  const cx = Math.floor(x / CHUNK_SIZE);
  const cz = Math.floor(z / CHUNK_SIZE);
  const add = (qx, qz) => {
    if (qx >= 0 && qx < CHUNKS_X && qz >= 0 && qz < CHUNKS_Z) {
      dirtyChunks.add(qx + qz * CHUNKS_X);
    }
  };
  add(cx, cz);
  if (x % CHUNK_SIZE === 0) add(cx - 1, cz);
  if (x % CHUNK_SIZE === CHUNK_SIZE - 1) add(cx + 1, cz);
  if (z % CHUNK_SIZE === 0) add(cx, cz - 1);
  if (z % CHUNK_SIZE === CHUNK_SIZE - 1) add(cx, cz + 1);
}

function setBlock(x, y, z, id, recordModification = true) {
  if (!inBounds(x, y, z)) return;
  const index = idx3D(x, y, z);
  const prev = worldData[index];
  if (prev === id) return;

  worldData[index] = id;
  const key = `${x},${y},${z}`;

  if (prev === BLOCK_ID.TORCH) torchPositions.delete(key);
  if (id === BLOCK_ID.TORCH) torchPositions.add(key);

  if (recordModification) {
    if (baseWorldData[index] === id) {
      modifiedBlocks.delete(key);
    } else {
      modifiedBlocks.set(key, id);
    }
  }

  markChunkDirtyAtBlock(x, z);
}

function generateBaseWorld() {
  const waterLevel = 8;

  for (let x = 0; x < WORLD_X; x++) {
    for (let z = 0; z < WORLD_Z; z++) {
      const biome = getBiomeAt(x, z);
      const hill =
        Math.sin(x * 0.16) * 2.2 +
        Math.cos(z * 0.16) * 2.2 +
        Math.sin((x + z) * 0.09) * 1.6;
      const surfaceY = Math.max(5, Math.min(WORLD_Y - 8, Math.round(10 + hill)));

      for (let y = 0; y <= surfaceY; y++) {
        let block = BLOCK_ID.STONE;

        if (y === 0) {
          block = BLOCK_ID.STONE;
        } else if (y === surfaceY) {
          if (surfaceY <= waterLevel) {
            block = BLOCK_ID.SAND;
          } else if (biome === 'Desert') {
            block = BLOCK_ID.SAND;
          } else if (biome === 'Snow') {
            block = BLOCK_ID.SNOW;
          } else {
            block = BLOCK_ID.GRASS;
          }
        } else if (y >= surfaceY - 2) {
          block = biome === 'Desert' || surfaceY <= waterLevel ? BLOCK_ID.SAND : BLOCK_ID.DIRT;
        } else {
          // Underground ores & crystals
          const hash = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
          const r = hash - Math.floor(hash);
          if (y <= 5 && r < 0.026) {
            block = (x + z) % 2 === 0 ? BLOCK_ID.RUBY_ORE : BLOCK_ID.SAPPHIRE_ORE;
          } else if (y <= 7 && r < 0.048) {
            block = BLOCK_ID.GOLD_ORE;
          } else if (y <= 10 && r < 0.085) {
            block = BLOCK_ID.IRON_ORE;
          } else if (r < 0.13) {
            block = BLOCK_ID.COAL_ORE;
          }
        }

        // Carve winding underground caves (leaving surface & bedrock intact)
        if (y >= 2 && y <= surfaceY - 3) {
          const caveVal =
            Math.sin(x * 0.24 + y * 0.35) +
            Math.cos(z * 0.24 - y * 0.3) +
            Math.sin((x + z) * 0.18);
          if (caveVal > 1.38) {
            block = BLOCK_ID.AIR;
          }
        }

        baseWorldData[idx3D(x, y, z)] = block;
      }

      // Surface water basins
      if (surfaceY < waterLevel) {
        for (let y = surfaceY + 1; y <= waterLevel; y++) {
          baseWorldData[idx3D(x, y, z)] = BLOCK_ID.WATER;
        }
      }
    }
  }

  // Generate Trees (Forest & Snow) and Cacti/Wood Groves (Desert)
  for (let x = 3; x < WORLD_X - 3; x += 5) {
    for (let z = 3; z < WORLD_Z - 3; z += 5) {
      const jitterX = x + ((x * 7 + z * 3) % 3) - 1;
      const jitterZ = z + ((x * 5 + z * 11) % 3) - 1;
      if (Math.hypot(jitterX - 24, jitterZ - 24) < 4) continue; // Keep spawn clear

      let groundY = WORLD_Y - 1;
      while (groundY > 0 && baseWorldData[idx3D(jitterX, groundY, jitterZ)] === BLOCK_ID.AIR) {
        groundY--;
      }
      const topBlock = baseWorldData[idx3D(jitterX, groundY, jitterZ)];
      const biome = getBiomeAt(jitterX, jitterZ);

      if ((topBlock === BLOCK_ID.GRASS || topBlock === BLOCK_ID.SNOW) && (biome === 'Forest' || biome === 'Snow')) {
        const trunkH = biome === 'Snow' ? 5 : 4;
        for (let h = 1; h <= trunkH; h++) {
          baseWorldData[idx3D(jitterX, groundY + h, jitterZ)] = BLOCK_ID.WOOD;
        }
        for (let lx = -2; lx <= 2; lx++) {
          for (let lz = -2; lz <= 2; lz++) {
            for (let ly = trunkH - 1; ly <= trunkH + 1; ly++) {
              if (Math.abs(lx) + Math.abs(lz) + (ly === trunkH + 1 ? 1 : 0) <= 3) {
                const bx = jitterX + lx;
                const by = groundY + ly;
                const bz = jitterZ + lz;
                if (inBounds(bx, by, bz) && baseWorldData[idx3D(bx, by, bz)] === BLOCK_ID.AIR) {
                  baseWorldData[idx3D(bx, by, bz)] = BLOCK_ID.LEAVES;
                }
              }
            }
          }
        }
      } else if (topBlock === BLOCK_ID.SAND && biome === 'Desert' && (jitterX + jitterZ) % 2 === 0) {
        // Desert wood pillar / scrub tree so desert players always have wood access
        for (let h = 1; h <= 3; h++) {
          baseWorldData[idx3D(jitterX, groundY + h, jitterZ)] = BLOCK_ID.WOOD;
        }
        baseWorldData[idx3D(jitterX, groundY + 4, jitterZ)] = BLOCK_ID.LEAVES;
      }
    }
  }

  worldData.set(baseWorldData);
}

// Face definitions for chunked face-culling mesh generation
const FACES = [
  { dir: [0, 1, 0], tileIndex: 0, corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { dir: [0, -1, 0], tileIndex: 2, corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { dir: [1, 0, 0], tileIndex: 1, corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
  { dir: [-1, 0, 0], tileIndex: 1, corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
  { dir: [0, 0, 1], tileIndex: 1, corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { dir: [0, 0, -1], tileIndex: 1, corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] }
];

function buildChunkMesh(cx, cz) {
  const chunkIdx = cx + cz * CHUNKS_X;
  const startX = cx * CHUNK_SIZE;
  const startZ = cz * CHUNK_SIZE;

  const opPos = [], opNorm = [], opUV = [], opIdx = [];
  let opVerts = 0;

  const waPos = [], waNorm = [], waUV = [], waIdx = [];
  let waVerts = 0;

  for (let y = 0; y < WORLD_Y; y++) {
    for (let z = startZ; z < startZ + CHUNK_SIZE; z++) {
      for (let x = startX; x < startX + CHUNK_SIZE; x++) {
        const blockId = getBlock(x, y, z);
        if (blockId === BLOCK_ID.AIR) continue;

        const def = BLOCK_DEFS[blockId];
        if (!def) continue;

        // Torches render as slim glowing posts
        if (blockId === BLOCK_ID.TORCH) {
          const uv = tileUVMap.get('torch');
          const minX = x + 0.42, maxX = x + 0.58;
          const minY = y, maxY = y + 0.65;
          const minZ = z + 0.42, maxZ = z + 0.58;
          const torchFaces = [
            { n: [0, 1, 0], c: [[minX, maxY, maxZ], [maxX, maxY, maxZ], [maxX, maxY, minZ], [minX, maxY, minZ]] },
            { n: [1, 0, 0], c: [[maxX, minY, maxZ], [maxX, minY, minZ], [maxX, maxY, minZ], [maxX, maxY, maxZ]] },
            { n: [-1, 0, 0], c: [[minX, minY, minZ], [minX, minY, maxZ], [minX, maxY, maxZ], [minX, maxY, minZ]] },
            { n: [0, 0, 1], c: [[minX, minY, maxZ], [maxX, minY, maxZ], [maxX, maxY, maxZ], [minX, maxY, maxZ]] },
            { n: [0, 0, -1], c: [[maxX, minY, minZ], [minX, minY, minZ], [minX, maxY, minZ], [maxX, maxY, minZ]] }
          ];
          for (const tf of torchFaces) {
            for (const corner of tf.c) {
              opPos.push(corner[0], corner[1], corner[2]);
              opNorm.push(tf.n[0], tf.n[1], tf.n[2]);
            }
            opUV.push(uv.uMin, uv.vMin, uv.uMax, uv.vMin, uv.uMax, uv.vMax, uv.uMin, uv.vMax);
            opIdx.push(opVerts, opVerts + 1, opVerts + 2, opVerts, opVerts + 2, opVerts + 3);
            opVerts += 4;
          }
          continue;
        }

        const isWater = blockId === BLOCK_ID.WATER;

        for (let f = 0; f < 6; f++) {
          const face = FACES[f];
          const nx = x + face.dir[0];
          const ny = y + face.dir[1];
          const nz = z + face.dir[2];
          const neighbor = getBlock(nx, ny, nz);

          // Face culling rules
          if (isWater) {
            if (neighbor !== BLOCK_ID.AIR) continue;
          } else {
            if (neighbor !== BLOCK_ID.AIR && neighbor !== BLOCK_ID.WATER && neighbor !== BLOCK_ID.TORCH) {
              continue;
            }
          }

          const tileKey = def.tiles[face.tileIndex];
          const uv = tileUVMap.get(tileKey);
          const yTopOffset = isWater && f === 0 ? -0.12 : 0;

          if (isWater) {
            for (let c = 0; c < 4; c++) {
              const corner = face.corners[c];
              waPos.push(x + corner[0], y + corner[1] + (corner[1] === 1 ? yTopOffset : 0), z + corner[2]);
              waNorm.push(face.dir[0], face.dir[1], face.dir[2]);
            }
            waUV.push(uv.uMin, uv.vMin, uv.uMax, uv.vMin, uv.uMax, uv.vMax, uv.uMin, uv.vMax);
            waIdx.push(waVerts, waVerts + 1, waVerts + 2, waVerts, waVerts + 2, waVerts + 3);
            waVerts += 4;
          } else {
            for (let c = 0; c < 4; c++) {
              const corner = face.corners[c];
              opPos.push(x + corner[0], y + corner[1], z + corner[2]);
              opNorm.push(face.dir[0], face.dir[1], face.dir[2]);
            }
            opUV.push(uv.uMin, uv.vMin, uv.uMax, uv.vMin, uv.uMax, uv.vMax, uv.uMin, uv.vMax);
            opIdx.push(opVerts, opVerts + 1, opVerts + 2, opVerts, opVerts + 2, opVerts + 3);
            opVerts += 4;
          }
        }
      }
    }
  }

  // Update Opaque Chunk Mesh
  const opGeo = new THREE.BufferGeometry();
  opGeo.setAttribute('position', new THREE.Float32BufferAttribute(opPos, 3));
  opGeo.setAttribute('normal', new THREE.Float32BufferAttribute(opNorm, 3));
  opGeo.setAttribute('uv', new THREE.Float32BufferAttribute(opUV, 2));
  opGeo.setIndex(opIdx);

  if (chunkOpaqueMeshes[chunkIdx]) {
    chunkOpaqueMeshes[chunkIdx].geometry.dispose();
    chunkOpaqueMeshes[chunkIdx].geometry = opGeo;
  } else {
    const mesh = new THREE.Mesh(opGeo, opaqueWorldMaterial);
    scene.add(mesh);
    chunkOpaqueMeshes[chunkIdx] = mesh;
  }

  // Update Water Chunk Mesh
  const waGeo = new THREE.BufferGeometry();
  waGeo.setAttribute('position', new THREE.Float32BufferAttribute(waPos, 3));
  waGeo.setAttribute('normal', new THREE.Float32BufferAttribute(waNorm, 3));
  waGeo.setAttribute('uv', new THREE.Float32BufferAttribute(waUV, 2));
  waGeo.setIndex(waIdx);

  if (chunkWaterMeshes[chunkIdx]) {
    chunkWaterMeshes[chunkIdx].geometry.dispose();
    chunkWaterMeshes[chunkIdx].geometry = waGeo;
  } else {
    const wMesh = new THREE.Mesh(waGeo, waterWorldMaterial);
    wMesh.renderOrder = 1;
    scene.add(wMesh);
    chunkWaterMeshes[chunkIdx] = wMesh;
  }
}

function rebuildAllChunks() {
  for (let cz = 0; cz < CHUNKS_Z; cz++) {
    for (let cx = 0; cx < CHUNKS_X; cx++) {
      buildChunkMesh(cx, cz);
    }
  }
  dirtyChunks.clear();
}

function flushDirtyChunks() {
  if (dirtyChunks.size === 0) return;
  for (const chunkIdx of dirtyChunks) {
    const cx = chunkIdx % CHUNKS_X;
    const cz = Math.floor(chunkIdx / CHUNKS_X);
    buildChunkMesh(cx, cz);
  }
  dirtyChunks.clear();
}

// Target Block Highlight Wireframe
const highlightBox = new THREE.LineSegments(
  new THREE.EdgesGeometry(new THREE.BoxGeometry(1.006, 1.006, 1.006)),
  new THREE.LineBasicMaterial({ color: 0x000000 })
);
highlightBox.visible = false;
scene.add(highlightBox);

// ============================================================================
// 7. PLAYER STATE, INVENTORY & HOTBAR
// ============================================================================
const player = {
  pos: new THREE.Vector3(24.5, 16, 24.5),
  vel: new THREE.Vector3(0, 0, 0),
  yaw: 0,
  pitch: -0.18,
  onGround: false,
  inWater: false,
  health: 20,
  maxHealth: 20,
  hunger: 20,
  maxHunger: 20,
  hungerTimer: 0,
  regenTimer: 0,
  hurtFlash: 0
};

const inventory = new Map(); // itemId -> count
const hotbar = [
  BLOCK_ID.WORKBENCH,
  BLOCK_ID.TORCH,
  BLOCK_ID.PLANKS,
  BLOCK_ID.COBBLESTONE,
  ITEM_ID.APPLE,
  null,
  null,
  null,
  null
];
let activeSlot = 0;

function getItemCount(id) {
  return inventory.get(id) || 0;
}

function addItem(id, amount = 1) {
  if (!id || amount <= 0) return;
  const prev = getItemCount(id);
  inventory.set(id, prev + amount);

  // Auto-assign to an empty hotbar slot if not already present
  if (!hotbar.includes(id)) {
    const emptyIdx = hotbar.indexOf(null);
    if (emptyIdx !== -1) {
      hotbar[emptyIdx] = id;
    }
  }
  buildHotbar();
}

function removeItem(id, amount = 1) {
  const prev = getItemCount(id);
  if (prev < amount) return false;
  const next = prev - amount;
  if (next <= 0) {
    inventory.delete(id);
    for (let i = 0; i < hotbar.length; i++) {
      if (hotbar[i] === id) hotbar[i] = null;
    }
  } else {
    inventory.set(id, next);
  }
  buildHotbar();
  return true;
}

function initStartingInventory() {
  inventory.clear();
  hotbar.fill(null);
  addItem(BLOCK_ID.WORKBENCH, 1);
  addItem(BLOCK_ID.TORCH, 6);
  addItem(BLOCK_ID.PLANKS, 8);
  addItem(ITEM_ID.APPLE, 4);
  activeSlot = 0;
  buildHotbar();
}

let toastTimeout = null;
function showToast(msg) {
  itemToastEl.textContent = msg;
  itemToastEl.classList.add('visible');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    itemToastEl.classList.remove('visible');
  }, 1500);
}

function updateSurvivalHUD() {
  const hpPct = Math.max(0, Math.min(100, (player.health / player.maxHealth) * 100));
  const huPct = Math.max(0, Math.min(100, (player.hunger / player.maxHunger) * 100));
  healthBarFill.style.width = `${hpPct}%`;
  healthText.textContent = `${Math.ceil(player.health)}/${player.maxHealth}`;
  hungerBarFill.style.width = `${huPct}%`;
  hungerText.textContent = `${Math.ceil(player.hunger)}/${player.maxHunger}`;
}

function damagePlayer(amount) {
  player.health = Math.max(0, player.health - amount);
  player.hurtFlash = 0.35;
  damageVignette.style.opacity = '1';
  updateSurvivalHUD();

  if (player.health <= 0) {
    showToast('You fainted! Respawned at camp.');
    player.health = player.maxHealth;
    player.hunger = 14;
    player.pos.set(24.5, 18, 24.5);
    player.vel.set(0, 0, 0);
    updateSurvivalHUD();
  }
}

function healPlayer(amount) {
  player.health = Math.min(player.maxHealth, player.health + amount);
  updateSurvivalHUD();
}

function buildHotbar() {
  hotbarEl.innerHTML = '';
  for (let i = 0; i < 9; i++) {
    const slotBtn = document.createElement('button');
    slotBtn.type = 'button';
    slotBtn.className = 'hotbar-slot' + (i === activeSlot ? ' active' : '');

    const keySpan = document.createElement('span');
    keySpan.className = 'hotbar-key';
    keySpan.textContent = String(i + 1);
    slotBtn.appendChild(keySpan);

    const itemId = hotbar[i];
    if (itemId && getItemCount(itemId) > 0) {
      const iconCanvas = getItemIconCanvas(itemId);
      const clone = document.createElement('canvas');
      clone.width = TILE_SIZE;
      clone.height = TILE_SIZE;
      clone.getContext('2d').drawImage(iconCanvas, 0, 0);
      slotBtn.appendChild(clone);

      const countSpan = document.createElement('span');
      countSpan.className = 'hotbar-count';
      countSpan.textContent = String(getItemCount(itemId));
      slotBtn.appendChild(countSpan);
    }

    slotBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      selectHotbarSlot(i);
    });
    slotBtn.addEventListener('touchstart', (e) => {
      e.preventDefault();
      e.stopPropagation();
      showTouchControls();
      selectHotbarSlot(i);
    }, { passive: false });

    hotbarEl.appendChild(slotBtn);
  }
}

function selectHotbarSlot(slotIndex) {
  activeSlot = slotIndex;
  buildHotbar();
  const id = hotbar[activeSlot];
  if (id) {
    showToast(getEntryName(id));
  }
}

// ============================================================================
// 8. CRAFTING MENU & WORKBENCH PROXIMITY
// ============================================================================
let isCraftingOpen = false;

function hasWorkbenchAccess() {
  if (getItemCount(BLOCK_ID.WORKBENCH) > 0) return true;
  const px = Math.floor(player.pos.x);
  const py = Math.floor(player.pos.y);
  const pz = Math.floor(player.pos.z);
  for (let dx = -4; dx <= 4; dx++) {
    for (let dy = -3; dy <= 3; dy++) {
      for (let dz = -4; dz <= 4; dz++) {
        if (getBlock(px + dx, py + dy, pz + dz) === BLOCK_ID.WORKBENCH) {
          return true;
        }
      }
    }
  }
  return false;
}

function renderCraftingUI() {
  const wbReady = hasWorkbenchAccess();
  workbenchStatusEl.textContent = wbReady
    ? 'Workbench Active — All Metal & Magic Recipes Unlocked'
    : 'Hand Crafting (Place or carry a Workbench for Iron & Staves)';
  workbenchStatusEl.classList.toggle('active', wbReady);

  // Backpack Inventory Grid
  inventoryGridEl.innerHTML = '';
  for (const [id, count] of inventory.entries()) {
    if (count <= 0) continue;
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'inv-card';

    const icon = document.createElement('canvas');
    icon.width = TILE_SIZE;
    icon.height = TILE_SIZE;
    icon.getContext('2d').drawImage(getItemIconCanvas(id), 0, 0);

    const nameEl = document.createElement('span');
    nameEl.className = 'inv-card-name';
    nameEl.textContent = getEntryName(id);

    const qtyEl = document.createElement('span');
    qtyEl.className = 'inv-card-qty';
    qtyEl.textContent = `x${count}`;

    card.appendChild(icon);
    card.appendChild(nameEl);
    card.appendChild(qtyEl);

    card.addEventListener('click', () => {
      const existingIdx = hotbar.indexOf(id);
      if (existingIdx !== -1) {
        hotbar[existingIdx] = hotbar[activeSlot];
      }
      hotbar[activeSlot] = id;
      buildHotbar();
      showToast(`Equipped ${getEntryName(id)} in Slot ${activeSlot + 1}`);
    });

    inventoryGridEl.appendChild(card);
  }

  // Crafting Recipes
  recipeListEl.innerHTML = '';
  for (const rec of RECIPES) {
    const canAfford = rec.cost.every((c) => getItemCount(c.id) >= c.count);
    const unlocked = !rec.needsWorkbench || wbReady;

    const card = document.createElement('div');
    card.className = 'recipe-card';

    const left = document.createElement('div');
    left.className = 'recipe-left';

    const icon = document.createElement('canvas');
    icon.width = TILE_SIZE;
    icon.height = TILE_SIZE;
    icon.getContext('2d').drawImage(getItemIconCanvas(rec.output), 0, 0);

    const info = document.createElement('div');
    const title = document.createElement('div');
    title.className = 'recipe-title';
    title.textContent = `${getEntryName(rec.output)}${rec.count > 1 ? ` (x${rec.count})` : ''}`;

    const desc = document.createElement('div');
    desc.className = 'recipe-desc';
    desc.textContent = rec.needsWorkbench && !wbReady
      ? `${rec.desc} • Requires Workbench`
      : rec.desc;

    const costsDiv = document.createElement('div');
    costsDiv.className = 'recipe-costs';
    for (const c of rec.cost) {
      const have = getItemCount(c.id);
      const chip = document.createElement('span');
      chip.className = 'cost-chip' + (have >= c.count ? ' met' : '');
      chip.textContent = `${getEntryName(c.id)} ${have}/${c.count}`;
      costsDiv.appendChild(chip);
    }

    info.appendChild(title);
    info.appendChild(desc);
    info.appendChild(costsDiv);
    left.appendChild(icon);
    left.appendChild(info);

    const craftBtn = document.createElement('button');
    craftBtn.type = 'button';
    craftBtn.className = 'craft-action-btn';
    craftBtn.textContent = unlocked ? 'Craft' : 'Need Bench';
    craftBtn.disabled = !(canAfford && unlocked);

    craftBtn.addEventListener('click', () => {
      if (!canAfford || !unlocked) return;
      for (const c of rec.cost) removeItem(c.id, c.count);
      addItem(rec.output, rec.count);
      showToast(`Crafted ${getEntryName(rec.output)}!`);
      renderCraftingUI();
    });

    card.appendChild(left);
    card.appendChild(craftBtn);
    recipeListEl.appendChild(card);
  }
}

function setCraftingOpen(open) {
  isCraftingOpen = open;
  craftingModal.classList.toggle('hidden', !open);
  if (open) {
    isMiningHeld = false;
    miningProgress = 0;
    miningBarWrap.classList.add('hidden');
    if (document.pointerLockElement === canvas && document.exitPointerLock) {
      document.exitPointerLock();
    }
    renderCraftingUI();
  }
}

btnCraftToggle.addEventListener('click', (e) => {
  e.stopPropagation();
  setCraftingOpen(!isCraftingOpen);
});

btnCloseCraft.addEventListener('click', () => setCraftingOpen(false));
craftingModal.addEventListener('click', (e) => {
  if (e.target === craftingModal) setCraftingOpen(false);
});

// ============================================================================
// 9. LOCALSTORAGE WORLD SAVING & LOADING (DIFF-ONLY BLOCKS)
// ============================================================================
function saveGameToLocalStorage() {
  try {
    const diffObj = {};
    for (const [k, v] of modifiedBlocks.entries()) {
      diffObj[k] = v;
    }
    const payload = {
      modifiedBlocks: diffObj,
      inventory: Array.from(inventory.entries()),
      hotbar: hotbar,
      activeSlot,
      player: {
        x: player.pos.x,
        y: player.pos.y,
        z: player.pos.z,
        yaw: player.yaw,
        pitch: player.pitch,
        health: player.health,
        hunger: player.hunger
      },
      worldTime
    };
    localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(payload));
    showToast('World saved!');
  } catch (err) {
    showToast('Save failed (storage full)');
  }
}

function loadGameFromLocalStorage() {
  try {
    const raw = localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);

    modifiedBlocks.clear();
    torchPositions.clear();
    worldData.set(baseWorldData);

    if (data.modifiedBlocks) {
      for (const [coordKey, blockId] of Object.entries(data.modifiedBlocks)) {
        const [x, y, z] = coordKey.split(',').map(Number);
        if (inBounds(x, y, z)) {
          worldData[idx3D(x, y, z)] = blockId;
          modifiedBlocks.set(coordKey, blockId);
          if (blockId === BLOCK_ID.TORCH) torchPositions.add(coordKey);
        }
      }
    }

    if (Array.isArray(data.inventory)) {
      inventory.clear();
      for (const [id, count] of data.inventory) {
        if (count > 0) inventory.set(Number(id), Number(count));
      }
    }
    if (Array.isArray(data.hotbar) && data.hotbar.length === 9) {
      for (let i = 0; i < 9; i++) hotbar[i] = data.hotbar[i];
    }
    if (typeof data.activeSlot === 'number') activeSlot = data.activeSlot;

    if (data.player) {
      player.pos.set(data.player.x, data.player.y, data.player.z);
      player.yaw = data.player.yaw || 0;
      player.pitch = data.player.pitch || 0;
      player.health = data.player.health ?? 20;
      player.hunger = data.player.hunger ?? 20;
    }
    if (typeof data.worldTime === 'number') {
      worldTime = data.worldTime;
    }

    buildHotbar();
    updateSurvivalHUD();
    return true;
  } catch (err) {
    return false;
  }
}

btnSaveWorld.addEventListener('click', () => saveGameToLocalStorage());
btnResetWorld.addEventListener('click', () => {
  localStorage.removeItem(SAVE_STORAGE_KEY);
  modifiedBlocks.clear();
  torchPositions.clear();
  worldData.set(baseWorldData);
  rebuildAllChunks();
  initStartingInventory();
  player.pos.set(24.5, 16, 24.5);
  player.vel.set(0, 0, 0);
  player.health = 20;
  player.hunger = 20;
  worldTime = 0.28;
  updateSurvivalHUD();
  spawnInitialMobs();
  setCraftingOpen(false);
  showToast('Fresh world generated!');
});

// ============================================================================
// 10. MOBS (PASSIVE ANIMALS & HOSTILE NIGHT MOBS) + MAGIC PROJECTILES
// ============================================================================
const mobs = [];
const projectiles = [];

function createMobMesh(type) {
  const group = new THREE.Group();

  const makeBox = (w, h, d, color, x, y, z) => {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshLambertMaterial({ color })
    );
    m.position.set(x, y, z);
    group.add(m);
    return m;
  };

  let legs = [];
  if (type === 'sheep') {
    makeBox(0.75, 0.65, 1.05, 0xf8fafc, 0, 0.68, 0); // Fluffy wool body
    makeBox(0.45, 0.45, 0.48, 0xe2e8f0, 0, 0.85, 0.65); // Head
    makeBox(0.12, 0.08, 0.05, 0x1e293b, -0.12, 0.9, 0.9);
    makeBox(0.12, 0.08, 0.05, 0x1e293b, 0.12, 0.9, 0.9);
    legs = [
      makeBox(0.18, 0.42, 0.18, 0x94a3b8, -0.22, 0.21, 0.34),
      makeBox(0.18, 0.42, 0.18, 0x94a3b8, 0.22, 0.21, 0.34),
      makeBox(0.18, 0.42, 0.18, 0x94a3b8, -0.22, 0.21, -0.34),
      makeBox(0.18, 0.42, 0.18, 0x94a3b8, 0.22, 0.21, -0.34)
    ];
  } else if (type === 'cow') {
    makeBox(0.8, 0.72, 1.15, 0x6b4423, 0, 0.72, 0); // Brown body
    makeBox(0.42, 0.35, 0.5, 0xf8fafc, 0.21, 0.85, 0.1); // White patch
    makeBox(0.48, 0.46, 0.46, 0x5c3a1d, 0, 0.92, 0.72); // Head
    makeBox(0.08, 0.16, 0.08, 0xe2e8f0, -0.22, 1.18, 0.68); // Horn
    makeBox(0.08, 0.16, 0.08, 0xe2e8f0, 0.22, 1.18, 0.68); // Horn
    legs = [
      makeBox(0.2, 0.45, 0.2, 0x4a2e16, -0.24, 0.225, 0.38),
      makeBox(0.2, 0.45, 0.2, 0x4a2e16, 0.24, 0.225, 0.38),
      makeBox(0.2, 0.45, 0.2, 0x4a2e16, -0.24, 0.225, -0.38),
      makeBox(0.2, 0.45, 0.2, 0x4a2e16, 0.24, 0.225, -0.38)
    ];
  } else if (type === 'zombie') {
    makeBox(0.56, 0.72, 0.32, 0x2563eb, 0, 1.05, 0); // Tunic
    makeBox(0.46, 0.46, 0.46, 0x4d7c0f, 0, 1.64, 0); // Green head
    makeBox(0.18, 0.18, 0.65, 0x4d7c0f, -0.38, 1.24, 0.28); // Left arm
    makeBox(0.18, 0.18, 0.65, 0x4d7c0f, 0.38, 1.24, 0.28); // Right arm
    legs = [
      makeBox(0.22, 0.68, 0.24, 0x1e3a8a, -0.15, 0.34, 0),
      makeBox(0.22, 0.68, 0.24, 0x1e3a8a, 0.15, 0.34, 0)
    ];
  } else if (type === 'skeleton') {
    makeBox(0.48, 0.72, 0.26, 0xe2e8f0, 0, 1.05, 0); // Ribcage
    makeBox(0.44, 0.44, 0.44, 0xf1f5f9, 0, 1.63, 0); // Skull
    makeBox(0.1, 0.08, 0.04, 0x0f172a, -0.11, 1.66, 0.22); // Eye
    makeBox(0.1, 0.08, 0.04, 0x0f172a, 0.11, 1.66, 0.22); // Eye
    makeBox(0.14, 0.14, 0.62, 0xe2e8f0, 0.34, 1.22, 0.26); // Bow arm
    makeBox(0.08, 0.75, 0.08, 0x78502b, 0.34, 1.22, 0.58); // Bow
    legs = [
      makeBox(0.16, 0.68, 0.16, 0xe2e8f0, -0.14, 0.34, 0),
      makeBox(0.16, 0.68, 0.16, 0xe2e8f0, 0.14, 0.34, 0)
    ];
  }

  scene.add(group);
  return { group, legs };
}

function findSurfaceY(x, z) {
  for (let y = WORLD_Y - 2; y >= 1; y--) {
    const b = getBlock(x, y, z);
    if (b !== BLOCK_ID.AIR && b !== BLOCK_ID.LEAVES && b !== BLOCK_ID.TORCH) {
      return y + 1;
    }
  }
  return 12;
}

function spawnMob(type, x, z) {
  const bx = Math.max(2, Math.min(WORLD_X - 3, Math.floor(x)));
  const bz = Math.max(2, Math.min(WORLD_Z - 3, Math.floor(z)));
  const by = findSurfaceY(bx, bz);
  if (getBlock(bx, by - 1, bz) === BLOCK_ID.WATER) return;

  const isHostile = type === 'zombie' || type === 'skeleton';
  const { group, legs } = createMobMesh(type);
  group.position.set(bx + 0.5, by, bz + 0.5);

  mobs.push({
    type,
    isHostile,
    group,
    legs,
    pos: group.position,
    vel: new THREE.Vector3(0, 0, 0),
    yaw: Math.random() * Math.PI * 2,
    hp: isHostile ? 16 : 8,
    maxHp: isHostile ? 16 : 8,
    hurtTimer: 0,
    chillTimer: 0,
    aiTimer: 1 + Math.random() * 2,
    attackCooldown: 0,
    walkPhase: Math.random() * 6
  });
}

function spawnInitialMobs() {
  while (mobs.length > 0) {
    const m = mobs.pop();
    scene.remove(m.group);
  }
  const passiveSpots = [
    ['sheep', 14, 16], ['sheep', 31, 18], ['sheep', 20, 34],
    ['cow', 16, 30], ['cow', 34, 29], ['cow', 28, 12]
  ];
  for (const [type, x, z] of passiveSpots) {
    spawnMob(type, x, z);
  }
}

function setMobTint(mob, hexColor) {
  mob.group.traverse((child) => {
    if (child.isMesh && child.material) {
      child.material.emissive.setHex(hexColor);
    }
  });
}

function damageMob(mob, amount, knockDir, applyChill = false) {
  mob.hp -= amount;
  mob.hurtTimer = 0.28;
  if (applyChill) mob.chillTimer = 4.5;
  setMobTint(mob, 0xaa1111);

  if (knockDir) {
    mob.vel.x = knockDir.x * 6.5;
    mob.vel.z = knockDir.z * 6.5;
    mob.vel.y = 4.5;
  }

  if (mob.hp <= 0) {
    if (mob.type === 'sheep') {
      addItem(ITEM_ID.WOOL, 1);
      addItem(ITEM_ID.RAW_MEAT, 1);
      showToast('+1 Soft Wool, +1 Raw Meat');
    } else if (mob.type === 'cow') {
      addItem(ITEM_ID.RAW_MEAT, 2);
      showToast('+2 Raw Meat');
    } else if (mob.type === 'zombie') {
      addItem(ITEM_ID.IRON_INGOT, 1);
      showToast('Zombie defeated! +1 Iron Ingot');
    } else if (mob.type === 'skeleton') {
      addItem(ITEM_ID.COAL, 2);
      showToast('Skeleton defeated! +2 Coal');
    }
    scene.remove(mob.group);
    const idx = mobs.indexOf(mob);
    if (idx !== -1) mobs.splice(idx, 1);
  }
}

function fireElementalStaff(element) {
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);

  const isFire = element === 'fire';
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 8, 8),
    new THREE.MeshBasicMaterial({ color: isFire ? 0xff6b00 : 0x38bdf8 })
  );
  mesh.position.copy(camera.position).addScaledVector(dir, 0.7);
  scene.add(mesh);

  const light = new THREE.PointLight(isFire ? 0xff7722 : 0x38bdf8, isFire ? 2.4 : 1.5, 10);
  light.position.copy(mesh.position);
  scene.add(light);

  projectiles.push({
    element,
    mesh,
    light,
    pos: mesh.position,
    vel: dir.multiplyScalar(isFire ? 18 : 20),
    life: 2.2
  });
}

function updateProjectiles(dt) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.life -= dt;
    p.pos.addScaledVector(p.vel, dt);
    p.light.position.copy(p.pos);

    const bx = Math.floor(p.pos.x);
    const by = Math.floor(p.pos.y);
    const bz = Math.floor(p.pos.z);

    // Frost staff freezes water blocks along flight & impact!
    if (p.element === 'frost') {
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          for (let dz = -1; dz <= 1; dz++) {
            if (getBlock(bx + dx, by + dy, bz + dz) === BLOCK_ID.WATER) {
              setBlock(bx + dx, by + dy, bz + dz, BLOCK_ID.ICE);
            }
          }
        }
      }
    }

    let hit = p.life <= 0;
    const hitBlock = getBlock(bx, by, bz);
    if (hitBlock !== BLOCK_ID.AIR && hitBlock !== BLOCK_ID.WATER && hitBlock !== BLOCK_ID.TORCH) {
      hit = true;
    }

    // Check collision with mobs
    for (const mob of mobs) {
      const mobCenter = new THREE.Vector3(mob.pos.x, mob.pos.y + 0.85, mob.pos.z);
      if (mobCenter.distanceTo(p.pos) < 1.1) {
        const knock = p.vel.clone().setY(0).normalize();
        if (p.element === 'fire') {
          damageMob(mob, 11, knock, false);
        } else {
          damageMob(mob, 7, knock, true);
        }
        hit = true;
        break;
      }
    }

    if (hit) {
      scene.remove(p.mesh);
      scene.remove(p.light);
      p.mesh.geometry.dispose();
      p.mesh.material.dispose();
      projectiles.splice(i, 1);
    }
  }
}

function updateMobs(dt, isNight) {
  // Spawn passive mobs during day, hostile mobs at night
  if (Math.random() < dt * 0.35) {
    const passiveCount = mobs.filter((m) => !m.isHostile).length;
    const hostileCount = mobs.filter((m) => m.isHostile).length;

    const angle = Math.random() * Math.PI * 2;
    const dist = 12 + Math.random() * 14;
    const sx = player.pos.x + Math.cos(angle) * dist;
    const sz = player.pos.z + Math.sin(angle) * dist;

    if (!isNight && passiveCount < 7) {
      spawnMob(Math.random() < 0.5 ? 'sheep' : 'cow', sx, sz);
    } else if (isNight && hostileCount < 6) {
      // Avoid spawning right on top of lit torches
      let nearTorch = false;
      for (const tKey of torchPositions) {
        const [tx, , tz] = tKey.split(',').map(Number);
        if (Math.hypot(tx - sx, tz - sz) < 7) {
          nearTorch = true;
          break;
        }
      }
      if (!nearTorch) {
        spawnMob(Math.random() < 0.55 ? 'zombie' : 'skeleton', sx, sz);
      }
    }
  }

  for (let i = mobs.length - 1; i >= 0; i--) {
    const m = mobs[i];

    // Burn hostile mobs gently at dawn
    if (m.isHostile && !isNight && Math.random() < dt * 0.5) {
      damageMob(m, 3, null, false);
      if (m.hp <= 0) continue;
    }

    if (m.hurtTimer > 0) {
      m.hurtTimer -= dt;
      if (m.hurtTimer <= 0) {
        setMobTint(m, m.chillTimer > 0 ? 0x1d4ed8 : 0x000000);
      }
    }
    if (m.chillTimer > 0) {
      m.chillTimer -= dt;
      if (m.chillTimer <= 0 && m.hurtTimer <= 0) {
        setMobTint(m, 0x000000);
      }
    }
    if (m.attackCooldown > 0) m.attackCooldown -= dt;

    const toPlayerX = player.pos.x - m.pos.x;
    const toPlayerZ = player.pos.z - m.pos.z;
    const distToPlayer = Math.hypot(toPlayerX, toPlayerZ);

    let speed = m.isHostile ? (m.type === 'skeleton' ? 2.6 : 2.9) : 1.4;
    if (m.chillTimer > 0) speed *= 0.42;

    if (m.isHostile && distToPlayer < 22) {
      m.yaw = Math.atan2(toPlayerX, toPlayerZ);
      if (distToPlayer > 1.25) {
        m.vel.x += (Math.sin(m.yaw) * speed - m.vel.x) * Math.min(1, dt * 8);
        m.vel.z += (Math.cos(m.yaw) * speed - m.vel.z) * Math.min(1, dt * 8);
      } else if (m.attackCooldown <= 0) {
        m.attackCooldown = 1.25;
        damagePlayer(m.type === 'skeleton' ? 3 : 2);
      }
    } else {
      m.aiTimer -= dt;
      if (m.aiTimer <= 0) {
        m.aiTimer = 2 + Math.random() * 3;
        m.yaw = Math.random() * Math.PI * 2;
      }
      const moving = m.aiTimer > 1.0;
      const targetVx = moving ? Math.sin(m.yaw) * speed : 0;
      const targetVz = moving ? Math.cos(m.yaw) * speed : 0;
      m.vel.x += (targetVx - m.vel.x) * Math.min(1, dt * 6);
      m.vel.z += (targetVz - m.vel.z) * Math.min(1, dt * 6);
    }

    // Gravity & simple voxel obstacle step/jump
    m.vel.y -= GRAVITY * dt;

    const nextX = Math.max(1.5, Math.min(WORLD_X - 1.5, m.pos.x + m.vel.x * dt));
    const nextZ = Math.max(1.5, Math.min(WORLD_Z - 1.5, m.pos.z + m.vel.z * dt));
    const footY = Math.floor(m.pos.y + 0.1);

    const blockedAhead =
      getBlock(Math.floor(nextX), footY, Math.floor(nextZ)) !== BLOCK_ID.AIR &&
      getBlock(Math.floor(nextX), footY, Math.floor(nextZ)) !== BLOCK_ID.WATER &&
      getBlock(Math.floor(nextX), footY, Math.floor(nextZ)) !== BLOCK_ID.TORCH;

    if (blockedAhead) {
      const aboveClear =
        getBlock(Math.floor(nextX), footY + 1, Math.floor(nextZ)) === BLOCK_ID.AIR &&
        getBlock(Math.floor(nextX), footY + 2, Math.floor(nextZ)) === BLOCK_ID.AIR;
      if (aboveClear && m.vel.y <= 0.1) {
        m.vel.y = 7.4;
      }
    } else {
      m.pos.x = nextX;
      m.pos.z = nextZ;
    }

    const nextY = m.pos.y + m.vel.y * dt;
    const groundBlock = getBlock(Math.floor(m.pos.x), Math.floor(nextY), Math.floor(m.pos.z));
    if (groundBlock !== BLOCK_ID.AIR && groundBlock !== BLOCK_ID.TORCH && m.vel.y <= 0) {
      m.pos.y = Math.floor(nextY) + 1;
      m.vel.y = 0;
    } else {
      m.pos.y = Math.max(1, nextY);
    }

    m.group.rotation.y = m.yaw;

    // Leg swing animation
    const horizSpeed = Math.hypot(m.vel.x, m.vel.z);
    if (horizSpeed > 0.25) {
      m.walkPhase += dt * horizSpeed * 3.5;
      const swing = Math.sin(m.walkPhase) * 0.55;
      if (m.legs[0]) m.legs[0].rotation.x = swing;
      if (m.legs[1]) m.legs[1].rotation.x = -swing;
      if (m.legs[2]) m.legs[2].rotation.x = -swing;
      if (m.legs[3]) m.legs[3].rotation.x = swing;
    } else {
      for (const leg of m.legs) leg.rotation.x = 0;
    }
  }
}

// ============================================================================
// 11. RAYCASTING, PROGRESSIVE TOOL MINING & BLOCK/ITEM ACTIONS
// ============================================================================
const raycaster = new THREE.Raycaster();
const centerNDC = new THREE.Vector2(0, 0);

let isMiningHeld = false;
let miningProgress = 0;
let miningTargetKey = '';

function getTargetBlockHit() {
  const validMeshes = chunkOpaqueMeshes.filter(Boolean);
  if (validMeshes.length === 0) return null;

  raycaster.setFromCamera(centerNDC, camera);
  raycaster.far = REACH_DIST;
  const hits = raycaster.intersectObjects(validMeshes, false);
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

function getTargetMobHit() {
  if (mobs.length === 0) return null;
  raycaster.setFromCamera(centerNDC, camera);
  raycaster.far = 4.2;

  let closestMob = null;
  let closestDist = 4.2;
  for (const mob of mobs) {
    const hits = raycaster.intersectObjects(mob.group.children, false);
    if (hits.length > 0 && hits[0].distance < closestDist) {
      closestDist = hits[0].distance;
      closestMob = mob;
    }
  }
  return closestMob;
}

function tryAttackMob() {
  const mob = getTargetMobHit();
  if (!mob) return false;

  const heldId = hotbar[activeSlot];
  const itemDef = heldId ? ITEM_DEFS[heldId] : null;
  const dmg = itemDef && itemDef.damage ? itemDef.damage : 2;
  const knock = new THREE.Vector3();
  camera.getWorldDirection(knock);
  knock.y = 0;
  knock.normalize();

  damageMob(mob, dmg, knock, false);
  return true;
}

function getMiningSpeedMultiplier(blockDef) {
  const heldId = hotbar[activeSlot];
  const itemDef = heldId ? ITEM_DEFS[heldId] : null;
  if (!itemDef || itemDef.type !== 'tool') return 1.0;

  if (itemDef.toolType === 'pickaxe' && blockDef.category === 'stone') {
    return itemDef.speedMult;
  }
  if (itemDef.toolType === 'axe' && blockDef.category === 'wood') {
    return itemDef.speedMult;
  }
  return 1.2;
}

function updateMining(dt) {
  if (!isMiningHeld || isCraftingOpen) {
    miningProgress = 0;
    miningTargetKey = '';
    miningBarWrap.classList.add('hidden');
    return;
  }

  const target = getTargetBlockHit();
  if (!target) {
    miningProgress = 0;
    miningTargetKey = '';
    miningBarWrap.classList.add('hidden');
    return;
  }

  const { x, y, z } = target.breakPos;
  const blockId = getBlock(x, y, z);
  const blockDef = BLOCK_DEFS[blockId];
  if (!blockDef || blockDef.hardness === Infinity) {
    miningBarWrap.classList.add('hidden');
    return;
  }

  const key = `${x},${y},${z}`;
  if (key !== miningTargetKey) {
    miningTargetKey = key;
    miningProgress = 0;
  }

  const mult = getMiningSpeedMultiplier(blockDef);
  miningProgress += (dt * mult) / blockDef.hardness;

  miningBarWrap.classList.remove('hidden');
  miningBarFill.style.width = `${Math.min(100, miningProgress * 100)}%`;

  if (miningProgress >= 1.0) {
    miningProgress = 0;
    miningTargetKey = '';
    miningBarWrap.classList.add('hidden');

    setBlock(x, y, z, BLOCK_ID.AIR);
    if (blockDef.drop) {
      addItem(blockDef.drop, 1);
    } else if (blockId === BLOCK_ID.LEAVES && Math.random() < 0.25) {
      addItem(ITEM_ID.APPLE, 1);
      showToast('Found a Wild Apple!');
    }
  }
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

function useOrPlaceHeldItem() {
  if (isCraftingOpen) return;
  const heldId = hotbar[activeSlot];
  if (!heldId || getItemCount(heldId) <= 0) return;

  // 1. Elemental Magic Staves
  const itemDef = ITEM_DEFS[heldId];
  if (itemDef && itemDef.type === 'staff') {
    fireElementalStaff(itemDef.element);
    return;
  }

  // 2. Consumable Food
  if (itemDef && itemDef.type === 'food') {
    if (player.hunger < player.maxHunger || player.health < player.maxHealth) {
      removeItem(heldId, 1);
      player.hunger = Math.min(player.maxHunger, player.hunger + itemDef.hunger);
      healPlayer(itemDef.heal);
      showToast(`Ate ${itemDef.name} (+${itemDef.hunger} Hunger)`);
    } else {
      showToast('Already full!');
    }
    return;
  }

  // 3. Placeable Block or Torch
  if (isBlockId(heldId)) {
    const target = getTargetBlockHit();
    if (!target) return;
    const { x, y, z } = target.placePos;
    if (!inBounds(x, y, z)) return;

    const existing = getBlock(x, y, z);
    if (existing !== BLOCK_ID.AIR && existing !== BLOCK_ID.WATER) return;
    if (heldId !== BLOCK_ID.TORCH && blockOverlapsPlayer(x, y, z)) return;

    if (removeItem(heldId, 1)) {
      setBlock(x, y, z, heldId);
    }
  }
}

// ============================================================================
// 12. DAY/NIGHT CYCLE & DYNAMIC TORCH LIGHTING
// ============================================================================
let worldTime = 0.28; // Start at crisp morning (0.25 = sunrise, 0.5 = noon, 0.75 = sunset)
let statusUpdateAccum = 0;

const daySky = new THREE.Color(0x87ceeb);
const sunsetSky = new THREE.Color(0xf97316);
const nightSky = new THREE.Color(0x0b1021);

function updateDayNightAndLights(dt) {
  worldTime = (worldTime + dt / DAY_LENGTH_SECONDS) % 1.0;

  // Sun elevation: +1 at noon (0.5), -1 at midnight (0.0 / 1.0)
  const sunAngle = (worldTime - 0.25) * Math.PI * 2;
  const sunHeight = Math.sin(sunAngle);
  const daylight = THREE.MathUtils.clamp((sunHeight + 0.25) / 1.25, 0, 1);

  if (sunHeight > 0) {
    skyColor.lerpColors(sunsetSky, daySky, Math.min(1, sunHeight * 3));
  } else {
    skyColor.lerpColors(sunsetSky, nightSky, Math.min(1, -sunHeight * 3));
  }

  scene.background.copy(skyColor);
  scene.fog.color.copy(skyColor);

  hemiLight.intensity = 0.16 + daylight * 0.78;
  sunLight.intensity = 0.08 + daylight * 0.82;
  sunLight.position.set(
    24 + Math.cos(sunAngle) * 35,
    12 + Math.max(4, sunHeight * 42),
    24 + Math.sin(sunAngle) * 20
  );

  // Update nearest 6 Torch / Held Torch PointLights
  const lightSources = [];
  const heldId = hotbar[activeSlot];
  if (heldId === BLOCK_ID.TORCH || heldId === ITEM_ID.FIRE_STAFF) {
    lightSources.push({
      x: player.pos.x,
      y: player.pos.y + 1.4,
      z: player.pos.z,
      distSq: 0,
      intensity: heldId === BLOCK_ID.TORCH ? 1.8 : 1.2
    });
  }

  for (const key of torchPositions) {
    const [tx, ty, tz] = key.split(',').map(Number);
    const dx = tx + 0.5 - player.pos.x;
    const dy = ty + 0.5 - player.pos.y;
    const dz = tz + 0.5 - player.pos.z;
    const distSq = dx * dx + dy * dy + dz * dz;
    if (distSq < 28 * 28) {
      lightSources.push({ x: tx + 0.5, y: ty + 0.65, z: tz + 0.5, distSq, intensity: 2.3 });
    }
  }

  lightSources.sort((a, b) => a.distSq - b.distSq);

  const flicker = 0.94 + Math.sin(performance.now() * 0.014) * 0.06;
  for (let i = 0; i < torchLightPool.length; i++) {
    const pl = torchLightPool[i];
    if (i < lightSources.length) {
      const src = lightSources[i];
      pl.visible = true;
      pl.position.set(src.x, src.y, src.z);
      pl.intensity = src.intensity * flicker;
    } else {
      pl.visible = false;
      pl.intensity = 0;
    }
  }

  // Update top HUD status badge twice per second
  statusUpdateAccum += dt;
  if (statusUpdateAccum >= 0.4) {
    statusUpdateAccum = 0;
    const totalMinutes = Math.floor(worldTime * 24 * 60);
    const hh = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
    const mm = String(totalMinutes % 60).padStart(2, '0');
    const biome = getBiomeAt(Math.floor(player.pos.x), Math.floor(player.pos.z));
    const phase = sunHeight < -0.1 ? 'Night' : 'Day';
    statusPill.textContent = `${phase} • ${hh}:${mm} • ${biome}`;
  }

  return sunHeight < -0.1;
}

// ============================================================================
// 13. DUAL-INPUT CONTROLS (DESKTOP KEYBOARD/MOUSE + ANDROID TOUCH)
// ============================================================================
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
  if (e.code === 'KeyE') {
    e.preventDefault();
    setCraftingOpen(!isCraftingOpen);
    return;
  }

  if (isCraftingOpen) return;

  keys[e.code] = true;

  if (e.code === 'KeyF') {
    useOrPlaceHeldItem();
  }

  if (e.code.startsWith('Digit')) {
    const num = Number(e.code.slice(5));
    if (num >= 1 && num <= 9) {
      selectHotbarSlot(num - 1);
    }
  }
});

window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

// Desktop Pointer Lock & Mouse Controls
canvas.addEventListener('click', () => {
  if (isCraftingOpen) return;
  if (document.pointerLockElement !== canvas && canvas.requestPointerLock) {
    canvas.requestPointerLock();
  }
});

window.addEventListener('mousemove', (e) => {
  if (isCraftingOpen || document.pointerLockElement !== canvas) return;
  const sensitivity = 0.0022;
  player.yaw -= e.movementX * sensitivity;
  player.pitch = Math.max(-Math.PI / 2 + 0.01, Math.min(Math.PI / 2 - 0.01, player.pitch - e.movementY * sensitivity));
});

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
});

canvas.addEventListener('mousedown', (e) => {
  if (isCraftingOpen || document.pointerLockElement !== canvas) return;
  if (e.button === 0) {
    if (!tryAttackMob()) {
      isMiningHeld = true;
    }
  } else if (e.button === 2) {
    e.preventDefault();
    useOrPlaceHeldItem();
  }
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 0) {
    isMiningHeld = false;
  }
});

// Auto-reveal Touch UI on first screen touch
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

// Drag-to-Look on Canvas
let lookTouchId = null;
let lastLookX = 0;
let lastLookY = 0;

canvas.addEventListener('touchstart', (e) => {
  if (isCraftingOpen) return;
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
  if (isCraftingOpen) return;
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

// Mobile Action Buttons (Jump, Mine/Hit hold, Place/Use)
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
  if (!tryAttackMob()) {
    isMiningHeld = true;
  }
}, { passive: false });

const releaseBreak = () => {
  isMiningHeld = false;
  btnBreak.classList.remove('pressed');
};
btnBreak.addEventListener('touchend', releaseBreak);
btnBreak.addEventListener('touchcancel', releaseBreak);

btnPlace.addEventListener('touchstart', (e) => {
  e.preventDefault();
  e.stopPropagation();
  btnPlace.classList.add('pressed');
  useOrPlaceHeldItem();
}, { passive: false });
btnPlace.addEventListener('touchend', () => btnPlace.classList.remove('pressed'));
btnPlace.addEventListener('touchcancel', () => btnPlace.classList.remove('pressed'));

// ============================================================================
// 14. PLAYER PHYSICS, COLLISION & SURVIVAL TICK
// ============================================================================
function isSolidBlock(b) {
  return b !== BLOCK_ID.AIR && b !== BLOCK_ID.WATER && b !== BLOCK_ID.TORCH;
}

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
        if (isSolidBlock(getBlock(x, y, z))) return true;
      }
    }
  }
  return false;
}

function updatePlayer(dt) {
  if (player.hurtFlash > 0) {
    player.hurtFlash = Math.max(0, player.hurtFlash - dt);
    if (player.hurtFlash === 0) damageVignette.style.opacity = '0';
  }

  // Hunger & Natural Health Regeneration
  const isMoving =
    keys['KeyW'] || keys['KeyS'] || keys['KeyA'] || keys['KeyD'] ||
    Math.hypot(joyInput.x, joyInput.y) > 0.1;

  player.hungerTimer += dt * (isMoving ? 1.5 : 0.7);
  if (player.hungerTimer >= 18) {
    player.hungerTimer = 0;
    if (player.hunger > 0) {
      player.hunger = Math.max(0, player.hunger - 1);
      updateSurvivalHUD();
    } else {
      damagePlayer(1);
    }
  }

  if (player.hunger >= 16 && player.health < player.maxHealth) {
    player.regenTimer += dt;
    if (player.regenTimer >= 4.0) {
      player.regenTimer = 0;
      healPlayer(1);
    }
  }

  let forwardInput = 0;
  let rightInput = 0;

  if (!isCraftingOpen) {
    if (keys['KeyW'] || keys['ArrowUp']) forwardInput += 1;
    if (keys['KeyS'] || keys['ArrowDown']) forwardInput -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) rightInput += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) rightInput -= 1;

    forwardInput -= joyInput.y;
    rightInput += joyInput.x;
  }

  const inputLen = Math.hypot(forwardInput, rightInput);
  if (inputLen > 1) {
    forwardInput /= inputLen;
    rightInput /= inputLen;
  }

  const feetBlock = getBlock(Math.floor(player.pos.x), Math.floor(player.pos.y + 0.3), Math.floor(player.pos.z));
  player.inWater = feetBlock === BLOCK_ID.WATER;

  const speed = player.inWater ? WATER_SPEED : MOVE_SPEED;
  const sinYaw = Math.sin(player.yaw);
  const cosYaw = Math.cos(player.yaw);

  const moveX = (-sinYaw * forwardInput + cosYaw * rightInput) * speed;
  const moveZ = (-cosYaw * forwardInput - sinYaw * rightInput) * speed;

  const nextX = player.pos.x + moveX * dt;
  if (nextX >= PLAYER_RADIUS && nextX <= WORLD_X - PLAYER_RADIUS && !collidesAt(nextX, player.pos.y, player.pos.z)) {
    player.pos.x = nextX;
  }

  const nextZ = player.pos.z + moveZ * dt;
  if (nextZ >= PLAYER_RADIUS && nextZ <= WORLD_Z - PLAYER_RADIUS && !collidesAt(player.pos.x, player.pos.y, nextZ)) {
    player.pos.z = nextZ;
  }

  const jumpPressed = !isCraftingOpen && (keys['Space'] || touchJumpHeld);
  if (player.inWater) {
    player.vel.y = jumpPressed ? 4.4 : Math.max(-2.2, player.vel.y - GRAVITY * 0.35 * dt);
  } else {
    if (jumpPressed && player.onGround) {
      player.vel.y = JUMP_SPEED;
      player.onGround = false;
    }
    player.vel.y -= GRAVITY * dt;
  }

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

  if (player.pos.y < -8) {
    player.pos.set(24.5, 18, 24.5);
    player.vel.set(0, 0, 0);
  }

  camera.position.set(player.pos.x, player.pos.y + EYE_HEIGHT, player.pos.z);
  camera.rotation.y = player.yaw;
  camera.rotation.x = player.pitch;

  const target = getTargetBlockHit();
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

// ============================================================================
// 15. RESIZE & MAIN 60 FPS GAME LOOP
// ============================================================================
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

window.addEventListener('beforeunload', () => {
  saveGameToLocalStorage();
});

let lastFrameTime = performance.now();

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastFrameTime) / 1000, 0.05);
  lastFrameTime = now;

  const isNight = updateDayNightAndLights(dt);
  updatePlayer(dt);
  updateMining(dt);
  updateProjectiles(dt);
  updateMobs(dt, isNight);
  flushDirtyChunks();

  renderer.render(scene, camera);
}

// Initialize World, Save State, Entities & Start Loop
initTextureAtlas();
generateBaseWorld();
const loadedExistingSave = loadGameFromLocalStorage();
if (!loadedExistingSave) {
  initStartingInventory();
  player.pos.set(24.5, findSurfaceY(24, 24) + 1, 24.5);
}
rebuildAllChunks();
updateSurvivalHUD();
spawnInitialMobs();
requestAnimationFrame(animate);
