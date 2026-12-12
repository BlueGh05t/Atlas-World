// Block and item definitions. All names, textures and blocks are original to Atlas World.

export const B = {
  AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, SAND: 4, WATER: 5, LOG: 6, LEAVES: 7, PLANKS: 8,
  COBBLE: 9, LIMESTONE: 10, ROOF: 11, WHITE: 12, PINK: 13, YELLOW: 14, TEAL: 15, BLUE: 16,
  GLASS: 17, SLATE: 18, COPPER: 19, GOLD: 20, MARBLE: 21, CONCRETE: 22, ASPHALT: 23,
  PALM_LOG: 24, PALM_LEAVES: 25, BRICK: 26, TERRACOTTA: 27, LANTERN: 28, FLOWER_RED: 29,
  TALL_GRASS: 30, CHEST: 31, DARKWOOD: 32, STEEL_BLUE: 33, SHIP_STEEL: 34, RED_CLOTH: 35,
  BEDROCK: 36, CLAY: 37, SANDSTONE: 38, BRONZE: 39, LIGHT: 40, FLOWER_YELLOW: 41,
  FLOWER_PURPLE: 42, OCHRE: 43, BLACK_CLOTH: 44, LIME: 45, SNOW: 46,
  DEEPSTONE: 47, COAL_ORE: 48, COPPER_ORE: 49, IRON_ORE: 50, GOLD_ORE: 51, GEM_ORE: 52, GRAVEL: 53, GEM_BLOCK: 54,
};

// Non-block items start at 100
export const I = {
  STICK: 100, GLOW_DUST: 101, WOOD_PICK: 102, STONE_PICK: 103, WOOD_SWORD: 104, STONE_SWORD: 105,
  COAL: 106, COPPER: 107, IRON: 108, GOLD_NUGGET: 109, GEM: 110, IRON_PICK: 111, GEM_PICK: 112, IRON_SWORD: 113, GEM_SWORD: 114,
};

const def = (name, tex, opts = {}) => ({
  name,
  tex: typeof tex === 'string' ? { top: tex, side: tex, bottom: tex } : tex,
  solid: true, opaque: true, render: 'cube', hardness: 1, drop: null, ...opts,
});

