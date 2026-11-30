// 完颜娄室：鸣镝点塔和两轮轻骑增援。
const LOUSHI_AIM = 2.65, LOUSHI_STUN = 4.5;
const LOUSHI_REINFORCEMENTS = [3.8, 10.5];

function initLoushi() {
  return { readyIn: 1.1, age: 0, wave: 0, target: null, drawTime: 0, damage: 0,
    recover: 0, shot: null, locked: false, pose: 0, pitch: 0, muzzle: null };
}

function loushiTowerHeight(tower) { return tower.y + (tower.mounts?.top ?? 2.4); }

function loushiTarget(m) {
  let target = null, best = Infinity;
  for (const tower of G.towers) {
    if (!tower.alive || tower.kind !== 'archer' || tower.state !== 'active' || tower.stun > 0) continue;
    const d = dist2(m.x, m.z, tower.x, tower.z);
    if (d < best && d <= (tower.range + .18) ** 2) { target = tower; best = d; }
  }
  return target;
}

function loushiReinforce(m, wave) {
  const B = G.B, branch = B.reinforcement?.path, n = wave ? 6 : 4;
  const hpMul = (m.maxHp / m.def.hp) * 1.08;
  const touched = new Set();
  for (let i = 0; i < n; i++) {
    const entry = branch ? (i + wave) % 2 : 0;
    const rank = Math.floor(i / (branch ? 2 : 1));
    const s = (entry ? branch.startS : Math.max(.35, B.cave.s)) + .55 + rank * .82;
    spawnMonster('rat', { entry, s, lat: rank % 2 ? -.58 : .58, hpMul });
    touched.add(entry);
  }
  for (const entry of touched) {
    const start = entry ? B.reinforcement : B.cave;
    sfx('horn', start.x, start.z, .85);
    fxDust(start.x, start.y + .06, start.z, 7, .95, { speed: 2.1 });
  }
}

function interruptLoushi(m, dmg) {
  const a = m.loushi;
  if (!a?.target || (a.damage += dmg) < clamp(m.maxHp * .055, 45, 125)) return;
  a.target = null;
  a.recover = .75;
  a.readyIn = 4.4;
  m.flinch = 1;
  sfx('clash', m.x, m.z, 1);
  fxSparks(m.x, m.y + m.hitH, m.z, 12, 3.7, 3, 1.9, .65, { size: .078 });
}

function updateLoushi(m, dt) {
  const a = m.loushi;
  if (!m.vis || G.phase !== 'play') {
    a.target = a.shot = null;
    a.locked = false;
    a.pose = damp(a.pose, 0, 11, dt);
    return false;
  }
  a.age += dt;
  const nextWave = LOUSHI_REINFORCEMENTS[a.wave];
  if (nextWave !== undefined && a.age >= nextWave && G.mons.length <= 78) loushiReinforce(m, a.wave++);
  if (a.shot) {
    const shot = a.shot;
    shot.elapsed += dt;
    if (shot.elapsed >= shot.duration) {
      a.shot = null;
      if (shot.tower.alive) {
        shot.tower.stun = Math.max(shot.tower.stun || 0, LOUSHI_STUN);
        sfx('clash', shot.x, shot.z, .95);
        fxSparks(shot.x, shot.y, shot.z, 15, 4.8, 4, .75, .28, { size: .075 });
        fxTimed(5, shot.x, shot.y, shot.z, 2.2, 2.2, 3.4, .38, .16, .95, .35);
        fxDust(shot.x, shot.y, shot.z, 5, .55, { speed: 1.7 });
      }
    }
  }
  if (a.target && !a.target.alive) {
    a.target = null;
    a.recover = .35;
    a.readyIn = 1.2;
  }
  if (a.target) {
    const tower = a.target;
    a.drawTime += dt;
    a.pose = sat(a.drawTime / .42);
    a.pitch = Math.atan2(loushiTowerHeight(tower) - (m.y + m.hitH), Math.hypot(tower.x - m.x, tower.z - m.z));
    if (a.drawTime >= LOUSHI_AIM) {
      const muzzle = a.muzzle ?? { x: m.x, y: m.y + m.hitH, z: m.z };
      const x = tower.x, y = loushiTowerHeight(tower), z = tower.z;
      const duration = clamp(Math.hypot(x - muzzle.x, z - muzzle.z) / 19, .2, .5);
      a.shot = { tower, x, y, z, muzzle, elapsed: 0, duration };
      a.target = null;
      a.recover = Math.max(.55, duration);
      a.readyIn = 5.5;
      sfx('bow', m.x, m.z, 1.25);
    }
  } else if (a.recover > 0) {
    a.recover -= dt;
    a.pose = damp(a.pose, 0, 11, dt);
  } else {
    a.pose = 0;
    a.readyIn -= dt;
    if (a.readyIn <= 0) {
      a.target = loushiTarget(m);
      if (a.target) {
        a.drawTime = a.damage = 0;
        m.atk = -1;
        sfx('horn', m.x, m.z, .62, .16);
      } else a.readyIn = .22;
    }
  }
  a.locked = !!a.target || a.recover > 0;
  if (a.locked) {
    m.ks = m.kl = m.vf = m.spdNow = 0;
    m.mv = damp(m.mv, 0, 15, dt);
  }
  return a.locked;
}

