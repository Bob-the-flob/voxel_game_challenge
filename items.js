import { BLOCK_ID, cropStage, isLadder, isBed, isDoor, bedState, doorState } from './blocks.js';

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
  IRON_SHOVEL: 127,
  WOOD_DOOR: 128, BED: 129, LADDER: 130, SEEDS: 131, WHEAT: 132, BREAD: 133,
  WOOD_HOE: 134, STONE_HOE: 135, IRON_HOE: 136, BUCKET: 137, WATER_BUCKET: 138, SHEARS: 139,
  STRING: 140, FEATHER: 141, FLINT: 142, BOW: 143, ARROW: 144, SHIELD: 145, DIAMOND: 146,
  DIAMOND_PICKAXE: 147, DIAMOND_AXE: 148, DIAMOND_SWORD: 149, DIAMOND_SHOVEL: 150, DIAMOND_HOE: 151,
  LEATHER: 152, LEATHER_HELMET: 153, LEATHER_CHEST: 154, LEATHER_LEGS: 155, LEATHER_BOOTS: 156,
  IRON_HELMET: 157, IRON_CHEST: 158, IRON_LEGS: 159, IRON_BOOTS: 160,
  DIAMOND_HELMET: 161, DIAMOND_CHEST: 162, DIAMOND_LEGS: 163, DIAMOND_BOOTS: 164,
  RAW_CHICKEN: 165, COOKED_CHICKEN: 166, RAW_PORK: 167, COOKED_PORK: 168
};

const B = BLOCK_ID;
const I = ITEM_ID;
const uniformBlock = (name, hardness, category, tile, drop, options = {}) => ({
  name, hardness, category, drop, tiles: [tile, tile, tile], ...options
});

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
  },
  [B.GLASS]: uniformBlock('Glass', 0.3, 'glass', 'glass', null),
  [B.CHEST]: { ...uniformBlock('Chest', 2.5, 'wood', 'chest_side', B.CHEST), tiles: ['chest_top', 'chest_front', 'chest_top'] },
  [B.FARMLAND]: { ...uniformBlock('Farmland', 0.6, 'dirt', 'farmland', B.DIRT, { internal: true }), tiles: ['farmland', 'dirt', 'dirt'] },
  [B.WET_FARMLAND]: { ...uniformBlock('Irrigated farmland', 0.6, 'dirt', 'farmland_wet', B.DIRT, { internal: true }), tiles: ['farmland_wet', 'dirt', 'dirt'] },
  [B.TALL_GRASS]: uniformBlock('Wild grass', 0, 'foliage', 'wild_grass', I.SEEDS, { internal: true }),
  [B.SAPLING]: uniformBlock('Timber sapling', 0, 'foliage', 'sapling', B.SAPLING),
  [B.STONE_BRICKS]: uniformBlock('Stone Bricks', 1.5, 'stone', 'stone_bricks', B.STONE_BRICKS),
  [B.GRAVEL]: uniformBlock('Gravel', 0.6, 'dirt', 'gravel', B.GRAVEL),
  [B.DIAMOND_ORE]: uniformBlock('Diamond Ore', 3, 'stone', 'diamond_ore', I.DIAMOND),
  [B.WOOL_BLOCK]: uniformBlock('Wool Block', 0.8, 'cloth', 'woven_wool', I.WOOL),
  [B.OAK_SLAB]: uniformBlock('Timber Slab', 2, 'wood', 'planks', B.OAK_SLAB),
  [B.TOP_OAK_SLAB]: uniformBlock('Timber Slab', 2, 'wood', 'planks', B.OAK_SLAB, { internal: true }),
  [B.SMOOTH_STONE]: uniformBlock('Smooth Stone', 2, 'stone', 'smooth_stone', B.SMOOTH_STONE),
  [B.SANDSTONE]: uniformBlock('Sandstone', 0.8, 'stone', 'sandstone', B.SANDSTONE)
};
for (const id of Object.values(B)) {
  if (cropStage(id) >= 0) BLOCK_DEFS[id] = uniformBlock(cropStage(id) === 7 ? 'Ripe wheat' : 'Growing wheat', 0, 'foliage', `wheat_${cropStage(id)}`, I.SEEDS, { internal: true });
  if (isLadder(id)) BLOCK_DEFS[id] = uniformBlock('Ladder', 0.4, 'wood', 'ladder', I.LADDER, { internal: true });
  if (isBed(id)) BLOCK_DEFS[id] = { ...uniformBlock('Camp Bed', 0.2, 'cloth', 'bed_side', I.BED, { internal: true }), tiles: [bedState(id).head ? 'bed_head' : 'bed_foot', 'bed_side', 'planks'] };
  if (isDoor(id)) BLOCK_DEFS[id] = uniformBlock('Timber Door', 3, 'wood', doorState(id).upper ? 'door_top' : 'door_base', I.WOOD_DOOR, { internal: true });
}