export const BLOCKS = [];
BLOCKS[B.AIR] = { name: 'Air', solid: false, opaque: false, render: 'none' };
BLOCKS[B.GRASS] = def('Meadow Turf', { top: 'grass_top', side: 'grass_side', bottom: 'dirt' }, { hardness: 0.5, drop: B.DIRT });
BLOCKS[B.DIRT] = def('Loam', 'dirt', { hardness: 0.45 });
BLOCKS[B.STONE] = def('Fieldstone', 'stone', { hardness: 1.6, drop: B.COBBLE, tool: 'pick' });
BLOCKS[B.DEEPSTONE] = def('Deepstone', 'deepstone', { hardness: 2.2, tool: 'pick' });
BLOCKS[B.COAL_ORE] = def('Coal Rock', 'coal_ore', { hardness: 1.8, tool: 'pick', tier: 1, drop: I.COAL });
BLOCKS[B.COPPER_ORE] = def('Copper Rock', 'copper_ore', { hardness: 2.0, tool: 'pick', tier: 2, drop: I.COPPER });
BLOCKS[B.IRON_ORE] = def('Iron Rock', 'iron_ore', { hardness: 2.2, tool: 'pick', tier: 2, drop: I.IRON });
BLOCKS[B.GOLD_ORE] = def('Gold Rock', 'gold_ore', { hardness: 2.4, tool: 'pick', tier: 3, drop: I.GOLD_NUGGET });
BLOCKS[B.GEM_ORE] = def('Starshine Rock', 'gem_ore', { hardness: 2.8, tool: 'pick', tier: 3, drop: I.GEM });
BLOCKS[B.GRAVEL] = def('Gravel', 'gravel', { hardness: 0.6 });
BLOCKS[B.GEM_BLOCK] = def('Starshine Block', 'gem_block', { hardness: 2.0, tool: 'pick', render: 'glow' });
BLOCKS[B.SAND] = def('Sugar Sand', 'sand', { hardness: 0.4 });
BLOCKS[B.WATER] = { name: 'Water', tex: { top: 'water', side: 'water', bottom: 'water' }, solid: false, opaque: false, render: 'water' };
BLOCKS[B.LOG] = def('Oak Log', { top: 'log_top', side: 'log_side', bottom: 'log_top' }, { hardness: 1.1, tool: 'axe' });
BLOCKS[B.LEAVES] = def('Leafy Bundle', 'leaves', { opaque: false, render: 'leaves', hardness: 0.15, drop: 'leaves' });
BLOCKS[B.PLANKS] = def('Oak Planks', 'planks', { hardness: 0.9, tool: 'axe' });
BLOCKS[B.COBBLE] = def('Cobblestone', 'cobble', { hardness: 1.5, tool: 'pick' });
BLOCKS[B.LIMESTONE] = def('Old Town Limestone', 'limestone', { hardness: 1.5, tool: 'pick' });
BLOCKS[B.ROOF] = def('Red Roof Tile', 'roof_red', { hardness: 0.9 });
BLOCKS[B.WHITE] = def('White Plaster', 'plaster_white', { hardness: 0.8 });
BLOCKS[B.PINK] = def('Pink Plaster', 'plaster_pink', { hardness: 0.8 });
BLOCKS[B.YELLOW] = def('Lemon Plaster', 'plaster_yellow', { hardness: 0.8 });
BLOCKS[B.TEAL] = def('Mint Plaster', 'plaster_teal', { hardness: 0.8 });
BLOCKS[B.BLUE] = def('Sky Plaster', 'plaster_blue', { hardness: 0.8 });
BLOCKS[B.GLASS] = def('Window Glass', 'glass', { opaque: false, render: 'glass', hardness: 0.3 });
BLOCKS[B.SLATE] = def('Slate Shingle', 'slate', { hardness: 1.0 });
BLOCKS[B.COPPER] = def('Green Copper', 'copper', { hardness: 1.2, tool: 'pick' });
BLOCKS[B.GOLD] = def('Gold Trim', 'gold', { hardness: 1.2, tool: 'pick' });
BLOCKS[B.MARBLE] = def('Marble', 'marble', { hardness: 1.5, tool: 'pick' });
BLOCKS[B.CONCRETE] = def('Concrete', 'concrete', { hardness: 1.5, tool: 'pick' });
BLOCKS[B.ASPHALT] = def('Road Top', 'asphalt', { hardness: 1.0, tool: 'pick' });
BLOCKS[B.PALM_LOG] = def('Palm Trunk', { top: 'palm_top', side: 'palm_side', bottom: 'palm_top' }, { hardness: 1.0, tool: 'axe' });
BLOCKS[B.PALM_LEAVES] = def('Palm Frond', 'palm_leaves', { opaque: false, render: 'leaves', hardness: 0.15, drop: 'leaves' });
BLOCKS[B.BRICK] = def('Red Brick', 'brick', { hardness: 1.4, tool: 'pick' });
BLOCKS[B.TERRACOTTA] = def('Mission Tile', 'terracotta', { hardness: 0.9 });
BLOCKS[B.LANTERN] = def('Glow Lantern', 'lantern', { opaque: false, render: 'glow', hardness: 0.2 });
BLOCKS[B.FLOWER_RED] = def('Poppy Puff', 'flower_red', { solid: false, opaque: false, render: 'cross', hardness: 0 });
BLOCKS[B.TALL_GRASS] = def('Tall Grass', 'tall_grass', { solid: false, opaque: false, render: 'cross', hardness: 0, drop: 'none' });
BLOCKS[B.CHEST] = def('Treasure Chest', { top: 'chest_top', side: 'chest_side', bottom: 'chest_top', front: 'chest_front' }, { hardness: 0.6, drop: 'treasure' });
BLOCKS[B.DARKWOOD] = def('Dock Wood', 'darkwood', { hardness: 0.9, tool: 'axe' });
BLOCKS[B.STEEL_BLUE] = def('Bridge Blue', 'steel_blue', { hardness: 1.8, tool: 'pick' });
BLOCKS[B.SHIP_STEEL] = def('Ship Gray', 'ship_steel', { hardness: 1.8, tool: 'pick' });
BLOCKS[B.RED_CLOTH] = def('Red Cloth', 'red_cloth', { hardness: 0.3 });
BLOCKS[B.BEDROCK] = def('Deep Rock', 'bedrock', { hardness: Infinity, drop: 'none' });
BLOCKS[B.CLAY] = def('River Clay', 'clay', { hardness: 0.5 });
BLOCKS[B.SANDSTONE] = def('Mission Stone', 'sandstone', { hardness: 1.2, tool: 'pick' });
BLOCKS[B.BRONZE] = def('Bronze', 'bronze', { hardness: 1.8, tool: 'pick' });
BLOCKS[B.LIGHT] = def('Light Panel', 'light', { render: 'glow', opaque: true, hardness: 0.6 });
BLOCKS[B.FLOWER_YELLOW] = def('Sun Bloom', 'flower_yellow', { solid: false, opaque: false, render: 'cross', hardness: 0 });
BLOCKS[B.FLOWER_PURPLE] = def('Violet Bell', 'flower_purple', { solid: false, opaque: false, render: 'cross', hardness: 0 });
BLOCKS[B.OCHRE] = def('Ochre Plaster', 'plaster_ochre', { hardness: 0.8 });
BLOCKS[B.BLACK_CLOTH] = def('Black Cloth', 'black_cloth', { hardness: 0.3 });
BLOCKS[B.LIME] = def('Lime Plaster', 'plaster_lime', { hardness: 0.8 });
BLOCKS[B.SNOW] = def('Snow Cap', 'snow', { hardness: 0.4 });

