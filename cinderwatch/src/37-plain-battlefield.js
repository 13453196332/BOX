
function plainFallenSoldier(S, song, rng) {
  const cloth = C(song ? 0x8d3d32 : 0x35454f), metal = C(song ? 0x65564b : 0x495760);
  const edge = C(song ? 0xac784d : 0x778186), boots = C(0x382f29), skin = C(0x976d50);
  const side = rng() < .5 ? -1 : 1;
  S.box(.43, .25, .52, 0, .17, 0, cloth, { l: L_CLOTH, r: [.07, .08 * side, .18 * side] });
  for (const z of [-.16, -.025, .11]) {
    S.box(.39, .055, .12, 0, .29, z, metal, { l: L_METAL, r: [0, .08 * side, .17 * side] });
    for (const x of [-.13, .13]) S.box(.035, .016, .072, x, .32, z, edge, { l: L_METAL });
  }
  S.box(.37, .13, .07, 0, .19, -.24, edge, { l: L_CLOTH });
  S.sph(.13, .035 * side, .16, .37, skin, { w: 6, h: 4, l: L_PLAIN });
  S.box(.25, .14, .21, .035 * side, .18, .44, metal, { l: L_METAL, r: [-.16, .11 * side, 0] });
  S.box(.27, .035, .13, .035 * side, .26, .41, edge, { l: L_METAL });
  for (const s of [-1, 1]) {
    const bend = s === side ? .10 : -.10, foot = s * .16 + bend;
    S.seg([s * .105, .15, -.22], [s * .14 + bend, .13, -.49], .10, .085, cloth, { n: 5, l: L_CLOTH });
    S.seg([s * .14 + bend, .13, -.49], [foot, .09, -.76], .085, .068, boots, { n: 5, l: L_WOOD });
    S.box(.15, .10, .19, foot, .072, -.78, boots, { l: L_WOOD });
    const hand = [s * .46, .065, s === side ? .35 : -.14];
    S.seg([s * .19, .19, .16], [s * .35, .10, .12], .085, .068, metal, { n: 5, l: L_METAL });
    S.seg([s * .35, .10, .12], hand, .068, .05, cloth, { n: 5, l: L_CLOTH });
  }
  S.box(.38, .06, .28, side * .56, .05, -.25, metal, { l: L_METAL, r: [.11, .4 * side, .07 * side] });
}

