
const MAP_SCALE = 1.5, BH = 18 * MAP_SCALE, CHUNK = 6;
const CELL = 0.5, ROAD_HALF = 1.25, PATH_STEP = 0.3, PAD_COUNT = 20;
const CAVE_X = -BH + 3.4, GATE_Z = -BH + 6.6;

function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  let t = l2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0; t = sat(t);
  const cx = ax + dx * t, cz = az + dz * t;
  return Math.hypot(px - cx, pz - cz);
}
function segInter(a, b, c, d) {
  const r0 = b[0] - a[0], r1 = b[1] - a[1], s0 = d[0] - c[0], s1 = d[1] - c[1], den = r0 * s1 - r1 * s0;
  if (Math.abs(den) < 1e-9) return -1;
  const t = ((c[0] - a[0]) * s1 - (c[1] - a[1]) * s0) / den, u = ((c[0] - a[0]) * r1 - (c[1] - a[1]) * r0) / den;
  return (t >= 0 && t <= 1 && u >= 0 && u <= 1) ? t : -1;
}
function catmull(pts, step) {
  const raw = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < 24; k++) {
      const t = k / 24, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      raw.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  raw.push(pts[pts.length - 1].slice());
  return resample(raw, step);
}
function resample(raw, step) {
  const out = [raw[0].slice()]; let acc = 0;
  for (let i = 1; i < raw.length; i++) {
    let ax = raw[i - 1][0], az = raw[i - 1][1]; const bx = raw[i][0], bz = raw[i][1];
    let seg = Math.hypot(bx - ax, bz - az);
    while (acc + seg >= step) {
      const t = (step - acc) / seg; ax = ax + (bx - ax) * t; az = az + (bz - az) * t; out.push([ax, az]);
      seg = Math.hypot(bx - ax, bz - az); acc = 0;
    }
    acc += seg;
  }
  const l = raw[raw.length - 1], o = out[out.length - 1];
  if (Math.hypot(l[0] - o[0], l[1] - o[1]) > step * 0.4) out.push(l.slice());
  return out;
}
function relax(poly, iters) {
  for (let k = 0; k < iters; k++) for (let i = 1; i < poly.length - 1; i++) {
    poly[i][0] = poly[i][0] * 0.5 + (poly[i - 1][0] + poly[i + 1][0]) * 0.25;
    poly[i][1] = poly[i][1] * 0.5 + (poly[i - 1][1] + poly[i + 1][1]) * 0.25;
  }
  return poly;
}
function polyMinDist(poly, x, z, i0 = 0, i1 = poly.length - 1) {
  let best = 1e9, bi = 0;
  for (let i = i0; i < i1; i++) { const d = segDist(x, z, poly[i][0], poly[i][1], poly[i + 1][0], poly[i + 1][1]); if (d < best) { best = d; bi = i; } }
  return [best, bi];
}

