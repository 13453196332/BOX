function initDuelUI() {
  const B = G.B, d = B.duel, player = d.sides[0];
  const panel = document.createElement('section');
  panel.id = 'duel-ui'; panel.setAttribute('aria-label', '尧山决战');
  panel.innerHTML = `<header class="duel-header">
    <div class="duel-camp song"><strong>宋军大营</strong><small>赵构 · 伤害 +14%</small><progress max="${DUEL_CAMP_HP}" aria-label="宋军大营耐久"></progress><output></output></div>
    <div class="duel-title"><strong>尧山决战</strong><output></output></div>
    <div class="duel-camp jin"><strong>金军大营</strong><small>完颜宗弼 · 伤害 +12%</small><progress max="${DUEL_CAMP_HP}" aria-label="金军大营耐久"></progress><output></output></div>
  </header>
  <div class="duel-result" role="status" hidden></div>
  <div class="duel-orders" aria-label="元帅军令"></div>`;
  const [songHP, jinHP] = panel.querySelectorAll('progress');
  const [songText, timer, jinText] = panel.querySelectorAll('header output');
  const header = panel.querySelector('.duel-header'), orders = d.orders = panel.querySelector('.duel-orders');
  const result = panel.querySelector('.duel-result');
  const resultText = document.createElement('strong'); result.append(resultText);
  function button(parent, label, action, title = label) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.title = title; b.setAttribute('aria-label', title);
    b.addEventListener('click', () => { if (!AU.ready) AU.unlock(); action(); }); parent.append(b); return b;
  }
  button(result, '再战', () => location.reload());
  const group = label => { const g = document.createElement('div'); g.className = 'duel-group'; g.setAttribute('role', 'group'); g.setAttribute('aria-label', label); orders.append(g); return g; };
  const reinforcements = document.createElement('output'); reinforcements.className = 'duel-reinforcements'; orders.append(reinforcements);
  const routes = group('下一批出兵路线');
  const routeButtons = [[0, '西路'], ['split', '分兵'], [1, '东路']].map(([lane, name]) => [lane,
    button(routes, name, () => { player.lane = lane; if (lane !== 'split') player.heroLane = lane; }, name === '分兵' ? '两路分兵' : `调兵至${name}`)]);
  const heroes = d.heroActions = document.createElement('div');
  heroes.className = 'hero-actions';
  heroes.setAttribute('role', 'group');
  heroes.setAttribute('aria-label', '武将动作栏');
  const heroButtons = ['yue', 'han'].map(key => {
    const def = DUEL_HEROES[key];
    const title = `招募${def.name}：${def.cost} 金`;
    const card = HeroCard.create(key, {
      title,
      action: () => { if (!AU.ready) AU.unlock(); duelHeroAction(B, key); },
      labels: ['hero-name', 'hero-duel-state'],
    });
    const [name, state] = card.fields;
    HeroCard.drawLabel(name, def.name, '#ffdfaa');
    card.button.setAttribute('aria-label', title);
    heroes.append(card.slot);
    return [key, card.button, state];
  });
  updateHeroPanel();
  document.body.append(panel);
  heroDock.append(heroes);
  const pressed = (b, on) => b.setAttribute('aria-pressed', String(on));
  const text = (node, value) => { if (node.textContent !== value) node.textContent = value; };
  d.syncUI = (stats) => {
    const scale = R.dpr || 1;
    const left = (R.dw - header.offsetWidth * scale) / 2;
    const top = left < stats.right + stats.gap ? stats.bottom + stats.gap : stats.top;
    header.style.top = `${Math.round(top / scale)}px`;
    const active = G.phase === 'play';
    const sec = Math.floor(d.time);
    text(timer, `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`);
    const enemy = d.sides[1];
    songHP.max = player.maxHp; jinHP.max = enemy.maxHp;
    songHP.value = Math.ceil(player.hp); jinHP.value = Math.ceil(enemy.hp);
    for (const camp of d.sides) {
      const el = header.children[camp.side ? 2 : 0];
      text(el.querySelector('strong'), `${camp.side ? '金' : '宋'}军大营 ${camp.level}级`);
      text(el.querySelector('small'), `${camp.name} · 伤害 +${Math.round((camp.bonus - 1) * 100)}%`);
    }
    text(songText, String(songHP.value)); text(jinText, String(jinHP.value));
    text(reinforcements, `援兵 ${Math.max(1, Math.ceil(player.next))} 秒`);
    for (const [lane, b] of routeButtons) { b.disabled = !active; pressed(b, player.lane === lane); }
    for (const [key, b, state] of heroButtons) {
      const unit = duelHeroUnit(B, key);
      const { name, cost, skill } = DUEL_HEROES[key];
      const remaining = Math.ceil(Math.max(0, (unit?.skillUntil || 0) - d.time));
      const cooldown = Math.ceil(Math.max(0, (unit?.skillReadyAt || 0) - d.time));
      const status = !unit ? `${cost} 金` : remaining ? `生效 ${remaining}秒` : cooldown ? `冷却 ${cooldown}秒` : skill.name;
      b.disabled = !active || G.paused || (unit ? cooldown > 0 : player.gold < cost);
      b.classList.toggle('duel-skill-ready', !!unit && !b.disabled);
      text(state, status);
      const label = !unit ? `招募${name}：${cost} 金` : cooldown ? `${name} · ${skill.name} · ${status}` : `${name} · 释放${skill.name}`;
      if (b.title !== label) { b.title = label; b.setAttribute('aria-label', label); }
    }
    if (d.winner !== null) { result.hidden = false; text(resultText, d.winner ? '宋军大营失守' : '金军大营已破'); }
    return Math.max(stats.bottom, top + header.offsetHeight * scale);
  };
}

function drawDuelHUD(c, top, bottom) {
  const d = G.B.duel, scale = R.dpr || 1;
  c.save();
  c.textAlign = 'center';
  c.lineJoin = 'round';
  c.strokeStyle = '#101713';
  c.lineWidth = 3 * scale;
  const label = (value, x, y, color, size = 12) => {
    if (y < top + (size + 2) * scale || y > bottom - 4 * scale) return;
    c.font = `600 ${size * scale}px CinderwatchSC, system-ui, sans-serif`;
    c.fillStyle = color; c.strokeText(value, x, y); c.fillText(value, x, y);
  };
  for (const [side, camp] of d.sides.entries()) {
    const p = UI.proj(camp.x, camp.y + 5.4, camp.z);
    label(side ? '金军大营' : '宋军大营', p.x, p.y, side ? '#99cfef' : '#ffad91', 14);
  }
  for (const [i, lane] of d.lanes.entries()) {
    const [x, z] = lane.pts[Math.floor(lane.pts.length / 2)];
    const p = UI.proj(x, G.B.heightAt(x, z) + .55, z);
    label(i ? '东路' : '西路', p.x, p.y, '#eee2bd');
  }
  for (const b of G.hbars) {
    const p = UI.proj(b.x, b.y, b.z), w = (b.structure ? 28 : b.hero ? 23 : 13) * scale;
    if (p.y < top + 4 * scale || p.y > bottom - 4 * scale) continue;
    BattleWidgets.meter(c, { x: p.x - w / 2, y: p.y, width: w, height: 3 * scale, border: scale,
      background: '#131711', color: b.man ? '#ea8a6f' : '#8ec6e7', fill: w * clamp(b.f, 0, 1) });
    if (b.name) label(b.name, p.x, p.y - 4 * scale, '#f6e3bb', 11);
  }
  c.restore();
}
