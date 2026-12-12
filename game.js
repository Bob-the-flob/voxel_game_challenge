import * as THREE from 'three';
import {
  BLOCK_ID, CHUNK_SIZE, CHUNK_LAYER, WORLD_HEIGHT, SEA_LEVEL,
  VoxelWorld, normalizeSeed, randomSeed, chunkCoord, chunkKey, localIndex,
  isSolidBlock, castVoxelRay, canMeleeAttack, freezeSurface
} from './world.js';
import { ITEM_ID, BLOCK_DEFS, ITEM_DEFS, getEntryName, isBlockId, isKnownItem, miningStats, requiredMiningTier } from './items.js';
import { HOTBAR_COUNT, slotsOf, makeStack, insertStack, takeSlot, countItem, newFurnace, stepFurnace } from './inventory.js';
import { PackUI, slotButton } from './pack-ui.js';
import { ItemDrops } from './drops.js';
import { WorldEffects } from './effects.js';
import { SurvivalAudio } from './audio.js';
import { VoxelSky } from './sky.js';
import { FEATURE_TILES, paintFeatureTile, paintFeatureItem } from './feature-art.js';
import {
  DIRECTIONS, FULL_BOX, collisionBox, selectionBox, boxOverlapsPlayer, facingFromVector, ladderID,
  isBed, isDoor, isLadder, isPlant, isFarmland, isFullCube, isOpaqueCube, isReplaceable, cropStage, bedState, doorState, CROP_MAX_STAGE
} from './blocks.js';
import {
  cellKey, supportsOnTop, planDoorPlacement, planDoorToggle, planBedPlacement, pairedCells,
  bedPair, findBedRespawn, canSleepAt, dawnAfterSleep
} from './homestead.js';
import { Garden, isIrrigated, supportsSapling } from './farming.js';
import { OFFHAND, EQUIPMENT_SLOTS, armorStats, reduceDamage, facingSource, bowPower, BOW_MIN_SECONDS, SHIELD_READY_SECONDS, appliedWear } from './gear.js';
import {
  STANDING_HEIGHT, CROUCH_HEIGHT, EYE_HEIGHT, CROUCH_EYE, PLAYER_RADIUS, WALK_SPEED, SPRINT_SPEED,
  SNEAK_SPEED, SWIM_SPEED, SWIM_HEIGHT, SWIM_EYE, GRAVITY, JUMP_SPEED, overlapsVoxel, coveredByWater,
  canMoveHorizontally, sweepVertical, shortStep, fallDamage, attackDamage, rayBoxEntry, eatFood, exhaust, tickFood
} from './survival.js';
import { FIRST_MORNING, emptyGuide, freshWorldState, openSaveStore } from './save.js';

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
    cactus: 'cactus.png',
    furnace_front: 'furnace_front.png',
    furnace_lit: 'furnace_lit.png',
    furnace_side: 'furnace_side.png'
  }
};

const coarsePointer = window.matchMedia('(pointer: coarse)');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const VIEW_RADIUS = coarsePointer.matches ? 3 : 4;
const VIEW_DISTANCE = VIEW_RADIUS * CHUNK_SIZE - 2;
const TILE_SIZE = 16;

const BLOCK_REACH = 4.5;
const ATTACK_REACH = 3;
const BASE_FOV = 70;
const DAY_LENGTH_SECONDS = 20 * 60;

// ============================================================================
// 3. DOM REFERENCES
// ============================================================================
const canvas = document.getElementById('game-canvas');
const damageVignette = document.getElementById('damage-vignette');
const aimMeter = document.getElementById('aim-meter');
const aimMeterFill = document.getElementById('aim-meter-fill');
const waterTint = document.getElementById('water-tint');
const postureLabel = document.getElementById('posture-label');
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
const btnSneak = document.getElementById('btn-sneak');
const btnSprint = document.getElementById('btn-sprint');
const btnBreak = document.getElementById('btn-break');
const btnPlace = document.getElementById('btn-place');
const itemToastEl = document.getElementById('item-toast');
const heartLine = document.getElementById('heart-line');
const foodLine = document.getElementById('food-line');
const airLine = document.getElementById('air-line');
const armorLine = document.getElementById('armor-line');
const targetLabel = document.getElementById('target-label');
const sleepFade = document.getElementById('sleep-fade');
const modeSelect = document.getElementById('world-mode');
const hotbarEl = document.getElementById('hotbar');
const craftingModal = document.getElementById('crafting-modal');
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
const audioToggle = document.getElementById('toggle-audio-btn');
const AUDIO_KEY = 'terracraft_audio';
let soundEnabled = true;
try { soundEnabled = localStorage.getItem(AUDIO_KEY) !== 'off'; } catch { /* Optional preference. */ }
const audio = new SurvivalAudio(soundEnabled);
function syncSoundButton() {
  audioToggle.textContent = `Sound effects: ${audio.enabled ? 'On' : 'Off'}`;
  audioToggle.setAttribute('aria-pressed', String(audio.enabled));
}
syncSoundButton();
audioToggle.addEventListener('click', () => {
  audio.setEnabled(!audio.enabled);
  syncSoundButton();
  try { localStorage.setItem(AUDIO_KEY, audio.enabled ? 'on' : 'off'); } catch { /* Optional preference. */ }
});
window.addEventListener('pointerdown', () => audio.unlock(), { passive: true });
window.addEventListener('keydown', () => audio.unlock(), { passive: true });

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
const sky = new VoxelSky(scene, VIEW_DISTANCE);

const camera = new THREE.PerspectiveCamera(BASE_FOV, window.innerWidth / window.innerHeight, 0.045, VIEW_DISTANCE + 12);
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
const TILE_KEYS = [...Object.keys(TEXTURE_ASSET_CONFIG.files), ...FEATURE_TILES];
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
  if (paintFeatureTile(ctx, ox, oy, key, rand)) return;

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
    case 'furnace_side':
    case 'furnace_front':
    case 'furnace_lit':
      fillBase('#6c7475', '#525a5d', '#969790', 0.26);
      ctx.fillStyle = '#4b565a';
      ctx.fillRect(ox, oy + 2, 16, 1);
      ctx.fillRect(ox, oy + 13, 16, 1);
      if (key !== 'furnace_side') {
        ctx.fillStyle = '#a4aa9d';
        ctx.fillRect(ox + 3, oy + 5, 10, 8);
        ctx.fillStyle = '#252e32';
        ctx.fillRect(ox + 4, oy + 6, 8, 6);
        ctx.fillStyle = '#75503b';
        ctx.fillRect(ox + 5, oy + 10, 6, 1);
        if (key === 'furnace_lit') {
          ctx.fillStyle = '#e76f31';
          ctx.fillRect(ox + 5, oy + 9, 6, 3);
          ctx.fillRect(ox + 7, oy + 7, 3, 3);
          ctx.fillStyle = '#ffd88d';
          ctx.fillRect(ox + 7, oy + 10, 3, 2);
          ctx.fillRect(ox + 8, oy + 9, 1, 1);
        }
      }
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

const opaqueWorldMaterial = new THREE.MeshLambertMaterial({ map: atlasTexture, alphaTest: 0.3 });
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
    const featured = paintFeatureItem(ctx, icon);
    if (featured) {
      iconCanvasMap.set(id, c);
      return c;
    }
    const headColor = icon.startsWith('diamond') ? '#60cbc5' : icon.startsWith('iron') ? '#cbd5e1' : icon.startsWith('stone') ? '#939da7' : '#b88551';
    if (icon.includes('pickaxe')) {
      const head = headColor;
      ctx.fillStyle = '#78502b';
      for (let i = 3; i <= 12; i++) ctx.fillRect(15 - i, i, 2, 2);
      ctx.fillStyle = head;
      ctx.fillRect(3, 2, 9, 2);
      ctx.fillRect(2, 4, 2, 3);
      ctx.fillRect(11, 4, 2, 3);
    } else if (icon.includes('hoe')) {
      ctx.fillStyle = '#78502b';
      for (let i = 3; i <= 13; i++) ctx.fillRect(15 - i, i, 2, 2);
      ctx.fillStyle = headColor;
      ctx.fillRect(7, 2, 7, 2);
      ctx.fillRect(13, 3, 2, 3);
    } else if (icon.includes('shovel')) {
      const head = headColor;
      ctx.fillStyle = '#78502b';
      for (let i = 4; i <= 13; i++) ctx.fillRect(15 - i, i, 2, 2);
      ctx.fillStyle = head;
      ctx.fillRect(10, 2, 4, 5);
      ctx.fillRect(9, 4, 4, 3);
      ctx.fillStyle = '#f5ce9a55';
      ctx.fillRect(12, 2, 2, 1);
    } else if (icon.includes('axe')) {
      const head = headColor;
      ctx.fillStyle = '#78502b';
      for (let i = 3; i <= 13; i++) ctx.fillRect(15 - i, i, 2, 2);
      ctx.fillStyle = head;
      ctx.fillRect(4, 2, 5, 5);
      ctx.fillRect(3, 3, 2, 4);
    } else if (icon.includes('sword')) {
      const blade = headColor;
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
    } else if (icon === 'stick') {
      ctx.fillStyle = '#684830';
      for (let i = 2; i <= 13; i++) ctx.fillRect(15 - i, i, 2, 2);
      ctx.fillStyle = '#af8150';
      for (let i = 3; i <= 12; i++) ctx.fillRect(15 - i, i, 1, 1);
    } else if (icon === 'raw_iron' || icon === 'raw_gold') {
      ctx.fillStyle = icon === 'raw_iron' ? '#906d5d' : '#aa7e24';
      ctx.fillRect(4, 5, 8, 7);
      ctx.fillRect(3, 7, 10, 4);
      ctx.fillStyle = icon === 'raw_iron' ? '#e7ad83' : '#fbd26e';
      ctx.fillRect(6, 4, 5, 4);
      ctx.fillRect(5, 8, 3, 2);
    } else if (icon === 'coal' || icon === 'charcoal') {
      ctx.fillStyle = icon === 'charcoal' ? '#30292b' : '#1e293b';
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
function pixelTexture(canvas) {
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.minFilter = map.magFilter = THREE.NearestFilter;
  return map;
}

const faceMaterials = new Map();
const blockSkins = new Map();
const itemMaterials = new Map();
function getBlockMaterials(id) {
  if (!blockSkins.has(id)) {
    const [top, side, bottom] = BLOCK_DEFS[id].tiles;
    const wall = id === BLOCK_ID.FURNACE ? 'furnace_side' : id === BLOCK_ID.CHEST ? 'chest_side' : side;
    const materials = [wall, wall, top, bottom, side, wall].map((tile) => {
      if (!faceMaterials.has(tile)) {
        const textureCanvas = document.createElement('canvas');
        textureCanvas.width = textureCanvas.height = TILE_SIZE;
        const index = TILE_KEYS.indexOf(tile);
        textureCanvas.getContext('2d').drawImage(atlasCanvas, (index % ATLAS_COLS) * TILE_SIZE,
          Math.floor(index / ATLAS_COLS) * TILE_SIZE, TILE_SIZE, TILE_SIZE, 0, 0, TILE_SIZE, TILE_SIZE);
        faceMaterials.set(tile, new THREE.MeshLambertMaterial({ map: pixelTexture(textureCanvas), alphaTest: tile === 'glass' ? 0.35 : 0 }));
      }
      return faceMaterials.get(tile);
    });
    blockSkins.set(id, materials);
  }
  return blockSkins.get(id);
}
function getIconMaterial(id) {
  if (!itemMaterials.has(id)) itemMaterials.set(id, new THREE.MeshLambertMaterial({ map: pixelTexture(getItemIconCanvas(id)), side: THREE.DoubleSide, alphaTest: 0.5 }));
  return itemMaterials.get(id);
}
const effects = new WorldEffects(scene, getBlockMaterials, getIconMaterial);
const drops = new ItemDrops(scene, (id) => effects.makeDrop(id));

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

const FACE_AXES = [1, 1, 0, 0, 2, 2];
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

        if (isPlant(blockId)) {
          const uv = tileUVMap.get(def.tiles[1]);
          const h = selectionBox(blockId)[4] + (cropStage(blockId) >= 0 ? 0.0625 : 0);
          const floor = cropStage(blockId) >= 0 ? y - 0.0625 : y;
          const inset = blockId === BLOCK_ID.SAPLING ? 0.20 : 0.04;
          const loX = x + inset, hiX = x + 1 - inset, loZ = z + inset, hiZ = z + 1 - inset;
          for (const [ax, az, bx, bz, nx, nz] of [[loX, loZ, hiX, hiZ, -0.707, 0.707], [loX, hiZ, hiX, loZ, 0.707, 0.707]]) {
            const quad = [ax, floor, az, bx, floor, bz, bx, floor + h, bz, ax, floor + h, az];
            for (let back = 0; back < 2; back++) {
              opPos.push(...quad);
              const sign = back ? -1 : 1;
              for (let j = 0; j < 4; j++) opNorm.push(nx * sign, 0, nz * sign);
              opUV.push(uv.uMin, uv.vMin, uv.uMax, uv.vMin, uv.uMax, uv.vMax, uv.uMin, uv.vMax);
              if (back) opIdx.push(opVerts, opVerts + 2, opVerts + 1, opVerts, opVerts + 3, opVerts + 2);
              else opIdx.push(opVerts, opVerts + 1, opVerts + 2, opVerts, opVerts + 2, opVerts + 3);
              opVerts += 4;
            }
          }
          continue;
        }

        const box = selectionBox(blockId) ?? FULL_BOX;
        const full = box === FULL_BOX;
        const chest = blockId === BLOCK_ID.CHEST ? chests.get(cellKey(cx * CHUNK_SIZE + x, y, cz * CHUNK_SIZE + z)) : null;
        const furnace = blockId === BLOCK_ID.FURNACE ? furnaces.get(furnaceKey(cx * CHUNK_SIZE + x, y, cz * CHUNK_SIZE + z)) : null;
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
            if (neighbor === BLOCK_ID.WATER || isOpaqueCube(neighbor)) continue;
          } else if (isOpaqueCube(neighbor) || (blockId === BLOCK_ID.GLASS && neighbor === BLOCK_ID.GLASS)) {
            const positive = f % 2 === 0;
            if (full || box[FACE_AXES[f] + (positive ? 3 : 0)] === Number(positive)) continue;
          }

          const tileKey = blockId === BLOCK_ID.FURNACE
            ? f !== (furnace?.facing ?? 4) ? 'furnace_side' : furnace?.burn > 0 ? 'furnace_lit' : 'furnace_front'
            : blockId === BLOCK_ID.CHEST && f >= 2 && f !== (chest?.facing ?? 4) ? 'chest_side' : def.tiles[face.tileIndex];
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
              if (full) opPos.push(x + corner[0], y + corner[1], z + corner[2]);
              else opPos.push(x + box[corner[0] * 3], y + box[1 + corner[1] * 3], z + box[2 + corner[2] * 3]);
              opNorm.push(face.dir[0], face.dir[1], face.dir[2]);
            }
            const turn = f === 0 && isBed(blockId) ? bedState(blockId).facing : 0;
            if (!turn) opUV.push(uv.uMin, uv.vMin, uv.uMax, uv.vMin, uv.uMax, uv.vMax, uv.uMin, uv.vMax);
            else {
              const corners = [[uv.uMin, uv.vMin], [uv.uMax, uv.vMin], [uv.uMax, uv.vMax], [uv.uMin, uv.vMax]];
              for (let c = 0; c < 4; c++) opUV.push(...corners[(c + turn) % 4]);
            }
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
  submerged: false,
  sneaking: false,
  sprinting: false,
  swimming: false,
  climbing: false,
  flying: false,
  height: STANDING_HEIGHT,
  eye: EYE_HEIGHT,
  peakY: 0,
  air: 15,
  drownTimer: 0,
  stepDistance: 0,
  bob: 0,
  moved: 0,
  health: 20,
  maxHealth: 20,
  hunger: 20,
  maxHunger: 20,
  saturation: 5,
  exhaustion: 0,
  foodTimer: 0,
  hurtFlash: 0,
  hurtCooldown: 0
};

