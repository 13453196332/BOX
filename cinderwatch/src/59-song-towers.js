
const SONG_TIMBER = C(0x846043), SONG_BEAM = C(0x573529), SONG_EDGE = C(0xa77a51);
const SONG_ROOF = C(0x505d57), SONG_TRIM = C(0xc49a61);

function songEaves(S, y, W, D, rise, corners) {
  const profile = [[1, 1, 0], [.79, .76, .05], [.51, .4, .36], [.37, .025, 1]];
  const at = (row, face, t) => {
    const [wx, dz, h] = profile[row], [a, b] = corners[face], [c, d] = corners[(face + 1) % 4];
    const tip = row === 0 ? .23 * Math.pow(Math.abs(2 * t - 1), 4) : 0;
    return [lerp(a, c, t) * (W * wx + tip * .34), y + h * rise + tip, lerp(b, d, t) * (D * dz + tip * .34)];
  };
  for (let face = 0; face < 4; face++) {
    const n = face % 2 === 0 ? 8 : 6;
    for (let k = 0; k < n; k++) {
      const t = k / n, u = (k + 1) / n;
      for (let r = 0; r < profile.length - 1; r++) {
        const a = at(r, face, t), b = at(r + 1, face, t), c = at(r + 1, face, u), d = at(r, face, u);
        S.quad(a, b, c, d, mulC(SONG_ROOF, k % 2 ? .88 : 1.07), L_SLATE, .86);
        if (r === 0) {
          const low = p => [p[0], p[1] - .085, p[2]];
          S.quad(a, d, low(d), low(a), SONG_RED, L_WOOD, .92);
          S.quad(low(a), low(d), low(c), low(b), SONG_BEAM, L_WOOD, .94);
        }
      }
    }
    for (let r = 0; r < profile.length - 1; r++) S.seg(at(r, face, 0), at(r + 1, face, 0), .034, .028, SONG_ROOF, { n: 4, l: L_SLATE });
  }
  S.box(W * .83, .095, .14, 0, y + rise + .035, 0, SONG_ROOF, { l: L_SLATE });
  for (const sg of [-1, 1]) S.seg([sg * W * .36, y + rise + .07, 0], [sg * W * .48, y + rise + .18, 0], .052, .022, SONG_RED, { l: L_WOOD, n: 4 });
}

function songPennant(S, x, y, z, w, h) {
  S.box(w + .09, .048, .072, x, y, z, SONG_EDGE, { l: L_WOOD });
  const a = [x - w / 2, y, z], b = [x + w / 2, y, z], c = [x + w * .38, y - h * .62, z + .025], d = [x - w * .38, y - h * .62, z + .025];
  const e = [x, y - h, z + .06];
  S.quad(a, d, c, b, SONG_RED, L_CLOTH, .96, { sway: .3 });
  S.quad(a, b, c, d, SONG_RED, L_CLOTH, .96, { sway: .3 });
  S.tri(d, e, c, SONG_RED, L_CLOTH, .96, { sway: .45 });
  S.tri(c, e, d, SONG_RED, L_CLOTH, .96, { sway: .45 });
}

