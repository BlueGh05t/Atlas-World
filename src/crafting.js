// Simple recipe list crafting: pick a recipe, and if you have the ingredients, craft it.
import { B, I } from './blocks.js';

export const RECIPES = [
  { out: [B.PLANKS, 4], need: [[B.LOG, 1]] },
  { out: [B.PLANKS, 4], need: [[B.PALM_LOG, 1]] },
  { out: [I.STICK, 4], need: [[B.PLANKS, 2]] },
  { out: [I.WOOD_PICK, 1], need: [[B.PLANKS, 3], [I.STICK, 2]] },
  { out: [I.WOOD_SWORD, 1], need: [[B.PLANKS, 2], [I.STICK, 1]] },
  { out: [I.STONE_PICK, 1], need: [[B.COBBLE, 3], [I.STICK, 2]] },
  { out: [I.STONE_SWORD, 1], need: [[B.COBBLE, 2], [I.STICK, 1]] },
  { out: [I.IRON_PICK, 1], need: [[I.IRON, 3], [I.STICK, 2]] },
  { out: [I.IRON_SWORD, 1], need: [[I.IRON, 2], [I.STICK, 1]] },
  { out: [I.GEM_PICK, 1], need: [[I.GEM, 3], [I.STICK, 2]] },
  { out: [I.GEM_SWORD, 1], need: [[I.GEM, 2], [I.STICK, 1]] },
  { out: [B.LANTERN, 2], need: [[I.COAL, 1], [I.STICK, 1]] },
  { out: [B.GLASS, 1], need: [[B.SAND, 1]] },
  { out: [B.LANTERN, 2], need: [[B.GLASS, 1], [I.GLOW_DUST, 1]] },
  { out: [B.LANTERN, 1], need: [[I.STICK, 1], [I.GLOW_DUST, 1]] },
  { out: [B.LIMESTONE, 2], need: [[B.COBBLE, 2]] },
  { out: [B.BRICK, 2], need: [[B.CLAY, 1]] },
  { out: [B.ROOF, 2], need: [[B.CLAY, 1]] },
  { out: [B.TERRACOTTA, 2], need: [[B.CLAY, 1], [B.SAND, 1]] },
  { out: [B.WHITE, 2], need: [[B.SAND, 2]] },
  { out: [B.PINK, 2], need: [[B.WHITE, 2], [B.FLOWER_RED, 1]] },
  { out: [B.YELLOW, 2], need: [[B.WHITE, 2], [B.FLOWER_YELLOW, 1]] },
  { out: [B.BLUE, 2], need: [[B.WHITE, 2], [B.FLOWER_PURPLE, 1]] },
  { out: [B.TEAL, 2], need: [[B.WHITE, 2], [B.LEAVES, 1]] },
  { out: [B.DARKWOOD, 2], need: [[B.PLANKS, 2]] },
  { out: [B.SANDSTONE, 2], need: [[B.SAND, 2], [B.COBBLE, 1]] },
  { out: [B.MARBLE, 1], need: [[B.LIMESTONE, 2]] },
  { out: [B.LIGHT, 1], need: [[B.WHITE, 1], [I.GLOW_DUST, 2]] },
  { out: [B.GOLD, 1], need: [[I.GOLD_NUGGET, 4]] },
  { out: [B.COPPER, 2], need: [[I.COPPER, 2]] },
  { out: [B.STEEL_BLUE, 4], need: [[I.IRON, 1], [B.BLUE, 1]] },
  { out: [B.GEM_BLOCK, 1], need: [[I.GEM, 4]] },
  { out: [B.COBBLE, 1], need: [[B.GRAVEL, 2]] },
];

export const canCraft = (p, rc) => rc.need.every(([id, n]) => p.count(id) >= n);

export function craft(p, rc) {
  if (!canCraft(p, rc)) return false;
  for (const [id, n] of rc.need) p.remove(id, n);
  const left = p.add(rc.out[0], rc.out[1]);
  return left === 0 ? true : 'full';
}
