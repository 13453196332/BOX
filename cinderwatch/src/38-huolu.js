
// Huolu's command post is a field camp, not a permanent gatehouse.
function huoluBanner(S, h, width, cloth, trim, phase, forks = 2) {
  const pole = C(0x42302a), band = C(0xb98a49), top = h - .14;
  S.seg([0, -.18, 0], [0, h, 0], .063, .037, pole, { l: L_WOOD, n: 6 });
  S.ico(.10, 0, h + .048, 0, band, { d: 0, sc: [.76, 1.24, .76], l: L_METAL });
  S.seg([-width * .53, top, 0], [width * .53, top, 0], .029, .029, pole, { l: L_WOOD, n: 5 });

  const point = (u, v, n) => [width * (u - .5 + .24 * v ** 2),
    top - width * (1.72 * v + .46 * n), .025 + width * v * (.22 + .12 * Math.sin(u * 7 + phase + v * 3))];
  const face = (a, b, c, d, tint, flex) => {
    const opt = { sway: flex, uvs: .8 };
    S.quad(a, b, c, d, tint, L_CLOTH, .89, opt);
    S.quad(a, d, c, b, tint, L_CLOTH, .89, opt);
  };
  for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) {
    const u = i / 8, u1 = (i + 1) / 8, v = j / 6, v1 = (j + 1) / 6;
    const tint = i === 0 || i === 7 || j === 0 || j === 5 || (j === 2 && (i === 3 || i === 4)) ? trim : cloth;
    face(point(u, v, 0), point(u1, v, 0), point(u1, v1, 0), point(u, v1, 0), mulC(tint, .93 + .11 * Math.sin(u * 9 + v * 4 + phase)), .16 + v * .55);
  }
  for (let i = 0; i < forks; i++) {
    const u = (i + .5) / forks, half = .5 / forks, end = u + .07;
    face(point(u - half, 1, 0), point(u + half, 1, 0), point(end + .025, 1.07, .86), point(end - .025, 1.08, 1), cloth, .91);
  }
}

function huoluDrum(S, x, y, z, radius) {
  const lacquer = C(0x8e372b), hide = C(0xdebb82), trim = C(0x533626), brass = C(0xc99956);
  const cy = y + radius * 1.68, d = radius * .72, r = [HPI, 0, 0];
  for (const side of [-1, 1]) for (const dz of [-d, d]) {
    S.seg([x + side * radius * .90, y - .09, z + dz], [x + side * radius * .57, cy, z + dz * .80], .074, .050, trim, { l: L_WOOD, n: 4 });
  }
  S.cyl(radius * .93, d * 2, x, cy, z, lacquer, { n: 12, l: L_WOOD, r });
  S.cyl(radius, d, x, cy, z, lacquer, { n: 12, l: L_WOOD, r });
  for (const side of [-1, 1]) {
    S.cyl(radius * .97, .062, x, cy, z + side * d, trim, { n: 12, l: L_WOOD, r });
    S.cyl(radius * .87, .035, x, cy, z + side * (d + .042), hide, { n: 12, l: L_CLOTH, r });
    for (let i = 0; i < 12; i++) {
      const a = i * TAU / 12;
      S.ico(.027, x + radius * .91 * Math.cos(a), cy + radius * .91 * Math.sin(a), z + side * (d + .041), brass, { l: L_METAL, d: 0 });
    }
  }
}

