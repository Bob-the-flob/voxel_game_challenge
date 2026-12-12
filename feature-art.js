// The extra block textures and sprites are drawn at runtime, like the original atlas.
export const FEATURE_TILES = ['glass', 'chest_side', 'chest_front', 'chest_top', 'farmland', 'farmland_wet', 'wild_grass', 'sapling',
  'stone_bricks', 'gravel', 'diamond_ore', 'woven_wool', 'smooth_stone', 'sandstone', 'ladder', 'bed_head', 'bed_foot', 'bed_side',
  'door_top', 'door_base', ...Array.from({ length: 8 }, (_, i) => `wheat_${i}`)];

export function paintFeatureTile(ctx, ox, oy, key, rand) {
  if (!FEATURE_TILES.includes(key)) return false;
  const rect = (color, x, y, w, h) => { ctx.fillStyle = color; ctx.fillRect(ox + x, oy + y, w, h); };
  const speck = (base, colors, amount = 57) => {
    rect(base, 0, 0, 16, 16);
    for (let i = 0; i < amount; i++) rect(colors[i % colors.length], Math.floor(rand() * 16), Math.floor(rand() * 16), 1 + Number(i % 7 === 0), 1);
  };
  if (key === 'glass') {
    rect('#9acfd2', 0, 0, 16, 1); rect('#719ba3', 0, 15, 16, 1);
    rect('#8ebcc2', 0, 1, 1, 14); rect('#8ebcc2', 15, 1, 1, 14);
    for (const [x, y, size] of [[3, 7, 4], [4, 14, 2], [10, 11, 3]]) {
      for (let i = 0; i < size; i++) rect('#b0dfe0', x + i, y - i, 1, 1);
    }
  } else if (key.startsWith('chest')) {
    speck('#84603f', ['#977449', '#6d4c35', '#b58c55']);
    rect('#40352b', 0, 0, 16, 1); rect('#40352b', 0, 15, 16, 1);
    rect('#5c4532', 0, 0, 2, 16); rect('#5c4532', 14, 0, 2, 16);
    rect('#523728', 2, 5, 12, 1);
    if (key === 'chest_front') {
      rect('#d6a460', 6, 5, 4, 5); rect('#63544b', 7, 7, 2, 2); rect('#f1c681', 6, 5, 4, 1);
    }
    if (key === 'chest_top') rect('#b88f58', 3, 9, 10, 2);
  } else if (key.startsWith('farmland')) {
    const dark = key === 'farmland_wet';
    speck(dark ? '#4d3028' : '#784a34', dark ? ['#6e4a39', '#342826'] : ['#9b6946', '#593828']);
    for (let x = 0; x < 16; x += 4) { rect(dark ? '#301f20' : '#593828', x, 0, 1, 16); rect('#9c6446', x + 1, 0, 1, 16); }
  } else if (key === 'wild_grass' || key === 'sapling' || key.startsWith('wheat_')) {
    if (key === 'sapling') {
      rect('#7c4e34', 7, 6, 2, 10); rect('#5c824f', 4, 5, 5, 4); rect('#85a662', 8, 4, 5, 5);
      rect('#416f49', 6, 8, 6, 3); rect('#9fbd72', 6, 3, 3, 4);
    } else {
      const ripe = key === 'wheat_7';
      for (const [x, height] of [[3, 6], [7, 13], [11, 9], [13, 5]]) {
        rect(ripe ? '#b68839' : '#57814a', x, 16 - height, 1, height);
        rect(ripe ? '#e9bd60' : '#a8bd62', x - 1, 15 - height, ripe ? 3 : 1, ripe ? 4 : 2);
        rect(ripe ? '#bd9353' : '#6d9b50', x + 1, 11, 2, 1);
        if (ripe) rect('#ffdb82', x, 16 - height, 1, 2);
      }
    }
  } else if (key === 'ladder') {
    rect('#785232', 1, 0, 2, 16); rect('#795132', 13, 0, 2, 16);
    rect('#ba8b57', 2, 0, 1, 16); rect('#c5935a', 13, 0, 1, 16);
    for (let y = 1; y < 16; y += 5) { rect('#b5824d', 3, y, 10, 2); rect('#70482f', 3, y + 2, 10, 1); }
  } else if (key.startsWith('bed_')) {
    const side = key === 'bed_side';
    speck(side ? '#685039' : '#557b6f', side ? ['#614333', '#9f7854'] : ['#89a28c', '#446b60', '#719687']);
    if (side) {
      rect('#a2b8a5', 0, 0, 16, 3); rect('#5d8779', 0, 3, 16, 6); rect('#ad8356', 0, 9, 16, 2);
    } else {
      rect('#3a554f', 0, 0, 1, 16); rect('#99b19f', 15, 0, 1, 16);
      if (key === 'bed_head') { rect('#506f66', 2, 2, 12, 9); rect('#cbd2bb', 3, 2, 10, 8); rect('#ede7c7', 4, 3, 9, 5); }
      else { rect('#b09e7a', 1, 11, 14, 1); rect('#6f927e', 1, 13, 14, 2); }
    }
  } else if (key.startsWith('door_')) {
    speck('#986e45', ['#b88b56', '#785533', '#ab794b']);
    for (const x of [0, 5, 10, 15]) rect('#634527', x, 0, 1, 16);
    rect('#b58c52', 1, 0, 1, 16); rect('#b58c52', 14, 0, 1, 16);
    rect('#61462e', 0, key === 'door_top' ? 0 : 12, 16, 2);
    if (key === 'door_top') { rect('#5d4533', 4, 4, 8, 7); rect('#ac9972', 5, 5, 6, 5); rect('#755843', 7, 5, 2, 5); }
    if (key === 'door_base') { rect('#4b4740', 11, 2, 3, 3); rect('#e7b975', 12, 2, 2, 2); }
  } else if (key === 'stone_bricks') {
    speck('#777e7e', ['#68706e', '#888e8b', '#9ca09a']);
    for (const y of [0, 8]) { rect('#4d5457', 0, y, 16, 1); rect('#a5a79d', 0, y + 1, 16, 1); }
    rect('#4d5457', 8, 1, 1, 7); rect('#4d5457', 4, 9, 1, 7); rect('#4d5457', 12, 9, 1, 7);
  } else if (key === 'smooth_stone') {
    speck('#a9aaa0', ['#9a9d95', '#b5b7aa'], 42); rect('#858b87', 0, 15, 16, 1); rect('#cecec0', 0, 0, 16, 1);
  } else if (key === 'sandstone') {
    speck('#c6ae80', ['#b59b70', '#d9c49a', '#bda575']); rect('#dfcea7', 0, 1, 16, 2); rect('#ad976c', 0, 12, 16, 1);
  } else if (key === 'woven_wool') {
    speck('#d4ceb7', ['#ddd6bd', '#c1c0ab', '#eee7ce'], 95);
  } else if (key === 'gravel') {
    speck('#85817c', ['#666368', '#9f9690', '#b4aa9c', '#766d66'], 99);
  } else if (key === 'diamond_ore') {
    speck('#6b7376', ['#616669', '#7e8485', '#90948f']);
    for (const [x, y] of [[4, 4], [10, 2], [10, 10], [4, 12]]) {
      rect('#2f6a70', x - 1, y, 4, 3); rect('#64d3cd', x, y, 2, 2); rect('#aff4dd', x, y, 1, 1);
    }
  }
  return true;
}

