
const COL0 = Object.assign({}, COL);
const BIOMES = [
  {
    key: 'ashen', name: '河滩守关', song: true, objective: '守关城楼', enemyStart: { kind: 'camp', name: '金军渡口营寨' },
    col: { stone: 0x686765, stoneD: 0x413e3b, stoneL: 0x8a8579, earth: 0x64574a, earthD: 0x4c4035, grass: 0x565c4a, grassD: 0x3e473b, road: 0x8c7865, roadD: 0x615043, mud: 0x504437, wood: 0x735641, woodD: 0x483b31, woodL: 0x9c7852, bark: 0x443e36, tuftA: 0x747457, tuftB: 0x9b8c65 },
    strata: [0x81776b, 0x4c4b48, 0x65574b, 0x777873, 0x66564a, 0x585651, 0x898476, 0x564c41],
    hemi: [0xa5b8c9, 0x4b463d, 1.25], moon: [0xc7d6df, 1.4], fill: [0x74939d, .44], moonPos: [14, 44, -34],
    clear: [.009, .015, .020], mistAmb: [.12, .155, .19], mist: [.1, .68, 1.25, .16], sky: [.035, .052, .065], lift: [.018, .025, .032], sat: .84, expo: 1.06, sprAmb: [.078, .095, .11],
    cover: [0, .55, .3, .5], coverCol: [1, 1, 1], coverP: [.7, .6, 0, 0],
    wat: [0, 1, 1, 0], watA: [.027, .054, .068], watB: [.31, .44, .52], fall: [0, 1, 1, 0], fallA: [.035, .065, .082], fallB: [.22, .33, .43], spray: 'water',
    relief: [1.7, .5, .26, 0], puddles: 11, ponds: 1, sway: 1, wind: 1, beacon: .70, beaconSize: 1.22,
    wx: { n: [.05, 0], velA: [.35, -.12, .18], swayA: [.5, .5], sizeA: [.03, .055], colA: [.75, .8, .95, 1], alA: [.5, 0, 0], yA: [-1, 9], velB: [0, 0, 0], swayB: [0, 0], sizeB: [.05, .05], colB: [1, 1, 1, 1], alB: [0, 0, 0], yB: [0, 1], amb: [.1, .14, .22] },
    roster: ['skel', 'knight', 'rat', 'jinHeavy', 'jinIron'],
    waveLead: [null, 'knight', 'rat', 'jinHeavy', 'jinIron'],
    mobs: {}, early: {}, boss: ['giant', 'ogre'],
    trees: [['willow', 7, 2.5, 3.8], ['tree', 4, 2.3, 3.5]], stumps: 3, rocks: 49, tufts: 320, webs: 0,
  },
  {
    key: 'frost', name: '霜原守寨', song: true, plain: true, objective: '宋军木寨', enemyStart: { kind: 'camp', name: '金军霜原营寨' },
    col: { stone: 0x8e8068, stoneD: 0x5b5042, stoneL: 0xb1a183, earth: 0x7d6446, earthD: 0x564331, grass: 0x898157, grassD: 0x665d40, moss: 0x626b46, road: 0xac8b60, roadD: 0x796147, mud: 0x544434, bark: 0x534235, wood: 0x896344, woodD: 0x563a2d, woodL: 0xb79062, tuftA: 0x887545, tuftB: 0xb9a06c, leaf: 0x586442, leafL: 0x7d8051 },
    strata: [0xa1865f, 0x66503b, 0x8a6b4a, 0xb29971, 0x72583f, 0x907757, 0xb5a384, 0x695744],
    hemi: [0xb8c4cf, 0x635438, 1.28], moon: [0xf0cb95, 1.58], fill: [0x8ea8c5, .48], moonPos: [22, 33, -29],
    clear: [.018, .021, .024], mistAmb: [.16, .147, .12], mist: [-.25, .39, .85, .1], sky: [.068, .072, .076], lift: [.024, .026, .028], sat: .93, expo: 1.07, sprAmb: [.14, .135, .11],
    cover: [0, .55, .3, .5], coverCol: [1, 1, 1], coverP: [.7, .6, 0, 0],
    wat: [0, 1, 1, 0], watA: [.03, .075, .12], watB: [.4, .48, .58], fall: [0, 1, 1, 0], fallA: [.1, .17, .27], fallB: [.46, .58, .72], spray: 'none',
    relief: [.65, .13, .2, 0], puddles: 0, ponds: 0, sway: 1.25, wind: 1.23, beacon: .42, beaconSize: .64,
    wx: { n: [0, .12], velA: [0, 0, 0], swayA: [0, 0], sizeA: [.03, .04], colA: [1, 1, 1, 1], alA: [0, 0, 0], yA: [0, 1], velB: [3.1, .06, .6], swayB: [.25, .88], sizeB: [.043, .066], colB: [.82, .69, .43, 1], alB: [.24, 0, .2], yB: [.1, 2.8], amb: [.17, .15, .12] },
    roster: ['skel', 'knight', 'rat', 'jinHeavy', 'jinIron'],
    waveLead: [null, 'rat', 'knight', 'jinIron', 'jinHeavy'],
    mobs: {}, early: {}, boss: ['ogre', 'giant'],
    trees: [['tree', 2, 2.2, 2.8]], stumps: 1, rocks: 23, tufts: 440, webs: 0,
  },
  {
    key: 'fen', name: '长社龙纛', song: true, standard: true, objective: '御驾龙纛', enemyStart: { kind: 'camp', name: '金军围城大寨' },
    col: { stone: 0x5c6858, stoneD: 0x384234, stoneL: 0x84907a, earth: 0x3b3a28, earthD: 0x24261a, grass: 0x40582c, grassD: 0x2c3e22, moss: 0x4c682e, road: 0x6c6a56, roadD: 0x48483a, mud: 0x2a281c, bark: 0x2c2820, tuftA: 0x486a30, tuftB: 0x7a8a40, leaf: 0x2a4626, leafL: 0x4c6c34 },
    strata: [0x5a5a40, 0x2c3226, 0x4a4030, 0x66705a, 0x3a3020, 0x44503a, 0x777a5c, 0x33382a],
    hemi: [0xa7b5ba, 0x424245, 1.27], moon: [0xe1e4ea, 1.5], fill: [0x8a9eae, .43], moonPos: [10, 46, -32],
    clear: [.009, .012, .016], mistAmb: [.15, .152, .16], mist: [-.14, .55, .91, .14], sky: [.049, .058, .061], lift: [.021, .023, .026], sat: .67, expo: 1.02, sprAmb: [.04, .08, .065],
    cover: [.23, .8, 1.1, .55], coverCol: [.075, .125, .05], coverP: [.92, .3, .4, 0],
    wat: [0, .75, .9, 0], watA: [.023, .045, .047], watB: [.32, .40, .41], fall: [0, .8, .9, 0], fallA: [.016, .034, .018], fallB: [.17, .27, .18], spray: 'water',
    relief: [1.0, .3, .7, 0], puddles: 6, ponds: 1, sway: 1.05, wind: 1.2, beacon: .14, beaconSize: .31,
    wx: { n: [0, .09], velA: [.12, .02, .08], swayA: [1.3, .45], sizeA: [.05, .085], colA: [1.3, 1.9, .4, 0], alA: [1, 1.3, 0], yA: [.3, 3.4], velB: [.2, -.07, .12], swayB: [.6, .4], sizeB: [.03, .05], colB: [.7, .95, .7, 1], alB: [.5, 0, 0], yB: [-1, 7], amb: [.09, .2, .15] },
    roster: ['skel', 'knight', 'rat', 'jinHeavy', 'jinIron'],
    waveLead: [null, 'knight', 'jinHeavy', 'jinIron', 'rat'],
    mobs: {}, early: {}, boss: ['giant', 'ogre'],
    trees: [['willow', 4, 2.2, 3.4], ['tree', 3, 2.2, 3.3]], stumps: 3, rocks: 36, tufts: 350, webs: 0,
  },
  {
    key: 'ember', name: '尧山雨战', song: true, battlefield: 'yaoshan', objective: '石寨', enemyStart: { kind: 'array', name: '金军山前大阵' },
    col: { stone: 0x4b5355, stoneD: 0x282e32, stoneL: 0x737f80, earth: 0x3b4039, earthD: 0x1c1819, grass: 0x435448, grassD: 0x2b3c33, moss: 0x3a3230, road: 0x666c60, roadD: 0x3c3634, mud: 0x1e1716, bark: 0x15110f, tuftA: 0x3a2c24, tuftB: 0x6a4a30 },
    strata: [0x3a363c, 0x1c1a20, 0x4a514e, 0x2a262c, 0x56625a, 0x242026, 0x4a4650, 0x303b3a],
    hemi: [0x899da7, 0x3e4740, 1.27], moon: [0xc5d9e2, 1.34], fill: [0x638594, .4], moonPos: [18, 40, -32],
    clear: [.012, .023, .028], mistAmb: [.095, .13, .15], mist: [-.24, .64, .86, .15], sky: [.023, .049, .059], lift: [.017, .023, .027], sat: .70, expo: .97, sprAmb: [.05, .09, .10],
    cover: [.42, .78, .9, .55], coverCol: [.06, .09, .08], coverP: [.94, .4, .4, 0],
    wat: [0, 1, 1, 0], watA: [.027, .056, .063], watB: [.32, .40, .43], fall: [0, 1, 1, 0], fallA: [.02, .05, .05], fallB: [.20, .3, .32], spray: 'water',
    relief: [1.9, .48, 1.05, 0], puddles: 13, ponds: 0, sway: 1.05, wind: 1.45, beacon: .22, beaconSize: .34,
    wx: { amb: [.13, .18, .19] },
    roster: ['knight','skel','jinHeavy','rat','jinIron'], waveLead: [null,'knight','jinHeavy','rat','jinIron'],
    mobs: {}, early: {}, boss: ['giant','ogre'],
    trees: [['pine', 9, 2.3, 4.2], ['tree', 4, 2.3, 3.7]], stumps: 3, rocks: 71, tufts: 155, webs: 0,
  },
  {
    key: 'dunes', name: '获鹿决战', song: true, battlefield: 'huolu', objective: '帅营', enemyStart: { kind: 'array', name: '金军平野大阵' },
    col: { stone: 0xb08e6c, stoneD: 0x7a5c48, stoneL: 0xd4b48c, earth: 0xa88c66, earthD: 0x7c6448, grass: 0xbca27a, grassD: 0x927856, moss: 0x7a7444, road: 0xa89478, roadD: 0x786652, mud: 0x64503a, bark: 0x4c3a28, tuftA: 0x8a8048, tuftB: 0xc0a860, leaf: 0x38582e, leafL: 0x66863e },
    strata: [0xb8845c, 0x8e5a40, 0xd6b080, 0x744a38, 0xc89866, 0x9c6a4c, 0xe4cca0, 0x805640],
    hemi: [0xb6b2a1, 0x594c32, 1.22], moon: [0xf3e1b9, 1.48], fill: [0x819ca1, .35], moonPos: [26, 32, -36],
    clear: [.016, .014, .010], mistAmb: [.13, .115, .082], mist: [-.20, .48, .56, .12], sky: [.06, .051, .034], lift: [.029, .024, .015], sat: .79, expo: 1.03, sprAmb: [.09, .078, .05],
    cover: [.48, .76, .9, .68], coverCol: [.30, .24, .14], coverP: [.95, .5, .25, .05],
    wat: [0, 1, 1, 0], watA: [.028, .039, .03], watB: [.27, .33, .32], fall: [0, 1, 1, 0], fallA: [.02, .06, .07], fallB: [.24, .36, .38], spray: 'water',
    relief: [.64, .29, .28, 0], puddles: 5, ponds: 0, sway: 1.3, wind: 1.35, beacon: .22, beaconSize: .36,
    wx: { amb: [.20, .17, .10] },
    roster: ['rat','knight','jinHeavy','jinIron','skel'], waveLead: [null,'rat','knight','jinHeavy','jinIron'],
    mobs: {}, early: {}, boss: ['loushi'],
    trees: [['tree', 7, 2.3, 3.8]], stumps: 2, rocks: 26, tufts: 255, webs: 0,
  },
];
const BAGONG = {
  ...BIOMES[0], key: 'bagong', name: '八公山·下蔡', chapter: '隔淮守城', objective: '下蔡城',
  battlefield: 'bagong', enemyStart: { kind: 'camp', name: '淮北金军大寨' }, paletteKey: 'ashen', half: 36, riverHalf: 3.2, relief: [1.2, .32, .2, 0], ponds: 0, puddles: 5,
  clear: [.016, .023, .029], watA: [.045, .12, .145], watB: [.35, .59, .67],
  trees: [['willow', 13, 2.5, 3.8], ['tree', 15, 2.3, 3.5]], rocks: 60, tufts: 540,
};
const CAMPAIGN = [BAGONG, BIOMES[2], BIOMES[3], BIOMES[4]];
const YAO_DUEL = {
  ...BIOMES[3], key: 'yao-duel', paletteKey: 'ember', name: '尧山决战', chapter: '宋金对攻', objective: '宋军大营',
  half: 33, halfZ: 48, duel: true, noRain: true,
  col: { ...BIOMES[3].col, road: 0x8c826b, roadD: 0x574e42 },
  hemi: [0xadc3cf, 0x625b50, 1.45], moon: [0xffdab0, 2.08], fill: [0x859fc5, .48], moonPos: [-38, 43, 24],
  clear: [.016, .023, .027], mistAmb: [.105, .14, .16], mist: [-.49, .49, .46, .12],
  lift: [.018, .023, .027], sat: .79, expo: 1.06,
};
const MAPS = [...CAMPAIGN, YAO_DUEL, BIOMES[0], BIOMES[1]];

