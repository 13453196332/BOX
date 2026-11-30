
// 敌军血条高度按兵种默认比例给定；守军血条高度需乘以实际模型比例。
const SONG_RIG_TOP = { skel: 1.59, knight: 1.71, rat: 1.29, jinHeavy: 1.88, jinIron: 1.79, giant: 3.48, ogre: 3.48, loushi: 2.48 };
const SONG_DEFENDER_TOP = { militia: 1.58, armored: 1.58, scout: 1.29, heavy: 1.65, beiwei: 1.59 };
const SONG_HUMAN = { ...SPEC.foot, shX: .22, hip: .615, stoop: .025 };
const SONG_BAND = .31;
const SONG_TINT = { knight: [.91, 1.09, 1.18], giant: [1.06, 1.11, 1.18], ogre: [.82, 1.04, 1.08], guard: [.72, .83, .95] };
const songPose = {}, songGuard = { atk: -1, tint: SONG_TINT.guard };
let songKits, songDefenders;

function songBannerStrip(S, band, field, trim, ink) {
  // 旗帜双面都有连续的菱形纹样和分叉下摆。
  const cols = 12, rows = 3;
  const point = (x, y) => [(x / cols - .5) * 1.06, -y * SONG_BAND / rows, 0];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const t = band * rows + y, d = Math.abs(x + .5 - cols / 2), dy = Math.abs(t + .5 - 6.5);
    if ((t === 14 && d < 2) || (t === 13 && d < 1)) continue;
    const color = x === 0 || x === cols - 1 || t === 0 || t === 14 ? trim :
      d + dy * .8 < 2.15 ? ink : d + dy * .8 < 3.7 ? trim : field;
    const c = mulC(color, .9 + ((x * 3 + t * 5) % 7) * .033);
    const a = point(x, y), b = point(x + 1, y), p = point(x + 1, y + 1), q = point(x, y + 1);
    S.quad(a, q, p, b, c, L_CLOTH, .87); S.quad(a, b, p, q, c, L_CLOTH, .87);
  }
}

