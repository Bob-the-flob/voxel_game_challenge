import { RECIPES, SMELTS, FUELS, ITEM_DEFS, BLOCK_DEFS, getEntryName, stackLimit, isKnownItem } from './items.js';
import {
  HOTBAR_COUNT, SLOT_COUNT, SMELT_SECONDS, slotsOf, countItem, ingredientCounts, matchRecipe,
  recipeFits, loadRecipe, takeCraftResult, clickStack, quickMove, quickLoadFurnace, transferStack, insertStack, takeSlot, makeStack
} from './inventory.js';

import { EQUIPMENT_NAMES, equipmentSlot } from './gear.js';

const catalog = [...Object.keys(BLOCK_DEFS), ...Object.keys(ITEM_DEFS)].map(Number).filter(isKnownItem)
  .sort((a, b) => getEntryName(a).localeCompare(getEntryName(b)));
const el = (id) => document.getElementById(id);

export function itemImage(icon, id) {
  const img = document.createElement('canvas');
  img.width = img.height = 16;
  img.getContext('2d').drawImage(icon(id), 0, 0);
  img.setAttribute('aria-hidden', 'true');
  return img;
}

export function slotButton(icon, stack, label, className = '') {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `item-slot ${className}`;
  const name = stack ? `${getEntryName(stack.id)}${stack.count > 1 ? ` ×${stack.count}` : ''}` : 'Empty';
  button.setAttribute('aria-label', `${label}: ${name}`);
  button.title = `${label}: ${name}`;
  if (!stack) return button;
  button.append(itemImage(icon, stack.id));
  if (stack.count > 1) {
    const count = document.createElement('span');
    count.className = 'slot-count';
    count.textContent = stack.count;
    button.append(count);
  }
  const max = ITEM_DEFS[stack.id]?.durability;
  if (max && stack.wear > 0) {
    const meter = document.createElement('span'), fill = document.createElement('i');
    meter.className = 'durability';
    const ratio = 1 - stack.wear / max;
    fill.style.width = `${ratio * 100}%`;
    fill.style.backgroundColor = `hsl(${ratio * 108} 72% 54%)`;
    meter.append(fill);
    button.append(meter);
    button.title += ` (${max - stack.wear}/${max} durability)`;
  }
  return button;
}

export class PackUI {
  constructor({ slots, equipment, icon, onChange, onCraft, onFeedback, onOverflow }) {
    Object.assign(this, { slots, equipment, icon, onChange, onCraft, onFeedback, onOverflow });
    this.mode = 'hand';
    this.active = false;
    this.station = null;
    this.size = 2;
    this.grid = slotsOf(4);
    this.cursor = null;
    this.split = false;
    this.dragIcon = el('pack-cursor');
    const dialog = el('crafting-modal');
    dialog.addEventListener('pointermove', (event) => {
      if (!this.cursor || event.pointerType !== 'mouse') return;
      this.dragIcon.style.transform = `translate(${event.clientX + 11}px, ${event.clientY + 11}px)`;
      this.dragIcon.classList.remove('hidden');
    });
    dialog.addEventListener('pointerleave', () => this.dragIcon.classList.add('hidden'));
    el('recipe-search').addEventListener('input', () => this.renderBook());
    el('show-craftable').addEventListener('change', () => this.renderBook());
    el('btn-split-stack').addEventListener('click', () => {
      this.split = !this.split;
      this.renderCarry();
    });
  }