function selectCampaignStart(value, boardIndex) {
  const map = MAPS.find(b => b.key === value || b.name === value) ?? BIOMES[value];
  const start = CAMPAIGN.indexOf(map);
  BIOME.skirmish = map && start < 0 ? { map, boardIndex } : null;
  BIOME.start = (BIOME.skirmish ? -1 : Math.max(0, start)) - boardIndex;
}
function objectiveName(B) { return B.bio.objective; }
function victoryLabel(B) { return '守住了' + objectiveName(B); }
const BIOME = { start: 0 };
const SEASON_BOARDS = new Map();
function selectedSeason(value = HASH.season) { return Object.prototype.hasOwnProperty.call(SEASON_LOOKS, value) ? value : 'autumn'; }
function defeatLabel(B) { return objectiveName(B) + '失守'; }
function biomeFor(index) {
  const n = CAMPAIGN.length, i = ((BIOME.start + index) % n + n) % n;
  const base = BIOME.skirmish?.boardIndex === index ? BIOME.skirmish.map : CAMPAIGN[i];
  const season = selectedSeason();
  const key = base.key + ':' + season;
  if (!SEASON_BOARDS.has(key)) SEASON_BOARDS.set(key, makeSeasonalBiome(base, season));
  return SEASON_BOARDS.get(key);
}
function applyBiomePalette(b) { Object.assign(COL, COL0); for (const k in b.col) COL[k] = C(b.col[k]); }

