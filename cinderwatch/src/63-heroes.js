
const HERO_INFO = {
  yue: { name: '岳飞', skill: '举旗集火', flag: '精忠报国', cooldown: 19, color: 0xa83b2e, role: 'heavy' },
  li: { name: '李彦仙', skill: '陕州坚守', flag: '中流砥柱', cooldown: 20, color: 0x365a77, role: 'armored' },
  zhang: { name: '张荣', skill: '缩头滩伏击', cooldown: 21, color: 0x387065, role: 'militia' },
};
const HERO = { level: 1, recruited: new Set(), units: {}, selected: null, aim: null, mark: null, kits: {}, note: '', noteUntil: 0 };
const HERO_ATTACK = {
  yue: { range: 1.95, damage: 18, duration: .64, recovery: .45 },
  zhang: { range: 6, damage: 15, duration: .75, recovery: .55, ranged: true },
};

function heroStation(B, s, side) {
  const p = pathAt(B, s, {}), x = p.x - p.tz * side, z = p.z + p.tx * side;
  return { x, z, y: B.heightAt(x, z), s, yaw: Math.atan2(-p.tx, -p.tz) };
}

function resetHeroes(B) {
  HERO.level = 1;
  HERO.recruited.clear();
  const ambushS = B.cross ? B.cross.j * PATH_STEP : B.L * .48;
  const stations = { yue: heroStation(B, B.L * .57, 1),
    li: heroStation(B, B.L - 10, 1.42), zhang: heroStation(B, ambushS, 2.85) };
  HERO.units = Object.fromEntries(Object.entries(stations).map(([id, station]) => [id, {
    ...station, id, station, songRole: HERO_INFO[id].role, scale: 1.14, cd: 0, active: 0,
    hp: 165, maxHp: 165, rad: .34, retreat: false, flash: 0, flinch: 0, atk: -1, mv: 0, ph: 0,
  }]));
  const li = HERO.units.li;
  Object.assign(li, heroStation(B, li.s, .15));
  li.post = { x: li.x, y: li.y, z: li.z, s: li.s, yaw: li.yaw };
  HERO.units.zhang.site = pathAt(B, ambushS, {});
  HERO.selected = HERO.aim = HERO.mark = null;
  HERO.noteUntil = 0;
}

function rallyHeroes() {
  for (const id of HERO.recruited) {
    const unit = HERO.units[id];
    if (!unit.retreat) continue;
    Object.assign(unit, unit.post || unit.station, { retreat: false, hp: unit.maxHp, flash: 0, flinch: 0, active: 0, hitIn: 0 });
  }
}

function retreatHero(unit) {
  Object.assign(unit, { hp: 0, retreat: true, active: 0, destination: null, attackTarget: null, atk: -1, draw: 0, mv: 0 });
  if (HERO.selected === unit.id) HERO.selected = null;
  if (HERO.aim === unit.id) HERO.aim = null;
  if (unit.id === 'yue') HERO.mark = null;
  fxDust(unit.x, unit.y, unit.z, 9, .62);
  heroNote(`${HERO_INFO[unit.id].name}重伤后撤 · 下波归队`);
}

function heroMeleeReach(monster, unit) {
  return !unit.retreat && Math.abs(monster.y - unit.y) < 1.15 &&
    dist2(monster.x, monster.z, unit.x, unit.z) < (monster.rad + unit.rad + .65) ** 2;
}

function heroNote(note) {
  HERO.note = note;
  HERO.noteUntil = G.t + 3;
  const status = document.getElementById('hero-status');
  if (status) status.textContent = note;
}

const heroAvailable = unit => unit && HERO.recruited.has(unit.id) && !unit.retreat && unit.cd <= 0 && G.phase === 'play' && !G.paused;
function useHero(id) {
  const unit = HERO.units[id];
  if (!heroAvailable(unit)) return false;
  UI.closeMenu();
  if (id === 'yue') {
    HERO.aim = HERO.aim === id ? null : id;
    heroNote(HERO.aim ? '点选敌军，让射程内的弩楼集火。' : '已取消选敌');
    return true;
  }
  HERO.aim = null;
  unit.cd = HERO_INFO[id].cooldown;
  unit.active = id === 'li' ? 7 : 8;
  if (id === 'zhang') unit.fleetAge = 0;
  heroNote(id === 'li' ? '陕州坚守 · 同时拦截四名敌军' : '缩头滩伏击 · 减速经过的敌军');
  sfx('horn', unit.x, unit.z, .75);
  return true;
}

