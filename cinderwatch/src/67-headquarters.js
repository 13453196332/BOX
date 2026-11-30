
// The original objective is the first tier. Later tiers add buildings around it,
// leaving the original gate, standard, tent and their damage animations intact.
const HQ_LAYOUT = {
  ashen: { width: 5.2, depth: 1.6, height: 5.2, wing: 4.15, front: 1.65 },
  frost: { width: 2.65, depth: 1.25, height: 4.25, wing: 3.0, front: 1.2 },
  fen: { width: 1.35, depth: 1.35, height: 5.4, wing: 2.85, front: .85 },
  ember: { width: 3.55, depth: 1.5, height: 4.55, wing: 3.35, front: 1.6 },
  dunes: { width: 2.85, depth: 2.35, height: 3.5, wing: 3.8, front: .85 },
};
const HQ_LEVEL_NAMES = ['', '一级', '二级', '三级'];
const hqKits = {};
const hqCorners = [[-1, -1], [-1, 1], [1, 1], [1, -1]];

function headquartersPlan(B) {
  if (B.hqPlan) return B.hqPlan;
  const base = B.objectiveDamage || B.gate;
  const layout = HQ_LAYOUT[B.bio.key];
  const yaw = B.mirrored ? HPI : 0;
  const wings = [-1, 1].map(side => {
    const across = side * layout.wing, front = layout.front;
    const x = base.x + (B.mirrored ? front : across);
    const z = base.z + (B.mirrored ? across : front);
    return { x, y: B.heightAt(x, z), z, yaw };
  });
  B.hqPlan = { base, ...layout, wings, yaw };
  return B.hqPlan;
}

function headquartersKit(level) {
  if (hqKits[level]) return hqKits[level];
  const tall = level === 3;
  const deck = tall ? 2.5 : 1.6;
  const stone = tall ? COL.stoneL : SONG_TIMBER;
  hqKits[level] = new PartBatch(S => {
    S.box(1.8, .52, 1.58, 0, .02, 0, COL.stoneD, { l: L_MASON });
    if (tall) {
      S.box(1.38, 1.54, 1.25, 0, .85, 0, stone, { l: L_MASON });
      for (const x of [-.55, 0, .55]) S.box(.08, .58, .02, x, 1.05, .635, COL.woodD, { l: L_WOOD });
      songEaves(S, 1.68, 1.03, .9, .36, hqCorners);
    } else {
      for (const x of [-.62, .62]) for (const z of [-.52, .52]) {
        S.box(.17, 1.48, .17, x, .79, z, SONG_BEAM, { l: L_WOOD });
        S.seg([x, .45, z], [x * .38, 1.38, z], .059, .059, SONG_TIMBER, { n: 4, l: L_WOOD });
      }
    }
    S.box(1.64, .21, 1.39, 0, deck, 0, SONG_BEAM, { l: L_WOOD });
    for (const x of [-.68, .68]) for (const z of [-.55, .55]) {
      S.box(.14, .91, .14, x, deck + .51, z, SONG_RED, { l: L_WOOD });
    }
    for (const z of [-.58, .58]) S.box(1.4, .38, .095, 0, deck + .36, z, SONG_TIMBER, { l: L_WOOD });
    songEaves(S, deck + .93, 1.05, .89, tall ? .57 : .38, hqCorners);
    songPennant(S, 0, deck + .82, .64, .43, tall ? .91 : .52);
    if (tall) {
      S.seg([0, deck + 1.4, 0], [0, deck + 2.14, 0], .039, .025, SONG_BEAM, { n: 6, l: L_WOOD });
      S.ico(.078, 0, deck + 2.17, 0, COL.gold, { d: 0, l: L_METAL });
    }
  }, 2, { rad: 2.7 });
  return hqKits[level];
}

function drawHeadquarters(B) {
  if (G.phase !== 'play' && G.phase !== 'clear') return;
  const { base, height, wings } = headquartersPlan(B);
  if (HERO.level > 1) {
    const kit = headquartersKit(HERO.level);
    for (const wing of wings) kit.put(xf(_M[24], null, wing.x, wing.y, wing.z, 0, wing.yaw, 0));
  }
  G.hbars.push({ x: base.x, y: base.y + height, z: base.z, f: G.lives / G.maxLives,
    man: true, hero: true, name: `大本营 ${HQ_LEVEL_NAMES[HERO.level]}` });
}