const LOOK = { cur: null, to: null, bio: null };
function lookOf(b) {
  return { hs: C(b.hemi[0]), hg: C(b.hemi[1]), hi: [b.hemi[2]], mc: C(b.moon[0]), mi: [b.moon[1]], fc: C(b.fill[0]), fi: [b.fill[1]], clear: b.clear.slice(), mAmb: b.mistAmb.slice(), mist: b.mist.slice(), sky: b.sky.slice(), lift: b.lift.slice(), grade: [b.sat, b.expo], amb: b.sprAmb.slice(), wamb: b.wx.amb.slice() };
}
const _lc = new THREE.Color();
function applyLook(L) {
  LT.hemi.color.setRGB(L.hs[0], L.hs[1], L.hs[2]); LT.hemi.groundColor.setRGB(L.hg[0], L.hg[1], L.hg[2]); LT.hemi.intensity = L.hi[0];
  LT.moon.color.setRGB(L.mc[0], L.mc[1], L.mc[2]); LT.moon.intensity = L.mi[0]; LT.fill.color.setRGB(L.fc[0], L.fc[1], L.fc[2]); LT.fill.intensity = L.fi[0];
  R.renderer.setClearColor(_lc.setRGB(L.clear[0], L.clear[1], L.clear[2]), 1);
  const a = R.mats.atmo.uniforms, c = R.mats.comp.uniforms;
  a.uMistAmb.value.set(L.mAmb[0], L.mAmb[1], L.mAmb[2]); a.uMist.value.set(L.mist[0], L.mist[1], L.mist[2], L.mist[3]);
  SH.uSky.value.setRGB(L.sky[0], L.sky[1], L.sky[2]); c.uLift.value.set(L.lift[0], L.lift[1], L.lift[2]); c.uGrade.value.y = L.grade[0]; R.exposure = L.grade[1];
  FX.alpha.mesh.material.uniforms.uAmb.value.set(L.amb[0], L.amb[1], L.amb[2]); WX.u.uAmb.value.set(L.wamb[0], L.wamb[1], L.wamb[2]);
}
function setBiomeLook(B, instant) {
  const b = B.bio; LOOK.bio = b; LOOK.to = lookOf(b);
  if (instant || !LOOK.cur) LOOK.cur = lookOf(b);
  SH.uCover.value.fromArray(b.cover); SH.uCoverCol.value.fromArray(b.coverCol); SH.uCoverP.value.fromArray(b.coverP);
  SH.uWat.value.fromArray(b.wat); SH.uWatA.value.fromArray(b.watA); SH.uWatB.value.fromArray(b.watB); SH.uWind.value = b.sway;
  const f = MAT.fall.uniforms; f.uFP.value.fromArray(b.fall); f.uFA.value.fromArray(b.fallA); f.uFB.value.fromArray(b.fallB);
  setWeatherBoard(B, instant);
  const m = B.mirrored, p = b.moonPos; LT.moon.position.set(m ? p[2] : p[0], p[1], m ? p[0] : p[2]); LT.moon.target.position.set(0, 0, 0);
  const shadow = LT.moon.shadow, sc = shadow.camera;
  const radius = b.duel ? Math.hypot(B.half, B.halfZ) + 2 : BH * 1.7;
  sc.left = sc.bottom = -radius; sc.right = sc.top = radius;
  sc.far = b.duel ? 145 : 130;
  sc.updateProjectionMatrix();
  shadow.needsUpdate = true;
  applyLook(LOOK.cur); updateWeather(0, LOOK.cur, b.sway);
}
function updateBiomeLook(dt) {
  if (!LOOK.cur) return;
  const k = 1 - Math.exp(-dt * 1.6), a = LOOK.cur, b = LOOK.to;
  for (const key in a) { const x = a[key], y = b[key]; for (let i = 0; i < x.length; i++) x[i] += (y[i] - x[i]) * k; }
  applyLook(a); updateWeather(dt, a, LOOK.bio.sway);
}
