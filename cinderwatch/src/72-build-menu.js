// World-anchored building menus. Input commands are supplied by the controller.
function createBuildMenu(U, { proj, colors: COLR, plate, text, tw, wrap }, input) {
  const { inRect, touchInput, buzz, deny, doBuild, doCampBuild, doCampSortie, doUpgrade, doHeadquartersUpgrade, doSell } = input;
  function drawBuildMenu({ iL, Wr, top, bottom, dpr, tch, boxW, avoidRail }) {
    let hot = null;
    const c = U.ctx, s = U.s, LH = PX.LINE * s;
    const over = (x, y, w, h) => U.inside && !tch && !U.panning && inRect({ x, y, w, h }, U.mx, U.my);
    U.menuRect = null;
    const campUpgrading = U.menu?.duelCamp && U.menu.pad.construction;
    if (U.menu && G.phase === 'play' && !campUpgrading) {
      const m = U.menu, p = proj(m.pad.x, m.pad.y + (m.headquarters ? 3.2 : m.pad.camp?.kind === 'barracks' ? 2.55 : m.pad.camp ? 2 : m.tower ? Math.min(3.6, m.tower.mounts.top) : 1.2), m.pad.z), a = sat(m.t * 8), mp = 6 * s;
      const button = (bx, by, bw2, bh2, id, enabled, fn, kind, on) => {
        const ov = over(bx, by, bw2, bh2) && !U.gp.active, focused = U.gp.active && U.btns.length === m.focus;
        const b = { id, fn, kind, x: bx, y: by, w: bw2, h: bh2 }; U.btns.push(b); if (ov) hot = b; const down = U.press === id, lit = ov || focused || on || down;
        plate(bx, by + (down ? s : 0), bw2, bh2, { bg: lit ? COLR.bg2 : 'rgba(16,18,27,0.96)', bd: lit ? COLR.bdHi : (enabled ? COLR.bd : '#3a342c'), hi: lit ? 'rgba(232,176,74,0.18)' : null });
        return { lit, dy: down ? s : 0 };
      };
      const place = (wP, hP) => { const below = p.y - hP - 7 * s < top + 2 * s && p.y + 26 * s + hP < bottom - 4 * s; const y = below ? Math.round(p.y + 26 * s) : clamp(Math.round(p.y - hP - 7 * s), Math.min(top + 4 * s, bottom - hP - 4 * s), bottom - hP - 4 * s); const x = clamp(Math.round(p.x - wP / 2), 4 * s + iL, Wr - wP - 4 * s); return [avoidRail(x, y, wP, hP), y]; };
      const widgets = { c, s, LH, mp, text, tw, colors: COLR, place, plate, button };
      c.globalAlpha = a;
      const campSite = m.pad.campSite, camp = m.pad.camp;
      if (camp) {
        const site = m.pad, building = camp.state === 'build';
        const d = CAMP[camp.kind], ready = canCampSortie(site);
        let action = '出击';
        if (camp?.squad && !ready) {
          action = G.paused ? '已暂停' : camp.sortie > 0 && camp.squad.men.length ? `出击中 ${Math.ceil(camp.sortie)} 秒` :
            camp.squad.men.length ? '撤回中' : camp.waveUsed === G.k && G.k > 0 ? '本波已出击' : '等待开波';
        }
        const headings = [d.name, camp.squad ? '3 名守军 · 每波一次' : `波次结算 +${d.income} 金币`];
        const bh = Math.max(26 * s, tch ? 44 * dpr : 0), gap = 3 * s;
        const wP = Math.min(boxW, Math.max(103 * s, ...headings.map(tw)) + mp * 2);
        const hP = mp * 2 + LH * headings.length + (camp.squad && !building ? bh + gap : 0);
        const [px, py] = place(wP, hP), bx = px + mp, bw = wP - mp * 2;
        U.menuRect = { x: px, y: py, w: wP, h: hP };
        plate(px, py, wP, hP);
        headings.forEach((line, i) => text(line, bx, py + mp + i * LH, i ? COLR.dim : COLR.amber));
        const by = py + mp + headings.length * LH + gap;
        if (!building && camp.squad) {
          const r = button(bx, by, bw, bh, 'camp-sortie', ready, () => doCampSortie(site), null, false);
          const iy = by + Math.round((bh - LH) / 2) + r.dy;
          PX.icon(c, 'helm', bx + 5 * s, iy, s, ready ? 1 : .45);
          text(action, bx + 19 * s, iy, ready ? COLR.ok : COLR.dim);
        }
      } else if (m.duelCamp || m.pad.building) {
        const b = m.duelCamp ? m.pad : m.pad.building, stat = DUEL_UPGRADES[b.kind];
        const i = b.level - 1, cost = duelUpgradeCost(b), ready = canDuelUpgrade(G.B, b);
        const title = `${m.duelCamp ? '宋军大营' : DUEL_BUILDINGS[b.kind].name} ${b.level}级`;
        const hp = `耐久 ${Math.ceil(b.hp)}/${b.maxHp}`;
        const bonus = j => b.kind === 'archer' ? `伤害 ${stat.damage[j]} · 射程 ${stat.range[j]}` :
          b.kind === 'barracks' ? `援兵 ${stat.interval[j]} 秒` : `全军伤害 +${Math.round(14 + stat.bonus[j] * 100)}%`;
        const lines = [title, hp, bonus(i)];
        if (m.duelCamp) lines.push(`出兵 ${DUEL_CAMP_WAVES[i].map(k => DUEL_TROOPS[k].name).join(' · ')}`);
        if (cost !== undefined) {
          lines.push(`${b.level + 1}级 ${bonus(i + 1)}`);
          if (m.duelCamp) lines.push(`解锁 ${DUEL_TROOPS[DUEL_CAMP_WAVES[i + 1][1]].name}`);
        }
        const status = b.hp <= 0 ? '已摧毁' : b.construction ? (b.construction.nextLevel ? '升级中' : '建造中') : cost === undefined ? '已满级' : '';
        U.menuRect = BattleWidgets.structureDetails(widgets, {
          title, lines: lines.slice(1).map(text => ({ text, color: COLR.dim })), status,
          minWidth: 86 * s, rowGap: 3, buttonHeight: Math.max(24 * s, tch ? 44 * dpr : 0),
          actions: status ? [] : [{
            id: 'duel-upgrade', label: `升级 ${cost}`, icon: 'coin', center: true, enabled: ready,
            disabledOpacity: .5, color: ready ? COLR.amber : COLR.dim,
            run: () => { touchInput(); if (duelUpgrade(G.B, b)) buzz(12); else deny(); },
          }],
        });
      } else if (!m.tower && !m.headquarters) {
        const duel = G.B.bio.duel;
        const kinds = duel ? Object.keys(DUEL_BUILDINGS) : campSite ? Object.keys(CAMP) : TOWER_KINDS;
        const bwid = 31 * s, bh = 35 * s, gapb = 3 * s, rowW = kinds.length * bwid + (kinds.length - 1) * gapb;
        const hasSupply = campSite && G.B.campSites.some(p => p.camp?.kind === 'supply');
        const cost = k => duel ? DUEL_BUILDINGS[k].cost : campSite ? CAMP[k].cost : towerDefinition(k).cost[0];
        const canBuild = k => duel ? canDuelBuild(G.B, m.pad, k) : campSite ? canBuildCamp(m.pad, k) : G.gold >= cost(k);
        let lit = null; const fk = U.gp.active ? kinds[m.focus % kinds.length] : null;
        const lines = k => {
          const title = campSite || duel ? '选择建筑' : '选择塔型';
          if (!k) return tch ? [title, '点选图标查看说明，', '再点一次即可建造。'] : campSite || duel ? [title, '悬停查看建筑说明。'] : [title, '悬停查看塔型说明，', '也可按 1-4 选塔。'];
          if (duel) return [DUEL_BUILDINGS[k].name, DUEL_BUILDINGS[k].description];
          if (!campSite) { const d = towerVisualCopy(k); return [d.name, ...d.desc]; }
          if (k === 'barracks') return [CAMP[k].name, '每波可出击一次。', '派 3 名守军拦截敌军。'];
          return [CAMP[k].name, `波次结算 +${CAMP[k].income} 金币。`, '每图限建一座。'];
        };
        let textW = tw('再点一次建造'); for (const k of [null].concat(kinds)) for (const l of lines(k)) textW = Math.max(textW, tw(l));
        const wP = Math.max(rowW, textW) + mp * 2, hP = mp * 2 + LH + 3 * s + bh + 4 * s + LH * 3 + 2 * s + (tch ? LH + s : 0), [px, py] = place(wP, hP);
        U.menuRect = { x: px, y: py, w: wP, h: hP };
        plate(px, py, wP, hP); text(campSite || duel ? '在此建造' : '在此建塔', px + mp, py + mp - s, COLR.amber);
        const bx0 = px + Math.round((wP - rowW) / 2), by = py + mp + LH + 3 * s;
        kinds.forEach((kind, i) => {
          const price = String(cost(kind)), can = canBuild(kind), bx = bx0 + i * (bwid + gapb);
          const r = button(bx, by, bwid, bh, (campSite ? 'camp-' : 'b') + kind, can, () => {
            if (U.touch && !U.gp.active && m.sel !== kind) { m.sel = kind; sfx('uiHover', m.pad.x, m.pad.z, .8); }
            else if (campSite) doCampBuild(m.pad, kind);
            else doBuild(m.pad, kind);
          }, kind, m.sel === kind);
          const icon = duel ? DUEL_BUILDINGS[kind].icon : campSite ? CAMP[kind].icon : towerVisualCopy(kind).icon, [iw] = PX.iconSize(icon);
          PX.icon(c, icon, bx + Math.round((bwid - iw * s) / 2), by + 6 * s + r.dy, s, can ? 1 : .45);
          if (!tch && !campSite) text('' + (i + 1), bx + 3 * s, by + 2 * s + r.dy, COLR.dim);
          const cw2 = 10 * s + tw(price), cx0 = bx + Math.round((bwid - cw2) / 2);
          PX.icon(c, 'coin', cx0, by + bh - LH - 3 * s + r.dy, s, can ? 1 : .5); text(price, cx0 + 10 * s, by + bh - LH - 3 * s + r.dy, can ? COLR.amber : COLR.red);
          if (r.lit) lit = kind;
        });
        const ls = lines(lit || fk), ty = by + bh + 4 * s;
        text(ls[0], px + mp, ty, lit || fk ? COLR.tx : COLR.dim); text(ls[1], px + mp, ty + LH + s, COLR.dim); if (ls[2]) text(ls[2], px + mp, ty + LH * 2 + s, COLR.dim);
        if (tch && m.sel) {
          const can = canBuild(m.sel);
          text(can ? '再点一次建造' : m.sel === 'supply' && hasSupply ? '每图限建一座' : '金币不足', px + mp, ty + LH * 3 + 2 * s, can ? COLR.amber : COLR.red);
        }
      } else {
        const headquarters = m.headquarters, t = m.tower;
        const level = headquarters ? HERO.level - 1 : t.lvl;
        const name = headquarters ? objectiveName(G.B) : towerVisualCopy(t.kind).name;
        const maxed = level >= 2;
        const upc = maxed ? 0 : headquarters ? HQ_UPGRADES[HERO.level] : t.def.cost[level + 1];
        const building = headquarters && G.B.hqBuild;
        const can = !maxed && G.gold >= upc && (headquarters ? !G.paused && !building : t.state === 'active');
        const refund = headquarters ? 0 : Math.round(t.spent * .6);
        const ul = building ? '升级中' : maxed ? '已满级' : '升级 ' + upc;
        const sl = m.sellArm ? '确认 +' + refund : '出售 +' + refund;
        let stats;
        if (headquarters) {
          stats = [
            { text: `生命 ${G.lives}/${G.maxLives} · ${HQ_DEFENSE[headquartersDefenseKind(G.B)].name}`, color: COLR.tx },
            { text: `已招募 ${HERO.recruited.size} / ${HERO.level}`, color: COLR.dim },
          ];
          if (!maxed) stats.push({ text: `下级：生命 +${HQ_HEALTH[HERO.level + 1] - G.maxLives} · 武将 +1`, color: COLR.ok });
        } else {
          const d = t.def, L1 = level + 1, guard = t.kind === 'guard', songGuard = guard && G.B.bio.song;
          const formation = lvl => SONG_FORMATIONS[lvl].map(role => SONG_DEFENDERS[role].name).join('、');
          const st = songGuard ? formation(level) : guard ? `卫兵 ${d.n[level]} · 生命 ${d.hp[level]}` : `射程 ${d.range[level].toFixed(1)} · 伤害 ${d.dmg[level]}`;
          const nx = maxed ? `击杀 ${t.kills}` : songGuard ? `下级：${formation(L1)}` : guard ? `下级：卫兵 ${d.n[L1]} · 生命 ${d.hp[L1]}` : `下级：射程 ${d.range[L1].toFixed(1)} · 伤害 ${d.dmg[L1]}`;
          stats = [st, nx].flatMap((line, i) => (songGuard ? wrap(line, boxW - mp * 2) : [line]).map(text => ({ text, color: i === 0 ? COLR.tx : maxed ? COLR.dim : COLR.ok })));
        }
        const actions = [{ id: 'up', label: ul, icon: 'upgrade', enabled: can,
          run: headquarters ? doHeadquartersUpgrade : () => doUpgrade(t),
          color: building ? COLR.amber : can ? COLR.tx : maxed ? COLR.dim : COLR.red }];
        if (!headquarters) actions.push({
          id: 'sell', label: sl, measureAs: '确认 +' + refund, icon: 'sell', enabled: true, selected: m.sellArm,
          run: () => { if (!m.sellArm) { m.sellArm = true; sfx('uiHover', t.x, t.z, .8); } else { buzz(16); doSell(t); } },
          color: m.sellArm ? COLR.ember : COLR.tx,
        });
        U.menuRect = BattleWidgets.structureDetails(widgets, {
          title: name, level, lines: stats, actions, buttonHeight: (tch ? 24 : 15) * s,
        });
      }
      c.globalAlpha = 1;
    }
    if (hot && hot.id !== U.hotBtn?.id) sfx('uiHover', CAM.x, CAM.z, .5);
    U.hotBtn = hot;
  }
  return drawBuildMenu;
}
