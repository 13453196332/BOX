
function buildReinforcementRoute(B) {
  const { pts, mergeS, cross } = B.lay.branch;
  const L = (pts.length - 1) * PATH_STEP;
  const path = { mergeS, startS: cross ? 0 : mergeS - L, L, independent: !!cross,
    n: pts.length, px: [], py: [], pz: [], tx: [], tz: [] };
  const road = new Soup(), rows = [], rng = makeRng(B.sd + 3902);
  const mergeY = B.py[Math.round(mergeS / PATH_STEP)];
  const water = cross ? B.swl[cross.i] : 0;
  const lo = cross ? cross.j - 17 : -2, hi = cross ? cross.j + 18 : -2;
  for (let i = 0; i < pts.length; i++) {
    const [x, z] = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz) || 1;
    const tx = dx / length, tz = dz / length;
    const t = smooth(0, 2, (pts.length - 1 - i) * PATH_STEP);
    path.px.push(x); path.pz.push(z);
    path.tx.push(tx); path.tz.push(tz);
    const ground = B.heightAt(x, z) + .06;
    const deck = cross && i >= lo && i <= hi;
    const y = cross ? lerp(ground, Math.max(ground, water + .85), smooth(5.1, 3.6, Math.abs(i - cross.j) * PATH_STEP)) : lerp(mergeY, ground, t);
    path.py.push(y);
    rows.push([-ROAD_HALF, 0, ROAD_HALF].map(w => {
      const xx = clamp(x - tz * w, -B.half + .05, B.half - .05), zz = z + tx * w;
      return [xx, deck ? y + .035 : B.heightAt(xx, zz) + .05 - (cross ? 0 : (1 - t) * .06), zz];
    }));
  }
  if (cross) {
    const deck = rows.slice(lo, hi + 1), terrain = B.heightAt;
    buildPlainBridge(B, deck, water);
    B.reinforcementBridge = { x: cross.x, y: path.py[cross.j], z: cross.z };
    B.heightAt = (x, z) => {
      const h = terrain(x, z);
      if (dist2(x, z, cross.x, cross.z) > 7 ** 2) return h;
      let best = Infinity, nearest = 0;
      for (let i = 0; i < deck.length; i++) {
        const [gx, , gz] = deck[i][1], d = dist2(x, z, gx, gz);
        if (d < best) { best = d; nearest = i; }
      }
      return Math.max(h, plainDeckHeight(deck, nearest, x, z));
    };
  }
  for (let i = 0; i + 1 < rows.length; i++) {
    if (i >= lo && i < hi) continue;
    for (let j = 0; j < 2; j++) {
      road.quad(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j],
        mixC(COL.road, COL.roadD, rng.range(.1, .32)), L_DIRT, .94);
    }
  }
  const [x, z] = pts[0], y = B.heightAt(x, z);
  B.structs.push({ soup: road, cx: x, cy: y, cz: z, kind: 'reinforcementRoad' });
  B.reinforcement = { x, y, z, path, warned: false };
  const mainRoad = B.dRoadAt;
  B.dRoadAt = (gx, gz) => Math.min(mainRoad(gx, gz), polyMinDist(pts, gx, gz)[0]);
}

function monsterPathAt(B, monster, out, s = monster.s) {
  const branch = monster.branch;
  return branch && (branch.independent || s < branch.mergeS) ? pathAt(branch, s - branch.startS, out) : pathAt(B, s, out);
}