function songArcherSkin(lvl, piece, mounts, corners, brazier, H, ports) {
  const W = [.81, .92, 1.04][lvl], B = [.22, .56, .9][lvl], E = H + 1.32;
  const fx = -W - .1, fy = H + .16, fz = -W + .06, bs = [.39, .49, .56][lvl];
  piece('base', 0, S => {
    S.box(1.72 + lvl * .14, B, 1.66 + lvl * .1, 0, B / 2, 0, COL.stoneD, { l: L_MASON });
    S.box(1.58 + lvl * .13, .1, 1.53 + lvl * .1, 0, B, 0, COL.stoneL, { l: L_MASON });
    for (const [a, b] of corners) S.box(.28, .19, .28, a * .65, B + .07, b * .61, COL.stone, { l: L_MASON });
    if (lvl) S.box(.6, .14, .31, 0, .07, .95, COL.stone, { l: L_MASON });
  });
  piece('posts', 1, S => {
    for (const [a, b] of corners) {
      const x = a * (W - .17), z = b * (W - .13);
      S.box(.17, E - B, .17, x, (E + B) / 2, z, SONG_BEAM, { l: L_WOOD });
      for (const y of [B + .13, H - .11, E - .11]) S.box(.23, .1, .23, x, y, z, SONG_EDGE, { l: L_WOOD });
      S.box(.39, .09, .34, x, E - .02, z, SONG_RED, { l: L_WOOD });
    }
  });
  piece('braces', 2, S => {
    for (let k = 0; k < 4; k++) {
      const [a, b] = corners[k], [c, d] = corners[(k + 1) % 4];
      const point = (x, z, y) => [x * (W - .17), y, z * (W - .13)];
      S.seg(point(a, b, B + .18), point(c, d, H - .1), .06, .06, SONG_TIMBER, { l: L_WOOD, n: 4 });
      if (lvl) S.seg(point(c, d, B + .18), point(a, b, H - .1), .052, .052, SONG_TIMBER, { l: L_WOOD, n: 4 });
      S.seg(point(a, b, (B + H) / 2), point(c, d, (B + H) / 2), .06, .06, SONG_BEAM, { l: L_WOOD, n: 4 });
    }
    if (lvl === 2) {
      S.box(W * 1.96, .13, W * 1.94, 0, H - .83, 0, SONG_TIMBER, { l: L_WOOD });
      for (const sg of [-1, 1]) S.box(W * 1.99, .12, .08, 0, H - .74, sg * W * .91, SONG_RED, { l: L_WOOD });
    }
  });
  piece('gallery', 3, S => {
    S.box(W * 2.06, .19, W * 2, 0, H + .005, 0, SONG_TIMBER, { l: L_WOOD });
    for (const sg of [-1, 1]) {
      S.box(W * 2.14, .1, .12, 0, H + .13, sg * W, SONG_RED, { l: L_WOOD });
      S.box(.12, .1, W * 2.04, sg * W, H + .13, 0, SONG_RED, { l: L_WOOD });
      for (const u of [-.64, -.32, 0, .32, .64]) {
        S.box(.16, .24, .08, W * u, H + .28, sg * W, SONG_TIMBER, { l: L_WOOD });
        S.box(.08, .24, .16, sg * W, H + .28, W * u, SONG_TIMBER, { l: L_WOOD });
      }
    }
    for (const [x, y, z] of ports) {
      S.box(.2, .65, .2, x, y + .325, z, SONG_TIMBER, { l: L_WOOD });
      S.cyl(.13, .23, x, y + .745, z, SONG_BEAM, { n: 6, l: L_WOOD, rt: .73 });
    }
  });
  piece('shelter', 4, S => {
    songEaves(S, E, W + .3, W + .23, .56 + lvl * .07, corners);
    if (lvl === 2) songEaves(S, E + .57, W * .73, W * .65, .43, corners);
  });
  piece('light', 5, S => {
    S.box(.48, .11, .42, fx + .06, fy - .05, fz, SONG_BEAM, { l: L_WOOD });
    brazier(S, fx, fy, fz, bs);
  });
  piece('pennants', 6, S => {
    for (const sg of lvl ? [-1, 1] : [1]) songPennant(S, sg * W * .74, H + 1.25, W + .1, .25 + lvl * .018, .63 + lvl * .05);
  });
  if (lvl) piece('side pennants', 7, S => {
    const T = new Soup();
    songPennant(T, 0, H + 1.24, 0, .28, .75);
    for (const sg of [-1, 1]) S.merge(T, { p: [sg * (W + .11), 0, -W * .62], ry: sg * HPI });
  });
  mounts.crossbow = true;
  mounts.flame = [fx, fy + bs * .73, fz]; mounts.flameSize = bs;
  mounts.top = E + (lvl === 2 ? 1.18 : .74 + lvl * .07);
}

