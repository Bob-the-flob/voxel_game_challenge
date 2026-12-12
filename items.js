import { BLOCK_ID } from './world.js';

export const ITEM_ID = {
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
  APPLE: 117,
  STICK: 118,
  STONE_PICKAXE: 119,
  STONE_AXE: 120,
  STONE_SWORD: 121,
  RAW_IRON: 122,
  RAW_GOLD: 123,
  CHARCOAL: 124,
  WOOD_SHOVEL: 125,
  STONE_SHOVEL: 126,
  IRON_SHOVEL: 127
};

export const BLOCK_DEFS = {
  [BLOCK_ID.GRASS]: {
    name: 'Grass Block', hardness: 0.6, category: 'dirt', drop: BLOCK_ID.DIRT,
    tiles: ['grass_top', 'grass_side', 'dirt']
  },
  [BLOCK_ID.DIRT]: {
    name: 'Dirt', hardness: 0.5, category: 'dirt', drop: BLOCK_ID.DIRT,
    tiles: ['dirt', 'dirt', 'dirt']
  },
  [BLOCK_ID.STONE]: {
    name: 'Stone', hardness: 1.5, category: 'stone', drop: BLOCK_ID.COBBLESTONE,
    tiles: ['stone', 'stone', 'stone']
  },
  [BLOCK_ID.COBBLESTONE]: {
    name: 'Cobblestone', hardness: 2, category: 'stone', drop: BLOCK_ID.COBBLESTONE,
    tiles: ['cobblestone', 'cobblestone', 'cobblestone']
  },
  [BLOCK_ID.WOOD]: {
    name: 'Timber Log', hardness: 2, category: 'wood', drop: BLOCK_ID.WOOD,
    tiles: ['wood_top', 'wood_side', 'wood_top']
  },
  [BLOCK_ID.PLANKS]: {
    name: 'Wood Planks', hardness: 2, category: 'wood', drop: BLOCK_ID.PLANKS,
    tiles: ['planks', 'planks', 'planks']
  },
  [BLOCK_ID.LEAVES]: {
    name: 'Leaves', hardness: 0.2, category: 'foliage', drop: null,
    tiles: ['leaves', 'leaves', 'leaves']
  },
  [BLOCK_ID.SAND]: {
    name: 'Sand', hardness: 0.5, category: 'dirt', drop: BLOCK_ID.SAND,
    tiles: ['sand', 'sand', 'sand']
  },
  [BLOCK_ID.SNOW]: {
    name: 'Snow Turf', hardness: 0.6, category: 'dirt', drop: BLOCK_ID.DIRT,
    tiles: ['snow_top', 'snow_side', 'dirt']
  },
  [BLOCK_ID.WATER]: {
    name: 'Water', hardness: Infinity, category: 'liquid', drop: null, transparent: true,
    tiles: ['water', 'water', 'water']
  },
  [BLOCK_ID.ICE]: {
    name: 'Frosted Ice', hardness: 0.5, category: 'stone', drop: BLOCK_ID.ICE,
    tiles: ['ice', 'ice', 'ice']
  },
  [BLOCK_ID.COAL_ORE]: {
    name: 'Coal Seam', hardness: 3, category: 'stone', drop: ITEM_ID.COAL,
    tiles: ['coal_ore', 'coal_ore', 'coal_ore']
  },
  [BLOCK_ID.IRON_ORE]: {
    name: 'Iron Ore', hardness: 3, category: 'stone', drop: ITEM_ID.RAW_IRON,
    tiles: ['iron_ore', 'iron_ore', 'iron_ore']
  },
  [BLOCK_ID.GOLD_ORE]: {
    name: 'Gold Ore', hardness: 3, category: 'stone', drop: ITEM_ID.RAW_GOLD,
    tiles: ['gold_ore', 'gold_ore', 'gold_ore']
  },
  [BLOCK_ID.RUBY_ORE]: {
    name: 'Ruby Crystal', hardness: 3, category: 'stone', drop: ITEM_ID.RUBY,
    tiles: ['ruby_ore', 'ruby_ore', 'ruby_ore']
  },
  [BLOCK_ID.SAPPHIRE_ORE]: {
    name: 'Sapphire Crystal', hardness: 3, category: 'stone', drop: ITEM_ID.SAPPHIRE,
    tiles: ['sapphire_ore', 'sapphire_ore', 'sapphire_ore']
  },
  [BLOCK_ID.WORKBENCH]: {
    name: 'Crafting Table', hardness: 2.5, category: 'wood', drop: BLOCK_ID.WORKBENCH,
    tiles: ['workbench_top', 'workbench_side', 'planks']
  },
  [BLOCK_ID.TORCH]: {
    name: 'Torch', hardness: 0, category: 'torch', drop: BLOCK_ID.TORCH, transparent: true,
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
  },
  [BLOCK_ID.FURNACE]: {
    name: 'Furnace', hardness: 3.5, category: 'stone', drop: BLOCK_ID.FURNACE,
    tiles: ['furnace_side', 'furnace_front', 'furnace_side']
  }
};