function buildSongKits(friendly = false) {
  const slate = friendly ? C(0x96403a) : JIN_STEEL, lacquer = friendly ? C(0x652827) : JIN_INK;
  const brass = C(friendly ? 0xc49956 : 0x899599), trim = friendly ? SONG_RED : C(0x394851);
  const cloth = friendly ? SONG_RED : C(0x2b353c), leather = C(0x302d2a), skin = C(0xb58b71);
  const iron = { l: L_METAL, rough: .51, jit: .03 }, weave = { l: L_CLOTH, jit: .04 };
  const part = (build, rad, cap = 128, shadow = true) => new PartBatch(build, cap, { rad, shadow });
  const k = { human: {}, horse: {} }, h = k.human, horse = k.horse;
  h.pelvis = part(S => {
    S.box(.306, .16, .224, 0, -.035, 0, cloth, { ...weave });
    for (const x of [-1, 1]) {
      S.box(.114, .255, .262, x * .111, -.088, 0, cloth, { ...weave, r: [0, 0, x * .11] });
      for (let r = 0; r < 3; r++) for (const z of [-1, 1]) S.box(.107, .046, .022, x * (.108 + r * .008), -.029 - r * .06, z * .134, r % 2 ? slate : lacquer, { ...iron });
    }
    S.box(.34, .054, .241, 0, .054, 0, leather, {});
    S.box(.07, .049, .019, 0, .054, .129, brass, { ...iron });
  }, .14);
  h.torso = part(S => {
    S.box(.364, .341, .221, 0, .19, 0, lacquer, { ...iron });
    for (let r = 0; r < 4; r++) for (let i = 0; i < 5; i++) {
      const y = .078 + r * .074, x = (i - 2 + (r % 2 ? .15 : -.15)) * .065;
      for (const z of [-1, 1]) S.box(.061, .059, .027, x, y, z * .119, (i + r) % 3 ? slate : lacquer, { ...iron });
      S.box(.025, .018, .01, x, y + .015, .134, r % 2 ? trim : brass, { ...weave });
    }
    S.box(.376, .066, .224, 0, .374, 0, trim, { ...weave });
    S.cyl(.107, .072, 0, .431, 0, trim, { n: 7, ...weave });
  }, .2);
  h.head = part(S => {
    S.box(.177, .171, .168, 0, .107, .028, skin, { jit: .03 });
    S.box(.158, .052, .173, 0, .032, .021, trim, { ...weave });
    S.add(gDome(8, 3), { s: [.143, .158, .137], p: [0, .176, 0], c: slate, ...iron });
    S.cyl(.151, .03, 0, .176, 0, brass, { n: 8, ...iron });
    S.cyl(.035, .085, 0, .328, 0, trim, { n: 5, ...weave });
    S.box(.136, .109, .037, 0, .104, -.095, leather, { ...weave });
    for (const x of [-1, 1]) {
      S.box(.039, .128, .152, x * .117, .105, -.021, slate, { ...iron, r: [0, 0, x * -.12] });
      S.box(.032, .024, .01, x * .049, .129, .116, COL.black, { jit: 0 });
    }
  }, .14);
  h.uArm = part(S => {
    S.box(.11, .246, .112, 0, -.12, 0, cloth, { ...weave });
    for (let i = 0; i < 3; i++) S.box(.171 - i * .021, .046, .165 - i * .015, 0, -.027 - i * .043, .006, i === 0 ? brass : slate, { ...iron });
  }, .08, 256, false);
  h.lArm = part(S => {
    S.box(.091, .207, .097, 0, -.104, 0, lacquer, { ...iron });
    S.box(.106, .053, .109, 0, -.155, 0, trim, { ...weave });
    S.box(.088, .082, .084, 0, -.245, 0, leather, {});
  }, .07, 256, false);
  h.uLeg = part(S => S.box(.108, .298, .116, 0, -.141, 0, lacquer, { ...weave }), .07, 256, false);
  h.lLeg = part(S => {
    S.box(.101, .248, .103, 0, -.115, 0, leather, {});
    S.box(.108, .093, .039, 0, -.092, .056, slate, { ...iron });
    S.box(.115, .068, .187, 0, -.268, .038, leather, {});
  }, .08, 256, false);

  if (friendly) {
    k.shield = part(S => {
      S.box(.37, .43, .055, 0, .02, 0, SONG_RED, { l: L_WOOD });
      S.box(.27, .12, .055, 0, -.21, 0, SONG_RED, { l: L_WOOD });
      S.box(.05, .41, .025, 0, .018, .038, brass, { l: L_METAL });
      S.box(.34, .055, .025, 0, .12, .038, brass, { l: L_METAL });
    }, .2, 40, false);
  }

  const bay = C(friendly ? 0x695044 : 0x494445), mane = C(0x29292d), blaze = C(0x82726a), tack = C(0x2c2b2e);
  horse.body = part(S => {
    S.ico(.24, 0, 0, -.024, bay, { sc: [.71, .65, 1.61], d: 1 });
    for (const z of [-.225, .19]) S.ico(.143, 0, .004, z, bay, { sc: [1, 1, 1.13], d: 1 });
    S.box(.258, .052, .37, 0, .133, -.055, trim, { ...weave });
    S.box(.223, .062, .267, 0, .178, -.08, tack, {});
    for (const x of [-1, 1]) {
      S.box(.03, .208, .319, x * .145, .043, -.056, trim, { ...weave });
      S.box(.032, .038, .322, x * .146, -.052, -.056, brass, { ...weave });
    }
  }, .26);
  horse.neck = part(S => {
    S.seg([0, -.033, -.007], [0, .258, .127], .133, .078, bay, { n: 7 });
    S.seg([0, .03, -.096], [0, .278, .066], .051, .046, mane, { n: 5 });
  }, .12);
  horse.head = part(S => {
    S.ico(.108, 0, .008, .055, bay, { sc: [.74, .89, 1.27], d: 1 });
    S.ico(.083, 0, -.051, .146, blaze, { sc: [.76, .69, 1.18], d: 1 });
    S.box(.136, .059, .044, 0, -.034, .164, tack, { r: [-.37, 0, 0] });
    for (const x of [-1, 1]) {
      S.cone(.027, .099, x * .057, .113, .01, mane, { n: 5, r: [0, 0, -x * .25] });
      S.box(.015, .02, .023, x * .076, .028, .087, COL.black, { jit: 0 });
    }
  }, .12);
  horse.thigh = part(S => S.seg([0, .025, 0], [0, -.202, 0], .067, .039, bay, { n: 6 }), .07, 512, false);
  horse.shin = part(S => {
    S.seg([0, .013, 0], [0, -.184, 0], .039, .03, mane, { n: 5 });
    S.box(.081, .059, .105, 0, -.188, .01, tack, {});
  }, .06, 512, false);
  horse.tail = part(S => S.seg([0, 0, 0], [0, -.167, -.129], .05, .018, mane, { n: 6 }), .07);

  if (!friendly) {
    k.pole = part(S => {
      S.seg([0, -.6, 0], [0, 2.24, 0], .032, .029, C(0x694a31), { l: L_WOOD, n: 6 });
      S.seg([-.56, 2.05, 0], [.56, 2.05, 0], .024, .024, brass, { ...iron, n: 5 });
      S.ico(.074, 0, 2.22, 0, brass, { ...iron, d: 0, sc: [.73, 1.6, .73] });
      for (const x of [-.55, .55]) S.ico(.047, x, 2.05, 0, brass, { ...iron, d: 0 });
    }, .16, 12);
    k.banner = [
      [JIN_INK, C(0xa4adad), C(0x101a23)],
      [C(0x283843), C(0x8b9aa1), C(0x101e27)],
    ].map(([field, trim, ink]) => Array.from({ length: 5 }, (_, band) =>
      part(S => songBannerStrip(S, band, field, trim, ink), .16, 12)));
  }

  // 按兵种替换整组部件，沿用相同的动作和碎裂逻辑。
  const tunic = friendly ? SONG_RED : C(0x30373b), wornRed = C(0x763c36);
  const wraps = friendly ? C(0x82362e) : C(0x535456), soft = { l: L_CLOTH, rough: .94, jit: .04 };
  const coat = (patch = false) => part(S => {
    S.box(.338, .353, .206, 0, .183, 0, tunic, soft);
    S.box(.34, .052, .213, 0, .042, 0, wraps, soft);
    for (const z of [-1, 1]) {
      S.box(.056, .318, .012, -.012, .205, z * .108, wraps, { ...soft, r: [0, 0, -.45] });
      if (patch) {
        S.box(.149, .117, .014, .067, .231, z * .119, wornRed, { ...soft, r: [0, 0, -.23] });
        S.box(.102, .036, .015, .081, .17, z * .119, C(0x572f2a), { ...soft, r: [0, 0, .11] });
      }
    }
    S.cyl(.099, .073, 0, .402, 0, wraps, { n: 7, ...soft });
  }, .18);
  const cap = (band) => part(S => {
    S.box(.167, .169, .157, 0, .108, .026, skin, { jit: .03 });
    S.box(.167, .165, .088, 0, .133, -.065, leather, soft);
    S.cyl(.108, .042, 0, .197, .014, band, { n: 8, ...soft });
    S.add(gDome(7, 2), { s: [.105, .075, .097], p: [0, .207, .011], c: tunic, ...soft });
    S.box(.046, .107, .022, -.066, .129, -.107, band, { ...soft, r: [0, 0, -.16] });
    for (const x of [-1, 1]) S.box(.026, .017, .01, x * .047, .129, .108, COL.black, { jit: 0 });
  }, .11);
  const light = {
    pelvis: part(S => {
      S.box(.29, .152, .193, 0, -.047, 0, tunic, soft);
      S.box(.315, .043, .212, 0, .041, 0, leather, soft);
      for (const x of [-1, 1]) S.box(.136, .128, .208, x * .079, -.108, 0, wraps, { ...soft, r: [0, 0, x * .1] });
    }, .13),
    torso: coat(!friendly), head: cap(friendly ? SONG_RED : wornRed),
    uArm: part(S => S.box(.107, .245, .104, 0, -.12, 0, tunic, soft), .07, 256, false),
    lArm: part(S => {
      S.box(.091, .207, .091, 0, -.104, 0, tunic, soft);
      S.box(.099, .064, .098, 0, -.173, 0, wraps, soft);
      S.box(.083, .084, .079, 0, -.242, 0, skin, { jit: .02 });
    }, .07, 256, false),
    uLeg: part(S => S.box(.102, .298, .107, 0, -.141, 0, leather, soft), .06, 256, false),
    lLeg: part(S => {
      S.box(.09, .248, .095, 0, -.115, 0, wraps, soft);
      S.box(.108, .068, .172, 0, -.268, .034, leather, soft);
    }, .07, 256, false),
  };
  k.light = light;
  k.torsoArmor = { ...light, torso: h.torso, head: friendly ? light.head : cap(trim) };
  k.scout = { ...light, torso: friendly ? light.torso : coat(), head: part(S => {
    S.box(.166, .169, .157, 0, .108, .026, skin, { jit: .03 });
    S.box(.158, .061, .16, 0, .044, .018, trim, soft);
    S.cyl(.145, .034, 0, .187, .018, trim, { n: 8, ...soft });
    S.add(gDome(8, 2), { s: [.112, .103, .108], p: [0, .196, .012], c: tunic, ...soft });
    for (const x of [-1, 1]) S.box(.027, .017, .01, x * .046, .129, .108, COL.black, { jit: 0 });
  }, .13) };
  k.full = { ...h, uLeg: part(S => {
    S.box(.108, .298, .116, 0, -.141, 0, lacquer, weave);
    for (let i = 0; i < 3; i++) for (const z of [-1, 1]) {
      S.box(.116 - i * .008, .058, .026, 0, -.113 - i * .054, z * .064, i % 2 ? lacquer : slate, iron);
    }
  }, .08, 256, false) };

  // 马铠跟随战马颈部和头部的动作。
  k.barding = {
    body: part(S => {
      for (const x of [-1, 1]) {
        S.box(.078, .257, .61, x * .15, .011, -.029, lacquer, { ...iron, r: [0, 0, x * -.12] });
        for (let row = 0; row < 4; row++) for (let col = 0; col < 7; col++) {
          const z = (col - 3 + (row % 2 ? .15 : -.15)) * .084 - .028;
          S.box(.035, .062, .079, x * (.187 + row * .006), .116 - row * .07, z, (row + col) % 4 ? slate : lacquer, iron);
        }
        S.box(.038, .031, .6, x * .209, -.117, -.026, brass, iron);
      }
      for (const z of [-.313, .263]) S.box(.27, .205, .09, 0, .012, z, slate, { ...iron, r: [z > 0 ? -.19 : .21, 0, 0] });
      S.box(.3, .034, .46, 0, .153, -.053, trim, weave);
    }, .29),
    neck: part(S => {
      for (let i = 0; i < 4; i++) S.box(.265 - i * .031, .082, .199 - i * .014, 0, .022 + i * .056, .052 + i * .026,
        i % 2 ? slate : lacquer, { ...iron, r: [.41, 0, 0] });
      S.seg([0, -.01, .153], [0, .225, .213], .025, .018, brass, { ...iron, n: 5 });
    }, .14),
    head: part(S => {
      S.box(.133, .064, .198, 0, .051, .112, slate, { ...iron, r: [.56, 0, 0] });
      S.box(.041, .031, .173, 0, .081, .114, brass, { ...iron, r: [.56, 0, 0] });
      for (const x of [-1, 1]) S.box(.027, .056, .093, x * .071, -.033, .169, lacquer, iron);
    }, .12),
  };
  if (!friendly) k.loushi = buildLoushiKit(k.full, part);
  return k;
}

