
const HERO_PORTRAIT_COLORS = {
  custom: { bg: '#312536', crest: '#bb91da', plate: '#514066', light: '#83659d', trim: '#e2bb88' },
  yue: { bg: '#381f23', crest: '#c45140', plate: '#77332e', light: '#ae5140', trim: '#e5b670' },
  li: { bg: '#202c39', crest: '#5186a2', plate: '#35485b', light: '#5d8293', trim: '#b2c0b7' },
  han: { bg: '#23333c', crest: '#679aab', plate: '#345460', light: '#628a95', trim: '#d1b279' },
  zhang: { bg: '#1d3530', crest: '#72976f', plate: '#31594e', light: '#518573', trim: '#c5a66b' },
};

function makeHeroPortrait(id, appearance, canvas = document.createElement('canvas')) {
  canvas.className = 'hero-portrait';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.width = 24;
  canvas.height = 24;
  const ctx = canvas.getContext('2d');
  const palette = appearance ? { ...HERO_PORTRAIT_COLORS.custom,
    crest: appearance.color, plate: `color-mix(in srgb, ${appearance.color} 55%, #20202a)`,
    light: `color-mix(in srgb, ${appearance.color} 75%, #ded0c6)` } : HERO_PORTRAIT_COLORS[id];
  if (appearance) id = CUSTOM_OUTFITS[appearance.outfit];
  const ink = '#14151a';
  const block = (color, x, y, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  // Sample the shapes on the sprite grid so edges never get antialiased.
  const shape = (color, points) => {
    ctx.beginPath();
    points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath();
    for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) {
      if (ctx.isPointInPath(x + .5, y + .5)) block(color, x, y, 1, 1);
    }
  };
  block(palette.bg, 0, 0, 24, 24);
  block(palette.plate, 1, 1, 22, 1);
  block('#1a2027', 0, 19, 24, 5);
  block(palette.crest, 2, 3, 1, 8);
  block(palette.plate, 21, 6, 1, 8);
  shape(ink, [[1,24],[2,20],[5,17],[9,15],[15,15],[19,17],[22,20],[23,24]]);
  shape(palette.plate, [[2,24],[4,20],[8,17],[16,17],[20,20],[22,24]]);
  shape(palette.light, [[3,22],[5,19],[8,18],[10,20],[8,22]]);
  shape(palette.light, [[15,20],[17,18],[20,20],[21,22],[17,22]]);
  block(palette.trim, 4, 22, 4, 1);
  block(palette.trim, 17, 22, 4, 1);
  shape(ink, [[6,7],[9,4],[15,4],[19,7],[19,13],[16,17],[14,20],[10,19],[7,16],[5,12]]);
  shape('#9a5c42', [[7,10],[17,9],[18,12],[16,16],[14,18],[10,17],[7,14]]);
  shape('#cd8a5f', [[8,9],[16,9],[16,14],[14,16],[10,16],[8,13]]);
  block('#e3ad76', 9, 11, 3, 1);
  block('#e3ad76', 12, 12, 1, 2);
  block(ink, 9, 11, 2, 1);
  block(ink, 14, 11, 2, 1);
  block('#704630', 11, 15, 3, 1);
  if (id === 'yue') {
    shape(ink, [[10,5],[11,2],[15,0],[18,1],[16,3],[15,6]]);
    shape(palette.crest, [[11,5],[12,2],[15,1],[17,1],[15,3],[14,5]]);
    shape('#56606b', [[6,8],[8,5],[12,4],[16,5],[19,8],[17,10],[8,10]]);
    block('#87908d', 9, 6, 5, 1);
    block(palette.trim, 7, 9, 11, 1);
    block(palette.trim, 12, 7, 1, 2);
    block(palette.crest, 10, 19, 5, 4);
  } else if (id === 'li') {
    shape('#556877', [[5,8],[7,5],[10,3],[14,3],[17,5],[19,8],[18,12],[16,10],[8,10],[6,13]]);
    block('#9aa9a6', 10, 4, 2, 3);
    block(palette.trim, 7, 8, 11, 1);
    block('#758d90', 6, 10, 1, 4);
    block('#758d90', 17, 10, 1, 4);
    shape('#35292a', [[8,14],[11,15],[14,15],[17,13],[16,17],[13,20],[10,18]]);
    block('#765446', 11, 17, 2, 1);
  } else {
    shape(ink, [[5,9],[7,5],[9,4],[16,4],[19,7],[21,9],[20,13],[18,13],[18,9]]);
    shape(palette.light, [[6,9],[8,6],[12,5],[16,6],[19,8],[17,10],[8,10]]);
    block(palette.trim, 8, 8, 8, 1);
    block(palette.crest, 17, 9, 3, 2);
    shape('#372a28', [[8,14],[11,15],[14,15],[17,13],[16,17],[13,18],[10,17]]);
    shape('#a38351', [[7,18],[9,17],[17,22],[17,24],[15,24]]);
  }
  return canvas;
}