function drawLoushiEffects(m) {
  const a = m.loushi;
  if (!a || m.hp <= 0 || G.phase !== 'play') return;
  const tower = a.target || a.shot?.tower;
  if (tower?.alive) {
    const pulse = .5 + .5 * Math.sin(G.t * 13), y = loushiTowerHeight(tower) + .62, r = .52;
    const age = sat(a.drawTime / LOUSHI_AIM), angle = G.t * .75;
    const cos = Math.cos(CAM.yaw), sin = Math.sin(CAM.yaw);
    // Four red brackets around the roof stay readable as the camera turns.
    for (let i = 0; i < 4; i++) {
      const t = i * HPI + angle, p = t + .24, q = t + 1.06;
      FX.segs.push(tower.x + r * cos * Math.cos(p), y + r * Math.sin(p), tower.z - r * sin * Math.cos(p), .053,
        tower.x + r * cos * Math.cos(q), y + r * Math.sin(q), tower.z - r * sin * Math.cos(q), .053,
        3.1, .13, .085, .8 + .18 * pulse);
    }
    FX.add.push(tower.x, y, tower.z, 1.55, 1.55, 0, 0, 2.7, .1, .065, .59 + age * .28, 0, 0, 0, 0);
    FX.add.push(tower.x, tower.y + .08, tower.z, 4.7, 4.7, 0, 0, 2.6, .13, .075, .85, 4, 0, .48 + pulse * .06, 1);
  }
  const shot = a.shot;
  if (!shot) return;
  const at = f => {
    const p = sat(f), o = shot.muzzle;
    return [lerp(o.x, shot.x, p), lerp(o.y, shot.y, p) + .86 * p * (1 - p), lerp(o.z, shot.z, p)];
  };
  const u = shot.elapsed / shot.duration;
  const [x, y, z] = at(u), [px, py, pz] = at(u - .21);
  const dx = shot.x - shot.muzzle.x, dy = shot.y - shot.muzzle.y + .86 * (1 - 2 * u), dz = shot.z - shot.muzzle.z;
  const facing = xf(_M[22], null, x, y, z, 0, Math.atan2(dx, dz), 0, 1.35, 1.35, 1.35);
  KIT.arrow.put(xf(_M[23], facing, 0, 0, 0, -Math.atan2(dy, Math.hypot(dx, dz)), 0, 0));
  FX.segs.push(px, py, pz, .023, x, y, z, .077, 3.8, .33, .17, .9);
}
