
// Earth, grass, tuft base/tips, foliage base/tips, and surface cover (sRGB).
// Each climate keeps its own substrate even when the same season is selected.
const SEASON_PALETTES = {
  spring: {
    ashen: [0x514e3b, 0x788548, 0x688641, 0xd0ab95, 0x62753d, 0xcda594, 0x829356],
    frost: [0x64543a, 0x83914a, 0x799244, 0xe1c28c, 0x6b8348, 0xd6b893, 0x91a259],
    fen:   [0x393d2b, 0x577d37, 0x5d8b3c, 0xb4c675, 0x3b6d36, 0x9ac068, 0x5d8342],
    ember: [0x444940, 0x546947, 0x566d4b, 0x9fa973, 0x375e49, 0x7f9a6a, 0x70865d],
    dunes: [0xaa8d62, 0xb3aa65, 0x899648, 0xdacb77, 0x477440, 0xa0b95a, 0xb7aa6c],
  },
  summer: {
    ashen: [0x625943, 0x657c32, 0x53792c, 0x9ead4d, 0x357131, 0x74a242, 0x83934b],
    frost: [0x80683c, 0xa59b42, 0x869239, 0xdfc36b, 0x4f792e, 0x92a240, 0xb4aa60],
    fen:   [0x41442a, 0x54752b, 0x5b8528, 0xa6b641, 0x2c6528, 0x6d9e32, 0x59722f],
    ember: [0x484f40, 0x556b45, 0x5b7350, 0x9baf73, 0x3a6244, 0x829d6b, 0x768d5e],
    dunes: [0xc5a170, 0xcfad73, 0xaa8d3d, 0xe2bd5a, 0x45692d, 0x86a145, 0xdabd87],
  },
  autumn: {
    ashen: [0x635044, 0x966239, 0x97582c, 0xdba255, 0x9e482c, 0xe5a04a, 0xb97b43],
    frost: [0x75583e, 0xa47947, 0xa96e2e, 0xddad55, 0x9a4c28, 0xd99941, 0xc49050],
    fen:   [0x494033, 0x7e6034, 0x8d682e, 0xc8974a, 0x85552d, 0xc68c41, 0x986e3e],
    ember: [0x4c4c43, 0x64634c, 0x716344, 0xa18d5b, 0x526452, 0x819367, 0x88805b],
    dunes: [0xad855d, 0xc49559, 0xa9742d, 0xdfa25b, 0x7a6939, 0xc6a356, 0xc7985c],
  },
  winter: {
    ashen: [0x4d4f53, 0x6e7979, 0x818b89, 0xc3d4d4, 0x526267, 0xaebfc6, 0xd8e9f0],
    frost: [0x5a514b, 0x7e847f, 0x8e9894, 0xd4dddd, 0x697673, 0xb4c8cc, 0xe2eef3],
    fen:   [0x343b35, 0x566761, 0x687970, 0xacbeb6, 0x454f49, 0xa2b7af, 0xc7d9d5],
    ember: [0x40393f, 0x59565d, 0x726d75, 0xa9afb8, 0x47434a, 0x9fa7b5, 0xbfc9d4],
    dunes: [0x8f806d, 0xab9f8f, 0x8b8973, 0xc5c4ad, 0x526760, 0xa3b3a1, 0xd3dbdf],
  },
};

