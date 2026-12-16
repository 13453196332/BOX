(() => {
  'use strict';

  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
  const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const area = (poly) => Math.abs(poly.reduce((sum, point, i) => {
    const next = poly[(i + 1) % poly.length];
    return sum + point.x * next.y - point.y * next.x;
  }, 0)) / 2;
  const luminance = (r, g, b) => (54 * r + 183 * g + 19 * b) / 256;

  function valid(corners) {
    if (!Array.isArray(corners) || corners.length !== 4) return false;
    for (const p of corners) {
      if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y) ||
          p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1) return false;
    }
    const sign = Math.sign(cross(corners[0], corners[1], corners[2]));
    for (let i = 0; i < 4; i++) {
      if (distance(corners[i], corners[(i + 1) % 4]) < 0.006 ||
          sign * cross(corners[i], corners[(i + 1) % 4], corners[(i + 2) % 4]) < 0.0001) return false;
    }
    return area(corners) >= 0.001;
  }

  function hasPixels(image) {
    return image && Number.isSafeInteger(image.width) && image.width > 0 &&
      Number.isSafeInteger(image.height) && image.height > 0 &&
      image.data && image.data.length >= image.width * image.height * 4;
  }

  function percentile(hist, count, fraction) {
    const target = Math.ceil(count * fraction);
    let sum = 0;
    for (let i = 0; i < hist.length; i++) {
      sum += hist[i];
      if (sum >= target) return i;
    }
    return hist.length - 1;
  }

  function convexHull(points) {
    points.sort((a, b) => a.x - b.x || a.y - b.y);
    const half = (ordered) => {
      const hull = [];
      for (const point of ordered) {
        while (hull.length >= 2 && cross(hull[hull.length - 2], hull[hull.length - 1], point) <= 0) hull.pop();
        hull.push(point);
      }
      hull.pop();
      return hull;
    };
    return half(points).concat(half(points.reverse()));
  }

  function reduceHull(hull) {
    const quad = hull.slice();
    // Remove the least significant triangle until only the four dominant vertices remain.
    while (quad.length > 4) {
      let lowest = Infinity, remove = 0;
      for (let i = 0; i < quad.length; i++) {
        const cost = cross(quad[(i + quad.length - 1) % quad.length], quad[i], quad[(i + 1) % quad.length]);
        if (cost < lowest) { lowest = cost; remove = i; }
      }
      quad.splice(remove, 1);
    }
    return quad;
  }

  function detect(image) {
    if (!hasPixels(image)) return null;
    const scale = Math.min(1, 310 / Math.max(image.width, image.height));
    const w = Math.round(image.width * scale), h = Math.round(image.height * scale);
    if (Math.min(w, h) < 24) return null;

    const count = w * h;
    const raw = new Uint8Array(count), gray = new Uint8Array(count);
    const hist = new Uint32Array(256);
    const src = image.data;
    // Average four subpixel samples on reduction, then blur by one analysis pixel.
    const reductionX = image.width / w, reductionY = image.height / h;
    for (let y = 0; y < h; y++) {
      const a = Math.floor((y + 0.25) * reductionY) * image.width;
      const b = Math.floor((y + 0.75) * reductionY) * image.width;
      for (let x = 0; x < w; x++) {
        const c = Math.floor((x + 0.25) * reductionX), d = Math.floor((x + 0.75) * reductionX);
        let value = 0;
        for (const row of [a, b]) for (const col of [c, d]) {
          const k = 4 * (row + col);
          const alpha = src[k + 3] / 255;
          value += 255 + (luminance(src[k], src[k + 1], src[k + 2]) - 255) * alpha;
        }
        raw[y * w + x] = Math.round(value / 4);
      }
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const value = x && y && x + 1 < w && y + 1 < h
        ? (4 * raw[i] + raw[i - 1] + raw[i + 1] + raw[i - w] + raw[i + w] + 4) >> 3 : raw[i];
      gray[i] = value;
      hist[value]++;
    }

    // A close-up sheet can leave very little desk visible around the edges.
    const dark = percentile(hist, count, 0.04), light = percentile(hist, count, 0.96);
    const range = light - dark;
    if (range < 12 || light < 75) return null;
    const thresholds = [...new Set([0.24, 0.38, 0.52, 0.67, 0.81, 0.91, 0.95].map(
      (weight) => Math.round(dark + weight * range),
    ))];
    const visited = new Uint8Array(count), queue = new Int32Array(count);
    const rowMin = new Int16Array(h), rowMax = new Int16Array(h);

    function at(x, y) {
      return gray[clamp(Math.round(y), 0, h - 1) * w + clamp(Math.round(x), 0, w - 1)];
    }

    function edgeQuality(quad) {
      const n = 19;
      const step = clamp(Math.min(w, h) * 0.018, 2.4, 5.6);
      let total = 0;
      for (let i = 0; i < 4; i++) {
        const a = quad[i], b = quad[(i + 1) % 4];
        const len = distance(a, b);
        if (len < Math.min(w, h) * 0.16) return 0;
        const nx = (a.y - b.y) / len, ny = (b.x - a.x) / len;
        let supported = 0, contrast = 0, measurable = 0;
        for (let s = 0; s < n; s++) {
          const t = 0.09 + 0.82 * s / (n - 1);
          const x = a.x + t * (b.x - a.x), y = a.y + t * (b.y - a.y);
          if (x - step * nx < 1 || y - step * ny < 1 || x - step * nx > w - 2 || y - step * ny > h - 2) continue;
          measurable++;
          const near = at(x + step * nx, y + step * ny) - at(x - step * nx, y - step * ny);
          const wide = at(x + 1.7 * step * nx, y + 1.7 * step * ny) - at(x - 1.7 * step * nx, y - 1.7 * step * ny);
          const jump = Math.max(near, 0.75 * wide);
          if (jump >= 9) supported++;
          contrast += clamp(jump, 0, 60) / 60;
        }
        // Require convincing light-on-dark transitions along every side, not just a bounding box.
        if (measurable < n * 0.75 || supported < n * 0.53) return 0;
        total += (supported + contrast) / (2 * n);
      }
      return total / 4;
    }

    let best = null, bestScore = 0;
    for (const threshold of thresholds) {
      visited.fill(0);
      for (let start = 0; start < count; start++) {
        if (visited[start] || gray[start] < threshold) continue;
        visited[start] = 1;
        queue[0] = start;
        rowMin.fill(w);
        rowMax.fill(-1);
        let size = 1, top = h, bottom = -1;
        for (let p = 0; p < size; p++) {
          const i = queue[p], y = Math.floor(i / w), x = i - y * w;
          if (x < rowMin[y]) rowMin[y] = x;
          if (x > rowMax[y]) rowMax[y] = x;
          if (y < top) top = y;
          if (y > bottom) bottom = y;
          if (x && !visited[i - 1] && gray[i - 1] >= threshold) {
            visited[i - 1] = 1; queue[size++] = i - 1;
          }
          if (x + 1 < w && !visited[i + 1] && gray[i + 1] >= threshold) {
            visited[i + 1] = 1; queue[size++] = i + 1;
          }
          if (y && !visited[i - w] && gray[i - w] >= threshold) {
            visited[i - w] = 1; queue[size++] = i - w;
          }
          if (y + 1 < h && !visited[i + w] && gray[i + w] >= threshold) {
            visited[i + w] = 1; queue[size++] = i + w;
          }
        }
        if (size < count * 0.095 || size > count * 0.97 || bottom - top < h * 0.2) continue;
        const boundary = [];
        for (let y = top; y <= bottom; y++) {
          if (rowMax[y] < 0) continue;
          boundary.push({x: rowMin[y], y});
          if (rowMin[y] !== rowMax[y]) boundary.push({x: rowMax[y], y});
        }
        const hull = convexHull(boundary);
        if (hull.length < 4) continue;
        const quad = reduceHull(hull), footprint = area(quad);
        if (footprint < count * 0.12 || footprint > count * 0.96 ||
            footprint / area(hull) < 0.88 || size / footprint < 0.65) continue;
        const aspect = (distance(quad[0], quad[1]) + distance(quad[2], quad[3])) /
          (distance(quad[1], quad[2]) + distance(quad[3], quad[0]));
        if (aspect < 0.29 || aspect > 3.45) continue;
        const touches = (p) => p.x <= 1 || p.y <= 1 || p.x >= w - 2 || p.y >= h - 2;
        if (quad.filter(touches).length > 1) continue;
        const edge = edgeQuality(quad);
        if (edge < 0.49) continue;
        const score = edge * (0.65 + 0.35 * Math.sqrt(footprint / count)) * (footprint / area(hull));
        if (score > bestScore) { bestScore = score; best = quad; }
      }
    }
    if (!best) return null;
    // Fit straight lines to the transitions along the four sides. Hull corners
    // alone can drift inward when there is a shadow near a corner.
    const lines = best.map((a, side) => {
      const b = best[(side+1)%4], len = distance(a,b);
      const nx = (a.y-b.y)/len, ny = (b.x-a.x)/len;
      const samples = [];
      for (let j = 1; j < 40; j++) {
        const t = j/40, x = a.x + (b.x-a.x)*t, y = a.y + (b.y-a.y)*t;
        let peak = 12, offset;
        for (let d = -7; d <= 7; d += .5) {
          const jump = at(x+(d+1)*nx,y+(d+1)*ny) - at(x+(d-1)*nx,y+(d-1)*ny);
          const score = jump - Math.abs(d)*1.5;
          if (score > peak) { peak = score; offset = d; }
        }
        if (offset !== undefined) samples.push([t,offset]);
      }
      let slope = 0, intercept = 0;
      for (const tolerance of [8, 1.7]) {
        let n=0, sx=0, sy=0, sxx=0, sxy=0;
        for (const [x,y] of samples) {
          if (Math.abs(y-slope*x-intercept) > tolerance) continue;
          n++; sx+=x; sy+=y; sxx+=x*x; sxy+=x*y;
        }
        if (n < 22 || n*sxx-sx*sx < 8) break;
        slope = (n*sxy-sx*sy)/(n*sxx-sx*sx);
        intercept = (sy-slope*sx)/n;
      }
      const start = {x:a.x+nx*intercept, y:a.y+ny*intercept};
      return {start, dx:b.x-a.x+nx*slope, dy:b.y-a.y+ny*slope};
    });
    const refined = lines.map((line,i) => {
      const prev = lines[(i+3)%4], a = line.start, b = prev.start;
      const t = ((b.x-a.x)*prev.dy-(b.y-a.y)*prev.dx)/(line.dx*prev.dy-line.dy*prev.dx);
      return {x:a.x+t*line.dx, y:a.y+t*line.dy};
    });
    if (refined.every((p,i) => distance(p,best[i]) < 10 && p.x>=0 && p.x<w && p.y>=0 && p.y<h)) best = refined;
    // Sample just inside the detected edge to avoid a strip of desk in the scan.
    const center = best.reduce((c,p) => ({x:c.x + p.x / 4, y:c.y + p.y / 4}), {x:0,y:0});
    best = best.map(({x,y}) => ({x:(x + .009 * (center.x - x)) / (w - 1),
      y:(y + .009 * (center.y - y)) / (h - 1)}));
    let first = 0;
    for (let i = 1; i < 4; i++) {
      if (best[i].x + best[i].y < best[first].x + best[first].y) first = i;
    }
    best = best.slice(first).concat(best.slice(0, first));
    return valid(best) ? best : null;
  }

  function transform(corners) {
    const [a, b, c, d] = corners;
    const x1 = b.x - c.x, x2 = d.x - c.x, x3 = a.x - b.x + c.x - d.x;
    const y1 = b.y - c.y, y2 = d.y - c.y, y3 = a.y - b.y + c.y - d.y;
    const det = x1 * y2 - x2 * y1;
    const g = (x3 * y2 - x2 * y3) / det;
    const h = (x1 * y3 - x3 * y1) / det;
    return [b.x - a.x + g * b.x, d.x - a.x + h * d.x, a.x,
      b.y - a.y + g * b.y, d.y - a.y + h * d.y, a.y, g, h];
  }

  function clearPaperRim(data, w, h) {
    // Trace narrow dark strips connected to the frame. Only accept a strip
    // that meets bright, low-chroma paper and is supported along the edge.
    const sides = [[true,false],[true,true],[false,false],[false,true]];
    for (const [vertical, reverse] of [...sides,...sides]) {
      const along = vertical ? w : h, depth = vertical ? h : w;
      const limit = Math.round(depth*.065), runs = new Int16Array(along);
      const index = (line,d) => 4 * (vertical ? (reverse ? h-1-d : d)*w+line
        : line*w+(reverse ? w-1-d : d));
      for (let line=0; line<along; line++) {
        const first = index(line,0);
        if (luminance(data[first],data[first+1],data[first+2]) > 185) continue;
        let light=0, dark=0, color=0;
        for (let d=0; d<limit; d++) {
          const i=index(line,d), r=data[i], g=data[i+1], b=data[i+2];
          const lum=luminance(r,g,b), chroma=Math.max(r,g,b)-Math.min(r,g,b);
          if (lum<196) dark++;
          if (chroma>38) color++;
          light = lum>=211 && chroma<30 ? light+1 : 0;
          if (light===4) {
            const run=d-3;
            if (run>0 && dark>=run*.55 && color<=run*.13) runs[line]=run;
            break;
          }
        }
      }
      for (let i=0; i<along;) {
        if (!runs[i]) { i++; continue; }
        const start=i++;
        while (i<along && runs[i] && Math.abs(runs[i]-runs[i-1]) <= Math.max(3,depth*.004)) i++;
        if (i-start<Math.max(9,along*.025)) continue;
        for (let line=start; line<i; line++) {
          const end=Math.min(depth,runs[line]+clamp(Math.round(depth*.0015),1,3));
          for (let d=0; d<end; d++) {
            const k=index(line,d);
            data[k]=data[k+1]=data[k+2]=255;
          }
        }
      }
    }
  }

  function enhance(data, w, h, mode, strength, hdRadius = 0) {
    // A smooth high-percentile luminance map estimates paper color behind the ink.
    const tile = Math.max(12, Math.min(w, h) / 21);
    const cols = Math.ceil(w / tile), rows = Math.ceil(h / tile);
    const dx = w / cols, dy = h / rows;
    const paper = new Float32Array(cols * rows), hist = new Uint32Array(64);
    const photo = mode === 'color-doc' ? new Float32Array(paper.length) : null;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      hist.fill(0);
      let seen = 0, colors = 0, tones = 0;
      const step = Math.max(1, Math.floor(tile / 13));
      for (let yy = Math.floor(y * dy); yy < Math.floor((y + 1) * dy); yy += step) {
        for (let xx = Math.floor(x * dx); xx < Math.floor((x + 1) * dx); xx += step) {
          const i = 4 * (yy * w + xx);
          const r=data[i], g=data[i+1], b=data[i+2], lum=luminance(r,g,b);
          hist[lum >> 2]++;
          if (photo && lum<235 && lum>48) {
            tones++;
            if (Math.max(r,g,b)-Math.min(r,g,b)>24) colors++;
          }
          seen++;
        }
      }
      paper[y * cols + x] = percentile(hist, seen, 0.84) * 4 + 2;
      if (photo) {
        const coverage = colors/seen > .12 ? Math.max(colors/seen,tones/seen*.48) : colors/seen;
        photo[y*cols+x] = clamp((coverage-.20)*3.6,0,1);
      }
    }

    const soft = new Float32Array(paper.length);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const k = y * cols + x;
      // Reject isolated low estimates from dense printing while retaining dark regions.
      soft[k] = 0.64 * paper[k] + 0.36 * Math.max(paper[k],
        paper[y * cols + Math.max(0, x - 1)], paper[y * cols + Math.min(cols - 1, x + 1)],
        paper[Math.max(0, y - 1) * cols + x], paper[Math.min(rows - 1, y + 1) * cols + x]);
    }
    // Estimate local ink contrast over a second, smaller window. Sliding column
    // sums avoid allocating two full-size integral images on a phone.
    const radius = clamp(Math.round(Math.min(w,h) / 100), 4, 26);
    const gray = new Uint8ClampedArray(w * h), sums = new Int32Array(w);
    for (let p = 0; p < gray.length; p++) {
      const i = p * 4;
      gray[p] = luminance(data[i], data[i+1], data[i+2]);
    }
    function addRow(y, sign) {
      if (y < 0 || y >= h) return;
      for (let x = 0; x < w; x++) sums[x] += sign * gray[y*w+x];
    }
    for (let y = 0; y < radius; y++) addRow(y, 1);
    const horizontal = new Float32Array(cols), protection = new Float32Array(cols);
    for (let y = 0; y < h; y++) {
      addRow(y + radius, 1);
      addRow(y - radius - 1, -1);
      const rowCount = Math.min(h, y+radius+1) - Math.max(0, y-radius);
      let sum = 0;
      for (let x = 0; x < Math.min(w, radius); x++) sum += sums[x];
      const v = clamp((y + 0.5) / dy - 0.5, 0, rows - 1), y0 = Math.floor(v);
      const k0 = y0 * cols, k1 = Math.min(y0 + 1, rows - 1) * cols;
      for (let c = 0; c < cols; c++) {
        horizontal[c] = soft[k0 + c] + (soft[k1 + c] - soft[k0 + c]) * (v - y0);
        if (photo) protection[c] = photo[k0+c] + (photo[k1+c]-photo[k0+c])*(v-y0);
      }
      for (let x = 0; x < w; x++) {
        const u = clamp((x + 0.5) / dx - 0.5, 0, cols - 1), x0 = Math.floor(u);
        const base = Math.max(42, horizontal[x0] + (horizontal[Math.min(x0 + 1, cols - 1)] - horizontal[x0]) * (u - x0));
        const i = 4 * (y * w + x);
        if (x + radius < w) sum += sums[x + radius];
        if (x > radius) sum -= sums[x - radius - 1];
        const local = sum / (rowCount * (Math.min(w, x+radius+1) - Math.max(0, x-radius)));
        const p = y*w+x, lum = gray[p];
        // Suppress slow light changes but retain a dark center in broad strokes.
        const background = Math.max(40, Math.min(base, local + 8 + Math.max(0, base-local)*.53));
        const neighbors = (gray[x ? p-1 : p] + gray[x+1<w ? p+1 : p] +
          gray[y ? p-w : p] + gray[y+1<h ? p+w : p]) * .25;
        const detail = clamp(neighbors - lum, -20, 20);
        let sharpen = 0;
        if (hdRadius && x>=hdRadius && y>=hdRadius && x+hdRadius<w && y+hdRadius<h) {
          // Boost soft stroke edges, not flat paper noise or already hard edges.
          const r=hdRadius, s=w*r;
          const left=gray[p-r], right=gray[p+r], up=gray[p-s], down=gray[p+s];
          const range=Math.max(lum,left,right,up,down)-Math.min(lum,left,right,up,down);
          const mean=(2*(left+right+up+down)+gray[p-s-r]+gray[p-s+r]+gray[p+s-r]+gray[p+s+r])/12;
          const weight=clamp((range-10)/32,0,1)*clamp((225-range)/100,0,1);
          // Avoid thickening soft, light strokes into their neighbouring gaps.
          const gain = mean>lum ? .32*clamp((background-lum)/(.4*background),0,1) : .52;
          sharpen=clamp((mean-lum)*gain,-18,13)*weight;
        }
        const ink = (background - lum + detail * .42 + sharpen) / background;
        if (photo) {
          const protect = protection[x0] + (protection[Math.min(x0+1,cols-1)]-protection[x0])*(u-x0);
          const r=data[i], g=data[i+1], b=data[i+2], chroma=Math.max(r,g,b)-Math.min(r,g,b);
          const contrast = clamp((ink-.038)/(.78-.35*strength),0,1);
          const neutral = 255*(1-contrast*(1.32-.32*contrast));
          const chromatic = clamp((chroma-9)/24,0,1);
          const target = neutral + (clamp(lum*255/background-detail*.42-sharpen*.45,0,255)-neutral)*chromatic;
          for (let c=0; c<3; c++) {
            const channel = target + (data[i+c]-lum)*chromatic;
            data[i+c] = channel + (data[i+c]-channel)*protect;
          }
        } else if (mode === 'color') {
          const gain = clamp(251 / background, 1, 2.2);
          for (let c = 0; c < 3; c++) data[i+c] = data[i+c] * gain - detail * .4 - sharpen*.36;
        } else {
          // Soft threshold keeps anti-aliased edges on fine printed characters.
          const floor = .085 + Math.max(0, 130-background) * .00035;
          const t = clamp((ink - floor) / (.68 - .43 * strength), 0, 1);
          const value = mode === 'bw' ? (ink > .16 ? 0 : 255) : 255 * (1 - t * (1.35 - .35 * t));
          data[i] = data[i + 1] = data[i + 2] = value;
        }
      }
    }
  }

  // Trace thin rules on the unenhanced page. A faint horizontal divider can be
  // a much more reliable shape reference than the text or photo next to it.
  function traceRules({width:w,height:h,data}) {
    const count = Math.min(160,Math.floor(w/4)), dx = (w-1)/count;
    const radius = Math.max(2,Math.round(dx*.55));
    const gap = clamp(Math.round(h*.0035),3,6);
    const luminances = new Float32Array(h), tracks = [];
    let active = [];
    for (let i=0; i<=count; i++) {
      const x = Math.round(i*dx), left=Math.max(0,x-radius), right=Math.min(w-1,x+radius);
      for (let y=0; y<h; y++) {
        let sum=0;
        for (let k=4*(y*w+left); k<=4*(y*w+right); k+=4) sum+=luminance(data[k],data[k+1],data[k+2]);
        luminances[y]=sum/(right-left+1);
      }
      const peaks=[];
      for (let y=gap; y<h-gap; y++) {
        const v=luminances[y];
        if (v>luminances[y-1] || v>=luminances[y+1]) continue;
        const bg=Math.min(luminances[y-gap],luminances[y+gap]);
        if (bg-v<10 || bg<120) continue;
        // A rule darkens most columns in a strip. Isolated glyph strokes can
        // produce a similar average, but should not pull the end of a rule up.
        let support=0;
        for (let col=left; col<=right; col++) {
          const k=(y*w+col)*4, stride=w*4;
          const gray = j => luminance(data[j],data[j+1],data[j+2]);
          const center=Math.min(gray(k-stride),gray(k),gray(k+stride));
          if (Math.min(gray(k-stride*gap),gray(k+stride*gap))-center>=8) support++;
        }
        if (support<(right-left+1)*.72) continue;
        let sum=0, weight=0;
        for (let d=1-gap; d<gap; d++) {
          const ink=Math.max(0,bg-luminances[y+d]);
          sum+=d*ink; weight+=ink;
        }
        peaks.push(y+sum/weight);
      }
      // Longer tracks take priority at intersections. Bridge short gaps only.
      active=active.filter(t => i-t.last<=3);
      for (const t of active) {
        const span=i-t.last, predicted=t.y+t.slope*span;
        let best=-1, error=dx*(.45+.14*span);
        for (let j=0; j<peaks.length; j++) {
          const diff=Math.abs(peaks[j]-predicted);
          if (diff<error) { best=j; error=diff; }
        }
        if (best<0) continue;
        const y=peaks[best]; peaks[best]=Infinity;
        const slope=(y-t.y)/span;
        t.slope=.55*slope+.45*t.slope;
        for (let j=1; j<=span; j++) t.path.push(t.y+j*slope);
        t.last=i; t.y=y; t.hits++;
      }
      for (const y of peaks) if (Number.isFinite(y)) {
        const t={start:i,last:i,path:[y],hits:1,slope:0,y};
        active.push(t); tracks.push(t);
      }
    }
    const guides=[];
    for (const {start,path,hits} of tracks) {
      const n=path.length;
      if (n<count*.47 || hits<n*.86) continue;
      let rough=0;
      for (let i=1;i<n-1;i++) rough+=Math.abs(path[i-1]+path[i+1]-2*path[i]);
      if (rough/n>.8) continue;
      const smooth=path.map((y,i) => {
        const a=path[Math.max(0,i-1)], b=path[Math.min(n-1,i+1)];
        return (a+2*y+b)/4;
      });
      const mid=(Math.min(...smooth)+Math.max(...smooth))/2;
      if (mid<h*.05 || mid>h*.95) continue;
      const span=Math.min(10,n-1);
      const firstSlope=(smooth[span]-smooth[0])/span;
      const lastSlope=(smooth[n-1]-smooth[n-1-span])/span;
      const offsets=Array.from({length:count+1},(_,i) => {
        const j=clamp(i-start,0,n-1);
        const extra=clamp(i-start-j,-span,span);
        return (smooth[j]-mid+extra*(extra<0 ? firstSlope : lastSlope))/(h-1);
      });
      if (Math.max(...offsets)>.105) continue;
      guides.push({pos:mid/(h-1),offsets});
    }
    guides.sort((a,b)=>a.pos-b.pos);
    const knots=[];
    for (const guide of guides) {
      const prev=knots.at(-1);
      // Limit the vertical compression/stretch between adjacent guides. This
      // rejects crossing paths and prevents a folded mesh from losing content.
      if (prev && (guide.pos-prev.pos<.012 || guide.offsets.some((v,i)=>
        Math.abs(v-prev.offsets[i])>(guide.pos-prev.pos)*.5))) continue;
      knots.push(guide);
    }
    return knots;
  }

  // Estimate the local baseline slope from the angle at which ink concentrates
  // into rows. Integrating slopes avoids matching one line to the next on a fold.
  function estimateBend(image, corners) {
    const page = render(image, corners, 'original', 1100);
    const {width:w, height:h, data} = page;
    if (w < 200 || h < 150) return null;
    const knots=traceRules(page);
    const ruled = knots.length>=2 && knots.some(k=>Math.max(...k.offsets)*h>1.5);
    if (ruled && knots[0].pos<.23 && knots.at(-1).pos>.77) return {knots};
    enhance(data,w,h,'document',.75);
    const ink = [];
    for (let y = Math.ceil(h*.05); y < h*.95; y++) {
      for (let x = Math.ceil(w*.04); x < w*.96; x++) {
        if (data[4*(y*w+x)] < 115) ink.push(y*w+x);
      }
    }
    if (ink.length < w*h*.006 || ink.length > w*h*.32) return ruled ? {knots} : null;
    const n = 16, step = (w-1)/n, radius = Math.round(step*1.2);
    const hist = new Float32Array(h+2*radius+4);
    function slopeAt(cx, top, bottom) {
      const local = [];
      for (const p of ink) {
        const x = p%w, y = Math.floor(p/w);
        if (y >= top && y < bottom && Math.abs(x-cx) <= radius) local.push(x-cx,y);
      }
      if (local.length < radius*4) return null;
      let best = -Infinity, slope = 0, average = 0;
      for (let j = -28; j <= 28; j++) {
        const angle = j/50;
        hist.fill(0);
        for (let k = 0; k < local.length; k+=2) {
          const pos = local[k+1]+radius-angle*local[k], row = Math.floor(pos);
          hist[row] += 1-(pos-row);
          hist[row+1] += pos-row;
        }
        let energy = 0;
        for (let r=1; r<hist.length-1; r++) {
          const count = hist[r-1]+2*hist[r]+hist[r+1];
          energy += count*count;
        }
        energy *= 1-.12*angle*angle;
        average += energy/57;
        if (energy > best) { best = energy; slope = angle; }
      }
      return best > average*1.12 ? slope : null;
    }
    function profile(top, bottom) {
      const slopes = Array.from({length:n}, (_,i) => slopeAt((i+.5)*step,top,bottom));
      if (slopes.filter(s => s !== null).length < n*.62) return null;
      const offsets = [0];
      for (let i=0; i<n; i++) {
        const s = slopes[i] ?? slopes[i-1] ?? slopes[i+1] ?? 0;
        offsets.push(offsets[i] + s*step/(h-1));
      }
      const mid = (Math.min(...offsets)+Math.max(...offsets))/2;
      return offsets.map(y => y-mid);
    }
    // Measure how tightly ink clusters into horizontal rows in each band.
    function energy(top,bottom,offsets) {
      hist.fill(0);
      for (const p of ink) {
        const y=Math.floor(p/w);
        if (y<top || y>=bottom) continue;
        const u=(p%w)/(w-1)*(offsets.length-1), j=Math.min(offsets.length-2,Math.floor(u));
        const row=Math.round(y-(offsets[j]+(offsets[j+1]-offsets[j])*(u-j))*(h-1));
        if (row>=0 && row<h) hist[row]++;
      }
      let sum=0;
      for (let i=1;i<h-1;i++) sum+=(hist[i-1]+2*hist[i]+hist[i+1])**2;
      return sum;
    }
    const flat=[0,0];
    // Independently anchor text above/below the rules, or across an unruled
    // page. Keep a prior curve if a local band lacks convincing evidence.
    const bands = ruled ? [0.12,0.88] : [0.12,0.31,0.5,0.69,0.88];
    const guides=ruled ? knots.slice() : [];
    for (const pos of bands) {
      const prev=guides.at(-1);
      const neighbor=ruled && pos<.5 ? knots[0] : prev;
      if (ruled && (pos<.5 ? neighbor.pos-pos : pos-neighbor.pos)<.10) continue;
      const top=(pos-.115)*h, bottom=(pos+.115)*h;
      const offsets=profile(top,bottom);
      if (!offsets || Math.max(...offsets.map(Math.abs))>.105) continue;
      const improved=energy(top,bottom,offsets);
      if (improved<energy(top,bottom,flat)*.98) continue;
      if (ruled && improved<energy(top,bottom,neighbor.offsets)*1.05) continue;
      if (neighbor && offsets.some((v,i) => {
        const j=Math.round(i/n*(neighbor.offsets.length-1));
        return Math.abs(v-neighbor.offsets[j])>.46*Math.abs(pos-neighbor.pos);
      })) continue;
      if (ruled && pos<.5) guides.unshift({pos,offsets});
      else guides.push({pos,offsets});
    }
    if (ruled) return {knots:guides, ruleCount:knots.length};
    if (guides.length>=3 && guides.some(k=>Math.max(...k.offsets)*h>2)) {
      let base=0, corrected=0;
      for (const {pos,offsets} of guides) {
        base+=energy((pos-.095)*h,(pos+.095)*h,flat);
        corrected+=energy((pos-.095)*h,(pos+.095)*h,offsets);
      }
      if (corrected>base*1.09) return {knots:guides,ruleCount:0};
    }
    // Fallback for sparse pages without enough independent bands.
    const top = profile(0,h*.55), bottom = profile(h*.45,h);
    const shared = (!top || !bottom) && profile(0,h);
    if (!shared && (!top || !bottom)) return null;
    const a = top || shared, b = bottom || shared;
    const peak = Math.max(...a.concat(b).map(Math.abs));
    if (peak < .003 || peak > .11) return null;
    // Only accept corrections that visibly concentrate the page's ink into rows.
    function score(apply) {
      hist.fill(0);
      for (const p of ink) {
        const y = Math.floor(p/w), u = p%w/step, i = Math.min(n-1,Math.floor(u));
        const t = clamp((y/h-.25)*2,0,1);
        const left = a[i]*(1-t)+b[i]*t, right = a[i+1]*(1-t)+b[i+1]*t;
        const row = Math.round(y - (apply ? (left+(right-left)*(u-i))*h : 0));
        if (row >= 0 && row < h) hist[row]++;
      }
      let energy = 0;
      for (let i=1; i<h-1; i++) energy += (hist[i-1]+2*hist[i]+hist[i+1])**2;
      return energy;
    }
    return score(true) > score(false)*1.08 ? {top:a,bottom:b} : null;
  }

  // Offsets are normalized so preview and full-size export use the same mesh.
  function bendMap(size, bend) {
    if (bend.knots) {
      const guides=bend.knots.map(({pos,offsets}) => {
        const map=new Float32Array(size);
        for (let i=0;i<size;i++) {
          const k=i/Math.max(size-1,1)*(offsets.length-1), j=Math.min(offsets.length-2,Math.floor(k));
          map[i]=offsets[j]+(offsets[j+1]-offsets[j])*(k-j);
        }
        return {pos,map};
      });
      return {guides};
    }
    const top = new Float32Array(size), bottom = new Float32Array(size);
    for (let i=0; i<size; i++) {
      const u = i/Math.max(1,size-1);
      if (bend.kind === 'auto') {
        const k = u*(bend.top.length-1), j = Math.min(Math.floor(k),bend.top.length-2);
        top[i] = bend.top[j]+(bend.top[j+1]-bend.top[j])*(k-j);
        bottom[i] = bend.bottom[j]+(bend.bottom[j+1]-bend.bottom[j])*(k-j);
      } else {
        const t = u < bend.position ? u/bend.position : (1-u)/(1-bend.position);
        const shape = bend.kind === 'fold' ? t : t*(2-t);
        top[i] = bottom[i] = (shape-.5)*bend.amount;
      }
    }
    return {top,bottom};
  }

  // Catmull-Rom interpolation on brightness only. Chroma stays bilinear so
  // coloured edges do not acquire fringes. Sample once during the warp.
  function cubic(a,b,c,d,t) {
    return b + .5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
  }
  function cubicRow(gray,i,t) {
    return cubic(gray[i-1],gray[i],gray[i+1],gray[i+2],t);
  }
  function render(image, corners, mode = 'document', maxSide = 2200, strength = .75, bend = null, hd = false) {
    if (!hasPixels(image)) throw new TypeError('Expected nonempty RGBA image data');
    if (!valid(corners)) throw new RangeError('Expected four ordered, convex image corners');
    if (!['original', 'document', 'bw', 'color', 'color-doc'].includes(mode)) throw new RangeError('Unknown scan mode');
    if (!Number.isFinite(maxSide) || maxSide < 1) throw new RangeError('Expected a positive output size');
    const sw = image.width, sh = image.height;
    const px = corners.map(({x, y}) => ({x: x * (sw - 1), y: y * (sh - 1)}));
    const ww = 1 + (distance(px[0], px[1]) + distance(px[3], px[2])) / 2;
    const hh = 1 + (distance(px[0], px[3]) + distance(px[1], px[2])) / 2;
    const high = hd && mode !== 'original';
    const scale = Math.min(high ? 2 : 1, Math.floor(maxSide) / Math.max(ww, hh),
      high ? Math.sqrt(9000000/(ww*hh)) : Infinity);
    const width = Math.max(1, Math.round(ww * scale)), height = Math.max(1, Math.round(hh * scale));
    const data = new Uint8ClampedArray(width * height * 4), src = image.data;
    const gray = high && scale>=.85 ? new Uint8ClampedArray(sw*sh) : null;
    if (gray) for (let p=0;p<gray.length;p++) {
      const k=p*4;
      gray[p]=255+(luminance(src[k],src[k+1],src[k+2])-255)*src[k+3]/255;
    }
    const [a, b, c, d, e, f, g, h] = transform(corners);
    const across = bend?.axis === 'x';
    const map = bend && bendMap(across ? height : width, bend);
    let segment=0;
    for (let y = 0; y < height; y++) {
      const row = height === 1 ? 0.5 : y / (height - 1);
      let mix = clamp((row-.25)*2,0,1), upper=map?.top, lower=map?.bottom;
      if (map?.guides) {
        const guides=map.guides;
        while (segment+2<guides.length && row>guides[segment+1].pos) segment++;
        const a=guides[segment], b=guides[segment+1];
        upper=a.map; lower=b.map;
        mix=clamp((row-a.pos)/(b.pos-a.pos),0,1);
      }
      for (let x = 0; x < width; x++) {
        let u = width === 1 ? 0.5 : x / (width - 1), v = row;
        if (map) {
          const shift = across ? upper[y] : upper[x]*(1-mix)+lower[x]*mix;
          // Fade to zero at the paper boundary so edge text is never cut off.
          const pos = across ? u : v;
          const delta = shift * Math.min(1, Math.min(pos,1-pos)/(.035+Math.abs(shift)));
          if (across) u += delta;
          else v += delta;
        }
        const z = g*u+h*v+1;
        const sx = clamp(((a*u+b*v+c) / z) * (sw - 1), 0, sw - 1);
        const sy = clamp(((d*u+e*v+f) / z) * (sh - 1), 0, sh - 1);
        const ix = Math.floor(sx), iy = Math.floor(sy), tx = sx - ix, ty = sy - iy;
        const p = 4 * (iy * sw + ix), q = p + (ix < sw - 1 ? 4 : 0);
        const r = p + (iy < sh - 1 ? sw * 4 : 0), s = r + q - p;
        const w0 = (1 - tx) * (1 - ty) * src[p + 3] / 255;
        const w1 = tx * (1 - ty) * src[q + 3] / 255;
        const w2 = (1 - tx) * ty * src[r + 3] / 255;
        const w3 = tx * ty * src[s + 3] / 255;
        const alpha = w0 + w1 + w2 + w3;
        const k = 4 * (y * width + x);
        for (let channel = 0; channel < 3; channel++) {
          const sum = w0 * src[p + channel] + w1 * src[q + channel] + w2 * src[r + channel] + w3 * src[s + channel];
          data[k + channel] = mode === 'original' ? (alpha ? sum / alpha : 0) : sum + 255 * (1 - alpha);
        }
        data[k + 3] = mode === 'original' ? alpha * 255 : 255;
        if (gray && ix>0 && ix+2<sw && iy>0 && iy+2<sh) {
          const i=iy*sw+ix;
          const level=cubic(cubicRow(gray,i-sw,tx),cubicRow(gray,i,tx),
            cubicRow(gray,i+sw,tx),cubicRow(gray,i+2*sw,tx),ty);
          const lo=Math.min(gray[i],gray[i+1],gray[i+sw],gray[i+sw+1]);
          const hi=Math.max(gray[i],gray[i+1],gray[i+sw],gray[i+sw+1]);
          const delta=clamp(level,lo,hi)-luminance(data[k],data[k+1],data[k+2]);
          data[k]+=delta; data[k+1]+=delta; data[k+2]+=delta;
        }
      }
    }
    if (mode === 'color-doc') clearPaperRim(data,width,height);
    if (mode !== 'original') enhance(data, width, height, mode, clamp(strength, 0, 1), high ? Math.max(1,Math.round(scale)) : 0);
    return {width, height, data};
  }

  function jpegColor(jpeg) {
    // Canvas exports RGB JPEG; read SOF for grayscale JPEGs used by other callers.
    let pos = 2, adobe = false;
    while (pos + 3 < jpeg.length && jpeg[pos++] === 255) {
      while (jpeg[pos] === 255) pos++;
      const marker = jpeg[pos++];
      if (marker === 0xda || marker === 0xd9) break;
      const length = (jpeg[pos] << 8) | jpeg[pos + 1];
      if (length < 2 || pos + length > jpeg.length) break;
      if (marker === 0xee && length >= 14 && jpeg[pos + 2] === 65 && jpeg[pos + 3] === 100 &&
          jpeg[pos + 4] === 111 && jpeg[pos + 5] === 98 && jpeg[pos + 6] === 101) adobe = true;
      if (length >= 8 && marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        if (jpeg[pos + 7] === 1) return '/ColorSpace /DeviceGray';
        if (jpeg[pos + 7] === 4) return '/ColorSpace /DeviceCMYK' + (adobe ? ' /Decode [1 0 1 0 1 0 1 0]' : '');
        break;
      }
      pos += length;
    }
    return '/ColorSpace /DeviceRGB';
  }

  function pdf(pages) {
    if (!Array.isArray(pages) || !pages.length) throw new RangeError('Expected at least one PDF page');
    const encoder = new TextEncoder();
    const parts = [], offsets = [0];
    let position = 0;
    const write = (part) => {
      const bytes = typeof part === 'string' ? encoder.encode(part) : part;
      parts.push(bytes);
      position += bytes.byteLength;
    };
    const object = (id, body, stream) => {
      offsets[id] = position;
      write(`${id} 0 obj\n${body}`);
      if (stream) { write('\nstream\n'); write(stream); write('\nendstream'); }
      write('\nendobj\n');
    };
    write('%PDF-1.4\n');
    write(new Uint8Array([37, 226, 227, 207, 211, 10]));
    object(1, '<< /Type /Catalog /Pages 2 0 R >>');
    object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`);
    for (let i = 0; i < pages.length; i++) {
      const {width, height, jpeg} = pages[i];
      if (!Number.isSafeInteger(width) || width < 1 || !Number.isSafeInteger(height) || height < 1 ||
          !(jpeg instanceof Uint8Array) || jpeg.length < 4 || jpeg[0] !== 255 || jpeg[1] !== 216) {
        throw new TypeError('Expected JPEG bytes and positive pixel dimensions for each page');
      }
      const id = 3 + i * 3;
      const [pw, ph] = width > height ? [841.89, 595.28] : [595.28, 841.89];
      const fit = Math.min((pw - 36) / width, (ph - 36) / height);
      const w = width * fit, h = height * fit;
      const fmt = (value) => value.toFixed(3);
      const content = encoder.encode(`q\n${fmt(w)} 0 0 ${fmt(h)} ${fmt((pw - w) / 2)} ${fmt((ph - h) / 2)} cm\n/Im0 Do\nQ\n`);
      object(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 ${id + 1} 0 R >> >> /Contents ${id + 2} 0 R >>`);
      object(id + 1, `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} ${jpegColor(jpeg)} /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.byteLength} >>`, jpeg);
      object(id + 2, `<< /Length ${content.byteLength} >>`, content);
    }
    const xref = position;
    write(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
    for (let i = 1; i < offsets.length; i++) write(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
    write(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(parts, {type: 'application/pdf'});
  }

  globalThis.ScanCore = Object.freeze({detect, render, pdf, valid, estimateBend});
})();