function songBombardSkin(lvl, piece, mounts, corners, brazier, H) {
  const W = [1.25, 1.37, 1.51][lvl], D = [1.03, 1.14, 1.24][lvl];
  const deck = .45 + lvl * .16, fx = -W * .85, fy = deck + .02, fz = D * .69, bs = .33 + lvl * .04;
  piece('footing', 0, S => {
    S.box(W * 2 + .18, .18, D * 2 + .15, 0, .09, 0, COL.stoneD, { l: L_MASON });
    for (const [a, b] of corners) S.box(.43, .16, .4, a * W * .87, .16, b * D * .86, COL.stone, { l: L_MASON });
  });
  piece('timber apron', 1, S => {
    S.box(W * 2, deck - .17, D * 2, 0, (deck + .17) / 2, 0, SONG_TIMBER, { l: L_WOOD });
    for (const sg of [-1, 1]) {
      for (let y = .27; y < deck; y += .18) {
        S.box(W * 2.02, .115, .12, 0, y, sg * D, SONG_EDGE, { l: L_WOOD });
        S.box(.12, .115, D * 2.02, sg * W, y, 0, SONG_BEAM, { l: L_WOOD });
      }
      S.box(.73, .13, .42, 0, .11, sg * (D + .13), SONG_TIMBER, { l: L_WOOD });
    }
  });
  if (lvl) piece('wings', 2, S => {
    for (const sg of [-1, 1]) {
      S.box(.36, .22, D * 1.55, sg * (W - .13), deck + .1, 0, SONG_BEAM, { l: L_WOOD });
      S.box(.46, .09, D * 1.65, sg * (W - .13), deck + .24, 0, SONG_EDGE, { l: L_WOOD });
      if (lvl === 2) S.box(.3, .27, D * 1.13, sg * (W - .13), deck + .35, -.06, SONG_RED, { l: L_WOOD });
    }
  });
  if (lvl) piece('markings', 3, S => {
    for (const sg of [-1, 1]) songPennant(S, sg * W * .65, deck + .21, D + .075, .33, .32 + .13 * lvl);
  });
  piece('raised deck', 4, S => {
    for (let k = -2; k <= 2; k++) {
      const y = lerp(deck + .15, H + .08, 1 - Math.abs(k) * .24), w = .91 - Math.abs(k) * .17;
      S.box(w * 2, y - deck, .35, 0, (y + deck) / 2, k * .31, k % 2 ? SONG_EDGE : SONG_TIMBER, { l: L_WOOD });
    }
    S.box(1.49, .13, 1.07, 0, H + .085, .05, SONG_BEAM, { l: L_WOOD });
  });
  piece('rails', 5, S => {
    for (const [a, b] of corners) {
      S.box(.17, .4 + lvl * .06, .17, a * (W - .1), deck + .12, b * (D - .09), SONG_BEAM, { l: L_WOOD });
      S.box(.22, .1, .22, a * (W - .1), deck + .34 + lvl * .03, b * (D - .09), SONG_EDGE, { l: L_WOOD });
    }
    for (const sg of [-1, 1]) S.box(.12, .11, D * 1.7, sg * (W - .1), deck + .26, 0, SONG_RED, { l: L_WOOD });
  });
  piece('stone bins', 6, S => {
    for (const sg of lvl ? [-1, 1] : [1]) {
      const x = sg * W * .68, z = -.63;
      S.box(.6, .16, .52, x, deck + .075, z, SONG_BEAM, { l: L_WOOD });
      for (const j of [-1, 1]) S.box(.63, .12, .08, x, deck + .19, z + j * .24, SONG_EDGE, { l: L_WOOD });
      for (const [dx, dz, s] of [[-.15, -.07, .125], [.12, -.1, .14], [.04, .115, .15]]) S.rock(s + lvl * .013, x + dx, deck + .23, z + dz, COL.stoneL, { d: 0, sq: .85 });
      if (lvl === 2) S.rock(.16, x - .07, deck + .4, z, COL.stone, { d: 0, sq: .88 });
    }
  });
  piece('light', 7, S => {
    brazier(S, fx, fy, fz, bs);
    if (lvl === 2) brazier(S, -fx, fy, fz, bs);
  });
  mounts.thrower = true;
  mounts.flame = [fx, fy + bs * .73, fz]; mounts.flameSize = bs;
  mounts.flame2 = lvl === 2 ? [-fx, fy + bs * .73, fz] : null;
  mounts.top = H + 1.14;
}