const SEASON_LOOKS = {
  spring: {
    light: [0xb6d8cc, 0x686649, 0xdae5d0, 0x89b3ab], tint: .43, atmosphere: [.105, .157, .147],
    cover: [.32, .72, 1.1, .20], surface: [.63, .26, .37, 0], mist: [.01, .11, .08, .01], grade: [.07, .025], sway: 1.24,
    weather: [.31, [.92, -4.6, .58], [.06, .65], [.032, .062], [.77, .88, .93, .42], [.47, 0, .76], [-1, 12]],
    accent: [.13, [.45, -.34, .31], [.8, .72], [.045, .085], [.95, .57, .69, .46], [.55, 0, .23], [0, 6.5]],
  },
  summer: {
    light: [0x9dbcdf, 0x817039, 0xffe0a0, 0x86acf0], tint: .46, atmosphere: [.105, .113, .155],
    cover: [.25, .78, .97, .16], surface: [.98, .15, .48, .035], mist: [-.06, -.11, -.12, -.025], grade: [.12, .08], sway: .76,
    weather: [.19, [.32, .11, .22], [1.1, .96], [.035, .065], [1.7, 1.36, .34, 0], [.66, 1.25, 0], [.1, 4.4]],
    accent: [.10, [.66, .05, .28], [.52, .52], [.04, .063], [.92, .82, .5, .67], [.42, 0, .13], [-.4, 6.3]],
  },
  autumn: {
    light: [0xbba6ad, 0x855133, 0xffbd79, 0x9687a0], tint: .53, atmosphere: [.194, .116, .084],
    cover: [.57, .72, 1.36, .31], surface: [.93, .17, .56, .025], mist: [-.1, .07, .13, .035], grade: [.14, .04], sway: 1.57,
    weather: [.29, [1.45, -.59, .78], [1.2, 1.12], [.05, .102], [1.15, .46, .15, .43], [.72, 0, .24], [-.5, 8.7]],
    accent: [.13, [1.9, -.38, .49], [.85, 1.32], [.037, .072], [1.16, .79, .28, .48], [.58, 0, .25], [-.5, 5.4]],
  },
  winter: {
    light: [0xc0d7ef, 0x647588, 0xd6e9ff, 0x8bb5e3], tint: .61, atmosphere: [.135, .183, .242],
    cover: [.93, .53, 1.52, .21], surface: [.84, .72, .16, 0], mist: [.04, .08, .06, .035], grade: [-.13, .035], sway: 1.31,
    weather: [.40, [.69, -.98, .43], [.70, .78], [.037, .087], [.9, .98, 1.12, .35], [.72, 0, .15], [-1, 12.5]],
    accent: [.20, [1.42, -.50, .53], [.49, .67], [.025, .057], [.75, .91, 1.1, .46], [.62, 0, .26], [-.7, 8.8]],
  },
};

const _seasonColor = new THREE.Color(), _seasonTarget = new THREE.Color();
function seasonHex(a, b, t) { return _seasonColor.set(a).lerp(_seasonTarget.set(b), t).getHex(); }

function seasonalWeather(b, s, season) {
  const [nA, velA, swayA, sizeA, colA, alA, yA] = s.weather;
  const mountainRain = !b.noRain && b.battlefield === 'yaoshan' && season !== 'winter';
  const accent = mountainRain ? WEATHER_PROFILES.rain.a
    : b.battlefield === 'huolu' && season !== 'winter' ? WEATHER_PROFILES.wind.b : s.accent;
  const [nB, velB, swayB, sizeB, colB, alB, yB] = accent;
  const density = b.noRain && season === 'spring' ? 0 : mountainRain ? .22 : b.battlefield === 'huolu' ? .70 : 1;
  return { n: [nA * density, nB * (mountainRain ? .84 : 1)], velA, swayA, sizeA, colA, alA, yA,
    velB, swayB, sizeB, colB, alB, yB, amb: mixC(b.wx.amb, s.atmosphere, .46) };
}

function makeSeasonalBiome(b, season) {
  const s = SEASON_LOOKS[season];
  const paletteKey = b.paletteKey ?? b.key;
  const [earth, grass, tuftA, tuftB, leaf, leafL, coverHex] = SEASON_PALETTES[season][paletteKey];
  const col = {
    ...b.col, earth, grass, tuftA, tuftB, leaf, leafL,
    earthD: seasonHex(b.col.earthD, earth, .27), grassD: seasonHex(b.col.grassD, grass, .60),
    bark: seasonHex(b.col.bark, leaf, b.key === 'ember' ? .23 : .13),
  };
  const t = b.battlefield === 'yaoshan' && season !== 'winter' ? s.tint * .38 : s.tint, a = s.atmosphere;
  const cover = s.cover.slice();
  if (season === 'winter') cover[0] *= ({ ashen: 1, frost: 1.03, fen: .80, ember: .52, dunes: .59 })[paletteKey];
  else if (b.cover[0]) cover[0] = lerp(cover[0], b.cover[0], .43);
  // Seasonal boards share the base biome's routes, encounters, props and liquid settings.
  return {
    ...b, season, col, cover, coverCol: C(coverHex), coverP: s.surface,
    hemi: [seasonHex(b.hemi[0], s.light[0], t), seasonHex(b.hemi[1], s.light[1], t), b.hemi[2]],
    moon: [seasonHex(b.moon[0], s.light[2], t), b.moon[1]], fill: [seasonHex(b.fill[0], s.light[3], t * .7), b.fill[1]],
    clear: mixC(b.clear, a, .085), mistAmb: mixC(b.mistAmb, a, .45),
    mist: b.mist.map((v, i) => v + s.mist[i]), sky: mixC(b.sky, a, .35), lift: mixC(b.lift, a, .105),
    sat: b.sat + s.grade[0], expo: b.expo + s.grade[1], sprAmb: mixC(b.sprAmb, a, .24),
    sway: b.sway * s.sway, wx: seasonalWeather(b, s, season),
  };
}