function buildLoushiKit(base, part) {
  const bronze = C(0xc59a53), blue = C(0x34576b), steel = C(0x384c59), cloth = C(0x294956);
  const skin = C(0xbd9071), leather = C(0x362723), ivory = C(0xe1cba5);
  const metal = { l: L_METAL, rough: .48 }, weave = { l: L_CLOTH, rough: .92 };
  const human = { ...base, head: part(S => {
    S.box(.18, .177, .172, 0, .11, .027, skin, {});
    S.add(gDome(8, 3), { s: [.157, .18, .147], p: [0, .177, -.002], c: steel, ...metal });
    S.cyl(.16, .035, 0, .177, -.002, bronze, { n: 8, ...metal });
    S.box(.04, .094, .035, 0, .145, .149, bronze, metal);
    for (const side of [-1, 1]) {
      S.box(.047, .142, .145, .127 * side, .107, -.018, steel, { ...metal, r: [0, 0, -.19 * side] });
      S.box(.032, .017, .013, .049 * side, .13, .116, leather, { jit: 0 });
      S.box(.052, .032, .018, .032 * side, .072, .116, leather, { r: [0, 0, .15 * side] });
    }
    S.seg([0, .09, .104], [0, -.009, .09], .063, .024, leather, { n: 5, l: L_CLOTH });
    S.sph(.047, 0, .333, -.025, bronze, { w: 6, h: 4, ...metal });
    S.seg([0, .36, -.03], [0, .48, -.113], .044, .032, blue, { n: 5, ...weave });
    S.seg([0, .48, -.113], [0, .406, -.205], .032, .011, blue, { n: 5, ...weave });
  }, .19, 12) };
  const regalia = part(S => {
    for (const side of [-1, 1]) {
      S.box(.167, .053, .255, side * .151, .376, -.002, steel, { ...metal, r: [0, 0, -.28 * side] });
      S.seg([side * .07, .413, .127], [side * .225, .367, .127], .018, .018, bronze, { n: 4, ...metal });
      S.seg([side * .185, .338, .135], [side * .043, .121, .142], .022, .018, bronze, { n: 4, ...metal });
    }
    S.ico(.073, 0, .254, .145, bronze, { d: 0, sc: [.85, .85, .3], ...metal });
    S.ico(.042, 0, .254, .172, blue, { d: 0, sc: [.85, .85, .32], ...metal });
    S.seg([-.153, .015, -.153], [-.249, .488, -.148], .074, .063, leather, { n: 6, l: L_WOOD });
    for (let j = 0; j < 3; j++) {
      const x = -.274 + j * .031;
      S.seg([x + .062, .391, -.148], [x, .57 + j * .019, -.152], .008, .008, bronze, { n: 4, l: L_WOOD });
      S.box(.023, .074, .022, x, .555 + j * .019, -.151, ivory, weave);
    }
  }, .23, 12);
  const cape = part(S => {
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * .069;
      S.box(.073, .526 - .022 * Math.abs(i - 2), .027, x, -.235, .017 * (i % 2), mulC(cloth, .87 + (i % 2) * .25), { ...weave, r: [0, 0, .072 * (i - 2)] });
    }
    S.box(.302, .027, .035, 0, -.459, .015, bronze, weave);
  }, .25, 12);
  const bow = part(S => {
    const points = [[0, -.53, -.013], [0, -.445, .014], [0, -.31, .142], [0, -.14, .073], [0, 0, 0],
      [0, .14, .073], [0, .31, .142], [0, .445, .014], [0, .53, -.013]];
    for (let i = 1; i < points.length; i++) {
      S.seg(points[i - 1], points[i], .025, .025, i < 3 || i > 6 ? ivory : bronze, { n: 5, l: L_WOOD });
    }
    S.cyl(.037, .14, 0, 0, 0, leather, { n: 7, l: L_CLOTH });
  }, .17, 12, false);
  const string = part(S => S.seg([0, 0, 0], [0, 1, 0], .008, .008, ivory, { n: 4, jit: 0 }), .05, 24, false);
  return { human, regalia, cape, bow, string };
}