export function paintFeatureItem(ctx, icon) {
  const r = (color, x, y, w, h) => { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); };
  const part = icon.split('_').at(-1);
  if (['helmet', 'chest', 'legs', 'boots'].includes(part)) {
    const [shade, fill, light] = icon.startsWith('leather') ? ['#604638', '#ab7960', '#d39a76']
      : icon.startsWith('diamond') ? ['#286a73', '#61c4c2', '#aff4db'] : ['#596470', '#a4afb6', '#e1e3de'];
    if (part === 'helmet') {
      r(shade, 2, 4, 12, 8); r(fill, 3, 3, 10, 6); r(light, 4, 3, 7, 1); ctx.clearRect(5, 8, 6, 4);
    } else if (part === 'chest') {
      r(shade, 2, 4, 12, 6); r(fill, 4, 4, 8, 10); r(fill, 2, 4, 3, 4); r(fill, 11, 4, 3, 4); r(light, 4, 4, 8, 1); r(shade, 6, 4, 4, 3);
    } else if (part === 'legs') {
      r(shade, 3, 3, 10, 5); r(fill, 3, 4, 4, 10); r(fill, 9, 4, 4, 10); r(light, 4, 4, 8, 1);
    } else {
      r(shade, 2, 11, 5, 2); r(shade, 9, 11, 5, 2); r(fill, 3, 6, 4, 6); r(fill, 9, 6, 4, 6); r(light, 3, 6, 4, 1); r(light, 9, 6, 4, 1);
    }
  } else if (icon === 'door') {
    r('#71472f', 4, 2, 8, 13); r('#af7d53', 5, 3, 6, 11); r('#665843', 6, 4, 4, 3); r('#e1b371', 9, 9, 1, 1);
  } else if (icon === 'bed') {
    r('#674837', 2, 7, 12, 6); r('#a4774f', 2, 11, 12, 1); r('#537967', 5, 6, 9, 4); r('#e3ddbf', 2, 6, 4, 4);
  } else if (icon === 'ladder') {
    r('#755333', 3, 1, 2, 14); r('#755333', 11, 1, 2, 14);
    for (let y = 3; y < 15; y += 4) r('#c79460', 4, y, 8, 1);
  } else if (icon === 'seeds' || icon === 'wheat') {
    if (icon === 'seeds') for (const [x, y] of [[4, 8], [7, 5], [9, 9], [6, 11], [11, 5]]) { r('#618548', x, y, 2, 2); r('#a2b45d', x + 1, y, 1, 1); }
    else for (const [x, y] of [[4, 7], [7, 3], [10, 5]]) { r('#937140', x, y, 1, 13 - y); r('#e8bc63', x - 1, y, 3, 4); r('#f6d080', x, y, 1, 2); }
  } else if (icon === 'bread') {
    r('#9e5f35', 3, 6, 10, 6); r('#b97843', 4, 4, 8, 8); r('#dda55c', 4, 5, 8, 5); r('#f6d092', 6, 6, 1, 3); r('#f6d092', 9, 5, 1, 4);
  } else if (icon === 'bucket' || icon === 'water_bucket') {
    r('#647782', 3, 4, 10, 3); r('#8b9795', 4, 7, 8, 5); r('#b7bcac', 5, 12, 6, 1);
    r(icon === 'water_bucket' ? '#4ea6d5' : '#34454e', 4, 5, 8, 2); r('#d4d7c6', 4, 8, 1, 3);
  } else if (icon === 'shears') {
    r('#8d6d5b', 3, 10, 5, 4); r('#8d6d5b', 9, 10, 5, 4); ctx.clearRect(4, 11, 2, 2); ctx.clearRect(11, 11, 2, 2);
    for (let i = 3; i <= 9; i++) { r('#b5bfc3', i + 1, i, 2, 1); r('#e0e7e2', 14 - i, i, 1, 1); }
  } else if (icon === 'bow') {
    for (const [x, y] of [[6, 1], [8, 2], [10, 3], [11, 5], [11, 7], [10, 9], [9, 11], [7, 13], [5, 14]]) r('#a27652', x, y, 2, 2);
    r('#d8cbaa', 6, 3, 1, 6); r('#d8cbaa', 5, 9, 1, 5);
  } else if (icon === 'arrow') {
    for (let i = 3; i < 13; i++) r('#97744c', i, 14 - i, 2, 1);
    r('#83969b', 11, 2, 3, 3); r('#e3d9b7', 3, 9, 1, 4); r('#e3d9b7', 4, 11, 3, 1);
  } else if (icon === 'shield') {
    r('#575a50', 2, 2, 12, 9); r('#575a50', 3, 10, 10, 3); r('#575a50', 5, 13, 6, 2);
    r('#835c41', 3, 3, 10, 7); r('#a3734d', 4, 10, 8, 2); r('#a3734d', 6, 12, 4, 2); r('#d2b388', 7, 4, 2, 8); r('#87999a', 6, 6, 4, 3);
  } else if (['string', 'feather', 'flint', 'diamond', 'leather'].includes(icon)) {
    if (icon === 'string') { r('#dddbc5', 5, 4, 6, 1); r('#dddbc5', 4, 5, 1, 5); r('#dddbc5', 11, 5, 1, 4); r('#c6c0ab', 5, 10, 6, 1); r('#dddbc5', 8, 8, 1, 5); }
    if (icon === 'feather') for (let i = 3; i < 13; i++) r(i < 9 ? '#e6ded1' : '#a7afb0', 15 - i, i, i < 10 ? 3 : 1, 2);
    if (icon === 'flint') { r('#4a4b52', 4, 4, 8, 6); r('#4a4b52', 6, 10, 6, 3); r('#868891', 6, 5, 4, 1); }
    if (icon === 'diamond') { r('#32838b', 3, 5, 10, 6); r('#4ac6b8', 5, 3, 6, 10); r('#c3fbe1', 6, 4, 4, 4); r('#8fe3d0', 4, 6, 2, 3); }
    if (icon === 'leather') { r('#895745', 3, 3, 10, 10); r('#bd8163', 4, 4, 8, 8); ctx.clearRect(3, 3, 2, 2); ctx.clearRect(10, 10, 3, 3); r('#e0a37d', 6, 5, 5, 1); }
  } else if (icon.endsWith('_chicken') || icon.endsWith('_pork')) {
    r(icon.startsWith('raw') ? '#b7766f' : '#92533b', 4, 5, 8, 7); r(icon.startsWith('raw') ? '#e9a79b' : '#d08f57', 5, 5, 7, 4); r('#efd5b2', 2, 8, 3, 2);
  } else return false;
  return true;
}