function tryRoad(rng) {
  const zc = rng.range(-13.5, 13.5), kx = rng.range(.75, 15.75);
  const way = [[-BH + .4, zc], [CAVE_X + 2.6, zc]];
  const endA = [kx, GATE_Z + 7.8], endB = [kx, GATE_Z];
  let cur = way[1], dir = 0;
  const nMid = rng.int(6, 9);
  const clearOf = (p, upto) => { for (let i = 0; i < upto; i++) if (segDist(p[0], p[1], way[i][0], way[i][1], way[i + 1][0], way[i + 1][1]) < 6.2) return false; return true; };
  for (let k = 0; k < nMid; k++) {
    let ok = false;
    for (let t = 0; t < 30 && !ok; t++) {
      const a = dir + rng.range(-2.3, 2.3), len = rng.range(9.5, 19.5);
      const p = [cur[0] + Math.cos(a) * len, cur[1] + Math.sin(a) * len];
      if (p[0] < -19.3 || p[0] > 21.8 || p[1] < -16 || p[1] > 22) continue;
      if (p[0] + p[1] > 36) continue;
      if (Math.abs(p[0] - kx) < 6.5 && p[1] < -4) continue;
      if (!clearOf(p, way.length - 2)) continue;
      let bad = false;
      for (let i = 0; i < way.length - 2 && !bad; i++) {
        if (segInter(cur, p, way[i], way[i + 1]) >= 0) bad = true;
        for (let u = 0.25; u <= 1 && !bad; u += 0.25) if (segDist(cur[0] + (p[0] - cur[0]) * u, cur[1] + (p[1] - cur[1]) * u, way[i][0], way[i][1], way[i + 1][0], way[i + 1][1]) < 5.6) bad = true;
      }
      if (bad) continue;
      way.push(p); dir = Math.atan2(p[1] - cur[1], p[0] - cur[0]); cur = p; ok = true;
    }
    if (!ok) return null;
  }
  way.push(endA, endB);
  let poly = relax(catmull(way, PATH_STEP), 10);
  poly = resample(poly, PATH_STEP);
  poly[poly.length - 1] = [kx, GATE_Z];
  const n = poly.length, L = (n - 1) * PATH_STEP;
  if (L < 111 || L > 135) return null;
  const gap = Math.round(10 / PATH_STEP);
  for (let i = 0; i < n; i++) {
    const [x, z] = poly[i], s = i * PATH_STEP;
    if (x > 23 || z > 23 || z < GATE_Z - .2 || x + z > 39) return null;
    if (s > 7 && x < CAVE_X + 2.4) return null;
    if (s < L - 5.5 && Math.abs(x - kx) < 5.6 && z < GATE_Z + 2.8) return null;
    if (s > 7 && s < L - 6 && (z < GATE_Z + 2.2)) return null;
    for (let j = i + gap; j < n; j += 2) if (Math.hypot(poly[j][0] - x, poly[j][1] - z) < 6.0) return null;
    if (i >= 4 && i < n - 4) {
      const a = Math.atan2(poly[i][1] - poly[i - 4][1], poly[i][0] - poly[i - 4][0]), b = Math.atan2(poly[i + 4][1] - poly[i][1], poly[i + 4][0] - poly[i][0]);
      if (Math.abs(angDiff(a, b)) > 0.62) return null;
    }
  }
  return { poly, L, zc, kx, way };
}

// Find a river-side run immediately after the bridge. The road must turn toward
// the channel and track its direction while leaving room for a dry shoulder.
function findFenBank(road, stream, cross) {
  const { poly } = road;
  const lo = cross.j + 15, hi = cross.j + 29;
  if (hi + 3 >= poly.length) return null;
  const heading = i => Math.atan2(poly[i + 3][1] - poly[i - 3][1], poly[i + 3][0] - poly[i - 3][0]);
  const turn = angDiff(cross.ra, heading(hi));
  if (Math.abs(turn) < .5) return null;
  const side = Math.sign(turn);
  let parallel = false;
  for (const i of [lo, lo + 5, lo + 10, hi]) {
    const [x, z] = poly[i], [gap, j] = polyMinDist(stream, x, z), a = heading(i);
    if (gap < 3.25 || gap > 5.55 || j < 6 || j >= stream.length - 3) return null;
    const [sx, sz] = stream[j];
    if (Math.sign(Math.cos(a) * (sz - z) - Math.sin(a) * (sx - x)) !== side) return null;
    const b = Math.atan2(stream[j + 2][1] - stream[j - 2][1], stream[j + 2][0] - stream[j - 2][0]);
    const angle = Math.abs(angDiff(a, b)), alignment = Math.min(angle, PI - angle);
    if (i >= lo + 5 && alignment > .89) return null;
    if (alignment < .65) parallel = true;
  }
  return parallel ? { lo, hi, side } : null;
}

