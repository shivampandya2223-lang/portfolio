import gsap from "gsap";

/**
 * Full-screen canvas-2D ASCII backdrop for the projects index.
 * Rest: slowly flowing warm-grey noise. setTarget(project): per-cell
 * crossfade (~0.6s) into a dense ASCII render of the project's preview
 * (cover fit, 2–98 percentile stretch, gamma .8, + Sobel edges), coloured
 * 60% by the image pixel and 40% by the energy colour. Cursor scrambles a
 * soft radius; setBurst(true) scatters cells radially.
 * Draw: cells counting-sorted into (quantised colour × ramp level) buckets,
 * one fillStyle per bucket, ~30fps on the gsap ticker, skipped when hidden.
 */
const RAMP = " .:-=+*#%@";
const LEVELS = RAMP.length;
const Q = 6; // colour quantisation steps per channel
const SCRAMBLE = "!<>-_\\/[]{}=+*^?#%$&";
const REST = [120, 106, 94]; // dim warm grey
const FADE = 0.6;
const RADIUS = 120;
const FRAME = 1 / 30;
const B = Q * Q * Q * LEVELS;

const hexToRgb = (hex) => {
  const n = parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

// One fillStyle per (quantised colour, level); alpha .35–.9 by level.
const STYLES = new Array(B);
for (let r = 0; r < Q; r++)
  for (let g = 0; g < Q; g++)
    for (let b = 0; b < Q; b++)
      for (let l = 0; l < LEVELS; l++) {
        const c = (v) => Math.round((v / (Q - 1)) * 255);
        const a = 0.35 + 0.55 * ((l - 1) / (LEVELS - 2));
        STYLES[((r * Q + g) * Q + b) * LEVELS + l] = `rgba(${c(r)},${c(g)},${c(b)},${a.toFixed(3)})`;
      }

export function createAsciiField(canvas, { reduced = false } = {}) {
  const ctx = canvas.getContext("2d");
  const sampler = document.createElement("canvas");
  const sctx = sampler.getContext("2d", { willReadFrequently: true });
  const images = new Map(); // url -> HTMLImageElement | "failed" | "loading"

  let W = 0, H = 0, cellW = 0, cellH = 0, cols = 0, rows = 0, N = 0;
  let fromVal, toVal, fromRGB, toRGB, delay, rnd, cellBucket, order, glyphs, offs;
  let fromNoise = true, toNoise = true;
  let target = null;
  let start = -10;
  let time = 0, acc = 0, last = 0;
  let px = -1e4, py = -1e4;
  let burst = 0, burstTo = 0;
  let disposed = false;

  const noise = (x, y, t) => {
    const v =
      Math.sin(x * 0.07 + t * 0.35 + Math.sin(y * 0.11 + t * 0.21) * 1.6) +
      Math.sin(y * 0.09 - t * 0.27 + Math.sin(x * 0.045 - t * 0.13) * 2.1);
    const n = (v + 2) * 0.25;
    return n * n * 0.75; // sparse, dim
  };

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    const cell = W < 768 ? 16 : 13;
    cellH = cell;
    cellW = Math.round(cell * 0.62);
    cols = Math.ceil(W / cellW);
    rows = Math.ceil(H / cellH);
    N = cols * rows;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = `${cell}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.textBaseline = "top";
    fromVal = new Float32Array(N);
    toVal = new Float32Array(N);
    fromRGB = new Uint8ClampedArray(N * 3);
    toRGB = new Uint8ClampedArray(N * 3);
    delay = new Float32Array(N);
    rnd = new Float32Array(N);
    cellBucket = new Int16Array(N);
    order = new Int32Array(N);
    glyphs = new Array(N);
    offs = new Int32Array(B + 1);
    for (let i = 0; i < N; i++) {
      rnd[i] = Math.random();
      delay[i] = ((i % cols) / cols) * 0.25 + rnd[i] * 0.15;
    }
    sampler.width = cols;
    sampler.height = rows;
    if (target && images.get(target.preview) !== "loading") sample(target);
    fromNoise = toNoise;
    if (!toNoise) { fromVal.set(toVal); fromRGB.set(toRGB); }
    start = -10;
    draw();
  };

  // Cover-fit the preview (or an energy gradient) into toVal / toRGB.
  const sample = (project) => {
    const img = images.get(project.preview);
    let data = null;
    sctx.clearRect(0, 0, cols, rows);
    if (img && typeof img === "object") {
      const ia = img.naturalWidth / img.naturalHeight;
      const va = W / H;
      let sw = img.naturalWidth, sh = img.naturalHeight, sx = 0, sy = 0;
      if (ia > va) { sw = sh * va; sx = (img.naturalWidth - sw) / 2; }
      else { sh = sw / va; sy = (img.naturalHeight - sh) / 2; }
      sctx.drawImage(img, sx, sy, sw, sh, 0, 0, cols, rows);
      try {
        data = sctx.getImageData(0, 0, cols, rows).data;
      } catch {
        data = null; // tainted → fallback
      }
    }
    const [er, eg, eb] = hexToRgb(project.energy.color);
    if (!data) {
      const grad = sctx.createRadialGradient(cols * 0.35, rows * 0.4, 0, cols * 0.5, rows * 0.5, cols * 0.7);
      grad.addColorStop(0, `rgb(${er},${eg},${eb})`);
      grad.addColorStop(0.5, `rgb(${er >> 1},${eg >> 1},${eb >> 1})`);
      grad.addColorStop(1, "#000");
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, cols, rows);
      data = sctx.getImageData(0, 0, cols, rows).data;
    }
    // Luminance + histogram for a 2–98 percentile stretch.
    const lum = new Float32Array(N);
    const hist = new Uint32Array(256);
    for (let i = 0, p = 0; i < N; i++, p += 4) {
      const l = 0.2126 * data[p] + 0.7152 * data[p + 1] + 0.0722 * data[p + 2];
      lum[i] = l / 255;
      hist[l | 0]++;
    }
    const pct = (q) => {
      let s = 0;
      for (let v = 0; v < 256; v++) if ((s += hist[v]) >= q * N) return v / 255;
      return 1;
    };
    const lo = pct(0.02);
    const span = Math.max(pct(0.98) - lo, 0.05);
    // Sobel magnitude on the luminance grid, added for edges.
    const at = (x, y) => lum[Math.min(rows - 1, Math.max(0, y)) * cols + Math.min(cols - 1, Math.max(0, x))];
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const i = y * cols + x;
        const gx = at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1);
        const gy = at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1);
        const edge = Math.min(Math.hypot(gx, gy) / span, 1);
        const v = Math.pow(Math.min(Math.max((lum[i] - lo) / span, 0), 1), 0.8);
        toVal[i] = Math.min(v * 0.78 + edge * 0.45, 1);
        const p = i * 4;
        toRGB[i * 3] = data[p] * 0.6 + er * 0.4;
        toRGB[i * 3 + 1] = data[p + 1] * 0.6 + eg * 0.4;
        toRGB[i * 3 + 2] = data[p + 2] * 0.6 + eb * 0.4;
      }
    }
  };

  const load = (url) =>
    new Promise((resolve) => {
      const cached = images.get(url);
      if (cached && cached !== "loading") return resolve();
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.decoding = "async";
      images.set(url, "loading");
      img.onload = () => { images.set(url, img); resolve(); };
      img.onerror = () => { images.set(url, "failed"); resolve(); };
      img.src = url;
    });

  const localK = (i) => {
    if (reduced) return 1;
    const t = (time - start - delay[i]) / FADE;
    return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
  };

  // Writes the cell's current value/colour into out (returns value).
  const rgbOut = [0, 0, 0];
  const cellAt = (i, x, y, k) => {
    const a = fromNoise ? noise(x, y, time) : fromVal[i];
    const b = toNoise ? noise(x, y, time) : toVal[i];
    for (let c = 0; c < 3; c++) {
      const ca = fromNoise ? REST[c] : fromRGB[i * 3 + c];
      const cb = toNoise ? REST[c] : toRGB[i * 3 + c];
      rgbOut[c] = ca + (cb - ca) * k;
    }
    return a + (b - a) * k;
  };

  const retarget = (project) => {
    // Snapshot what's on screen as the new "from".
    for (let i = 0; i < N; i++) {
      fromVal[i] = cellAt(i, i % cols, (i / cols) | 0, localK(i));
      fromRGB[i * 3] = rgbOut[0];
      fromRGB[i * 3 + 1] = rgbOut[1];
      fromRGB[i * 3 + 2] = rgbOut[2];
    }
    fromNoise = false;
    if (project) {
      sample(project);
      toNoise = false;
    } else {
      toNoise = true;
    }
    start = time;
    if (reduced) draw();
  };

  const setTarget = (project) => {
    if (project === target) return;
    target = project;
    if (!project) return retarget(null);
    if (!project.preview) return retarget(project);
    load(project.preview).then(() => {
      if (!disposed && target === project) retarget(project);
    });
  };

  const qc = (v) => Math.min(Q - 1, Math.round((v / 255) * (Q - 1)));

  const draw = () => {
    if (!N) return;
    ctx.clearRect(0, 0, W, H);
    offs.fill(0);
    const r2 = RADIUS * RADIUS;
    const cx = W / 2, cy = H / 2;
    for (let i = 0; i < N; i++) {
      const x = i % cols, y = (i / cols) | 0;
      const k = localK(i);
      let v = cellAt(i, x, y, k);
      let glyph = null;
      if (!reduced) {
        const dx = x * cellW + cellW / 2 - px, dy = y * cellH + cellH / 2 - py;
        const d2 = dx * dx + dy * dy;
        if (d2 < r2) {
          const f = 1 - Math.sqrt(d2) / RADIUS;
          v += f * 0.45;
          if (Math.random() < f * 0.6) glyph = SCRAMBLE[(Math.random() * SCRAMBLE.length) | 0];
        }
        if (k > 0.15 && k < 0.85 && Math.random() < 0.35) glyph = SCRAMBLE[(Math.random() * SCRAMBLE.length) | 0];
      }
      let l = Math.round(Math.min(v, 1) * (LEVELS - 1));
      if (glyph && l < 3) l = 3;
      if (l <= 0) { cellBucket[i] = -1; continue; }
      const b = ((qc(rgbOut[0]) * Q + qc(rgbOut[1])) * Q + qc(rgbOut[2])) * LEVELS + l;
      cellBucket[i] = b;
      glyphs[i] = glyph || RAMP[l];
      offs[b + 1]++;
    }
    // Counting sort cells by bucket, then one fillStyle per bucket.
    for (let b = 0; b < B; b++) offs[b + 1] += offs[b];
    const cursor = offs.slice(0, B);
    for (let i = 0; i < N; i++) if (cellBucket[i] >= 0) order[cursor[cellBucket[i]]++] = i;
    for (let b = 0; b < B; b++) {
      if (offs[b] === offs[b + 1]) continue;
      ctx.fillStyle = STYLES[b];
      for (let o = offs[b]; o < offs[b + 1]; o++) {
        const i = order[o];
        let x = (i % cols) * cellW, y = ((i / cols) | 0) * cellH;
        if (burst > 0.001) {
          const s = burst * (0.6 + rnd[i] * 1.4);
          x += (x - cx) * s;
          y += (y - cy) * s;
        }
        ctx.fillText(glyphs[i], x, y);
      }
    }
  };

  const tick = () => {
    if (document.hidden || reduced) return;
    const now = performance.now() / 1000;
    const dt = Math.min(now - (last || now), 0.1);
    last = now;
    acc += dt;
    if (acc < FRAME) return;
    time += acc;
    acc = 0;
    burst += (burstTo - burst) * 0.14;
    draw();
  };

  resize();
  window.addEventListener("resize", resize);
  if (!reduced) gsap.ticker.add(tick);

  return {
    setTarget,
    setPointer(x, y) { px = x; py = y; },
    setBurst(on) { burstTo = reduced ? 0 : on ? 1 : 0; },
    dispose() {
      disposed = true;
      gsap.ticker.remove(tick);
      window.removeEventListener("resize", resize);
    },
  };
}
