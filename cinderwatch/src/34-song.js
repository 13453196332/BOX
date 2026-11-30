
const SONG_RED = C(0xba3229), JIN_INK = C(0x18242d), JIN_STEEL = C(0x515e68);

// 渡口沿用原关卡的行军路线与建塔地基。
function songFlag(S, rng, x, z, h, friendly, y = 0) {
  const field = friendly ? SONG_RED : JIN_INK, trim = C(friendly ? 0xe3b775 : 0xa4adad);
  S.seg([x, y, z], [x, y + h + .2, z], .065, .04, COL.woodD, { l: L_WOOD });
  S.seg([x - .43, y + h, z], [x + .46, y + h, z], .044, .04, COL.woodL, { l: L_WOOD });
  S.sph(.09, x, y + h + .24, z, trim, { w: 5, h: 3, l: L_METAL, emis: .09 });
  clothPanel(S, { x0: x - .42, x1: x + .42, yTop: y + h - .05, len: h * .56, z: z + .04, col: field, col2: trim, rng, sway: .68, rag: 0 });
}

function songLantern(S, x, y, z) {
  const glow = C(0xe89d4c);
  S.cyl(.19, .34, x, y, z, glow, { n: 8, l: L_CLOTH, emis: .65 });
  for (const h of [-.19, .19]) S.cyl(.22, .055, x, y + h, z, COL.woodD, { n: 8, l: L_WOOD });
  for (const dx of [-.17, .17]) S.box(.035, .36, .035, x + dx, y, z + .08, COL.woodD, { l: L_WOOD });
}

function songPalisade(S, rng, x0, x1, z, h = 1.35) {
  const earth = C(0x60594d), cap = C(0x7a6c57);
  S.box(x1 - x0, .48, 1.15, (x0 + x1) / 2, .14, z, earth, { l: L_DIRT });
  S.box(x1 - x0, .10, .86, (x0 + x1) / 2, .43, z, cap, { l: L_DIRT });
  for (let x = x0 + .14; x < x1; x += .28) {
    const top = h + rng.range(-.13, .16), col = mixC(COL.wood, COL.woodD, rng());
    S.cyl(.118, top, x, top / 2 + .30, z, col, { n: 5, l: L_WOOD });
    S.cone(.118, .2, x, top + .4, z, COL.woodL, { n: 5, l: L_WOOD });
  }
  for (const y of [.65, .39 + h * .61]) S.box(x1 - x0, .14, .14, (x0 + x1) / 2, y, z + .12, COL.woodD, { l: L_WOOD });
}