function tryStream(rng, road, profile) {
  const { poly, L, kx } = road;
  const fen = profile === 'fen' || profile === true, ravine = profile === 'ravine';
  const tries = fen ? 100 : 60;
  for (let t = 0; t < tries; t++) {
    const sx = rng.range(-15, 18), sz = rng.range(-18.75, 3);
    if (Math.abs(sx - kx) < 7 && sz < GATE_Z + 4.4) continue;
    if (polyMinDist(poly, sx, sz)[0] < 3.6) continue;
    const front = rng.chance(0.6);
    const ex = front ? rng.range(-19.5, 19.5) : BH + 0.6, ez = front ? BH + 0.6 : rng.range(-10.5, 19.5);
    const mx = (sx + ex) / 2 + rng.range(-5, 5), mz = (sz + ez) / 2 + rng.range(-5, 5);
    const raw = [];
    for (let k = 0; k <= 40; k++) { const u = k / 40, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u; raw.push([a * sx + b * mx + c * ex, a * sz + b * mz + c * ez]); }
    const sp = resample(raw, 0.5);
    if (sp.length < 20) continue;
    let cross = null, count = 0, bad = false;
    for (let i = 0; i < sp.length - 1 && !bad; i++) {
      for (let j = 0; j < poly.length - 1; j++) {
        const tt = segInter(sp[i], sp[i + 1], poly[j], poly[j + 1]);
        if (tt >= 0) {
          count++; if (count > 1) { bad = true; break; }
          const sa = Math.atan2(sp[i + 1][1] - sp[i][1], sp[i + 1][0] - sp[i][0]), ra = Math.atan2(poly[j + 1][1] - poly[j][1], poly[j + 1][0] - poly[j][0]);
          let rel = Math.abs(angDiff(sa, ra)); if (rel > HPI) rel = PI - rel;
          cross = { i, j, s: j * PATH_STEP, x: sp[i][0] + (sp[i + 1][0] - sp[i][0]) * tt, z: sp[i][1] + (sp[i + 1][1] - sp[i][1]) * tt, rel, ra };
        }
      }
    }
    if (bad || count !== 1) continue;
    if (cross.s < L * .22 || cross.s > L * .78) continue;
    if (ravine) {
      if (cross.rel < .65 || cross.rel > 1.05) continue;
      const byExit = [7, 8, 9, 10].some(k => polyMinDist(sp, ...poly[cross.j + k])[0] <= 2.3);
      if (!byExit) continue;
    } else {
      if (cross.rel < 1.12) continue;
      const a = poly[cross.j], b = poly[cross.j + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (poly.slice(cross.j - 11, cross.j + 12).some(([x, z]) =>
        Math.abs((x - a[0]) * (b[1] - a[1]) - (z - a[1]) * (b[0] - a[0])) > .44 * len)) continue;
    }
    const fenBank = fen ? findFenBank(road, sp, cross) : null;
    if (fen && !fenBank) continue;
    for (let i = 0; i < sp.length && !bad; i++) {
      const [x, z] = sp[i];
      if (Math.hypot(x - cross.x, z - cross.z) > (ravine ? 5.4 : 3.4) && polyMinDist(poly, x, z)[0] < 3.3) bad = true;
      if (Math.abs(x - kx) < 6.2 && z < GATE_Z + 2.4) bad = true;
      if (x < CAVE_X + 1.8) bad = true;
    }
    if (bad) continue;
    return { pts: sp, cross, src: [sx, sz], front, fenBank };
  }
  return null;
}

function choosePads(road, stream) {
  const { poly, L, kx } = road, cand = [];
  const off = ROAD_HALF + 2.0;
  for (let s = 7.5; s < L - 3.5; s += 0.9) {
    const i = Math.round(s / PATH_STEP), a = poly[Math.max(0, i - 2)], b = poly[Math.min(poly.length - 1, i + 2)];
    const tx = b[0] - a[0], tz = b[1] - a[1], tl = Math.hypot(tx, tz) || 1, nx = -tz / tl, nz = tx / tl;
    for (const side of [-1, 1]) {
      const x = poly[i][0] + nx * off * side, z = poly[i][1] + nz * off * side;
      if (Math.abs(x) > BH - 2.4 || Math.abs(z) > BH - 2.4 || x < CAVE_X + 3.4) continue;
      if (Math.abs(x - kx) < 6.4 && z < GATE_Z + 1.8) continue;
      if (z < GATE_Z - 1.2 || x + z < -32) continue;
      if (polyMinDist(poly, x, z)[0] < off - 0.25) continue;
      if (stream && polyMinDist(stream.pts, x, z)[0] < 2.9) continue;
      let cov = 0; for (let j = 0; j < poly.length; j++) if (dist2(x, z, poly[j][0], poly[j][1]) < 36) cov += PATH_STEP;
      cand.push({ x, z, s, side, cov });
    }
  }
  if (cand.length < 8) return null;
  cand.sort((p, q) => q.cov - p.cov);
  const pads = [], thirds = [0, 0, 0];
  const far = (c, dmin) => pads.every(p => dist2(p.x, p.z, c.x, c.z) > dmin * dmin);
  for (let pass = 0; pass < 2; pass++) for (let third = 0; third < 3; third++) {
    const c = cand.find(c => Math.min(2, Math.floor(c.s / L * 3)) === third && far(c, 4.6));
    if (c) { pads.push(c); thirds[third]++; }
  }
  for (const c of cand) { if (pads.length >= PAD_COUNT) break; if (far(c, 4.6)) pads.push(c); }
  if (pads.length !== PAD_COUNT || thirds.some(n => n < 2)) return null;
  // Test basic ranged coverage over the playable road, not the entrance and gate interiors.
  const covered = [0, 0, 0], total = [0, 0, 0];
  let gap = 0;
  for (let i = 0; i < poly.length; i++) {
    const s = i * PATH_STEP;
    if (s < 7.5 || s > L - 3.5) continue;
    const third = Math.min(2, Math.floor(s * 3 / L)), [x, z] = poly[i];
    total[third]++;
    if (pads.some(p => dist2(x, z, p.x, p.z) <= 6.2 ** 2)) { covered[third]++; gap = 0; }
    else if (++gap * PATH_STEP > 8) return null;
  }
  if (covered.some((n, i) => n / total[i] < .72)) return null;
  pads.sort((p, q) => p.s - q.s);
  return pads;
}

function chooseBranch(road, stream, pads) {
  const limit = Math.min(23, (stream?.cross.s ?? 40) - 8);
  for (let merge = Math.floor(limit / PATH_STEP); merge >= 17; merge -= 3) {
    const end = road.poly[merge], before = road.poly[merge - 1];
    const angle = Math.atan2(end[1] - before[1], end[0] - before[0]);
    const reach = Math.min(5, Math.max(1.6, (end[0] + BH) * .32));
    const approach = [end[0] - Math.cos(angle) * reach, end[1] - Math.sin(angle) * reach];
    for (const offset of [7, -7, 10, -10, 5.2, -5.2]) {
      const z = road.zc + offset;
      if (Math.abs(z) > BH - 3) continue;
      const start = [-BH + .55, z], lead = [start[0] + reach, z];
      const curve = [];
      for (let i = 0; i <= 60; i++) {
        const t = i / 60, u = 1 - t;
        curve.push(start.map((v, axis) => v * u ** 3 + 3 * lead[axis] * u * u * t +
          3 * approach[axis] * u * t * t + end[axis] * t ** 3));
      }
      const pts = resample(curve, PATH_STEP);
      const last = pts[pts.length - 1];
      if (dist2(...last, ...end) > .03 ** 2) pts.push(end.slice());
      else pts[pts.length - 1] = end.slice();
      const clear = pts.every(([x, z], i) => {
        if (Math.abs(x) >= BH || Math.abs(z) >= BH - 1.5) return false;
        if (pads.some(p => dist2(x, z, p.x, p.z) < 2.55 ** 2)) return false;
        if (stream && polyMinDist(stream.pts, x, z)[0] < 3.2) return false;
        const remaining = (pts.length - 1 - i) * PATH_STEP;
        return remaining < 4 || polyMinDist(road.poly, x, z)[0] > Math.min(2.45, remaining * .38);
      });
      if (clear) return { pts, mergeS: merge * PATH_STEP };
    }
  }
  return null;
}

function bagongLayout(seed, half) {
  const rng = makeRng(seed * 7919 + 13), zc = 20 + rng.range(-1.2, 1.2), kx = 15 + rng.range(-1.2, 1.2);
  const cave = { x: -half + 3.4, z: zc }, gate = { x: kx, z: -half + 8 };
  const pts = catmull([[-half + .4, zc], [cave.x + 3, zc], [-21, 26], [-8, 29], [8, 27],
    [23, 21], [28, 12], [27, 3], [26, -5], [28, -12], [27, -20], [21, -23], [kx + 1, -24.4], [kx, gate.z]], PATH_STEP);
  const L = (pts.length - 1) * PATH_STEP;
  const stream = catmull([[-half - 1, 2.8], [-23, 1.6], [-10, -.7], [4, -1.9], [18, -.6], [28, 1.1], [half + 1, 1.5]], .5);
  const crossing = path => {
    for (let j = 0; j < path.length - 1; j++) for (let i = 0; i < stream.length - 1; i++) {
      const t = segInter(path[j], path[j + 1], stream[i], stream[i + 1]);
      if (t >= 0) return { i, j, s: (j + t) * PATH_STEP, x: lerp(path[j][0], path[j + 1][0], t), z: lerp(path[j][1], path[j + 1][1], t) };
    }
  };
  const cross = crossing(pts);
  const west = catmull([[-half + .55, 8.1], [-27, 9], [-19, 9], [-14, 5], [-14, -6], [-8, -10],
    [0, -15], [1, -21], [4, -26.6], [kx - 5.5, -26.9]], PATH_STEP);
  const branch = { pts: west, cross: crossing(west) };
  const pads = [];
  for (const [lane, path, other] of [[0, pts, west], [1, west, pts]]) for (let i = 28; i < path.length - 17; i += 12) {
    const [x, z] = path[i], [ax, az] = path[i - 1], [bx, bz] = path[i + 1], len = Math.hypot(bx - ax, bz - az);
    for (const side of (pads.length % 2 ? [1, -1] : [-1, 1])) {
      const gx = x - (bz - az) / len * 3.55 * side, gz = z + (bx - ax) / len * 3.55 * side;
      if (Math.max(Math.abs(gx), Math.abs(gz)) > half - 2.4 || polyMinDist(stream, gx, gz)[0] < 4.5 || polyMinDist(other, gx, gz)[0] < 3.1 || polyMinDist(path, gx, gz)[0] < 2.8) continue;
      if (pads.some(p => dist2(gx, gz, p.x, p.z) < 4.6 ** 2)) continue;
      const cov = path.filter(p => dist2(gx, gz, ...p) < 36).length * PATH_STEP;
      pads.push({ x: gx, z: gz, s: i * PATH_STEP, side, cov, lane });
      break;
    }
  }
  return { seed, pts, L, cave, gate, kx, stream, cross, branch, pads };
}

function genLayout(seed, profile) {
  const battlefieldSalt = profile === 'huolu' ? 16061 : 0;
  const rng = makeRng(seed * 7919 + 13 + battlefieldSalt);
  const dryBattle = profile === 'yaoshan' || profile === 'huolu';
  for (let attempt = 0; attempt < 2500; attempt++) {
    const road = tryRoad(rng); if (!road) continue;
    if (profile === 'yaoshan' && !road.poly.some(([x, z], i) => i * PATH_STEP > 12 && x < 1 && z > 5)) continue;
    if (profile === 'huolu' && !road.way.slice(1, -2).some(([x, z], i) => {
      const [nx, nz] = road.way[i + 2];
      return Math.min(z, nz) > 1 && Math.hypot(nx - x, nz - z) >= 9.8;
    })) continue;
    const stream = dryBattle ? null : tryStream(rng, road, profile);
    if (!dryBattle && !stream) continue;
    const pads = choosePads(road, stream); if (!pads) continue;
    const branch = chooseBranch(road, stream, pads); if (!branch) continue;
    return {
      branch, seed, pts: road.poly, L: road.L, cave: { x: CAVE_X, z: road.zc }, gate: { x: road.kx, z: GATE_Z }, kx: road.kx,
      stream: stream?.pts ?? [], cross: stream?.cross ?? null, streamFront: stream?.front, fenBank: stream?.fenBank, pads, mirrored: false,
    };
  }
  return null;
}
