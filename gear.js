import { ITEM_DEFS } from './items.js';

export const EQUIPMENT_NAMES = Object.freeze(['Head', 'Chest', 'Legs', 'Feet', 'Offhand']);
export const OFFHAND = 4;
export const EQUIPMENT_SLOTS = EQUIPMENT_NAMES.length;

export function equipmentSlot(id) {
  const def = ITEM_DEFS[id];
  return def?.type === 'shield' ? OFFHAND : def?.armorSlot ?? -1;
}

export function armorStats(equipment) {
  let points = 0, toughness = 0;
  for (let i = 0; i < OFFHAND; i++) {
    const def = ITEM_DEFS[equipment[i]?.id];
    points += def?.points ?? 0;
    toughness += def?.toughness ?? 0;
  }
  return { points, toughness };
}

export function reduceDamage(damage, armor) {
  const effective = Math.min(20, Math.max(armor.points / 5, armor.points - damage / (2 + armor.toughness / 4)));
  return damage * (1 - effective / 25);
}

export function facingSource(pos, yaw, source) {
  const dx = source.x - pos.x, dz = source.z - pos.z;
  return -Math.sin(yaw) * dx - Math.cos(yaw) * dz > 1e-5;
}

export const BOW_MIN_SECONDS = 0.12;
export const SHIELD_READY_SECONDS = 0.25;

export function bowPower(seconds) {
  const charge = Math.max(0, Math.min(1, seconds));
  return (charge * charge + 2 * charge) / 3;
}

export function appliedWear(stack, amount) {
  if (!stack) return null;
  const durability = ITEM_DEFS[stack.id]?.durability;
  const wear = (stack.wear ?? 0) + amount;
  return !durability ? stack : wear >= durability ? null : { ...stack, wear };
}