export const ITEM_DEFS = {
  [ITEM_ID.WOOD_PICKAXE]: { name: 'Wood Pickaxe', type: 'tool', toolType: 'pickaxe', speedMult: 2, tier: 1, durability: 59, attackRate: 1.2, damage: 2, icon: 'wood_pickaxe' },
  [ITEM_ID.IRON_PICKAXE]: { name: 'Iron Pickaxe', type: 'tool', toolType: 'pickaxe', speedMult: 6, tier: 3, durability: 250, attackRate: 1.2, damage: 4, icon: 'iron_pickaxe' },
  [ITEM_ID.WOOD_AXE]:     { name: 'Wood Axe',     type: 'tool', toolType: 'axe',     speedMult: 2, tier: 1, durability: 59, attackRate: 0.8, damage: 7, icon: 'wood_axe' },
  [ITEM_ID.IRON_AXE]:     { name: 'Iron Axe',     type: 'tool', toolType: 'axe',     speedMult: 6, tier: 3, durability: 250, attackRate: 0.9, damage: 9, icon: 'iron_axe' },
  [ITEM_ID.WOOD_SWORD]:   { name: 'Wood Sword',   type: 'weapon', durability: 59, attackRate: 1.6, damage: 4, icon: 'wood_sword' },
  [ITEM_ID.IRON_SWORD]:   { name: 'Iron Sword',   type: 'weapon', durability: 250, attackRate: 1.6, damage: 6, icon: 'iron_sword' },
  [ITEM_ID.FIRE_STAFF]:   { name: 'Fire Staff',   type: 'staff', element: 'fire', damage: 4, icon: 'fire_staff' },
  [ITEM_ID.FROST_STAFF]:  { name: 'Frost Staff',  type: 'staff', element: 'frost', damage: 4, icon: 'frost_staff' },
  [ITEM_ID.COAL]:         { name: 'Coal',         type: 'material', icon: 'coal' },
  [ITEM_ID.IRON_INGOT]:   { name: 'Iron Ingot',   type: 'material', icon: 'iron_ingot' },
  [ITEM_ID.GOLD_INGOT]:   { name: 'Gold Ingot',   type: 'material', icon: 'gold_ingot' },
  [ITEM_ID.RUBY]:         { name: 'Ruby Crystal', type: 'material', icon: 'ruby' },
  [ITEM_ID.SAPPHIRE]:     { name: 'Sapphire',     type: 'material', icon: 'sapphire' },
  [ITEM_ID.RAW_MEAT]:     { name: 'Raw Meat',     type: 'food', hunger: 3, saturation: 1.8, icon: 'raw_meat' },
  [ITEM_ID.ROAST_MEAT]:   { name: 'Cooked Meat',  type: 'food', hunger: 8, saturation: 12.8, icon: 'roast_meat' },
  [ITEM_ID.WOOL]:         { name: 'Soft Wool',    type: 'material', icon: 'wool' },
  [ITEM_ID.APPLE]:        { name: 'Wild Apple',   type: 'food', hunger: 4, saturation: 2.4, icon: 'apple' },
  [ITEM_ID.STICK]:        { name: 'Stick',     type: 'material', icon: 'stick' },
  [ITEM_ID.STONE_PICKAXE]: { name: 'Stone Pickaxe', type: 'tool', toolType: 'pickaxe', tier: 2, speedMult: 4, durability: 131, attackRate: 1.2, damage: 3, icon: 'stone_pickaxe' },
  [ITEM_ID.STONE_AXE]:     { name: 'Stone Axe',     type: 'tool', toolType: 'axe', tier: 2, speedMult: 4, durability: 131, attackRate: 0.8, damage: 9, icon: 'stone_axe' },
  [ITEM_ID.STONE_SWORD]:   { name: 'Stone Sword',   type: 'weapon', durability: 131, attackRate: 1.6, damage: 5, icon: 'stone_sword' },
  [ITEM_ID.RAW_IRON]:     { name: 'Raw Iron', type: 'material', icon: 'raw_iron' },
  [ITEM_ID.RAW_GOLD]:     { name: 'Raw Gold', type: 'material', icon: 'raw_gold' },
  [ITEM_ID.CHARCOAL]:     { name: 'Charcoal', type: 'material', icon: 'charcoal' },
  [ITEM_ID.WOOD_SHOVEL]:  { name: 'Wood Shovel', type: 'tool', toolType: 'shovel', tier: 1, speedMult: 2, durability: 59, attackRate: 1, damage: 2.5, icon: 'wood_shovel' },
  [ITEM_ID.STONE_SHOVEL]: { name: 'Stone Shovel', type: 'tool', toolType: 'shovel', tier: 2, speedMult: 4, durability: 131, attackRate: 1, damage: 3.5, icon: 'stone_shovel' },
  [ITEM_ID.IRON_SHOVEL]:  { name: 'Iron Shovel', type: 'tool', toolType: 'shovel', tier: 3, speedMult: 6, durability: 250, attackRate: 1, damage: 4.5, icon: 'iron_shovel' }
};