function scatterPlainBattlefield(B, free, occupied) {
  const rng = makeRng(B.sd + 2171);
  const ash = C(0x42392e), soot = C(0x302924), canvas = C(0xa9936e);
  const timber = { l: L_WOOD }, burned = C(0x49372c);
  const crossing = B.ravine;
  const sites = [
    ['works', crossing.x + 4, crossing.z + 2, 1.65, true],
    ['wagon', 9, 8, 1.75, true],
    ['fire', 11, -2, 1.52, true],
    ['flag', -6, 11, 1.05, false],
    ['wagon', -10, -5, 1.65, false],
    ['fire', -8, 6, 1.52, false],
    ['works', 1, -7, 1.55, false],
    ['flag', 12, 12, 1.1, true],
    ['fire', 6, -9, 1.38, false],
    ['fallen', crossing.x + 4, crossing.z + 2, 1.02, true],
    ['fallen', crossing.x - 4, crossing.z - 1, 1.02, false],
    ['fallen', 9, 8, 1.02, true],
    ['fallen', -6, 11, 1.02, false],
    ['fallen', 1, -7, 1.02, true],
  ];
  B.battlefield = [];
  for (const [kind, sx, sz, r, song] of sites) {
    let best = null, score = Infinity;
    for (let z = -14; z <= 14; z += 1) for (let x = -14; x <= 14; x += 1) {
      if (!free(x, z, r, ROAD_HALF + .25, 1.85)) continue;
      const h = B.heightAt(x, z);
      const uneven = Math.max(...[[r, 0], [-r, 0], [0, r], [0, -r]].map(([dx, dz]) => Math.abs(B.heightAt(x + dx, z + dz) - h)));
      if (uneven > (kind === 'fallen' ? .18 : .65)) continue;
      const s = dist2(x, z, sx, sz) + uneven * 9 + rng() * 2;
      if (s < score) { best = { x, z, r, kind }; score = s; }
    }
    if (!best) continue;
    const { x, z } = best, S = new Soup(), heading = rng() * TAU;
    const flag = new Soup(), cloth = song ? C(0x963c32) : C(0x33424b), trim = song ? C(0xb79961) : C(0x7a8585);
    const banner = (h, tip) => {
      flag.seg([0, -.12, 0], [0, h + .08, 0], .057, .039, burned, timber);
      flag.seg([-.37, h, 0], [.41, h, 0], .038, .029, COL.wood, timber);
      clothPanel(flag, { x0: -.35, x1: .38, yTop: h - .055, len: h * .53, z: .036, col: cloth, col2: trim, rng, sway: .8, rag: .58 });
      S.merge(flag, { p: [-r * .53, .03, -.22], ry: -.44, r: [0, 0, tip] });
    };
    if (kind === 'fallen') {
      plainFallenSoldier(S, song, rng);
    } else if (kind === 'wagon') {
      const W = new Soup();
      for (let i = -2; i <= 2; i++) W.box(.19, .12, 1.5, i * .2, .39, 0, mixC(burned, COL.woodL, rng() * .6), timber);
      for (const side of [-1, 1]) {
        W.box(.13, .22, 1.48, side * .49, .53, -.04, COL.wood, timber);
        W.seg([side * .36, .34, -.58], [side * .45, .18, -1.41], .065, .05, burned, timber);
      }
      S.merge(W, { p: [.25, .15, .05], r: [.17, 0, -.39] });
      for (let k = 0; k < 10; k++) {
        const a = k * TAU / 10, b = a + TAU / 10, p = a => [-.75 + .49 * Math.cos(a), .24 + .49 * Math.sin(a) * .26, .61 + .49 * Math.sin(a)];
        S.seg(p(a), p(b), .052, .05, burned, { n: 4, l: L_WOOD });
        if (k % 2 === 0) S.seg([-.75, .24, .61], p(a), .027, .024, COL.wood, { n: 4, l: L_WOOD });
      }
      PROP.crate(S, -.3, -.06, -1.07, .43, rng, .61);
      PROP.barrel(S, .98, -.01, .66, .73, rng);
      banner(1.74, .27);
    } else if (kind === 'works') {
      for (let k = -3; k <= 3; k++) {
        const px = k * .35, z0 = .15 + Math.abs(k) * .12;
        S.rock(rng.range(.31, .43), px, .14, z0, mixC(ash, COL.earth, rng()), { l: L_ROCK, d: 0, sq: .55 });
        if (k !== -1 && k !== 0) S.seg([px, .24, z0], [px + rng.range(-.22, .24), rng.range(.55, .92), z0 + rng.range(-.22, .12)], .071, .041, burned, { n: 5, l: L_WOOD });
      }
      S.seg([-.96, .24, .46], [1.25, .43, .59], .083, .056, COL.wood, timber);
      S.seg([-.81, .32, .46], [-.25, .14, 1.08], .073, .039, burned, timber);
      banner(1.57, -.36);
    } else if (kind === 'fire') {
      S.cyl(.83, .048, 0, .03, 0, soot, { n: 11, l: L_DIRT, jit: .095 });
      for (let k = 0; k < 10; k++) {
        const a = k * TAU / 10 + rng() * .18, d = rng.range(.43, .63);
        S.rock(rng.range(.13, .23), Math.cos(a) * d, .08, Math.sin(a) * d, mixC(ash, COL.stoneD, rng()), { l: L_ROCK, sq: .62, d: 0 });
      }
      for (let k = 0; k < 6; k++) {
        const a = rng() * TAU, dx = Math.cos(a), dz = Math.sin(a);
        S.seg([dx * .59, .08, dz * .59], [-dx * .20, .15, -dz * .20], .068, .037, soot, timber);
      }
      S.seg([-.88, -.03, -.66], [-.65, .68, -.54], .052, .032, burned, timber);
      S.tri([-.66, .65, -.55], [.59, .097, -.26], [.22, .11, -.87], canvas, L_CLOTH, .86);
      B.fires.push({ x, z, y: B.heightAt(x, z) + .10, size: .22 + rng() * .11,
        fx: { layers: 1, glow: .22, smoke: 2.35, embers: .45, r: .86, g: .50, b: .26 } });
    } else {
      banner(rng.range(1.7, 2.05), rng.range(-.29, .36));
      S.seg([-.53, .11, .51], [.65, .24, -.05], .054, .03, burned, timber);
      S.box(.48, .065, .58, .40, .088, .55, cloth, { l: L_CLOTH, r: [.10, -.37, .07] });
    }
    for (let k = 0; k < 4; k++) S.box(rng.range(.13, .26), .068, rng.range(.26, .55), rng.range(-.66, .64), .09, rng.range(-.91, .96), burned, { l: L_WOOD, r: [0, rng() * TAU, 0] });
    B.put(S, x, z, { ry: heading, ao: [0, .32, .72] });
    B.battlefield.push(best);
    occupied.push([x, z, r]);
  }
}
