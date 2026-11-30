const OFFICER_BASE = {
  officer: true, boss: true, death: 'soldier', blade: true, cat: 'armor',
  spd: 1.05, rad: .48, mass: 15, bounty: 100, lives: 3,
  hitH: 1.2, top: 2.35, scale: 1.45, dmg: 19, atkT: 1.4,
};

Object.assign(SONG_MON, {
  mawu: { ...OFFICER_BASE, name: '耶律马五', hp: 425, spd: 1.36, armor: .8, rig: 'jinIron', hitH: 1.4, top: 2.25, scale: 1.42,
    tip: '生命减半时蓄势冲锋，拒马仍能拖慢他。' },
  salihe: { ...OFFICER_BASE, name: '完颜撒离喝', hp: 505, armor: .78, dmg: 22, tint: [1.15, .96, .81],
    tip: '接近第一座哨所时蓄力击退附近堵路步卒，集中火力可打断。' },
  hanchang: { ...OFFICER_BASE, name: '韩常', hp: 545, spd: .95, tint: [.84, 1.03, 1.15],
    tip: '两名持盾护卫掩护他抵挡箭矢，投石可同时打击三人。' },
  huonu: { ...OFFICER_BASE, name: '完颜活女', hp: 595, armor: .88, tint: [.97, 1.15, .91],
    tip: '濒危时为身后部队举盾，自身随后推进，短时间内承受更多伤害。' },
  puluhun: { ...OFFICER_BASE, name: '蒲卢浑', hp: 510, armor: .84, tint: [.94, 1.09, 1.19],
    tip: '率部从河岸登陆，留意渡口旁的来路。' },
});

const OFFICER_WINDUP = { mawu: 1, salihe: 1.4, huonu: 1.1 };
const OFFICER_SHOVE = 2.55, OFFICER_VULNERABLE = 4.2;
const _officerPath = {};

function initOfficer(m) {
  if (!m.def.officer) return null;
  const a = { phase: 'ready', left: 0, locked: false };
  if (m.type === 'hanchang') {
    const entry = m.branch ? 1 : 0, hpMul = (m.maxHp / m.def.hp) * 1.25;
    a.escorts = [-1, 1].map(side => {
      const lat = clamp(m.lat, -.27, .27) + side * .72;
      const q = spawnMonster('knight', { entry, s: m.s + .82, lat, hpMul });
      q.officerEscort = { leader: m, side };
      return q;
    });
  }
  return a;
}

function officerSalihePost(m) {
  // Compare each post with its on-road rally point, not with the tower body.
  let first = null, firstS = Infinity;
  for (const t of G.towers) {
    if (!t.alive || t.kind !== 'guard' || t.state !== 'active' || !t.pad) continue;
    const s = t.pad.s;
    if (s < m.s - 1.3 || s > m.s + 2.35 || s >= firstS || (m.branch && s < m.branch.mergeS - 1.3)) continue;
    const rally = pathAt(G.B, s, _officerPath);
    if (dist2(m.x, m.z, rally.x, rally.z) > 2.35 ** 2) continue;
    first = t; firstS = s;
  }
  return first;
}

function officerSaliheShove(m, post) {
  const B = G.B, p = monsterPathAt(B, m, _officerPath);
  fxTimed(4, m.x, m.y + .08, m.z, OFFICER_SHOVE * 2, OFFICER_SHOVE * 2, 3, .7, .22, .86, .48, { ground: true });
  fxDust(m.x, m.y + .12, m.z, 12, 1.35, { speed: 3, a: .55 });
  sfx('bossStep', m.x, m.z, .95);
  FX.shake = Math.min(1.15, FX.shake + .5);
  for (const f of G.men) {
    if (f.dead || f.gone || (f !== m.foe && !f.target && (f.tower !== post || !f.onRoad || f.state === 'march'))) continue;
    const dx = f.x - m.x, dz = f.z - m.z, d = Math.hypot(dx, dz);
    if (d > OFFICER_SHOVE) continue;
    if (f.target) {
      if (f.target.foe === f) f.target.foe = null;
      f.target.men = Math.max(0, f.target.men - 1);
      f.target = null;
    }
    if (m.foe === f) m.foe = null;
    const push = Math.max(1.05, OFFICER_SHOVE + .38 - d);
    f.x += (d > .01 ? dx / d : p.tx) * push;
    f.z += (d > .01 ? dz / d : p.tz) * push;
    const q = pathNear(B, f.x, f.z, f.s, 20);
    f.s = q.s; f.lat = q.lat; f.onRoad = Math.abs(q.lat) < ROAD_HALF + .3;
    f.y = f.onRoad ? B.py[q.i] + .03 : B.heightAt(f.x, f.z);
    f.atk = -1; f.cd = Math.max(f.cd, .65); f.flinch = 1;
    fxDust(f.x, f.y + .12, f.z, 4, .53, { speed: 1.8 });
  }
}

function officerRearSquad(m) {
  for (const q of G.mons) {
    if (q === m || q.def.boss || q.fly || q.dead || q.hp <= 0 || q.s >= m.s - .15 || m.s - q.s > 4.5) continue;
    if (dist2(m.x, m.z, q.x, q.z) > 4.5 ** 2) continue;
    q.officerShield = m;
  }
}

function officerBegin(m) {
  const a = m.officer;
  a.phase = 'windup'; a.left = OFFICER_WINDUP[m.type]; a.damage = 0;
  m.atk = -1;
  sfx('horn', m.x, m.z, .78);
}