function getSongKits(friendly = false) {
  if (!(friendly ? songDefenders : songKits)) {
    // 首次调用可能来自碎裂采样；生成模型后恢复共享的随机数状态。
    const saved = soupRng; soupRng = makeRng(5201);
    try {
      const kits = buildSongKits(friendly);
      if (friendly) songDefenders = kits; else songKits = kits;
    } finally { soupRng = saved; }
  }
  return friendly ? songDefenders : songKits;
}

function songDefenderTop(f) {
  return (G.B?.bio.song ? SONG_DEFENDER_TOP[f.songRole] : undefined) ?? 1.55;
}

function rigDefender(f) {
  const k = getSongKits(true), role = f.songRole, shield = f.shield;
  if (role === 'scout' || role === 'beiwei') return rigSongMounted(k, f, role === 'beiwei', f.weapon, shield && k.shield);
  const human = role === 'militia' ? k.light : role === 'heavy' ? k.full : k.torsoArmor;
  if (shield) f.shield = k.shield;
  try { return rigHuman(human, SONG_HUMAN, f); } finally { f.shield = shield; }
}

function rigSongMounted(k, e, armored, weapon, shield = null) {
  const loushi = e.loushi, general = loushi && k.loushi;
  const h = k.horse, r = general?.human ?? (armored ? k.full : k.scout), bard = armored ? k.barding : null;
  const horseScale = armored ? 1.14 : 1, riderScale = general ? .72 : armored ? .7 : .58;
  const s = e.scale * horseScale, mv = e.mv, ph = e.ph * (armored ? .94 : 1.15), fl = e.flash, f = e.flinch;
  const surge = e.atk < 0 ? 0 : Math.sin(e.atk * PI);
  const root = xf(_M[0], null, e.x, e.y, e.z, 0, e.yaw, 0, s, s, s);
  const torso = xf(_M[1], root, 0, .42 + .04 * Math.abs(Math.sin(ph)) * mv + .025 * surge, 0, .08 * Math.sin(ph) * mv - f * .13 - surge * .18, 0, 0);
  h.body.put(torso, fl); bard?.body.put(torso, fl);
  const neck = xf(_M[2], torso, 0, .015, .225, -.04 + .11 * Math.sin(ph + .7) * mv - surge * .18, 0, 0);
  h.neck.put(neck, fl); bard?.neck.put(neck, fl);
  const horseHead = xf(_M[3], neck, 0, .276, .129, .15 * Math.sin(ph + 1.4) * mv + surge * .18, .16 * f, 0);
  h.head.put(horseHead, fl); bard?.head.put(horseHead, fl);
  for (let i = 0; i < 4; i++) {
    const x = i % 2 ? 1 : -1, front = i < 2, p = ph + (front === (x > 0) ? PI : 0) + (front ? 0 : .24);
    const bend = Math.max(0, Math.cos(p)) * mv;
    const leg = xf(_M[4], torso, x * .104, -.022, front ? .215 : -.242, (front ? -.05 : .14) + Math.sin(p) * .85 * mv, 0, x * .055);
    h.thigh.put(leg, fl);
    h.shin.put(xf(_M[5], leg, 0, -.19, 0, (front ? .04 : -.12) + (front ? 1.1 : .81) * bend, 0, 0), fl);
  }
  h.tail.put(xf(_M[6], torso, 0, .071, -.361, .15 + .45 * mv, .3 * Math.sin(ph + 1) * mv, 0), fl);
  const rider = xf(_M[7], torso, 0, .188, -.072, (armored ? .08 : .15) + surge * .24 + .08 * f, 0, .036 * Math.sin(ph) * mv,
    riderScale, riderScale, riderScale);
  r.pelvis.put(rider, fl);
  const body = xf(_M[8], rider, 0, .1, 0, 0, 0, 0);
  r.torso.put(body, fl);
  const aim = general ? easeInOut(loushi.pose) : 0;
  const pitch = general ? clamp(loushi.pitch, -.32, .53) : 0;
  const head = xf(_M[9], body, 0, .44, 0, -.11 - .3 * aim * pitch, 0, 0);
  r.head.put(head, fl);
  if (general) {
    general.regalia.put(body, fl);
    general.cape.put(xf(_M[15], body, 0, .372, -.129, .48 + .48 * mv + .13 * Math.sin(G.t * 6.4), 0, .06 * Math.sin(G.t * 4)), fl);
  }
  for (const x of [-1, 1]) {
    const leg = xf(_M[10], rider, x * .16, -.003, 0, -.84, 0, -x * .49);
    r.uLeg.put(leg, fl);
    r.lLeg.put(xf(_M[11], leg, 0, -.28, 0, 1.17, 0, 0), fl);
    const left = x > 0, swing = left ? 0 : surge;
    let lift = left && e.torch ? -1.33 : -.95 - .49 * swing;
    let elbow = -.46 + .11 * Math.sin(ph) * mv - .22 * swing;
    let shoulderRoll = x * .12;
    if (general) {
      lift = lerp(left ? -.59 : lift, (left ? -1.55 : -1.88) - pitch, aim);
      elbow = lerp(elbow, left ? -.08 : -1.57, aim);
      if (!left) shoulderRoll = lerp(shoulderRoll, .41, aim);
    }
    const arm = xf(_M[12], body, x * .2, .39, 0, lift, 0, shoulderRoll);
    const forearm = xf(_M[13], arm, 0, -.26, 0, elbow, 0, 0);
    r.uArm.put(arm, fl); r.lArm.put(forearm, fl);
    const hand = left ? RIGOUT.handL : RIGOUT.handR;
    hand.set(0, -.245, 0).applyMatrix4(forearm);
    if (left && e.torch) {
      const torch = xf(_M[14], forearm, 0, -.245, 0, .25 - lift - elbow, 0, 0, 1.16, 1.16, 1.16);
      KIT.item.torch.put(torch);
      RIGOUT.torch.set(0, .46, 0).applyMatrix4(torch);
    } else if (left && shield) {
      shield.put(xf(_M[14], forearm, .045, -.17, .06, .05 - lift - elbow, .32, 0), fl);
    } else if (!left && weapon && (!general || aim < .2)) {
      const blade = xf(_M[14], forearm, 0, -.245, 0, .65 + swing * .75 - lift - elbow, 0, 0);
      weapon.put(blade, fl);
      RIGOUT.tip.set(0, .6, 0).applyMatrix4(blade);
    }
  }
  if (general) rigLoushiBow(general, e, aim, pitch, s * riderScale);
  return head;
}

