
// Stone pitching on the channel side of the raised road. Ground the stones in
// the shoulder and let the ends sink back into the mud by the landing and fields.
function buildFenBank(B) {
  const bank = B.lay.fenBank;
  if (!bank) return;
  const { lo, hi, side } = bank;
  const rng = makeRng(B.seed * 1933 + 69);
  const width = (hi - lo) * PATH_STEP;
  const frame = {};
  const at = (s, off) => {
    pathAt(B, lo * PATH_STEP + s, frame);
    const x = frame.x - frame.tz * side * off, z = frame.z + frame.tx * side * off;
    return { x, z, y: B.heightAt(x, z), angle: -Math.atan2(frame.tz, frame.tx) };
  };
  const free = (p, r) => B.dRoadAt(p.x, p.z) >= ROAD_HALF + r &&
    B.dStrAt(p.x, p.z) > 1.18 + r &&
    B.pads.every(q => dist2(q.x, q.z, p.x, p.z) >= (1.58 + r) ** 2);
  const stone = () => mixC(mixC(COL.stoneD, COL.stoneL, rng.range(.27, .72)), COL.moss, rng.range(.10, .42));
  for (const course of [0, 1]) {
    let s = course ? .32 : .1;
    while (s < width - .22) {
      const run = Math.min(rng.range(.46, .73), width - s - .12);
      const mid = s + run * .5;
      const taper = smooth(.08, .85, mid) * smooth(width - .04, width - .95, mid);
      const p = at(mid, (course ? 1.64 : 1.89) + rng.range(-.06, .07));
      if (free(p, course ? .24 : .32)) {
        const crest = at(mid, ROAD_HALF + .14);
        const cap = lerp(p.y + .10, crest.y + (course ? .17 : -.07), taper);
        const bottom = course ? Math.min(p.y - .08, cap - .21) : Math.min(p.y - .21, cap - .24);
        const S = B.chunkAt(p.x, p.z).soup;
        S.box(run - .045, cap - bottom, course ? .35 : .47, p.x, (cap + bottom) * .5, p.z, stone(), {
          r: [rng.range(-.07, .07), p.angle + rng.range(-.13, .13), rng.range(-.09, .09)], l: L_ROCK, jit: .13,
        });
      }
      s += run;
    }
  }
  // Loose riprap breaks up the bottom course where it meets the wet bank.
  for (let s = .36; s < width; s += rng.range(.39, .84)) {
    const p = at(s, rng.range(2.00, 2.36)), r = rng.range(.13, .24);
    if (!free(p, r)) continue;
    B.chunkAt(p.x, p.z).soup.rock(r, p.x, p.y + r * .14, p.z, stone(), { sq: .68, d: 0 });
  }
}
