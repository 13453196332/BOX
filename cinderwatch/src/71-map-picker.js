
const MAP_PICKER = (() => {
  const dialog = document.getElementById('map-picker');
  const options = document.getElementById('map-options');
  const cancel = document.getElementById('map-cancel');
  const form = dialog.querySelector('form'), season = form.elements.season;
  const weather = form.elements.weather, weatherValue = document.getElementById('map-weather-value');
  const showWeatherValue = () => pixelDialogText(weatherValue, `${weather.value}%`);
  weather.addEventListener('input', showWeatherValue);
  const thumbnails = /*__MAP_THUMBNAILS__*/ {};
  const previewOf = key => thumbnails[`${key}-${season.value}`] || thumbnails[key];
  function refreshPreviews() {
    for (const img of options.querySelectorAll('.map-preview')) img.src = previewOf(img.dataset.biome);
  }
  form.querySelector('.season-options').addEventListener('change', refreshPreviews);
  let wasPaused = false, switching = false;

  function open() {
    if (dialog.open || switching) return;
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