function buildSongCityGate(B) {
  const { kx, keepY: y } = B, z = GATE_Z - 1, gate = new Soup(), beacon = new Soup();
  const rng = makeRng(B.sd + 817), brick = C(0x666a67), mortar = C(0x414745), cap = C(0x8c8d81);
  const lacquer = C(0x792a28), gold = C(0xc29659), black = C(0x302a27), H = 3.15;
  const front = .92, rear = -1.69, radius = 1.27, spring = 1.28;
  const parts = [], part = (stage, pivot, fall, tip, delay = 0, duration = .9) => {
    const soup = new Soup(); parts.push({ soup, stage, pivot, fall, tip, delay, duration }); return soup;
  };
  const overlay = (show, hide, wait = 0) => {
    const soup = new Soup(); parts.push({ soup, show, hide, wait, songHidden: true }); return soup;
  };
  const archCenter = part(5, [0, 2.83, -.38], [.24, 1.95], [.77, -.16, .48], .46);
  const archSides = [-1, 1].map(side => part(5, [side * .82, 2.63, -.38], [side * .92, 1.52], [.63, side * .15, -side * .82], .71));
  // 门洞贯穿城墙，与道路最后一段对齐。
  const arch = (a, r, zz) => [Math.cos(a) * r, spring + Math.sin(a) * r, zz];
  for (let i = 0; i < 12; i++) {
    const a = i * PI / 12, b = (i + 1) * PI / 12, p = arch(a, radius, front), q = arch(b, radius, front);
    const r = arch(a, radius, rear), s = arch(b, radius, rear);
    const A = i < 4 ? archSides[1] : i > 7 ? archSides[0] : archCenter;
    const pf = [p[0], H, front], qf = [q[0], H, front], pr = [r[0], H, rear], qr = [s[0], H, rear];
    A.quad(p, q, s, r, mortar, L_MASON, .87);
    A.quad(p, pf, qf, q, brick, L_MASON, .97);
    A.quad(r, s, qr, pr, brick, L_MASON, .97);
    A.quad(pf, pr, qr, qf, cap, L_MASON, .95);
    if (i % 4 === 0) A.quad(p, r, pr, pf, mortar, L_MASON, .9);
    if (i % 4 === 3) A.quad(s, q, qf, qr, mortar, L_MASON, .9);
    const ring = front + .065;
    A.quad(arch(b - .009, radius, ring), arch(a + .009, radius, ring), arch(a + .009, radius + .28, ring), arch(b - .009, radius + .28, ring), i % 3 === 1 ? brick : cap, L_MASON, .97);
  }
  const coping = (S, x, w) => S.box(w, .19, 2.79, x, H, -.39, cap, { l: L_MASON });
  coping(archCenter, 0, 1.27);
  for (const [i, side] of [-1, 1].entries()) {
    coping(archSides[i], side * .9525, .635);
    const inner = part(5, [side * 1.82, 2.32, -.38], [side * .55, 1.7], [.96, side * .18, side * .24], .36);
    const outer = part(side < 0 ? 3 : 4, [side * 4.75, 2.75, -.38], [side * .42, 1.78], [.93, -side * .1, side * .48]);
    const center = side < 0 ? gate : part(4, [side * 3.42, 2.42, -.38], [side * .2, 1.6], [.78, .12, -.53], .13);
    const chip = part(side < 0 ? 2 : 1, [side * 2.7, H + .45, .83], [side * .19, 1.12], [.76, .25, side * .6], .02, .72);
    const bands = [[radius, 2.4, 1.14, inner], [2.4, 4.24, side < 0 ? H : 1.73, center], [4.24, 5.35, side < 0 ? 2.05 : 1.45, outer]];
    for (const [a, b, low, S] of bands) {
      const x = side * (a + b) / 2, depth = front - rear;
      gate.box(b - a, low + .46, depth, x, (low - .46) / 2, -.385, brick, { l: L_MASON });
      if (low < H) S.box(b - a, H - low, depth, x, (H + low) / 2, -.385, brick, { l: L_MASON });
      coping(S, x + (b === 5.35 ? side * .0425 : 0), b - a + (b === 5.35 ? .085 : 0));
      // 沿墙面分开石砖，上半截倾落时露出参差的断口。
      for (let row = 0; row < 7; row++) {
        const yy = .41 + row * .38, offset = row % 2 * .32;
        for (let u = radius - .63 + offset; u < b; u += .64) {
          const l = Math.max(a, u), r = Math.min(b, u + .60);
          if (r - l < .06) continue;
          const surface = yy < low ? gate : S;
          surface.box(r - l, .31, .055, side * (l + r) / 2, yy, front + .016, mulC(brick, rng.range(.82, 1.18)), { l: L_MASON, jit: .02 });
        }
      }
      if (low < H) for (let j = 0; j < 4; j++) {
        const u = lerp(a, b, (j + .5) / 4);
        gate.box((b - a) * rng.range(.18, .25), rng.range(.14, .28), rng.range(.53, .98), side * u, low + .035, j % 2 ? -.69 : .34, mulC(brick, rng.range(.58, .93)), { l: L_MASON, r: [.08, rng.range(-.12, .12), rng.range(-.12, .12)] });
      }
      const aa = Math.max(a, 2.25), bb = Math.min(b, 5.35);
      if (aa < bb) for (const zz of [front - .09, rear + .09]) S.box(bb - aa, .32, .27, side * (aa + bb) / 2, H + .17, zz, brick, { l: L_MASON });
    }
    gate.box(3.82, .36, .27, side * 3.45, .09, front, mortar, { l: L_MASON });
    gate.box(.28, 1.54, .10, side * (radius + .14), .34, front + .015, cap, { l: L_MASON });
    inner.box(.28, .18, .10, side * (radius + .14), 1.19, front + .015, cap, { l: L_MASON });
    for (const zz of [front - .09, rear + .09]) for (let j = 0; j < 4; j++) {
      const u = 2.61 + j * .83, S = j === 0 && zz > 0 ? chip : u >= 4.24 ? outer : center;
      S.box(.51, .4, .34, side * u, H + .47, zz, brick, { l: L_MASON });
      S.box(.57, .095, .40, side * u, H + .7, zz, cap, { l: L_MASON });
    }
    songLantern(inner, side * 1.81, 2.25, front + .28);
    B.fires.push({ x: kx + side * 1.81, y: y + 2.25, z: z + front + .34, size: .31, fx: { layers: 0, glow: .58, smoke: 0, embers: 0 } });
    if (side > 0) songFlag(center, rng, 4.14, -.78, 2.28, true, H + .06);
  }
  const tower = new Soup(), upper = new Soup(), roof = new Soup(), corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  tower.box(4.29, .18, 2.48, 0, H + .16, 0, brick, { l: L_MASON });
  tower.box(3.9, 1.29, 1.86, 0, H + .85, 0, black, { l: L_WOOD });
  for (const side of [-1, 1]) {
    for (const x of [-1.97, -.67, .67, 1.97]) {
      tower.box(.17, 1.56, .19, x, H + 1.0, side * 1.05, SONG_RED, { l: L_WOOD });
      tower.box(.36, .10, .25, x, H + 1.58, side * 1.05, lacquer, { l: L_WOOD });
      tower.box(.49, .11, .33, x, H + 1.69, side * 1.05, SONG_RED, { l: L_WOOD });
    }
    for (const x of [-1.32, 0, 1.32]) {
      tower.box(.99, .68, .04, x, H + .92, side * .949, lacquer, { l: L_WOOD });
      for (const dx of [-.34, -.17, 0, .17, .34]) tower.box(.051, .64, .05, x + dx, H + .92, side * .977, gold, { l: L_WOOD });
    }
    tower.box(4.12, .13, .15, 0, H + .46, side * 1.06, SONG_RED, { l: L_WOOD });
    for (const x of [-1.26, -.43, .43, 1.26]) upper.box(.13, .83, .16, x, H + 2.43, side * .62, SONG_RED, { l: L_WOOD });
  }
  upper.box(2.57, .66, 1.21, 0, H + 2.39, 0, black, { l: L_WOOD });
  songEaves(roof, H + 1.75, 2.59, 1.43, .63, corners);
  songEaves(upper, H + 2.82, 1.96, 1.16, .83, corners);
  const placeTower = (S, stage, pivot, fall, tip, delay, duration) => part(stage, pivot, fall, tip, delay, duration).merge(S, { p: [0, 0, -.39], ao: null });
  placeTower(upper, 3, [0, H + 2.85, -.39], [-2.35, 2.46], [.94, -.33, 1.16], .14, 1.16);
  placeTower(roof, 5, [0, H + 1.93, -.39], [1.9, 2.62], [1.2, .55, -.64], 0, 1.15);
  placeTower(tower, 5, [0, H + .8, -.39], [-.87, 2.24], [1.25, -.28, .32], .23, 1.1);

  // 损坏只更换城门的子网格，整张地图仍用原本的升降动画。
  songGateScar(overlay(1, 4), rng, 3.27, 2.47, front + .058, 1.15, .48);
  songGateScar(overlay(2, 5), rng, -1.86, 2.34, front + .061, 1.06, -.5);
  songGateScar(overlay(3, 6), rng, -3.22, 2.28, front + .060, 1.48, -.73);
  songGateScar(overlay(4, 6), rng, 3.18, .96, front + .061, 1.28, .52);
  songGateDebris(overlay(1, 6, .6), rng, 2.87, 2.19, .57, 7, false);
  songGateDebris(overlay(2, 6, .6), rng, -2.63, 2.07, .66, 9, false);
  songGateDebris(overlay(3, 6, .68), rng, -4.63, 2.0, 1.02, 14, false);
  songGateDebris(overlay(3, 6, 1.11), rng, -2.35, 2.43, .79, 13, true);
  songGateDebris(overlay(4, 6, .81), rng, 4.53, 2.02, 1.12, 18, false);
  songGateDebris(overlay(5, 6, 1.14), rng, .05, 1.67, 1.35, 27, false);
  songGateDebris(overlay(5, 6, .94), rng, .78, 2.52, 1.15, 22, true);

  const bx = -3.92, bz = -.47;
  beacon.box(1.4, .26, 1.28, bx, H + .16, bz, brick, { l: L_MASON });
  beacon.cyl(.48, .28, bx, H + .41, bz, C(0x3c4140), { n: 8, rt: 1.32, l: L_METAL });
  beacon.cyl(.49, .07, bx, H + .57, bz, C(0xfb8a3f), { n: 8, l: L_PLAIN, emis: .62 });
  const atGate = soup => new Soup().merge(soup, { p: [kx, y, z], ao: [0, .7, .7] });
  const extras = parts.map(({ soup, songHidden }) => ({ soup: atGate(soup), mat: MAT.world, songHidden }));
  B.structs.push({ soup: atGate(gate), cx: kx, cy: y, cz: z, kind: 'keep', extras });
  B.songGate = {
    parts: parts.map(({ soup, ...motion }) => motion), stage: 0,
    fires: [
      { p: [-1.86, 2.21, 1.22], size: .79, show: 1, hide: 5 },
      { p: [2.79, 1.34, 1.21], size: 1.05, show: 2, hide: 5 },
      { p: [-2.75, 3.48, .84], size: .92, show: 3, hide: 6 },
      { p: [4.12, 1.43, 1.19], size: 1.15, show: 4, hide: 6 },
      { p: [-1.93, .43, 2.59], size: 1.23, show: 5, hide: 6 },
      { p: [1.21, .41, 2.18], size: 1.37, show: 5, hide: 6 },
    ],
  };
  B.structs.push({ soup: new Soup().merge(beacon, { p: [kx, y, z], ao: null }), cx: kx + bx, cy: y, cz: z + bz, kind: 'beaconTower' });
  B.gate = { x: kx, y, z: GATE_Z };
  B.beacon = { x: kx + bx, y: y + H + .67, z: z + bz };
}

