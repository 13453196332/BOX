
// The original objective is the first tier. Later tiers add buildings around it,
// leaving the original gate, standard, tent and their damage animations intact.
const HQ_LAYOUT = {
  bagong: { width: 5.2, depth: 1.6, height: 5.2, wing: 4.15, front: 1.65 },
  ashen: { width: 5.2, depth: 1.6, height: 5.2, wing: 4.15, front: 1.65 },
  frost: { width: 2.65, depth: 1.25, height: 4.25, wing: 3.0, front: 1.2 },
  fen: { width: 1.35, depth: 1.35, height: 5.4, wing: 2.85, front: .85 },
  ember: { width: 3.55, depth: 1.5, height: 4.55, wing: 3.35, front: 1.6 },
  dunes: { width: 2.85, depth: 2.35, height: 3.5, wing: 3.8, front: .85 },
};
const HQ_LEVEL_NAMES = ['', '一级', '二级', '三级'];
const HQ_HEALTH = [0, 20, 26, 34];
const HQ_DEFENSE = {
  archer: { name: '箭塔', range: [6.5, 7, 7.5], dmg: [7, 10, 13], rate: [1.15, 1.05, .95] },
  bombard: { name: '投石机', range: [8.5, 9, 9.5], minRange: .6, dmg: [25, 35, 48], splash: [1.5, 1.7, 1.9], rate: [3.3, 3.05, 2.8] },
  guard: { name: '禁卫军', range: [5.2, 5.6, 6], dmg: [6, 8, 10], hp: [48, 62, 78], n: [4, 4, 4], rate: [9, 8, 7] },
};

function headquartersDefenseKind(B) {
  return B.bio.standard ? 'guard' : B.objectiveDamage?.profile === 'stone' ? 'bombard' : 'archer';
}

function initHeadquartersDefense(B) {
  const kind = headquartersDefenseKind(B), def = HQ_DEFENSE[kind], plan = headquartersPlan(B);
  const makeDefense = lane => {
    const road = pathAt(lane, lane.L - 4.5, {}), yaw = Math.atan2(-road.tx, -road.tz);
    return Object.assign(Object.create(Tower.prototype), {
      kind, def, ...plan.base, yaw, cs: Math.cos(yaw), sn: Math.sin(yaw), lvl: 0, alive: true,
      headquarters: true, kills: 0, dealt: 0, recent: 0, idx: 0, appear: 1, recoil: 0, cool: .45,
    });
  };
  const defense = B.hqDefense = makeDefense(B);
  if (kind === 'guard') {
    Object.assign(defense, { pad: { s: B.L - 2.5 }, posts: B.standardPosts, songRole: 'heavy', men: [], respawn: def.rate[0] });
    for (const _ of defense.posts) spawnFootman(defense);
    return;
  }

  const mountDefense = (defense, lane, obstacles) => {
    const road = pathAt(lane, lane.L - 4.5, {});
    const sites = [-1, 1].map(side => ({ x: road.x - road.tz * side * 3.6, z: road.z + road.tx * side * 3.6 }));
    const clearance = spot => Math.min(...obstacles.map(p => dist2(spot.x, spot.z, p.x, p.z)));
    placeHeadquartersWeapon(B, defense, sites.sort((a, b) => clearance(b) - clearance(a))[0]);
  };
  const obstacles = [plan.base, ...plan.wings, ...B.pads];
  mountDefense(defense, B, obstacles);
  const west = B.reinforcement.path;
  if (west.independent) {
    const extra = B.hqWestDefense = makeDefense(west);
    mountDefense(extra, west, [...obstacles, B.westGate, defense]);
  }
}

function placeHeadquartersWeapon(B, defense, site) {
  const { kind, yaw } = defense;
  defense.x = site.x; defense.z = site.z; defense.y = B.heightAt(site.x, site.z);
  const { mounts, pieces } = blueprint(kind, 0);
  defense.mounts = mounts;
  const S = new Soup();
  for (const piece of pieces) S.merge(piece.soup, { p: [0, piece.y, 0], ao: [0, 1, .72] });
  const group = defense.group = new THREE.Group(), mesh = new THREE.Mesh(S.build(), MAT.world);
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh); group.position.set(defense.x, defense.y, defense.z); group.rotation.y = yaw;
  B.group.add(group);
  const chunks = B.pieces.filter(p => p.kind === 'chunk');
  chunks.reduce((a, b) => dist2(site.x, site.z, a.cx, a.cz) < dist2(site.x, site.z, b.cx, b.cz) ? a : b).mesh.attach(group);
  if (kind === 'bombard') defense.makeGun();
  else {
    defense.archers = mounts.archers.map(l => ({ l, yaw, draw: 0, cool: .35, e: { songRole: 'militia', bow: true, ph: 0, mv: 0, atk: -1, flash: 0, flinch: 0, pitch: 0 } }));
    if (mounts.crossbow) defense.makeCrossbows();
  }
}

function updateHeadquartersDefense(B, dt) {
  if (!B.hqDefense || G.phase !== 'play' || G.lives <= 0 || G.paused) return;
  updateHeadquartersWeapon(B.hqDefense, dt);
  if (B.hqWestDefense) updateHeadquartersWeapon(B.hqWestDefense, dt);
}

function updateHeadquartersWeapon(d, dt) {
  const lvl = HERO.level - 1;
  if (d.lvl !== lvl) {
    d.lvl = lvl;
    if (d.men) for (const f of d.men) f.lvlUp = true;
  }
  if (d.kind === 'guard') d.updGuard(dt, d.def, lvl);
  else if (d.kind === 'archer') d.updArcher(dt, d.def, lvl);
  else { d.cool -= dt; d.updBombard(dt, d.def, lvl); }
}
const hqKits = {};
const hqCorners = [[-1, -1], [-1, 1], [1, 1], [1, -1]];

