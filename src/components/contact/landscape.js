/**
 * Procedural cartoon night landscape for /contact.
 *
 * Builds plain shape descriptions (no DOM): every layer shares one viewBox
 * (VB_W × VB_H, bottom-aligned "slice"), so the layers line up while each is
 * rendered as its own <svg> and moved independently for parallax.
 *
 * Look: cel-shaded peaks (moon on the right → left faces in shadow), drippy
 * snow caps, a moonlit rim on each ridge, rounded pine hills in front.
 * Seeded, so the range is identical on every visit.
 */
export const VB_W = 1600;
export const VB_H = 900;
const BOTTOM = VB_H + 60;

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const n = (v) => Math.round(v * 10) / 10;

/** Catmull-Rom through points → cubic Bézier commands (no leading M). */
function smooth(pts, tension = 0.5) {
  let d = "";
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;
    const c1x = p1[0] + ((p2[0] - p0[0]) / 6) * tension * 2;
    const c1y = p1[1] + ((p2[1] - p0[1]) / 6) * tension * 2;
    const c2x = p2[0] - ((p3[0] - p1[0]) / 6) * tension * 2;
    const c2y = p2[1] - ((p3[1] - p1[1]) / 6) * tension * 2;
    d += `C${n(c1x)} ${n(c1y)} ${n(c2x)} ${n(c2y)} ${n(p2[0])} ${n(p2[1])}`;
  }
  return d;
}

const line = (pts) => pts.map((p, i) => `${i ? "L" : "M"}${n(p[0])} ${n(p[1])}`).join("");

/** Point on a polyline (ordered top → bottom) at height y. */
function atY(pts, y) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[i + 1];
    if (y >= y1 && y <= y2) {
      const t = (y - y1) / (y2 - y1 || 1);
      return [x1 + (x2 - x1) * t, y];
    }
  }
  return pts[pts.length - 1];
}

/** One flank from the summit down to the base, with cartoon jitter. */
function flank(r, x, top, baseX, baseY, jag, steps = 6) {
  const pts = [[x, top]];
  const bow = (r() - 0.35) * 0.18; // slightly convex or concave flank
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const curve = t + bow * Math.sin(t * Math.PI);
    pts.push([
      x + (baseX - x) * curve + (r() - 0.5) * jag,
      top + (baseY - top) * t + (r() - 0.5) * jag * 0.5,
    ]);
  }
  pts.push([baseX, baseY]);
  return pts;
}

function peak(r, cfg, x, h, id) {
  const { baseY, jag, snow, colors } = cfg;
  const top = baseY - h;
  const wl = h * (0.75 + r() * 0.5);
  const wr = h * (0.75 + r() * 0.5);
  const left = flank(r, x, top, x - wl, baseY, jag);
  const right = flank(r, x, top, x + wr, baseY, jag);

  const shapes = [];
  const body =
    `M${n(x - wl)} ${n(baseY)}` +
    smooth([...left].reverse(), 0.35) +
    smooth(right, 0.35) +
    `L${n(x + wr)} ${BOTTOM}L${n(x - wl)} ${BOTTOM}Z`;
  shapes.push({ t: "path", d: body, fill: colors.base });

  // Shadow face: left flank down to the base, back up a wavy crease.
  const creaseBase = x - wl * (0.15 + r() * 0.2);
  const crease = [[creaseBase, baseY]];
  for (let i = 1; i < 4; i++) {
    const t = i / 4;
    crease.push([creaseBase + (x - creaseBase) * t + (r() - 0.5) * jag * 1.4, baseY - h * t]);
  }
  crease.push([x, top]);
  const shade =
    `M${n(x)} ${n(top)}` +
    smooth(left, 0.35) +
    `L${n(creaseBase)} ${n(baseY)}` +
    smooth(crease, 0.4) +
    "Z";
  shapes.push({ t: "path", d: shade, fill: colors.shade });

  if (snow > 0 && h > cfg.snowMinH) {
    const depth = h * snow * (0.8 + r() * 0.4);
    const capY = top + depth;
    const lEnd = atY(left, capY);
    const rEnd = atY(right, capY);
    const lTop = left.filter((p) => p[1] < capY);
    const rTop = right.filter((p) => p[1] < capY);
    // Outline: up the left flank to the summit, down the right flank, then
    // back along a drippy, rounded bottom edge.
    const drips = 3 + Math.floor(r() * 3);
    let edge = "";
    for (let i = 1; i <= drips; i++) {
      const xa = rEnd[0] + ((lEnd[0] - rEnd[0]) * i) / drips;
      const xm = rEnd[0] + ((lEnd[0] - rEnd[0]) * (i - 0.5)) / drips;
      const dip = capY + 8 + r() * h * 0.08;
      const ya = i === drips ? lEnd[1] : capY - 3 - r() * 6;
      edge += `Q${n(xm)} ${n(dip)} ${n(xa)} ${n(ya)}`;
    }
    const cap = line([lEnd, ...lTop.slice().reverse(), ...rTop.slice(1), rEnd]) + edge + "Z";
    const clipId = `shade-${id}`;
    const bodyId = `body-${id}`;
    // The cap is drawn with straight segments; clip it to the smooth body so
    // it never pokes past the silhouette.
    shapes.push({ t: "clip", id: bodyId, d: body });
    shapes.push({ t: "path", d: cap, fill: colors.snow, clip: bodyId });
    shapes.push({ t: "clip", id: clipId, d: shade });
    shapes.push({ t: "path", d: cap, fill: colors.snowShade, clip: clipId });
  }

  // Moonlit rim along the upper right flank.
  const rim = right.slice(0, 3);
  shapes.push({
    t: "path",
    d: `M${n(rim[0][0])} ${n(rim[0][1])}` + smooth(rim, 0.35),
    fill: "none",
    stroke: colors.rim,
    strokeWidth: cfg.rimWidth,
    opacity: 0.6,
  });
  return shapes;
}

