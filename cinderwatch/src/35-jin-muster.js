
function jinTent(S) {
  const dark = C(0x303c44), light = C(0x566975), trim = C(0xb6a174);
  const a = [-1.24, .06, -.95], b = [-1.30, .06, .95], c = [1.24, .06, .95], d = [1.24, .06, -.95];
  const f = [0, 1.75, -.91], g = [0, 1.75, .91];
  S.quad(b, g, f, a, dark, L_CLOTH, .92);
  S.quad(d, f, g, c, light, L_CLOTH, .92);
  S.tri(a, f, d, dark, L_CLOTH, .92);
  S.tri(b, c, g, trim, L_CLOTH, .92);
  S.box(.65, 1.08, .07, 0, .56, .985, JIN_INK, { l: L_CLOTH });
  for (const p of [a, b, c, d]) S.seg(p, [p[0] * 1.24, .015, p[2] * 1.2], .024, .023, trim, { l: L_WOOD, n: 4 });
}

function jinRankSoldier(S, heavy, variant) {
  const armor = C(heavy ? 0x46515c : 0x34414a), cloth = C(variant ? 0x56443a : 0x29353b);
  const wood = { l: L_WOOD }, metal = { l: L_METAL, n: 6 };
  for (const side of [-1, 1]) {
    S.box(.17, .56, .21, side * .13, .29, 0, cloth, { l: L_CLOTH });
    S.box(.17, .13, .31, side * .13, .07, .04, JIN_INK, wood);
  }
  S.cyl(.29, .63, 0, .83, 0, armor, { ...metal, rt: .84 });
  S.box(.49, .09, .36, 0, .66, .025, cloth, { l: L_CLOTH });
  S.sph(.136, 0, 1.29, 0, C(0xa58466), { w: 6, h: 4 });
  S.cone(.163, .30, 0, 1.48, -.012, JIN_STEEL, metal);
  S.box(.39, .51, .085, -.24, .82, .20, heavy ? JIN_STEEL : JIN_INK, { l: L_WOOD, r: [0, .22, .13] });
  S.seg([.26, .13, .10], [.26, 1.92, .16], .028, .021, COL.woodL, { ...wood, n: 4 });
  S.cone(.069, .24, .26, 2.01, .16, COL.stoneL, metal);
}

function buildJinMuster(B, entry, road, s, sideRoute) {
  const { kind } = B.bio.enemyStart, p = pathAt(road, s, {}), yaw = Math.atan2(p.tx, p.tz);
  const rng = makeRng(B.seed * 619 + (sideRoute ? 881 : 237)), stage = new Soup();
  const point = (u, v) => [p.x + p.tz * u + p.tx * v, p.z - p.tx * u + p.tz * v];
  const add = (u, v, r, draw, turn = 0, edge = false) => {
    const [x, z] = point(u, v);
    if (Math.max(Math.abs(x), Math.abs(z)) > B.half - r - .14) return;
    if (!edge && B.dRoadAt(x, z) < ROAD_HALF + r) return;
    if (B.dStrAt(x, z) < (B.bio.riverHalf || 2.1) + r) return;
    if (B.pads.some(q => dist2(x, z, q.x, q.z) < (1.76 + r) ** 2)) return;
    if (B.ponds.some(q => dist2(x, z, q.x, q.z) < (q.r + r + .5) ** 2)) return;
    if (B.jinFootprints.some(q => dist2(x, z, q.x, q.z) < (q.r + r * .8) ** 2)) return;
    const T = new Soup(), y = B.heightAt(x, z);
    draw(T);
    stage.merge(T, { p: [x, y, z], ry: yaw + turn, ao: [0, .63, .76] });
    B.jinFootprints.push({ x, z, r });
  };
  const flags = (u, v, h) => add(u, v, .31, S => songFlag(S, rng, 0, 0, h, false), 0, true);
  if (kind === 'camp') {
    for (const side of [-1, 1]) {
      flags(side * 2.04, .26, 3.7);
      for (const [u, v] of [[3.45, 0], [5.20, 0], [5.20, -1.9], [5.20, -3.8]]) {
        add(u * side, v, .85, S => songPalisade(S, rng, -.93, .93, 0, 1.22), u > 4 ? HPI : 0, true);
      }
      add(side * 3.55, -2.12, 1.29, jinTent, side * .19);
      if (!sideRoute) add(side * 7.15, -.74, 1.28, jinTent, side * .38);
      add(side * 2.65, -1.04, .6, S => {
        PROP.crate(S, 0, 0, 0, .56, rng, .13);
        PROP.crate(S, .12, .43, -.06, .37, rng, -.09);
      });
    }
  } else {
    for (const side of [-1, 1]) {
      flags(side * 2.26, 1.20, sideRoute ? 3.1 : 4.15);
      flags(side * 5.05, -.21, 3.25);
      for (let row = 0; row < (sideRoute ? 2 : 3); row++) for (let col = 0; col < 4; col++) {
        const u = side * (2.02 + col * 1.06 + (row % 2) * .16), v = .22 - 1.29 * row;
        add(u, v, .38, S => jinRankSoldier(S, B.bio.key === 'dunes' || row === 0, col % 2));
      }
    }
  }
  const label = { x: p.x, y: p.y + (kind === 'camp' ? 4.05 : 4.42), z: p.z };
  if (stage.P.length) B.structs.push({ soup: stage, cx: p.x, cy: p.y, cz: p.z, kind: sideRoute ? 'jinReinforcement' : 'jinMuster' });
  entry.label = label;
}

function dressJinEntrances(B) {
  B.jinFootprints = [];
  const i = Math.max(0, B.px.findIndex(x => x >= B.lay.cave.x));
  B.cave = { x: B.px[i], y: B.py[i], z: B.pz[i], s: Math.max(.6, (i - 5) * PATH_STEP) };
  buildJinMuster(B, B.cave, B, i * PATH_STEP, false);
  buildJinMuster(B, B.reinforcement, B.reinforcement.path, 3.35, true);
}

function jinPropClear(B, x, z, r) {
  return B.jinFootprints.every(p => dist2(x, z, p.x, p.z) > (p.r + r) ** 2);
}