function buildSongApproach(B) {
  const entry = Math.max(0, B.px.findIndex(x => x >= CAVE_X));
  const s = Math.max(.6, (entry - 5) * PATH_STEP), x = CAVE_X + .1, z = B.zc, y = B.py[entry];
  for (const side of [-1, 1]) {
    const zz = z + side * 2.6, S = new Soup(), rng = B.rng;
    songFlag(S, rng, 0, 0, 3.7, false);
    songPalisade(S, rng, -.73, .83, -.34, .91);
    for (let i = 1; i <= 3; i++) {
      const dx = -.52 - i * .37, dz = side * (.2 + i * .27), c = C(i === 2 ? 0x3c5059 : 0x29383e);
      S.cyl(.24, .64, dx, .66, dz, c, { n: 6, rt: .77, l: L_CLOTH });
      S.sph(.145, dx, 1.11, dz, COL.iron, { w: 6, h: 4, l: L_METAL });
      S.seg([dx - .16, .16, dz + .11], [dx - .16, 1.72, dz + .11], .027, .018, COL.woodD, { l: L_WOOD });
    }
    B.put(S, x - .27, zz, { y: B.heightAt(x - .27, zz), ry: side * .34 });
  }
  B.cave = { x, y, z, s };
}

function songRuinRubble(S, rng, x, z, spread, n) {
  const stone = C(0x695f54), face = C(0xa29885), tile = C(0x424a4c);
  for (let i = 0; i < n; i++) {
    const a = rng() * TAU, d = Math.sqrt(rng()) * spread, r = rng.range(.13, .28);
    const xx = x + Math.cos(a) * d, zz = z + Math.sin(a) * d;
    if (i % 3 === 0) S.box(r * 1.75, r * .58, r * 1.4, xx, r * .29, zz, tile, { l: L_SLATE, r: [.2, a, -.14] });
    else S.rock(r, xx, r * .29, zz, mixC(stone, face, rng()), { l: L_ROCK, sq: .7, d: 0 });
  }
}