const material = (name, icon) => ({ name, type: 'material', icon });
const gear = (name, type, icon, options) => ({ name, type, icon, ...options });
const food = (name, hunger, saturation, icon) => ({ name, type: 'food', hunger, saturation, icon });
const tool = (name, tier, toolType, speedMult, durability, attackRate, damage, icon) => ({ name, type: 'tool', toolType, tier, speedMult, durability, attackRate, damage, icon });
const armor = (name, armorSlot, points, durability, icon, toughness = 0) => gear(name, 'armor', icon, { armorSlot, points, toughness, durability });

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
  [ITEM_ID.IRON_SHOVEL]:  { name: 'Iron Shovel', type: 'tool', toolType: 'shovel', tier: 3, speedMult: 6, durability: 250, attackRate: 1, damage: 4.5, icon: 'iron_shovel' },
  [I.WOOD_DOOR]: gear('Timber Door', 'fixture', 'door'),
  [I.BED]: gear('Camp Bed', 'fixture', 'bed'),
  [I.LADDER]: gear('Ladder', 'fixture', 'ladder'),
  [I.SEEDS]: material('Wheat Seeds', 'seeds'),
  [I.WHEAT]: material('Wheat', 'wheat'),
  [I.BREAD]: food('Bread', 5, 6, 'bread'),
  [I.WOOD_HOE]: tool('Wood Hoe', 1, 'hoe', 2, 59, 1, 1, 'wood_hoe'),
  [I.STONE_HOE]: tool('Stone Hoe', 2, 'hoe', 4, 131, 2, 1, 'stone_hoe'),
  [I.IRON_HOE]: tool('Iron Hoe', 3, 'hoe', 6, 250, 3, 1, 'iron_hoe'),
  [I.BUCKET]: gear('Bucket', 'bucket', 'bucket'),
  [I.WATER_BUCKET]: gear('Water Bucket', 'bucket', 'water_bucket'),
  [I.SHEARS]: gear('Shears', 'shears', 'shears', { durability: 238 }),
  [I.STRING]: material('String', 'string'),
  [I.FEATHER]: material('Feather', 'feather'),
  [I.FLINT]: material('Flint', 'flint'),
  [I.BOW]: gear('Bow', 'bow', 'bow', { durability: 384 }),
  [I.ARROW]: material('Arrow', 'arrow'),
  [I.SHIELD]: gear('Shield', 'shield', 'shield', { durability: 336 }),
  [I.DIAMOND]: material('Diamond', 'diamond'),
  [I.DIAMOND_PICKAXE]: tool('Diamond Pickaxe', 4, 'pickaxe', 8, 1561, 1.2, 5, 'diamond_pickaxe'),
  [I.DIAMOND_AXE]: tool('Diamond Axe', 4, 'axe', 8, 1561, 1, 9, 'diamond_axe'),
  [I.DIAMOND_SWORD]: gear('Diamond Sword', 'weapon', 'diamond_sword', { durability: 1561, attackRate: 1.6, damage: 7 }),
  [I.DIAMOND_SHOVEL]: tool('Diamond Shovel', 4, 'shovel', 8, 1561, 1, 5.5, 'diamond_shovel'),
  [I.DIAMOND_HOE]: tool('Diamond Hoe', 4, 'hoe', 8, 1561, 4, 1, 'diamond_hoe'),
  [I.LEATHER]: material('Leather', 'leather'),
  [I.LEATHER_HELMET]: armor('Leather Cap', 0, 1, 55, 'leather_helmet'),
  [I.LEATHER_CHEST]: armor('Leather Tunic', 1, 3, 80, 'leather_chest'),
  [I.LEATHER_LEGS]: armor('Leather Leggings', 2, 2, 75, 'leather_legs'),
  [I.LEATHER_BOOTS]: armor('Leather Boots', 3, 1, 65, 'leather_boots'),
  [I.IRON_HELMET]: armor('Iron Helmet', 0, 2, 165, 'iron_helmet'),
  [I.IRON_CHEST]: armor('Iron Chestplate', 1, 6, 240, 'iron_chest'),
  [I.IRON_LEGS]: armor('Iron Leggings', 2, 5, 225, 'iron_legs'),
  [I.IRON_BOOTS]: armor('Iron Boots', 3, 2, 195, 'iron_boots'),
  [I.DIAMOND_HELMET]: armor('Diamond Helmet', 0, 3, 363, 'diamond_helmet', 2),
  [I.DIAMOND_CHEST]: armor('Diamond Chestplate', 1, 8, 528, 'diamond_chest', 2),
  [I.DIAMOND_LEGS]: armor('Diamond Leggings', 2, 6, 495, 'diamond_legs', 2),
  [I.DIAMOND_BOOTS]: armor('Diamond Boots', 3, 3, 429, 'diamond_boots', 2),
  [I.RAW_CHICKEN]: food('Raw Chicken', 2, 1.2, 'raw_chicken'),
  [I.COOKED_CHICKEN]: food('Cooked Chicken', 6, 7.2, 'cooked_chicken'),
  [I.RAW_PORK]: food('Raw Pork', 3, 1.8, 'raw_pork'),
  [I.COOKED_PORK]: food('Cooked Pork', 8, 12.8, 'cooked_pork')
};

