const DUEL_CAMP_HP = 360;
const DUEL_BUILDINGS = {
  archer: { name: '弩楼', cost: 85, hp: 105, range: 6.8, icon: 'archer', description: '攻击附近的敌军。' },
  barracks: { name: '哨所', cost: 110, hp: 125, range: 0, icon: 'helm', description: '每 8 秒派出援兵。' },
};
const DUEL_UPGRADES = {
  archer: { cost: [75, 115], hp: [105, 145, 195], range: [6.8, 7.6, 8.4], damage: [11, 16, 22] },
  barracks: { cost: [90, 130], hp: [125, 170, 225], interval: [8, 6.5, 5] },
  camp: { cost: [150, 220], hp: [360, 460, 580], bonus: [0, .06, .12] },
};
const DUEL_TROOPS = {
  infantry: { name: '步兵', hp: 40, dmg: 7, speed: 3.35, scale: .93, songRole: 'militia', jinType: 'skel' },
  heavy: { name: '重步兵', hp: 68, dmg: 9, speed: 2.8, scale: 1.06, songRole: 'heavy', jinType: 'jinHeavy' },
  cavalry: { name: '骑兵', hp: 56, dmg: 11, speed: 4.5, scale: 1.13, songRole: 'scout', jinType: 'rat' },
};
const DUEL_CAMP_WAVES = [['infantry', 'infantry'], ['infantry', 'heavy'], ['heavy', 'cavalry']];
const DUEL_HEROES = {
  yue: { name: '岳飞', cost: 125, hp: 105, dmg: 15, speed: 3.8,
    skill: { name: '举旗集火', duration: 7, cooldown: 19, radius: 6, attack: 1.4 } },
  han: { name: '韩世忠', cost: 150, hp: 160, dmg: 13, speed: 2.8,
    skill: { name: '坚守', duration: 7, cooldown: 20, radius: 6, defense: .6 } },
  hanchang: { name: '韩常', cost: 130, hp: 130, dmg: 14, speed: 3.4 },
};

function duelLayout(seed, half) {
  const campZ = half - 6, gateZ = campZ - 2.5;
  const road = side => catmull([
    [3.8, campZ - 1.2], [7, gateZ], [18.5, campZ * .72], [21, campZ * .5],
    [11.5, campZ * .25], [9.5, 0], [11.5, -campZ * .25],
    [21, -campZ * .5], [18.5, -campZ * .72], [7, -gateZ], [3.8, 1.2 - campZ],
  ].map(([x, z]) => [side * x, z]), PATH_STEP);
  const pts = road(-1);
  return { seed, pts, L: (pts.length - 1) * PATH_STEP, stream: [], cross: null, pads: [],
    cave: { x: 0, z: campZ }, gate: { x: 0, z: -campZ }, kx: 0, secondRoad: road(1) };
}

