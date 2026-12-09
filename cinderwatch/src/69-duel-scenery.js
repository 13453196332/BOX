function dressDuelScenery(B) {
  const rng = makeRng(B.seed + 70231), { pads, sides } = B.duel;
  const reserved = [];
  function place(x, z, radius, build, options = {}) {
    if (Math.abs(x) + radius > B.half - 2 || Math.abs(z) + radius > B.halfZ - 2 ||
        B.dRoadAt(x, z) < 2.85 + radius ||
        pads.some(p => dist2(x, z, p.x, p.z) < (3.35 + radius) ** 2) ||
        sides.some(c => Math.abs(x - c.x) < 5.65 + radius && Math.abs(z - c.z) < 4.1 + radius) ||
        reserved.some(p => dist2(x, z, p.x, p.z) < (p.radius + radius) ** 2)) return false;
    const S = new Soup();
    build(S);
    B.put(S, x, z, options);
    reserved.push({ x, z, radius });
    return true;
  }

  const groves = [[-24, -27], [24, -19], [-25, 15], [24, 25], [-5, -20], [5, 20], [0, -3]];
  for (const [cx, cz] of groves) {
    let count = 0;
    for (let i = 0; i < 28 && count < 8; i++) {
      const x = cx + rng.range(-4.9, 4.9), z = cz + rng.range(-6.8, 6.8);
      const height = rng.range(2.6, Math.abs(cx) > 20 ? 5.4 : 4.3);
      const yaw = rng() * TAU;
      if (place(x, z, 1.18, S => PROP.pine(S, rng, height), { ry: yaw })) count++;
    }
  }

  for (const [cx, cz] of [[-25, -4], [25, 2], [-7, 8], [8, -10], [-4, 31], [4, -32]]) {
    for (let i = 0; i < 11; i++) {
      const x = cx + rng.range(-3.5, 3.5), z = cz + rng.range(-4.2, 4.2), size = rng.range(.42, 1.3);
      place(x, z, size, S => S.rock(size, 0, size * .12, 0, mulC(COL.stone, rng.range(.86, 1.19)), { sq: .56 }));
    }
  }

  for (const { side, z } of sides) for (const sign of [-1, 1]) {
    const color = C(side ? 0x49799b : 0xad5841);
    place(sign * 12.6, z + (side ? -1.4 : 1.4), 2.1, S => {
      PROP.crate(S, -.62, 0, .1, .9, rng, .12);
      PROP.crate(S, -.63, .9, .18, .56, rng, -.19);
      PROP.crate(S, .38, 0, .52, .73, rng, -.12);
      PROP.barrel(S, .64, 0, -.44, 1.22, rng);
      S.seg([-.8, -.15, -1], [-.8, 2.3, -1], .065, .04, COL.woodD, { n: 5, l: L_WOOD });
      S.box(1.06, .49, .035, -.27, 1.95, -1, color, { l: L_CLOTH });
    }, { ry: side ? PI : 0 });
  }

  for (const [cx, cz] of groves) for (let i = 0; i < 17; i++) {
    const x = cx + rng.range(-6.5, 6.5), z = cz + rng.range(-8.4, 8.4);
    const scale = rng.range(1.2, 2.45);
    place(x, z, .46, S => PROP.tuft(S, rng), { ao: null, s: scale });
  }
}