function updateOfficer(m, dt) {
  const e = m.officerEscort;
  if (e) {
    if (e.leader.dead || e.leader.hp <= 0) m.officerEscort = null;
    else {
      const side = e.side * .73, maxLat = ROAD_HALF + .04 - m.rad * .7;
      m.home = clamp(e.leader.lat + side, -maxLat, maxLat);
      if (!m.foe) m.lane = m.home;
    }
  }
  const a = m.officer;
  if (!a || !m.vis || m.hp <= 0 || G.phase !== 'play') return false;
  if (a.phase === 'ready') {
    if (m.type === 'mawu' && m.hp <= m.maxHp * .5) officerBegin(m);
    else if (m.type === 'salihe' && (a.post = officerSalihePost(m))) officerBegin(m);
    else if (m.type === 'huonu' && m.hp <= m.maxHp * .36) {
      officerRearSquad(m);
      officerBegin(m);
    }
  } else if (a.phase === 'windup') {
    if (m.type === 'salihe' && !a.post.alive) {
      a.phase = 'ready'; a.post = null;
    } else if ((a.left -= dt) <= 0) {
      if (m.type === 'mawu') {
        a.phase = 'sprint';
        sfx('roar', m.x, m.z, .85);
        fxDust(m.x, m.y + .13, m.z, 13, 1.1, { speed: 3 });
      } else if (m.type === 'salihe') {
        a.phase = 'spent';
        officerSaliheShove(m, a.post); a.post = null;
      } else {
        a.phase = 'exposed'; a.left = OFFICER_VULNERABLE;
        fxSparks(m.x, m.y + m.hitH, m.z, 12, 3, 3.2, 1.1, .38, { size: .055 });
      }
    }
  } else if (a.phase === 'exposed' && (a.left -= dt) <= 0) a.phase = 'spent';
  a.locked = a.phase === 'windup';
  if (a.locked) {
    m.ks = m.kl = m.vf = 0;
    m.mv = damp(m.mv, 0, 14, dt);
  }
  return a.locked;
}

function officerSpeed(m) {
  const e = m.officerEscort;
  if (e && e.leader.hp > 0 && !e.leader.dead) {
    const want = (e.leader.vf || 0) + (e.leader.s + .82 - m.s) * 2.6;
    return clamp(want / (m.def.spd * m.spdMul), 0, 1.65);
  }
  if (m.officer?.phase === 'sprint') return 1.95;
  if (m.officer?.phase === 'exposed') return 1.25;
  return 1;
}

function officerShielded(m) {
  const source = m.officerShield;
  if (!source) return false;
  if (!source.dead && source.hp > 0 && source.officer?.phase === 'windup') return true;
  m.officerShield = null;
  return false;
}

function officerEscorted(a) { return a?.escorts?.every(q => !q.dead && q.hp > 0); }

function officerDamage(m, dmg, kind) {
  if (officerShielded(m)) dmg *= .45;
  const a = m.officer;
  if (a?.phase === 'exposed') dmg *= 1.55;
  if (kind === 'arrow' && officerEscorted(a)) dmg *= .42;
  return dmg;
}

function officerHit(m, dmg) {
  const a = m.officer;
  if (dmg <= 0 || m.type !== 'salihe' || a?.phase !== 'windup') return;
  if ((a.damage += dmg) < Math.max(24, m.maxHp * .055)) return;
  a.phase = 'spent'; a.locked = false; a.post = null;
  m.flinch = 1;
  sfx('clash', m.x, m.z, .95);
  fxSparks(m.x, m.y + m.hitH, m.z, 12, 3.5, 3, 1.9, .65, { size: .07 });
}

function officerRing(x, y, z, size, r, g, b, alpha, width = .07) {
  FX.add.push(x, y + .08, z, size, size, 0, 0, r, g, b, alpha, 4, 0, width, 1);
}

function drawOfficer(m) {
  if (m.dead || m.hp <= 0 || !m.vis) return;
  const a = m.officer, shielded = officerShielded(m);
  if (!a && !shielded) return;
  const pulse = .5 + .5 * Math.sin(G.t * 13);
  if (shielded) officerRing(m.x, m.y, m.z, 1.35, .42, 1.65, 2.5, .52 + .22 * pulse);
  if (a?.phase === 'windup') {
    const f = 1 - a.left / OFFICER_WINDUP[m.type];
    const size = m.type === 'salihe' ? OFFICER_SHOVE * 2 : 2.65;
    const [r, g, b] = m.type === 'huonu' ? [.35, 1.7, 2.5] : [3.1, .58, .22];
    officerRing(m.x, m.y, m.z, size, r, g, b, .56 + .34 * pulse);
    officerRing(m.x, m.y, m.z, lerp(.7, size, f), r, g, b, .72, .035);
    if (a.post) officerRing(a.post.x, a.post.y, a.post.z, 2.55, 3.1, .58, .22, .5 + .28 * pulse);
  } else if (a?.phase === 'sprint' || a?.phase === 'exposed') {
    officerRing(m.x, m.y, m.z, a.phase === 'sprint' ? 2 : 2.6, 3.2, a.phase === 'sprint' ? .64 : 1.05, .24, .45 + .23 * pulse);
  }
  if (officerEscorted(a)) for (const q of a.escorts) {
    if (!q.vis) continue;
    FX.segs.push(m.x, m.y + m.hitH, m.z, .025, q.x, q.y + q.hitH, q.z, .045, .48, 1.38, 2.3, .38 + .16 * pulse);
  }
}