  open(mode, station) {
    this.active = true;
    this.mode = mode;
    this.station = station;
    this.size = mode === 'table' ? 3 : 2;
    this.grid = slotsOf(this.size * this.size);
    this.cursor = null;
    this.split = false;
    const furnace = mode === 'furnace', chest = mode === 'chest', creative = mode === 'creative';
    el('crafting-title').textContent = ({ furnace: 'Furnace', chest: 'Storage chest', table: 'Crafting table', creative: 'Creative inventory' })[mode] ?? 'Inventory';
    el('station-title').textContent = mode === 'table' ? 'Table crafting' : 'Hand crafting';
    el('station-size').textContent = `${this.size} × ${this.size}`;
    el('pack-kicker').textContent = furnace ? 'SURVIVAL PAUSED · FURNACE RUNNING' : 'GAME PAUSED';
    el('craft-station').classList.toggle('hidden', furnace || chest || creative);
    el('furnace-station').classList.toggle('hidden', !furnace);
    el('chest-station').classList.toggle('hidden', !chest);
    el('creative-station').classList.toggle('hidden', !creative);
    el('recipe-book').classList.toggle('hidden', chest);
    el('crafting-modal').classList.toggle('storage-open', chest);
    el('book-title').textContent = creative ? 'Item catalog' : furnace ? 'Smelting guide' : 'Recipe book';
    el('recipe-help').textContent = creative ? 'Take any item. Shift-click to take a full stack.'
      : furnace ? 'Add a raw item and fuel. Take the result when it’s ready.' : 'Choose a recipe to lay out its ingredients.';
    el('recipe-search').placeholder = creative ? 'Find an item…' : furnace ? 'Find a material…' : 'Find a recipe…';
    el('recipe-search').value = '';
    el('show-craftable').checked = false;
    el('craftable-control').classList.toggle('hidden', furnace || creative);
    el('recipe-list').scrollTop = 0;
    this.render();
  }

  pending() { return [this.cursor, ...this.grid].filter(Boolean); }

  close() {
    if (!this.active) return;
    this.active = false;
    for (const stack of this.pending()) {
      const left = insertStack(this.slots, stack);
      if (left) this.onOverflow({ ...stack, count: left });
    }
    this.grid.fill(null);
    this.cursor = null;
    this.dragIcon.replaceChildren();
    this.dragIcon.classList.add('hidden');
    this.station = null;
    this.onChange();
  }