const inventory = slotsOf(); // Slots 0–8 are the hotbar; 9–35 are the backpack.
const equipment = slotsOf(EQUIPMENT_SLOTS);
const furnaces = new Map();
const chests = new Map();
const garden = new Garden();
const furnaceKey = cellKey;
let bedSpawn = null;
let sleepRemaining = 0;
let gameMode = 'survival';
const isCreative = () => gameMode === 'creative';
const heldStack = () => inventory[activeSlot];
const heldItem = () => heldStack()?.id;
const getItemCount = (id) => countItem(inventory, id);
let guide = emptyGuide();
let activeSlot = 0;
let lastDeath = null;

function dropAtPlayer(stack, thrown = false) {
  const dir = lookDirection();
  const dx = thrown ? dir.x * 4.1 : (Math.random() - 0.5) * 2.2;
  const dz = thrown ? dir.z * 4.1 : (Math.random() - 0.5) * 2.2;
  drops.spawn(stack, player.pos.x, player.pos.y + (thrown ? player.eye - 0.27 : 0.55), player.pos.z,
    { dx, dy: thrown ? 1.5 + dir.y * 3.2 : 2.4, dz, delay: thrown ? 1.35 : 0.55 });
}

function collectDrop(stack, mined) {
  const left = insertStack(inventory, stack);
  const added = stack.count - left;
  if (added) {
    if (mined && stack.id === BLOCK_ID.WOOD && guide.logs < 3) {
      guide.logs = Math.min(3, guide.logs + added);
      renderGuide();
    }
    audio.play('pickup');
    buildHotbar();
  }
  return left;
}

function dropSelected(entireStack) {
  const picked = takeSlot(inventory, activeSlot, entireStack ? (heldStack()?.count ?? 0) : 1);
  if (!picked) return;
  stopUsing();
  effects.swing();
  dropAtPlayer(picked, true);
  buildHotbar();
}

function wearGear(slots, index, amount) {
  const stack = slots[index];
  if (!stack || isCreative() || !ITEM_DEFS[stack.id]?.durability) return;
  slots[index] = appliedWear(stack, amount);
  if (!slots[index]) {
    showToast(`${getEntryName(stack.id)} broke.`);
    audio.play('break', 'wood');
  }
  buildHotbar();
}

function wearTool(amount) { wearGear(inventory, activeSlot, amount); }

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

const VITAL_SHAPES = {
  heart: 'M1 2h2V1h2v1h2v1h2V2h2V1h2v1h2v6h-1v2h-2v2h-2v2H7v-2H5v-2H3V8H1Z',
  food: 'M2 10h3l2-2V4l2-2h4l2 2v4l-2 2H9l-2 2v2H4l-2 1-2-2z',
  air: 'M4 1h8l3 3v8l-3 3H4l-3-3V4zm1 3L4 5v3h2V6h2V4z',
  armor: 'M3 2h3v3h4V2h3l2 4v7l-3 2H4l-3-2V6Z'
};
function updateVitalRow(row, type, value, label, total) {
  const level = Math.max(0, Math.min(total, Math.ceil(value)));
  if (row.dataset.level === String(level)) return;
  row.dataset.level = String(level);
  row.setAttribute('aria-label', `${label}: ${level} of ${total}`);
  if (!row.children.length) {
    row.innerHTML = Array.from({ length: 10 }, () => `<span class="pip ${type}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="${VITAL_SHAPES[type]}"/></svg><span><svg viewBox="0 0 16 16" aria-hidden="true"><path d="${VITAL_SHAPES[type]}"/></svg></span></span>`).join('');
  }
  for (let i = 0; i < 10; i++) row.children[i].style.setProperty('--fill', `${Math.max(0, Math.min(1, level / (total / 10) - i)) * 100}%`);
}
function updateSurvivalHUD() {
  updateVitalRow(heartLine, 'heart', player.health, 'Health', player.maxHealth);
  updateVitalRow(foodLine, 'food', player.hunger, 'Hunger', player.maxHunger);
  airLine.classList.toggle('hidden', !player.submerged && player.air >= 15);
  updateVitalRow(airLine, 'air', player.air, 'Air', 15);
  const armor = armorStats(equipment).points;
  armorLine.classList.toggle('hidden', !armor);
  if (armor) updateVitalRow(armorLine, 'armor', armor, 'Armor', 20);
}

function damagePlayer(amount, source = null) {
  if (isCreative() || player.hurtCooldown > 0) return;
  if (source) {
    const shield = currentShield();
    if (shield && guardProgress >= SHIELD_READY_SECONDS && facingSource(player.pos, player.yaw, source)) {
      wearGear(shield.slots, shield.index, Math.max(1, Math.floor(amount)));
      audio.play('shield');
      return;
    }
    const armor = armorStats(equipment);
    const wear = Math.max(1, Math.floor(amount / 4));
    amount = reduceDamage(amount, armor);
    for (let i = 0; i < OFFHAND; i++) if (equipment[i]) wearGear(equipment, i, wear);
  }
  player.hurtCooldown = 0.45;
  player.health = Math.max(0, player.health - amount);
  player.hurtFlash = 0.35;
  damageVignette.style.opacity = '1';
  audio.play('hurt');
  exhaust(player, 0.1);
  stopUsing();
  if (player.health <= 0) {
    lastDeath = { x: Math.floor(player.pos.x), z: Math.floor(player.pos.z) };
    for (const stack of [...inventory, ...equipment]) if (stack) dropAtPlayer(stack);
    inventory.fill(null);
    equipment.fill(null);
    buildHotbar();
    showToast(`You fell. Recover your items at X ${lastDeath.x} · Z ${lastDeath.z}.`);
    player.health = player.maxHealth;
    player.hunger = player.maxHunger;
    player.saturation = 5;
    player.exhaustion = player.foodTimer = 0;
    respawnAtCamp();
    saveWorld(true);
  }
  updateSurvivalHUD();
}

function healPlayer(amount) {
  player.health = Math.min(player.maxHealth, player.health + amount);
  updateSurvivalHUD();
}

function buildHotbar() {
  const focusedSlot = hotbarEl.contains(document.activeElement) ? Number(document.activeElement.dataset.slot) : -1;
  hotbarEl.replaceChildren(...Array.from({ length: HOTBAR_COUNT }, (_, i) => {
    const btn = slotButton(getItemIconCanvas, inventory[i], `Slot ${i + 1}`, `hotbar-slot${i === activeSlot ? ' active' : ''}`);
    btn.dataset.slot = i;
    btn.setAttribute('aria-pressed', String(i === activeSlot));
    const key = document.createElement('span');
    key.className = 'hotbar-key';
    key.textContent = i + 1;
    btn.append(key);
    btn.addEventListener('click', () => selectHotbarSlot(i));
    return btn;
  }));
  if (focusedSlot >= 0) hotbarEl.children[focusedSlot]?.focus({ preventScroll: true });
  effects.setHeld(heldItem() ?? null);
  effects.setOffhand(equipment[OFFHAND]?.id ?? null);
  updateSurvivalHUD();
  if (touchUIVisible) {
    const id = heldItem();
    const label = id === ITEM_ID.BOW ? 'Draw / Fire' : id === ITEM_ID.SHIELD ? 'Guard' : ITEM_DEFS[id]?.type === 'food' ? 'Hold to eat' : 'Place / Use';
    if (btnPlace.textContent !== label) btnPlace.textContent = label;
  }
}

function selectHotbarSlot(slotIndex) {
  if (slotIndex < 0 || slotIndex >= HOTBAR_COUNT) return;
  if (activeSlot !== slotIndex) {
    activeSlot = slotIndex;
    resetMining();
    stopUsing();
    placeCooldown = 0;
    attackCharge = 0;
    audio.play('select');
  }
  buildHotbar();
  if (heldItem()) showToast(getEntryName(heldItem()));
}

// ============================================================================
// 8. INVENTORY, CRAFTING TABLES AND FURNACES
// ============================================================================
const isMenuOpen = () => craftingModal.open || worldModal.open || sleepRemaining > 0;
const pack = new PackUI({
  slots: inventory, equipment, icon: getItemIconCanvas, onChange: buildHotbar,
  onFeedback: (message) => { craftFeedback.textContent = message; },
  onOverflow: (stack) => dropAtPlayer(stack),
  onCraft: (id, qty) => {
    if (id === ITEM_ID.WOOD_PICKAXE) guide.pickaxe = true;
    if (id === ITEM_ID.FROST_STAFF) guide.frostStaff = true;
    renderGuide();
    audio.play('craft');
    showToast(`Crafted ${getEntryName(id)}${qty > 1 ? ` ×${qty}` : ''}.`);
  }
});

function setCraftingOpen(open, mode = isCreative() ? 'creative' : 'hand', station = null) {
  if (!open) {
    if (craftingModal.open) {
      pack.close();
      craftingModal.close();
    }
    return;
  }
  if (isMenuOpen()) return;
  pauseInput();
  pack.open(mode, station);
  craftFeedback.textContent = mode === 'furnace' ? 'The furnace works while the rest of the world is paused.'
    : mode === 'chest' ? 'Move items between your pack and the chest. Its contents stay here.'
    : mode === 'creative' ? 'Take items from the catalog. Placing blocks does not use them up.'
    : touchUIVisible ? 'Tap slots to move stacks. Tap Split to move one item or pick up half.'
      : 'Right-click splits stacks. Shift-click moves stacks or collects all available output.';
  craftingModal.showModal();
}

function facePlayer(x, z) {
  const dx = player.pos.x - x - 0.5, dz = player.pos.z - z - 0.5;
  return Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 2 : 3) : (dz > 0 ? 4 : 5);
}

function placeChest(x, y, z) {
  const chest = { x, y, z, facing: facePlayer(x, z), slots: slotsOf(27) };
  chests.set(cellKey(x, y, z), chest);
  return chest;
}

function openChest(x, y, z) {
  const chest = chests.get(cellKey(x, y, z)) ?? placeChest(x, y, z);
  setCraftingOpen(true, 'chest', chest);
}

function placeFurnace(x, y, z) {
  const facing = facePlayer(x, z);
  const furnace = { x, y, z, facing, ...newFurnace() };
  furnaces.set(furnaceKey(x, y, z), furnace);
  return furnace;
}

function openFurnace(x, y, z) {
  const furnace = furnaces.get(furnaceKey(x, y, z)) ?? placeFurnace(x, y, z);
  setCraftingOpen(true, 'furnace', furnace);
}

function tickFurnace(furnace, dt) {
  const burning = furnace.burn > 0;
  const changed = stepFurnace(furnace, dt);
  if (burning !== (furnace.burn > 0)) {
    const cx = chunkCoord(furnace.x), cz = chunkCoord(furnace.z), key = chunkKey(cx, cz);
    if (chunkMeshes.has(key)) dirtyChunks.set(key, [cx, cz]);
  }
  return changed;
}

function updateFurnaces(dt) {
  if (craftingModal.open) {
    if (pack.mode !== 'furnace' || !pack.station) return;
    const previousOutput = pack.station.slots[2]?.count ?? 0;
    if (tickFurnace(pack.station, dt)) {
      if ((pack.station.slots[2]?.count ?? 0) > previousOutput) audio.play('craft');
      pack.render();
    } else pack.renderFurnaceGauges();
    return;
  }
  for (const furnace of furnaces.values()) {
    if ((furnace.burn > 0 || furnace.slots[0]) && wantedChunks.has(chunkKey(chunkCoord(furnace.x), chunkCoord(furnace.z)))) tickFurnace(furnace, dt);
  }
}

