
function songGateScar(S, rng, x, y, z, h, lean) {
  const char = C(0x30312c), crack = C(0x211d1a), edge = C(0x737063);
  const center = [x, y, z], rim = [];
  for (let i = 0; i < 9; i++) {
    const a = i * TAU / 9, dy = Math.sin(a) * h * rng.range(.35, .56);
    rim.push([x + Math.cos(a) * h * rng.range(.12, .28) + lean * dy, y + dy, z]);
  }
  for (let i = 0; i < rim.length; i++) S.tri(center, rim[i], rim[(i + 1) % rim.length], mixC(char, edge, rng.range(.05, .37)), L_MASON, .98);
  const p = (u, v, d = 0) => [x + (u + lean * v) * h, y + v * h, z + .012 + d];
  const points = [p(.08, .51), p(-.08, .26), p(.03, .14), p(-.09, -.06), p(-.01, -.22), p(-.09, -.49)];
  for (let i = 1; i < points.length; i++) S.seg(points[i - 1], points[i], h * .034, h * .025, crack, { n: 4, l: L_MASON });
  S.seg(points[2], p(.29, .01), h * .031, h * .012, crack, { n: 4, l: L_MASON });
  S.seg(points[3], p(-.29, -.29), h * .022, h * .01, crack, { n: 4, l: L_MASON });
}

function songGateDebris(S, rng, x, z, spread, n, roof) {
  const stone = C(0x5e6059), dust = C(0x8c8270), tile = C(0x454e48), timber = C(0x4a3027);
  for (let i = 0; i < n; i++) {
    const a = rng() * TAU, d = Math.sqrt(rng()) * spread, r = rng.range(.11, .35) * (1 + .22 * (1 - d / spread));
    const xx = x + Math.cos(a) * d, zz = z + Math.sin(a) * d, yy = r * .52 + (1 - d / spread) * r * .52;
    if (roof && i % 3 !== 2) S.box(r * 2.45, r * .36, r * 1.59, xx, yy, zz, mulC(tile, rng.range(.69, 1.27)), { l: L_SLATE, r: [.24, a, rng.range(-.42, .42)] });
    else if (i % 3 === 0) S.box(r * 1.7, r * 1.2, r * 1.42, xx, yy, zz, mixC(stone, dust, rng()), { l: L_MASON, r: [.18, a, .16] });
    else S.rock(r, xx, yy, zz, mixC(stone, dust, rng()), { l: L_ROCK, sq: .72, d: 0 });
  }
  if (roof) for (let i = 0; i < 3; i++) {
    const a = rng() * TAU, dx = .59 * Math.cos(a), dz = .59 * Math.sin(a), xx = x + rng.range(-.57, .57), zz = z + rng.range(-.42, .42);
    S.seg([xx - dx, .09, zz - dz], [xx + dx, rng.range(.23, .48), zz + dz], .085, .065, i === 1 ? C(0x6d2d27) : timber, { n: 4, l: L_WOOD });
  }
}

function updateSongGate(B, dt, lives, maxLives, phase) {
  const S = B.songGate;
  if (!S || phase === 'crumble') return;
  if (!S.keep) {
    S.keep = B.pieces.find(p => p.kind === 'keep');
    S.parts.forEach((p, i) => { p.mesh = S.keep.mesh.children[i]; p.mesh.visible = !p.show; });
    S.time = 0; S.stageAt = [0]; S.turn = new THREE.Vector3();
  }
  if (phase === 'rise') return;
  const lost = 1 - lives / maxLives;
  const stage = phase === 'defeat' ? 5 : lost >= .76 ? 4 : lost >= .55 ? 3 : lost >= .32 ? 2 : lost > 0 ? 1 : 0;
  S.time += dt;
  const mir = B.mirrored, { cx, cy, cz } = S.keep;
  const xAt = (x, z) => cx + (mir ? z : x), zAt = (x, z) => cz + (mir ? x : z);
  if (stage > S.stage) {
    for (let i = S.stage + 1; i <= stage; i++) S.stageAt[i] = S.time;
    S.stage = stage;
    const [hx, hy, hz] = [null, [2.7, 3.57, .83], [-2.7, 3.57, .83], [0, 5.75, .1], [3.7, 2.75, .8], [0, 4.94, .3]][stage];
    const x = xAt(hx, hz), z = zAt(hx, hz);
    fxDust(x, cy + hy, z, stage === 5 ? 17 : 7, stage === 5 ? 1.3 : .57, { speed: 2.5, up: 1.5 });
    fxEmbers(x, cy + hy, z, stage === 5 ? 17 : 7, .36);
    if (stage === 5) FX.shake = Math.max(FX.shake, .72);
  }
  for (const p of S.parts) {
    const m = p.mesh;
    if (p.show) {
      m.visible = S.stage >= p.show && S.stage < p.hide && S.time - S.stageAt[p.show] >= p.wait;
      continue;
    }
    if (p.done || S.stage < p.stage) continue;
    const age = S.time - S.stageAt[p.stage] - p.delay;
    if (age < 0) continue;
    const u = sat(age / p.duration), k = u * u * (3 - 2 * u);
    const [px, py, pz] = p.pivot, [dx, dz] = p.fall, [rx, ry, rz] = p.tip;
    if (mir) m.rotation.set(-rz * k, -ry * k, -rx * k, 'ZYX');
    else m.rotation.set(rx * k, ry * k, rz * k);
    const ax = mir ? pz : px, az = mir ? px : pz;
    // Rotate around each section's mass while gravity takes it past the settled rubble.
    const v = S.turn.set(ax, py, az).applyQuaternion(m.quaternion);
    const dy = Math.sin(u * PI) * .15 - (py + 1.9) * u * u;
    m.position.set(ax - v.x + (mir ? dz : dx) * k, py - v.y + dy, az - v.z + (mir ? dx : dz) * k);
    if (!p.landed && u >= Math.sqrt(py / (py + 1.9))) {
      p.landed = true;
      const x = xAt(px + dx * k, pz + dz * k), z = zAt(px + dx * k, pz + dz * k), big = p.stage === 5 || py > 5;
      fxDust(x, B.heightAt(x, z) + .18, z, big ? 14 : 8, big ? .97 : .56, { speed: big ? 3.5 : 2.3, up: 1.5, life: 1.4 });
      if (big) FX.shake = Math.max(FX.shake, .39);
    }
    if (u >= 1) { p.done = true; m.visible = false; }
  }
  for (const f of S.fires) {
    const active = S.stage >= f.show && S.stage < f.hide;
    if (!f.fx && active) {
      const [x, y, z] = f.p;
      f.fx = addFlame({ x: xAt(x, z), y: cy + y, z: zAt(x, z), size: f.size, on: 0, layers: 2, embers: .55, glow: .82, smoke: 1.3 });
      B.flames.push(f.fx);
      f.on = 0;
    }
    if (f.fx) {
      // Board flames normally track the beacon; siege fires have their own intensity.
      f.on = damp(f.on, active ? .58 + .42 * lost : 0, active ? 5 : 6, dt);
      f.fx.on = f.on;
      f.fx.size = f.size * (.73 + .43 * lost);
      f.fx.smoke = (f.show === 5 ? 2.4 : .65) + 1.65 * lost;
    }
  }
}
