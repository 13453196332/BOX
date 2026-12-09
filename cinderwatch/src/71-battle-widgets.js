const BattleWidgets = {
  meter(c, { x, y, width, height, border, background, color, fill }) {
    c.fillStyle = background;
    c.fillRect(x - border, y - border, width + 2 * border, height + 2 * border);
    c.fillStyle = color;
    c.fillRect(x, y, fill, height);
  },

  structureDetails(ui, { title, lines, actions = [], status, level, minWidth = 0, rowGap = 6, buttonHeight }) {
    const { c, s, LH, mp, text, tw, colors, place, plate, button } = ui;
    const gap = 3 * s, iconW = 9 * s;
    const actionW = Math.max(0, ...actions.map(a => Math.max(tw(a.label), tw(a.measureAs || '')))) + iconW + 11 * s;
    const rowWidth = actions.length ? actionW * actions.length + gap * (actions.length - 1) : tw(status || '');
    const w = Math.max(minWidth, rowWidth, tw(title) + (level == null ? 0 : 26 * s), ...lines.map(l => tw(l.text))) + mp * 2;
    const by0 = mp + LH * (lines.length + 1) + rowGap * s;
    const h = by0 + (status ? LH : buttonHeight) + mp;
    const [x, y] = place(w, h), bx = x + mp, by = y + by0;
    plate(x, y, w, h);
    text(title, bx, y + mp - s, colors.amber);
    if (level != null) for (let i = 0; i < 3; i++) {
      PX.icon(c, i <= level ? 'star' : 'starEmpty', x + w - mp - (3 - i) * 6 * s, y + mp, s);
    }
    lines.forEach((l, i) => text(l.text, bx, y + mp + LH * (i + 1) + (level == null ? 0 : s), l.color));
    if (status) text(status, bx, by, colors.dim);
    const bw = actions.length ? Math.floor((w - mp * 2 - gap * (actions.length - 1)) / actions.length) : 0;
    actions.forEach((a, i) => {
      const x = bx + i * (bw + gap);
      const r = button(x, by, bw, buttonHeight, a.id, a.enabled, a.run, null, a.selected);
      const tx = x + (a.center ? Math.round((bw - tw(a.label) - 12 * s) / 2) : 4 * s);
      const ty = by + Math.round((buttonHeight - LH) / 2) + r.dy;
      PX.icon(c, a.icon, tx, ty, s, a.enabled ? 1 : a.disabledOpacity ?? .4);
      text(a.label, tx + iconW + 3 * s, ty, a.color);
    });
    return { x, y, w, h };
  },
};
