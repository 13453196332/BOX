(() => {
  const years = 80;
  const weeksPerYear = 52;
  const totalWeeks = years * weeksPerYear;
  const millisecondsPerWeek = 7 * 24 * 60 * 60 * 1000;
  const form = document.getElementById('life-form');
  const birthYear = document.getElementById('birth-year');
  const birthMonth = document.getElementById('birth-month');
  const birthDay = document.getElementById('birth-day');
  const dateFields = [birthYear, birthMonth, birthDay];
  const views = [...document.querySelectorAll('.life-legend button')];
  const error = document.getElementById('life-error');
  const result = document.getElementById('life-result');
  const grid = document.getElementById('life-grid');
  const weekTip = document.getElementById('life-week-tip');
  const weekLabel = weekTip.querySelector('strong');
  const weekRange = weekTip.querySelector('span');
  const formatDate = new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric', month: 'numeric', day: 'numeric', timeZone: 'UTC',
  });
  let gridBirthDate;
  let hoveredCell;

  function hideWeekTip() {
    weekTip.hidden = true;
    hoveredCell = null;
  }

  grid.addEventListener('pointerover', event => {
    const cell = event.target.closest('.life-cell');
    if (event.pointerType === 'touch' || !cell) {
      hideWeekTip();
      return;
    }
    if (cell === hoveredCell) return;
    hoveredCell = cell;
    const index = Number(cell.dataset.week);
    const start = gridBirthDate + index * millisecondsPerWeek;
    const end = start + 6 * (millisecondsPerWeek / 7);
    weekLabel.textContent = `第 ${formatCount.format(index + 1)} 周`;
    weekRange.textContent = `${formatDate.format(start)} 至 ${formatDate.format(end)}`;
    weekTip.hidden = false;

    const { width, height } = weekTip.getBoundingClientRect();
    const edge = 8;
    const left = Math.max(edge, Math.min(event.clientX + 12, document.documentElement.clientWidth - width - edge));
    const below = event.clientY + 12;
    const top = below + height <= innerHeight - edge ? below : Math.max(edge, event.clientY - height - 12);
    weekTip.style.left = `${left}px`;
    weekTip.style.top = `${top}px`;
  });
  grid.addEventListener('pointerleave', hideWeekTip);
  addEventListener('scroll', hideWeekTip, { passive: true });
  addEventListener('resize', hideWeekTip);
  const replayButton = document.getElementById('life-replay');
  const replayProgress = document.getElementById('life-replay-progress');
  const replayStatus = document.getElementById('life-replay-status');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let replay;
  let filledWeeks = 0;
  const formatCount = new Intl.NumberFormat('zh-CN');
  const formatPercent = new Intl.NumberFormat('zh-CN', { style: 'percent', maximumFractionDigits: 2 });

  function calendarTime(year, month, day) {
    // Compare calendar dates in UTC so daylight saving cannot shift a week boundary.
    const date = new Date(0);
    return date.setUTCFullYear(year, month - 1, day);
  }

  function setOptions(select, placeholder, values, suffix) {
    const previous = select.value;
    select.replaceChildren(new Option(placeholder, ''), ...values.map(value => new Option(`${value}${suffix}`, value)));
    select.value = values.includes(Number(previous)) ? previous : '';
  }

  function updateDateFields() {
    const today = new Date();
    const year = Number(birthYear.value);
    const currentYear = today.getFullYear();
    const maxMonth = year === currentYear ? today.getMonth() + 1 : 12;
    setOptions(birthMonth, '月', Array.from({ length: maxMonth }, (_, i) => i + 1), '月');
    const month = Number(birthMonth.value);
    const maxDay = year === currentYear && month === maxMonth
      ? today.getDate()
      : new Date(calendarTime(year, month + 1, 0)).getUTCDate();
    setOptions(birthDay, '日', Array.from({ length: month && year ? maxDay : 0 }, (_, i) => i + 1), '日');
    birthMonth.disabled = !year;
    birthDay.disabled = !year || !month;
  }

  function setView(name) {
    grid.dataset.view = name;
    views.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.view === name)));
  }

  function finishReplay() {
    if (!replay) return;
    cancelAnimationFrame(replay.frame);
    for (let i = replay.count; i < filledWeeks; i++) replay.cells[i].classList.add('is-past');
    replay.row?.classList.remove('is-replay-current');
    const today = replay.cells[Math.min(filledWeeks, totalWeeks - 1)];
    today.classList.add('is-today');
    if (!reducedMotion.matches) today.parentElement.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    replay = undefined;
    replayButton.textContent = '再次回放';
    replayProgress.textContent = '';
    replayStatus.textContent = `停在今天 · 周历还剩 ${formatCount.format(totalWeeks - filledWeeks)} 周`;
  }

  function startReplay() {
    if (replay) { finishReplay(); return; }
    const cells = [...grid.querySelectorAll('.life-cell')];
    setView('all');
    grid.querySelector('.is-today')?.classList.remove('is-today');
    replay = { cells, count: 0, frame: 0, row: null };
    replayStatus.textContent = '';
    if (reducedMotion.matches || !filledWeeks) { finishReplay(); return; }
    for (let i = 0; i < filledWeeks; i++) cells[i].classList.remove('is-past');
    replayButton.textContent = '跳到今天';
    const started = performance.now();
    const first = Math.min(8, filledWeeks);
    const firstPhase = first * 95;
    const duration = filledWeeks <= first ? firstPhase : 4400;
    function tick(now) {
      // The first animation frame can carry a timestamp from before the click handler ran.
      const time = Math.max(0, now - started);
      if (time >= duration) { finishReplay(); return; }
      const progress = Math.max(0, (time - firstPhase) / (duration - firstPhase || 1));
      const weeks = time < firstPhase ? Math.floor(time / 95) : first + (filledWeeks - first) * progress ** 2;
      const step = weeks < weeksPerYear ? 1 : weeksPerYear;
      const count = Math.min(filledWeeks, Math.floor(weeks / step) * step);
      if (count !== replay.count) {
        for (let i = replay.count; i < count; i++) cells[i].classList.add('is-past');
        replay.count = count;
        replayProgress.textContent = `${formatCount.format(count)} 周`;
        const row = cells[count - 1].parentElement;
        if (row !== replay.row) {
          replay.row?.classList.remove('is-replay-current');
          replay.row = row;
          row.classList.add('is-replay-current');
          row.scrollIntoView({ block: 'nearest', behavior: 'instant' });
        }
      }
      replay.frame = requestAnimationFrame(tick);
    }
    replayProgress.textContent = '0 周';
    replay.frame = requestAnimationFrame(tick);
  }

  function renderGrid(filledWeeks) {
    const rows = document.createDocumentFragment();
    for (let year = 0; year < years; year++) {
      const row = document.createElement('div');
      row.className = 'life-row';
      row.style.setProperty('--fold-delay', `${year * 6}ms`);
      if (year % 10 === 0) row.dataset.age = year;
      for (let week = 0; week < weeksPerYear; week++) {
        const cell = document.createElement('span');
        cell.className = 'life-cell';
        const index = year * weeksPerYear + week;
        cell.dataset.week = index;
        if (index < filledWeeks) cell.classList.add('is-past');
        row.append(cell);
      }
      rows.append(row);
    }
    grid.replaceChildren(rows);
  }

  const latestYear = new Date().getFullYear();
  const yearOptions = Array.from({ length: latestYear }, (_, i) => latestYear - i);
  setOptions(birthYear, '年', yearOptions, '年');
  updateDateFields();
  dateFields.forEach(field => {
    field.addEventListener('change', () => {
      if (field !== birthDay) updateDateFields();
      error.textContent = '';
    });
    field.addEventListener('invalid', () => {
      error.textContent = '请选择完整的出生日期。';
    });
  });
  replayButton.addEventListener('click', startReplay);
  reducedMotion.addEventListener('change', event => { if (event.matches) finishReplay(); });
  views.forEach(button => button.addEventListener('click', () => {
    finishReplay();
    setView(button.dataset.view);
  }));
  form.addEventListener('submit', event => {
    event.preventDefault();
    const now = new Date();
    const today = calendarTime(now.getFullYear(), now.getMonth() + 1, now.getDate());
    if (dateFields.some(field => !field.value)) {
      error.textContent = '请选择完整的出生日期。';
      return;
    }
    const birthDate = calendarTime(...dateFields.map(field => Number(field.value)));
    if (birthDate > today) {
      error.textContent = '出生日期不能晚于今天。';
      return;
    }

    const elapsed = Math.floor((today - birthDate) / millisecondsPerWeek);
    const filled = Math.min(elapsed, totalWeeks);
    document.getElementById('past-weeks').textContent = formatCount.format(elapsed);
    document.getElementById('future-weeks').textContent = formatCount.format(totalWeeks - filled);
    document.getElementById('life-percent').textContent = formatPercent.format(filled / totalWeeks);
    document.getElementById('life-note').hidden = elapsed <= totalWeeks;
    finishReplay();
    filledWeeks = filled;
    replayButton.textContent = '回放已度过的时间';
    replayStatus.textContent = '';
    hideWeekTip();
    gridBirthDate = birthDate;
    renderGrid(filled);
    result.hidden = false;
  });
})();
