import * as THREE from 'three';
import {
  BLOCK_ID, CHUNK_SIZE, CHUNK_LAYER, WORLD_HEIGHT, SEA_LEVEL, GENERATOR_VERSION,
  VoxelWorld, normalizeSeed, randomSeed, chunkCoord, chunkKey, localIndex,
  isSolidBlock, castVoxelRay, canMeleeAttack, freezeSurface
} from './world.js';
import { SAVE_KEY, LEGACY_SAVE_KEY, FIRST_MORNING, emptyGuide, encodeSave, parseSave } from './save.js';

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
    torch: 'torch.png',
    bedrock: 'bedrock.png',
    pine_leaves: 'pine_leaves.png',
    cactus: 'cactus.png'
  }
};

const coarsePointer = window.matchMedia('(pointer: coarse)');
const VIEW_RADIUS = coarsePointer.matches ? 3 : 4;
const VIEW_DISTANCE = VIEW_RADIUS * CHUNK_SIZE - 2;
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

// ============================================================================
// 2. BLOCK & ITEM REGISTRY
// ============================================================================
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
  },
  [BLOCK_ID.BEDROCK]: {
    name: 'Bedrock', hardness: Infinity, category: 'stone', drop: null,
    tiles: ['bedrock', 'bedrock', 'bedrock']
  },
  [BLOCK_ID.PINE_LEAVES]: {
    name: 'Pine Needles', hardness: 0.2, category: 'foliage', drop: null,
    tiles: ['pine_leaves', 'pine_leaves', 'pine_leaves']
  },
  [BLOCK_ID.CACTUS]: {
    name: 'Cactus', hardness: 0.5, category: 'foliage', drop: BLOCK_ID.CACTUS,
    tiles: ['cactus', 'cactus', 'cactus']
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
const dayTimeEl = document.getElementById('day-time');
const biomeNameEl = document.getElementById('biome-name');
const headingEl = document.getElementById('heading');
const hudHintEl = document.getElementById('hud-hint');
const guideToggle = document.getElementById('guide-toggle');
const guideBody = document.getElementById('guide-body');
const guideTitle = document.getElementById('guide-title');
const guideCount = document.getElementById('guide-count');
const objectiveList = document.getElementById('objective-list');
const guideTip = document.getElementById('guide-tip');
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
const craftFeedback = document.getElementById('craft-feedback');
const worldModal = document.getElementById('world-modal');
const worldForm = document.getElementById('world-form');
const worldInput = document.getElementById('world-seed');
const worldMessage = document.getElementById('world-message');
const worldConfirm = document.getElementById('world-confirm');
const confirmDescription = document.getElementById('confirm-description');
const btnConfirmWorld = document.getElementById('btn-confirm-world-change');
const btnRestoreWorld = document.getElementById('btn-restore-world');
const currentSeedEl = document.getElementById('current-seed');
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
renderer.setPixelRatio(Math.min(window.devicePixelRatio, coarsePointer.matches ? 1.25 : 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
const skyColor = new THREE.Color(0x87ceeb);
scene.background = skyColor;
scene.fog = new THREE.Fog(0x87ceeb, VIEW_DISTANCE * 0.49, VIEW_DISTANCE);

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.045, VIEW_DISTANCE + 12);
camera.rotation.order = 'YXZ';

const hemiLight = new THREE.HemisphereLight(0xffffff, 0x5c6450, 0.9);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff5e0, 0.8);
scene.add(sunLight, sunLight.target);
const grottoLight = new THREE.PointLight(0x4cd7ff, 26, 16, 1.7);
grottoLight.visible = false;
scene.add(grottoLight);

// Limit the number of per-pixel dynamic lights on all devices.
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
    case 'pine_leaves':
      fillBase('#285f49', '#1c4838', '#3e7b5a', 0.3);
      break;
    case 'cactus':
      fillBase('#588b3c', '#446f30', '#85ae51', 0.2);
      ctx.fillStyle = '#d3d7a0';
      for (let x = 2; x < 16; x += 4) for (let y = 1 + x % 3; y < 16; y += 5) ctx.fillRect(ox + x, oy + y, 1, 1);
      break;
    case 'bedrock':
      fillBase('#3a4049', '#293039', '#525963', 0.31);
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
// 6. STREAMED VOXEL CHUNKS & FACE-CULLED MESHES
// ============================================================================
let world;
let windowCX = NaN, windowCZ = NaN;
const chunkMeshes = new Map();
const wantedChunks = new Map();
const queuedChunks = new Map();
const dirtyChunks = new Map();
let torchCacheDirty = true;
let nearbyTorches = [];

const getBlock = (x, y, z) => world.getBlock(x, y, z);

function setBlock(x, y, z, id) {
  const old = getBlock(x, y, z);
  if (!world.setBlock(x, y, z, id)) return false;
  const cx = chunkCoord(x), cz = chunkCoord(z);
  const lx = x - cx * CHUNK_SIZE, lz = z - cz * CHUNK_SIZE;
  const mark = (a, b) => {
    const key = chunkKey(a, b);
    if (chunkMeshes.has(key)) dirtyChunks.set(key, [a, b]);
  };
  mark(cx, cz);
  if (lx === 0) mark(cx - 1, cz);
  if (lx === CHUNK_SIZE - 1) mark(cx + 1, cz);
  if (lz === 0) mark(cx, cz - 1);
  if (lz === CHUNK_SIZE - 1) mark(cx, cz + 1);
  if (old === BLOCK_ID.TORCH || id === BLOCK_ID.TORCH) torchCacheDirty = true;
  return true;
}

function refreshNearbyTorches() {
  if (!torchCacheDirty) return;
  torchCacheDirty = false;
  nearbyTorches = [];
  for (const [key, [cx, cz]] of wantedChunks) {
    const edits = world.edits.get(key);
    if (!edits) continue;
    for (const [i, id] of edits) {
      if (id !== BLOCK_ID.TORCH) continue;
      const y = Math.floor(i / CHUNK_LAYER), horizontal = i % CHUNK_LAYER;
      nearbyTorches.push({ x: cx * CHUNK_SIZE + horizontal % CHUNK_SIZE + 0.5, y: y + 0.6,
        z: cz * CHUNK_SIZE + Math.floor(horizontal / CHUNK_SIZE) + 0.5 });
    }
  }
}

const FACES = [
  { dir: [0, 1, 0], tileIndex: 0, corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { dir: [0, -1, 0], tileIndex: 2, corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { dir: [1, 0, 0], tileIndex: 1, corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
  { dir: [-1, 0, 0], tileIndex: 1, corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
  { dir: [0, 0, 1], tileIndex: 1, corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { dir: [0, 0, -1], tileIndex: 1, corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] }
];

function buildChunkMesh(cx, cz) {
  const key = chunkKey(cx, cz);
  const { voxels } = world.getChunk(cx, cz);
  const east = world.getChunk(cx + 1, cz).voxels;
  const west = world.getChunk(cx - 1, cz).voxels;
  const north = world.getChunk(cx, cz - 1).voxels;
  const south = world.getChunk(cx, cz + 1).voxels;
  const opPos = [], opNorm = [], opUV = [], opIdx = [];
  const waPos = [], waNorm = [], waUV = [], waIdx = [];
  let opVerts = 0, waVerts = 0;

  for (let y = 0; y < WORLD_HEIGHT; y++) {
    for (let z = 0; z < CHUNK_SIZE; z++) {
      for (let x = 0; x < CHUNK_SIZE; x++) {
        const i = localIndex(x, y, z);
        const blockId = voxels[i];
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
        const lowered = isWater && (y === WORLD_HEIGHT - 1 || voxels[i + CHUNK_LAYER] === BLOCK_ID.AIR);

        for (let f = 0; f < 6; f++) {
          const face = FACES[f];
          let neighbor;
          switch (f) {
            case 0: neighbor = y === WORLD_HEIGHT - 1 ? BLOCK_ID.AIR : voxels[i + CHUNK_LAYER]; break;
            case 1: neighbor = y === 0 ? BLOCK_ID.BEDROCK : voxels[i - CHUNK_LAYER]; break;
            case 2: neighbor = x === CHUNK_SIZE - 1 ? east[i - (CHUNK_SIZE - 1)] : voxels[i + 1]; break;
            case 3: neighbor = x === 0 ? west[i + CHUNK_SIZE - 1] : voxels[i - 1]; break;
            case 4: neighbor = z === CHUNK_SIZE - 1 ? south[i - (CHUNK_LAYER - CHUNK_SIZE)] : voxels[i + CHUNK_SIZE]; break;
            case 5: neighbor = z === 0 ? north[i + CHUNK_LAYER - CHUNK_SIZE] : voxels[i - CHUNK_SIZE]; break;
          }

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

          if (isWater) {
            for (let c = 0; c < 4; c++) {
              const corner = face.corners[c];
              waPos.push(x + corner[0], y + corner[1] + (lowered && corner[1] === 1 ? -0.12 : 0), z + corner[2]);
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

  const addMesh = (positions, normals, uvs, indices, material, renderOrder) => {
    if (!indices.length) return null;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(cx * CHUNK_SIZE, 0, cz * CHUNK_SIZE);
    mesh.renderOrder = renderOrder;
    scene.add(mesh);
    return mesh;
  };
  disposeChunkMesh(key);
  chunkMeshes.set(key, [
    addMesh(opPos, opNorm, opUV, opIdx, opaqueWorldMaterial, 0),
    addMesh(waPos, waNorm, waUV, waIdx, waterWorldMaterial, 1)
  ]);
}

function disposeChunkMesh(key) {
  const meshes = chunkMeshes.get(key);
  if (!meshes) return;
  for (const mesh of meshes) {
    if (!mesh) continue;
    scene.remove(mesh);
    mesh.geometry.dispose();
  }
  chunkMeshes.delete(key);
}

function clearChunkWindow() {
  for (const key of chunkMeshes.keys()) disposeChunkMesh(key);
  wantedChunks.clear();
  queuedChunks.clear();
  dirtyChunks.clear();
  windowCX = windowCZ = NaN;
}

function updateChunkWindow() {
  const cx = chunkCoord(player.pos.x), cz = chunkCoord(player.pos.z);
  if (cx === windowCX && cz === windowCZ) return;
  windowCX = cx;
  windowCZ = cz;
  const order = [];
  const viewX = -Math.sin(player.yaw), viewZ = -Math.cos(player.yaw);
  for (let dz = -VIEW_RADIUS; dz <= VIEW_RADIUS; dz++) for (let dx = -VIEW_RADIUS; dx <= VIEW_RADIUS; dx++) {
    if (Math.hypot(dx, dz) > VIEW_RADIUS + 0.35) continue;
    order.push([cx + dx, cz + dz, dx * dx + dz * dz - 0.22 * (dx * viewX + dz * viewZ)]);
  }
  order.sort((a, b) => a[2] - b[2]);
  wantedChunks.clear();
  queuedChunks.clear();
  for (const [x, z] of order) {
    const key = chunkKey(x, z);
    const coords = [x, z];
    wantedChunks.set(key, coords);
    if (!chunkMeshes.has(key)) queuedChunks.set(key, coords);
  }
  for (const key of chunkMeshes.keys()) if (!wantedChunks.has(key)) {
    disposeChunkMesh(key);
    dirtyChunks.delete(key);
  }
  world.prune(cx, cz, VIEW_RADIUS + 1);
  torchCacheDirty = true;
}

function flushChunkWork(maxJobs = 3) {
  const start = performance.now();
  let jobs = 0;
  for (const queue of [dirtyChunks, queuedChunks]) {
    for (const [key, [cx, cz]] of queue) {
      queue.delete(key);
      buildChunkMesh(cx, cz);
      if (++jobs >= maxJobs || performance.now() - start > 8) return;
    }
  }
}

// Target Block Highlight Wireframe
const highlightBox = new THREE.LineSegments(
  new THREE.EdgesGeometry(new THREE.BoxGeometry(1.006, 1.006, 1.006)),
  new THREE.LineBasicMaterial({ color: 0xfcffd9, transparent: true, opacity: 0.85 })
);
highlightBox.visible = false;
scene.add(highlightBox);

// ============================================================================
// 7. PLAYER STATE, INVENTORY & HOTBAR
// ============================================================================
const player = {
  pos: new THREE.Vector3(),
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
const hotbar = new Array(9).fill(null);
const START_ITEMS = [[BLOCK_ID.WORKBENCH, 1], [BLOCK_ID.TORCH, 4], [ITEM_ID.APPLE, 4]];
const isKnownItem = (id) => Number.isInteger(id) && id !== BLOCK_ID.BEDROCK && id !== BLOCK_ID.WATER
  && (isBlockId(id) || Boolean(ITEM_DEFS[id]));
let guide = emptyGuide();
let activeSlot = 0;

function getItemCount(id) {
  return inventory.get(id) || 0;
}

function addItem(id, amount = 1, refresh = true) {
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
  if (refresh) buildHotbar();
}

function removeItem(id, amount = 1, refresh = true) {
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
  if (refresh) buildHotbar();
  return true;
}

let toastTimeout = null;
function showToast(msg) {
  if (craftingModal.open) {
    craftFeedback.textContent = msg;
    return;
  }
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
  healthText.setAttribute('aria-label', `Health: ${Math.ceil(player.health)} of ${player.maxHealth}`);
  hungerText.setAttribute('aria-label', `Hunger: ${Math.ceil(player.hunger)} of ${player.maxHunger}`);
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
    respawnAtCamp();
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
    const label = itemId ? `${getEntryName(itemId)} ×${getItemCount(itemId)}` : 'Empty';
    slotBtn.title = label;
    slotBtn.setAttribute('aria-label', `Slot ${i + 1}: ${label}`);
    slotBtn.setAttribute('aria-pressed', String(i === activeSlot));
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
    hotbarEl.appendChild(slotBtn);
  }
}

function selectHotbarSlot(slotIndex) {
  const focusWasInHotbar = hotbarEl.contains(document.activeElement);
  activeSlot = slotIndex;
  buildHotbar();
  if (focusWasInHotbar) hotbarEl.children[slotIndex].focus({ preventScroll: true });
  const id = hotbar[activeSlot];
  if (id) {
    showToast(getEntryName(id));
  }
}

// ============================================================================
// 8. CRAFTING MENU & WORKBENCH PROXIMITY
// ============================================================================
const isMenuOpen = () => craftingModal.open || worldModal.open;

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
    ? 'Workbench ready · Iron tools and staves unlocked'
    : 'Hand crafting · Carry or place a workbench for advanced recipes';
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
    craftBtn.dataset.recipe = rec.id;
    craftBtn.textContent = unlocked ? 'Craft' : 'Need Bench';
    craftBtn.disabled = !(canAfford && unlocked);

    craftBtn.addEventListener('click', () => {
      if ((rec.needsWorkbench && !hasWorkbenchAccess()) || !rec.cost.every((c) => getItemCount(c.id) >= c.count)) return;
      for (const c of rec.cost) removeItem(c.id, c.count, false);
      addItem(rec.output, rec.count);
      if (rec.output === ITEM_ID.WOOD_PICKAXE) guide.pickaxe = true;
      if (rec.output === ITEM_ID.FROST_STAFF) guide.frostStaff = true;
      renderGuide();
      showToast(`Crafted ${getEntryName(rec.output)}${rec.count > 1 ? ` ×${rec.count}` : ''}.`);
      renderCraftingUI();
      const nextButton = recipeListEl.querySelector(`[data-recipe="${rec.id}"]`);
      (nextButton && !nextButton.disabled ? nextButton : btnCloseCraft).focus({ preventScroll: true });
    });

    card.appendChild(left);
    card.appendChild(craftBtn);
    recipeListEl.appendChild(card);
  }
}

function setCraftingOpen(open) {
  if (!open) return craftingModal.close();
  if (craftingModal.open || worldModal.open) return;
  pauseInput();
  renderCraftingUI();
  craftFeedback.textContent = 'The world is paused while you craft.';
  craftingModal.showModal();
}

btnCraftToggle.addEventListener('click', () => setCraftingOpen(true));
btnCloseCraft.addEventListener('click', () => setCraftingOpen(false));
craftingModal.addEventListener('click', (e) => {
  if (e.target === craftingModal) setCraftingOpen(false);
});

// ============================================================================
// 9. FIRST-NIGHT GUIDE & SAFE LOCAL WORLD SAVES
// ============================================================================
const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const compass = (angle) => COMPASS[((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8];

function directionTo(target) {
  const dx = target.x + 0.5 - player.pos.x, dz = target.z + 0.5 - player.pos.z;
  const distance = Math.hypot(dx, dz);
  if (distance < 4) return 'nearby';
  return `${Math.round(distance)} m ${compass(Math.atan2(dx, -dz))}`;
}

function updateGuideTip() {
  let text;
  if (guide.logs < 2) text = touchUIVisible ? 'Aim at a trunk and hold Mine / Hit.' : 'Aim at a trunk and hold left click.';
  else if (!guide.pickaxe) text = 'Turn one log into planks, then craft a pickaxe.';
  else if (!guide.torch) text = touchUIVisible ? 'Select a torch, aim at ground and tap Place / Use.' : 'Select a torch, aim at ground and press F or right click.';
  else if (!guide.frostStaff) text = `Ore outcrop · ${directionTo(world.site.outcrop)}. Bring 2 sapphires, 2 iron and 2 logs.`;
  else if (!guide.ice) text = `Frostmere shore · ${directionTo(world.site.nearBank)}. Aim low along the lake and use the staff to freeze a trail.`;
  else if (!guide.grotto) text = `Crystal Grotto · ${directionTo(world.site.cave)}. Cross the lake and follow the blue glow.`;
  else text = 'The grotto is yours to mine. Explore beyond Frostmere to find new biomes.';
  if (guideTip.textContent !== text) guideTip.textContent = text;
}

function renderGuide() {
  const intro = !guide.pickaxe || guide.logs < 2 || !guide.torch;
  const rows = intro ? [
    [`Gather timber${guide.logs < 2 ? ` (${guide.logs}/2)` : ''}`, guide.logs >= 2],
    ['Craft a wooden pickaxe', guide.pickaxe], ['Light your camp', guide.torch]
  ] : [
    ['Craft a frost staff', guide.frostStaff], ['Freeze the lake surface', guide.ice], ['Discover the Crystal Grotto', guide.grotto]
  ];
  guideTitle.textContent = intro ? 'First night' : 'Across Frostmere';
  guideCount.textContent = `${rows.filter(([, done]) => done).length} / ${rows.length}`;
  const active = rows.findIndex(([, done]) => !done);
  objectiveList.replaceChildren(...rows.map(([label, done], i) => {
    const row = document.createElement('li');
    const marker = document.createElement('span');
    marker.className = 'quest-marker';
    marker.setAttribute('aria-hidden', 'true');
    marker.textContent = done ? '' : String(i + 1);
    if (done) row.classList.add('quest-done');
    if (i === active) row.classList.add('quest-active');
    row.append(marker, document.createTextNode(label));
    if (done) row.setAttribute('aria-label', `${label} complete`);
    return row;
  }));
  updateGuideTip();
}

guideToggle.addEventListener('click', () => {
  const expanded = guideToggle.getAttribute('aria-expanded') === 'true';
  guideToggle.setAttribute('aria-expanded', String(!expanded));
  guideBody.hidden = expanded;
});

let previousWorld = null;
let pendingWorldChange = null;
let lastSaveAt = 0;
let unreadableSave = false;
let legacySave = null;

function snapshotWorld() {
  return {
    generator: GENERATOR_VERSION, seed: world.seed, edits: world.exportEdits(),
    inventory: Array.from(inventory), hotbar: [...hotbar], activeSlot, guide: { ...guide },
    player: {
      x: player.pos.x, y: player.pos.y, z: player.pos.z, yaw: player.yaw, pitch: player.pitch,
      health: player.health, hunger: player.hunger, hungerTimer: player.hungerTimer, regenTimer: player.regenTimer
    },
    worldTime, day
  };
}

function freshWorldState(seed) {
  return {
    generator: GENERATOR_VERSION, seed, edits: [], inventory: START_ITEMS, guide: emptyGuide(),
    hotbar: Array.from({ length: 9 }, (_, i) => START_ITEMS[i]?.[0] ?? null),
    activeSlot: 0, player: null, worldTime: FIRST_MORNING, day: 1
  };
}

function saveWorld(quiet = false) {
  if (quiet && unreadableSave) return false;
  lastSaveAt = performance.now();
  try {
    localStorage.setItem(SAVE_KEY, encodeSave(snapshotWorld(), previousWorld));
    unreadableSave = false;
    if (!quiet) showToast('World saved on this device.');
    return true;
  } catch {
    if (!quiet) showToast('Could not save. Browser storage is full or unavailable.');
    return false;
  }
}

function restoreWorldState(state) {
  clearChunkWindow();
  clearProjectiles();
  clearMobs();
  world = new VoxelWorld(state.seed, state.edits);
  inventory.clear();
  for (const [id, count] of state.inventory) inventory.set(id, count);
  hotbar.splice(0, hotbar.length, ...state.hotbar);
  activeSlot = state.activeSlot;
  guide = { ...state.guide };
  worldTime = state.worldTime;
  day = state.day;
  skyExposure = skyExposureTarget = 1;
  skyCheckAccum = 1;
  player.hurtFlash = 0;
  player.onGround = false;
  player.inWater = false;
  staffCooldown = 0;
  damageVignette.style.opacity = '0';
  player.vel.set(0, 0, 0);
  player.health = state.player?.health ?? player.maxHealth;
  player.hunger = state.player?.hunger ?? player.maxHunger;
  player.hungerTimer = state.player?.hungerTimer ?? 0;
  player.regenTimer = state.player?.regenTimer ?? 0;
  if (state.player && !collidesAt(state.player.x, state.player.y, state.player.z)) {
    player.pos.set(state.player.x, state.player.y, state.player.z);
    player.yaw = state.player.yaw;
    player.pitch = state.player.pitch;
  } else {
    respawnAtCamp();
  }
  resetInput();
  updateCamera();
  updateChunkWindow();
  flushChunkWork(2);
  refreshNearbyTorches();
  placeGrottoLight();
  updateDayNightAndLights(0);
  updateStatusHUD();
  buildHotbar();
  updateSurvivalHUD();
  renderGuide();
  spawnInitialMobs();
}

function openWorldSettings() {
  if (isMenuOpen()) return;
  pauseInput();
  clearWorldConfirmation();
  currentSeedEl.textContent = world.seed;
  worldInput.value = '';
  const camp = directionTo({ x: 0, z: 0 });
  document.getElementById('world-position').textContent = `X ${Math.floor(player.pos.x)} · Y ${Math.floor(player.pos.y)} · Z ${Math.floor(player.pos.z)} · Camp ${camp}`;
  worldMessage.textContent = unreadableSave ? 'The stored save could not be read. Autosave is off; choose Save in Craft to overwrite it.' : '';
  btnRestoreWorld.disabled = !previousWorld;
  document.getElementById('btn-export-legacy').classList.toggle('hidden', !legacySave);
  worldModal.showModal();
}

function clearWorldConfirmation() {
  pendingWorldChange = null;
  worldConfirm.classList.add('hidden');
}

function confirmWorldChange(next, label, description) {
  pendingWorldChange = next;
  confirmDescription.textContent = description;
  btnConfirmWorld.textContent = label;
  worldConfirm.classList.remove('hidden');
  document.getElementById('btn-cancel-world-change').focus();
  worldMessage.textContent = '';
}

function replaceCurrentWorld() {
  if (!pendingWorldChange) return;
  const next = pendingWorldChange;
  const current = snapshotWorld();
  try {
    // Save both slots together. If the write fails, the current world stays intact.
    localStorage.setItem(SAVE_KEY, encodeSave(next, current));
  } catch {
    worldMessage.textContent = 'Could not back up this world. Your current world is unchanged.';
    return;
  }
  previousWorld = current;
  unreadableSave = false;
  lastSaveAt = performance.now();
  restoreWorldState(next);
  clearWorldConfirmation();
  worldModal.close();
  showToast(`World loaded · ${world.seed}`);
}

btnSaveWorld.addEventListener('click', () => saveWorld());
document.getElementById('btn-world-toggle').addEventListener('click', openWorldSettings);
document.getElementById('btn-close-world').addEventListener('click', () => worldModal.close());
worldModal.addEventListener('click', (e) => { if (e.target === worldModal) worldModal.close(); });
worldModal.addEventListener('close', clearWorldConfirmation);
worldForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const seed = normalizeSeed(worldInput.value) || randomSeed();
  confirmWorldChange(freshWorldState(seed), 'Create and replace', `Start “${seed}”? Your current world becomes the one restore slot.`);
});
worldInput.addEventListener('input', clearWorldConfirmation);
document.getElementById('btn-random-seed').addEventListener('click', () => {
  clearWorldConfirmation();
  worldInput.value = randomSeed();
  worldInput.focus();
});
document.getElementById('btn-reset-world').addEventListener('click', () => {
  confirmWorldChange(freshWorldState(world.seed), 'Reset this seed', 'Reset the terrain edits, inventory and progress for this seed? You can restore the current world from the backup slot.');
});
btnRestoreWorld.addEventListener('click', () => {
  if (previousWorld) confirmWorldChange(previousWorld, 'Restore world', `Restore “${previousWorld.seed}” and move the current world into the backup slot?`);
});
document.getElementById('btn-cancel-world-change').addEventListener('click', () => {
  clearWorldConfirmation();
  worldInput.focus();
});
btnConfirmWorld.addEventListener('click', replaceCurrentWorld);
document.getElementById('btn-copy-seed').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(world.seed);
    worldMessage.textContent = 'Seed copied.';
  } catch {
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(currentSeedEl);
    selection.removeAllRanges();
    selection.addRange(range);
    worldMessage.textContent = 'Seed selected. Use your device’s Copy command.';
  }
});
document.getElementById('btn-export-legacy').addEventListener('click', () => {
  if (!legacySave) return;
  const url = URL.createObjectURL(new Blob([legacySave], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'terracraft-preset-world-backup.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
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
  for (let y = WORLD_HEIGHT - 1; y >= 0; y--) {
    const id = getBlock(x, y, z);
    if (id !== BLOCK_ID.AIR && id !== BLOCK_ID.LEAVES && id !== BLOCK_ID.PINE_LEAVES && id !== BLOCK_ID.TORCH) return y + 1;
  }
  return 1;
}

function spawnMob(type, x, z) {
  const bx = Math.floor(x), bz = Math.floor(z);
  const by = findSurfaceY(bx, bz);
  const isHostile = type === 'zombie' || type === 'skeleton';
  const height = isHostile ? 1.85 : 1.3;
  if (!isSolidBlock(getBlock(bx, by - 1, bz)) || collidesAt(bx + 0.5, by, bz + 0.5, 0.24, height)) return;
  const { group, legs } = createMobMesh(type);
  group.position.set(bx + 0.5, by, bz + 0.5);
  mobs.push({
    type, isHostile, group, legs, height, pos: group.position,
    vel: new THREE.Vector3(), yaw: Math.random() * Math.PI * 2,
    hp: isHostile ? 16 : 8,
    hurtTimer: 0, chillTimer: 0, aiTimer: 1 + Math.random() * 2, attackCooldown: 0, walkPhase: Math.random() * 6
  });
}

function disposeMob(mob) {
  scene.remove(mob.group);
  mob.group.traverse((child) => {
    if (child.isMesh) {
      child.geometry.dispose();
      child.material.dispose();
    }
  });
}

function clearMobs() {
  while (mobs.length) disposeMob(mobs.pop());
}

function spawnInitialMobs() {
  for (const [i, [dx, dz]] of [[-6, 6], [10, -6], [-12, -6], [8, 13], [0, -12]].entries()) {
    spawnMob(i % 2 ? 'cow' : 'sheep', player.pos.x + dx, player.pos.z + dz);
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
    disposeMob(mob);
    const idx = mobs.indexOf(mob);
    if (idx !== -1) mobs.splice(idx, 1);
  }
}

let staffCooldown = 0;
const boltGeometry = new THREE.SphereGeometry(0.16, 8, 8);
const boltMaterials = {
  fire: new THREE.MeshBasicMaterial({ color: 0xff8e3b }),
  frost: new THREE.MeshBasicMaterial({ color: 0xa7f4ff })
};

function fireElementalStaff(element) {
  if (staffCooldown > 0) return;
  staffCooldown = 0.35;
  const dir = lookDirection();
  const eye = playerEye();
  const mesh = new THREE.Mesh(boltGeometry, boltMaterials[element]);
  mesh.position.set(eye.x, eye.y, eye.z);
  scene.add(mesh);
  projectiles.push({ element, mesh, pos: mesh.position, dir, speed: element === 'fire' ? 18 : 22, life: 2.35 });
}

function clearProjectiles() {
  while (projectiles.length) scene.remove(projectiles.pop().mesh);
}

function updateProjectiles(dt) {
  staffCooldown = Math.max(0, staffCooldown - dt);
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    const isFrost = p.element === 'frost';
    const travel = Math.min(dt, p.life) * p.speed;
    p.life -= dt;
    const wall = castVoxelRay(getBlock, p.pos, p.dir, travel, (id) => isSolidBlock(id) && (!isFrost || id !== BLOCK_ID.ICE));
    let move = wall?.distance ?? travel;
    let hitMob = null;
    for (const mob of mobs) {
      const mx = mob.pos.x - p.pos.x, my = mob.pos.y + mob.height * 0.55 - p.pos.y, mz = mob.pos.z - p.pos.z;
      const along = mx * p.dir.x + my * p.dir.y + mz * p.dir.z;
      const sideSq = mx * mx + my * my + mz * mz - along * along;
      if (sideSq > 0.6 ** 2) continue;
      const entry = Math.max(0, along - Math.sqrt(0.6 ** 2 - sideSq));
      if (along > -0.6 && entry < move) {
        move = entry;
        hitMob = mob;
      }
    }
    if (isFrost) {
      const samples = Math.max(1, Math.ceil(move / 0.5));
      for (let j = 1; j <= samples; j++) {
        const t = move * j / samples;
        freezeSurface(getBlock, (x, y, z, id) => {
          const changed = setBlock(x, y, z, id);
          if (changed && !guide.ice && world.isFrostmere(x, z)) {
            guide.ice = true;
            renderGuide();
            showToast('Frostmere is freezing. Follow the ice!');
          }
          return changed;
        }, p.pos.x + p.dir.x * t, p.pos.y + p.dir.y * t, p.pos.z + p.dir.z * t,
        (x, y, z) => !blockOverlapsPlayer(x, y, z));
      }
    }
    p.pos.addScaledVector(p.dir, move);
    if (hitMob) damageMob(hitMob, isFrost ? 7 : 11, p.dir.clone().setY(0).normalize(), isFrost);
    if (hitMob || wall || p.life <= 0) {
      scene.remove(p.mesh);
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
      const spawnY = findSurfaceY(Math.floor(sx), Math.floor(sz));
      if (!nearbyTorches.some(({ x, y, z }) => Math.hypot(x - sx, y - spawnY, z - sz) < 7)) {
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
    if (distToPlayer > VIEW_DISTANCE - 3) {
      disposeMob(m);
      mobs.splice(i, 1);
      continue;
    }

    let speed = m.isHostile ? (m.type === 'skeleton' ? 2.6 : 2.9) : 1.4;
    if (m.chillTimer > 0) speed *= 0.42;

    if (m.isHostile && distToPlayer < 22) {
      m.yaw = Math.atan2(toPlayerX, toPlayerZ);
      if (distToPlayer > 1.18) {
        m.vel.x += (Math.sin(m.yaw) * speed - m.vel.x) * Math.min(1, dt * 8);
        m.vel.z += (Math.cos(m.yaw) * speed - m.vel.z) * Math.min(1, dt * 8);
      } else {
        m.vel.x *= Math.max(0, 1 - dt * 7);
        m.vel.z *= Math.max(0, 1 - dt * 7);
      }
      if (m.attackCooldown <= 0 && canMeleeAttack(getBlock, m.pos, player.pos)) {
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

    // Check the whole body so mobs don't walk through overhead walls or floors.
    const nextX = m.pos.x + m.vel.x * dt, nextZ = m.pos.z + m.vel.z * dt;
    const blockedX = collidesAt(nextX, m.pos.y, m.pos.z, 0.24, m.height);
    if (!blockedX) m.pos.x = nextX;
    const blockedZ = collidesAt(m.pos.x, m.pos.y, nextZ, 0.24, m.height);
    if (!blockedZ) m.pos.z = nextZ;
    if ((blockedX || blockedZ) && m.vel.y <= 0 && collidesAt(m.pos.x, m.pos.y - 0.045, m.pos.z, 0.24, m.height)
      && !collidesAt(nextX, m.pos.y + 1.04, nextZ, 0.24, m.height)) m.vel.y = 7.7;
    m.vel.y = Math.max(-16, m.vel.y - GRAVITY * dt);
    const nextY = m.pos.y + m.vel.y * dt;
    if (collidesAt(m.pos.x, nextY, m.pos.z, 0.24, m.height)) {
      if (m.vel.y < 0) m.pos.y = Math.floor(m.pos.y);
      m.vel.y = 0;
    } else {
      m.pos.y = nextY;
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

let isMiningHeld = false;
let miningProgress = 0;
let miningTargetKey = '';

function playerEye() {
  return { x: player.pos.x, y: player.pos.y + EYE_HEIGHT, z: player.pos.z };
}

function lookDirection() {
  const cp = Math.cos(player.pitch);
  return new THREE.Vector3(-Math.sin(player.yaw) * cp, Math.sin(player.pitch), -Math.cos(player.yaw) * cp);
}

function getTargetBlockHit() {
  const hit = castVoxelRay(getBlock, playerEye(), lookDirection(), REACH_DIST,
    (id) => id !== BLOCK_ID.AIR && id !== BLOCK_ID.WATER);
  if (!hit) return null;
  return {
    breakPos: hit,
    placePos: { x: hit.x + hit.normalX, y: hit.y + hit.normalY, z: hit.z + hit.normalZ }
  };
}

function getTargetMobHit() {
  if (mobs.length === 0) return null;
  const eye = playerEye(), direction = lookDirection();
  const blockHit = castVoxelRay(getBlock, eye, direction, 4.2);
  raycaster.ray.origin.set(eye.x, eye.y, eye.z);
  raycaster.ray.direction.copy(direction);
  raycaster.far = blockHit?.distance ?? 4.2;

  let closestMob = null, closestDist = raycaster.far;
  for (const mob of mobs) {
    if (mob.pos.distanceToSquared(player.pos) > 6 ** 2) continue;
    mob.group.updateMatrixWorld(true);
    const hits = raycaster.intersectObjects(mob.group.children, false);
    if (hits.length && hits[0].distance < closestDist) {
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
  const knock = lookDirection().setY(0).normalize();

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
  if (!isMiningHeld || isMenuOpen()) {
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
    if (blockId === BLOCK_ID.WOOD && guide.logs < 2) {
      guide.logs++;
      renderGuide();
    }
    if (blockDef.drop) {
      addItem(blockDef.drop, 1);
    } else if ((blockId === BLOCK_ID.LEAVES || blockId === BLOCK_ID.PINE_LEAVES) && Math.random() < 0.25) {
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
  if (isMenuOpen()) return;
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
    if (y <= 0 || y >= WORLD_HEIGHT) return;

    const existing = getBlock(x, y, z);
    if (existing !== BLOCK_ID.AIR && existing !== BLOCK_ID.WATER) return;
    if (heldId !== BLOCK_ID.TORCH && blockOverlapsPlayer(x, y, z)) return;

    if (setBlock(x, y, z, heldId)) {
      removeItem(heldId, 1);
      if (heldId === BLOCK_ID.TORCH && !guide.torch) {
        guide.torch = true;
        renderGuide();
      }
    }
  }
}

// ============================================================================
// 12. DAY/NIGHT CYCLE & DYNAMIC TORCH LIGHTING
// ============================================================================
let worldTime = FIRST_MORNING;
let day = 1;
let statusUpdateAccum = 0;
let skyExposure = 1, skyExposureTarget = 1, skyCheckAccum = 1;

const daySky = new THREE.Color(0x87ceeb);
const sunsetSky = new THREE.Color(0xf97316);
const nightSky = new THREE.Color(0x0b1021);

function updateDayNightAndLights(dt) {
  worldTime += dt / DAY_LENGTH_SECONDS;
  if (worldTime >= 1) {
    worldTime -= 1;
    day++;
  }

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

  skyCheckAccum += dt;
  if (skyCheckAccum >= 0.2) {
    skyCheckAccum = 0;
    skyExposureTarget = 1;
    const x = Math.floor(player.pos.x), z = Math.floor(player.pos.z);
    for (let y = Math.floor(player.pos.y + EYE_HEIGHT) + 1; y < WORLD_HEIGHT; y++) {
      const id = getBlock(x, y, z);
      if (isSolidBlock(id) && id !== BLOCK_ID.LEAVES && id !== BLOCK_ID.PINE_LEAVES) {
        skyExposureTarget = 0.23;
        break;
      }
    }
  }
  skyExposure += (skyExposureTarget - skyExposure) * (dt > 0 ? Math.min(1, dt * 4) : 1);
  hemiLight.intensity = (0.16 + daylight * 0.78) * (0.35 + 0.65 * skyExposure);
  sunLight.intensity = (0.08 + daylight * 0.82) * skyExposure * skyExposure;
  sunLight.target.position.copy(player.pos);
  sunLight.position.set(player.pos.x + Math.cos(sunAngle) * 35,
    player.pos.y + Math.max(4, sunHeight * 42), player.pos.z + Math.sin(sunAngle) * 27);
  grottoLight.visible = grottoLight.position.distanceToSquared(player.pos) < 22 ** 2;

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

  for (const torch of nearbyTorches) {
    const distSq = (torch.x - player.pos.x) ** 2 + (torch.y - player.pos.y) ** 2 + (torch.z - player.pos.z) ** 2;
    if (distSq < 28 ** 2) lightSources.push({ ...torch, distSq, intensity: 2.8 });
  }
  for (const bolt of projectiles) {
    const distSq = bolt.pos.distanceToSquared(player.pos);
    if (distSq < 24 ** 2) lightSources.push({ x: bolt.pos.x, y: bolt.pos.y, z: bolt.pos.z, distSq,
      intensity: bolt.element === 'fire' ? 2.6 : 1.9, color: bolt.element === 'fire' ? 0xff844d : 0x72e9ff });
  }

  lightSources.sort((a, b) => a.distSq - b.distSq);

  const flicker = 0.94 + Math.sin(worldTime * DAY_LENGTH_SECONDS * 14) * 0.06;
  for (let i = 0; i < torchLightPool.length; i++) {
    const pl = torchLightPool[i];
    if (i < lightSources.length) {
      const src = lightSources[i];
      pl.visible = true;
      pl.position.set(src.x, src.y, src.z);
      pl.color.setHex(src.color ?? 0xffaa44);
      pl.intensity = src.intensity * flicker;
    } else {
      pl.visible = false;
      pl.intensity = 0;
    }
  }

  statusUpdateAccum += dt;
  if (statusUpdateAccum >= 0.3) {
    statusUpdateAccum = 0;
    updateStatusHUD();
  }
  return sunHeight < -0.1;
}

function placeGrottoLight() {
  const { x, z } = world.site.toWorld(-1, world.site.chamber);
  grottoLight.position.set(x + 0.5, SEA_LEVEL + 4.8, z + 0.5);
}

function updateStatusHUD() {
  const totalMinutes = Math.floor(worldTime * 24 * 60);
  const hh = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
  const mm = String(totalMinutes % 60).padStart(2, '0');
  dayTimeEl.textContent = `Day ${day} · ${hh}:${mm}`;
  dayTimeEl.classList.toggle('night', totalMinutes >= 19 * 60 || totalMinutes < 5 * 60);
  biomeNameEl.textContent = world.getBiomeAt(Math.floor(player.pos.x), Math.floor(player.pos.z));
  headingEl.textContent = compass(-player.yaw);
  updateGuideTip();
}

// ============================================================================
// 13. DUAL-INPUT CONTROLS (DESKTOP KEYBOARD/MOUSE + ANDROID TOUCH)
// ============================================================================
const keys = Object.create(null);
const joyInput = { x: 0, y: 0 };
let touchJumpHeld = false;
let touchUIVisible = false;
let userManuallyToggledTouch = false;
let mouseLookFallback = false;
let draggingLook = false;
let pointerLockStartedAt = -Infinity;

function updateControlHints() {
  hudHintEl.textContent = touchUIVisible ? 'Left stick to move · Drag to look · Hold Mine / Hit'
    : document.pointerLockElement === canvas ? 'WASD move · Space jump · F use · Esc cursor'
    : mouseLookFallback ? 'Shift + drag to look · WASD move · F use'
    : 'Click to look · WASD move · Hold left click to mine';
  const shortcut = btnCraftToggle.querySelector('kbd');
  if (shortcut) shortcut.hidden = touchUIVisible;
}

function setTouchUIVisible(visible) {
  touchUIVisible = visible;
  touchControlsEl.classList.toggle('hidden', !visible);
  toggleTouchBtn.textContent = visible ? 'Touch controls: On' : 'Touch controls: Off';
  toggleTouchBtn.setAttribute('aria-pressed', String(visible));
  if (!visible) resetInput();
  updateControlHints();
  if (world) updateGuideTip();
}

function showTouchControls() {
  if (!touchUIVisible && !userManuallyToggledTouch) setTouchUIVisible(true);
}

toggleTouchBtn.addEventListener('click', () => {
  userManuallyToggledTouch = true;
  setTouchUIVisible(!touchUIVisible);
});

function resetInput() {
  for (const key of Object.keys(keys)) delete keys[key];
  touchJumpHeld = draggingLook = isMiningHeld = false;
  joyTouchId = lookTouchId = null;
  joyInput.x = joyInput.y = 0;
  joystickKnob.style.transform = '';
  for (const button of [btnJump, btnBreak, btnPlace]) button.classList.remove('pressed');
  miningProgress = 0;
  miningTargetKey = '';
  miningBarWrap.classList.add('hidden');
}

function pauseInput() {
  resetInput();
  if (document.pointerLockElement === canvas) document.exitPointerLock?.();
}

window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement) return;
  if (e.code === 'KeyE' && !worldModal.open) {
    e.preventDefault();
    if (!e.repeat) setCraftingOpen(!craftingModal.open);
    return;
  }
  if (e.code === 'KeyP' && !craftingModal.open) {
    e.preventDefault();
    if (!e.repeat) worldModal.open ? worldModal.close() : openWorldSettings();
    return;
  }
  if (isMenuOpen()) return;
  if (e.code === 'Space' && e.target instanceof HTMLButtonElement && document.pointerLockElement !== canvas) return;
  keys[e.code] = true;
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'KeyF') useOrPlaceHeldItem();
  if (/^Digit[1-9]$/.test(e.code)) selectHotbarSlot(Number(e.code.slice(5)) - 1);
});

window.addEventListener('keyup', (e) => { delete keys[e.code]; });
window.addEventListener('blur', resetInput);
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement === canvas) pointerLockStartedAt = performance.now();
  else resetInput();
  updateControlHints();
});

function unlockFallback() {
  mouseLookFallback = true;
  updateControlHints();
}
document.addEventListener('pointerlockerror', unlockFallback);
canvas.addEventListener('click', () => {
  if (isMenuOpen() || document.pointerLockElement === canvas || mouseLookFallback) return;
  if (!canvas.requestPointerLock) return unlockFallback();
  try { canvas.requestPointerLock()?.catch(unlockFallback); }
  catch { unlockFallback(); }
});

function panView(dx, dy, sensitivity) {
  player.yaw -= dx * sensitivity;
  player.pitch = Math.max(-Math.PI / 2 + 0.01, Math.min(Math.PI / 2 - 0.01, player.pitch - dy * sensitivity));
}

window.addEventListener('mousemove', (e) => {
  if (isMenuOpen() || (document.pointerLockElement !== canvas && !draggingLook)) return;
  if (draggingLook && !(e.buttons & 1)) { draggingLook = false; return; }
  // Some browsers report the cursor recentering as a large movement on lock.
  if (!draggingLook && performance.now() - pointerLockStartedAt < 300
    && (Math.abs(e.movementX) > innerWidth * 0.33 || Math.abs(e.movementY) > innerHeight * 0.33)) return;
  panView(e.movementX, e.movementY, 0.0022);
});

canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('mousedown', (e) => {
  if (isMenuOpen() || (document.pointerLockElement !== canvas && !mouseLookFallback)) return;
  if (e.button === 0) {
    if (mouseLookFallback && e.shiftKey) draggingLook = true;
    else if (!tryAttackMob()) isMiningHeld = true;
  } else if (e.button === 2) {
    e.preventDefault();
    useOrPlaceHeldItem();
  }
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 0) isMiningHeld = draggingLook = false;
});
canvas.addEventListener('wheel', (e) => {
  if (document.pointerLockElement !== canvas || isMenuOpen()) return;
  e.preventDefault();
  if (e.deltaY) selectHotbarSlot((activeSlot + Math.sign(e.deltaY) + hotbar.length) % hotbar.length);
}, { passive: false });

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
  if (isMenuOpen()) return;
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
  if (isMenuOpen()) return;
  e.preventDefault();
  for (const t of e.changedTouches) {
    if (t.identifier === lookTouchId) {
      const dx = t.clientX - lastLookX;
      const dy = t.clientY - lastLookY;
      lastLookX = t.clientX;
      lastLookY = t.clientY;

      panView(dx, dy, 0.0055);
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
function collidesAt(px, py, pz, radius = PLAYER_RADIUS, height = PLAYER_HEIGHT) {
  const minX = Math.floor(px - radius);
  const maxX = Math.floor(px + radius - 0.000001);
  const minY = Math.floor(py);
  const maxY = Math.floor(py + height - 0.001);
  const minZ = Math.floor(pz - radius);
  const maxZ = Math.floor(pz + radius - 0.000001);

  for (let y = minY; y <= maxY; y++) {
    for (let z = minZ; z <= maxZ; z++) {
      for (let x = minX; x <= maxX; x++) {
        if (isSolidBlock(getBlock(x, y, z))) return true;
      }
    }
  }
  return false;
}

function respawnAtCamp() {
  const camp = world.spawn;
  const openDrySpot = (x, y, z) => isSolidBlock(getBlock(Math.floor(x), y - 1, Math.floor(z)))
    && getBlock(Math.floor(x), y, Math.floor(z)) !== BLOCK_ID.WATER && !collidesAt(x, y, z);
  let spot = openDrySpot(camp.x, camp.y, camp.z) ? camp : null;
  // Camp may have been built over since the player last visited it.
  for (let r = 0; !spot && r <= 10; r++) {
    for (let dz = -r; dz <= r && !spot; dz++) for (let dx = -r; dx <= r && !spot; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
      const y = findSurfaceY(dx, dz);
      if (openDrySpot(dx + 0.5, y, dz + 0.5)) spot = { x: dx + 0.5, y, z: dz + 0.5 };
    }
  }
  spot ??= { x: camp.x, y: WORLD_HEIGHT + 1, z: camp.z };
  player.pos.set(spot.x, spot.y, spot.z);
  player.vel.set(0, 0, 0);
  player.yaw = camp.yaw;
  player.pitch = -0.1;
  player.onGround = true;
  player.inWater = false;
  resetInput();
}

function updatePlayer(dt) {
  if (player.hurtFlash > 0) {
    player.hurtFlash = Math.max(0, player.hurtFlash - dt);
    if (player.hurtFlash === 0) damageVignette.style.opacity = '0';
  }
  let forwardInput = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - joyInput.y;
  let rightInput = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joyInput.x;
  const inputLen = Math.hypot(forwardInput, rightInput);
  if (inputLen > 1) {
    forwardInput /= inputLen;
    rightInput /= inputLen;
  }
  player.hungerTimer += dt * (inputLen > 0.1 ? 1.5 : 0.7);
  if (player.hungerTimer >= 18) {
    player.hungerTimer = 0;
    if (player.hunger > 0) {
      player.hunger--;
      updateSurvivalHUD();
    } else damagePlayer(1);
  }
  if (player.hunger >= 16 && player.health < player.maxHealth) {
    player.regenTimer += dt;
    if (player.regenTimer >= 4) {
      player.regenTimer = 0;
      healPlayer(1);
    }
  }
  const footBlock = getBlock(Math.floor(player.pos.x), Math.floor(player.pos.y + 0.24), Math.floor(player.pos.z));
  player.inWater = footBlock === BLOCK_ID.WATER;
  const speed = player.inWater ? WATER_SPEED : MOVE_SPEED;
  const sinYaw = Math.sin(player.yaw), cosYaw = Math.cos(player.yaw);
  const nextX = player.pos.x + (-sinYaw * forwardInput + cosYaw * rightInput) * speed * dt;
  const nextZ = player.pos.z + (-cosYaw * forwardInput - sinYaw * rightInput) * speed * dt;
  if (!collidesAt(nextX, player.pos.y, player.pos.z)) player.pos.x = nextX;
  if (!collidesAt(player.pos.x, player.pos.y, nextZ)) player.pos.z = nextZ;

  const jumpPressed = keys.Space || touchJumpHeld;
  if (player.inWater) {
    player.vel.y = jumpPressed ? 4.4 : Math.max(-2.2, player.vel.y - GRAVITY * 0.35 * dt);
  } else {
    if (jumpPressed && player.onGround) player.vel.y = JUMP_SPEED;
    player.vel.y = Math.max(-16, player.vel.y - GRAVITY * dt);
  }
  const nextY = player.pos.y + player.vel.y * dt;
  if (collidesAt(player.pos.x, nextY, player.pos.z)) {
    player.onGround = player.vel.y < 0;
    if (player.onGround) player.pos.y = Math.floor(player.pos.y);
    player.vel.y = 0;
  } else {
    player.pos.y = nextY;
    player.onGround = false;
  }
  if (player.pos.y < 0) respawnAtCamp();
  if (!guide.grotto && world.isGrotto(Math.floor(player.pos.x), player.pos.y, Math.floor(player.pos.z))) {
    guide.grotto = true;
    renderGuide();
    showToast('Discovered the Crystal Grotto!');
  }
}

function updateCamera() {
  const { x, y, z } = playerEye();
  camera.position.set(x, y, z);
  camera.rotation.y = player.yaw;
  camera.rotation.x = player.pitch;
  const target = getTargetBlockHit()?.breakPos;
  highlightBox.visible = Boolean(target);
  if (target) highlightBox.position.set(target.x + 0.5, target.y + 0.5, target.z + 0.5);
}

// ============================================================================
// 15. BOOT, AUTOSAVE & MAIN LOOP
// ============================================================================
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (world && isMenuOpen()) renderer.render(scene, camera);
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && world) {
    resetInput();
    saveWorld(true);
  }
  lastFrameTime = performance.now();
});
window.addEventListener('pagehide', () => { if (world) saveWorld(true); });

let lastFrameTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.max(0, Math.min((now - lastFrameTime) / 1000, 0.05));
  lastFrameTime = now;
  if (document.hidden || isMenuOpen()) return;
  updatePlayer(dt);
  updateChunkWindow();
  refreshNearbyTorches();
  updateMining(dt);
  updateProjectiles(dt);
  const isNight = updateDayNightAndLights(dt);
  updateMobs(dt, isNight);
  updateCamera();
  if (now - lastSaveAt > 20_000 && !unreadableSave) saveWorld(true);
  flushChunkWork();
  renderer.render(scene, camera);
}

initTextureAtlas();
let storedWorld = null;
try {
  legacySave = localStorage.getItem(LEGACY_SAVE_KEY);
  const saved = parseSave(localStorage.getItem(SAVE_KEY), isKnownItem);
  storedWorld = saved.active;
  previousWorld = saved.previous;
} catch {
  unreadableSave = true;
}
setTouchUIVisible(coarsePointer.matches);
restoreWorldState(storedWorld ?? freshWorldState(randomSeed()));
if (!storedWorld && !unreadableSave) saveWorld(true);
if (unreadableSave) showToast('Autosave is off. Check World settings for details.');
lastFrameTime = lastSaveAt = performance.now();
requestAnimationFrame(animate);
