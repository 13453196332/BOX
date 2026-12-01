
const heroDock = document.getElementById('hero-dock');
const heroPanel = document.getElementById('hero-panel');
const heroStatus = document.getElementById('hero-status');
const heroFeedback = document.getElementById('hero-feedback');
const heroDeselect = document.getElementById('hero-deselect');
heroDeselect.addEventListener('click', clearHeroSelection);
const heroPickVector = new THREE.Vector3();
const hqRay = new THREE.Ray();
const hqBox = new THREE.Box3();
const hqHit = new THREE.Vector3();

function pickHeadquarters(x, y, touch) {
  if (G.phase !== 'play' || G.paused || HERO.aim) return null;
  const plan = headquartersPlan(G.B);
  const { base, wings, width, depth, height } = plan;
  hqRay.origin.set(x / R.dw * 2 - 1, 1 - y / R.dh * 2, -1).unproject(R.cam);
  R.cam.getWorldDirection(hqRay.direction);
  const pad = touch ? .52 : .12;
  const hit = (p, w, d, h) => {
    if (G.B.mirrored) [w, d] = [d, w];
    hqBox.min.set(p.x - w - pad, p.y - .15, p.z - d - pad);
    hqBox.max.set(p.x + w + pad, p.y + h + pad, p.z + d + pad);
    return hqRay.intersectBox(hqBox, hqHit) !== null;
  };
  if (HERO.level > 1) {
    for (const wing of wings) {
      if (hit(wing, 1.05, .9, HERO.level === 3 ? 4.68 : 3)) return wing;
    }
  }
  const defense = G.B.hqDefense;
  if (defense?.mounts && hit(defense, 1.25, 1.25, defense.mounts.top + .55)) return defense;
  return hit(base, width, depth, height) ? base : null;
}

const heroButtons = {};
const heroKeys = { '5': 'yue', '6': 'li', '7': 'zhang' };

function heroPixelLabel(className) {
  const canvas = document.createElement('canvas');
  canvas.className = `hero-pixel ${className}`;
  canvas.setAttribute('aria-hidden', 'true');
  return canvas;
}

function drawHeroLabel(canvas, label, color) {
  const key = `${label}/${color}`;
  if (canvas.dataset.label === key) return;
  canvas.dataset.label = key;
  const scale = 2;
  canvas.width = PX.measure(label) * scale;
  canvas.height = PX.LINE * scale;
  PX.text(canvas.getContext('2d'), label, 0, 0, scale, color);
  canvas.style.setProperty('--glyph-width', `${PX.measure(label) / PX.LINE}em`);
}

for (const [key, id] of Object.entries(heroKeys)) {
  const info = HERO_INFO[id];
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.hero = id;
  button.title = `${key} · ${info.flag || info.skill}`;
  button.style.setProperty('--hero-color', HERO_PORTRAIT_COLORS[id].crest);
  const labels = document.createElement('span');
  labels.className = 'hero-card-labels';
  const name = heroPixelLabel('hero-name');
  const skill = heroPixelLabel('hero-skill');
  const state = heroPixelLabel('hero-state');
  labels.append(name, skill, state);
  button.append(makeHeroPortrait(id), labels);
  button.addEventListener('click', () => HERO.recruited.has(id) ? useHero(id) : recruitHero(id));
  heroPanel.append(button);
  heroButtons[id] = { button, name, skill, state };
}
const heroPostKeys = { '8': 'li', '9': 'yue', j: 'zhang' };
const heroPostLabels = { li: '彦仙调防', yue: '岳飞调防', zhang: '张荣调防' };
const heroPostButtons = {};
for (const [key, id] of Object.entries(heroPostKeys)) {
  const button = document.createElement('button');
  const name = HERO_INFO[id].name;
  button.type = 'button';
  button.className = 'hero-move';
  button.hidden = true;
  button.setAttribute('aria-label', `${name}调防`);
  button.title = `${name}调防 · ${key.toUpperCase()}`;
  const label = heroPixelLabel('hero-name');
  button.append(label);
  button.addEventListener('click', () => selectHero(id));
  heroPanel.append(button);
  heroPostButtons[id] = { button, label };
}

function selectedHero() {
  const unit = HERO.units[HERO.selected];
  return G.phase === 'play' && HERO.recruited.has(HERO.selected) && !unit?.retreat ? unit : null;
}