function markHeroTarget(monster) {
  const yue = HERO.units.yue;
  if (!HERO.aim || !heroAvailable(yue) || !monster?.vis || monster.dead || monster.dying || monster.hp <= 0) return false;
  HERO.mark = { monster, end: G.t + 7 };
  HERO.aim = null;
  yue.cd = HERO_INFO.yue.cooldown;
  yue.active = 7;
  sfx('horn', yue.x, yue.z, .8);
  heroNote('精忠报国 · 弩楼已标记目标');
  return true;
}

function heroArcherTarget(tower, range) {
  const mark = HERO.mark, monster = mark?.monster;
  if (!monster || G.t >= mark.end || monster.dead || monster.hp <= 0 || monster.dying || !monster.vis) return null;
  return dist2(tower.x, tower.z, monster.x, monster.z) <= range ** 2 ? monster : null;
}

function heroArrowArmor(tower, monster, armor) {
  return tower?.kind === 'archer' && HERO.mark?.monster === monster && G.t < HERO.mark.end ? lerp(armor, 1, .48) : armor;
}

function updateHeroAttack(unit, attack, dt) {
  const inRange = monster => monster?.vis && !monster.dead && !monster.dying && monster.hp > 0 &&
    (attack.ranged || (!monster.fly && Math.abs(monster.y - unit.y) < 1.15)) &&
    dist2(unit.x, unit.z, monster.x, monster.z) <= attack.range ** 2;
  unit.attackWait = Math.max(0, (unit.attackWait || 0) - dt);
  if (unit.retreat) return;
  if (unit.atk < 0 && unit.attackWait <= 0) {
    let nearest = Infinity;
    for (const monster of G.mons) {
      if (!inRange(monster)) continue;
      const distance = dist2(unit.x, unit.z, monster.x, monster.z);
      if (distance >= nearest) continue;
      nearest = distance;
      unit.attackTarget = monster;
    }
    if (unit.attackTarget) unit.atk = 0;
  }
  if (unit.atk < 0) return;
  const target = unit.attackTarget;
  const dx = target.x - unit.x, dz = target.z - unit.z;
  unit.yaw = angDamp(unit.yaw, Math.atan2(dx, dz), 14, dt);
  const before = unit.atk;
  unit.atk += dt / attack.duration;
  if (attack.ranged) {
    unit.draw = unit.atk < .52 ? Math.min(1, unit.atk / .52) : 0;
    unit.pitch = -clamp(Math.atan2(target.y + target.hitH - unit.y - 1.2, Math.hypot(dx, dz)), -.55, .55);
  }
  if (before < .52 && unit.atk >= .52 && inRange(target)) {
    if (attack.ranged) {
      shootArrow(unit.x + Math.sin(unit.yaw) * .45, unit.y + 1.2, unit.z + Math.cos(unit.yaw) * .45, target, attack.damage, null);
      sfx('bow', unit.x, unit.z, .56);
    } else {
      strike(unit, target, attack.damage, true);
    }
  }
  if (unit.atk >= 1) {
    unit.atk = -1;
    unit.draw = 0;
    unit.attackTarget = null;
    unit.attackWait = attack.recovery;
  }
}

function orderHeroMove(unit, point) {
  if (dist2(unit.x, unit.z, point.x, point.z) < .05 ** 2) {
    unit.destination = null;
    unit.mv = 0;
    return;
  }
  const B = G.B;
  const s = pathNear(B, point.x, point.z, unit.s, B.n).s;
  unit.destination = { ...point, s, yaw: Math.atan2(point.x - unit.x, point.z - unit.z) };
  unit.atk = -1;
  unit.draw = 0;
  unit.attackTarget = null;
}

function updateHeroMove(unit, dt) {
  const destination = unit.destination;
  if (!destination || unit.retreat || dt <= 0) return;
  const dx = destination.x - unit.x, dz = destination.z - unit.z;
  const distance = Math.hypot(dx, dz), move = 4.4 * dt;
  if (distance <= move) {
    Object.assign(unit, destination);
    if (unit.id === 'li') unit.post = destination;
    unit.destination = null;
    unit.mv = 0;
    return;
  }
  unit.x += dx / distance * move;
  unit.z += dz / distance * move;
  unit.y = G.B.heightAt(unit.x, unit.z);
  unit.yaw = destination.yaw;
  unit.mv = 1;
  unit.ph += move * 6;
}

