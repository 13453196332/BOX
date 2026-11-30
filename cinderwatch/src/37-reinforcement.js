
function buildReinforcementRoute(B) {
  const { pts, mergeS } = B.lay.branch;
  const path = { mergeS, startS: mergeS - (pts.length - 1) * PATH_STEP,
    n: pts.length, px: [], py: [], pz: [], tx: [], tz: [] };
  const road = new Soup(), rows = [], rng = makeRng(B.sd + 3902);
  const mergeY = B.py[Math.round(mergeS / PATH_STEP)];
  for (let i = 0; i < pts.length; i++) {
    const [x, z] = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz) || 1;
    const tx = dx / length, tz = dz / length;
    const t = smooth(0, 2, (pts.length - 1 - i) * PATH_STEP);
    path.px.push(x); path.pz.push(z);
    path.tx.push(tx); path.tz.push(tz);
    path.py.push(lerp(mergeY, B.heightAt(x, z) + .06, t));
    rows.push([-ROAD_HALF, 0, ROAD_HALF].map(w => {
      const xx = clamp(x - tz * w, -BH + .05, BH - .05), zz = z + tx * w;
      return [xx, B.heightAt(xx, zz) + .05 - (1 - t) * .06, zz];
    }));
  }
  for (let i = 0; i + 1 < rows.length; i++) {
    for (let j = 0; j < 2; j++) {
      road.quad(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j],
        mixC(COL.road, COL.roadD, rng.range(.1, .32)), L_DIRT, .94);
    }
  }
  const [x, z] = pts[0], gate = new Soup(), y = B.heightAt(x, z);
  for (const side of [-1, 1]) {
    const zz = z + side * 1.53, dy = B.heightAt(x + 1, zz) - y;
    gate.box(.65, .34, .65, 1, dy + .12, side * 1.53, COL.stone, { l: L_MASON });
    songFlag(gate, rng, 1, side * 1.53, 2.65, false, dy);
  }
  road.merge(gate, { p: [x, y, z] });
  B.structs.push({ soup: road, cx: x, cy: y, cz: z, kind: 'reinforcementRoad' });
  B.reinforcement = { x, y, z, path, warned: false };
  const mainRoad = B.dRoadAt;
  B.dRoadAt = (gx, gz) => Math.min(mainRoad(gx, gz), polyMinDist(pts, gx, gz)[0]);
}

function monsterPathAt(B, monster, out, s = monster.s) {
  const branch = monster.branch;
  return branch && s < branch.mergeS ? pathAt(branch, s - branch.startS, out) : pathAt(B, s, out);
}
