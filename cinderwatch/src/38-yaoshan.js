
function buildYaoPass(B) {
  const end = B.n - 1, x = B.px[end], y = B.py[end], z = B.pz[end];
  // Local +z faces the incoming road; local -z runs uphill into the pass.
  const heading = Math.atan2(B.px[Math.max(0, end - 4)] - x, B.pz[Math.max(0, end - 4)] - z);
  const cs = Math.cos(heading), sn = Math.sin(heading);
  const point = (u, v) => [x + u * cs + v * sn, z - u * sn + v * cs];
  const ground = (u, v) => B.heightAt(...point(u, v)) - y;
  const rng = makeRng(B.sd + 1939), pass = new Soup(), signal = new Soup();
  const stone = C(0x677171), seam = C(0x434c49), cap = C(0x93978a), moss = C(0x596753);
  const timber = C(0x4d382e), red = C(0x823a30), trim = C(0xb19562);
  const mason = () => ({ l: L_MASON, rough: .62, jit: .02 });
  const wood = () => ({ l: L_WOOD, rough: .74, jit: .02 });
  const blocks = (S, u, v, w, d, lo, hi, rows) => {
    const h = (hi - lo) / rows;
    S.box(w - .065, hi - lo, d - .085, u, (lo + hi) / 2, v, seam, mason());
    const longX = w >= d, len = longX ? w : d;
    for (let row = 0; row < rows; row++) {
      const yy = lo + (row + .5) * h, step = len / Math.max(2, Math.round(len / .6));
      for (let a = -len / 2 - (row % 2) * step * .52; a < len / 2 - .07;) {
        const next = a + step * rng.range(.87, 1.13);
        const l = Math.max(-len / 2, a), r = Math.min(len / 2, next) - .025;
        const t = (l + r) / 2, c = mixC(stone, row < 2 && rng() < .38 ? moss : cap, rng.range(0, .5));
        if (r - l > .065) S.box(longX ? r - l : w, h - .033, longX ? d : r - l,
          u + (longX ? t : 0), yy, v + (longX ? 0 : t), c, mason());
        a = next;
      }
    }
    S.box(w + .11, .11, d + .15, u, hi, v, cap, mason());
  };
  const foot = (u, v, w, d) => Math.min(...[-1, 1].flatMap(a => [-1, 1].map(b => ground(u + a * w / 2, v + b * d / 2)))) - .45;

  for (const side of [-1, 1]) {
    const jamb = side * 2.03, wing = side * 3.43;
    blocks(pass, jamb, -.2, 1.11, 1.54, Math.min(-.30, foot(jamb, -.2, 1.11, 1.54)), 2.66, 8);
    blocks(pass, wing, -.43, 1.83, 1.02, Math.min(-.28, foot(wing, -.43, 1.83, 1.02)), 2.12, 6);
    for (const [v, top, len] of [[-1.45, 2.22, 1.42], [-2.67, 2.52, 1.26], [-3.89, 2.81, 1.32]]) {
      const u = side * (v < -2 ? 3.9 : 4.13), hi = Math.max(top, ground(u, v) + 1.02);
      blocks(pass, u, v, .69, len, foot(u, v, .69, len), hi, 5);
      pass.box(.53, .28, .48, u, hi + .16, v, stone, mason());
    }
    // Corbel the opening above the road, with its timber leaves folded back.
    pass.box(.33, .25, 1.58, side * 1.55, 2.49, -.2, cap, mason());
    pass.box(.49, .22, 1.58, side * 1.48, 2.72, -.2, stone, mason());
    pass.box(.14, 2.15, .87, side * 1.43, 1.05, -.47, red, wood());
    for (const dy of [.52, 1.51]) pass.box(.19, .095, .92, side * 1.43, dy, -.47, timber, wood());
    songLantern(pass, side * 1.94, 2.16, .75);
    const [lx, lz] = point(side * 1.94, .75);
    B.fires.push({ x: lx, y: y + 2.16, z: lz, size: .25, fx: { layers: 0, glow: .36, smoke: 0, embers: 0 } });
  }
  pass.box(5.31, .34, 1.72, 0, 2.92, -.2, cap, mason());
  pass.box(5.0, .15, 1.61, 0, 3.15, -.2, timber, wood());

  const gallery = new Soup();
  for (const side of [-1, 1]) {
    const v = side * .68;
    gallery.box(4.52, .31, .14, 0, 3.42, v, red, wood());
    gallery.box(4.64, .15, .18, 0, 4.02, v, timber, wood());
    for (const u of [-2.18, -1.08, 0, 1.08, 2.18]) gallery.box(.15, .88, .17, u, 3.61, v, red, wood());
    for (const u of [-1.75, -1.49, -.69, -.42, .42, .69, 1.49, 1.75]) gallery.box(.071, .39, .10, u, 3.72, v, trim, wood());
  }
  songEaves(gallery, 4.12, 2.53, .99, .65, [[-1, -1], [1, -1], [1, 1], [-1, 1]]);
  const roof = new Soup().merge(gallery, { p: [0, 0, -.2] });
  pass.box(.86, .25, .09, 0, 2.92, .71, timber, wood());
  for (const u of [-.32, 0, .32]) pass.box(.075, .10, .02, u, 2.92, .765, trim, wood());
  const rear = ground(-1.7, -4.34);
  blocks(pass, -1.7, -4.34, 3.78, .64, foot(-1.7, -4.34, 3.78, .64), rear + 1.35, 5);

  // A steep stone stair connects the inner court with the exposed signal platform.
  const bx = 2.58, bz = -3.66, deck = Math.max(3.36, ground(bx, bz) + 2.11);
  blocks(signal, bx, bz, 2.18, 2.02, foot(bx, bz, 2.18, 2.02), deck, 9);
  const stairs = Math.min(deck - .95, ground(1.01, -1.44) - .12);
  for (let i = 0; i < 8; i++) {
    const v = -1.45 - i * .31, top = lerp(stairs, deck, (i + 1) / 8), bot = Math.min(top - .13, foot(1.04, v, .92, .32));
    signal.box(.92, top - bot, .32, 1.04, (top + bot) / 2, v, i % 2 ? stone : cap, mason());
  }
  for (const u of [1.61, 3.54]) for (const v of [-4.49, -2.81]) signal.box(.28, .49, .28, u, deck + .21, v, cap, mason());
  signal.box(2.07, .32, .16, bx, deck + .17, -4.49, stone, mason());
  signal.box(.17, .32, 1.67, 3.54, deck + .17, bz, stone, mason());
  signal.cyl(.52, .23, bx, deck + .15, bz, cap, { n: 8, l: L_MASON });
  signal.cyl(.37, .35, bx, deck + .40, bz, COL.iron, { n: 8, rt: 1.62, l: L_METAL, rough: .49 });
  signal.cyl(.56, .058, bx, deck + .58, bz, C(0xd76532), { n: 8, emis: .37 });
  const flag = new Soup();
  songFlag(flag, rng, 0, 0, 2.21, true);
  pass.merge(flag, { p: [-3.41, 2.19, -.55], ry: -.19 });

  const put = (S, u, v, kind) => {
    const [cx, cz] = point(u, v);
    B.structs.push({ soup: new Soup().merge(S, { p: [x, y, z], ry: heading, ao: [0, .8, .68] }), cx, cy: y, cz, kind });
  };
  put(pass, 0, -1.5, 'yaoPass');
  put(roof, 0, -.2, 'yaoRoof');
  put(signal, bx, bz, 'beaconTower');
  const [wx, wz] = point(bx, bz);
  addObjectiveDamage(B, x, z, 'stone', [
    { kind: 'yaoRoof', stage: 3, duration: 1.03, pitch: -.61, roll: .32, drop: 3.75 },
    { kind: 'yaoPass', stage: 4, duration: 1.6, pitch: .21, roll: -.27, drop: 3.4 },
    { kind: 'beaconTower', stage: 4, delay: .43, duration: 1.21, pitch: .44, roll: .28, drop: 3.7 },
  ]);
  B.gate = { x, y, z };
  B.beacon = { x: wx, y: y + deck + .7, z: wz };
  const entry = Math.max(0, B.px.findIndex(px => px >= B.lay.cave.x));
  B.cave = { x: B.lay.cave.x, y: B.py[entry], z: B.zc, s: Math.max(.6, (entry - 5) * PATH_STEP) };
}