export const getEntryName = (id) => BLOCK_DEFS[id]?.name ?? ITEM_DEFS[id]?.name ?? 'Unknown';
export const isBlockId = (id) => Number.isInteger(id) && Boolean(BLOCK_DEFS[id]);
export const isKnownItem = (id) => Number.isInteger(id) && id !== BLOCK_ID.BEDROCK && id !== BLOCK_ID.WATER
  && ((isBlockId(id) && !BLOCK_DEFS[id].internal) || Boolean(ITEM_DEFS[id]));
export function stackLimit(id) {
  const item = ITEM_DEFS[id];
  return item?.durability || item?.type === 'staff' || id === I.WATER_BUCKET || id === I.BED ? 1 : id === I.BUCKET ? 16 : 64;
}

export function requiredMiningTier(id) {
  if (id === B.GOLD_ORE || id === B.DIAMOND_ORE) return 3;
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
    || (tool?.toolType === 'shovel' && block?.category === 'dirt')
    || (tool?.toolType === 'hoe' && [B.LEAVES, B.PINE_LEAVES].includes(id))
    || (tool?.type === 'shears' && (id === B.WOOL_BLOCK || id === B.LEAVES || id === B.PINE_LEAVES));
  const harvest = !tier || (correct && tool.tier >= tier);
  // Breaking is measured in 20 Hz ticks, taking longer with the wrong tool or off the ground.
  const speed = (correct ? (tool.speedMult ?? 8) : 1) * (airborne ? 0.2 : 1) * (submerged ? 0.2 : 1);
  const ticks = block ? Math.ceil(block.hardness * (harvest ? 30 : 100) / speed) : Infinity;
  return { duration: Math.max(0.05, ticks / 20), harvest };
}