function updateHeroes(dt) {
  if (G.phase !== 'play') return;
  const { yue, li, zhang } = HERO.units;
  for (const unit of Object.values(HERO.units)) {
    unit.cd = Math.max(0, unit.cd - dt);
    unit.active = Math.max(0, unit.active - dt);
    unit.flash = Math.max(0, unit.flash - dt * 4);
    unit.flinch = Math.max(0, unit.flinch - dt * 4.5);
  }
  updateHeroMove(yue, dt);
  updateHeroMove(li, dt);
  updateHeroMove(zhang, dt);
  if (HERO.recruited.has('yue') && !yue.destination) updateHeroAttack(yue, HERO_ATTACK.yue, dt);
  if (HERO.recruited.has('zhang') && !zhang.destination) updateHeroAttack(zhang, HERO_ATTACK.zhang, dt);
  for (const monster of G.mons) monster.heroBlock = false;
  if (HERO.recruited.has('li') && !li.retreat && !li.destination) {
    const limit = li.active > 0 ? 4 : 1;
    const threats = G.mons.filter(m => !m.dead && !m.dying && !m.fly && m.vis && m.hp > 0 &&
      (m.branch?.independent || (!m.branch && Math.abs(m.s - li.s) < 1.55)) && dist2(m.x, m.z, li.x, li.z) < 2.15 ** 2)
      .sort((a, b) => b.prog - a.prog).slice(0, limit);
    for (const m of threats) {
      m.heroBlock = true;
      li.hp -= m.def.dmg * (m.def.boss ? 1.05 : .85) * dt;
    }
    if (threats.length) {
      const target = threats[0];
      li.yaw = angDamp(li.yaw, Math.atan2(target.x - li.x, target.z - li.z), 8, dt);
      li.flash = .32;
      li.ph = (li.ph + dt * 5) % TAU;
      li.atk = (li.atk < 0 ? 0 : li.atk + dt * 1.5) % 1;
      li.hitIn = (li.hitIn || 0) - dt;
      if (li.hitIn <= 0) { li.hitIn = .85; hitMonster(target, li.active > 0 ? 18 : 12, 'sword', 0, 0, null); }
      if (li.hp <= 0) {
        retreatHero(li);
        for (const m of threats) m.heroBlock = false;
      }
    } else li.atk = -1;
  }
  if (zhang.active > 0) {
    zhang.fleetAge += dt;
    const site = zhang.site;
    for (const m of G.mons) {
      if (!m.dead && !m.fly && m.vis && dist2(site.x, site.z, m.x, m.z) < 4.4 ** 2) {
        if (m.slowF < .58) m.slowF = .58;
        m.slowT = Math.max(m.slowT, 1.05);
      }
    }
  }
}

function heroKit(id) {
  if (HERO.kits[id]) return HERO.kits[id];
  const info = HERO_INFO[id];
  const standard = new PartBatch(S => {
    S.seg([0, 0, 0], [0, 2.74, 0], .037, .025, COL.woodL, { n: 6, l: L_WOOD });
    S.ico(.086, 0, 2.72, 0, COL.gold, { d: 0, l: L_METAL });
    clothPanel(S, { x0: .04, x1: .82, yTop: 2.56, len: 1.02, z: 0, col: C(info.color), col2: COL.gold, nx: 5, ny: 4, rag: .26, sway: .73, rng: makeRng(info.color) });
  }, 1, { rad: 1.2 });
  HERO.kits[id] = standard;
  return standard;
}

