
// 营寨沿用关卡的入口、终点和信标约定，并随地图切换。
function buildSongPlainCamp(B) {
  const end = B.n - 1, x = B.px[end], y = B.py[end], z = B.pz[end];
  const rng = makeRng(B.sd + 1261), camp = new Soup(), gate = new Soup(), beacon = new Soup();
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const ground = (dx, dz) => B.heightAt(x + dx, z + dz) - y;
  const place = (S, T, dx, dz, ry = 0) => S.merge(T, { p: [dx, ground(dx, dz), dz], ry });
  const wood = { l: L_WOOD }, stone = { l: L_MASON };
  const lacquer = C(0x8d3327), canvas = C(0xd4b680), ochre = C(0xaf8952);
  const front = -.34, rear = -5.14, edge = 4.66;

  for (const side of [-1, 1]) {
    const a = side * 1.83, b = side * edge;
    songPalisade(camp, rng, Math.min(a, b), Math.max(a, b), front, 1.19);
    const fence = new Soup();
    songPalisade(fence, rng, (rear - front) / 2, (front - rear) / 2, 0, 1.24);
    place(camp, fence, b, (rear + front) / 2, HPI);
    const standard = new Soup();
    songFlag(standard, rng, 0, 0, side > 0 ? 4.03 : 3.72, true);
    place(camp, standard, side * 4.16, rear + .48, side * .48);
  }
  songPalisade(camp, rng, -edge, edge, rear, 1.16);

  const beam = (w, h, d, dx, dy, dz, col = SONG_BEAM) => gate.box(w, h, d, dx, dy, dz, col, wood);
  // Leave the road visible through the gate and into the open center of the camp.
  for (const side of [-1, 1]) {
    for (const dz of [-.65, .65]) {
      const dx = side * 1.82;
      gate.box(.63, .32, .62, dx, .07, dz, COL.stone, stone);
      beam(.39, 2.9, .41, dx, 1.56, dz, lacquer);
      beam(.56, .15, .55, dx, 2.77, dz, SONG_EDGE);
      beam(.78, .18, .66, dx, 2.96, dz, SONG_TIMBER);
    }
    // The gate leaves are shown folded back against the timber posts.
    const dx = side * 1.78;
    for (let i = 0; i < 6; i++) beam(.13, 1.88, .177, dx, 1.04, .34 - i * .18, i % 2 ? SONG_TIMBER : SONG_EDGE);
    for (const dy of [.49, 1.51]) beam(.17, .13, 1.13, dx, dy, -.11);
    songLantern(gate, side * 1.46, 2.17, .91);
    B.fires.push({ x: x + side * 1.46, y: y + 2.17, z: z + front + .96, size: .28, fx: { layers: 0, glow: .48, smoke: 0, embers: 0 } });
  }
  for (const dz of [-.69, .69]) {
    beam(4.38, .28, .3, 0, 2.63, dz, lacquer);
    beam(4.53, .14, .31, 0, 2.88, dz, SONG_EDGE);
    for (const dx of [-1.66, -.84, 0, .84, 1.66]) beam(.11, .38, .15, dx, 3.04, dz, SONG_TIMBER);
  }
  beam(4.38, .18, 1.53, 0, 3.15, 0, SONG_BEAM);
  const roof = new Soup();
  songEaves(roof, 3.27, 2.4, 1.04, .73, corners);
  clothPanel(gate, { x0: -.62, x1: .62, yTop: 2.73, len: .77, z: .875, col: SONG_RED, col2: SONG_TRIM, rng, sway: .45, rag: 0 });
  B.structs.push({ soup: new Soup().merge(gate, { p: [x, y, z + front] }), cx: x, cy: y, cz: z + front, kind: 'campGate' });
  B.structs.push({ soup: new Soup().merge(roof, { p: [x, y, z + front] }), cx: x, cy: y, cz: z + front, kind: 'campRoof' });
  addObjectiveDamage(B, x, z + front, 'wood', [
    { kind: 'campRoof', stage: 3, duration: 1.02, pitch: -.63, roll: -.43, drop: 2.7 },
    { kind: 'campGate', stage: 4, duration: 1.55, pitch: .98, roll: -.42, drop: 1.26 },
    { kind: 'beaconTower', stage: 4, delay: .46, duration: 1.2, pitch: -.78, roll: .65, drop: 1.1 },
  ]);

  const tent = (w, d, h, cloth) => {
    const T = new Soup(), eave = h * .35, hem = -.17, opening = w * .36;
    const ridge = C(0xe5c692), flank = mulC(cloth, .88), flap = mulC(cloth, .72);
    const lf = [-w, eave, -d], ln = [-w, eave, d], rf = [w, eave, -d], rn = [w, eave, d];
    const peakFar = [0, h, -d], peakNear = [0, h, d];
    T.quad(peakFar, lf, ln, peakNear, cloth, L_CLOTH, .92);
    T.quad(peakNear, rn, rf, peakFar, mulC(cloth, 1.08), L_CLOTH, .92);
    T.quad(lf, [-w, hem, -d], [-w, hem, d], ln, flank, L_CLOTH, .96);
    T.quad(rn, [w, hem, d], [w, hem, -d], rf, flank, L_CLOTH, .96);
    T.quad([-w, hem, -d], lf, rf, [w, hem, -d], flap, L_CLOTH, .96);
    T.tri(rf, lf, peakFar, cloth, L_CLOTH, .92);
    T.tri(ln, rn, peakNear, cloth, L_CLOTH, .92);
    T.quad([-w, hem, d], [-opening, hem, d], [-opening * .65, eave, d], ln, flap, L_CLOTH, .96);
    T.quad([opening, hem, d], [w, hem, d], rn, [opening * .65, eave, d], flap, L_CLOTH, .96);
    T.box(w * 1.65, eave + .18, .045, 0, (eave + hem) / 2, d - .24, C(0x4a3726), wood);
    T.seg(peakFar, peakNear, .042, .042, ridge, { l: L_CLOTH, n: 4 });
    for (const side of [-1, 1]) {
      T.seg(peakNear, [side * w, eave, d], .048, .047, SONG_RED, { l: L_CLOTH, n: 4 });
      T.seg([side * w, eave, -d], [side * w, eave, d], .038, .038, ridge, { l: L_CLOTH, n: 4 });
      T.seg([side * w, eave, d - .16], [side * w * 1.18, hem, d + .19], .019, .016, COL.rope, { n: 4, l: L_CLOTH });
    }
    return T;
  };
  for (const side of [-1, 1]) {
    place(camp, tent(.77, .64, 1.43, ochre), side * 3.5, -1.64, side * .06);
    place(camp, tent(1.08, 1.00, 1.97, canvas), side * 3.04, -3.66, -side * .1);
    const supplies = new Soup();
    PROP.crate(supplies, 0, 0, 0, .48, rng, side * .22);
    PROP.barrel(supplies, side * .44, 0, -.13, .94, rng);
    place(camp, supplies, side * 2.05, -2.49);
  }

  // An exposed brazier gives the objective a silhouette above the tents.
  const bx = 0, bz = -3.88, by = ground(bx, bz);
  beacon.box(2.43, .38, 1.76, 0, .07, 0, COL.stone, stone);
  for (const [a, b] of corners) {
    beacon.box(.23, 1.82, .23, a * .84, 1.02, b * .64, lacquer, wood);
    beacon.seg([a * .84, .34, b * .64], [-a * .78, 1.59, b * .64], .074, .073, SONG_BEAM, { l: L_WOOD, n: 4 });
  }
  beacon.box(2.19, .22, 1.68, 0, 1.79, 0, SONG_BEAM, wood);
  beacon.box(2.27, .096, 1.75, 0, 1.93, 0, SONG_EDGE, wood);
  songPennant(beacon, 0, 1.84, .94, .61, .83);
  beacon.cyl(.39, .24, 0, 2.10, 0, COL.stoneL, { n: 8, l: L_MASON });
  beacon.cyl(.41, .28, 0, 2.35, 0, COL.iron, { n: 8, rt: 1.4, l: L_METAL });
  beacon.cyl(.54, .08, 0, 2.48, 0, C(0xcd6635), { n: 8, l: L_PLAIN, emis: .32 });

  B.structs.push({ soup: new Soup().merge(camp, { p: [x, y, z], ao: [0, .62, .72] }), cx: x, cy: y, cz: z - 2.4, kind: 'songCamp' });
  B.structs.push({ soup: new Soup().merge(beacon, { p: [x + bx, y + by, z + bz] }), cx: x + bx, cy: y + by, cz: z + bz, kind: 'beaconTower' });
  B.gate = { x, y, z };
  B.beacon = { x: x + bx, y: y + by + 2.58, z: z + bz };
  const entry = Math.max(0, B.px.findIndex(px => px >= B.lay.cave.x));
  B.cave = { x: B.lay.cave.x, y: B.py[entry], z: B.zc, s: Math.max(.6, (entry - 5) * PATH_STEP) };
}
