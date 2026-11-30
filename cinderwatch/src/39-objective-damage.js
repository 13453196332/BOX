
// Each objective keeps its foundations and sheds the named upper sections in order.
function addObjectiveDamage(B, x, z, profile, parts) {
  const y = B.heightAt(x, z), rng = makeRng(B.sd + 6127);
  const stone = profile === 'stone', silk = profile === 'flag' || profile === 'tent';
  const colors = stone ? [COL.stoneD, COL.stoneL] : [C(0x413027), C(0x997450)];
  const rubble = new Soup();
  for (let i = 0; i < (profile === 'flag' ? 15 : 26); i++) {
    const a = rng() * TAU, r = Math.sqrt(rng()) * (stone ? 2.2 : 1.9);
    const gx = x + Math.cos(a) * r, gz = z + Math.sin(a) * r;
    const gy = B.heightAt(gx, gz), size = rng.range(.11, .35);
    const color = mixC(...colors, rng());
    if (stone) rubble.rock(size, gx, gy + size * .36, gz, color, { d: 0, sq: .69 });
    else rubble.box(size * 2.8, size * .48, size * .72, gx, gy + size * .44, gz, color,
      { l: L_WOOD, r: [.16, a, rng.range(-.25, .25)] });
  }
  if (silk) {
    const length = profile === 'flag' ? 2.6 : 1.7;
    const cloth = C(profile === 'flag' ? 0x9b1e25 : 0x9c714e);
    rubble.box(length, .065, .73, x, y + .19, z + .72, cloth, { l: L_CLOTH, r: [.07, .29, -.06] });
    rubble.box(length * .93, .046, .075, x, y + .23, z + 1.02, C(0xc29b56), { l: L_CLOTH, r: [.07, .29, -.06] });
  }
  B.structs.push({ soup: rubble, cx: x, cy: y, cz: z, kind: 'objectiveRubble', hidden: true });
  B.objectiveDamage = { x, y, z, profile, stage: 0, time: 0, since: 0, parts };
}

function updateObjectiveDamage(B, dt, lives, maxLives, phase) {
  const damage = B.objectiveDamage;
  if (!damage || phase === 'rise' || phase === 'crumble') return;
  if (!damage.rubble) {
    const locate = kind => B.pieces.find(piece => piece.kind === kind).mesh;
    damage.rubble = locate('objectiveRubble');
    damage.parts.forEach(part => {
      part.mesh = locate(part.kind);
      part.origin = part.mesh.position.clone();
    });
  }
  const { x, y, z, profile } = damage;
  const remaining = lives / maxLives;
  const stage = phase === 'defeat' ? 4 : remaining <= .28 ? 3 : remaining <= .62 ? 2 : remaining < 1 ? 1 : 0;
  damage.time += dt;
  if (stage > damage.stage) {
    damage.stage = stage;
    damage.since = damage.time;
    const fall = stage === 4;
    fxDust(x, y + (fall ? 1.4 : 1.9), z, fall ? 21 : 6, fall ? 1.08 : .47, { speed: 2.3, up: 1.2 });
    fxEmbers(x, y + 1.55, z, fall ? 15 : 5, .32);
    FX.shake = Math.max(FX.shake, fall ? .67 : .11);
    if (fall) sfx('crumble', x, z, .72);
  }
  const age = damage.time - damage.since;
  damage.rubble.visible = damage.stage === 4 && age >= .8;
  for (const part of damage.parts) {
    if (damage.stage >= part.stage && part.started === undefined) part.started = damage.time;
    const { mesh, origin } = part;
    const mirror = B.mirrored ? -1 : 1;
    const looseness = part.stage === 4 && profile === 'flag' ? .10 : .043;
    if (part.started === undefined) {
      const tremor = Math.sin(age * 26) * Math.exp(-age * 9) * .08;
      mesh.rotation.z = mirror * (Math.max(0, damage.stage - 1) * looseness + (damage.stage ? tremor : 0));
      mesh.position.y = origin.y - (profile !== 'flag' && damage.stage >= 2 ? .09 : 0);
      continue;
    }
    const u = sat((damage.time - part.started - (part.delay || 0)) / part.duration);
    const fall = u * u;
    mesh.rotation.set(part.pitch * fall, .13 * fall * mirror, part.roll * fall * mirror);
    mesh.position.set(origin.x, origin.y - part.drop * fall, origin.z);
    if (u >= .78 && !part.landed) {
      part.landed = true;
      fxDust(origin.x, B.heightAt(origin.x, origin.z) + .27, origin.z, 12, .75, { speed: 3, up: 1.3, life: 1.2 });
      FX.shake = Math.max(FX.shake, .31);
    }
    if (u >= 1) mesh.visible = false;
  }
}
