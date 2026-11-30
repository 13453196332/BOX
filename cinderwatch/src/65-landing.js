const PU_APPROACH = 4.4, PU_UNLOAD = .95, PU_INTERVAL = .24, PU_RETREAT = 3.2;
const PU_LANDING_PARTY = [
  { type: 'puluhun', ahead: 0, lat: .18, deckX: 0, deckZ: .57 },
  { type: 'skel', ahead: -.60, lat: -.53, deckX: -.30, deckZ: -.15 },
  { type: 'skel', ahead: -.80, lat: .57, deckX: .30, deckZ: -.23 },
  { type: 'skel', ahead: -1.20, lat: -.24, deckX: 0, deckZ: -.72 },
];

function puStreamAt(B, u) {
  const i = clamp(Math.floor(u), 0, B.SP.length - 2), t = sat(u - i);
  const a = B.SP[i], b = B.SP[i + 1];
  return { x: lerp(a[0], b[0], t), y: lerp(B.swl[i], B.swl[i + 1], t), z: lerp(a[1], b[1], t) };
}

function puShipPose(B, landing, u, docked) {
  const p = puStreamAt(B, u), a = puStreamAt(B, u - landing.dir * 1.3), b = puStreamAt(B, u + landing.dir * 1.3);
  const yaw = Math.atan2(b.x - a.x, b.z - a.z);
  return { ...p, yaw: yaw + angDiff(yaw, landing.dockYaw) * docked };
}