btnCraftToggle.addEventListener('click', () => setCraftingOpen(true));
btnCloseCraft.addEventListener('click', () => setCraftingOpen(false));
craftingModal.addEventListener('click', (e) => {
  if (e.target === craftingModal) setCraftingOpen(false);
});
craftingModal.addEventListener('cancel', (event) => {
  event.preventDefault();
  setCraftingOpen(false);
});
craftingModal.addEventListener('close', () => { if (!craftingModal.open) pack.close(); });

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
  if (isCreative()) text = touchUIVisible ? 'Open Pack for the catalog. Double-tap Jump to fly.' : 'E opens the item catalog. Double-tap Space to fly; Shift descends.';
  else if (guide.logs < 3 && !guide.pickaxe) text = touchUIVisible ? 'Hold Mine on a trunk, then walk over the dropped logs.' : 'Hold left click on a trunk, then walk over the dropped logs.';
  else if (!guide.pickaxe) text = touchUIVisible ? 'Make planks, sticks and a table in Pack. Place and use the table for tools.' : 'E: make planks, sticks and a table. Place it and right-click it to craft tools.';
  else if (!guide.torch) text = 'Mine coal with your pickaxe. Craft coal over a stick and place a torch in your shelter.';
  else if (!guide.frostStaff) {
    const hasStonePick = getItemCount(ITEM_ID.STONE_PICKAXE) || getItemCount(ITEM_ID.IRON_PICKAXE);
    const hasCrystals = getItemCount(ITEM_ID.SAPPHIRE) >= 2;
    const hasIron = getItemCount(ITEM_ID.IRON_INGOT) >= 2;
    if (!hasStonePick && (!hasCrystals || !hasIron)) text = 'Mine stone with your wooden pickaxe. Use 3 cobblestone for a stone pickaxe and 8 for a furnace.';
    else if (!hasCrystals || (!hasIron && getItemCount(ITEM_ID.RAW_IRON) < 2)) text = `Outcrop · ${directionTo(world.site.outcrop)}. Mine 2 sapphires and 2 raw iron with a stone pickaxe or better.`;
    else if (!hasIron) text = 'Use a furnace and fuel to smelt your raw iron into 2 ingots.';
    else text = 'Use a crafting table to make the frost staff with 2 sapphires, 2 ingots and 2 logs.';
  }
  else if (!guide.ice) text = `Frostmere shore · ${directionTo(world.site.nearBank)}. Aim low along the lake and use the staff to freeze a trail.`;
  else if (!guide.grotto) text = `Crystal Grotto · ${directionTo(world.site.cave)}. Cross the lake and follow the blue glow.`;
  else if (!guide.bed || !guide.chest) text = 'Craft a bed from wool and planks, and a chest from eight planks. Use the bed to set your respawn.';
  else if (!guide.wheat) text = 'Till dirt with a hoe, plant seeds, and harvest ripe wheat. Nearby water speeds up growth.';
  else if (!guide.diamond && world.generator >= 2) text = 'Look for diamond ore below Y 14 and bring an iron pickaxe.';
  else text = 'Explore beyond Frostmere for new biomes and more ore.';
  if (guideTip.textContent !== text) guideTip.textContent = text;
}