function dressDuelBoard(B) {
  const second = B.lay.secondRoad, road = B.dRoadAt;
  B.dRoadAt = (x, z) => Math.min(road(x, z), polyMinDist(second, x, z)[0]);
  // The east road follows the generated slope instead of flattening the ridge.
  const row = (point, next) => {
    const [x, z] = point, [nx, nz] = next, d = Math.hypot(nx - x, nz - z) || 1;
    return [-1.25, 1.25].map(offset => {
      const u = x - (nz - z) / d * offset, v = z + (nx - x) / d * offset;
      return [u, B.heightAt(u, v) + .038, v];
    });
  };
  let previous = row(second[0], second[1]);
  for (let i = 1; i < second.length; i++) {
    const [x, z] = second[i], next = second[i + 1] || [x * 2 - second[i - 1][0], z * 2 - second[i - 1][1]];
    const current = row(second[i], next);
    const S = B.chunkAt(x, z).soup;
    const color = mulC(COL.road, .78 + .42 * fbm(x * .44, z * .44, B.sd, 2));
    const quad = [previous[0], previous[1], current[1], current[0]];
    for (const k of [0, 1, 2, 0, 2, 3]) {
      const [u, y, v] = quad[k];
      S.v(u, y, v, 0, 1, 0, ...color, u * .25, v * .25, L_DIRT, .72, -.8);
    }
    previous = current;
  }
  B.duel = { time: 0, nextAI: 2, units: [], pads: [], nextId: 0, winner: null, lanes: [B.lay.pts, second].map(pts => ({ pts, length: (pts.length - 1) * PATH_STEP })) };
  const d = B.duel, rng = B.rng;
  B.campSites = [];
  d.sides = [0, 1].map(side => {
    const { x, z } = side ? B.lay.cave : B.lay.gate;
    const y = B.heightAt(x, z), yaw = side ? PI : 0;
    const color = C(side ? 0x49799b : 0xad5841), S = new Soup();
    const ground = Math.min(...[-3, 3].flatMap(u => [-2, 2].map(v => B.heightAt(x + u, z + v)))) - y - .15;
    S.box(6.3, .42 - ground, 4.3, 0, (.42 + ground) / 2, 0, COL.stone, { l: L_MASON });
    S.box(5.5, .12, 3.75, 0, .42, 0, COL.woodD, { l: L_WOOD });
    for (const u of [-2.5, -1.55, 1.55, 2.5]) for (const v of [-1.55, 1.55]) {
      S.box(.22, 2.55, .22, u, 1.7, v, COL.woodD, { l: L_WOOD });
    }
    songEaves(S, 3, 3.1, 1.98, 1.05, CAMP_CORNERS);
    S.box(4.8, 2.4, .18, 0, 1.65, -1.6, color, { l: L_CLOTH });
    S.box(2.2, .38, .55, 0, 2.62, 1.55, color, { l: L_WOOD });
    for (const u of [-3.2, 3.2]) {
      S.box(.13, 4.4, .13, u, 1.95, 1.15, COL.woodD, { l: L_WOOD });
      S.box(.08, 1.05, .85, u, 3.54, 1.54, color, { l: L_CLOTH, emis: .08 });
    }
    B.structs.push({ soup: new Soup().merge(S, { p: [x, y, z], ry: yaw }), cx: x, cy: y, cz: z, kind: `duelCamp${side}` });
    for (const lane of [0, 1]) {
      const px = lane ? 7 : -7, pz = z - Math.sign(z) * 2.5;
      for (const u of [-1.8, 1.8]) {
        const gate = new Soup(); gate.box(.34, 2, .4, 0, .91, 0, COL.woodD, { l: L_WOOD });
        gate.box(.56, .28, .56, 0, 1.86, 0, color, { l: L_WOOD });
        B.put(gate, px + u, pz);
      }
      const path = d.lanes[lane].pts;
      for (const [slot, fraction] of [.42, .33, .24, .11].entries()) {
        const i = Math.round((side ? fraction : 1 - fraction) * (path.length - 1));
        const [x, z] = path[i], [ax, az] = path[i - 1], [bx, bz] = path[i + 1];
        const len = Math.hypot(bx - ax, bz - az);
        const preferred = (lane ? 1 : -1) * (slot === 1 ? 1 : -1);
        for (const sign of [preferred, -preferred]) {
          const px = x + (az - bz) / len * sign * 4.2, pz = z + (bx - ax) / len * sign * 4.2;
          if (Math.abs(px) > B.half - 3 || B.dRoadAt(px, pz) < 3.45 ||
              d.pads.some(p => dist2(px, pz, p.x, p.z) < 6 ** 2)) continue;
          const floor = B.heightAt(px, pz), P = new Soup();
          const base = Math.min(floor - .62, ...[-1.3, 1.3].flatMap(u => [-1.3, 1.3].map(v => B.heightAt(px + u, pz + v) - .1))) - floor;
          P.box(2.6, .06 - base, 2.6, 0, (.06 + base) / 2, 0, COL.stone, { l: L_MASON });
          P.box(2.35, .10, 2.35, 0, .04, 0, color, { l: L_MASON });
          B.put(P, px, pz, { y: floor });
          d.pads.push({ x: px, y: floor + .11, z: pz, side, lane, slot, building: null });
          break;
        }
      }
    }
    return { x, y, z, yaw, side, kind: 'camp', level: 1, hp: DUEL_CAMP_HP, gold: side ? 125 : 230, lane: 'split', next: side ? 2.1 : 1.1, heroLane: 0, name: side ? '完颜宗弼' : '赵构', bonus: side ? 1.12 : 1.14 };
  });
  const campZ = B.lay.gate.z, edgeX = B.half - 3, edgeZ = B.halfZ - 3;
  B.beacon = { x: 3.6, y: B.heightAt(3.6, campZ) + .3, z: campZ };
  for (let i = 0; i < 175; i++) {
    const x = rng.range(-edgeX, edgeX), z = rng.range(-edgeZ, edgeZ);
    if (B.dRoadAt(x, z) < 2.9 || (Math.abs(x) < 5.5 && Math.abs(z) > edgeZ - 7) || d.pads.some(p => dist2(x, z, p.x, p.z) < 9)) continue;
    const S = new Soup();
    if (i < 21) PROP.pine(S, rng, rng.range(2.1, 3.9));
    else if (i < 60) S.rock(rng.range(.25, .7), 0, .13, 0, COL.stone, { sq: .58 });
    else PROP.tuft(S, rng);
    B.put(S, x, z, { ry: rng() * TAU });
  }
  dressDuelScenery(B);
}

