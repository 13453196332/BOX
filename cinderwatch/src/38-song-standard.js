
function buildSongStandard(B) {
  const end = B.n - 1, x = B.px[end], y = B.py[end], z = B.pz[end];
  const S = new Soup(), flag = new Soup(), brazier = new Soup();
  const yaw = PI / 4, q = Math.SQRT1_2;
  const at = (u, v) => {
    const gx = x + (u + v) * q, gz = z - 1.72 + (v - u) * q;
    return [gx, B.heightAt(gx, gz), gz];
  };
  const post = at(0, 0), mount = new Soup();
  const ink = C(0x222632), scarlet = C(0xbc2324), cinnabar = C(0xe34136), wine = C(0x4b161b), red = C(0xa04a39);
  const ochre = C(0xb87b39), gold = C(0xe9b85a), silk = C(0xffd887);
  const wood = { l: L_WOOD }, stone = { l: L_MASON }, metal = { l: L_METAL, rough: .59 }, cloth = { l: L_CLOTH };

  const pedestal = new Soup(), braces = new Soup();
  pedestal.box(1.94, .42, 1.49, 0, -.07, 0, COL.stoneD, stone);
  pedestal.box(1.68, .13, 1.25, 0, .16, 0, COL.stone, stone);
  pedestal.box(1.56, .19, .54, 0, .026, .83, COL.stone, stone);
  for (const side of [-1, 1]) {
    braces.seg([side * .61, .24, -.37], [side * .12, 1.02, -.10], .069, .056, wine, { ...wood, n: 4 });
    mount.seg([side * .77, .19, -.56], [side * .77, .19, .56], .033, .033, ochre, { ...metal, n: 4 });
  }
  mount.seg([0, -.13, -.16], [0, 5.83, -.16], .14, .078, wine, { ...wood, n: 8 });
  for (const h of [.37, .54, 1.28, 2.15, 5.29, 5.59]) mount.cyl(h < 3 ? .144 : .11, .094, 0, h, -.16, ochre, { ...metal, n: 8 });
  mount.seg([-2.04, 5.25, .09], [2.04, 5.25, .09], .081, .081, wine, { ...wood, n: 8 });
  for (const u of [-2.03, 2.03]) {
    mount.ico(.13, u, 5.25, .09, gold, { ...metal, d: 0, sc: [1.37, .72, .72] });
    mount.seg([u * .90, 5.24, .09], [u * .97, 4.79, .09], .031, .048, red, { ...cloth, n: 5 });
    mount.seg([u * .97, 4.82, .09], [u, 4.57, .07], .062, .014, ochre, { ...cloth, n: 5 });
  }
  mount.seg([0, 5.25, -.17], [0, 5.25, .16], .105, .09, ochre, { ...metal, n: 6 });
  mount.ico(.22, 0, 5.82, -.16, ochre, { ...metal, d: 0, sc: [1, .77, 1] });
  mount.cyl(.17, .10, 0, 6.02, -.16, ochre, { ...metal, n: 7 });
  const plume = new Soup(), hair = makeRng(10427);
  plume.ico(.23, 0, 6.12, -.14, ink, { d: 1, sc: [1, 1.07, 1.18] });
  for (let i = 0; i < 26; i++) {
    const spread = hair.range(-.26, .26), length = hair.range(.74, 1.32);
    const strand = t => [spread * (.55 + t) + .60 * t * length,
      6.12 + Math.sin(t * 2.55) * (.56 - spread * .22) - t * t * .17, -.14 + t * length];
    const color = i % 7 === 0 ? C(0x303038) : C(i % 3 === 0 ? 0x1d1c22 : 0x111015);
    for (let k = 0; k < 7; k++) {
      const t = k / 7, next = (k + 1) / 7;
      plume.seg(strand(t), strand(next), .058 * (1 - t), Math.max(.003, .058 * (1 - next)), color, { ...cloth, n: 4 });
    }
  }

  // Use the same folded surface for the silk and every embroidered stroke.
  const p = (u, h, lift = 0) => {
    const loose = sat((1.50 - h) / 3.65);
    return [u * 1.13, h + 3.68 + .51 * loose ** 2,
      .10 + loose * (.64 + .15 * Math.cos(u * 5.8 + h * 1.65)) + lift];
  };
  const stitch = { emis: .084, uvs: 1.7 }, weave = { emis: .036, uvs: 1.4 };
  const quad = (a, b, c, d, color, opt = weave) => {
    flag.quad(a, b, c, d, color, L_CLOTH, .93, opt);
    flag.quad(a, d, c, b, color, L_CLOTH, .93, opt);
  };
  const half = 1.76, top = 1.50, hem = -.99, cols = 30, rows = 20;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const l = lerp(-half, half, i / cols), r = lerp(-half, half, (i + 1) / cols);
    const lo = lerp(hem, top, j / rows), hi = lerp(hem, top, (j + 1) / rows);
    const border = i < 2 || i >= cols - 2 || j === rows - 1 || j === 0;
    const fold = .5 + .5 * Math.cos((l + r) * 3.5 + lo * 1.85);
    const color = i === 1 || i === cols - 2 || j === rows - 2 ? ochre : border ? ink :
      mixC(mixC(wine, scarlet, .72 + .28 * fold), cinnabar, .40 * fold ** 2);
    quad(p(l, lo), p(r, lo), p(r, hi), p(l, hi), color);
  }
  for (const [u, length, drift] of [[-1.16, .88, -.21], [0, 1.14, .035], [1.16, .83, .19]]) {
    const tail = (k, v) => p(u + drift * v * v + k * .545 * (1 - v * .78), hem - length * v + k * .09 * v);
    const edges = [-1, -.77, -.64, .64, .77, 1], colors = [ink, ochre, scarlet, ochre, ink];
    for (let i = 0; i < 8; i++) for (let k = 0; k < colors.length; k++)
      quad(tail(edges[k], i / 8), tail(edges[k + 1], i / 8), tail(edges[k + 1], (i + 1) / 8), tail(edges[k], (i + 1) / 8), colors[k]);
    const a = tail(-1, 1), b = tail(1, 1), point = p(u + drift * 1.17, hem - length - .14);
    flag.tri(a, point, b, gold, L_CLOTH, .93, stitch);
    flag.tri(b, point, a, gold, L_CLOTH, .93, stitch);
  }

  // Variable-width satin stitches carry the dragon silhouette without external textures.
  const thread = (knots, color = gold, relief = .029) => {
    const curve = (a, b, c, d, t) => b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * b - a - 3 * c + d)));
    const points = [];
    for (let i = 0; i < knots.length - 1; i++) {
      const a = knots[Math.max(i - 1, 0)], b = knots[i], c = knots[i + 1], d = knots[Math.min(i + 2, knots.length - 1)];
      const steps = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / .085);
      for (let j = 0; j < steps; j++) points.push(b.map((_, k) => curve(a[k], b[k], c[k], d[k], j / steps)));
    }
    points.push(knots[knots.length - 1]);
    for (const side of [-1, 1]) {
      const rim = points.map(([u, h, w], i) => {
        const a = points[Math.max(i - 1, 0)], b = points[Math.min(i + 1, points.length - 1)];
        const dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1;
        return [-1, 1].map(k => p(u - dy * w * k / n, h + dx * w * k / n, side * relief));
      });
      for (let i = 1; i < rim.length; i++) {
        const [a, b] = rim[i - 1], [c, d] = rim[i];
        const tint = i % 4 ? color : mixC(color, silk, .25);
        if (side > 0) flag.quad(a, c, d, b, tint, L_CLOTH, .84, stitch);
        else flag.quad(a, b, d, c, tint, L_CLOTH, .84, stitch);
      }
    }
  };
  const spine = [[.51, .77, .13], [.29, .48, .143], [-.22, .61, .164], [-.69, .59, .171], [-.95, .28, .17], [-.78, -.045, .161], [-.30, -.20, .148], [.24, -.10, .139], [.65, -.22, .117], [.65, -.52, .074], [.32, -.68, .058], [-.13, -.62, .045], [-.34, -.76, .012]];
  thread(spine.map(([u, h, w]) => [u, h, w + .035]), wine, .018);
  thread(spine);
  thread([[.48, .72, .142], [.64, .92, .207], [.88, .97, .151], [1.10, .88, .101], [1.23, .91, .044]], gold, .035);
  thread([[.64, .77, .072], [.85, .70, .065], [1.04, .74, .039], [1.15, .81, .010]], gold, .038);
  thread([[.72, .98, .052], [.54, 1.15, .043], [.48, 1.35, .016]], silk);
  thread([[.58, 1.09, .037], [.38, 1.15, .033], [.26, 1.27, .009]]);
  thread([[.82, 1.04, .045], [.79, 1.19, .034], [.94, 1.35, .011]]);
  thread([[1.06, .90, .031], [1.21, 1.03, .028], [1.37, 1.04, .025], [1.45, 1.15, .009]], silk, .041);
  thread([[1.09, .75, .032], [1.26, .62, .025], [1.34, .48, .027], [1.27, .40, .009]], silk, .041);
  thread([[.822, .969, .032], [.915, .945, .024]], ink, .047);
  thread([[.864, .975, .018], [.90, .967, .013]], silk, .055);
  for (const limb of [
    [[-.51, .66, .073], [-.73, .85, .061], [-1.01, .93, .053], [-1.19, .81, .045]],
    [[-.63, .04, .085], [-.79, -.36, .064], [-1.01, -.43, .052], [-1.19, -.33, .045]],
    [[.10, -.12, .080], [.24, .158, .063], [.45, .22, .051], [.60, .13, .046]],
    [[.55, -.38, .074], [.81, -.53, .065], [.96, -.44, .049], [1.10, -.45, .044]],
  ]) {
    thread(limb, ochre, .024);
    const [u, h] = limb[3], dir = Math.sign(u);
    for (const j of [-2, -1, 0, 1, 2]) {
      thread([[u, h, .025], [u + dir * (.14 - .017 * Math.abs(j)), h + j * .047, .022],
        [u + dir * (.23 - .035 * Math.abs(j)), h + j * .062 + .017, .009]], silk, .044);
    }
  }
  for (let i = 2; i < spine.length - 2; i++) {
    const [u, h, w] = spine[i];
    thread([[u - w * .4, h - .035, .017], [u, h + .035, .022], [u + w * .43, h + .012, .014]], silk, .043);
  }
  const cloud = [[-.24, -.025, .017], [-.15, .031, .029], [-.04, .034, .029], [.006, .117, .029], [.11, .137, .024], [.16, .075, .028], [.12, .032, .017], [.24, .027, .019]];
  for (const [u, h, dir] of [[-1.13, 1.10, 1], [1.12, -.68, -1], [-.68, -.72, -1]]) thread(cloud.map(([a, b, w]) => [u + a * dir, h + b, w]), ochre);
  for (const side of [-1, 1]) for (const u of [-1.44, 1.44]) for (let h = -.73; h < 1.35; h += .25) {
    const lift = side * .025, a = p(u, h + .056, lift), b = p(u - .046, h, lift), c = p(u, h - .056, lift), d = p(u + .046, h, lift);
    flag.quad(a, side > 0 ? b : d, c, side > 0 ? d : b, gold, L_CLOTH, .93, stitch);
  }
  S.merge(pedestal, { p: post, ry: yaw });
  const silkAndPlume = new Soup().merge(flag, { p: post, ry: yaw }).merge(plume, { p: post, ry: yaw });

  // Stagger the rear rank sideways so the four silhouettes stay distinct in isometric view.
  const guard = (outer, front) => {
    const G = new Soup(), plates = C(0x45464a), edge = C(0xa3a09a), leather = C(0x272427), skin = C(0xad9988);
    const spear = outer * .46;
    for (const side of [-1, 1]) {
      const u = side * .139, v = side * .06 * (front ? 1 : -1);
      G.box(.156, .12, .217, u, .062, v + .041, leather, wood);
      G.seg([u, .11, v], [u * .86, .76, 0], .083, .106, wine, { ...cloth, n: 5 });
      G.box(.132, .235, .076, u, .277, v + .052, plates, metal);
      for (let i = 0; i < 3; i++) G.box(.215 - i * .015, .086, .28, side * (.129 + i * .022), .78 - i * .079, 0, i ? wine : plates, metal);
      G.box(.212, .132, .292, side * .242, 1.205, .016, plates, { ...metal, r: [0, 0, -side * .19] });
      G.box(.176, .04, .299, side * .253, 1.17, .023, edge, metal);
      const hand = side === outer ? [spear, .98, .18] : [side * .29, .85, .17];
      G.seg([side * .218, 1.21, -.006], [side * .319, .987, .016], .086, .066, red, { ...cloth, n: 5 });
      G.seg([side * .319, .987, .016], hand, .067, .058, leather, { ...metal, n: 5 });
      G.ico(.070, ...hand, skin, { d: 0 });
    }
    G.box(.415, .458, .267, 0, 1.01, -.008, wine, cloth);
    for (let j = 0; j < 4; j++) for (let i = -2; i <= 2; i++)
      G.box(.079, .076, .052, i * .081, .878 + j * .083, .133, (j + i) % 3 ? plates : edge, metal);
    G.box(.453, .062, .285, 0, .809, .006, leather, wood);
    G.box(.101, .073, .020, 0, .824, .159, edge, metal);
    G.cyl(.113, .08, 0, 1.27, .015, red, { ...cloth, n: 7 });
    G.box(.188, .182, .172, 0, 1.39, .037, skin);
    G.add(gDome(7, 3), { s: [.165, .157, .149], p: [0, 1.463, .013], c: plates, ...metal });
    G.cyl(.172, .039, 0, 1.462, .02, edge, { ...metal, n: 7 });
    for (const side of [-1, 1]) G.box(.045, .116, .138, side * .133, 1.402, .003, plates, metal);
    G.seg([0, 1.60, .016], [-outer * .06, front ? 1.78 : 1.73, -.027], .064, .019, red, { ...cloth, n: 5 });
    G.seg([spear, -.035, .19], [spear, 2.07, .18], .035, .022, COL.woodL, { ...wood, n: 6 });
    G.cone(.089, .28, spear, 2.18, .18, COL.steel, { ...metal, n: 4 });
    G.seg([spear, 2.04, .182], [spear - outer * .082, 1.81, .20], .045, .018, red, { ...cloth, n: 5 });
    return G;
  };
  for (const side of [-1, 1]) for (const front of [true, false]) {
    const pos = at(side * (front ? 2.29 : 3.42), front ? .64 : -.56);
    S.merge(guard(side, front), { p: pos, ry: yaw - side * .28, s: front ? 1.10 : 1.04, ao: [0, .45, .75] });
  }

  const fire = at(-4.28, -.88);
  brazier.box(.69, .29, .63, 0, .03, 0, COL.stone, stone);
  brazier.cyl(.21, .86, 0, .53, 0, wine, { ...wood, n: 6, rt: .72 });
  brazier.cyl(.37, .28, 0, 1.01, 0, COL.iron, { ...metal, n: 8, rt: 1.42 });
  brazier.cyl(.535, .066, 0, 1.16, 0, ochre, { ...metal, n: 8 });
  brazier.cyl(.435, .034, 0, 1.204, 0, C(0xc45129), { l: L_PLAIN, n: 8, emis: .30 });

  B.structs.push({ soup: S, cx: post[0], cy: post[1], cz: post[2], kind: 'standardGuards' });
  B.structs.push({ soup: new Soup().merge(mount, { p: post, ry: yaw }), cx: post[0], cy: post[1], cz: post[2], kind: 'songStandard', extras: [{ soup: silkAndPlume, mat: MAT.songSilk }] });
  B.structs.push({ soup: new Soup().merge(brazier, { p: fire, ry: yaw }), cx: fire[0], cy: fire[1], cz: fire[2], kind: 'beaconTower' });
  B.structs.push({ soup: new Soup().merge(braces, { p: post, ry: yaw }), cx: post[0], cy: post[1], cz: post[2], kind: 'standardBraces' });
  addObjectiveDamage(B, post[0], post[2], 'flag', [
    { kind: 'standardBraces', stage: 3, duration: .76, pitch: -.84, roll: .45, drop: .48 },
    { kind: 'songStandard', stage: 4, duration: 1.62, pitch: .94, roll: -.91, drop: .55 },
    { kind: 'beaconTower', stage: 4, delay: .22, duration: .95, pitch: -.88, roll: .51, drop: .62 },
  ]);
  B.gate = { x, y, z };
  B.beacon = { x: fire[0], y: fire[1] + 1.24, z: fire[2] };
  B.songStandard = { x: post[0], y: post[1] + 3.68, z: post[2] };
  const entry = Math.max(0, B.px.findIndex(px => px >= B.lay.cave.x));
  B.cave = { x: B.lay.cave.x, y: B.py[entry], z: B.zc, s: Math.max(.6, (entry - 5) * PATH_STEP) };
}