function drawHeroes() {
  for (const unit of Object.values(HERO.units)) {
    if (!HERO.recruited.has(unit.id) || unit.retreat) continue;
    unit.bow = unit.id === 'zhang';
    unit.weapon = unit.bow ? null : KIT.item.blade;
    unit.shield = unit.id === 'li' ? KIT.item.shieldH : null;
    unit.tint = unit.id === 'li' ? [.82, 1, 1.2] : unit.id === 'zhang' ? [.84, 1.13, .97] : [1.16, .86, .76];
    rigDefender(unit);
    const shift = unit.id === 'yue' && unit.active > 0 ? .35 : 0;
    heroKit(unit.id).put(xf(_M[24], null, unit.x - .75, unit.y + shift, unit.z + .37, 0, unit.yaw - .7, 0));
    G.hbars.push({ x: unit.x, y: unit.y + 2.34, z: unit.z, f: unit.hp / unit.maxHp, man: true, name: HERO_INFO[unit.id].name, hero: true });
    if (unit.id === 'li' && unit.active > 0) FX.add.push(unit.x, unit.y + .08, unit.z, 4.7, 4.7, 0, 0, .7, 1.7, 2.1, .75, 4, 0, .52, 1);
  }
  const marked = HERO.mark;
  if (marked && G.t < marked.end && !marked.monster.dead && !marked.monster.dying) {
    const m = marked.monster;
    FX.add.push(m.x, m.y + .12, m.z, 3.5, 3.5, 0, 0, 3.1, 1.8, .42, .9, 4, 0, .53, 1);
  }
  const zhang = HERO.units.zhang;
  if (zhang?.active > 0) drawZhangAmbush(zhang);
}

let zhangBoat;
function drawZhangAmbush(zhang) {
  const B = G.B, { site, fleetAge } = zhang;
  const wave = .6 + .25 * Math.sin(fleetAge * 5);
  FX.add.push(site.x, site.y + .1, site.z, 8.5, 8.5, 0, 0, .45, 1.85, 1.75, wave, 4, 0, .51, 1);
  if (!(B.ford || B.bio.standard) || !B.cross || !B.SP.length) {
    if (Math.floor(fleetAge * 7) !== Math.floor((fleetAge - .016) * 7)) fxDust(site.x, site.y + .18, site.z, 2, .56);
    return;
  }
  if (!zhangBoat) zhangBoat = new PartBatch(S => {
    S.box(.68, .24, 1.38, 0, .12, 0, C(0x533425), { l: L_WOOD });
    for (const sign of [-1, 1]) {
      S.seg([-.35, .21, sign * .63], [0, .33, sign * 1.04], .076, .058, COL.woodL, { n: 5, l: L_WOOD });
      S.seg([.35, .21, sign * .63], [0, .33, sign * 1.04], .076, .058, COL.woodL, { n: 5, l: L_WOOD });
    }
    S.box(.67, .07, .19, 0, .25, 0, COL.woodL, { l: L_WOOD });
    S.seg([-.77, .08, -.34], [.19, .36, .34], .032, .027, COL.woodL, { n: 4, l: L_WOOD });
  }, 2, { rad: 1.22 });
  for (let i = 0; i < 2; i++) {
    const start = clamp(B.cross.i - 9 + i * 3, 0, B.SP.length - 3);
    const end = clamp(B.cross.i + 2 + i * 3, start + 1, B.SP.length - 1);
    const u = lerp(start, end, easeOut(sat((fleetAge - i * .58) / 3.3)));
    const index = Math.min(end - 1, Math.floor(u)), t = u - index;
    const a = B.SP[index], b = B.SP[index + 1];
    const yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
    const x = lerp(a[0], b[0], t), z = lerp(a[1], b[1], t), y = lerp(B.swl[index], B.swl[index + 1], t) + .07;
    zhangBoat.put(xf(_M[24], null, x, y + .035 * Math.sin(fleetAge * 4 + i), z, .065 * Math.sin(fleetAge * 4), yaw, .07 * Math.cos(fleetAge * 3)));
  }
}

const HQ_UPGRADES = [0, 100, 160];
function upgradeHeadquarters() {
  if (G.phase !== 'play' || G.paused || G.B.hqBuild || HERO.level >= 3) return false;
  const cost = HQ_UPGRADES[HERO.level];
  if (G.gold < cost) return false;
  G.gold -= cost;
  HERO.level++;
  const maxLives = HQ_HEALTH[HERO.level];
  G.lives += maxLives - G.maxLives;
  G.maxLives = maxLives;
  G.B.hqBuild = { start: G.t, last: 0 };
  const { base, wings } = headquartersPlan(G.B);
  for (const wing of wings) fxDust(wing.x, wing.y + .1, wing.z, 7, .68, { speed: 1.5 });
  sfx('hammer', base.x, base.z, .9);
  return true;
}

function recruitHero(id) {
  if (G.phase !== 'play' || G.paused || !HERO_INFO[id] || HERO.recruited.has(id) || HERO.recruited.size >= HERO.level) return false;
  HERO.recruited.add(id);
  heroNote(`${HERO_INFO[id].name}已入阵`);
  return true;
}