function initDuel(B) {
  G.maxLives = G.lives = DUEL_CAMP_HP;
  G.phase = 'play'; G.phaseT = 0;
  B.buildSites = B.duel.pads.filter(p => !p.side);
  for (const [side, camp] of B.duel.sides.entries()) {
    prepareDuelDamage(camp, B.pieces.find(p => p.kind === `duelCamp${side}`).mesh, DUEL_CAMP_HP);
  }
  initDuelUI();
}

function prepareDuelDamage(target, mesh, hp) {
  target.mesh = mesh;
  target.maxHp = hp;
  target.colors = mesh.geometry.getAttribute('color').array.slice();
  target.hitAt = -Infinity;
  target.smokeAt = 0;
  target.damageLook = -1;
}

function hitDuelStructure(target, damage, attacker, camp) {
  target.hp = Math.max(0, target.hp - damage);
  target.hitAt = G.t;
  target.impact = Math.sign(target.x - attacker.x) || 1;
  const x = lerp(target.x, attacker.x, .22), z = lerp(target.z, attacker.z, .22);
  const y = target.y + (camp ? 1.5 : .9);
  fxSparks(x, y, z, 5, 3.1, 2.2, 1.3, .4);
  fxDust(x, y, z, 3, .44);
  if (target.hp === 0) {
    fxDust(target.x, target.y + .5, target.z, camp ? 31 : 16, camp ? 1.8 : .92, { speed: 2.8, life: 1.4 });
    fxEmbers(target.x, target.y + .5, target.z, camp ? 16 : 8, .48);
    FX.shake = Math.max(FX.shake, camp ? .42 : .16);
    sfx('crumble', target.x, target.z, camp ? .8 : .46);
  }
}

function updateDuelDamage(target, camp, dt) {
  const { mesh, hp, maxHp, hitAt } = target, age = G.t - hitAt;
  const ratio = hp / maxHp, falling = hp === 0, fall = falling ? sat(age / .65) ** 2 : 0;
  const stage = ratio <= .35 ? 2 : ratio <= .65 ? 1 : 0;
  const flash = !falling && age < .13;
  const look = stage * 2 + Number(flash);
  if (look !== target.damageLook) {
    target.damageLook = look;
    const colors = mesh.geometry.getAttribute('color');
    const dark = 1 - .2 * stage;
    for (let i = 0; i < colors.count; i++) {
      const j = i * 3, base = target.colors;
      colors.setXYZ(i, base[j] * dark + (flash ? .24 : 0), base[j + 1] * dark + (flash ? .09 : 0), base[j + 2] * dark + (flash ? .035 : 0));
    }
    colors.needsUpdate = true;
  }
  const wobble = age < .5 ? Math.sin(age * 30 + 1) * (1 - age / .5) ** 2 * .09 : 0;
  mesh.rotation.z = (target.impact || 1) * (falling ? fall * .95 : stage * .033 + wobble);
  mesh.position.y = target.y - fall * (camp ? 2.2 : 1.45);
  if (stage === 2 && !falling && G.t >= target.smokeAt) {
    target.smokeAt = G.t + (camp ? .27 : .44);
    fxSmoke(target.x + rr(-.33, .33), target.y + (camp ? 2.2 : 1.55), target.z, .28, .92, .12, 2.4, .56, 1.45, .20, .17, .15, .69, { rise: .24 });
  }
  return fall === 1;
}