function songBrokenMasonry(S, rng, x, z, ry, courses) {
  const stone = C(0x675d51), face = C(0xaba18b), step = .49, rise = .27;
  for (let i = 0; i < courses.length; i++) for (let j = 0; j < courses[i]; j++) {
    const u = (i - (courses.length - 1) / 2) * step + (j % 2 ? (i < courses.length / 2 ? .065 : -.065) : 0);
    const top = j === courses[i] - 1, h = top ? rng.range(.17, .3) : .29;
    S.box(step + (top ? rng.range(-.11, .02) : -.016), h, rng.range(.36, .46), x + u * Math.cos(ry), .075 + j * rise, z - u * Math.sin(ry), mixC(stone, face, rng()), { l: L_MASON, r: [0, ry + (top ? rng.range(-.12, .12) : 0), 0] });
  }
}

function songRuin(S, rng, kind) {
  if (kind === 'wall') {
    const courses = [5, 6, 5, 3, 1, 0, 2, 2];
    songBrokenMasonry(S, rng, 0, -.32, 0, rng.sign() < 0 ? courses : courses.reverse());
    songRuinRubble(S, rng, 0, .65, .89, 9);
    return;
  }
  // 让残屋开口朝向道路，俯视时能看见地基和碎瓦。
  const hall = kind === 'hall', beams = C(0x594035), tiles = C(0x454f52), stone = C(0x8d8474);
  S.box(2.58, .31, 1.92, 0, -.07, 0, stone, { l: L_MASON });
  songBrokenMasonry(S, rng, 0, -.77, 0, hall ? [4, 5, 4, 2, 1] : [2, 3, 5, 5, 3]);
  songBrokenMasonry(S, rng, -1.02, 0, HPI, hall ? [2, 3, 5] : [1, 2, 2]);
  songBrokenMasonry(S, rng, 1.02, 0, HPI, hall ? [1, 2, 2] : [2, 3, 5]);
  const side = hall ? -1 : 1, top = hall ? 1.9 : 1.66;
  S.seg([side * .94, .02, .42], [side * .98, top - .06, .39], .115, .085, beams, { n: 4, l: L_WOOD });
  S.seg([side * .97, .83, -.81], [side * .98, top + .13, -.82], .12, .092, beams, { n: 4, l: L_WOOD });
  S.seg([side * .98, top - .03, .39], [side * .98, top + .15, -.82], .095, .1, beams, { n: 4, l: L_WOOD });
  S.seg([side * .91, .79, .44], [-side * .48, .03, .77], .095, .065, beams, { n: 4, l: L_WOOD });
  for (let j = 0; j < 5; j++) {
    const z = -.82 + j * .29, w = rng.range(.58, .94);
    S.box(w, .11, .32, side * (1.11 - w / 2), top + .21 - j * .046, z, mixC(tiles, stone, rng() * .3), { l: L_SLATE, r: [.16, rng.range(-.075, .075), 0] });
  }
  songRuinRubble(S, rng, .08, .93, .63, 8);
}

