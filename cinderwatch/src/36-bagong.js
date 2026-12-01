
const BAGONG_RIDGES = [[-22, -19, 8.4, 10.5], [-12, -23, 7.8, 8.7], [-5, -18, 5, 6.6]];

function bagongRidge(x, z) {
  let h = 0;
  for (const [u, v, radius, top] of BAGONG_RIDGES) {
    const d = Math.hypot(x - u, (z - v) * 1.24);
    h += top * smooth(radius + 3, 0, d) ** 1.6;
  }
  return h;
}

function buildBagongWestGate(B) {
  const lane = B.reinforcement.path;
  const p = pathAt(lane, lane.L, {}), yaw = Math.atan2(-p.tx, -p.tz);
  const gate = new Soup(), rng = makeRng(B.sd + 6801);
  for (const side of [-1, 1]) {
    const x = side * 2.13;
    gate.box(1.38, 2.75, 1.38, x, 1.12, 0, COL.stone, { l: L_MASON });
    gate.box(1.62, .24, 1.62, x, 2.54, 0, COL.stoneL, { l: L_MASON });
    for (const dx of [-.51, 0, .51]) gate.box(.30, .38, .36, x + dx, 2.83, .61, COL.stone, { l: L_MASON });
    songFlag(gate, rng, x, 0, 2.05, true, 2.65);
  }
  gate.box(3.5, .58, 1.46, 0, 2.25, 0, COL.stoneD, { l: L_MASON });
  gate.box(3.63, .17, 1.57, 0, 2.62, 0, COL.stoneL, { l: L_MASON });
  B.structs.push({ soup: new Soup().merge(gate, { p: [p.x, p.y, p.z], ry: yaw }), cx: p.x, cy: p.y, cz: p.z, kind: 'westGate' });
  B.westGate = { x: p.x, y: p.y, z: p.z };
}

function dressBagong(B) {
  const rng = makeRng(B.sd + 2197), camp = new Soup();
  const [x, z] = BAGONG_RIDGES[0], y = B.heightAt(x, z);
  const { pedestal, braces, mount, silk } = makeDragonStandard();
  const pose = { p: [x, y, z], ry: PI / 4, s: 1.38 };
  camp.merge(pedestal, pose).merge(braces, pose).merge(mount, pose);
  B.structs.push({ soup: camp, cx: x, cy: y, cz: z, kind: 'bagongBanner',
    extras: [{ soup: new Soup().merge(silk, pose), mat: MAT.songSilk }] });
  for (const [cx, cz, angle] of [[-18.2, -15.7, -.2], [-12.5, -16.4, .32], [-8, -13.6, .28]]) {
    const T = new Soup(), gy = B.heightAt(cx, cz);
    for (const side of [-1, 1]) {
      const peak = [0, 1.68, side * .96], l = [-1.05, .08, side * 1.06], r = [1.05, .08, side * 1.06];
      T.tri(l, side > 0 ? r : peak, side > 0 ? peak : r, C(0x8a764e), L_CLOTH, .94);
    }
    const a = [-1.05, .08, -.96], b = [0, 1.68, -.96], c = [0, 1.68, .96], d = [-1.05, .08, .96];
    T.quad(d, c, b, a, C(0x96835b), L_CLOTH, .94);
    T.quad([1.05, .08, -.96], b, c, [1.05, .08, .96], C(0x785e43), L_CLOTH, .94);
    B.put(T, cx, cz, { y: gy - .28, ry: angle });
    songFlag(B.chunkAt(cx, cz).soup, rng, cx + 1.36, cz + .9, 2.1, true, B.heightAt(cx + 1.36, cz + .9));
  }
}
