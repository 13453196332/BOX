const HeroCard = (() => {
  function pixelLabel(className) {
    const canvas = document.createElement('canvas');
    canvas.className = `hero-pixel ${className}`;
    canvas.setAttribute('aria-hidden', 'true');
    return canvas;
  }

  function drawLabel(canvas, label, color) {
    const key = `${label}/${color}`;
    if (canvas.dataset.label === key) return;
    canvas.dataset.label = key;
    const scale = 2, width = PX.measure(label);
    canvas.width = width * scale;
    canvas.height = PX.LINE * scale;
    PX.text(canvas.getContext('2d'), label, 0, 0, scale, color);
    canvas.style.setProperty('--glyph-width', `${width / PX.LINE}em`);
  }

  function create(id, { title, action, labels }) {
    const slot = document.createElement('div');
    slot.className = 'hero-slot';
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.hero = id;
    button.title = title;
    button.style.setProperty('--hero-color', HERO_PORTRAIT_COLORS[id].crest);
    button.addEventListener('click', action);
    const copy = document.createElement('span');
    copy.className = 'hero-card-labels';
    const fields = labels.map(className => {
      if (className === 'hero-custom-text' || className === 'hero-duel-state') {
        const span = document.createElement('span');
        span.className = className;
        return span;
      }
      return pixelLabel(className);
    });
    copy.append(...fields);
    button.append(makeHeroPortrait(id), copy);
    slot.append(button);
    return { slot, button, fields };
  }

  return { create, pixelLabel, drawLabel };
})();