function buildHuoluCamp(B) {
  const end = B.n - 1, x = B.px[end], y = B.py[end], z = B.pz[end];
  const from = Math.max(0, end - 4), vx = x - B.px[from], vz = z - B.pz[from];
  const yaw = vx || vz ? Math.atan2(-vx, -vz) : 0;
  const c = Math.cos(yaw), s = Math.sin(yaw), rng = makeRng(B.sd + 4321);
  const camp = new Soup(), beacon = new Soup();
  const earth = C(0xa28054), shoulder = C(0xd0a46b), clay = C(0x765237);
  const pitch = C(0x40302b), post = C(0x6e4531), wine = C(0x542722), gold = C(0xdba855);
  const crimson = C(0xad4233), soot = C(0x403c39), wheat = C(0xe0c38e);
  const wood = { l: L_WOOD, n: 5 }, stone = { l: L_MASON }, metal = { l: L_METAL, n: 10 };
  const coords = (u, v) => [x + c * u + s * v, z - s * u + c * v];
  const ground = (u, v) => B.heightAt(...coords(u, v)) - y;
  const at = (u, v, dy = 0) => [u, ground(u, v) + dy, v];
  const put = (T, u, v, ry = 0, dy = 0) => camp.merge(T, { p: at(u, v, dy), ry });

  // The staggered earth banks follow the terrain. Their front tips leave the road open.
  const berm = (ax, az, bx, bz, height) => {
    const len = Math.hypot(bx - ax, bz - az), nx = (az - bz) / len, nz = (bx - ax) / len;
    const n = Math.ceil(len / .48), outline = [[-.66, -.16], [-.28, .54], [-.12, 1], [.22, .93], [.63, -.13]];
    const rows = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, u = lerp(ax, bx, t), v = lerp(az, bz, t);
      const h = height * (i === 0 || i === n ? .23 : rng.range(.91, 1.08));
      rows.push(outline.map(([o, rise]) => at(u + nx * o, v + nz * o, h * rise)));
      if (i === 0 || i === n) continue;
      const rock = at(u - nx * .42, v - nz * .42, .063);
      camp.rock(rng.range(.13, .25), ...rock, mixC(clay, shoulder, rng() * .55), { d: 0, sq: .53 });
      if (i % 2 === 1 || t < .38) {
        const a = at(u + nx * .15, v + nz * .15, h * .62);
        const b = at(u + nx * .23, v + nz * .23, h + rng.range(.25, .56));
        camp.seg(a, b, .071, .050, post, wood);
        const low = at(u + nx * .38, v + nz * .38, .04);
        camp.seg(low, [b[0], b[1] - .27, b[2]], .045, .037, pitch, wood);
      }
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < outline.length - 1; j++) {
      const tint = mulC([earth, clay, shoulder, earth][j], rng.range(.91, 1.05));
      camp.quad(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j], tint, L_DIRT, .98, { uvs: .54 });
    }
  };
  for (const side of [-1, 1]) {
    berm(side * 1.91, .13, side * 4.34, -.64, .78);
    berm(side * 4.34, -.64, side * 4.37, -4.26, .66);
    berm(side * 4.37, -4.26, side * 2.81, -5.15, .67);
  }
  berm(-2.81, -5.15, 2.81, -5.15, .65);

  // Tall field standards flank the opening, with shorter ranks on both banks.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const [u, v, h, w] = [[1.97, -.09, 3.52, .94], [3.25, -.63, 2.71, .60],
        [4.13, -1.26, 2.54, .66], [4.15, -2.97, 2.92, .67], [3.81, -4.44, 3.34, .82]][i];
      const T = new Soup();
      huoluBanner(T, h + rng.range(-.12, .14), w, i === 2 ? soot : crimson, i === 2 ? wheat : gold, rng() * TAU, i % 2 === 0 ? 2 : 3);
      put(T, side * u, v, .22 + rng.range(-.20, .22));
    }
    const D = new Soup();
    huoluDrum(D, 0, 0, 0, .37);
    PROP.crate(D, side * .61, -.12, -.19, .39, rng, side * .22);
    if (side < 0) PROP.barrel(D, -.87, -.14, -.33, .89, rng);
    put(D, side * 2.89, -1.38, side * .22);
  }

  // Striped, hipped fabric over a raised open-sided map pavilion.
  const P = new Soup(), canopy = new Soup(), pu = 0, pv = -3.59;
  const deck = Math.max(.30, ...[-2.08, 2.08].flatMap(u => [-1.19, 1.19].map(v => ground(pu + u, pv + v) - ground(pu, pv) + .24)));
  for (let i = -5; i <= 5; i++) P.box(.377, .17, 2.38, i * .373, deck - .06, 0, mulC(post, rng.range(.83, 1.15)), wood);
  for (const u of [-1.66, 1.66]) P.box(.24, deck + .14, 2.18, u, deck / 2 - .07, 0, pitch, wood);
  for (let i = 0; i < 3; i++) {
    const rise = deck - (i + 1) * .12;
    P.box(1.61, .19, .39, 0, rise - .075, 1.19 + i * .22, i === 0 ? post : clay, wood);
  }
  const eave = deck + 2.03, tip = eave + 1.08;
  for (const side of [-1, 1]) for (const f of [-1, 1]) {
    const u = side * 1.82, v = f * 1.0;
    const base = ground(pu + u, pv + v) - ground(pu, pv);
    P.box(.34, .30, .33, u, base + .075, v, C(0x655849), stone);
    P.seg([u, base + .16, v], [u, eave + .09, v], .095, .073, wine, wood);
    P.seg([u, eave - .52, v], [u - side * .46, eave - .13, v], .055, .044, post, wood);
    P.seg([side * 2.04, eave - .025, f * 1.23], [side * 2.31, base + .055, f * 1.45], .019, .016, C(0xa28156), wood);
  }
  for (const f of [-1, 1]) P.box(3.86, .16, .17, 0, eave - .075, f * 1.02, wine, wood);
  const roof = (u, v, f) => [lerp(-2.13, 2.13, u) * (1 - v * .60),
    eave + v * 1.08 - .10 * Math.sin(v * PI) * Math.sin(u * PI), f * 1.27 * (1 - v)];
  for (const f of [-1, 1]) for (let i = 0; i < 11; i++) {
    const a = i / 11, b = (i + 1) / 11, cloth = [0, 1, 5, 9, 10].includes(i) ? crimson : wheat;
    const panel = (q, tint) => {
      if (f < 0) q.reverse();
      canopy.quad(...q, tint, L_CLOTH, .91, { uvs: .84 });
    };
    for (let j = 0; j < 3; j++) panel([roof(a, j / 3, f), roof(b, j / 3, f), roof(b, (j + 1) / 3, f), roof(a, (j + 1) / 3, f)], mulC(cloth, 1 - j * .055));
    const l = roof(a, 0, f), r = roof(b, 0, f), h = i % 2 ? .21 : .29;
    panel([l, [l[0], l[1] - h, l[2]], [r[0], r[1] - h, r[2]], r], i % 2 ? gold : wine);
  }
  for (const side of [-1, 1]) {
    const a = [side * 2.13, eave, -side * 1.27], b = [side * 2.13, eave, side * 1.27], peak = [side * .852, tip, 0];
    canopy.tri(b, a, peak, mulC(crimson, .83), L_CLOTH, .93);
    canopy.seg(a, peak, .040, .034, gold, wood);
    canopy.seg(b, peak, .040, .034, gold, wood);
  }
  canopy.seg([-.88, tip, 0], [.88, tip, 0], .046, .046, gold, wood);
  const badge = new Soup();
  huoluBanner(badge, 1.33, .78, crimson, gold, 2.09, 3);
  canopy.merge(badge, { p: [0, tip - .32, 0], ry: .32 });

  // A campaign map and scrolls read through the open front of the tent.
  P.box(1.55, .095, .66, 0, deck + .62, .12, post, wood);
  for (const u of [-.62, .62]) P.box(.13, .56, .51, u, deck + .32, .12, wine, wood);
  P.box(1.03, .023, .48, .01, deck + .681, .12, wheat, { l: L_CLOTH, r: [0, .08, 0] });
  P.seg([-.37, deck + .698, .18], [.39, deck + .698, .06], .015, .012, C(0x526679), { l: L_CLOTH, n: 4 });
  for (const u of [-.54, .53]) P.seg([u, deck + .697, -.13], [u, deck + .697, .37], .047, .047, gold, wood);
  for (const [u, v] of [[-.17, -.04], [.11, .12], [.25, .27]]) P.box(.053, .032, .043, u, deck + .707, v, crimson, wood);
  const [px, pz] = coords(pu, pv), py = y + ground(pu, pv);
  for (const [soup, kind] of [[P, 'huoluPavilion'], [canopy, 'huoluCanopy']]) {
    B.structs.push({ soup: new Soup().merge(soup, { p: [px, py, pz], ry: yaw }), cx: px, cy: py, cz: pz, kind });
  }
  addObjectiveDamage(B, px, pz, 'tent', [
    { kind: 'huoluCanopy', stage: 3, duration: .95, pitch: .33, roll: .44, drop: 2.1 },
    { kind: 'huoluPavilion', stage: 4, duration: 1.47, pitch: .71, roll: -.56, drop: 1.46 },
    { kind: 'beaconTower', stage: 4, delay: .28, duration: 1.05, pitch: -.87, roll: .44, drop: .7 },
  ]);

  // Open brazier on a nearby signal mound so the gameplay flame stays visible.
  const bu = 2.95, bv = -2.65, bp = at(bu, bv), [bx, bz] = coords(bu, bv), by = y + bp[1];
  beacon.cyl(.88, .51, 0, .06, 0, earth, { n: 8, l: L_DIRT, rt: .74 });
  beacon.cyl(.62, .15, 0, .36, 0, C(0x82735b), { n: 8, l: L_MASON });
  for (let i = 0; i < 3; i++) {
    const a = TAU * i / 3 + .45, dx = Math.cos(a), dz = Math.sin(a);
    beacon.seg([dx * .43, .42, dz * .43], [dx * .28, 1.18, dz * .28], .072, .057, COL.iron, metal);
  }
  beacon.cyl(.30, .35, 0, 1.22, 0, COL.iron, { ...metal, rt: 1.68 });
  beacon.cyl(.518, .076, 0, 1.414, 0, gold, metal);
  beacon.cyl(.445, .036, 0, 1.453, 0, C(0xb7502b), { n: 10, l: L_PLAIN, emis: .30 });

  const [, cz] = coords(0, -2.42);
  B.structs.push({ soup: new Soup().merge(camp, { p: [x, y, z], ry: yaw, ao: [0, .53, .75] }), cx: x - 2.42 * s, cy: y, cz, kind: 'huoluCamp' });
  B.structs.push({ soup: new Soup().merge(beacon, { p: [bx, by, bz], ry: yaw }), cx: bx, cy: by, cz: bz, kind: 'beaconTower' });
  B.gate = { x, y, z };
  B.beacon = { x: bx, y: by + 1.51, z: bz };
  const entry = Math.max(0, B.px.findIndex(px => px >= B.lay.cave.x));
  B.cave = { x: B.lay.cave.x, y: B.py[entry], z: B.zc, s: Math.max(.6, (entry - 5) * PATH_STEP) };
}