function dressYaoBattlefield({ B, drop, beside }) {
  const rng = makeRng(B.sd + 3719);
  const wood = C(0x513c30), split = C(0x93754f), hemp = C(0x9c8a69), iron = C(0x5e6668);
  const beam = (S, a, b, r, c = wood) => S.seg(a, b, r, r * .78, c, { n: 5, l: L_WOOD });
  const rag = (S, a, b, c, col) => {
    S.tri(a, b, c, col, L_CLOTH, .91, { sway: .08 });
    S.tri(a, c, b, mulC(col, .83), L_CLOTH, .91, { sway: .08 });
  };
  const leanTo = S => {
    const a = [-.76, .98, -.31], b = [.60, .36, -.44], c = [.81, .11, .48], d = [-.68, .11, .64], fold = [.08, .31, .09];
    beam(S, [-.88, -.21, -.34], a, .065);
    beam(S, [.46, -.19, -.36], b, .061);
    beam(S, a, b, .045);
    beam(S, d, [.52, .12, .68], .057, split);
    rag(S, a, b, fold, C(0x9b876b));
    rag(S, b, c, fold, C(0x84765e));
    rag(S, c, [.13, .17, .37], fold, C(0x74634d));
    rag(S, a, fold, d, C(0x8d7962));
    S.seg(a, d, .023, .020, hemp, { n: 4, l: L_CLOTH });
    PROP.crate(S, .22, -.065, -.13, .36, rng, -.24);
  };
  const screen = S => {
    for (let k = 0; k < 7; k++) {
      const u = (k - 3) * .25, h = rng.range(.25, .69);
      S.rock(rng.range(.16, .26), u, .035, rng.range(-.08, .08), C(0x646960), { d: 0, sq: .52 });
      if (k === 3) continue;
      beam(S, [u, -.23, .04], [u + rng.range(-.18, .12), h, -.07], .057);
      beam(S, [u - .028, h - .13, -.05], [u + .02, h + .08, -.08], .027, split);
    }
    beam(S, [-.86, .34, .018], [.78, .19, .29], .052);
    const A = new Soup();
    beam(A, [0, -.18, 0], [0, 1.21, 0], .042);
    beam(A, [-.28, 1.17, 0], [.27, 1.17, 0], .026);
    clothPanel(A, { x0: -.25, x1: .25, yTop: 1.14, len: .62, z: .02,
      col: C(0x903b31), col2: C(0xb49362), rng, sway: .45, rag: .54 });
    S.merge(A, { p: [-.42, 0, -.12], r: [.13, .12, -.47] });
  };
  const kit = S => {
    const shield = new Soup();
    shield.cyl(.30, .051, 0, .067, 0, iron, { n: 8, rz: .39, l: L_METAL, rough: .47 });
    shield.cyl(.269, .042, 0, .082, 0, C(0x824639), { n: 8, rz: .354, l: L_WOOD });
    shield.cyl(.078, .067, 0, .125, 0, iron, { n: 7, rt: .67, l: L_METAL });
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8;
      shield.sph(.023, Math.cos(a) * .238, .106, Math.sin(a) * .31, iron, { w: 5, h: 3, l: L_METAL });
    }
    S.merge(shield, { p: [.35, .018, .14], r: [.11, -.33, .17] });
    beam(S, [-.61, .08, .49], [.38, .11, -.51], .026, split);
    beam(S, [-.42, .05, -.56], [-.62, .13, -.77], .027);
    S.cyl(.15, .10, -.22, .07, .38, iron, { n: 7, rt: .92, l: L_METAL });
    S.cyl(.13, .085, -.22, .16, .38, iron, { n: 7, rt: .59, l: L_METAL });
    rag(S, [-.44, .043, .56], [-.43, .10, .19], [-.67, .037, .51], C(0x7b4137));
  };

  const sites = [[screen, .22, 1.13, 2.05], [leanTo, .37, 1.13, 2.14], [kit, .48, .89, 1.65],
    [screen, .59, 1.13, 2.05], [kit, .69, .89, 1.65], [leanTo, .80, 1.13, 2.14], [kit, .88, .89, 1.65]];
  for (const [build, t, r, d] of sites) {
    const p = beside(B.L * (t - .08), B.L * (t + .08), d, r);
    const ao = [0, .34, .66];
    const placed = p && drop(build, r, { at: p, ry: -p[2] + rng.range(-.44, .44), ao });
    const site = placed || drop(build, r, { roadMin: .15, near: ROAD_HALF + d + 1, maxSlope: .38, ao });
    if (site) (B.battlefield ??= []).push({ x: site[0], z: site[1] });
  }
}