export const getEntryName = (id) => BLOCK_DEFS[id]?.name ?? ITEM_DEFS[id]?.name ?? 'Unknown';
export const isBlockId = (id) => Number.isInteger(id) && Boolean(BLOCK_DEFS[id]);
export const isKnownItem = (id) => Number.isInteger(id) && id !== BLOCK_ID.BEDROCK && id !== BLOCK_ID.WATER
  && (isBlockId(id) || Boolean(ITEM_DEFS[id]));
export const stackLimit = (id) => ['tool', 'weapon', 'staff'].includes(ITEM_DEFS[id]?.type) ? 1 : 64;

export function requiredMiningTier(id) {
  if (id === BLOCK_ID.GOLD_ORE) return 3;
  if (id === BLOCK_ID.IRON_ORE || id === BLOCK_ID.RUBY_ORE || id === BLOCK_ID.SAPPHIRE_ORE) return 2;
  if (id === BLOCK_ID.ICE || BLOCK_DEFS[id]?.category !== 'stone') return 0;
  return 1;
}

export function miningStats(id, heldId, { airborne = false, submerged = false } = {}) {
  const block = BLOCK_DEFS[id];
  const tool = ITEM_DEFS[heldId];
  const tier = requiredMiningTier(id);
  const correct = (tool?.toolType === 'pickaxe' && block?.category === 'stone')
    || (tool?.toolType === 'axe' && block?.category === 'wood')
    || (tool?.toolType === 'shovel' && block?.category === 'dirt');
  const harvest = !tier || (correct && tool.tier >= tier);
  // Breaking is measured in 20 Hz ticks, taking longer with the wrong tool or off the ground.
  const speed = (correct ? tool.speedMult : 1) * (airborne ? 0.2 : 1) * (submerged ? 0.2 : 1);
  const ticks = block ? Math.ceil(block.hardness * (harvest ? 30 : 100) / speed) : Infinity;
  return { duration: Math.max(0.05, ticks / 20), harvest };
}

const B = BLOCK_ID;
const I = ITEM_ID;
const stick = I.STICK;
const recipe = (id, output, count, pattern) => ({ id, output, count, pattern });
const tools = (name, material, pick, axe, sword, shovel) => [
  recipe(`${name}_pickaxe`, pick, 1, [[material, material, material], [0, stick, 0], [0, stick, 0]]),
  recipe(`${name}_axe`, axe, 1, [[material, material], [material, stick], [0, stick]]),
  recipe(`${name}_sword`, sword, 1, [[material], [material], [stick]]),
  recipe(`${name}_shovel`, shovel, 1, [[material], [stick], [stick]])
];
export const RECIPES = [
  recipe('planks', B.PLANKS, 4, [[B.WOOD]]),
  recipe('sticks', I.STICK, 4, [[B.PLANKS], [B.PLANKS]]),
  recipe('workbench', B.WORKBENCH, 1, [[B.PLANKS, B.PLANKS], [B.PLANKS, B.PLANKS]]),
  recipe('torch', B.TORCH, 4, [[I.COAL], [stick]]),
  recipe('charcoal_torch', B.TORCH, 4, [[I.CHARCOAL], [stick]]),
  ...tools('wood', B.PLANKS, I.WOOD_PICKAXE, I.WOOD_AXE, I.WOOD_SWORD, I.WOOD_SHOVEL),
  ...tools('stone', B.COBBLESTONE, I.STONE_PICKAXE, I.STONE_AXE, I.STONE_SWORD, I.STONE_SHOVEL),
  recipe('furnace', B.FURNACE, 1, [[B.COBBLESTONE, B.COBBLESTONE, B.COBBLESTONE], [B.COBBLESTONE, 0, B.COBBLESTONE], [B.COBBLESTONE, B.COBBLESTONE, B.COBBLESTONE]]),
  ...tools('iron', I.IRON_INGOT, I.IRON_PICKAXE, I.IRON_AXE, I.IRON_SWORD, I.IRON_SHOVEL),
  recipe('fire_staff', I.FIRE_STAFF, 1, [[I.RUBY, 0, I.RUBY], [I.GOLD_INGOT, B.WOOD, I.GOLD_INGOT], [0, B.WOOD, 0]]),
  recipe('frost_staff', I.FROST_STAFF, 1, [[I.SAPPHIRE, 0, I.SAPPHIRE], [I.IRON_INGOT, B.WOOD, I.IRON_INGOT], [0, B.WOOD, 0]])
];
export const SMELTS = Object.freeze({ [I.RAW_IRON]: I.IRON_INGOT, [I.RAW_GOLD]: I.GOLD_INGOT, [I.RAW_MEAT]: I.ROAST_MEAT, [B.WOOD]: I.CHARCOAL });
export const FUELS = Object.freeze({ [I.COAL]: 80, [I.CHARCOAL]: 80, [B.WOOD]: 15, [B.PLANKS]: 15, [I.STICK]: 5 });