function addDuelRubble(B, target, camp) {
  const rng = makeRng(B.seed + Math.round(target.x * 23 + target.z * 111));
  const debris = new Soup(), spread = camp ? 2.5 : 1.12;
  for (let i = 0; i < (camp ? 19 : 9); i++) {
    const x = rng.range(-spread, spread), z = rng.range(-spread * .68, spread * .68), size = rng.range(.12, .34);
    const y = Math.max(target.y, B.heightAt(target.x + x, target.z + z)) - target.y;
    if (i % 3) debris.rock(size, x, y + size * .45, z, mixC(COL.stoneD, COL.stoneL, rng.range(.12, .55)), { sq: .68 });
    else debris.box(size * 3.8, size * .52, size * .78, x, y + .12, z, COL.woodD, { l: L_WOOD, r: [.12, rng() * TAU, .16] });
  }
  const mesh = new THREE.Mesh(debris.build(), MAT.world);
  mesh.position.set(target.x, target.y, target.z);
  mesh.castShadow = mesh.receiveShadow = true;
  B.group.add(mesh);
  return mesh;
}

function startDuelConstruction(B, b, parts, nextLevel = 0) {
  const rig = new THREE.Group();
  rig.position.copy(b.mesh.position);
  rig.rotation.y = b.mesh.rotation.y;
  const camp = b.kind === 'camp';
  const scaffold = StructureConstruction.scaffold(rig, camp ? 5.15 : 1.4, camp ? 5.8 : b.kind === 'archer' ? 3.55 : 2.7);
  const gap = camp ? .38 : Math.min(.24, 1.05 / parts.length);
  const steps = StructureConstruction.parts(rig, parts, camp ? .28 : .16, gap, soup => duelBuildingMesh(soup, b.side));
  B.group.add(rig);
  if (!nextLevel) b.mesh.visible = false;
  b.construction = { rig, scaffold, steps, start: G.t, duration: steps.at(-1).t0 + (camp ? .66 : .48), nextLevel };
  fxDust(b.x, b.y + .1, b.z, 7, .85, { speed: 1.6 });
  sfx('hammer', b.x, b.z, .7);
}

function updateDuelConstruction(B, b) {
  const { rig, scaffold, steps, start, duration, nextLevel } = b.construction;
  const time = G.t - start;
  if (b.hp <= 0 || time >= duration) {
    if (b.hp > 0 && nextLevel) finishDuelUpgrade(b, nextLevel, steps);
    StructureConstruction.dispose(rig);
    b.construction = null;
    b.mesh.visible = true;
    if (b.hp > 0) {
      fxDust(b.x, b.y + .15, b.z, 10, 1.15, { speed: 2.2 });
      sfx('buildDone', b.x, b.z, .75);
    }
    return;
  }
  rig.rotation.z = b.mesh.rotation.z;
  const camp = b.kind === 'camp';
  StructureConstruction.update(scaffold, steps, time, duration, b, camp ? .48 : .32, camp ? 2.7 : 2.2);
}

function updateDuelStructures(B) {
  for (const camp of B.duel.sides) {
    if (!camp.mesh.visible) continue;
    const collapsed = updateDuelDamage(camp, true);
    if (camp.construction) updateDuelConstruction(B, camp);
    if (collapsed) {
      camp.mesh.visible = false;
      addDuelRubble(B, camp, true);
    }
  }
  for (const pad of B.duel.pads) {
    const b = pad.building;
    if (!b) continue;
    const collapsed = updateDuelDamage(b, false);
    if (b.construction) updateDuelConstruction(B, b);
    if (collapsed) {
      StructureConstruction.dispose(b.mesh);
      pad.rubble = addDuelRubble(B, b, false);
      pad.building = null;
    }
  }
}

function duelUpgradeCost(b) { return DUEL_UPGRADES[b.kind].cost[b.level - 1]; }

function canDuelUpgrade(B, b) {
  const cost = duelUpgradeCost(b);
  return cost !== undefined && !b.construction && b.hp > 0 && G.phase === 'play' && !G.paused && B.duel.sides[b.side].gold >= cost;
}