function renderGuide() {
  if (isCreative()) {
    guideTitle.textContent = 'Creative world';
    guideCount.textContent = 'BUILD';
    objectiveList.replaceChildren();
    updateGuideTip();
    return;
  }
  const intro = !guide.pickaxe || guide.logs < 3 || !guide.torch;
  const rows = intro ? [
    [`Gather timber${guide.logs < 3 ? ` (${guide.logs}/3)` : ''}`, guide.logs >= 3],
    ['Craft a wooden pickaxe', guide.pickaxe], ['Light your camp', guide.torch]
  ] : !guide.grotto ? [
    ['Craft a frost staff', guide.frostStaff], ['Freeze the lake surface', guide.ice], ['Discover the Crystal Grotto', guide.grotto]
  ] : [
    ['Set a bed spawn', guide.bed], ['Build a storage chest', guide.chest], ['Harvest ripe wheat', guide.wheat],
    ...(world.generator >= 2 ? [['Mine a diamond', guide.diamond]] : [])
  ];
  guideTitle.textContent = intro ? 'First night' : guide.grotto ? 'Life at camp' : 'Across Frostmere';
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
let saveStore;

const SAVE_MESSAGES = {
  newer: 'This save was made by a newer version of TerraCraft. Reload the latest version; your save has not been changed.',
  invalid: 'This save could not be read. Saving is off so the original stays intact. You can download it here.',
  'invalid-backup': 'Your current world loaded, but its backup could not be read. Saving is off to protect the original data.',
  unavailable: 'Browser storage is unavailable. Progress in this session cannot be saved.',
  'write-failed': 'Could not save. Browser storage is full or unavailable; your last saved data is unchanged.',
  changed: 'Another tab changed the saved world. Reload before saving again.'
};
const saveMessage = () => SAVE_MESSAGES[saveStore.issue] ?? '';

function snapshotWorld() {
  return {
    generator: world.generator, seed: world.seed, mode: gameMode, edits: world.exportEdits(),
    equipment: equipment.map((slot) => slot && { ...slot }), bed: bedSpawn, plants: garden.snapshot(),
    chests: Array.from(chests.values(), (c) => ({ ...c, slots: c.slots.map((slot) => slot && { ...slot }) })),
    slots: inventory.map((slot) => slot && { ...slot }), activeSlot, guide: { ...guide },
    pendingItems: pack.pending().map((slot) => ({ ...slot })), drops: drops.snapshot(), lastDeath,
    furnaces: Array.from(furnaces.values(), (furnace) => ({ ...furnace, slots: furnace.slots.map((slot) => slot && { ...slot }) })),
    player: {
      x: player.pos.x, y: player.pos.y, z: player.pos.z, yaw: player.yaw, pitch: player.pitch,
      health: player.health, hunger: player.hunger, saturation: player.saturation, exhaustion: player.exhaustion, foodTimer: player.foodTimer,
      air: player.air, peakY: player.peakY, vy: player.vel.y, swimming: player.swimming, sneaking: player.sneaking, flying: player.flying
    },
    worldTime, day
  };
}

function saveWorld(quiet = false) {
  lastSaveAt = performance.now();
  const saved = saveStore.canWrite && saveStore.write(snapshotWorld(), previousWorld);
  if (!quiet) showToast(saved ? 'World saved on this device.' : saveMessage());
  return saved;
}

function restoreWorldState(state) {
  clearChunkWindow();
  clearProjectiles();
  clearMobs();
  drops.clear();
  furnaces.clear();
  chests.clear();
  garden.restore(state.plants);
  effects.reset();
  gameMode = state.mode ?? 'survival';
  bedSpawn = state.bed ?? null;
  sleepRemaining = 0;
  sleepFade.classList.add('hidden');
  sleepFade.classList.remove('active');
  document.getElementById('survival-hud').classList.toggle('hidden', isCreative());
  world = new VoxelWorld(state.seed, state.edits, state.generator);
  inventory.splice(0, inventory.length, ...state.slots.map((slot) => slot && { ...slot }));
  for (let i = 0; i < EQUIPMENT_SLOTS; i++) equipment[i] = state.equipment?.[i] ? { ...state.equipment[i] } : null;
  for (const c of state.chests ?? []) if (getBlock(c.x, c.y, c.z) === BLOCK_ID.CHEST) chests.set(cellKey(c.x, c.y, c.z), { ...c, slots: c.slots.map((slot) => slot && { ...slot }) });
  for (const f of state.furnaces ?? []) furnaces.set(furnaceKey(f.x, f.y, f.z), { ...f, slots: f.slots.map((slot) => slot && { ...slot }) });
  for (const drop of state.drops ?? []) drops.spawn(drop.stack, drop.x, drop.y, drop.z, { dy: 0, age: drop.age, mined: drop.mined });
  lastDeath = state.lastDeath ?? null;
  pickUpHintShown = state.guide.logs > 0;
  activeSlot = state.activeSlot;
  guide = { ...state.guide };
  worldTime = state.worldTime;
  day = state.day;
  skyExposure = skyExposureTarget = 1;
  skyCheckAccum = 1;
  player.hurtFlash = player.hurtCooldown = 0;
  player.onGround = false;
  resetPosture();
  staffCooldown = 0;
  attackCharge = 1;
  damageVignette.style.opacity = '0';
  player.vel.set(0, 0, 0);
  player.health = state.player?.health ?? player.maxHealth;
  player.hunger = state.player?.hunger ?? player.maxHunger;
  const saved = state.player;
  player.saturation = saved?.saturation ?? 5;
  player.exhaustion = saved?.exhaustion ?? 0;
  player.foodTimer = saved?.foodTimer ?? 0;
  const swimming = saved?.swimming === true;
  const height = swimming ? SWIM_HEIGHT : saved?.sneaking ? CROUCH_HEIGHT : STANDING_HEIGHT;
  if (saved && !collidesAt(saved.x, saved.y, saved.z, PLAYER_RADIUS, height)) {
    player.pos.set(saved.x, saved.y, saved.z);
    player.yaw = saved.yaw;
    player.pitch = saved.pitch;
    player.peakY = Math.max(saved.y, saved.peakY ?? saved.y);
    player.vel.y = saved.vy ?? 0;
    player.air = saved.air ?? 15;
    player.height = height;
    player.swimming = swimming;
    player.flying = isCreative() && saved.flying === true;
    player.sneaking = !swimming && height === CROUCH_HEIGHT;
    player.eye = swimming ? SWIM_EYE : player.sneaking ? CROUCH_EYE : EYE_HEIGHT;
    player.onGround = collidesAt(saved.x, saved.y - 0.001, saved.z, PLAYER_RADIUS, height);
    player.submerged = coveredByWater(getBlock, saved.x, saved.y + player.eye, saved.z);
  } else respawnAtCamp();
  for (const stack of state.pendingItems) {
    const left = insertStack(inventory, stack);
    if (left) dropAtPlayer({ ...stack, count: left });
  }
  resetInput();
  updateCamera(0);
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
  drawFrame(0);
}

function openWorldSettings() {
  if (isMenuOpen()) return;
  pauseInput();
  clearWorldConfirmation();
  currentSeedEl.textContent = world.seed;
  worldInput.value = '';
  modeSelect.value = gameMode;
  const camp = directionTo({ x: 0, z: 0 });
  const bed = bedSpawn ? ` · Bed ${directionTo(bedSpawn)}` : '';
  document.getElementById('world-rules').textContent = `${isCreative() ? 'Creative' : 'Survival'} · Terrain v${world.generator}${bed}`;
  const death = lastDeath ? ` · Last death X ${lastDeath.x}, Z ${lastDeath.z}` : '';
  document.getElementById('world-position').textContent = `X ${Math.floor(player.pos.x)} · Y ${Math.floor(player.pos.y)} · Z ${Math.floor(player.pos.z)} · Camp ${camp}${death}`;
  worldMessage.textContent = saveMessage();
  btnRestoreWorld.disabled = !previousWorld;
  document.getElementById('btn-export-legacy').classList.toggle('hidden', saveStore.legacyRaw === null);
  document.getElementById('btn-export-save').classList.toggle('hidden', saveStore.recoveryRaw === null);
  worldModal.showModal();
}

function clearWorldConfirmation() {
  pendingWorldChange = null;
  worldConfirm.classList.add('hidden');
}

function confirmWorldChange(next, label, description) {
  if (!saveStore.canWrite) {
    clearWorldConfirmation();
    worldMessage.textContent = saveMessage();
    return;
  }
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
  // Save both slots together. If the write fails, the current world stays intact.
  if (!saveStore.write(next, current)) {
    worldMessage.textContent = saveMessage();
    return;
  }
  previousWorld = current;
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
  const mode = modeSelect.value;
  confirmWorldChange(freshWorldState(seed, mode), 'Create and replace', `Start “${seed}” in ${mode} mode? Your current world becomes the one restore slot.`);
});
worldInput.addEventListener('input', clearWorldConfirmation);
modeSelect.addEventListener('change', clearWorldConfirmation);
document.getElementById('btn-random-seed').addEventListener('click', () => {
  clearWorldConfirmation();
  worldInput.value = randomSeed();
  worldInput.focus();
});
document.getElementById('btn-reset-world').addEventListener('click', () => {
  confirmWorldChange(freshWorldState(world.seed, gameMode, world.generator), 'Reset this seed', 'Reset the terrain edits, inventory and progress for this seed? You can restore the current world from the backup slot.');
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
function downloadSave(raw, filename) {
  if (raw === null) return;
  const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

document.getElementById('btn-export-legacy').addEventListener('click', () => {
  downloadSave(saveStore.legacyRaw, 'terracraft-preset-world-backup.json');
});
document.getElementById('btn-export-save').addEventListener('click', () => {
  downloadSave(saveStore.recoveryRaw, 'terracraft-stored-save.json');
});

// ============================================================================
// 10. MOBS (PASSIVE ANIMALS & HOSTILE NIGHT MOBS) + MAGIC PROJECTILES
// ============================================================================
const mobs = [];
const projectiles = [];
const MOB_RULES = {
  sheep: { height: 1.3, radius: 0.38, hp: 8 }, cow: { height: 1.3, radius: 0.4, hp: 10 },
  chicken: { height: 0.8, radius: 0.24, hp: 4 }, pig: { height: 1, radius: 0.36, hp: 10 },
  zombie: { height: 1.85, radius: 0.24, hp: 20, hostile: true, burns: true },
  skeleton: { height: 1.85, radius: 0.24, hp: 20, hostile: true, burns: true },
  spider: { height: 0.75, radius: 0.45, hp: 16, hostile: true }
};
const WILDLIFE = ['sheep', 'cow', 'chicken', 'pig'];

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

  let legs = [], wool = null, bare = null;
  if (type === 'sheep') {
    wool = makeBox(0.75, 0.65, 1.05, 0xe8dfc9, 0, 0.68, 0);
    bare = makeBox(0.58, 0.49, 0.89, 0x9b785e, 0, 0.62, 0);
    bare.visible = false;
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
  } else if (type === 'chicken') {
    makeBox(0.37, 0.34, 0.44, 0xf4ecd9, 0, 0.35, 0);
    makeBox(0.27, 0.33, 0.23, 0xfff3d9, 0, 0.58, 0.20);
    makeBox(0.16, 0.07, 0.16, 0xdcb268, 0, 0.57, 0.35);
    makeBox(0.09, 0.10, 0.05, 0xc64c45, 0, 0.48, 0.31);
    for (const sign of [-1, 1]) {
      makeBox(0.1, 0.17, 0.3, 0xd7cbba, sign * 0.18, 0.37, -0.02);
      makeBox(0.03, 0.05, 0.03, 0x382e33, sign * 0.12, 0.66, 0.29);
      legs.push(makeBox(0.065, 0.2, 0.075, 0xb38449, sign * 0.08, 0.1, 0.05));
    }
  } else if (type === 'pig') {
    makeBox(0.73, 0.56, 1.0, 0xd58e90, 0, 0.55, 0);
    makeBox(0.48, 0.46, 0.4, 0xe69d9b, 0, 0.64, 0.51);
    makeBox(0.25, 0.16, 0.14, 0xc98985, 0, 0.60, 0.76);
    for (const sign of [-1, 1]) {
      makeBox(0.055, 0.055, 0.035, 0x453842, sign * 0.15, 0.71, 0.72);
      makeBox(0.13, 0.15, 0.115, 0xd18b87, sign * 0.17, 0.87, 0.42);
      for (const front of [0.34, -0.34]) legs.push(makeBox(0.17, 0.31, 0.18, 0xb77378, sign * 0.22, 0.155, front));
    }
  } else if (type === 'spider') {
    makeBox(0.65, 0.53, 0.62, 0x413345, 0, 0.41, -0.18);
    makeBox(0.47, 0.32, 0.5, 0x56404c, 0, 0.32, 0.29);
    for (const sign of [-1, 1]) {
      makeBox(0.08, 0.07, 0.035, 0xe07766, sign * 0.135, 0.38, 0.55);
      makeBox(0.047, 0.045, 0.035, 0xf49d77, sign * 0.045, 0.36, 0.55);
      for (let i = 0; i < 4; i++) {
        const leg = makeBox(0.60, 0.09, 0.10, i % 2 ? 0x574456 : 0x4a3548, sign * 0.43, 0.20, -0.29 + i * 0.17);
        leg.rotation.set(0, sign * (0.62 - 0.42 * i), -sign * 0.34);
        legs.push(leg);
      }
    }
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
  return { group, legs, wool, bare };
}

function findSurfaceY(x, z) {
  for (let y = WORLD_HEIGHT - 1; y >= 0; y--) {
    const id = getBlock(x, y, z);
    if (id === BLOCK_ID.WATER) return y + 1;
    if (id === BLOCK_ID.LEAVES || id === BLOCK_ID.PINE_LEAVES || isDoor(id)) continue;
    const box = collisionBox(id);
    if (box) return y + box[4];
  }
  return 1;
}

function spawnMob(type, x, z, feetY = null) {
  const bx = Math.floor(x), bz = Math.floor(z);
  const by = feetY ?? findSurfaceY(bx, bz);
  const rule = MOB_RULES[type];
  const px = bx + 0.5, pz = bz + 0.5;
  if (!rule || !isSolidBlock(getBlock(bx, Math.floor(by - 0.01), bz)) || getBlock(bx, Math.floor(by), bz) === BLOCK_ID.WATER
    || collidesAt(px, by, pz, rule.radius, rule.height) || mobs.some((m) => m.pos.distanceToSquared({ x: px, y: by, z: pz }) < 1)) return null;
  const { group, legs, wool, bare } = createMobMesh(type);
  group.position.set(px, by, pz);
  const mob = {
    type, isHostile: Boolean(rule.hostile), group, legs, wool, bare, shorn: false,
    height: rule.height, radius: rule.radius, hp: rule.hp, pos: group.position,
    vel: new THREE.Vector3(), yaw: Math.random() * Math.PI * 2,
    hurtTimer: 0, lastDamage: 0, fleeTimer: 0, chillTimer: 0, aiTimer: 1 + Math.random() * 2, attackCooldown: 0, walkPhase: Math.random() * 6
  };
  mobs.push(mob);
  return mob;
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
  spawnMob('chicken', player.pos.x + 3, player.pos.z - 5);
  spawnMob('pig', player.pos.x - 5, player.pos.z - 7);
}

function setMobTint(mob, hexColor) {
  mob.group.traverse((child) => {
    if (child.isMesh && child.material) {
      child.material.emissive.setHex(hexColor);
    }
  });
}

function damageMob(mob, amount, knockDir, applyChill = false) {
  const damage = amount - (mob.hurtTimer > 0 ? mob.lastDamage : 0);
  if (damage <= 0) return false;
  mob.lastDamage = amount;
  mob.hp -= damage;
  if (!mob.isHostile) mob.fleeTimer = 3.1;
  mob.hurtTimer = 0.28;
  if (applyChill) mob.chillTimer = 4.5;
  setMobTint(mob, 0xaa1111);

  if (knockDir) {
    mob.vel.x = knockDir.x * 6.5;
    mob.vel.z = knockDir.z * 6.5;
    mob.vel.y = 4.5;
  }

  if (mob.hp <= 0) {
    const spoils = {
      sheep: [...(mob.shorn ? [] : [[ITEM_ID.WOOL, 1]]), [ITEM_ID.RAW_MEAT, 1]],
      cow: [[ITEM_ID.RAW_MEAT, 2], [ITEM_ID.LEATHER, 2]],
      chicken: [[ITEM_ID.RAW_CHICKEN, 1], [ITEM_ID.FEATHER, 2]], pig: [[ITEM_ID.RAW_PORK, 2]],
      zombie: [[ITEM_ID.RAW_IRON, 1]], skeleton: [[ITEM_ID.COAL, 2], [ITEM_ID.ARROW, 2]], spider: [[ITEM_ID.STRING, 1 + Math.floor(Math.random() * 2)]]
    }[mob.type];
    for (const [id, n] of spoils) drops.spawn(makeStack(id, n), mob.pos.x, mob.pos.y + 0.44, mob.pos.z,
      { dx: (Math.random() - 0.5) * 1.8, dz: (Math.random() - 0.5) * 1.8 });
    disposeMob(mob);
    const idx = mobs.indexOf(mob);
    if (idx !== -1) mobs.splice(idx, 1);
  }
  return true;
}

const arrowGeometry = new THREE.BoxGeometry(0.055, 0.055, 0.45);
const arrowMaterial = new THREE.MeshLambertMaterial({ color: 0xd3af76 });
const arrowAxis = new THREE.Vector3(0, 0, 1);

function skeletonAim(mob) {
  const origin = new THREE.Vector3(mob.pos.x, mob.pos.y + 1.39, mob.pos.z);
  const direction = player.pos.clone().sub(origin);
  direction.y += player.height * 0.53;
  const distance = direction.length();
  if (distance === 0 || distance > 16 || castVoxelRay(getBlock, origin, direction.normalize(), distance)) return null;
  return { origin, direction };
}

function launchArrow(origin, direction, speed, lift, playerShot, damage) {
  const mesh = new THREE.Mesh(arrowGeometry, arrowMaterial);
  mesh.position.copy(origin);
  mesh.quaternion.setFromUnitVectors(arrowAxis, direction);
  const vel = direction.clone().multiplyScalar(speed);
  vel.y += lift;
  scene.add(mesh);
  projectiles.push({ mesh, arrow: true, vel, playerShot, damage, life: playerShot ? 4 : 2.5 });
  audio.play('bow');
}

function shootSkeletonArrow(aim) { launchArrow(aim.origin, aim.direction, 20, 1.15, false, 3); }

function fireBow(seconds) {
  if (!isCreative()) {
    const ammo = inventory.findIndex((slot) => slot?.id === ITEM_ID.ARROW);
    if (ammo < 0) return;
    takeSlot(inventory, ammo);
  }
  const power = bowPower(seconds);
  const { x, y, z } = playerEye();
  launchArrow(new THREE.Vector3(x, y - 0.075, z), lookDirection(), 7 + power * 29, 0, true, 2 + power * 7);
  wearTool(1);
  buildHotbar();
  effects.swing();
  placeCooldown = 0.16;
}

function stepArrow(arrow, dt) {
  dt = Math.min(dt, arrow.life);
  arrow.life -= dt;
  const pos = arrow.mesh.position;
  const submerged = coveredByWater(getBlock, pos.x, pos.y, pos.z);
  if (submerged) arrow.vel.multiplyScalar(Math.exp(-dt * 3));
  arrow.vel.y -= dt * 8.5;
  const direction = arrow.vel.clone().normalize();
  const distance = arrow.vel.length() * dt;
  const wall = castVoxelRay(getBlock, pos, direction, distance);
  let reach = wall?.distance ?? distance + 1e-8;
  if (arrow.playerShot) {
    let target = null;
    for (const mob of mobs) {
      const hit = rayBoxEntry(pos, direction, reach, mob.pos, mob.radius + 0.035, mob.height);
      if (hit !== null && hit < reach) { reach = hit; target = mob; }
    }
    if (target) {
      damageMob(target, arrow.damage, direction.clone().setY(0).normalize().multiplyScalar(0.52));
      return true;
    }
  } else {
    const hit = rayBoxEntry(pos, direction, reach, player.pos, PLAYER_RADIUS + 0.03, player.height);
    if (hit !== null && hit < reach) {
      damagePlayer(arrow.damage, pos);
      return true;
    }
  }
  if (wall) {
    const { x, y, z } = pos.addScaledVector(direction, Math.max(0, wall.distance - 0.14));
    effects.burst(x, y, z, 0xbca389, 4, 0.35);
    if (arrow.playerShot && !isCreative()) drops.spawn(makeStack(ITEM_ID.ARROW), x, y, z, { dy: 0.9, delay: 0.65 });
    return true;
  }
  pos.addScaledVector(arrow.vel, dt);
  arrow.mesh.quaternion.setFromUnitVectors(arrowAxis, direction);
  return arrow.life <= 0;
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
  effects.swing();
  audio.play('cast');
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
    if (p.arrow) {
      if (stepArrow(p, dt)) {
        scene.remove(p.mesh);
        projectiles.splice(i, 1);
      }
      continue;
    }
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

function nearTorch(x, y, z, reach = 7) {
  return nearbyTorches.some((t) => Math.abs(t.x - x) + Math.abs(t.y - y) + Math.abs(t.z - z) < reach);
}

function updateMobs(dt, isNight) {
  // Wildlife roams by day. Hostile spawns avoid nearby torchlight and Creative players.
  if (Math.random() < dt * 0.38) {
    const passiveCount = mobs.filter((m) => !m.isHostile).length;
    const hostileCount = mobs.length - passiveCount;
    const angle = Math.random() * Math.PI * 2;
    const dist = 11 + Math.random() * 15;
    const sx = player.pos.x + Math.cos(angle) * dist;
    const sz = player.pos.z + Math.sin(angle) * dist;
    if (!isCreative() && hostileCount < 6) {
      const playerUnderground = !hasOpenSky(player.pos.x, player.pos.y + player.height, player.pos.z);
      if (playerUnderground) {
        const bx = Math.floor(sx), bz = Math.floor(sz), by = Math.floor(player.pos.y);
        for (let y = Math.min(WORLD_HEIGHT - 2, by + 3); y > Math.max(1, by - 5); y--) {
          if (!isSolidBlock(getBlock(bx, y - 1, bz)) || isSolidBlock(getBlock(bx, y, bz)) || hasOpenSky(bx + 0.5, y + 0.75, bz + 0.5) || nearTorch(sx, y, sz)) continue;
          if (spawnMob('spider', sx, sz, y)) break;
        }
      }
      if (isNight && !nearTorch(sx, findSurfaceY(Math.floor(sx), Math.floor(sz)), sz)) {
        const roll = Math.random();
        spawnMob(roll < 0.48 ? 'zombie' : roll < 0.80 ? 'skeleton' : 'spider', sx, sz);
      }
    }
    if ((!isNight || isCreative()) && passiveCount < 8) spawnMob(WILDLIFE[(Math.random() * WILDLIFE.length) | 0], sx, sz);
  }

  for (let i = mobs.length - 1; i >= 0; i--) {
    const m = mobs[i];

    if (MOB_RULES[m.type].burns && !isNight && Math.random() < dt * 0.5 && hasOpenSky(m.pos.x, m.pos.y + m.height, m.pos.z)) {
      damageMob(m, 3, null, false);
      if (m.hp <= 0) continue;
    }
    if (m.shorn && Math.random() < dt * 0.05 && getBlock(Math.floor(m.pos.x), Math.floor(m.pos.y - 0.02), Math.floor(m.pos.z)) === BLOCK_ID.GRASS) setSheepWool(m, true);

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

    let speed = m.isHostile ? (m.type === 'skeleton' ? 2.6 : m.type === 'spider' ? 3.25 : 2.9) : 1.4;
    if (m.chillTimer > 0) speed *= 0.42;

    if (m.isHostile && !isCreative() && distToPlayer < 22 && Math.abs(player.pos.y - m.pos.y) < 11) {
      m.yaw = Math.atan2(toPlayerX, toPlayerZ);
      const aim = m.type === 'skeleton' && distToPlayer <= 16 ? skeletonAim(m) : null;
      const pace = aim ? (distToPlayer > 9 ? 0.6 : distToPlayer < 4 ? -0.65 : 0) : distToPlayer > 1.18 ? 1 : 0;
      const ease = Math.min(1, dt * 8);
      m.vel.x += (Math.sin(m.yaw) * speed * pace - m.vel.x) * ease;
      m.vel.z += (Math.cos(m.yaw) * speed * pace - m.vel.z) * ease;
      if (m.attackCooldown <= 0 && aim && m.chillTimer <= 0) {
        m.attackCooldown = 2.4;
        shootSkeletonArrow(aim);
      } else if (m.attackCooldown <= 0 && m.type !== 'skeleton' && canMeleeAttack(getBlock, m.pos, player.pos)) {
        m.attackCooldown = 1.25;
        damagePlayer(m.type === 'spider' ? 2 : 3, m.pos);
      }
    } else {
      m.aiTimer -= dt;
      m.fleeTimer = Math.max(0, m.fleeTimer - dt);
      if (m.fleeTimer > 0) {
        speed *= 2;
        m.yaw = Math.atan2(-toPlayerX, -toPlayerZ);
      } else if (m.aiTimer <= 0) {
        m.aiTimer = 2 + Math.random() * 3;
        m.yaw = Math.random() * Math.PI * 2;
      }
      const moving = m.fleeTimer > 0 || m.aiTimer > 1.0;
      const targetVx = moving ? Math.sin(m.yaw) * speed : 0;
      const targetVz = moving ? Math.cos(m.yaw) * speed : 0;
      m.vel.x += (targetVx - m.vel.x) * Math.min(1, dt * 6);
      m.vel.z += (targetVz - m.vel.z) * Math.min(1, dt * 6);
    }

    // Use the same shape and precise ground heights as the player.
    const nextX = m.pos.x + m.vel.x * dt, nextZ = m.pos.z + m.vel.z * dt;
    const grounded = m.vel.y <= 0 && collidesAt(m.pos.x, m.pos.y - 0.018, m.pos.z, m.radius, m.height);
    const stepTo = (x, z) => {
      if (!collidesAt(x, m.pos.y, z, m.radius, m.height)) { m.pos.x = x; m.pos.z = z; return true; }
      const step = grounded ? shortStep(getBlock, x, m.pos.y, z, m.radius, m.height) : null;
      if (step === null) return false;
      m.pos.set(x, step, z);
      return true;
    };
    const movedX = stepTo(nextX, m.pos.z), movedZ = stepTo(m.pos.x, nextZ);
    if ((!movedX || !movedZ) && grounded && !collidesAt(nextX, m.pos.y + 1.04, nextZ, m.radius, m.height)) m.vel.y = JUMP_SPEED;
    const swimmer = coveredByWater(getBlock, m.pos.x, m.pos.y + 0.32, m.pos.z);
    m.vel.y = swimmer ? Math.min(2.8, m.vel.y + dt * 12) : Math.max(-16, m.vel.y - GRAVITY * dt);
    const nextY = m.pos.y + m.vel.y * dt;
    const stop = sweepVertical(getBlock, m.pos.x, m.pos.y, m.pos.z, nextY, m.radius, m.height);
    m.pos.y = stop ?? nextY;
    if (stop !== null) m.vel.y = 0;

    m.group.rotation.y = m.yaw;

    // Leg swing animation
    const horizSpeed = Math.hypot(m.vel.x, m.vel.z);
    if (horizSpeed > 0.25) {
      m.walkPhase += dt * horizSpeed * 3.5;
      const swing = Math.sin(m.walkPhase) * 0.55;
      m.legs.forEach((leg, i) => { leg.rotation.x = swing * (i % 4 === 0 || i % 4 === 3 ? 1 : -1); });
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
let miningChipTime = 0;
let blockBreakDelay = 0;
let attackCharge = 1;
let placeCooldown = 0;
let eating = null;
let bowDrawing = null;
let guardProgress = 0;
let useLatched = false;
let pickUpHintShown = false;

function playerEye() {
  return { x: player.pos.x, y: player.pos.y + player.eye, z: player.pos.z };
}

function lookDirection() {
  const cp = Math.cos(player.pitch);
  return new THREE.Vector3(-Math.sin(player.yaw) * cp, Math.sin(player.pitch), -Math.cos(player.yaw) * cp);
}

function getTargetBlockHit(includeWater = false) {
  const hit = castVoxelRay(getBlock, playerEye(), lookDirection(), BLOCK_REACH,
    (id) => id !== BLOCK_ID.AIR && (includeWater || id !== BLOCK_ID.WATER), true);
  if (!hit) return null;
  return {
    breakPos: hit,
    placePos: { x: hit.x + hit.normalX, y: hit.y + hit.normalY, z: hit.z + hit.normalZ }
  };
}

function getTargetMobHit() {
  if (mobs.length === 0) return null;
  const eye = playerEye(), direction = lookDirection();
  const blockHit = castVoxelRay(getBlock, eye, direction, ATTACK_REACH);
  raycaster.ray.origin.set(eye.x, eye.y, eye.z);
  raycaster.ray.direction.copy(direction);
  raycaster.far = blockHit?.distance ?? ATTACK_REACH;

  let closestMob = null, closestDist = raycaster.far;
  for (const mob of mobs) {
    if (mob.pos.distanceToSquared(player.pos) > 6 ** 2) continue;
    mob.group.updateMatrixWorld(true);
    const hits = raycaster.intersectObjects(mob.group.children, false);
    const hit = hits.find(({ object }) => object.visible);
    if (hit && hit.distance < closestDist) {
      closestDist = hit.distance;
      closestMob = mob;
    }
  }
  return closestMob;
}

function setSheepWool(sheep, grown) {
  sheep.shorn = !grown;
  sheep.wool.visible = grown;
  sheep.bare.visible = !grown;
}

function shearTargetSheep() {
  const sheep = getTargetMobHit();
  if (sheep?.type !== 'sheep' || sheep.shorn) return false;
  setSheepWool(sheep, false);
  const wool = makeStack(ITEM_ID.WOOL, 2 + Number(Math.random() < 0.5));
  drops.spawn(wool, sheep.pos.x, sheep.pos.y + 0.65, sheep.pos.z);
  wearTool(1);
  effects.swing();
  audio.play('chip', 'cloth');
  return true;
}

function tryAttackMob() {
  const mob = getTargetMobHit();
  if (!mob) return false;
  const item = ITEM_DEFS[heldItem()];
  const charge = attackCharge;
  attackCharge = 0;
  const critical = charge > 0.9 && !player.onGround && !player.inWater && player.vel.y < -0.85 && !player.sprinting;
  exhaust(player, 0.1);
  const damage = attackDamage(item?.damage ?? 1, charge, critical);
  effects.swing();
  audio.play('hit');
  effects.burst(mob.pos.x, mob.pos.y + mob.height * 0.58, mob.pos.z, critical ? 0xffe2a5 : 0xdd887e, critical ? 15 : 6, 0.75);
  const knock = charge > 0.65 ? lookDirection().setY(0).normalize().multiplyScalar(player.sprinting ? 1.25 : 0.65) : null;
  if (!damageMob(mob, damage, knock, false)) return true;
  if (item?.type === 'weapon' && charge >= 0.9 && player.onGround && !player.sprinting && !player.inWater) {
    for (const neighbor of [...mobs]) {
      if (neighbor !== mob && canMeleeAttack(getBlock, mob.pos, neighbor.pos)) damageMob(neighbor, 1, knock, false);
    }
  }
  wearTool(item?.type === 'tool' ? 2 : 1);
  return true;
}

function startMiningOrAttack() {
  if (isMenuOpen() || guardProgress || bowDrawing || eating) return;
  if (tryAttackMob()) return;
  isMiningHeld = true;
  effects.swing();
  const target = getTargetBlockHit()?.breakPos;
  if (target && (isCreative() || BLOCK_DEFS[target.id]?.hardness === 0)) updateMining(0.05);
  else if (!target) {
    attackCharge = 0;
    audio.play('swing');
  }
}

function resetMining() {
  miningProgress = 0;
  miningTargetKey = '';
  miningChipTime = 0;
  effects.setCrack(null, 0);
}

function surfaceSound(id) {
  if (id === BLOCK_ID.GRAVEL) return 'gravel';
  if (id === BLOCK_ID.SAND) return 'sand';
  if (id === BLOCK_ID.ICE) return 'ice';
  return BLOCK_DEFS[id]?.category ?? 'dirt';
}

const PARTICLE_COLORS = { dirt: 0x946648, wood: 0xa3764d, foliage: 0x6a9c4f, stone: 0x979ba1, sand: 0xdfc998, gravel: 0x9d958e, glass: 0xaedbe1, cloth: 0xceb899, ice: 0x9fdfed, torch: 0xe0a45f };
function updateMining(dt) {
  blockBreakDelay = Math.max(0, blockBreakDelay - dt);
  if (!isMiningHeld || blockBreakDelay > 0) return resetMining();
  const target = getTargetBlockHit()?.breakPos;
  if (!target) return resetMining();
  const { x, y, z, id } = target;
  const blockDef = BLOCK_DEFS[id];
  if (!blockDef || !Number.isFinite(blockDef.hardness)) return resetMining();
  const key = `${x},${y},${z}:${id}`;
  if (key !== miningTargetKey) {
    miningTargetKey = key;
    miningProgress = 0;
    miningChipTime = 0;
  }
  const stats = miningStats(id, heldItem(), { airborne: !player.onGround, submerged: player.submerged });
  miningProgress += isCreative() ? 1 : dt / stats.duration;
  miningChipTime -= dt;
  const material = surfaceSound(id);
  const color = PARTICLE_COLORS[material] ?? 0x8e8e8e;
  if (miningProgress < 1) {
    if (miningChipTime <= 0) {
      const reach = target.distance + 0.025;
      const eye = playerEye(), dir = lookDirection();
      effects.burst(eye.x + dir.x * reach, eye.y + dir.y * reach, eye.z + dir.z * reach, color, 3, 0.42);
      effects.swing();
      audio.play('chip', material);
      miningChipTime = 0.22;
    }
    return effects.setCrack(target, miningProgress);
  }
  resetMining();
  blockBreakDelay = isCreative() ? 0.075 : 0.19;
  removeWorldBlock(x, y, z, { harvest: stats.harvest, mined: true, direction: target });
  effects.burst(x + 0.5, y + 0.35, z + 0.5, color, 17, 1.15);
  audio.play('break', material);
  if (isCreative()) return;
  exhaust(player, 0.005);
  if (!stats.harvest) {
    const tier = requiredMiningTier(id);
    showToast(tier === 3 ? 'Use an iron pickaxe or better to collect this ore.'
      : tier === 2 ? 'Use a stone pickaxe or better to collect this ore.' : 'Use a pickaxe to collect this block.');
  }
  const type = ITEM_DEFS[heldItem()]?.type;
  if (type === 'tool' || type === 'weapon' || (type === 'shears' && (id === BLOCK_ID.WOOL_BLOCK || id === BLOCK_ID.LEAVES || id === BLOCK_ID.PINE_LEAVES))) wearTool(type === 'weapon' ? 2 : 1);
}

function removeWorldBlock(x, y, z, { harvest = true, mined = false, direction } = {}) {
  const id = getBlock(x, y, z);
  const def = BLOCK_DEFS[id];
  if (!def || !Number.isFinite(def.hardness)) return false;
  const cells = pairedCells(getBlock, x, y, z);
  for (const p of cells) {
    setBlock(p.x, p.y, p.z, BLOCK_ID.AIR);
    garden.remove(p.x, p.y, p.z);
    if (bedSpawn && p.x === bedSpawn.x && p.y === bedSpawn.y && p.z === bedSpawn.z) bedSpawn = null;
  }
  const loot = (item, count = 1, trackMining = mined) => drops.spawn(makeStack(item, count), x + 0.5, y + 0.42, z + 0.5,
    { mined: trackMining, dx: (direction?.normalX ?? 0) * 0.9, dz: (direction?.normalZ ?? 0) * 0.9 });
  const storage = id === BLOCK_ID.CHEST ? chests : id === BLOCK_ID.FURNACE ? furnaces : null;
  if (storage) {
    const key = cellKey(x, y, z);
    // Preserve stored items (and their wear) even when breaking a station in Creative.
    for (const stack of storage.get(key)?.slots ?? []) if (stack) drops.spawn(stack, x + 0.5, y + 0.5, z + 0.5,
      { dx: (Math.random() - 0.5) * 1.55, dz: (Math.random() - 0.5) * 1.55 });
    storage.delete(key);
  }
  if (!isCreative() && harvest) {
    if (cropStage(id) === CROP_MAX_STAGE) {
      loot(ITEM_ID.WHEAT);
      loot(ITEM_ID.SEEDS, 1 + Math.floor(Math.random() * 3));
      if (!guide.wheat) { guide.wheat = true; renderGuide(); }
    } else if (id === BLOCK_ID.GRAVEL && Math.random() < 0.16) loot(ITEM_ID.FLINT);
    else if (id === BLOCK_ID.LEAVES || id === BLOCK_ID.PINE_LEAVES) {
      if (ITEM_DEFS[heldItem()]?.type === 'shears' && mined) loot(id);
      else {
        const roll = Math.random();
        if (roll < 0.12) loot(BLOCK_ID.SAPLING);
        else if (roll < 0.22) loot(ITEM_ID.STICK);
        else if (roll < 0.26) loot(ITEM_ID.APPLE);
      }
    } else if (def.drop) {
      loot(def.drop);
      if (id === BLOCK_ID.GRASS && world.generator === 1 && Math.random() < 0.24) loot(ITEM_ID.SEEDS);
      if (id === BLOCK_ID.WOOD && mined && !pickUpHintShown) {
        pickUpHintShown = true;
        showToast('Walk over dropped logs to pick them up.');
      }
      if (id === BLOCK_ID.DIAMOND_ORE && !guide.diamond) { guide.diamond = true; renderGuide(); }
    }
  }
  for (const p of cells) checkAttachmentSupport(p.x, p.y, p.z);
  return true;
}

function checkAttachmentSupport(x, y, z) {
  const support = getBlock(x, y, z);
  const upper = getBlock(x, y + 1, z), door = doorState(upper);
  if ((!supportsOnTop(support) && (isBed(upper) || (door && !door.upper)))
    || (cropStage(upper) >= 0 && !isFarmland(support))
    || ((upper === BLOCK_ID.SAPLING || upper === BLOCK_ID.TALL_GRASS) && !supportsSapling(support))) {
    removeWorldBlock(x, y + 1, z);
  }
  if (isFullCube(support)) return;
  for (let facing = 0; facing < DIRECTIONS.length; facing++) {
    const [dx, dz] = DIRECTIONS[facing];
    if (getBlock(x - dx, y, z - dz) === ladderID(facing)) removeWorldBlock(x - dx, y, z - dz);
  }
}

function blockOverlapsPlayer(bx, by, bz, id = BLOCK_ID.STONE) {
  const { x, y, z } = player.pos;
  return boxOverlapsPlayer(collisionBox(id), bx, by, bz, x, y, z, PLAYER_RADIUS, player.height);
}

const wantsSneak = () => keys.ShiftLeft || keys.ShiftRight || touchSneak;
const useHeld = () => mouseUseHeld || touchUseHeld || keys.KeyF;

function currentShield() {
  if (heldItem() === ITEM_ID.SHIELD) return { slots: inventory, index: activeSlot };
  if (equipment[OFFHAND]?.id === ITEM_ID.SHIELD) return { slots: equipment, index: OFFHAND };
  return null;
}

function useOnce() { if (useHeld()) useLatched = true; }

function useBed(x, y, z) {
  const bed = bedPair(getBlock, x, y, z);
  if (!bed || !findBedRespawn(getBlock, bed)) return showToast('Leave room to stand beside the bed.');
  const changed = !bedSpawn || bed.x !== bedSpawn.x || bed.y !== bedSpawn.y || bed.z !== bedSpawn.z;
  bedSpawn = { x: bed.x, y: bed.y, z: bed.z };
  if (!guide.bed) { guide.bed = true; renderGuide(); }
  if (!canSleepAt(worldTime)) {
    showToast(changed ? 'Respawn set. You can sleep at night.' : 'You can only sleep at night.');
    if (changed) saveWorld(true);
    return;
  }
  if (!isCreative() && mobs.some((m) => m.isHostile && Math.abs(m.pos.y - y) <= 5 && Math.hypot(m.pos.x - x - 0.5, m.pos.z - z - 0.5) < 8)) {
    showToast(changed ? 'Respawn set, but monsters are too close to sleep.' : 'Monsters are too close to sleep.');
    if (changed) saveWorld(true);
    return;
  }
  resetInput();
  player.vel.set(0, 0, 0);
  sleepRemaining = reducedMotion.matches ? 0.18 : 0.6;
  sleepFade.classList.remove('hidden');
  // Delay the class toggle so the initial opacity takes effect before fading in.
  requestAnimationFrame(() => { if (sleepRemaining) sleepFade.classList.add('active'); });
  audio.play('sleep');
}

function finishSleep() {
  const dawn = dawnAfterSleep(day, worldTime);
  day = dawn.day;
  worldTime = dawn.time;
  sleepFade.classList.remove('active');
  // Let the new morning show through the fade without pausing input any longer.
  window.setTimeout(() => { if (!sleepRemaining) sleepFade.classList.add('hidden'); }, 300);
  updateDayNightAndLights(0);
  updateStatusHUD();
  drawFrame(0);
  saveWorld(true);
  showToast('A new morning.');
}

function useBlock(x, y, z, id) {
  if (id === BLOCK_ID.WORKBENCH) {
    audio.play('select');
    setCraftingOpen(true, 'table');
  } else if (id === BLOCK_ID.FURNACE) {
    audio.play('select');
    openFurnace(x, y, z);
  } else if (id === BLOCK_ID.CHEST) {
    if (isFullCube(getBlock(x, y + 1, z))) showToast('The chest needs space above its lid.');
    else {
      audio.play('chest');
      openChest(x, y, z);
    }
  } else if (isBed(id)) useBed(x, y, z);
  else if (isDoor(id)) {
    const cells = planDoorToggle(getBlock, x, y, z, blockOverlapsPlayer);
    if (!cells) showToast('Step back to move the door.');
    else {
      for (const p of cells) setBlock(p.x, p.y, p.z, p.id);
      effects.swing();
      audio.play('door');
    }
  } else return false;
  useOnce();
  return true;
}

function swapBucket(result) {
  if (isCreative()) return;
  takeSlot(inventory, activeSlot);
  if (!heldStack()) inventory[activeSlot] = makeStack(result);
  else if (insertStack(inventory, makeStack(result))) dropAtPlayer(makeStack(result));
  buildHotbar();
}

function placeHeldBlock(held, target) {
  if (!target || !isKnownItem(held)) return false;
  if (!isBlockId(held) && ![ITEM_ID.WOOD_DOOR, ITEM_ID.BED, ITEM_ID.LADDER, ITEM_ID.SEEDS, ITEM_ID.WATER_BUCKET].includes(held)) return false;
  const b = target.breakPos;
  const look = lookDirection();
  const facing = facingFromVector(look.x, look.z);
  const matchSlab = held === BLOCK_ID.OAK_SLAB && ((b.id === BLOCK_ID.OAK_SLAB && b.normalY === 1) || (b.id === BLOCK_ID.TOP_OAK_SLAB && b.normalY === -1));
  const p = matchSlab || isReplaceable(b.id) ? b : target.placePos;
  const { x, y, z } = p;
  if (y < 1 || y >= WORLD_HEIGHT) return false;
  const old = getBlock(x, y, z);
  if (!matchSlab && !isReplaceable(old) && old !== BLOCK_ID.WATER) return false;
  let cells;
  if (held === ITEM_ID.WOOD_DOOR) {
    cells = planDoorPlacement(getBlock, x, y, z, facing, blockOverlapsPlayer);
    if (!cells) { useOnce(); showToast('A door needs a flat floor and two clear blocks.'); return true; }
  } else if (held === ITEM_ID.BED) {
    cells = planBedPlacement(getBlock, x, y, z, facing, blockOverlapsPlayer);
    if (!cells) { useOnce(); showToast('A bed needs two clear blocks on a flat floor.'); return true; }
  } else {
    const soil = getBlock(x, y - 1, z);
    let id = held;
    if (held === ITEM_ID.LADDER) {
      if ((!b.normalX && !b.normalZ) || !isFullCube(b.id) || old === BLOCK_ID.WATER) return false;
      id = ladderID(facingFromVector(-b.normalX, -b.normalZ));
    } else if (held === ITEM_ID.SEEDS) {
      if (!isFarmland(soil) || old === BLOCK_ID.WATER) { useOnce(); showToast('Plant seeds on tilled soil.'); return true; }
      id = BLOCK_ID.WHEAT_0;
    } else if (held === BLOCK_ID.SAPLING) {
      if (!supportsSapling(soil) || old === BLOCK_ID.WATER) { useOnce(); showToast('Saplings need grass or dirt.'); return true; }
    } else if (held === ITEM_ID.WATER_BUCKET) {
      if (!isReplaceable(old)) return false;
      id = BLOCK_ID.WATER;
    } else if (held === BLOCK_ID.OAK_SLAB) {
      if (matchSlab) id = BLOCK_ID.PLANKS;
      else if (b.normalY < 0 || (b.normalY === 0 && playerEye().y + look.y * b.distance - b.y > 0.5)) id = BLOCK_ID.TOP_OAK_SLAB;
    }
    if (blockOverlapsPlayer(x, y, z, id)) return false;
    cells = [{ x, y, z, id }];
  }
  for (const cell of cells) setBlock(cell.x, cell.y, cell.z, cell.id);
  if (held === BLOCK_ID.FURNACE) placeFurnace(x, y, z);
  if (held === BLOCK_ID.CHEST) placeChest(x, y, z);
  if (held === ITEM_ID.SEEDS || held === BLOCK_ID.SAPLING) garden.plant(x, y, z);
  if (isFullCube(cells[0].id) && isFarmland(getBlock(x, y - 1, z))) {
    setBlock(x, y - 1, z, BLOCK_ID.DIRT);
    garden.remove(x, y - 1, z);
  }
  if (held === ITEM_ID.WATER_BUCKET) swapBucket(ITEM_ID.BUCKET);
  else if (!isCreative()) takeSlot(inventory, activeSlot);
  if (held === ITEM_ID.WATER_BUCKET || held === ITEM_ID.WOOD_DOOR || held === ITEM_ID.BED || held === BLOCK_ID.CHEST
    || held === BLOCK_ID.FURNACE || held === BLOCK_ID.WORKBENCH) useOnce();
  if ((held === BLOCK_ID.TORCH && !guide.torch) || (held === BLOCK_ID.CHEST && !guide.chest)) {
    if (held === BLOCK_ID.TORCH) guide.torch = true;
    else guide.chest = true;
    renderGuide();
  }
  buildHotbar();
  effects.swing();
  audio.play(held === ITEM_ID.WATER_BUCKET ? 'splash' : 'place', surfaceSound(cells[0].id));
  placeCooldown = 0.22;
  return true;
}

function useOrPlaceHeldItem() {
  if (isMenuOpen() || placeCooldown > 0 || eating || bowDrawing || guardProgress || useLatched) return;
  const held = heldItem(), item = ITEM_DEFS[held];
  const target = getTargetBlockHit(held === ITEM_ID.BUCKET);
  const b = target?.breakPos;
  if (b && !wantsSneak() && useBlock(b.x, b.y, b.z, b.id)) return;
  if (item?.type === 'staff') { fireElementalStaff(item.element); return; }
  if (item?.type === 'armor' && useHeld()) {
    const armorSlot = item.armorSlot;
    if (!equipment[armorSlot]) {
      equipment[armorSlot] = takeSlot(inventory, activeSlot);
      buildHotbar();
      audio.play('place', 'cloth');
      useOnce();
      return;
    }
  }
  if (item?.type === 'food' && player.hunger < player.maxHunger) {
    eating = { id: held, progress: 0, bite: 0 };
    return;
  }
  if (held === ITEM_ID.BOW) {
    if (isCreative() || getItemCount(ITEM_ID.ARROW)) {
      bowDrawing = { slot: activeSlot, time: 0 };
      isMiningHeld = false;
      resetMining();
    } else { useOnce(); showToast('You need arrows.'); }
    return;
  }
  if (held === ITEM_ID.SHEARS && shearTargetSheep()) { useOnce(); return; }
  if (held === ITEM_ID.BUCKET && b?.id === BLOCK_ID.WATER) {
    setBlock(b.x, b.y, b.z, BLOCK_ID.AIR);
    swapBucket(ITEM_ID.WATER_BUCKET);
    if (isCreative()) showToast('Water cleared.');
    useOnce();
    audio.play('splash');
    return;
  }
  if (item?.toolType === 'hoe' && b && supportsSapling(b.id) && isReplaceable(getBlock(b.x, b.y + 1, b.z))) {
    const { x, y, z } = b;
    if (getBlock(x, y + 1, z) === BLOCK_ID.TALL_GRASS) removeWorldBlock(x, y + 1, z);
    setBlock(x, y, z, isIrrigated(getBlock, x, y, z) ? BLOCK_ID.WET_FARMLAND : BLOCK_ID.FARMLAND);
    garden.plant(x, y, z);
    wearTool(1);
    useOnce();
    effects.swing();
    audio.play('place', 'dirt');
    return;
  }
  if (placeHeldBlock(held, target)) return;
  if (currentShield() && useHeld()) {
    guardProgress = Number.EPSILON;
    isMiningHeld = false;
    resetMining();
    return;
  }
  if (item?.type === 'food') { showToast('Already full.'); placeCooldown = 0.55; }
}

function stopEating() { eating = null; }
function stopUsing() { stopEating(); bowDrawing = null; guardProgress = 0; }

function finishUse() {
  if (useHeld()) return;
  const draw = bowDrawing;
  stopUsing();
  useLatched = false;
  if (!isMenuOpen() && draw?.time >= BOW_MIN_SECONDS && draw.slot === activeSlot && heldItem() === ITEM_ID.BOW) fireBow(draw.time);
}

function updateUse(dt) {
  placeCooldown = Math.max(0, placeCooldown - dt);
  if (!useHeld()) return finishUse();
  if (bowDrawing) { bowDrawing.time = Math.min(1, bowDrawing.time + dt); return; }
  if (guardProgress) {
    guardProgress = currentShield() ? Math.min(1, guardProgress + dt) : 0;
    return;
  }
  if (!eating) return useOrPlaceHeldItem();
  if (heldItem() !== eating.id) return stopEating();
  eating.progress += dt;
  if (eating.progress >= eating.bite) {
    audio.play('eat');
    const dir = lookDirection(), eye = playerEye();
    effects.burst(eye.x + dir.x * 0.62, eye.y + dir.y * 0.62 - 0.13, eye.z + dir.z * 0.62, 0xe2ac70, 4, 0.31);
    eating.bite += 0.25;
  }
  if (eating.progress < 1.6) return;
  const def = ITEM_DEFS[eating.id];
  if (!isCreative()) takeSlot(inventory, activeSlot);
  buildHotbar();
  eatFood(player, def);
  stopEating();
  placeCooldown = 0.36;
}

function updateGarden(dt) {
  garden.update(dt, {
    read: getBlock, write: setBlock, blocked: blockOverlapsPlayer,
    active: (x, z) => wantedChunks.has(chunkKey(chunkCoord(x), chunkCoord(z))),
    lit: (x, y, z) => ((worldTime >= 0.23 && worldTime < 0.77) && hasOpenSky(x + 0.5, y + 1, z + 0.5))
      || nearbyTorches.some((t) => Math.abs(t.x - x - 0.5) + Math.abs(t.y - y - 0.5) + Math.abs(t.z - z - 0.5) <= 6)
  });
}

// ============================================================================
// 12. DAY/NIGHT CYCLE & DYNAMIC TORCH LIGHTING
// ============================================================================
let worldTime = FIRST_MORNING;
let day = 1;
let statusUpdateAccum = 0;
let skyExposure = 1, skyExposureTarget = 1, skyCheckAccum = 1;

const underwaterSky = new THREE.Color(0x154c6a);
const daySky = new THREE.Color(0x87ceeb);
const sunsetSky = new THREE.Color(0xf97316);
const nightSky = new THREE.Color(0x0b1021);

function hasOpenSky(px, py, pz) {
  const x = Math.floor(px), z = Math.floor(pz);
  for (let y = Math.floor(py); y < WORLD_HEIGHT; y++) {
    const id = getBlock(x, y, z);
    if (isSolidBlock(id) && id !== BLOCK_ID.LEAVES && id !== BLOCK_ID.PINE_LEAVES) return false;
  }
  return true;
}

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

  if (player.submerged) skyColor.lerp(underwaterSky, 0.78);
  sky.update(player.pos, sunAngle, daylight, dt, world.hash, player.submerged);
  scene.fog.color.copy(skyColor);
  scene.fog.near = player.submerged ? 1.2 : VIEW_DISTANCE * 0.49;
  scene.fog.far = player.submerged ? 16 : VIEW_DISTANCE;

  skyCheckAccum += dt;
  if (skyCheckAccum >= 0.2) {
    skyCheckAccum = 0;
    skyExposureTarget = hasOpenSky(player.pos.x, player.pos.y + player.eye + 1, player.pos.z) ? 1 : 0.23;
  }
  skyExposure += (skyExposureTarget - skyExposure) * (dt > 0 ? Math.min(1, dt * 4) : 1);
  hemiLight.intensity = (0.16 + daylight * 0.78) * (0.35 + 0.65 * skyExposure);
  sunLight.intensity = (0.08 + daylight * 0.82) * skyExposure * skyExposure;
  sunLight.target.position.copy(player.pos);
  sunLight.position.copy(sky.sun.position);
  sunLight.position.y = Math.max(player.pos.y + 4, sunLight.position.y);
  grottoLight.visible = grottoLight.position.distanceToSquared(player.pos) < 22 ** 2;

  // Update nearest 6 Torch / Held Torch PointLights
  const lightSources = [];
  const heldId = heldItem();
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
  for (const furnace of furnaces.values()) {
    if (furnace.burn <= 0) continue;
    const x = furnace.x + 0.5, y = furnace.y + 1.12, z = furnace.z + 0.5;
    const distSq = (x - player.pos.x) ** 2 + (y - player.pos.y) ** 2 + (z - player.pos.z) ** 2;
    if (distSq < 12 ** 2) lightSources.push({ x, y, z, distSq, intensity: 1.55, color: 0xff9351 });
  }
  for (const bolt of projectiles) {
    if (bolt.arrow) continue;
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
let touchSprint = false, touchSneak = false, touchUseHeld = false, mouseUseHeld = false;
let lastForwardPress = -Infinity, lastJumpPress = -Infinity, doubleSprint = false;
let expectingUnlock = false, hadPointerLock = false;
let touchUIVisible = false;
let userManuallyToggledTouch = false;
let mouseLookFallback = false;
let draggingLook = false;
let pointerLockStartedAt = -Infinity;

function updateControlHints() {
  hudHintEl.textContent = touchUIVisible ? 'Left stick to move · Drag to look · Hold Mine / Hit'
    : document.pointerLockElement === canvas ? 'Ctrl / double-tap W sprint · Shift sneak · Q drop · E pack'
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
  if (world) { updateGuideTip(); buildHotbar(); }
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
  mouseUseHeld = touchUseHeld = touchSprint = touchSneak = doubleSprint = false;
  lastForwardPress = lastJumpPress = -Infinity;
  btnSprint.setAttribute('aria-pressed', 'false');
  btnSneak.setAttribute('aria-pressed', 'false');
  joyTouchId = lookTouchId = null;
  joyInput.x = joyInput.y = 0;
  joystickKnob.style.transform = '';
  for (const button of [btnJump, btnBreak, btnPlace]) button.classList.remove('pressed');
  resetMining();
  stopUsing();
  useLatched = false;
  placeCooldown = blockBreakDelay = 0;
  aimMeter.classList.add('hidden');
}

function pauseInput() {
  resetInput();
  if (document.pointerLockElement === canvas) {
    expectingUnlock = true;
    document.exitPointerLock?.();
  }
}

function tapJump() {
  if (!isCreative()) return;
  const now = performance.now();
  if (now - lastJumpPress <= 330) {
    player.flying = !player.flying;
    player.vel.y = 0;
    player.peakY = player.pos.y;
    lastJumpPress = -Infinity;
    audio.play('select');
  } else lastJumpPress = now;
}

function pickCreativeBlock() {
  const target = getTargetBlockHit(true)?.breakPos;
  if (!target) return;
  const id = target.id === BLOCK_ID.WATER ? ITEM_ID.WATER_BUCKET : isKnownItem(target.id) ? target.id : BLOCK_DEFS[target.id]?.drop;
  if (!isKnownItem(id)) return;
  const index = inventory.findIndex((slot) => slot?.id === id);
  if (index >= 0 && index < HOTBAR_COUNT) selectHotbarSlot(index);
  else {
    if (index >= HOTBAR_COUNT) [inventory[index], inventory[activeSlot]] = [inventory[activeSlot], inventory[index]];
    else {
      const empty = inventory.findIndex((slot) => !slot);
      if (empty >= HOTBAR_COUNT) inventory[empty] = inventory[activeSlot];
      inventory[empty >= 0 && empty < HOTBAR_COUNT ? empty : activeSlot] = makeStack(id);
      if (empty >= 0 && empty < HOTBAR_COUNT) selectHotbarSlot(empty);
    }
    stopUsing();
    resetMining();
    buildHotbar();
  }
}

window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.altKey || e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
  if (!e.ctrlKey && e.code === 'KeyE' && !worldModal.open) {
    e.preventDefault();
    if (!e.repeat) setCraftingOpen(!craftingModal.open);
    return;
  }
  if (!e.ctrlKey && e.code === 'KeyP' && !craftingModal.open) {
    e.preventDefault();
    if (!e.repeat) worldModal.open ? worldModal.close() : openWorldSettings();
    return;
  }
  if (isMenuOpen()) return;
  if (e.code === 'Escape' && document.pointerLockElement !== canvas) {
    if (!e.repeat) openWorldSettings();
    return;
  }
  const gameKey = /^(Key[WASDFQ]|Control(Left|Right)|Shift(Left|Right)|Space|Digit[1-9]|Arrow(Up|Down|Left|Right))$/;
  if (!gameKey.test(e.code)) return;
  if (e.code === 'Space' && e.target instanceof HTMLButtonElement && document.pointerLockElement !== canvas) return;
  keys[e.code] = true;
  if (e.code.startsWith('Arrow') || ['Space', 'KeyQ', 'KeyF', 'KeyW'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'KeyW') {
    const now = performance.now();
    doubleSprint = now - lastForwardPress < 275;
    lastForwardPress = now;
  }
  if (e.code === 'Space') tapJump();
  if (e.code === 'KeyF') useOrPlaceHeldItem();
  if (e.code === 'KeyQ') dropSelected(e.ctrlKey);
  if (/^Digit[1-9]$/.test(e.code)) selectHotbarSlot(Number(e.code.slice(5)) - 1);
});

window.addEventListener('keyup', (e) => {
  delete keys[e.code];
  if (e.code === 'KeyW') doubleSprint = false;
  if (e.code === 'KeyF') finishUse();
});
window.addEventListener('blur', resetInput);
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement === canvas) {
    pointerLockStartedAt = performance.now();
    hadPointerLock = true;
    expectingUnlock = false;
  } else {
    const userUnlock = hadPointerLock && !expectingUnlock;
    hadPointerLock = expectingUnlock = false;
    resetInput();
    if (userUnlock && !isMenuOpen() && !document.hidden && document.hasFocus()) openWorldSettings();
  }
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
  effects.turn(dx, dy);
  player.yaw -= dx * sensitivity;
  player.pitch = Math.max(-Math.PI / 2 + 0.01, Math.min(Math.PI / 2 - 0.01, player.pitch - dy * sensitivity));
}

window.addEventListener('mousemove', (e) => {
  if (isMenuOpen() || (document.pointerLockElement !== canvas && !draggingLook)) return;
  if (draggingLook && !(e.buttons & 1)) { draggingLook = false; return; }
  const { movementX: dx, movementY: dy } = e;
  // Recenter events can report an absolute jump to the browser origin as a delta,
  // even on the first click after locking. Ignore that jump, not fast mouse turns.
  const largeDelta = Math.abs(dx) > innerWidth * 0.33 || Math.abs(dy) > innerHeight * 0.33;
  const jumpedToOrigin = (dx === -e.clientX && dy === -e.clientY) || (dx === -e.screenX && dy === -e.screenY);
  if (!draggingLook && largeDelta && (jumpedToOrigin || performance.now() - pointerLockStartedAt < 300)) return;
  panView(dx, dy, 0.0022);
});

canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('mousedown', (e) => {
  if (isMenuOpen() || (document.pointerLockElement !== canvas && !mouseLookFallback)) return;
  if (e.button === 0) {
    if (mouseLookFallback && e.shiftKey) draggingLook = true;
    else startMiningOrAttack();
  } else if (e.button === 1 && isCreative()) {
    e.preventDefault();
    pickCreativeBlock();
  } else if (e.button === 2) {
    e.preventDefault();
    mouseUseHeld = true;
    useOrPlaceHeldItem();
  }
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 0) {
    isMiningHeld = draggingLook = false;
    resetMining();
  }
  if (e.button === 2) {
    mouseUseHeld = false;
    finishUse();
  }
});
canvas.addEventListener('wheel', (e) => {
  if (document.pointerLockElement !== canvas || isMenuOpen()) return;
  e.preventDefault();
  if (e.deltaY) selectHotbarSlot((activeSlot + Math.sign(e.deltaY) + HOTBAR_COUNT) % HOTBAR_COUNT);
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
  if (isMenuOpen()) return;
  if (!touchJumpHeld) tapJump();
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
  if (isMenuOpen()) return;
  btnBreak.classList.add('pressed');
  startMiningOrAttack();
}, { passive: false });

const releaseBreak = () => {
  isMiningHeld = false;
  resetMining();
  btnBreak.classList.remove('pressed');
};
btnBreak.addEventListener('touchend', releaseBreak);
btnBreak.addEventListener('touchcancel', releaseBreak);

btnPlace.addEventListener('touchstart', (e) => {
  e.preventDefault();
  e.stopPropagation();
  if (isMenuOpen()) return;
  btnPlace.classList.add('pressed');
  touchUseHeld = true;
  useOrPlaceHeldItem();
}, { passive: false });
const releaseUse = (event) => {
  btnPlace.classList.remove('pressed');
  touchUseHeld = false;
  if (event.type === 'touchcancel') { stopUsing(); useLatched = false; }
  else finishUse();
};
btnPlace.addEventListener('touchend', releaseUse);
btnPlace.addEventListener('touchcancel', releaseUse);
btnSprint.addEventListener('click', () => {
  touchSprint = !touchSprint;
  if (touchSprint) touchSneak = false;
  btnSprint.setAttribute('aria-pressed', String(touchSprint));
  btnSneak.setAttribute('aria-pressed', String(touchSneak));
});
btnSneak.addEventListener('click', () => {
  touchSneak = !touchSneak;
  if (touchSneak) touchSprint = false;
  btnSprint.setAttribute('aria-pressed', String(touchSprint));
  btnSneak.setAttribute('aria-pressed', String(touchSneak));
});

// ============================================================================
// 14. PLAYER PHYSICS, COLLISION & SURVIVAL TICK
// ============================================================================
function collidesAt(x, y, z, radius = PLAYER_RADIUS, height = STANDING_HEIGHT) {
  return overlapsVoxel(getBlock, x, y, z, radius, height);
}

function resetPosture() {
  player.inWater = player.submerged = player.sneaking = player.sprinting = player.swimming = player.climbing = player.flying = false;
  player.height = STANDING_HEIGHT;
  player.eye = EYE_HEIGHT;
  player.air = 15;
  player.drownTimer = player.stepDistance = player.bob = player.moved = 0;
  waterTint.classList.remove('active');
}

function respawnAtCamp() {
  const camp = world.spawn;
  const openDrySpot = (x, y, z) => sweepVertical(getBlock, x, y + 0.001, z, y - 0.01) !== null
    && getBlock(Math.floor(x), Math.floor(y), Math.floor(z)) !== BLOCK_ID.WATER && !collidesAt(x, y, z);
  const home = findBedRespawn(getBlock, bedSpawn);
  let spot = home ?? (openDrySpot(camp.x, camp.y, camp.z) ? camp : null);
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
  const starterTrunk = world.site.toWorld(-0.74, 4);
  player.yaw = home ? Math.atan2(spot.x - bedSpawn.x - 0.5, spot.z - bedSpawn.z - 0.5) : Math.atan2(spot.x - starterTrunk.x - 0.5, spot.z - starterTrunk.z - 0.5);
  player.pitch = -0.09;
  player.onGround = true;
  player.peakY = spot.y;
  resetPosture();
  resetInput();
}

function updatePlayer(dt) {
  player.hurtCooldown = Math.max(0, player.hurtCooldown - dt);
  if (player.hurtFlash > 0) {
    player.hurtFlash = Math.max(0, player.hurtFlash - dt);
    if (!player.hurtFlash) damageVignette.style.opacity = '0';
  }
  const pos = player.pos;
  const wasGrounded = player.onGround;
  const oldX = pos.x, oldZ = pos.z;
  player.inWater = coveredByWater(getBlock, pos.x, pos.y + 0.23, pos.z);
  const sneak = wantsSneak();
  let forward = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - joyInput.y;
  let right = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joyInput.x;
  const length = Math.hypot(forward, right);
  if (length > 1) { forward /= length; right /= length; }
  const sprintKey = keys.ControlLeft || keys.ControlRight || doubleSprint || touchSprint;
  const sprint = Boolean(sprintKey && forward > 0.1 && !sneak && (isCreative() || player.hunger > 6) && !eating && !bowDrawing && !guardProgress);
  const standingBlocked = collidesAt(pos.x, pos.y, pos.z);
  const swimHeld = !player.flying && sprint && coveredByWater(getBlock, pos.x, pos.y + (player.swimming ? 0.4 : 1.36), pos.z);
  // Don't expand into a ceiling after swimming under an overhang or releasing sneak.
  player.swimming = (player.inWater && swimHeld) || (player.swimming && collidesAt(pos.x, pos.y, pos.z, PLAYER_RADIUS, CROUCH_HEIGHT));
  player.sneaking = !player.swimming && ((!player.flying && !player.inWater && sneak) || (player.height < STANDING_HEIGHT && standingBlocked));
  player.height = player.swimming ? SWIM_HEIGHT : player.sneaking ? CROUCH_HEIGHT : STANDING_HEIGHT;
  const eyeTarget = player.swimming ? SWIM_EYE : player.sneaking ? CROUCH_EYE : EYE_HEIGHT;
  player.eye = Math.min(player.height - 0.08, player.eye + (eyeTarget - player.eye) * Math.min(1, dt * 16));
  player.submerged = coveredByWater(getBlock, pos.x, pos.y + player.eye, pos.z);
  player.sprinting = sprint && !player.sneaking && (!player.inWater || player.swimming);
  const speed = (player.flying ? (sprint ? 12 : 7.2) : player.swimming ? SWIM_SPEED * 1.45 : player.inWater ? SWIM_SPEED : player.sneaking ? SNEAK_SPEED : sprint ? SPRINT_SPEED : WALK_SPEED)
    * (eating || bowDrawing || guardProgress ? 0.32 : 1);
  const groundId = wasGrounded ? getBlock(Math.floor(pos.x), Math.floor(pos.y - 0.08), Math.floor(pos.z)) : BLOCK_ID.AIR;
  const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
  const flatForward = player.swimming ? forward * Math.cos(player.pitch) : forward;
  const goalX = (-sin * flatForward + cos * right) * speed;
  const goalZ = (-cos * flatForward - sin * right) * speed;
  const grip = player.flying ? 13 : player.inWater ? 8 : wasGrounded
    ? (groundId === BLOCK_ID.ICE ? (length > 0.01 ? 5.5 : 2.8) : (length > 0.01 ? 18 : 29))
    : (length > 0.01 ? 5 : 1.3);
  const ease = 1 - Math.exp(-dt * grip);
  player.vel.x += (goalX - player.vel.x) * ease;
  player.vel.z += (goalZ - player.vel.z) * ease;
  const protect = player.sneaking && wasGrounded && !player.flying;
  const nextX = pos.x + player.vel.x * dt, nextZ = pos.z + player.vel.z * dt;
  const jump = keys.Space || touchJumpHeld;
  const canStep = wasGrounded && !protect && !jump && !player.inWater && !player.flying;
  const walkTo = (x, z) => {
    if (canMoveHorizontally(getBlock, x, pos.y, z, player.height, protect)) {
      pos.x = x; pos.z = z;
      return true;
    }
    const step = canStep ? shortStep(getBlock, x, pos.y, z, PLAYER_RADIUS, player.height) : null;
    if (step === null) return false;
    pos.set(x, step, z);
    return true;
  };
  const movedX = walkTo(nextX, pos.z);
  if (!movedX) player.vel.x = 0;
  const movedZ = walkTo(pos.x, nextZ);
  if (!movedZ) player.vel.z = 0;
  const hitWall = !movedX || !movedZ;
  const lx = Math.floor(pos.x), lz = Math.floor(pos.z);
  player.climbing = !player.flying && (isLadder(getBlock(lx, Math.floor(pos.y + 0.1), lz)) || isLadder(getBlock(lx, Math.floor(pos.y + 1), lz)));
  if (player.flying) {
    const flyY = (jump ? 1 : 0) - (sneak ? 1 : 0);
    player.vel.y += (flyY * 6 - player.vel.y) * Math.min(1, dt * 14);
    player.peakY = pos.y;
  } else if (player.climbing) {
    player.vel.y = jump || (hitWall && length > 0.1) ? 3.45 : sneak ? 0 : -1.35;
    player.peakY = pos.y;
  } else if (player.inWater) {
    const swimY = player.swimming && forward > 0.1 ? Math.sin(player.pitch) * speed * forward : -1.6;
    player.vel.y += ((jump ? (hitWall ? 6.5 : 4.15) : sneak ? -3.1 : swimY) - player.vel.y) * Math.min(1, dt * 12);
    player.peakY = pos.y;
  } else {
    if (wasGrounded && jump) {
      player.vel.y = JUMP_SPEED;
      exhaust(player, player.sprinting ? 0.2 : 0.05);
    }
    player.vel.y = Math.max(-22, player.vel.y - GRAVITY * dt);
  }
  const nextY = Math.min(WORLD_HEIGHT + 60, pos.y + player.vel.y * dt);
  const stopY = sweepVertical(getBlock, pos.x, pos.y, pos.z, nextY, PLAYER_RADIUS, player.height);
  if (stopY !== null) {
    player.onGround = player.vel.y < 0;
    pos.y = stopY;
    if (player.onGround) {
      const water = player.inWater || coveredByWater(getBlock, pos.x, pos.y + 0.24, pos.z);
      const damage = fallDamage(player.peakY, pos.y, water || player.climbing || player.flying);
      if (!wasGrounded && player.peakY - pos.y > 0.85) audio.play('land', surfaceSound(getBlock(Math.floor(pos.x), Math.floor(pos.y - 0.08), Math.floor(pos.z))));
      player.peakY = pos.y;
      if (damage) damagePlayer(damage);
    }
    player.vel.y = 0;
  } else {
    pos.y = nextY;
    player.onGround = false;
    player.peakY = Math.max(player.peakY, pos.y);
  }
  if (pos.y < 0) respawnAtCamp();

  const moved = Math.hypot(pos.x - oldX, pos.z - oldZ);
  // Ignore long jumps in position when the player is respawned.
  const distance = moved < 1 ? moved : 0;
  player.moved += distance;
  if (player.inWater) exhaust(player, distance * 0.01);
  else if (player.sprinting && wasGrounded) exhaust(player, distance * 0.1);
  player.bob += distance * 5;
  if (!player.sneaking && (player.onGround || player.inWater)) {
    player.stepDistance += distance;
    if (player.stepDistance > (player.sprinting ? 1.48 : 1.66)) {
      player.stepDistance = 0;
      audio.play('step', player.inWater ? 'liquid' : surfaceSound(getBlock(Math.floor(pos.x), Math.floor(pos.y - 0.08), Math.floor(pos.z))));
    }
  }
  if (player.submerged && !isCreative()) {
    player.air = Math.max(0, player.air - dt);
    if (player.air === 0) {
      player.drownTimer += dt;
      if (player.drownTimer >= 1) { player.drownTimer = 0; damagePlayer(2); }
    }
  } else {
    player.air = Math.min(15, player.air + dt * 6);
    player.drownTimer = 0;
  }
  const food = isCreative() ? 0 : tickFood(player, dt);
  if (food > 0) healPlayer(food);
  if (food < 0) damagePlayer(-food);
  if (!guide.grotto && world.isGrotto(Math.floor(pos.x), pos.y, Math.floor(pos.z))) {
    guide.grotto = true;
    renderGuide();
    showToast('Discovered the Crystal Grotto!');
  }
}

function updateCamera(dt) {
  const { x, y, z } = playerEye();
  const stepBob = player.onGround && !reducedMotion.matches ? Math.min(1, Math.hypot(player.vel.x, player.vel.z) / WALK_SPEED) : 0;
  camera.position.set(x, y + Math.sin(player.bob * 2) * stepBob * 0.021, z);
  camera.rotation.y = player.yaw;
  camera.rotation.x = player.pitch;
  camera.rotation.z = Math.sin(player.bob) * stepBob * 0.0035;
  const fov = BASE_FOV + (player.sprinting && !reducedMotion.matches ? 7 : 0);
  camera.fov += (fov - camera.fov) * (dt > 0 ? Math.min(1, dt * 9) : 1);
  camera.updateProjectionMatrix();
  const target = getTargetBlockHit(heldItem() === ITEM_ID.BUCKET)?.breakPos;
  highlightBox.visible = Boolean(target);
  if (target) {
    const box = selectionBox(target.id) ?? FULL_BOX;
    highlightBox.scale.set(box[3] - box[0], box[4] - box[1], box[5] - box[2]);
    highlightBox.position.set(target.x + (box[0] + box[3]) / 2, target.y + (box[1] + box[4]) / 2, target.z + (box[2] + box[5]) / 2);
  }
  const targetName = target && (cropStage(target.id) >= 0 || isFarmland(target.id) || isBed(target.id) || isDoor(target.id)
    || [BLOCK_ID.CHEST, BLOCK_ID.DIAMOND_ORE, BLOCK_ID.TALL_GRASS].includes(target.id)) ? getEntryName(target.id) : '';
  if (targetLabel.textContent !== targetName) targetLabel.textContent = targetName;
  targetLabel.classList.toggle('hidden', !targetName);
  const chargeVisible = Boolean(bowDrawing) || (attackCharge < 0.995 && !isMiningHeld);
  aimMeter.classList.toggle('hidden', !chargeVisible);
  if (chargeVisible) aimMeterFill.style.width = `${(bowDrawing ? Math.min(1, bowDrawing.time) : attackCharge) * 100}%`;
  const posture = player.flying ? 'Flying' : guardProgress ? 'Guarding' : player.climbing ? 'Climbing' : player.sneaking ? 'Sneaking'
    : player.swimming ? 'Sprint swimming' : player.inWater ? 'Swimming' : player.sprinting ? 'Sprinting' : '';
  if (postureLabel.textContent !== posture) postureLabel.textContent = posture;
  postureLabel.classList.toggle('hidden', !posture);
  waterTint.classList.toggle('active', player.submerged);
  updateSurvivalHUD();
}

// ============================================================================
// 15. BOOT, AUTOSAVE & MAIN LOOP
// ============================================================================
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (world && isMenuOpen()) drawFrame(0);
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
  // Bound catch-up after a stall; physics below still runs in small substeps.
  const dt = Math.max(0, Math.min((now - lastFrameTime) / 1000, 0.2));
  lastFrameTime = now;
  if (!dt || document.hidden) return;
  if (sleepRemaining > 0) {
    sleepRemaining = Math.max(0, sleepRemaining - dt);
    if (!sleepRemaining) finishSleep();
    return;
  }
  if (isMenuOpen()) {
    if (craftingModal.open && pack.mode === 'furnace') updateFurnaces(dt);
    return;
  }
  const steps = Math.max(1, Math.ceil(dt / 0.033));
  player.moved = 0;
  for (let i = 0; i < steps; i++) updatePlayer(dt / steps);
  updateChunkWindow();
  refreshNearbyTorches();
  attackCharge = Math.min(1, attackCharge + dt * (ITEM_DEFS[heldItem()]?.attackRate ?? 4));
  updateUse(dt);
  if (isMenuOpen()) return;
  updateMining(dt);
  updateProjectiles(dt);
  updateFurnaces(dt);
  const isNight = updateDayNightAndLights(dt);
  updateGarden(dt);
  for (let i = 0; i < steps; i++) {
    updateMobs(dt / steps, isNight);
    drops.update(dt / steps, player.pos, getBlock, collectDrop);
  }
  updateCamera(dt);
  if (now - lastSaveAt > 20_000 && saveStore.canWrite) saveWorld(true);
  flushChunkWork();
  drawFrame(dt);
}

function drawFrame(dt) {
  effects.update(dt, { aspect: camera.aspect, distance: dt && !reducedMotion.matches ? player.moved : 0,
    grounded: player.onGround, sprint: player.sprinting, eat: eating?.progress || 0, touch: touchUIVisible,
    attack: attackCharge < 0.995, bow: bowDrawing ? Math.max(0.08, bowDrawing.time) : 0,
    blocking: Math.min(1, guardProgress / SHIELD_READY_SECONDS), blockMain: heldItem() === ITEM_ID.SHIELD, brightness: hemiLight.intensity });
  renderer.render(scene, camera);
  effects.render(renderer);
}

initTextureAtlas();
saveStore = openSaveStore();
const { active: storedWorld, previous } = saveStore.snapshot;
previousWorld = previous;
setTouchUIVisible(coarsePointer.matches);
restoreWorldState(storedWorld ?? freshWorldState(randomSeed()));
if (!storedWorld && saveStore.canWrite) saveWorld(true);
if (saveStore.issue) showToast('Saving needs attention. See World settings.');
else if (saveStore.migrated === 'preset') showToast('Original inventory imported. Your preset save is available in World settings.');
lastFrameTime = lastSaveAt = performance.now();
requestAnimationFrame(animate);
