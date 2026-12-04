const CAMP = {
  barracks: { name: '军寨', cost: 95, icon: 'helm', range: 3.8, duration: 10 },
  supply: { name: '军需营', cost: 75, icon: 'coin', income: 20 },
};
const CAMP_BUILD_TIME = 2.25;
const CAMP_CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

function buildCampSites(B) {
  B.campSites = [];
  const side = B.reinforcement.path;
  for (let slot = 0; slot < 2; slot++) {
    const lane = slot && side.independent ? side : B, rel = slot ? .73 : .37;
    let best = null, score = Infinity;
    for (let i = Math.ceil(lane.n * .19); i < lane.n * .86; i += 2) {
      for (const d of [3.65, -3.65, 4.35, -4.35, 5.1, -5.1, 5.85, -5.85]) {
        const x = lane.px[i] - lane.tz[i] * d, z = lane.pz[i] + lane.tx[i] * d;
        if (Math.max(Math.abs(x), Math.abs(z)) > B.half - 3 || B.dRoadAt(x, z) < ROAD_HALF + 2.1 ||
            (B.SP.length && B.dStrAt(x, z) < (B.bio.riverHalf || 2.2) + 2.15) ||
            (Math.abs(x - B.kx) < 8 && z < B.lay.gate.z + 4) || !jinPropClear(B, x, z, 2.2)) continue;
        if (B.pads.some(p => dist2(x, z, p.x, p.z) < 3.65 ** 2) ||
            B.ponds.some(p => dist2(x, z, p.x, p.z) < (p.r * 1.25 + 2.45) ** 2) ||
            B.campSites.some(p => dist2(x, z, p.x, p.z) < 7 ** 2)) continue;
        const near = pathNear(side, x, z, side.L / 2, side.n);
        if (dist2(x, z, side.px[near.i], side.pz[near.i]) < (ROAD_HALF + 2.1) ** 2) continue;
        const heights = [B.heightAt(x, z), ...CAMP_CORNERS.map(([a, b]) => B.heightAt(x + a * 1.5, z + b * 1.5))];
        const high = Math.max(...heights), grade = high - Math.min(...heights), rise = Math.abs(high - lane.py[i]);
        if (grade > 1.25 || rise > 1.5) continue;
        const cost = Math.abs(i / lane.n - rel) * 16 + Math.abs(d) * .46 + grade * 2 + rise;
        if (cost >= score) continue;
        score = cost;
        best = { x, z, y: high + .07, depth: grade + .25, s: i * PATH_STEP, lane: lane !== B, slot, campSite: true, camp: null };
      }
    }
    if (!best) continue;
    B.campSites.push(best);
    const S = new Soup(), depth = best.depth;
    S.box(3.35, depth, 3.35, 0, -depth / 2, 0, COL.stoneD, { l: L_MASON });
    S.box(3.06, .09, 3.06, 0, -.035, 0, COL.earthD, { l: L_ROCK });
    for (const [a, b] of CAMP_CORNERS) {
      S.box(.51, .22, .51, a * 1.37, .02, b * 1.37, COL.stoneL, { l: L_MASON });
      S.box(.16, .3, .16, a * 1.37, .22, b * 1.37, SONG_BEAM, { l: L_WOOD });
    }
    for (const a of [-1, 1]) S.box(.1, .028, 2.62, a * 1.28, .025, 0, SONG_EDGE, { l: L_WOOD });
    B.put(S, best.x, best.z, { y: best.y });
  }
}

function campParts(kind, rng) {
  const military = kind === 'barracks', w = military ? .96 : 1.12, d = .84, roof = military ? 1.93 : 1.48;
  return [
    S => {
      S.box(w * 2 + .12, .25, d * 2 + .12, 0, .14, 0, COL.stone, { l: L_MASON });
      S.box(w * 2, .09, d * 2, 0, .29, 0, SONG_TIMBER, { l: L_WOOD });
      S.box(.85, .14, .47, 0, .11, d + .21, COL.stoneL, { l: L_MASON });
    },
    S => {
      for (const [a, b] of CAMP_CORNERS) {
        S.box(.18, roof - .24, .18, a * w * .91, (roof + .24) / 2, b * d * .91, SONG_BEAM, { l: L_WOOD });
        S.box(.26, .1, .25, a * w * .91, roof - .12, b * d * .91, SONG_RED, { l: L_WOOD });
      }
      for (const a of [-1, 1]) {
        S.box(w * 2, .16, .17, 0, roof - .035, a * d, SONG_BEAM, { l: L_WOOD });
        S.box(.17, .16, d * 2, a * w, roof - .035, 0, SONG_BEAM, { l: L_WOOD });
      }
    },
    S => {
      const h = roof - .44, y = .33 + h / 2, cl = military ? SONG_TIMBER : SONG_EDGE;
      S.box(w * 1.85, h, .1, 0, y, -d + .1, cl, { l: L_WOOD });
      for (const a of [-1, 1]) {
        S.box(.12, h, d * 1.83, a * (w - .09), y, 0, cl, { l: L_WOOD });
        S.box(.52, h, .12, a * (w - .33), y, d - .08, cl, { l: L_WOOD });
        S.box(.13, h, .12, a * .38, y, d - .04, SONG_BEAM, { l: L_WOOD });
      }
      S.box(.85, .18, .13, 0, roof - .25, d, SONG_BEAM, { l: L_WOOD });
    },
    S => songEaves(S, roof, w + .26, d + .25, military ? .66 : .45, CAMP_CORNERS),
    S => {
      if (military) {
        songPennant(S, 0, roof - .13, d + .17, .51, .55);
        for (const a of [-1, 1]) {
          S.box(.24, .65, .24, a * 1.05, .36, 1.04, SONG_BEAM, { l: L_WOOD });
          S.cyl(.19, .16, a * 1.05, .72, 1.04, COL.iron, { n: 7, l: L_METAL, rt: 1.43 });
        }
      } else {
        PROP.crate(S, -.91, .08, 1.10, .52, rng);
        PROP.crate(S, -.96, .60, 1.08, .37, rng, .12);
        PROP.barrel(S, .91, .08, 1.10, 1.1, rng);
        S.box(.16, .34, .15, .51, 1.08, 1.02, SONG_RED, { l: L_WOOD, emis: .2 });
      }
    },
  ];
}