function dressHuoluBattlefield({ B, rng, drop, beside }) {
  const red = C(0xa34232), blue = C(0x48505a), gold = C(0xca9b52), pale = C(0xc9b28a);
  const wood = { l: L_WOOD, n: 4 }, plank = C(0x654935), wicker = C(0x9b7950);
  const nearRoad = (kind, r, build, lo, hi, distance) => {
    const p = beside(B.L * lo, B.L * hi, distance, r);
    const at = p && drop(build, r, { at: p, ry: -p[2] + .22 * p[3] });
    if (at) B.battlefield.push({ x: at[0], z: at[1], r, kind });
    return at;
  };
  const inField = (kind, r, build, o) => {
    const at = drop(build, r, o);
    if (at) B.battlefield.push({ x: at[0], z: at[1], r, kind });
  };
  B.battlefield ||= [];

  for (let i = 0; i < 4; i++) {
    nearRoad('rank', 1.17, S => {
      for (let k = -1; k <= 1; k++) {
        const T = new Soup();
        huoluBanner(T, rng.range(1.97, 2.61), k === 0 ? .69 : .44, red, gold, rng() * TAU);
        S.merge(T, { p: [k * .57, 0, Math.abs(k) * .34], r: [0, .24, -k * .05] });
      }
    }, .16 + i * .16, .29 + i * .16, 2.0);
  }
  for (let i = 0; i < 3; i++) {
    inField('wickerworks', 1.30, S => {
      for (let j = -1; j <= 1; j++) {
        if (i === 2 && j === 0) continue;
        const x = j * .65, z = .29 - .25 * Math.abs(j), h = rng.range(.45, .68);
        S.cyl(.30, h, x, h / 2 - .07, z, wicker, { n: 8, rt: 1.13, l: L_WOOD });
        S.rock(.32, x, h - .05, z, C(0x756049), { d: 0, sq: .26 });
        for (const y of [.09, h * .52, h * .84]) S.cyl(.307 + y * .047, .038, x, y, z, plank, { n: 8, l: L_WOOD });
      }
      const F = new Soup();
      huoluBanner(F, 1.68, .55, i === 1 ? red : blue, i === 1 ? gold : pale, rng() * TAU);
      S.merge(F, { p: [-.48, -.05, -.29], r: [.11, .24, .20] });
      S.seg([-.85, .07, -.22], [.75, .09, -.51], .053, .041, plank, wood);
    }, { near: 7.6, roadMin: .65 });
  }
  for (let i = 0; i < 3; i++) {
    inField('supplies', 1.34, S => {
      if (i === 0) huoluDrum(S, -.31, -.09, -.42, .31);
      else PROP.barrel(S, -.35, -.09, -.48, 1.04, rng);
      PROP.crate(S, .37, -.13, -.02, .54, rng, .11);
      PROP.crate(S, -.11, -.12, .47, .39, rng, -.31);
      for (let j = -1; j <= 1; j++) S.seg([-.76 + j * .07, .02, .16], [.57 + j * .06, .09, .51], .037, .028, plank, wood);
    }, { far: 3.15, roadMin: .64 });
  }
}
