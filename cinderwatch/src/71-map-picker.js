
const MAP_PICKER = (() => {
  const dialog = document.getElementById('map-picker');
  const options = document.getElementById('map-options');
  const cancel = document.getElementById('map-cancel');
  const form = dialog.querySelector('form'), season = form.elements.season;
  const weather = form.elements.weather, weatherValue = document.getElementById('map-weather-value');
  const atlas = document.getElementById('map-atlas'), view = document.getElementById('map-atlas-view');
  const sheet = document.getElementById('map-atlas-sheet'), image = document.getElementById('map-atlas-image');
  const title = document.getElementById('map-atlas-name'), seasonNote = document.getElementById('map-atlas-season');
  const objective = document.getElementById('map-atlas-objective');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const thumbnails = /*__MAP_THUMBNAILS__*/ {};
  const previewOf = key => thumbnails[`${key}-${season.value}`] || thumbnails[key];
  let wasPaused = false, switching = false, fold, drag;
  function showWeatherValue() {
    pixelDialogText(weatherValue, `${weather.value}%`);
    const amount = Number(weather.value) / 100;
    atlas.style.setProperty('--atlas-wind', amount * .42);
    atlas.style.setProperty('--atlas-speed', `${7 - amount * 5}s`);
  }
  function syncAtlas(animate) {
    const bio = MAPS.find(entry => entry.key === form.elements.biome.value);
    if (!bio) return;
    const selected = form.querySelector('.season-options input:checked');
    const ink = selected?.parentElement.style.getPropertyValue('--season') || '#cc9053';
    const src = previewOf(bio.key);
    if (src) image.src = src;
    else image.removeAttribute('src');
    atlas.style.setProperty('--atlas-ink', ink);
    options.style.setProperty('--atlas-option', ink);
    title.textContent = bio.name;
    seasonNote.textContent = selected?.nextElementSibling.textContent || '';
    objective.textContent = bio.objective ? `镇守：${bio.objective}` : '';
    fold?.cancel();
    if (animate && !reducedMotion.matches && sheet.animate) {
      fold = sheet.animate([
        { transform: 'rotateX(-72deg)' },
        { transform: 'rotateX(5deg)', offset: .76 },
        { transform: 'rotateX(0deg)' },
      ], { duration: 460, easing: 'cubic-bezier(.22,.74,.33,1)' });
    }
  }
  function resetTilt() {
    drag = undefined;
    view.removeAttribute('data-dragging');
    view.style.removeProperty('--atlas-x');
    view.style.removeProperty('--atlas-y');
  }
  view.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0 || reducedMotion.matches) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    view.setPointerCapture(e.pointerId);
    view.setAttribute('data-dragging', '');
  });
  view.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    const angle = n => `${Math.max(-17, Math.min(17, n * .24))}deg`;
    view.style.setProperty('--atlas-x', angle(drag.y - e.clientY));
    view.style.setProperty('--atlas-y', angle(e.clientX - drag.x));
  });
  view.addEventListener('lostpointercapture', resetTilt);
  weather.addEventListener('input', showWeatherValue);
  options.addEventListener('change', () => syncAtlas(true));
  form.querySelector('.season-options').addEventListener('change', () => {
    for (const img of options.querySelectorAll('.map-preview')) img.src = previewOf(img.dataset.biome);
    syncAtlas(true);
  });

  function open() {
    if (dialog.open || switching) return;
    document.getElementById('map-warning').textContent = '确认后将结束本局，并在所选地图开始新局。';
    season.value = selectedSeason();
    weather.value = weatherAmount();
    showWeatherValue();
    options.replaceChildren(...MAPS.map(bio => {
      const label = document.createElement('label'), input = document.createElement('input');
      input.type = 'radio'; input.name = 'biome'; input.value = bio.key;
      input.checked = bio.key === G.B.bio.key;
      const caption = document.createElement('span');
      caption.className = 'map-caption';
      const name = document.createElement('span');
      const title = bio.key === 'bagong' ? bio.name : bio.chapter ? `${bio.name} · ${bio.chapter}` : bio.name;
      name.dataset.pixelLabel = '';
      name.textContent = title;
      caption.append(input, name);

      if (thumbnails[bio.key]) {
        const preview = document.createElement('img');
        preview.className = 'map-preview'; preview.alt = '';
        preview.width = 448; preview.height = 224;
        preview.dataset.biome = bio.key; preview.src = previewOf(bio.key);
        label.append(preview);
      }
      if (input.checked) {
        const current = document.createElement('span');
        current.className = 'map-current';
        caption.append(current);
        current.dataset.pixelLabel = '';
        current.textContent = '当前';
      }
      label.append(caption);
      return label;
    }));
    wasPaused = G.paused;
    G.paused = true;
    UI.closeMenu(); UI.dropTouches(); UI.keys.clear();
    dialog.showModal();
    resetTilt();
    syncAtlas(true);
    pixelDialogLabels(dialog);
    cancel.focus({ preventScroll: true });
    dialog.scrollTop = 0;
  }

  cancel.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => { if (!switching) G.paused = wasPaused; });
  form.addEventListener('submit', e => {
    e.preventDefault();
    if (switching) return;
    const biome = new FormData(e.currentTarget).get('biome');
    if (!MAPS.some(b => b.key === biome)) return;
    const params = new URLSearchParams(location.hash.slice(1));
    for (const key of ['board', 'level', 'k', 'ff', 'phase', 'cam']) params.delete(key);
    params.set('biome', biome);
    params.set('season', selectedSeason(season.value));
    params.set('weather', weatherAmount(weather.value));
    switching = true;
    location.replace('#' + params);
    location.reload();
  });
  return { open, active: () => dialog.open };
})();
