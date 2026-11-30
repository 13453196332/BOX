
function makeAshenFord({ px, py, pz, SP, swl, cross, dRoadAt, streamIndexAt, dStrAt }) {
  const distance = (x, z) => Math.hypot(x - cross.x, z - cross.z);
  const depth = .14;
  // Project onto the nearest stream segment so the bed and water share the same grade.
  const waterAt = (x, z) => {
    const i = streamIndexAt(x, z);
    let best = Infinity, y = swl[i];
    for (let j = Math.max(0, i - 1); j < Math.min(i + 1, SP.length - 1); j++) {
      const [ax, az] = SP[j], [bx, bz] = SP[j + 1], dx = bx - ax, dz = bz - az;
      const t = sat(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1));
      const d = dist2(x, z, ax + dx * t, az + dz * t);
      if (d < best) { best = d; y = lerp(swl[j], swl[j + 1], t); }
    }
    return y;
  };
  const taper = (r, ds) => smooth(4.15, 3.2, r) * smooth(2.85, 1.43, ds);
  const profile = (y, x, z, ds, w) => w ? lerp(y, waterAt(x, z) + lerp(-depth, .10, smooth(.73, 1.47, ds)), w) : y;
  for (let i = 0; i < py.length; i++) {
    const x = px[i], z = pz[i], r = distance(x, z);
    if (r < 4.15) { const ds = dStrAt(x, z); py[i] = profile(py[i], x, z, ds, taper(r, ds)); }
  }
  return {
    depth, waterAt,
    floor(y, x, z) {
      const r = distance(x, z);
      if (r >= 4.15) return y;
      const ds = dStrAt(x, z), w = taper(r, ds) * smooth(2.65, 1.67, dRoadAt(x, z));
      return profile(y, x, z, ds, w);
    },
    roadY(y, x, z, hAt) {
      const r = distance(x, z);
      if (r >= 4.15) return y;
      const w = taper(r, dStrAt(x, z));
      return w ? lerp(y, hAt(x, z) + .025, w) : y;
    },
    width(i, w) {
      return lerp(w, 1.02, smooth(2.9, 1.25, Math.abs(i - cross.i - .5) * .5));
    },
  };
}

function dressAshenFord(B, ford) {
  const { x, z } = B.cross;
  B.bridge = B.ford = { x, y: B.heightAt(x, z), z, depth: ford.depth };
  const stones = makeRng(B.seed * 4093 + 317);
  const [ax, az] = B.SP[B.cross.i], [bx, bz] = B.SP[B.cross.i + 1];
  const d = Math.hypot(bx - ax, bz - az) || 1, tx = (bx - ax) / d, tz = (bz - az) / d;
  for (const side of [-1, 1]) for (let k = 0; k < 12; k++) {
    const along = side * stones.range(1.37, 2.31), off = stones.range(-1.43, 1.43);
    const gx = x + tx * along - tz * off, gz = z + tz * along + tx * off;
    if (B.dRoadAt(gx, gz) < 1.34) continue;
    const ds = B.dStrAt(gx, gz), r = stones.range(.08, .245), wet = ds < 1.06;
    const gy = wet ? ford.waterAt(gx, gz) - r * .26 : B.heightAt(gx, gz) + r * .03;
    const col = mixC(COL.stone, COL.stoneL, stones.range(.24, .77));
    B.chunkAt(gx, gz).soup.rock(r, gx, gy, gz, col, { sq: .48, d: 0, r: [.06, stones() * TAU, -.08] });
  }
}