function range(cfg, seed) {
  const r = rng(seed);
  const span = VB_W + 400;
  const peaks = [];
  for (let i = 0; i < cfg.count; i++) {
    const x = -200 + ((i + 0.5) / cfg.count) * span + (r() - 0.5) * (span / cfg.count) * 0.6;
    const h = cfg.hMin + r() * (cfg.hMax - cfg.hMin);
    peaks.push({ x, h, s: r() });
  }
  // Tall peaks first, so smaller ones overlap their feet.
  peaks.sort((a, b) => b.h - a.h);
  const shapes = [{ t: "rect", y: cfg.baseY - 2, h: BOTTOM - cfg.baseY + 2, fill: cfg.colors.base }];
  peaks.forEach((p, i) => shapes.push(...peak(rng(seed * 31 + i), cfg, p.x, p.h, `${seed}-${i}`)));
  return shapes;
}

/** Rounded hill line y(x) built from a few sines. */
function hillFn(seed, baseY, amp) {
  const r = rng(seed);
  const waves = [0, 1, 2].map((i) => ({
    a: amp * (0.55 / (i + 1)) * (0.6 + r() * 0.8),
    f: (0.0018 + r() * 0.0016) * (i + 1),
    p: r() * Math.PI * 2,
  }));
  return (x) => baseY - waves.reduce((s, w) => s + w.a * (1 + Math.sin(x * w.f + w.p)) * 0.5, 0);
}

function pine(r, cx, base, h, colors) {
  const w = h * (0.42 + r() * 0.08);
  const tiers = 3;
  let d = "";
  let lit = "";
  for (let i = 0; i < tiers; i++) {
    const t0 = base - h + (h * 0.78 * i) / tiers;
    const t1 = base - h * 0.22 + (h * 0.12 * i) / tiers - (h * 0.5 * (tiers - 1 - i)) / tiers;
    const half = (w / 2) * (0.6 + (0.4 * (i + 1)) / tiers);
    d += `M${n(cx)} ${n(t0)}L${n(cx + half)} ${n(t1)}Q${n(cx)} ${n(t1 + half * 0.22)} ${n(cx - half)} ${n(t1)}Z`;
    lit += `M${n(cx)} ${n(t0)}L${n(cx + half)} ${n(t1)}Q${n(cx + half * 0.5)} ${n(t1 + half * 0.12)} ${n(cx + half * 0.12)} ${n(t1 + half * 0.08)}Z`;
  }
  const trunkW = Math.max(2, w * 0.1);
  return [
    { t: "rect", x: cx - trunkW / 2, y: base - h * 0.24, w: trunkW, h: h * 0.26, fill: colors.trunk },
    { t: "path", d, fill: colors.tree },
    { t: "path", d: lit, fill: colors.treeLit },
  ];
}