function startPuLanding(B, hpMul = 1) {
  if (!B.ford || !B.cross || B.SP.length < 6 || B.puLanding?.pending) return false;
  // SP and pathAt both use finalized world coordinates, including reflected boards.
  const { i, j, x, z } = B.cross, a = B.SP[i], b = B.SP[i + 1];
  const dist = dist2(...a, ...b) || 1;
  const crossU = i + sat(((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / dist);
  const fordS = j * PATH_STEP + Math.hypot(x - B.px[j], z - B.pz[j]);
  const roadS = fordS + 3.1, site = pathAt(B, roadS, {});
  const dir = crossU >= B.SP.length - 1 - crossU ? 1 : -1;
  const dockU = crossU - dir * 1.4;
  const startU = clamp(dockU - dir * 16, 0, B.SP.length - 1);
  const dock = puStreamAt(B, dockU);
  const dockYaw = Math.atan2(site.x - dock.x, site.z - dock.z);
  const side = Math.sign((dock.z - site.z) * site.tx - (dock.x - site.x) * site.tz) || 1;
  const party = PU_LANDING_PARTY.map((rank, index) => {
    const s = roadS + rank.ahead, lat = rank.lat * side, p = pathAt(B, s, {});
    const def = SONG_MON[rank.type];
    return { ...rank, s, lat, delay: index * PU_INTERVAL,
      target: { x: p.x - p.tz * lat, y: p.y + .02, z: p.z + p.tx * lat, yaw: Math.atan2(p.tx, p.tz) },
      visual: { type: rank.type, def, scale: def.scale, atk: -1, mv: 0, ph: 0, flash: 0, flinch: 0 } };
  });
  const flagX = site.x + site.tz * side * 1.42, flagZ = site.z - site.tx * side * 1.42;
  const flag = { x: flagX, y: B.heightAt(flagX, flagZ), z: flagZ, yaw: Math.atan2(site.tx, site.tz) + .7 * side };
  B.puLanding = { pending: true, hpMul, party, site, flag, dockU, startU, dir, dockYaw,
    age: 0, approach: 0, unloaded: 0, retreat: 0, entered: 0, ambushed: false };
  sfx('horn', site.x, site.z, .9);
  return true;
}

function updatePuLanding(B, dt) {
  const a = B.puLanding;
  if (!a) return;
  if (G.phase !== 'play') { B.puLanding = null; return; }
  a.age += dt;
  if (!a.pending) {
    a.retreat += dt;
    if (a.retreat >= PU_RETREAT) B.puLanding = null;
    return;
  }
  if (a.approach < PU_APPROACH) {
    a.approach = Math.min(PU_APPROACH, a.approach + dt);
    if (a.approach === PU_APPROACH) {
      const dock = puStreamAt(B, a.dockU);
      sfx('horn', dock.x, dock.z, .65);
      fxTimed(4, dock.x, dock.y + .035, dock.z, 2.7, 2.7, .7, 1.65, 1.65, .7, .7, { ground: true });
    }
    return;
  }
  const zhang = HERO.units.zhang;
  const ambush = HERO.recruited.has('zhang') && zhang?.active > 0 &&
    dist2(a.site.x, a.site.z, zhang.site.x, zhang.site.z) < 4.4 ** 2;
  if (ambush && !a.ambushed) {
    a.ambushed = true;
    sfx('clash', a.site.x, a.site.z, .65);
  }
  a.unloaded += dt * (ambush ? .55 : 1);
  while (a.entered < a.party.length && a.unloaded >= a.party[a.entered].delay + PU_UNLOAD) {
    const rank = a.party[a.entered++], boss = rank.type === 'puluhun';
    const m = spawnMonster(rank.type, { s: rank.s, lat: rank.lat, hpMul: a.hpMul * (boss ? 1 : .9) });
    Object.assign(m, rank.target, { vis: true, ph: PU_UNLOAD * 13 });
    UI.sawMonster(m.type);
    fxDust(m.x, m.y + .05, m.z, 3, .5, { speed: 1.5 });
  }
  a.pending = a.entered < a.party.length;
}

let puLandingBoat, puLandingFlag;
function addPuFlag(S, y, z) {
  S.seg([0, y, z], [0, y + 2.67, z], .045, .028, COL.woodD, { n: 6, l: L_WOOD });
  S.ico(.080, 0, y + 2.66, z, COL.gold, { d: 0, l: L_METAL });
  clothPanel(S, { x0: .05, x1: .90, yTop: y + 2.51, len: .99, z,
    col: C(0xa42b25), col2: C(0xf1c36f), rag: .15, sway: .76, rng: makeRng(6419) });
}

function puBoatKit() {
  return puLandingBoat ||= new PartBatch(S => {
    const plank = { l: L_WOOD }, hull = C(0x563324), rail = C(0x92582c);
    S.box(.62, .25, 1.72, 0, .045, -.08, hull, plank);
    S.box(.83, .08, 1.76, 0, .19, -.08, COL.woodL, plank);
    for (const side of [-1, 1]) {
      S.box(.085, .21, 1.70, side * .42, .22, -.10, hull, plank);
      for (const end of [-1, 1]) {
        S.seg([side * .42, .27, end * .78 - .08], [0, .37, end * 1.18], .080, .055, hull, { n: 5, l: L_WOOD });
        S.seg([side * .42, .33, end * .78 - .08], [0, .43, end * 1.18], .034, .027, rail, { n: 5, l: L_WOOD });
      }
      S.box(.10, .06, 1.75, side * .43, .34, -.08, rail, plank);
    }
    S.box(.80, .065, .17, 0, .26, -.48, rail, plank);
    S.box(.54, .06, .25, 0, .23, .86, COL.woodL, plank);
    addPuFlag(S, .21, -.62);
  }, 1, { rad: 2.95 });
}

function drawPuLanding(B) {
  const a = B.puLanding;
  if (!a) return;
  const progress = a.approach / PU_APPROACH, retreat = a.retreat / PU_RETREAT;
  const u = lerp(a.startU, a.dockU, smooth(0, 1, progress)) - (a.dockU - a.startU) * smooth(0, 1, retreat);
  const docked = smooth(.66, 1, progress) * (1 - smooth(0, .4, retreat));
  const p = puShipPose(B, a, u, docked), bob = .027 * Math.sin(a.age * 5.1);
  const waterY = p.y + .04 + bob - smooth(.75, 1, retreat) * 3;
  puBoatKit().put(xf(_M[24], null, p.x, waterY, p.z, .028 * Math.sin(a.age * 4), p.yaw, .03 * Math.cos(a.age * 3.4)));
  if (a.pending) {
    const { x, y, z, yaw } = a.flag;
    puLandingFlag ||= new PartBatch(S => addPuFlag(S, 0, 0), 1, { rad: 2.75 });
    puLandingFlag.put(xf(_M[25], null, x, y, z, 0, yaw, 0));
  }
  if (progress < 1) {
    const pulse = .45 + .18 * Math.sin(a.age * 8);
    FX.add.push(a.site.x, a.site.y + .06, a.site.z, 3.5, 3.5, 0, 0, 2.6, .51, .17, pulse, 4, 0, .49, 1);
  }
  const sn = Math.sin(p.yaw), cs = Math.cos(p.yaw);
  for (let i = a.entered; i < a.party.length; i++) {
    const { visual: v, target: to, deckX, deckZ, delay } = a.party[i];
    const fromX = p.x + cs * deckX + sn * deckZ, fromZ = p.z - sn * deckX + cs * deckZ;
    const t = sat((a.unloaded - delay) / PU_UNLOAD);
    v.x = lerp(fromX, to.x, t); v.z = lerp(fromZ, to.z, t);
    v.y = lerp(Math.max(waterY + .235, B.heightAt(v.x, v.z)), to.y, t);
    const walkYaw = Math.atan2(to.x - fromX, to.z - fromZ);
    v.yaw = t === 0 ? p.yaw : walkYaw + angDiff(walkYaw, to.yaw) * smooth(.65, 1, t);
    v.mv = t > 0 ? 1 : 0; v.ph = t * PU_UNLOAD * 13;
    rigMonster(v);
  }
}