function rigLoushiBow(kit, e, aim, pitch, scale) {
  const hand = RIGOUT.handL, draw = e.loushi.target ? aim : 0;
  const grip = xf(_M[15], null, hand.x, hand.y, hand.z, 0, e.yaw, 0, scale, scale, scale);
  const bow = xf(_M[16], grip, 0, 0, 0, lerp(.28, -pitch, aim), 0, -.75 * (1 - aim));
  kit.bow.put(bow, e.flash);
  const pull = -.013 - .44 * draw;
  for (const side of [-1, 1]) {
    const dy = .53 * side, dz = -.013 - pull;
    kit.string.put(xf(_M[17], bow, 0, 0, pull, Math.atan2(dz, dy), 0, 0, 1, Math.hypot(dy, dz), 1));
  }
  if (draw > .4 && !RIG_CAPTURE) {
    KIT.arrow.put(xf(_M[17], bow, 0, 0, .28 + pull, 0, 0, 0));
    const muzzle = RIGOUT.tip.set(0, 0, .55 + pull).applyMatrix4(bow);
    e.loushi.muzzle = { x: muzzle.x, y: muzzle.y, z: muzzle.z };
  }
}

function rigSongLeader(k, e, scale) {
  const cy = Math.cos(e.yaw), sy = Math.sin(e.yaw);
  for (const side of [-1, 1]) {
    const x = side * .61 * scale, z = (side < 0 ? -.45 : -.32) * scale;
    songGuard.x = e.x + x * cy + z * sy; songGuard.z = e.z - x * sy + z * cy;
    songGuard.y = e.y; songGuard.yaw = e.yaw + side * .13;
    songGuard.scale = .84 * scale; songGuard.mv = e.mv; songGuard.ph = e.ph * 2.1 + side * .95;
    songGuard.flash = e.flash; songGuard.flinch = e.flinch; songGuard.shield = KIT.item.shieldR;
    rigHuman(k.human, SONG_HUMAN, songGuard);
  }
  const head = rigHuman(k.human, SONG_HUMAN, songPose);
  const hand = RIGOUT.handL, time = G.t + e.lseed;
  const pole = xf(_M[14], null, hand.x, hand.y, hand.z, .13 + .09 * Math.sin(time * 2.2) + .19 * e.flinch,
    e.yaw + .55 + .18 * Math.sin(time * 1.7), -.11 + .06 * Math.sin(time * 2.5), scale, scale, scale);
  k.pole.put(pole, e.flash);
  const bands = k.banner[e.type === 'giant' ? 0 : 1];
  let prev = pole;
  for (let i = 0; i < bands.length; i++) {
    prev = xf(_M[15 + i], prev, 0, i === 0 ? 2.05 : -SONG_BAND, 0,
      .09 + Math.sin(time * 6.4 - i * .93) * (.17 + i * .065), 0, 0);
    bands[i].put(prev, e.flash);
  }
  return head;
}