function headquartersPlan(B) {
  if (B.hqPlan) return B.hqPlan;
  const base = B.objectiveDamage || B.gate;
  const layout = HQ_LAYOUT[B.bio.key];
  const yaw = B.mirrored ? HPI : 0;
  const wings = [-1, 1].map(side => {
    const across = side * layout.wing, front = layout.front;
    const x = base.x + (B.mirrored ? front : across);
    const z = base.z + (B.mirrored ? across : front);
    return { x, y: B.heightAt(x, z), z, yaw };
  });
  B.hqPlan = { base, ...layout, wings, yaw };
  return B.hqPlan;
}

function headquartersKit(level) {
  if (hqKits[level]) return hqKits[level];
  const tall = level === 3;
  const deck = tall ? 2.5 : 1.6;
  const stone = tall ? COL.stoneL : SONG_TIMBER;
  const foundation = new PartBatch(S => {
    S.box(1.8, .52, 1.58, 0, .02, 0, COL.stoneD, { l: L_MASON });
  }, 2);
  const body = new PartBatch(S => {
    if (tall) {
      S.box(1.38, 1.54, 1.25, 0, .85, 0, stone, { l: L_MASON });
      for (const x of [-.55, 0, .55]) S.box(.08, .58, .02, x, 1.05, .635, COL.woodD, { l: L_WOOD });
      songEaves(S, 1.68, 1.03, .9, .36, hqCorners);
    } else {
      for (const x of [-.62, .62]) for (const z of [-.52, .52]) {
        S.box(.17, 1.48, .17, x, .79, z, SONG_BEAM, { l: L_WOOD });
        S.seg([x, .45, z], [x * .38, 1.38, z], .059, .059, SONG_TIMBER, { n: 4, l: L_WOOD });
      }
    }
  }, 2);
  const roof = new PartBatch(S => {
    S.box(1.64, .21, 1.39, 0, deck, 0, SONG_BEAM, { l: L_WOOD });
    for (const x of [-.68, .68]) for (const z of [-.55, .55]) {
      S.box(.14, .91, .14, x, deck + .51, z, SONG_RED, { l: L_WOOD });
    }
    for (const z of [-.58, .58]) S.box(1.4, .38, .095, 0, deck + .36, z, SONG_TIMBER, { l: L_WOOD });
    songEaves(S, deck + .93, 1.05, .89, tall ? .57 : .38, hqCorners);
    songPennant(S, 0, deck + .82, .64, .43, tall ? .91 : .52);
    if (tall) {
      S.seg([0, deck + 1.4, 0], [0, deck + 2.14, 0], .039, .025, SONG_BEAM, { n: 6, l: L_WOOD });
      S.ico(.078, 0, deck + 2.17, 0, COL.gold, { d: 0, l: L_METAL });
    }
  }, 2);
  return hqKits[level] = { foundation, body, roof };
}

function putHeadquartersPart(part, wing, lift = 0, scaleY = 1) {
  part.put(xf(_M[24], null, wing.x, wing.y + lift, wing.z, 0, wing.yaw, 0, 1, scaleY, 1));
}

function drawHeadquarters(B) {
  if (G.phase !== 'play' && G.phase !== 'clear') return;
  const { base, height, wings } = headquartersPlan(B);
  if (HERO.level > 1) {
    const kit = headquartersKit(HERO.level), build = B.hqBuild;
    const age = build ? G.t - build.start : Infinity;
    const old = build && HERO.level === 3 ? headquartersKit(2) : null;
    const stagger = .22, bodyEnd = 1.05, roofEnd = 1.62;
    for (let i = 0; i < wings.length; i++) {
      const wing = wings[i], t = age - i * stagger;
      if (old || t >= .08) {
        const drop = old ? 0 : StructureConstruction.drop((t - .08) / .34);
        putHeadquartersPart(kit.foundation, wing, 1.35 * drop);
      }
      if (old && t < .44) {
        const scale = 1 - easeInOut((t - .12) / .32);
        if (scale > .01) {
          putHeadquartersPart(old.body, wing, 0, scale);
          putHeadquartersPart(old.roof, wing, 0, scale);
        }
      }
      if (t >= .44) {
        const scale = Math.max(.01, easeInOut((t - .44) / (bodyEnd - .44)));
        putHeadquartersPart(kit.body, wing, 0, scale);
      }
      if (t >= bodyEnd) {
        const drop = StructureConstruction.drop((t - bodyEnd) / (roofEnd - bodyEnd));
        putHeadquartersPart(kit.roof, wing, 2.2 * drop);
      }
      if (build && build.last < bodyEnd + i * stagger && t >= bodyEnd) {
        fxDust(wing.x, wing.y + .18, wing.z, 9, .92, { speed: 2 });
        sfx('hammer', wing.x, wing.z, .65);
      }
      if (build && build.last < roofEnd + i * stagger && t >= roofEnd) {
        fxDust(wing.x, wing.y + (HERO.level === 3 ? 2.5 : 1.6), wing.z, 7, .65, { speed: 1.6 });
        sfx(i === wings.length - 1 ? 'buildDone' : 'hammer', wing.x, wing.z, .85);
      }
    }
    if (build) {
      build.last = age;
      if (age >= roofEnd + (wings.length - 1) * stagger) B.hqBuild = null;
    }
  }
  G.hbars.push({ x: base.x, y: base.y + height, z: base.z, f: G.lives / G.maxLives,
    man: true, hero: true, name: `${objectiveName(B)} ${HQ_LEVEL_NAMES[HERO.level]}` });
}