function songBarricadeSkin(lvl, piece, mounts) {
  const ribs = [[-.62, .62], [-.84, 0, .84], [-1.05, -.35, .35, 1.05]][lvl];
  const w = [1.68, 2.08, 2.53][lvl], crown = [1.28, 1.46, 1.58][lvl];
  const wood = { l: L_WOOD, n: 4 }, hewn = { l: L_WOOD, n: 5 };
  piece('low footing', 0, S => {
    S.box(w + .23, .13, 1.38 + .13 * lvl, 0, .065, 0, COL.stoneD, { l: L_MASON });
    for (const z of [-.48, .43]) S.box(w, .14, .24, 0, .15, z, SONG_BEAM, { l: L_WOOD });
    if (lvl === 2) for (const x of [-.94, .94]) for (const z of [-.51, .49]) {
      S.rock(.23, x, .14, z, COL.stone, { d: 0, sq: .8 });
    }
  });
  piece('crossed silhouettes', 1, S => {
    for (let i = 0; i < ribs.length; i++) {
      const x = ribs[i], y = crown - .07 * (i % 2);
      S.seg([x - .065, .18, -.54], [x + .05, y - .2, .45], .114, .077, SONG_TIMBER, hewn);
      S.seg([x + .05, y - .2, .45], [x + .076, y, .65], .077, .021, SONG_EDGE, hewn);
      S.seg([x + .065, .18, .53], [x - .07, y - .29, -.37], .111, .076, SONG_BEAM, hewn);
      S.seg([x - .07, y - .29, -.37], [x - .084, y - .12, -.56], .076, .025, SONG_TIMBER, hewn);
    }
  });
  piece('weathered boards', 2, S => {
    S.box(w, .16 + .024 * lvl, .2, 0, .56 + .05 * lvl, .02, SONG_EDGE, { l: L_WOOD });
    if (lvl > 0) S.box(w + .035, .22, .12, 0, .39, .39, SONG_TIMBER, { l: L_WOOD });
    if (lvl === 2) for (const sg of [-1, 1]) {
      S.seg([sg * .93, .17, -.63], [sg * .51, .68, -.17], .075, .052, SONG_BEAM, wood);
    }
  });
  piece('cloth and ties', 3, S => {
    for (const x of ribs) for (const dy of [-.04, .01, .06]) {
      S.box(.24, .027, .24, x, .65 + .055 * lvl + dy, .02, COL.rope, { l: L_WOOD, jit: 0 });
    }
    if (lvl > 0) songPennant(S, 0, .66 + .05 * lvl, .48, lvl === 2 ? .51 : .33, .29 + .08 * lvl);
    else S.box(.18, .18, .028, -.62, .57, .13, SONG_RED, { l: L_WOOD });
  });
  mounts.top = crown + .06;
}

function songCrossbowGeo(lvl) {
  const S = new Soup(), w = .34 + lvl * .02;
  S.box(.15, .14, .69, 0, 0, -.035, SONG_TIMBER, { l: L_WOOD });
  S.box(.09, .03, .55, 0, .064, .025, SONG_EDGE, { l: L_WOOD });
  S.box(.22, .16, .15, 0, -.015, -.24, SONG_BEAM, { l: L_WOOD });
  for (const j of [-1, 1]) {
    const a = [0, .04, .22], b = [j * w * .6, .045, .19], c = [j * w, .065, .035];
    S.seg(a, b, .057, .045, SONG_EDGE, { l: L_WOOD, n: 4 });
    S.seg(b, c, .045, .023, SONG_EDGE, { l: L_WOOD, n: 4 });
    S.seg(c, [0, .071, -.16], .012, .012, COL.rope, { n: 4 });
    S.box(.07, .06, .08, j * .107, .046, .192, SONG_TRIM, { l: L_WOOD });
  }
  return S.build();
}

function songThrowerGeo(base, arm, L, lvl) {
  const w = .47 + lvl * .055;
  base.cyl(w, .13, 0, .065, 0, SONG_BEAM, { n: 8, l: L_WOOD });
  for (const sg of [-1, 1]) {
    const x = sg * w * .69;
    base.box(.2, .13, 1.13, x, .1, -.02, SONG_TIMBER, { l: L_WOOD });
    base.seg([x, .12, -.54], [x, .43, 0], .088, .078, SONG_EDGE, { n: 4, l: L_WOOD });
    base.seg([x, .12, .53], [x, .43, 0], .088, .078, SONG_EDGE, { n: 4, l: L_WOOD });
    base.cyl(.137, .12, x + sg * .05, .4, 0, SONG_BEAM, { r: [0, 0, HPI], n: 8, l: L_WOOD });
  }
  base.box(w * 1.66, .12, .16, 0, .4, 0, SONG_TIMBER, { l: L_WOOD });
  const cupZ = L - .2, cupR = .21 + lvl * .022;
  arm.seg([0, 0, -.56], [0, 0, cupZ], .105, .058, SONG_EDGE, { n: 4, l: L_WOOD });
  arm.box(.29 + lvl * .03, .27, .27, 0, -.025, -.48, SONG_BEAM, { l: L_WOOD });
  arm.box(.31 + lvl * .03, .1, .16, 0, -.035, -.48, SONG_RED, { l: L_WOOD });
  arm.cyl(cupR, .09, 0, .035, cupZ, SONG_BEAM, { n: 8, l: L_WOOD, rt: 1.15 });
  arm.cyl(cupR * 1.12, .06, 0, .093, cupZ, SONG_EDGE, { n: 8, l: L_WOOD });
  const stone = new Soup();
  stone.rock(cupR * .85, 0, .11, cupZ, COL.stoneL, { d: 1, sq: .9 });
  return stone.build();
}