  makeSlot(zone, index, stack, label, classes = '') {
    const button = slotButton(this.icon, stack, label, classes);
    button.dataset.zone = zone;
    button.dataset.index = index;
    // Pointer, touch and keyboard all share slot actions; right-click splits.
    button.addEventListener('click', (e) => this.handle(zone, index, this.split, e.shiftKey));
    button.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      this.handle(zone, index, true, false);
    });
    return button;
  }

  handle(zone, index, split, quick) {
    if (zone === 'output') {
      let crafted, total = 0, item;
      while ((crafted = takeCraftResult(this.slots, this.grid, this.size, this.cursor, quick))) {
        this.cursor = crafted.cursor;
        item = crafted.item;
        total += crafted.quantity;
        if (!quick) break;
      }
      if (total) this.onCraft(item, total);
    } else if (zone === 'smelt-output') {
      const stack = this.station?.slots[2];
      if (stack) {
        if (quick) {
          const remaining = insertStack(this.slots, stack);
          takeSlot(this.station.slots, 2, stack.count - remaining);
        } else if (!this.cursor || this.cursor.id === stack.id) {
          const n = Math.min(split ? Math.ceil(stack.count / 2) : stack.count, stackLimit(stack.id) - (this.cursor?.count ?? 0));
          const got = takeSlot(this.station.slots, 2, n);
          if (got) this.cursor = makeStack(got.id, got.count + (this.cursor?.count ?? 0));
        }
      }
    } else {
      const target = zone === 'bag' ? this.slots : zone === 'grid' ? this.grid : zone === 'gear' ? this.equipment : this.station?.slots;
      if (!target) return;
      if (quick && !this.cursor) {
        if (zone === 'bag') {
          if (this.mode === 'chest') transferStack(this.slots, index, this.station.slots);
          else if (this.mode === 'furnace' && quickLoadFurnace(this.station, this.slots, index)) { /* Sent to furnace. */ }
          else {
            const gear = equipmentSlot(this.slots[index]?.id);
            if (gear >= 0 && !this.equipment[gear]) this.equipment[gear] = takeSlot(this.slots, index);
            else quickMove(this.slots, index);
          }
        } else transferStack(target, index, this.slots);
      } else {
        if (zone === 'gear' && this.cursor && equipmentSlot(this.cursor.id) !== index) {
          this.onFeedback(`This item cannot go in ${EQUIPMENT_NAMES[index].toLowerCase()}.`);
          return;
        }
        if (zone === 'furnace' && this.cursor && !(index === 0 ? SMELTS[this.cursor.id] : FUELS[this.cursor.id])) {
          this.onFeedback(index === 0 ? 'This item cannot be smelted.' : 'This item is not furnace fuel.');
          return;
        }
        [target[index], this.cursor] = clickStack(target[index], this.cursor, split);
      }
    }
    this.onChange();
    this.render();
  }

  renderCarry() {
    const label = el('carry-label');
    if (this.cursor) {
      const count = document.createElement('span');
      count.textContent = this.cursor.count > 1 ? this.cursor.count : '';
      this.dragIcon.replaceChildren(itemImage(this.icon, this.cursor.id), count);
    } else {
      this.dragIcon.replaceChildren();
      this.dragIcon.classList.add('hidden');
    }
    el('btn-split-stack').setAttribute('aria-pressed', String(this.split));
    el('carry-stack-icon').replaceChildren(...(this.cursor ? [itemImage(this.icon, this.cursor.id)] : []));
    label.textContent = this.cursor ? `Carrying ${getEntryName(this.cursor.id)} ×${this.cursor.count}`
      : this.split ? 'Split mode: move one item or pick up half.'
      : 'Pick up a stack, then place it in a slot.';
  }

  renderFurnaceGauges() {
    const f = this.station;
    if (!f) return;
    el('fuel-meter').style.width = `${f.burnMax ? f.burn / f.burnMax * 100 : 0}%`;
    el('smelt-meter').style.width = `${f.progress / SMELT_SECONDS * 100}%`;
    const outputId = SMELTS[f.slots[0]?.id];
    const output = f.slots[2];
    const result = !outputId ? (output ? 'Ready' : 'Idle')
      : output && (output.id !== outputId || output.count >= stackLimit(outputId)) ? 'Output blocked'
      : f.burn > 0 ? 'Smelting' : 'Needs fuel';
    if (el('furnace-state').textContent !== result) el('furnace-state').textContent = result;
  }

  render() {
    const active = document.activeElement;
    const focus = active?.dataset.zone ? `[data-zone="${active.dataset.zone}"][data-index="${active.dataset.index}"]`
      : active?.dataset.recipe ? `[data-recipe="${active.dataset.recipe}"]`
      : active?.dataset.catalog ? `[data-catalog="${active.dataset.catalog}"]` : '';
    const inventory = el('inventory-grid'), hotbar = el('pack-hotbar');
    el('equipment-grid').replaceChildren(...EQUIPMENT_NAMES.map((label, i) => {
      const slot = this.makeSlot('gear', i, this.equipment[i], label, 'equipment-slot');
      if (!this.equipment[i]) {
        const placeholder = document.createElement('span');
        placeholder.className = 'equipment-placeholder';
        placeholder.textContent = label;
        placeholder.setAttribute('aria-hidden', 'true');
        slot.append(placeholder);
      }
      return slot;
    }));
    inventory.replaceChildren(...Array.from({ length: SLOT_COUNT - HOTBAR_COUNT }, (_, i) => this.makeSlot('bag', i + HOTBAR_COUNT, this.slots[i + HOTBAR_COUNT], `Backpack ${i + 1}`)));
    hotbar.replaceChildren(...Array.from({ length: HOTBAR_COUNT }, (_, i) => this.makeSlot('bag', i, this.slots[i], `Hotbar ${i + 1}`)));
    if (this.mode === 'furnace') {
      el('furnace-input').replaceChildren(this.makeSlot('furnace', 0, this.station.slots[0], 'Input', 'station-slot'));
      el('furnace-fuel').replaceChildren(this.makeSlot('furnace', 1, this.station.slots[1], 'Fuel', 'station-slot'));
      el('furnace-output').replaceChildren(this.makeSlot('smelt-output', 2, this.station.slots[2], 'Output', 'station-slot output-slot'));
      this.renderFurnaceGauges();
    } else if (this.mode === 'chest') {
      const filled = this.station.slots.filter(Boolean).length;
      el('chest-usage').textContent = `${filled} / 27 slots`;
      el('chest-grid').replaceChildren(...this.station.slots.map((stack, i) => this.makeSlot('chest', i, stack, `Chest ${i + 1}`)));
    } else if (this.mode !== 'creative') {
      const grid = el('craft-grid');
      grid.style.setProperty('--columns', this.size);
      grid.replaceChildren(...this.grid.map((stack, i) => this.makeSlot('grid', i, stack, `Craft slot ${i + 1}`, 'station-slot')));
      const result = matchRecipe(this.grid, this.size);
      el('craft-result').replaceChildren(this.makeSlot('output', 0, result ? makeStack(result.output, result.count) : null, 'Crafting output', 'station-slot output-slot'));
    }
    this.renderBook();
    this.renderCarry();
    if (focus) el('crafting-modal').querySelector(focus)?.focus({ preventScroll: true });
  }

  renderBook() {
    if (this.mode === 'chest') return;
    const query = el('recipe-search').value.trim().toLowerCase();
    if (this.mode === 'furnace') return this.renderSmeltingBook(query);
    if (this.mode === 'creative') return this.renderCatalog(query);
    return this.renderRecipes(query);
  }

  setBookRows(rows, emptyMessage) {
    const list = el('recipe-list');
    const scroll = list.scrollTop;
    if (!rows.length) {
      const empty = document.createElement('p');
      empty.className = 'book-empty';
      empty.textContent = emptyMessage;
      rows.push(empty);
    }
    list.replaceChildren(...rows);
    list.scrollTop = scroll;
  }

  renderSmeltingBook(query) {
    const rows = [];
    for (const [from, into] of Object.entries(SMELTS)) {
      const label = `${getEntryName(Number(from))} → ${getEntryName(into)}`;
      if (!label.toLowerCase().includes(query)) continue;
      const row = document.createElement('div');
      row.className = 'smelt-recipe';
      const text = document.createElement('span');
      text.textContent = label;
      row.append(itemImage(this.icon, into), text);
      rows.push(row);
    }
    this.setBookRows(rows, 'No matching smelting recipes.');
  }

  renderCatalog(query) {
    const rows = catalog.filter((id) => getEntryName(id).toLowerCase().includes(query)).map((id) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'book-recipe ready';
      button.dataset.catalog = id;
      const label = document.createElement('strong');
      label.textContent = getEntryName(id);
      button.append(itemImage(this.icon, id), label);
      button.addEventListener('click', (event) => {
        const n = event.shiftKey ? stackLimit(id) : 1;
        const left = insertStack(this.slots, makeStack(id, n));
        this.onFeedback(left === n ? 'Your pack is full.' : `Added ${getEntryName(id)} ×${n - left}.`);
        this.onChange();
        this.render();
      });
      return button;
    });
    this.setBookRows(rows, 'No matching items.');
  }

  renderRecipes(query) {
    const rows = RECIPES.filter((r) => recipeFits(r, this.size)).map((recipe) => {
      const costs = ingredientCounts(recipe);
      const ready = Array.from(costs).every(([id, qty]) => countItem(this.slots, id) + countItem(this.grid, id) >= qty);
      return { recipe, costs, ready };
    }).filter(({ recipe, costs, ready }) => (!el('show-craftable').checked || ready)
      && [getEntryName(recipe.output), ...Array.from(costs.keys(), getEntryName)].some((name) => name.toLowerCase().includes(query)));
    rows.sort((a, b) => Number(b.ready) - Number(a.ready));
    const cards = rows.map(({ recipe, costs, ready }) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `book-recipe${ready ? ' ready' : ''}`;
      button.dataset.recipe = recipe.id;
      const body = document.createElement('span'), name = document.createElement('strong'), ingredients = document.createElement('small');
      name.textContent = `${getEntryName(recipe.output)}${recipe.count > 1 ? ` ×${recipe.count}` : ''}`;
      ingredients.textContent = Array.from(costs, ([id, n]) => `${n} ${getEntryName(id)}`).join(' · ');
      body.append(name, ingredients);
      button.append(itemImage(this.icon, recipe.output), body);
      button.addEventListener('click', (event) => {
        if (!loadRecipe(this.slots, this.grid, this.size, recipe, event.shiftKey)) {
          this.onFeedback(ready ? 'Make room in the pack before swapping recipes.' : `Missing ingredients: ${ingredients.textContent}.`);
          return;
        }
        this.onFeedback('Recipe placed. Take the item from the output slot.');
        this.onChange();
        this.render();
        const output = el('craft-result').firstElementChild;
        if (window.innerWidth <= 620) output?.scrollIntoView({ block: 'nearest' });
        output?.focus({ preventScroll: true });
      });
      return button;
    });
    this.setBookRows(cards, 'No matching recipes.');
  }
}