const stick = I.STICK;
const recipe = (id, output, count, pattern) => ({ id, output, count, pattern });
const tools = (name, material, pick, axe, sword, shovel, hoe) => [
  recipe(`${name}_pickaxe`, pick, 1, [[material, material, material], [0, stick, 0], [0, stick, 0]]),
  recipe(`${name}_axe`, axe, 1, [[material, material], [material, stick], [0, stick]]),
  recipe(`${name}_sword`, sword, 1, [[material], [material], [stick]]),
  recipe(`${name}_shovel`, shovel, 1, [[material], [stick], [stick]]),
  recipe(`${name}_hoe`, hoe, 1, [[material, material], [0, stick], [0, stick]])
];
const armorRecipes = (name, m, helmet, chest, legs, boots) => [
  recipe(`${name}_helmet`, helmet, 1, [[m, m, m], [m, 0, m]]),
  recipe(`${name}_chest`, chest, 1, [[m, 0, m], [m, m, m], [m, m, m]]),
  recipe(`${name}_legs`, legs, 1, [[m, m, m], [m, 0, m], [m, 0, m]]),
  recipe(`${name}_boots`, boots, 1, [[m, 0, m], [m, 0, m]])
];
const p = B.PLANKS;
const iron = I.IRON_INGOT;
export const RECIPES = [
  recipe('planks', B.PLANKS, 4, [[B.WOOD]]),
  recipe('sticks', I.STICK, 4, [[B.PLANKS], [B.PLANKS]]),
  recipe('workbench', B.WORKBENCH, 1, [[B.PLANKS, B.PLANKS], [B.PLANKS, B.PLANKS]]),
  recipe('torch', B.TORCH, 4, [[I.COAL], [stick]]),
  recipe('charcoal_torch', B.TORCH, 4, [[I.CHARCOAL], [stick]]),
  ...tools('wood', B.PLANKS, I.WOOD_PICKAXE, I.WOOD_AXE, I.WOOD_SWORD, I.WOOD_SHOVEL, I.WOOD_HOE),
  ...tools('stone', B.COBBLESTONE, I.STONE_PICKAXE, I.STONE_AXE, I.STONE_SWORD, I.STONE_SHOVEL, I.STONE_HOE),
  recipe('furnace', B.FURNACE, 1, [[B.COBBLESTONE, B.COBBLESTONE, B.COBBLESTONE], [B.COBBLESTONE, 0, B.COBBLESTONE], [B.COBBLESTONE, B.COBBLESTONE, B.COBBLESTONE]]),
  ...tools('iron', I.IRON_INGOT, I.IRON_PICKAXE, I.IRON_AXE, I.IRON_SWORD, I.IRON_SHOVEL, I.IRON_HOE),
  ...tools('diamond', I.DIAMOND, I.DIAMOND_PICKAXE, I.DIAMOND_AXE, I.DIAMOND_SWORD, I.DIAMOND_SHOVEL, I.DIAMOND_HOE),
  recipe('door', I.WOOD_DOOR, 3, [[p, p], [p, p], [p, p]]),
  recipe('bed', I.BED, 1, [[I.WOOL, I.WOOL, I.WOOL], [p, p, p]]),
  recipe('ladder', I.LADDER, 3, [[stick, 0, stick], [stick, stick, stick], [stick, 0, stick]]),
  recipe('chest', B.CHEST, 1, [[p, p, p], [p, 0, p], [p, p, p]]),
  recipe('slab', B.OAK_SLAB, 6, [[p, p, p]]),
  recipe('stone_bricks', B.STONE_BRICKS, 4, [[B.STONE, B.STONE], [B.STONE, B.STONE]]),
  recipe('sandstone', B.SANDSTONE, 1, [[B.SAND, B.SAND], [B.SAND, B.SAND]]),
  recipe('wool_block', B.WOOL_BLOCK, 1, [[I.WOOL]]),
  recipe('bread', I.BREAD, 1, [[I.WHEAT, I.WHEAT, I.WHEAT]]),
  recipe('bucket', I.BUCKET, 1, [[iron, 0, iron], [0, iron, 0]]),
  recipe('shears', I.SHEARS, 1, [[0, iron], [iron, 0]]),
  recipe('bow', I.BOW, 1, [[0, stick, I.STRING], [stick, 0, I.STRING], [0, stick, I.STRING]]),
  recipe('arrows', I.ARROW, 4, [[I.FLINT], [stick], [I.FEATHER]]),
  recipe('shield', I.SHIELD, 1, [[p, iron, p], [p, p, p], [0, p, 0]]),
  ...armorRecipes('leather', I.LEATHER, I.LEATHER_HELMET, I.LEATHER_CHEST, I.LEATHER_LEGS, I.LEATHER_BOOTS),
  ...armorRecipes('iron', iron, I.IRON_HELMET, I.IRON_CHEST, I.IRON_LEGS, I.IRON_BOOTS),
  ...armorRecipes('diamond', I.DIAMOND, I.DIAMOND_HELMET, I.DIAMOND_CHEST, I.DIAMOND_LEGS, I.DIAMOND_BOOTS),
  recipe('fire_staff', I.FIRE_STAFF, 1, [[I.RUBY, 0, I.RUBY], [I.GOLD_INGOT, B.WOOD, I.GOLD_INGOT], [0, B.WOOD, 0]]),
  recipe('frost_staff', I.FROST_STAFF, 1, [[I.SAPPHIRE, 0, I.SAPPHIRE], [I.IRON_INGOT, B.WOOD, I.IRON_INGOT], [0, B.WOOD, 0]])
];
export const SMELTS = Object.freeze({ [I.RAW_IRON]: I.IRON_INGOT, [I.RAW_GOLD]: I.GOLD_INGOT, [I.RAW_MEAT]: I.ROAST_MEAT, [I.RAW_CHICKEN]: I.COOKED_CHICKEN, [I.RAW_PORK]: I.COOKED_PORK, [B.WOOD]: I.CHARCOAL, [B.SAND]: B.GLASS, [B.COBBLESTONE]: B.STONE, [B.STONE]: B.SMOOTH_STONE });
export const FUELS = Object.freeze({ [I.COAL]: 80, [I.CHARCOAL]: 80, [B.WOOD]: 15, [B.PLANKS]: 15, [B.OAK_SLAB]: 7.5, [I.LADDER]: 15, [I.WOOD_DOOR]: 10, [I.STICK]: 5 });