function hills(cfg, seed) {
  const r = rng(seed);
  const y = hillFn(seed, cfg.baseY, cfg.amp);
  const pts = [];
  for (let x = -200; x <= VB_W + 200; x += 25) pts.push([x, y(x)]);
  const top = `M${pts[0][0]} ${n(pts[0][1])}` + smooth(pts, 0.5);
  const shapes = [
    { t: "path", d: top + `L${VB_W + 200} ${BOTTOM}L-200 ${BOTTOM}Z`, fill: `url(#${cfg.grad})` },
    { t: "path", d: top, fill: "none", stroke: cfg.colors.rim, strokeWidth: cfg.rimWidth, opacity: 0.55 },
  ];
  const trees = [];
  for (let i = 0; i < cfg.trees; i++) {
    let x = -150 + r() * (VB_W + 300);
    if (cfg.avoidCenter && Math.abs(x - VB_W / 2) < VB_W * cfg.avoidCenter) {
      x += (x < VB_W / 2 ? -1 : 1) * VB_W * cfg.avoidCenter;
    }
    const h = cfg.treeMin + r() * (cfg.treeMax - cfg.treeMin);
    trees.push({ x, base: y(x) + 4 + r() * cfg.sink, h });
  }
  trees.sort((a, b) => a.base - b.base);
  trees.forEach((t) => shapes.push(...pine(r, t.x, t.base, t.h, cfg.colors)));
  return shapes;
}

const SNOW = { snow: "#e8f3fc", snowShade: "#a9c3dc" };

/** Back → front. depth drives parallax and the intro rise. */
export function buildLandscape() {
  return [
    {
      key: "far",
      depth: 0.08,
      shapes: range(
        {
          baseY: 585, count: 10, hMin: 210, hMax: 320, jag: 6, snow: 0.3, snowMinH: 0, rimWidth: 1.5,
          colors: { base: "#3f6f9b", shade: "#33608a", rim: "#cfe4f7", ...SNOW, snow: "#dcebf8", snowShade: "#9fbad3" },
        },
        11,
      ),
    },
    { key: "mist-far", depth: 0.1, mist: { y: 570, color: "#9cc0e2", opacity: 0.32 } },
    {
      key: "mid",
      depth: 0.15,
      shapes: range(
        {
          baseY: 650, count: 8, hMin: 190, hMax: 290, jag: 10, snow: 0.24, snowMinH: 210, rimWidth: 1.8,
          colors: { base: "#2b5884", shade: "#214a72", rim: "#b8d6f0", ...SNOW },
        },
        23,
      ),
    },
    { key: "mist-mid", depth: 0.18, mist: { y: 645, color: "#86b0d8", opacity: 0.3 } },
    {
      key: "near",
      depth: 0.24,
      shapes: range(
        {
          baseY: 720, count: 7, hMin: 160, hMax: 250, jag: 14, snow: 0.18, snowMinH: 215, rimWidth: 2,
          colors: { base: "#1d4268", shade: "#163657", rim: "#9cc4e6", ...SNOW },
        },
        37,
      ),
    },
    {
      key: "hills-back",
      depth: 0.32,
      grad: { id: "g-hills-back", top: "#173a5c", bottom: "#0f2a45" },
      shapes: hills(
        {
          baseY: 765, amp: 80, trees: 80, treeMin: 26, treeMax: 48, sink: 12, rimWidth: 1.6, grad: "g-hills-back",
          colors: { rim: "#7fb0db", tree: "#0f2a45", treeLit: "#1f4c74", trunk: "#0b2035" },
        },
        51,
      ),
    },
    { key: "mist-near", depth: 0.36, mist: { y: 765, color: "#7aa4cf", opacity: 0.26 } },
    {
      key: "hills-front",
      depth: 0.46,
      grad: { id: "g-hills-front", top: "#0f2a45", bottom: "#091d31" },
      shapes: hills(
        {
          baseY: 835, amp: 70, trees: 44, treeMin: 50, treeMax: 92, sink: 16, rimWidth: 1.8, grad: "g-hills-front",
          avoidCenter: 0.12,
          colors: { rim: "#5f93c2", tree: "#081a2c", treeLit: "#15395c", trunk: "#06131f" },
        },
        67,
      ),
    },
    {
      key: "ground",
      depth: 0.7,
      grad: { id: "g-ground", top: "#071626", bottom: "#040c16" },
      shapes: hills(
        {
          baseY: 872, amp: 46, trees: 10, treeMin: 190, treeMax: 300, sink: 18, rimWidth: 1.6, grad: "g-ground",
          avoidCenter: 0.3,
          colors: { rim: "#3f74a6", tree: "#040e19", treeLit: "#0e2a45", trunk: "#030a12" },
        },
        79,
      ),
    },
  ];
}

/** Puffy cartoon cloud as overlapping circles (body + lit tops). */
export function cloud(seed) {
  const r = rng(seed);
  const puffs = [];
  const count = 4 + Math.floor(r() * 3);
  for (let i = 0; i < count; i++) {
    const cx = i * 34 + r() * 10;
    const rad = 22 + r() * 22 + (i > 0 && i < count - 1 ? 12 : 0);
    puffs.push({ cx, cy: 60 - rad * 0.55, r: rad });
  }
  return { puffs, width: count * 34 + 50 };
}