function dressSongRuins(B, rng, drop, free) {
  const bridge = B.bridge;
  const clear = (x, z, r, shoulder) => free(x, z, r, shoulder) &&
    B.dStrAt(x, z) > 2.15 + r && Math.hypot(x - bridge.x, z - bridge.z) > 3.35 + r;
  const flatEnough = (x, z, r) => {
    const y = B.heightAt(x, z), d = r * .66;
    return [[d, 0], [-d, 0], [0, d], [0, -d]].every(([dx, dz]) => Math.abs(B.heightAt(x + dx, z + dz) - y) < .24);
  };
  // 沿曲折的道路分散安置废墟；与地基或河道冲突时，尝试对侧或沿路移位。
  for (const [fraction, kind] of [[.24, 'hall'], [.5, 'wall'], [.76, 'house']]) {
    const center = Math.round(B.L * fraction / PATH_STEP), firstSide = rng.sign();
    // 弯道空间不足时整体缩小，保留原有布局。
    const place = (scale, steps) => {
      const r = 2.18 * scale;
      for (let k = 0; k <= steps; k++) {
        const i = center + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 3;
        if (i * PATH_STEP < 9 || i * PATH_STEP > B.L - 8) continue;
        for (const gap of [.62, 1.25, 2, 2.8, 3.6]) for (const side of [firstSide, -firstSide]) {
          const d = ROAD_HALF + r + gap;
          const x = B.px[i] - B.tz[i] * d * side, z = B.pz[i] + B.tx[i] * d * side;
          if (!clear(x, z, r, .5) || !flatEnough(x, z, r)) continue;
          const ry = -Math.atan2(B.tz[i], B.tx[i]) + (side > 0 ? PI : 0);
          return drop(S => songRuin(S, rng, kind), r, { at: [x, z], ry, s: scale });
        }
      }
      return null;
    };
    if (!place(1, 18)) place(.82, 30);
  }
  // 沿路散落同材质的砖瓦碎片，保持低矮，不挡地基。
  for (let t = 0, n = 0; t < 120 && n < 7; t++) {
    const i = rng.int(26, B.n - 24), off = rng.sign() * (ROAD_HALF + rng.range(1.15, 5.7));
    const x = B.px[i] - B.tz[i] * off, z = B.pz[i] + B.tx[i] * off, r = .78;
    if (!clear(x, z, r, .35) || !flatEnough(x, z, r)) continue;
    drop(S => songRuinRubble(S, rng, 0, 0, .42, rng.int(4, 7)), r, { at: [x, z], ao: null });
    n++;
  }
}

