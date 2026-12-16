(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const core = globalThis.ScanCore;
  const points = [...document.querySelectorAll('.corner')];
  const modes = [...document.querySelectorAll('[data-mode]')];
  const baseControls = ['choose', 'take-photo', 'example', 'files', 'camera'].map($);
  const pages = [];
  const maxPages = 16;
  const maxInputBytes = 35 * 1024 * 1024;
  let current, previewPixels, busy = false, previewFrame = 0, drag;
  const frame = () => new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));
  const clamp = n => Math.min(1, Math.max(0, n));
  const full = () => [{x:0,y:0},{x:1,y:0},{x:1,y:1},{x:0,y:1}];

  function announce(text, error = false) {
    $('status').textContent = text;
    $('status').classList.toggle('error', error);
  }

  function updateControls() {
    const i = pages.indexOf(current);
    const disabled = busy || !current;
    $('bend-tools').disabled = disabled;
    $('hd').disabled = disabled;
    for (const control of baseControls) control.disabled = busy;
    for (const control of [...points, ...modes, $('auto'), $('export'), $('remove'), $('zoom'), $('strength')]) control.disabled = disabled;
    $('earlier').disabled = disabled || i <= 0;
    $('later').disabled = disabled || i >= pages.length - 1;
    for (const button of $('pages').children) button.disabled = busy;
    $('workbench').hidden = !current;
    $('page-controls').hidden = !pages.length;
  }

  function showPages() {
    $('count').textContent = `${pages.length} 页`;
    const entries = pages.map((page, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = `${index + 1} · ${page.name}`;
      button.title = page.name;
      button.setAttribute('aria-pressed', String(page === current));
      button.addEventListener('click', () => {
        if (page === current) return;
        void run('正在打开页面…', async () => {
          await open(page);
          describe(page);
        });
      });
      return button;
    });
    $('pages').replaceChildren(...entries);
    updateControls();
  }

  async function run(label, work) {
    if (busy || !core) return;
    busy = true;
    drag = undefined;
    updateControls();
    announce(label);
    try {
      await frame();
      await work();
    } catch (error) {
      console.error(error);
      announce('处理未完成。请重试，或换一张较小的 JPG / PNG 图片。', true);
    } finally {
      busy = false;
      updateControls();
    }
  }

  function canvasFor(image, maxSide, canvas = document.createElement('canvas')) {
    const w = image.naturalWidth || image.width, h = image.naturalHeight || image.height;
    const scale = Math.min(1, maxSide / Math.max(w, h));
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    const ctx = canvas.getContext('2d', {alpha:false, willReadFrequently:true});
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
  }

  function imageData(canvas) {
    return canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
  }

  async function decode(blob) {
    const url = URL.createObjectURL(blob);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      if (Math.min(img.naturalWidth, img.naturalHeight) < 32) throw new Error('Small image');
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function jpeg(canvas, quality) {
    return new Promise((resolve, reject) => canvas.toBlob(
      blob => blob ? resolve(blob) : reject(new Error('JPEG encoding failed')), 'image/jpeg', quality));
  }

  function detect(page) {
    const corners = core.detect(previewPixels);
    page.bend = undefined;
    page.corners = corners || full();
    page.detected = Boolean(corners);
  }

  function describe(page, prefix = '') {
    const label = page.sample ? '这是示例照片，导入自己的照片时会自动替换示例。' : '';
    const result = page.detected ? '已识别纸边，可拖动四角微调。' : '未能确认纸边，暂用整张照片；可手动拖动四角。';
    announce([prefix, label, result].filter(Boolean).join(' '));
  }

  async function open(page) {
    const image = await decode(page.blob);
    const canvas = canvasFor(image, 1100, $('source'));
    $('crop').style.setProperty('--ratio', canvas.width / canvas.height);
    previewPixels = imageData(canvas);
    current = page;
    if (!page.corners) detect(page);
    showPages();
    updateOutline();
    showBend();
    paintPreview();
  }

  function updateOutline() {
    const polygon = current.corners.map(({x,y}, index) => {
      points[index].style.left = `${x * 100}%`;
      points[index].style.top = `${y * 100}%`;
      return `${x * 100},${y * 100}`;
    });
    $('polygon').setAttribute('points', polygon.join(' '));
    $('shade').setAttribute('d', `M0 0H100V100H0Z M${polygon.join('L')}Z`);
  }

  function writePixels(result, canvas) {
    canvas.width = result.width;
    canvas.height = result.height;
    canvas.getContext('2d', {alpha:false}).putImageData(new ImageData(result.data, result.width, result.height), 0, 0);
  }

  function paintPreview() {
    if (!current) return;
    try {
      const bend = effectiveBend(current,current.corners,previewPixels);
      if (current.bend === undefined) showBend();
      const result = core.render(previewPixels, current.corners, current.mode, 1100, current.strength, bend, $('hd').checked);
      writePixels(result, $('preview'));
      $('preview').style.setProperty('--ratio', result.width / result.height);
      $('strength-control').hidden = !['document','color-doc'].includes(current.mode);
      $('color-doc-hint').hidden = current.mode !== 'color-doc';
      $('strength').value = Math.round((current.strength ?? .75) * 100);
      $('level').value = `${$('strength').value}%`;
      for (const button of modes) button.setAttribute('aria-pressed', String(button.dataset.mode === current.mode));
    } catch (error) {
      console.error(error);
      announce('暂时无法生成预览，请重新识别纸边或调整四角。', true);
    }
  }

  function schedulePreview() {
    if (previewFrame) return;
    previewFrame = requestAnimationFrame(() => {
      previewFrame = 0;
      paintPreview();
    });
  }

  function moveCorner(index, x, y) {
    const next = current.corners.slice();
    next[index] = {x:clamp(x), y:clamp(y)};
    if (!core.valid(next)) return;
    current.corners = next;
    if (current.bend?.kind === 'auto') {
      current.bend = undefined;
    }
    updateOutline();
  }

  points.forEach((button, index) => {
    button.addEventListener('pointerdown', event => {
      if (!current || busy || drag || event.button !== 0) return;
      const rect = $('crop').getBoundingClientRect(), point = current.corners[index];
      drag = {id:event.pointerId, dx:event.clientX - rect.left - rect.width * point.x,
        dy:event.clientY - rect.top - rect.height * point.y};
      button.setPointerCapture(event.pointerId);
    });
    button.addEventListener('pointermove', event => {
      if (event.pointerId !== drag?.id || !button.hasPointerCapture(event.pointerId)) return;
      const box = $('crop').getBoundingClientRect();
      moveCorner(index, (event.clientX - box.left - drag.dx) / box.width, (event.clientY - box.top - drag.dy) / box.height);
    });
    button.addEventListener('lostpointercapture', event => {
      if (event.pointerId !== drag?.id) return;
      drag = undefined;
      schedulePreview();
    });
    button.addEventListener('keydown', event => {
      const direction = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];
      if (!direction || busy || !current) return;
      event.preventDefault();
      const {x,y} = current.corners[index], step = event.shiftKey ? .02 : .004;
      moveCorner(index, x + step * direction[0], y + step * direction[1]);
      schedulePreview();
    });
  });

  function sampleCanvas() {
    const canvas = document.createElement('canvas');
    // Keep enough source pixels for the small printed Chinese characters.
    const scale = 2;
    canvas.width = 920*scale; canvas.height = 720*scale;
    const ctx = canvas.getContext('2d');
    ctx.scale(scale,scale);
    const desk = ctx.createLinearGradient(0, 0, 920, 720);
    desk.addColorStop(0, '#3e5b52'); desk.addColorStop(1, '#182f2c');
    ctx.fillStyle = desk;
    ctx.fillRect(0, 0, 920, 720);
    ctx.fillStyle = '#ffffff0b';
    for (let y = 8; y < 720; y += 15) ctx.fillRect(0, y, 920, 1);
    ctx.beginPath();
    ctx.moveTo(260, 65); ctx.lineTo(711, 118); ctx.lineTo(655, 661); ctx.lineTo(183, 608);
    ctx.closePath();
    ctx.save();
    ctx.shadowColor = '#091f1d99'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 11;
    ctx.fillStyle = '#f8f5e5'; ctx.fill();
    ctx.restore();
    ctx.save(); ctx.clip();
    ctx.transform(1,.117,-.133,1,260,65);
    ctx.fillStyle = '#355d4f'; ctx.font = 'bold 15px monospace';
    ctx.fillText('BOX LAB  /  SAMPLE DOCUMENT', 36, 66);
    ctx.fillStyle = '#25312e'; ctx.font = 'bold 45px sans-serif';
    ctx.fillText('扫描示例', 32, 126);
    ctx.font = '17px sans-serif';
    ctx.fillText('试试拉正纸张边缘、淡化阴影和增强字迹。', 34, 167);
    ctx.fillStyle = '#4f5b54'; ctx.fillRect(32, 196, 378, 2);
    const lines = ['01  确认边缘：四个角贴住纸张。', '02  文档增强：让文字与纸底分开。', '03  保留彩色：查看印章和手写标注。', '04  导出 PDF：依页面顺序保存。'];
    ctx.font = '19px sans-serif';
    lines.forEach((line, index) => {
      ctx.fillStyle = '#26352e'; ctx.fillText(line, 34, 240 + index * 49);
      ctx.fillStyle = '#9daba0'; ctx.fillRect(34, 255 + index * 49, 374, .8);
    });
    ctx.fillStyle = '#69756d'; ctx.font = '14px monospace'; ctx.fillText('EXAMPLE / 01', 35, 477);
    ctx.save(); ctx.translate(333, 440); ctx.rotate(-.16);
    ctx.strokeStyle = '#a52c3d'; ctx.lineWidth = 2.7;
    ctx.strokeRect(-54, -22, 108, 44); ctx.strokeRect(-49, -17, 98, 34);
    ctx.fillStyle = '#a52c3d'; ctx.font = 'bold 18px sans-serif'; ctx.fillText('彩色印章', -36, 6);
    ctx.restore();
    ctx.setTransform(scale,0,0,scale,0,0);
    const shadow = ctx.createLinearGradient(90, 370, 760, 480);
    shadow.addColorStop(0, '#2d342994'); shadow.addColorStop(.42, '#28373047'); shadow.addColorStop(.76, '#36413400'); shadow.addColorStop(1, '#28373013');
    ctx.fillStyle = shadow; ctx.fillRect(0, 0, 920, 720);
    ctx.restore();
    return canvas;
  }

  function addSample() {
    return run('正在打开示例…', async () => {
      let page = pages.find(item => item.sample);
      if (!page) {
        if (pages.length >= maxPages) return announce(`最多可添加 ${maxPages} 页。`, true);
        page = {name:'扫描示例', blob:await jpeg(sampleCanvas(), .95), mode:'color-doc', sample:true};
        pages.push(page);
      }
      await open(page);
      if (pages.length === 1) describe(page);
      else announce('已加入示例页；不想把它导出时，可点击「移除当前页」。');
    });
  }

  function importFiles(files) {
    if (!files.length) return;
    void run('正在读取图片…', async () => {
      const replaceSample = pages.length === 1 && pages[0].sample;
      const capacity = maxPages - (replaceSample ? 0 : pages.length);
      const added = [];
      let failed = 0, skipped = 0;
      for (const file of files) {
        if (added.length >= capacity) { skipped++; continue; }
        try {
          if (file.size > maxInputBytes || (file.type && !file.type.startsWith('image/')) || file.type === 'image/svg+xml') throw new Error('Unsupported file');
          await decode(file);
          added.push({name:file.name, blob:file, mode:'color-doc'});
        } catch {
          failed++;
        }
      }
      const warning = [failed && `${failed} 张无法读取（单张限 35 MB，HEIC 支持因浏览器而异）`, skipped && `${skipped} 张超出 ${maxPages} 页限制`].filter(Boolean);
      if (!added.length) return announce(warning.join('；') + '。', true);
      if (replaceSample) pages.length = 0;
      pages.push(...added);
      await open(added[0]);
      describe(current, `已导入 ${added.length} 张。${warning.length ? `${warning.join('；')}。` : ''}`);
    });
  }

  $('choose').onclick = () => $('files').click();
  $('take-photo').onclick = () => $('camera').click();
  $('example').onclick = addSample;
  for (const id of ['files','camera']) $(id).addEventListener('change', event => {
    const files = [...event.target.files];
    event.target.value = '';
    importFiles(files);
  });
  function fileDrag(event) { return Array.from(event.dataTransfer?.types || []).includes('Files'); }
  window.addEventListener('dragover', event => { if (fileDrag(event)) event.preventDefault(); });
  window.addEventListener('drop', event => { if (fileDrag(event)) event.preventDefault(); });
  $('drop-zone').addEventListener('dragover', event => {
    if (!fileDrag(event)) return;
    event.dataTransfer.dropEffect = busy ? 'none' : 'copy';
    $('drop-zone').classList.toggle('dragover', !busy);
  });
  $('drop-zone').addEventListener('dragleave', event => {
    if (!$('drop-zone').contains(event.relatedTarget)) $('drop-zone').classList.remove('dragover');
  });
  $('drop-zone').addEventListener('drop', event => {
    $('drop-zone').classList.remove('dragover');
    importFiles([...event.dataTransfer.files]);
  });

  $('auto').onclick = () => {
    detect(current);
    showBend();
    updateOutline();
    schedulePreview();
    describe(current);
  };
  for (const button of modes) button.onclick = () => {
    current.mode = button.dataset.mode;
    showBend();
    schedulePreview();
  };
  $('strength').oninput = () => {
    current.strength = $('strength').valueAsNumber / 100;
    $('level').value = `${$('strength').value}%`;
    schedulePreview();
  };
  $('hd').onchange = () => {
    $('hd-hint').textContent = $('hd').checked
      ? '增强小字边缘，导出时最多放大 2 倍。「仅拉正」保留原始效果。'
      : '已关闭高清增强。按常规尺寸导出，处理更快。';
    schedulePreview();
  };
  function effectiveBend(page,corners,pixels) {
    if (page.bend !== undefined || page.mode === 'original') return page.bend;
    if (page.autoCorners !== corners) {
      const estimate = core.estimateBend(pixels,corners);
      page.autoCorners = corners;
      page.autoBend = estimate ? {kind:'auto',...estimate} : null;
    }
    return page.autoBend;
  }
  function showBend(message) {
    const bend = current.bend, manual = bend && bend.kind !== 'auto';
    $('shape').value = bend?.kind || (bend === null ? 'off' : 'default');
    const auto = bend === undefined && current.mode !== 'original' && current.autoCorners === current.corners ? current.autoBend : null;
    $('straighten').setAttribute('aria-pressed', String(!!auto || bend?.kind === 'auto'));
    $('bend-manual').hidden = $('axis').hidden = !manual;
    if (manual) {
      $('axis').value = bend.axis;
      $('position').value = Math.round(bend.position*100);
      $('amount').value = Math.round(bend.amount*1000);
      $('where').value = `${$('position').value}%`;
      $('how-much').value = `${Number($('amount').value)/10}%`;
    }
    $('bend-note').textContent = message || (manual
      ? '先对准弯折位置，再左右滑动幅度，直到字行或表格线变直。'
      : bend ? '已按本页字行校正。选择「关闭校正」可还原。'
      : auto ? `已自动展平${auto.knots ? `，按 ${auto.knots.length} 个高度分别校正` : ''}。选择「关闭校正」可查看差别。`
      : bend === undefined && current.mode !== 'original' ? '未检测到可靠的弯曲，已保留原形。可手调弧面或折痕。'
      : '书页或折纸先试自动拉直。字行较少时，可手调弧面或折痕。');
  }
  $('straighten').onclick = () => void run('正在分析字行走向…', async () => {
    const field = core.estimateBend(previewPixels, current.corners);
    if (field) current.bend = {kind:'auto', ...field};
    showBend(field ? '' : '没有找到足够清晰的弯曲字行，保留原设置。可选择手调弧面或折痕。');
    paintPreview();
    announce(field ? '已拉直当前页字行，导出时会保留校正。' : '未找到可靠的弯曲字行。');
  });
  $('shape').onchange = () => {
    const kind = $('shape').value;
    current.bend = kind === 'default' ? undefined : kind === 'off' ? null : {kind, axis:'y', position:.5, amount:0};
    showBend();
    schedulePreview();
    announce(kind === 'default' ? '弯曲校正已恢复为跟随增强模式。' : current.bend ? '可对照预览调整弯折位置和幅度。' : '已关闭当前页弯曲校正。');
  };
  for (const id of ['position','amount','axis']) $(id).oninput = () => {
    Object.assign(current.bend, {axis:$('axis').value, position:$('position').valueAsNumber/100,
      amount:$('amount').valueAsNumber/1000});
    showBend();
    schedulePreview();
  };
  async function renderPage(page, target) {
    const image = await decode(page.blob);
    const needsBend = page.mode !== 'original' && page.bend === undefined && page.autoCorners !== page.corners;
    const analysis = !page.corners || needsBend ? imageData(canvasFor(image, 1100)) : null;
    const corners = page.corners || core.detect(analysis) || full();
    const bend = effectiveBend(page,corners,analysis);
    const high = $('hd').checked && page.mode !== 'original';
    const maxInput = high ? Math.min(3600, Math.floor(Math.sqrt(10000000 *
      Math.max(image.naturalWidth,image.naturalHeight)/Math.min(image.naturalWidth,image.naturalHeight)))) : 3000;
    const photo = canvasFor(image, maxInput);
    const pixels = imageData(photo);
    photo.width = photo.height = 1;
    writePixels(core.render(pixels, corners, page.mode, high ? 3508 : 2800, page.strength, bend, high), target);
  }
  $('zoom').onclick = () => void run('正在生成高清预览…', async () => {
    const canvas = $('large-preview');
    await renderPage(current, canvas);
    $('page-size').textContent = `导出分辨率 ${canvas.width} × ${canvas.height}`;
    $('detail').showModal();
    canvas.parentElement.scrollTo(0, 0);
    announce('可滑动查看扫描细节。');
  });
  $('close-detail').onclick = () => $('detail').close();
  $('detail').onclose = () => {
    $('large-preview').width = $('large-preview').height = 1;
    describe(current);
  };
  $('remove').onclick = () => void run('正在移除页面…', async () => {
    const index = pages.indexOf(current);
    const next = pages[index + 1] || pages[index - 1];
    if (next) await open(next);
    else { current = undefined; previewPixels = undefined; }
    pages.splice(index, 1);
    showPages();
    announce(pages.length ? '已移除页面。' : '没有待扫描页面，请导入照片或打开示例。');
  });
  for (const [id, step] of [['earlier', -1], ['later', 1]]) $(id).onclick = () => {
    const index = pages.indexOf(current), next = index + step;
    [pages[index], pages[next]] = [pages[next], pages[index]];
    showPages();
    announce(`已移动到第 ${next + 1} 页。`);
  };
  $('export').onclick = () => void run('正在准备 PDF…', async () => {
    const output = [];
    const target = document.createElement('canvas');
    for (const [index, page] of pages.entries()) {
      announce(`正在生成第 ${index + 1} / ${pages.length} 页…`);
      await frame();
      await renderPage(page, target);
      output.push({width:target.width, height:target.height, jpeg:new Uint8Array(await (await jpeg(target, .96)).arrayBuffer())});
    }
    const url = URL.createObjectURL(core.pdf(output));
    const link = document.createElement('a');
    link.href = url;
    link.download = `文档扫描-${new Date().toLocaleDateString('sv-SE')}.pdf`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    announce(`已生成 ${pages.length} 页 PDF。`);
  });

  if (core) void addSample();
  else {
    for (const control of baseControls) control.disabled = true;
    announce('扫描组件未加载，请重新打开页面。', true);
  }
})();