function canBuildCamp(site, kind) {
  return G.phase === 'play' && Object.hasOwn(CAMP, kind) && G.B.campSites.includes(site) && !site.camp &&
    G.gold >= CAMP[kind].cost && (kind !== 'supply' || !G.B.campSites.some(p => p.camp?.kind === kind));
}

function buildCamp(site, kind) {
  if (!canBuildCamp(site, kind)) return false;
  const B = G.B, lane = site.lane ? B.reinforcement.path : B, road = pathAt(lane, site.s, {});
  const yaw = Math.atan2(road.x - site.x, road.z - site.z);
  const group = new THREE.Group(), chunk = B.chunkAt(B.mirrored ? site.z : site.x, B.mirrored ? site.x : site.z);
  const terrain = B.pieces[B.chunks.indexOf(chunk)].mesh;
  group.position.set(site.x - terrain.position.x, site.y - terrain.position.y, site.z - terrain.position.z);
  group.rotation.y = yaw; terrain.add(group);
  const rng = makeRng(B.seed + site.slot * 143 + 71);
  const parts = campParts(kind, rng).map((factory, i) => {
    const S = new Soup(); factory(S);
    const mesh = new THREE.Mesh(S.build(), MAT.world); mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh); mesh.visible = false;
    return { mesh, start: .16 + .34 * i, landed: false };
  });
  const scaf = new THREE.Mesh(scaffoldGeo(1.58, kind === 'barracks' ? 2.52 : 1.98), MAT.world);
  scaf.scale.y = .01; group.add(scaf);
  const cs = Math.cos(yaw), sn = Math.sin(yaw);
  const squad = kind === 'barracks' ? {
    pad: site, x: site.x, z: site.z, yaw, lvl: 0, campSquad: true, alive: true, rally: road,
    men: [], kills: 0, dealt: 0, recent: 0,
    def: { hp: [54], dmg: [12 + G.level * 4], n: [3], range: [CAMP.barracks.range] },
    mounts: { door: [0, .1, 1.18] },
    w([x, y, z], out) { return Object.assign(out, { x: site.x + x * cs + z * sn, y: site.y + y, z: site.z - x * sn + z * cs }); },
  } : null;
  site.camp = { kind, group, parts, scaf, time: 0, state: 'build', waveUsed: 0, sortie: 0, squad };
  G.gold -= CAMP[kind].cost; UI.goldShown = Math.min(UI.goldShown, G.gold);
  UI.ping(site.x, site.y, site.z, true);
  sfx('hammer', site.x, site.z, .75);
  return true;
}

function canCampSortie(site) {
  const c = site.camp;
  return G.phase === 'play' && !G.paused && G.k > 0 && (G.spawning || G.mons.some(m => !m.dead && m.hp > 0)) &&
    c?.kind === 'barracks' && c.state === 'active' && c.waveUsed !== G.k && !c.squad.men.length;
}

function orderCampSortie(site) {
  if (!G.B.campSites.includes(site) || !canCampSortie(site)) return false;
  const c = site.camp;
  c.waveUsed = G.k; c.sortie = CAMP.barracks.duration;
  for (let i = 0; i < c.squad.def.n[0]; i++) spawnFootman(c.squad);
  sfx('horn', site.x, site.z, .7);
  return true;
}

function updateCamps(B, dt) {
  for (const p of B.campSites) {
    const c = p.camp;
    if (!c) continue;
    if (c.state === 'build') {
      c.time += dt;
      c.scaf.scale.y = Math.max(.01, smooth(0, .34, c.time) * (1 - smooth(1.88, CAMP_BUILD_TIME, c.time)));
      for (const part of c.parts) {
        const a = sat((c.time - part.start) / .42);
        part.mesh.visible = a > 0;
        part.mesh.position.y = 2.05 * (1 - a * a);
        if (a === 1 && !part.landed) {
          part.landed = true;
          fxDust(p.x, p.y + .24, p.z, 5, .85, { speed: 1.6 });
          sfx('hammer', p.x, p.z, .44);
        }
      }
      if (c.time >= CAMP_BUILD_TIME) {
        c.state = 'active';
        c.group.remove(c.scaf); c.scaf.geometry.dispose(); c.scaf = null;
        if (c.squad) for (const x of [-1.05, 1.05]) {
          const f = c.squad.w([x, .8, 1.04], {});
          B.flames.push(addFlame({ ...f, size: .3, embers: .25, glow: .7, on: 1 }));
        }
        sfx('buildDone', p.x, p.z, .9);
      }
    } else if (c.squad) {
      c.squad.men = c.squad.men.filter(f => !f.gone);
      c.sortie = Math.max(0, c.sortie - dt);
      if (!c.sortie) for (const f of c.squad.men) f.returning = true;
    }
  }
}

function payCampSupply(B) {
  const p = B.campSites.find(p => p.camp?.kind === 'supply' && p.camp.state === 'active');
  if (!p || p.camp.paidWave === G.k) return;
  p.camp.paidWave = G.k;
  G.gold += CAMP.supply.income;
  UI.coinFrom(p.x, p.y + 1.2, p.z, CAMP.supply.income);
}