for (let i = 0; i < BLOCKS.length; i++) if (!BLOCKS[i]) BLOCKS[i] = BLOCKS[B.AIR];

export const ITEMS = {
  [I.STICK]: { name: 'Stick' },
  [I.GLOW_DUST]: { name: 'Glow Dust' },
  [I.WOOD_PICK]: { name: 'Wooden Pickaxe', tool: 'pick', speed: 2.2, tier: 1, stack: 1 },
  [I.STONE_PICK]: { name: 'Stone Pickaxe', tool: 'pick', speed: 3.5, tier: 2, stack: 1 },
  [I.WOOD_SWORD]: { name: 'Wooden Sword', damage: 2, stack: 1 },
  [I.STONE_SWORD]: { name: 'Stone Sword', damage: 3, stack: 1 },
  [I.COAL]: { name: 'Coal' },
  [I.COPPER]: { name: 'Copper Chunk' },
  [I.IRON]: { name: 'Iron Chunk' },
  [I.GOLD_NUGGET]: { name: 'Gold Nugget' },
  [I.GEM]: { name: 'Starshine Gem' },
  [I.IRON_PICK]: { name: 'Iron Pickaxe', tool: 'pick', speed: 5, tier: 3, stack: 1 },
  [I.GEM_PICK]: { name: 'Starshine Pickaxe', tool: 'pick', speed: 8, tier: 4, stack: 1 },
  [I.IRON_SWORD]: { name: 'Iron Sword', damage: 4, stack: 1 },
  [I.GEM_SWORD]: { name: 'Starshine Sword', damage: 6, stack: 1 },
};

export const stackMax = (id) => (id >= 100 && ITEMS[id].stack) || 99;
export const TIER_NAME = { 1: 'a pickaxe', 2: 'a stone pickaxe', 3: 'an iron pickaxe' };

export function itemName(id) {
  return id >= 100 ? ITEMS[id].name : BLOCKS[id].name;
}

export const isPlaceable = (id) => id > 0 && id < 100 && id !== B.WATER && id !== B.BEDROCK;

// Fast lookup tables used by mesher and physics
export const SOLID = new Uint8Array(256);
export const OPAQUE = new Uint8Array(256);
for (let i = 0; i < BLOCKS.length; i++) {
  SOLID[i] = BLOCKS[i].solid ? 1 : 0;
  OPAQUE[i] = BLOCKS[i].opaque ? 1 : 0;
}

// Blocks a player can pick in Builder mode (unlimited)
export const BUILDER_PALETTE = [
  B.GRASS, B.DIRT, B.STONE, B.COBBLE, B.SAND, B.LOG, B.PLANKS, B.DARKWOOD, B.LEAVES, B.GLASS,
  B.LIMESTONE, B.BRICK, B.ROOF, B.TERRACOTTA, B.SLATE, B.COPPER, B.WHITE, B.PINK, B.YELLOW,
  B.TEAL, B.BLUE, B.LIME, B.OCHRE, B.MARBLE, B.SANDSTONE, B.CONCRETE, B.ASPHALT, B.GOLD,
  B.BRONZE, B.STEEL_BLUE, B.RED_CLOTH, B.BLACK_CLOTH, B.LANTERN, B.LIGHT, B.PALM_LOG,
  B.PALM_LEAVES, B.FLOWER_RED, B.FLOWER_YELLOW, B.FLOWER_PURPLE, B.CLAY, B.SNOW,
  B.DEEPSTONE, B.GRAVEL, B.GEM_BLOCK, B.COAL_ORE, B.COPPER_ORE, B.IRON_ORE, B.GOLD_ORE, B.GEM_ORE,
];