function duelCampUpgradeParts(B, camp, level) {
  const color = C(camp.side ? 0x548bad : 0xad5841);
  const trim = C(camp.side ? 0x90becd : 0xdca564);
  const make = (x, z, y, build) => {
    const soup = new Soup();
    build(soup);
    const dir = camp.side ? -1 : 1;
    return { soup: new Soup().merge(soup, { p: [x * dir, 0, z * dir], ry: camp.yaw }), y };
  };
  const towerZ = .35, towerX = 4.15, ledge = 2.45;
  const towers = [-towerX, towerX].map(x => {
    if (level === 2) {
      const dir = camp.side ? -1 : 1;
      const ground = Math.min(0, B.heightAt(camp.x + x * dir, camp.z + towerZ * dir) - camp.y) - .2;
      return make(x, towerZ, 0, S => {
        S.box(1.83, .47 - ground, 1.95, 0, (.47 + ground) / 2, 0, COL.stoneD, { l: L_MASON });
        S.box(1.45, 1.9, 1.56, 0, 1.31, 0, COL.stone, { l: L_MASON });
        S.box(1.8, .25, 1.94, 0, 2.33, 0, COL.stoneL, { l: L_MASON });
        S.box(.19, .56, .06, 0, 1.58, .8, COL.woodD, { l: L_WOOD });
        S.box(1.88, 1.05, .55, -Math.sign(x) * 1.21, .95, .7, COL.stone, { l: L_MASON });
      });
    }
    return make(x, towerZ, ledge, S => {
      for (const [u, v] of CAMP_CORNERS) S.box(.16, 1.34, .16, u * .65, .67, v * .68, COL.woodD, { l: L_WOOD });
      S.box(1.57, .48, .14, 0, .34, .72, color, { l: L_WOOD });
      S.box(.35, .63, .035, 0, .49, .81, trim, { l: L_CLOTH });
      songEaves(S, 1.31, 1.05, 1.1, .55, CAMP_CORNERS);
    });
  });
  if (level === 2) {
    towers.splice(1, 0, make(0, 2.76, 0, S => {
      for (const x of [-1.32, 1.32]) {
        S.box(.67, 2.65, .68, x, 1.26, 0, COL.stone, { l: L_MASON });
        S.box(.8, .14, .8, x, 2.51, 0, COL.stoneL, { l: L_MASON });
      }
      S.box(3.31, .28, .52, 0, 2.55, 0, color, { l: L_WOOD });
      S.box(1.27, .34, .055, 0, 2.46, .29, trim, { l: L_WOOD });
      songEaves(S, 2.71, 1.87, .66, .49, CAMP_CORNERS);
    }));
  } else {
    towers.push(make(0, 0, 3.87, S => {
      S.box(2.56, .76, 1.3, 0, .39, 0, COL.woodD, { l: L_WOOD });
      S.box(2.33, .44, .075, 0, .43, .69, color, { l: L_WOOD });
      S.box(.9, .22, .055, 0, .44, .74, trim, { l: L_WOOD });
      songEaves(S, .81, 1.69, .99, .68, CAMP_CORNERS);
      S.box(1.4, .11, .12, 0, 1.48, 0, trim, { l: L_METAL });
    }));
  }
  return towers;
}

function duelUpgrade(B, b) {
  if (!canDuelUpgrade(B, b)) return false;
  const level = b.level + 1, archer = b.kind === 'archer';
  const parts = b.kind === 'camp' ? duelCampUpgradeParts(B, b, level) : [-1, 1].map(sign => {
    const soup = new Soup(), x = sign * 1.05;
    const z = (b.side ? -1 : 1) * (level === 2 ? .72 : -.72);
    const h = archer ? 1.45 : .7, width = .33;
    soup.box(width, h, width, x, h / 2, z, level === 2 ? COL.stoneL : COL.stone, { l: L_MASON });
    soup.box(width * 1.22, .14, width * 1.22, x, h, z, COL.woodD, { l: L_WOOD });
    soup.box(.08, .92, .08, x, h + .48, z, COL.woodD, { l: L_WOOD });
    soup.box(.05, .46, .37, x, h + .65, z + width * .39, C(b.side ? 0x6998b3 : 0xbd5f40), { l: L_CLOTH });
    return { soup, y: 0 };
  });
  B.duel.sides[b.side].gold -= duelUpgradeCost(b);
  startDuelConstruction(B, b, parts, level);
  return true;
}