function rigSongMonster(e) {
  const k = getSongKits(), type = e.type;
  if (type === 'loushi') return rigSongMounted(k, e, false, KIT.item.sword);
  if (type === 'rat' || type === 'jinIron' || e.def.rig === 'jinIron') {
    return rigSongMounted(k, e, type !== 'rat', KIT.item.sword);
  }
  const variation = e.scale / e.def.scale, leader = type === 'giant' || type === 'ogre';
  const human = type === 'skel' ? k.light : type === 'knight' ? k.torsoArmor : k.full;
  songPose.x = e.x; songPose.y = e.y; songPose.z = e.z; songPose.yaw = e.yaw;
  songPose.scale = leader ? variation * 1.1 : e.scale;
  songPose.mv = e.mv; songPose.ph = e.ph * (leader ? 2.1 : 1);
  songPose.flinch = e.flinch; songPose.flash = e.flash; songPose.atk = e.atk;
  songPose.tint = SONG_TINT[type] || e.tint; songPose.torch = !leader && e.torch;
  songPose.weapon = KIT.item.sword;
  songPose.shield = ['knight', 'jinHeavy', 'hanchang', 'huonu'].includes(type) ? KIT.item.shieldR : null;
  return leader ? rigSongLeader(k, e, variation) : rigHuman(human, SONG_HUMAN, songPose);
}