function dressSongBanks({ B, rng, drop, beside, free, at }) {
  dressSongRuins(B, rng, drop, free);
  for (let i = 0; i < 20; i++) {
    const k = rng.int(4, B.SP.length - 5), p = B.SP[k], q = B.SP[k + 1];
    const dx = q[0] - p[0], dz = q[1] - p[1], f = rng.sign() * rng.range(1.4, 2.3) / (Math.hypot(dx, dz) || 1);
    const x = p[0] - dz * f, z = p[1] + dx * f;
    if (B.dRoadAt(x, z) > 2.5 && !B.pads.some(pad => dist2(x, z, pad.x, pad.z) < 4)) at(x, z, S => PROP.reeds(S, rng), 0);
  }
  for (let i = 0; i < 4; i++) {
    const p = beside(B.L * .62, B.L - 8, 1.45, .48);
    if (p) drop(S => songFlag(S, rng, 0, 0, rng.range(2.2, 3), true), .44, { at: p, ry: -p[2] });
  }
  for (let i = 0; i < 4; i++) {
    const p = beside(B.L * .55, B.L - 8, 1.9, .9);
    if (p && free(p[0], p[1], .8, .25)) drop(S => { songPalisade(S, rng, -.9, .9, 0, .78); PROP.crate(S, .3, 0, .68, .44, rng); }, .9, { at: p, ry: -p[2] });
  }
}

const SONG_TOWER_COPY = {
  archer: { name: '木制弩楼', icon: 'songBow', desc: ['连发弩矢，持续输出。', '适合压制轻装部队。'] },
  bombard: { name: '抛石阵地', icon: 'songThrower', desc: ['抛射石弹，落地溅射。', '适合压制密集敌军。'] },
  guard: { name: '宋军哨所', icon: 'guard', desc: ['步卒在路口列阵，', '升级后增派骑兵。'] },
  spire: { name: '拒马', icon: 'songBarrier', desc: ['减缓附近的地面敌军，', '造成少量伤害，不封路。'] },
};
const SONG_MONSTER_COPY = {
  skel: { name: '反叛宋军', tip: '倒戈投金的宋军，仍系褪色的旧红布。' },
  knight: { name: '披甲金军', tip: '仅上身披甲，能减免部分箭矢伤害。' },
  rat: { name: '轻装骑兵', tip: '人马少甲，移动很快，常结队突进。' },
  jinHeavy: { name: '全甲金军', tip: '全身披甲，行进缓慢，能挡下大部分箭矢。' },
  jinIron: { name: '铁浮屠', tip: '人马俱披重甲，突破防线会损失三点生命。' },
  giant: { name: '金军旗将', tip: '持旗压阵，行动缓慢，需要集中火力。' },
  ogre: { name: '金军先锋将', tip: '持旗推进，能用重击扫开步兵。' },
  loushi: { name: '完颜娄室', tip: '举弓标记木制弩楼，命中后使其暂时停火。蓄力时集中火力可打断；另有两轮轻骑从入口驰援。' },
};
function towerVisualCopy(kind) { return G.B?.bio.song && SONG_TOWER_COPY[kind] || TOWER[kind]; }
function monsterVisualCopy(type) { return G.B?.bio.song && (SONG_MONSTER_COPY[type] || SONG_MON[type]) || MON[type]; }
function monsterVisualName(type) { return monsterVisualCopy(type).name; }