function finishDuelUpgrade(b, level, steps) {
  const stats = DUEL_UPGRADES[b.kind], hp = stats.hp[level - 1];
  b.hp += hp - b.maxHp;
  b.maxHp = hp;
  b.level = level;
  if (b.kind === 'camp') {
    b.bonus = (b.side ? 1.12 : 1.14) + stats.bonus[level - 1];
    if (!b.side) { G.maxLives = hp; G.lives = b.hp; }
  } else if (stats.interval) b.next = Math.min(b.next, stats.interval[level - 1]);
  for (const part of steps) {
    const mesh = new THREE.Mesh(part.mesh.geometry.clone(), MAT.world);
    mesh.position.y = part.y;
    mesh.castShadow = mesh.receiveShadow = true;
    b.mesh.add(mesh);
  }
}

function canDuelBuild(B, pad, kind) {
  const def = DUEL_BUILDINGS[kind];
  return !!def && !pad.building && B.duel.sides[pad.side].gold >= def.cost && G.phase === 'play' && !G.paused;
}

function duelBuildingMesh(soup, side) {
  const mesh = StructureConstruction.mesh(soup);
  if (side) {
    const colors = mesh.geometry.getAttribute('color');
    for (let i = 0; i < (colors?.count || 0); i++) colors.setXYZ(i, colors.getX(i) * .82, colors.getY(i) * .96, colors.getZ(i) * 1.21);
    if (colors) colors.needsUpdate = true;
  }
  return mesh;
}

function duelBuild(B, pad, kind) {
  if (!canDuelBuild(B, pad, kind)) return false;
  const def = DUEL_BUILDINGS[kind], side = B.duel.sides[pad.side];
  const parts = kind === 'archer' ? blueprint('archer', 0).pieces
    : campBlueprint('barracks', makeRng(B.seed + pad.side * 101 + pad.lane * 11 + pad.slot));
  const soup = new Soup();
  for (const piece of parts) soup.merge(piece.soup, { p: [0, piece.y, 0] });
  const mesh = duelBuildingMesh(soup, pad.side);
  mesh.position.set(pad.x, pad.y, pad.z);
  mesh.rotation.y = side.yaw;
  if (pad.rubble) {
    StructureConstruction.dispose(pad.rubble); pad.rubble = null;
  }
  B.group.add(mesh);
  side.gold -= def.cost;
  pad.building = { kind, side: pad.side, level: 1, hp: def.hp, next: 2.4, x: pad.x, y: pad.y, z: pad.z };
  prepareDuelDamage(pad.building, mesh, def.hp);
  startDuelConstruction(B, pad.building, parts);
  return true;
}

function duelPosition(B, u) {
  const lane = B.duel.lanes[u.lane], s = u.side ? u.s : lane.length - u.s;
  const f = clamp(s / PATH_STEP, 0, lane.pts.length - 1.0001), i = Math.floor(f);
  const [ax, az] = lane.pts[i], [bx, bz] = lane.pts[i + 1];
  u.x = lerp(ax, bx, f - i) + u.offset; u.z = lerp(az, bz, f - i);
  u.y = B.heightAt(u.x, u.z) + .045;
  u.yaw = Math.atan2(bx - ax, bz - az) + (u.side ? 0 : PI);
}

function duelSpawn(B, side, lane, hero = null, progress = 0, troop = 'infantry') {
  const d = B.duel, def = hero ? DUEL_HEROES[hero] : DUEL_TROOPS[troop];
  if (d.units.filter(u => u.side === side && u.hp > 0).length >= 35) return false;
  const id = d.nextId++, hp = def.hp;
  const u = { side, lane, s: progress, hero, troop: hero ? null : troop, hp, max: hp, dmg: def.dmg, speed: def.speed,
    offset: ((id % 3) - 1) * .62, ph: id * .8, mv: 0, atk: -1, flash: 0, flinch: 0, cool: 0,
    scale: hero ? 1.24 : def.scale, songRole: hero ? 'heavy' : def.songRole,
    type: hero ? (hero === 'hanchang' ? hero : 'skel') : def.jinType,
    def: { scale: 1 }, weapon: KIT.item.sword, shield: !!hero || troop === 'heavy' };
  duelPosition(B, u);
  d.units.push(u);
  return true;
}

function duelRecruit(B, side, hero) {
  const d = B.duel, camp = d.sides[side], def = DUEL_HEROES[hero];
  if (!(side ? hero === 'hanchang' : hero === 'yue' || hero === 'han') || G.phase !== 'play' || G.paused || camp.gold < def.cost || d.units.some(u => u.hero === hero && u.hp > 0)) return false;
  if (!duelSpawn(B, side, camp.lane === 'split' ? camp.heroLane : camp.lane, hero)) return false;
  camp.gold -= def.cost;
  return true;
}