function clearHeroSelection() {
  if (document.activeElement === heroDeselect) heroPostButtons[HERO.selected]?.button.focus();
  HERO.selected = HERO.aim = null;
  HERO.noteUntil = 0;
  updateHeroPanel();
}

function selectHero(id) {
  if (G.phase !== 'play' || !HERO.recruited.has(id) || HERO.units[id]?.retreat) return false;
  UI.closeMenu();
  if (HERO.selected === id) clearHeroSelection();
  else {
    HERO.selected = id;
    HERO.aim = null;
    HERO.noteUntil = 0;
    updateHeroPanel();
  }
  return true;
}

function pickHero(x, y, touch) {
  if (G.phase !== 'play') return null;
  let best = (touch ? 15 : 9) * (R.dpr || 1), picked = null;
  for (const unit of Object.values(HERO.units)) {
    if (!HERO.recruited.has(unit.id) || unit.retreat) continue;
    const feet = UI.proj(unit.x, unit.y, unit.z);
    const head = UI.proj(unit.x, unit.y + 1.85, unit.z);
    const d = Math.hypot(x - feet.x, y - clamp(y, head.y, feet.y));
    if (d < best) { best = d; picked = unit; }
  }
  return picked;
}

function updateHeroPanel() {
  const playing = G.B && G.phase === 'play';
  const vacancy = HERO.recruited.size < HERO.level;
  heroPanel.hidden = !playing || (!vacancy && HERO.recruited.size === 0);
  const selected = selectedHero();
  const message = playing && (HERO.aim || G.t < HERO.noteUntil) ? HERO.note : selected ? `已选中${HERO_INFO[selected.id].name}` : '';
  if (heroStatus.textContent !== message) heroStatus.textContent = message;
  heroStatus.hidden = !message;
  heroDeselect.hidden = !selected;
  heroFeedback.hidden = heroStatus.hidden && heroDeselect.hidden;
  if (heroPanel.hidden) return;
  for (const [id, { button, name, skill, state }] of Object.entries(heroButtons)) {
    const unit = HERO.units[id];
    const info = HERO_INFO[id];
    const recruited = HERO.recruited.has(id);
    button.hidden = !recruited && !vacancy;
    if (button.hidden) continue;
    const aiming = HERO.aim === id;
    button.disabled = recruited ? !heroAvailable(unit) : G.paused;
    button.setAttribute('aria-pressed', String(aiming));
    let label = '就绪', color = '#b9c69b';
    if (!recruited) { label = '招募'; color = '#eec379'; }
    else if (unit.retreat) { label = '下波归队'; color = '#e7a48c'; }
    else if (aiming) { label = '选敌'; color = '#ffe0a8'; }
    else if (unit.destination) { label = '调防中'; color = '#ffe0a8'; }
    else if (unit.active > 0) { label = `${Math.ceil(unit.active)}秒生效`; color = '#eec379'; }
    else if (unit.cd > 0) { label = `${Math.ceil(unit.cd)}秒冷却`; color = '#baa894'; }
    drawHeroLabel(name, info.name, '#ffdfaa');
    drawHeroLabel(skill, info.skill, '#d7c9b1');
    drawHeroLabel(state, label, color);
    const accessibleLabel = `${info.name} · ${info.skill} · ${label}`;
    if (button.getAttribute('aria-label') !== accessibleLabel) button.setAttribute('aria-label', accessibleLabel);
  }
  for (const [id, { button, label }] of Object.entries(heroPostButtons)) {
    button.hidden = !HERO.recruited.has(id);
    if (button.hidden) continue;
    button.disabled = HERO.units[id].retreat;
    button.setAttribute('aria-pressed', String(selectedHero()?.id === id));
    drawHeroLabel(label, heroPostLabels[id], '#ffdfaa');
  }
}

function heroTap(x, y, touch) {
  if (G.phase !== 'play' || G.paused || !HERO.aim) return false;
  const slop = (touch ? 25 : 17) * (R.dpr || 1);
  const distance = (px, py, pz) => {
    heroPickVector.set(px, py, pz).project(R.cam);
    return Math.hypot(x - (heroPickVector.x + 1) * R.dw / 2, y - (1 - heroPickVector.y) * R.dh / 2);
  };
  let target = null, best = slop;
  for (const m of G.mons) {
    if (m.dead || m.dying || !m.vis || m.hp <= 0) continue;
    const d = distance(m.x, m.y + m.hitH, m.z);
    if (d < best) { target = m; best = d; }
  }
  if (!markHeroTarget(target)) heroNote('请点选可见的敌军');
  return true;
}