function duelHeroUnit(B, hero) {
  return B.duel.units.find(u => u.hero === hero && u.hp > 0);
}

function duelHeroAction(B, hero) {
  if (G.phase !== 'play' || G.paused) return false;
  const u = duelHeroUnit(B, hero), skill = DUEL_HEROES[hero]?.skill;
  if (!skill) return false;
  if (!u) return duelRecruit(B, 0, hero);
  if (u.skillReadyAt > B.duel.time) return false;
  u.skillReadyAt = B.duel.time + skill.cooldown;
  u.skillUntil = B.duel.time + skill.duration;
  const color = skill.attack ? [1.7, 1.02, .35] : [.62, 1.25, 1.7];
  fxTimed(4, u.x, u.y + .14, u.z, 5, 5, ...color, .82, .85, { ground: true });
  sfx('horn', u.x, u.z, .8);
  return true;
}

function duelAura(B, hero, unit, stat) {
  if (unit.side) return 1;
  const source = duelHeroUnit(B, hero), skill = DUEL_HEROES[hero].skill;
  return source?.skillUntil > B.duel.time && source.lane === unit.lane &&
    dist2(source.x, source.z, unit.x, unit.z) <= skill.radius ** 2 ? skill[stat] : 1;
}

function updateDuel(B, dt) {
  const d = B.duel;
  d.time += dt;
  for (const [side, camp] of d.sides.entries()) {
    camp.gold = Math.min(500, camp.gold + dt * (d.time > 110 ? 13 : side ? 5.5 : 9));
    camp.next -= dt;
    if (camp.next <= 0) {
      camp.next += side ? 5.2 : 6;
      const baseWave = DUEL_CAMP_WAVES[camp.level - 1], flip = camp.waveFlip || 0;
      const wave = side ? [...baseWave, 'infantry'] : baseWave;
      for (const [i, troop] of wave.entries()) {
        const lane = camp.lane === 'split' ? (i % 2) ^ flip : camp.lane;
        duelSpawn(B, side, lane, null, i * .74, troop);
      }
      if (camp.lane === 'split' && (side || camp.level > 1)) camp.waveFlip = flip ^ 1;
    }
  }
  if (d.time >= d.nextAI) {
    const enemy = d.sides[1];
    d.nextAI += 6;
    const pressure = [0, 0];
    for (const u of d.units) if (!u.side && u.hp > 0 && u.s > 12) pressure[u.lane] += u.hero ? 3 : 1;
    const strong = pressure[0] >= pressure[1] ? 0 : 1;
    enemy.lane = pressure[strong] >= 4 && pressure[0] !== pressure[1] ? strong : 'split';
    enemy.heroLane = strong;
    const free = d.pads.filter(p => p.side && !p.building);
    const target = free.find(p => p.lane === strong && p.slot === 0) || free.find(p => p.lane === strong) || free[0];
    if (target && (pressure[strong] >= 2 || d.time < 3 || d.time > 28)) duelBuild(B, target, target.slot === 0 ? 'archer' : 'barracks');
    if (d.time >= 16) duelRecruit(B, 1, 'hanchang');
    if (d.time >= 45) {
      if (enemy.hp < enemy.maxHp * .8 && canDuelUpgrade(B, enemy)) duelUpgrade(B, enemy);
      else if (!target || enemy.gold >= 220) {
        const ready = d.pads.find(p => p.side && p.building && canDuelUpgrade(B, p.building));
        if (ready) duelUpgrade(B, ready.building);
        else if (!target) duelUpgrade(B, enemy);
      }
    }
  }
  for (const p of d.pads) {
    const b = p.building;
    if (!b || b.hp <= 0) continue;
    b.next -= dt;
    if (b.next > 0) continue;
    if (b.kind === 'barracks') {
      const lane = d.lanes[p.lane], at = pathNearForDuel(lane, p);
      duelSpawn(B, p.side, p.lane, null, p.side ? at : lane.length - at);
      b.next = DUEL_UPGRADES.barracks.interval[b.level - 1];
    } else {
      const { range, damage } = DUEL_UPGRADES.archer;
      const target = d.units.find(u => u.side !== p.side && u.hp > 0 && dist2(u.x, u.z, p.x, p.z) < range[b.level - 1] ** 2);
      if (target) {
        target.hp -= damage[b.level - 1] * duelAura(B, 'han', target, 'defense'); target.flash = .65; b.next = 1.12;
        sfx('arrow', p.x, p.z, .4);
        fxTimed(1, target.x, target.y + .85, target.z, .55, .55, 1.8, 1, .45, .75, .15);
      }
    }
  }
  for (const u of d.units) {
    if (u.hp <= 0) continue;
    const lane = d.lanes[u.lane], enemy = d.sides[1 - u.side];
    u.flash = Math.max(0, u.flash - dt * 5); u.cool -= dt;
    u.atk = u.atk < 0 || u.atk + dt * 3 >= 1 ? -1 : u.atk + dt * 3;
    let target = d.units.find(v => v.side !== u.side && v.lane === u.lane && v.hp > 0 && dist2(u.x, u.z, v.x, v.z) < 2.7);
    if (!target) target = d.pads.find(p => p.side !== u.side && p.lane === u.lane && p.building?.hp > 0 && dist2(u.x, u.z, p.x, p.z) < 5.2 ** 2)?.building;
    if (!target && u.s >= lane.length - .02) target = enemy;
    u.mv = damp(u.mv, target ? 0 : 1, 14, dt);
    u.ph += dt * (1 + u.mv * 10);
    if (!target) {
      u.s = Math.min(lane.length, u.s + u.speed * dt);
      duelPosition(B, u);
    } else if (u.cool <= 0) {
      u.cool = .92 + (u.offset + .62) * .12; u.atk = 0;
      if (target !== enemy) u.yaw = Math.atan2(target.x - u.x, target.z - u.z);
      const damage = u.dmg * d.sides[u.side].bonus * duelAura(B, 'yue', u, 'attack');
      if (target.mesh) hitDuelStructure(target, damage, u, target === enemy);
      else { target.hp -= damage * duelAura(B, 'han', target, 'defense'); target.flash = .8; }
      sfx('hit', u.x, u.z, .32);
      if (target === enemy && target.hp <= 0) {
        d.winner = u.side;
        G.phase = u.side ? 'defeat' : 'clear'; G.phaseT = 0;
        break;
      }
    }
  }
  for (const u of d.units) if (u.hp <= 0) {
    d.sides[1 - u.side].gold += u.hero ? 22 : 5;
    if (u.side) G.slain++;
    fxDust(u.x, u.y, u.z, 4, .45);
  }
  d.units = d.units.filter(u => u.hp > 0);
  G.lives = d.sides[0].hp;
}

function pathNearForDuel(lane, pad) {
  let best = Infinity, at = 0;
  lane.pts.forEach(([x, z], i) => {
    const gap = dist2(x, z, pad.x, pad.z);
    if (gap < best) { best = gap; at = i * PATH_STEP; }
  });
  return at;
}

function drawDuelUnits(B) {
  const d = B.duel;
  for (const u of d.units) {
    if (u.side) rigSongMonster(u); else rigDefender(u);
    if (u.hero || u.hp < u.max) G.hbars.push({ x: u.x, y: u.y + (u.hero ? 2.45 : 1.8), z: u.z, f: u.hp / u.max, man: !u.side, name: DUEL_HEROES[u.hero]?.name, hero: !!u.hero });
  }
  for (const p of d.pads) {
    const b = p.building;
    if (!b || b.hp <= 0 || b.hp === b.maxHp) continue;
    G.hbars.push({ x: p.x, y: p.y + (b.kind === 'archer' ? 3.35 : 2.7), z: p.z, f: b.hp / b.maxHp, man: !p.side, structure: true });
  }
  for (const [side, camp] of d.sides.entries()) {
    if (!camp.hp) continue;
    const guard = { x: camp.x, y: camp.y + .5, z: camp.z + (side ? -1 : 1) * 2.4, yaw: camp.yaw, scale: 1.33, ph: G.t, mv: 0, atk: -1, flinch: 0, flash: 0, songRole: 'heavy', type: 'jinHeavy', def: { scale: 1 }, weapon: KIT.item.sword };
    if (side) rigSongMonster(guard); else rigDefender(guard);
  }
}
