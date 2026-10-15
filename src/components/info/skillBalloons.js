/**
 * Skill balloons: one logo balloon per skill, each tied by a verlet rope to
 * a point on the "fullstack developer" model, like bunches held in hands.
 *
 * Screen-space simulation (px). Each rope is ROPE_PTS verlet points: point 0
 * is pinned to its anchor (projected from the 3D text every frame), the last
 * point is the balloon's knot. Knots get buoyancy, a weak pull toward a home
 * column (so the bouquet fans across the screen), wind, cursor push and
 * balloon-balloon separation; rope points sag slightly under gravity.
 *
 * The caller owns the frame loop: call update(dt, anchors) once per frame
 * with anchors as [{ x, y }] in client px.
 */
const ROPE_PTS = 7;
const ITER = 8;
const DAMP = 0.985;
const BUOYANCY = 1600; // px/s² up on the knot (must beat the rope's weight)
const ROPE_GRAVITY = 25; // px/s² down on interior rope points (slight sag)
const HOME_PULL = 1.6; // 1/s² toward the home column
const CURSOR_R = 130;
const TOP_MARGIN = 96; // keep clear of the header / back button

const luminance = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};

// Near-black brands would vanish on the dark page: give them graphite rubber.
const balloonColors = (hex) => {
  const l = luminance(hex);
  if (l < 0.03) return { body: "#3b3a44", ink: "#ffffff" };
  return { body: hex, ink: l > 0.45 ? "#17140f" : "#ffffff" };
};

// Deterministic per-index randomness so the layout is stable between visits.
const rand = (i, salt) => {
  const s = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export function createSkillBalloons(container, skills, { reduced = false } = {}) {
  const svgNS = "http://www.w3.org/2000/svg";
  const strings = document.createElementNS(svgNS, "svg");
  strings.setAttribute("class", "sb-strings");
  strings.setAttribute("aria-hidden", "true");
  container.appendChild(strings);

  const layer = document.createElement("div");
  layer.className = "sb-layer";
  layer.setAttribute("aria-hidden", "true");
  container.appendChild(layer);

  let W = window.innerWidth;
  let H = window.innerHeight;
  let size = W < 768 ? 36 : 52;
  container.style.setProperty("--sb-size", `${size}px`);

  const balloons = skills.map((s, i) => {
    const { body, ink } = balloonColors(s.hex);
    const el = document.createElement("div");
    el.className = "sb-balloon";
    el.style.setProperty("--c", body);
    el.style.setProperty("--ink", ink);
    el.innerHTML =
      `<span class="sb-body"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${s.path}"/></svg></span>` +
      `<span class="sb-label">${s.name}</span>`;
    layer.appendChild(el);

    const path = document.createElementNS(svgNS, "path");
    strings.appendChild(path);

    return {
      el,
      path,
      // rope points (current + previous for verlet)
      px: new Float32Array(ROPE_PTS),
      py: new Float32Array(ROPE_PTS),
      ox: new Float32Array(ROPE_PTS),
      oy: new Float32Array(ROPE_PTS),
      seg: 0, // full rope length / segments
      segNow: 0, // slack-trimmed length used this step
      topFrac: 0.16 + rand(i, 1) * 0.3, // resting height, fraction of H
      homeFrac: 0, // set in layout()
      phase: rand(i, 2) * Math.PI * 2,
      curl: (rand(i, 3) - 0.5) * 2, // per-string waviness
      scale: reduced ? 1 : 0,
      delay: reduced ? 0 : 0.25 + i * 0.035,
      anchor: 0,
      started: false,
      grabbed: false,
      angle: 0,
    };
  });

  let anchorCount = 0;
  let time = 0;
  let cursorX = -1e4;
  let cursorY = -1e4;
  let dragged = null;
  let relayout = false;

  // Spread balloons over home columns in anchor order, so neighbouring
  // strings stay neighbours and rarely cross.
  const layout = (anchors) => {
    anchorCount = anchors.length;
    const n = balloons.length;
    balloons.forEach((b, i) => {
      b.anchor = Math.min(anchorCount - 1, Math.floor((i / n) * anchorCount));
      b.homeFrac = 0.06 + ((i + 0.5) / n) * 0.88 + (rand(i, 4) - 0.5) * 0.04;
    });
  };

  const placeRope = (b, a, collapsed) => {
    const len = Math.max(a.y - b.topFrac * H, H * 0.12);
    b.seg = len / (ROPE_PTS - 1);
    for (let k = 0; k < ROPE_PTS; k++) {
      const t = collapsed ? 0 : k / (ROPE_PTS - 1);
      const x = a.x + (b.homeFrac * W - a.x) * t;
      const y = a.y - len * t;
      b.px[k] = b.ox[k] = x;
      b.py[k] = b.oy[k] = y;
    }
  };

  const step = (dt, anchors) => {
    const dt2 = dt * dt;
    const r = size / 2;
    const minD = size * 1.08;

    for (const b of balloons) {
      if (!b.started) continue;
      const a = anchors[b.anchor];
      const last = ROPE_PTS - 1;
      for (let k = 1; k <= last; k++) {
        const vx = (b.px[k] - b.ox[k]) * DAMP;
        const vy = (b.py[k] - b.oy[k]) * DAMP;
        b.ox[k] = b.px[k];
        b.oy[k] = b.py[k];
        let ax = 0;
        let ay = ROPE_GRAVITY;
        if (k === last) {
          ay = -BUOYANCY * b.scale;
          ax = (b.homeFrac * W - b.px[k]) * HOME_PULL;
          if (!reduced) {
            ax += Math.sin(time * 0.45 + b.phase) * 60 + Math.sin(time * 1.1 + b.phase * 2) * 25;
            const dx = b.px[k] - cursorX;
            const dy = b.py[k] - r - cursorY;
            const d = Math.hypot(dx, dy);
            if (d < CURSOR_R && d > 0.01 && !b.grabbed) {
              const f = (1 - d / CURSOR_R) * 5200;
              ax += (dx / d) * f;
              ay += (dy / d) * f;
            }
          }
        } else if (!reduced) {
          // A little per-string curl so the ropes read as loose, random paths.
          ax += Math.sin(time * 0.8 + b.phase + k) * 40 * b.curl;
        }
        b.px[k] += vx + ax * dt2;
        b.py[k] += vy + ay * dt2;
      }
      b.px[0] = b.ox[0] = a.x;
      b.py[0] = b.oy[0] = a.y;
      if (b.grabbed) {
        b.px[last] = cursorX;
        b.py[last] = cursorY + r;
      }
    }

    // A balloon held back by its neighbours or the top edge would leave its
    // spare string looping under the text; take the slack in, keeping just a
    // little (4%) so the string still curves.
    for (const b of balloons) {
      if (!b.started) continue;
      const last = ROPE_PTS - 1;
      const span = Math.hypot(b.px[last] - b.px[0], b.py[last] - b.py[0]);
      b.segNow = Math.min(b.seg, (span * 1.04) / last);
    }

    for (let it = 0; it < ITER; it++) {
      for (const b of balloons) {
        if (!b.started) continue;
        // Rope segment lengths (inextensible, point 0 pinned).
        for (let k = 0; k < ROPE_PTS - 1; k++) {
          const dx = b.px[k + 1] - b.px[k];
          const dy = b.py[k + 1] - b.py[k];
          const d = Math.hypot(dx, dy) || 1e-4;
          const diff = (d - b.segNow) / d;
          if (k === 0) {
            b.px[1] -= dx * diff;
            b.py[1] -= dy * diff;
          } else {
            b.px[k] += dx * diff * 0.5;
            b.py[k] += dy * diff * 0.5;
            b.px[k + 1] -= dx * diff * 0.5;
            b.py[k + 1] -= dy * diff * 0.5;
          }
        }
        // Stay on screen, below the header.
        const last = ROPE_PTS - 1;
        b.px[last] = Math.min(W - r - 6, Math.max(r + 6, b.px[last]));
        b.py[last] = Math.max(TOP_MARGIN + size, b.py[last]);
      }
      // Balloons never overlap (knot sits r below the centre).
      for (let i = 0; i < balloons.length; i++) {
        const A = balloons[i];
        if (!A.started) continue;
        for (let j = i + 1; j < balloons.length; j++) {
          const B = balloons[j];
          if (!B.started) continue;
          const la = ROPE_PTS - 1;
          const dx = B.px[la] - A.px[la];
          const dy = B.py[la] - A.py[la];
          const d2 = dx * dx + dy * dy;
          if (d2 >= minD * minD || d2 < 1e-6) continue;
          const d = Math.sqrt(d2);
          const push = ((minD - d) / d) * 0.5;
          if (!A.grabbed) {
            A.px[la] -= dx * push;
            A.py[la] -= dy * push;
          }
          if (!B.grabbed) {
            B.px[la] += dx * push;
            B.py[la] += dy * push;
          }
        }
      }
    }
  };

  const render = () => {
    const r = size / 2;
    for (const b of balloons) {
      const last = ROPE_PTS - 1;
      if (!b.started) {
        b.el.style.opacity = "0";
        b.path.setAttribute("d", "");
        continue;
      }
      // Tilt with the last rope segment.
      const tx = b.px[last] - b.px[last - 1];
      const ty = b.py[last] - b.py[last - 1];
      const target = Math.atan2(tx, -ty) * (180 / Math.PI) * 0.6;
      b.angle += (target - b.angle) * 0.2;
      const x = b.px[last];
      const y = b.py[last] - r;
      b.el.style.opacity = "1";
      b.el.style.transform =
        `translate3d(${(x - r).toFixed(1)}px, ${(y - r).toFixed(1)}px, 0) rotate(${b.angle.toFixed(2)}deg) scale(${b.scale.toFixed(3)})`;

      // Smooth curve through the rope points (quadratic midpoints).
      let d = `M${b.px[0].toFixed(1)} ${b.py[0].toFixed(1)}`;
      for (let k = 1; k < last; k++) {
        const mx = (b.px[k] + b.px[k + 1]) / 2;
        const my = (b.py[k] + b.py[k + 1]) / 2;
        d += ` Q${b.px[k].toFixed(1)} ${b.py[k].toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
      }
      d += ` L${b.px[last].toFixed(1)} ${b.py[last].toFixed(1)}`;
      b.path.setAttribute("d", d);
    }
  };

  const update = (dt, anchors) => {
    if (!anchors.length) return;
    if (anchorCount !== anchors.length) layout(anchors);
    if (relayout) {
      // After a resize, re-hang every released balloon in its new spot.
      relayout = false;
      for (const b of balloons) if (b.started) placeRope(b, anchors[b.anchor], false);
    }
    time += dt;
    for (const b of balloons) {
      if (!b.started && time >= b.delay) {
        b.started = true;
        // Reduced motion starts in place; otherwise the balloon is released
        // from the hand and inflates on its way up.
        placeRope(b, anchors[b.anchor], !reduced);
      }
      if (b.started && b.scale < 1) b.scale = Math.min(1, b.scale + dt * 1.8);
    }
    // Fixed substeps keep the ropes stable at any frame rate.
    const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
    for (let s = 0; s < steps; s++) step(dt / steps, anchors);
    render();
  };

  const onMove = (e) => {
    cursorX = e.clientX;
    cursorY = e.clientY;
  };
  const onLeave = () => {
    cursorX = cursorY = -1e4;
  };
  const onDown = (e) => {
    const el = e.target.closest?.(".sb-balloon");
    const b = el && balloons.find((x) => x.el === el);
    if (!b || reduced) return;
    dragged = b;
    b.grabbed = true;
    el.classList.add("is-grabbed");
    onMove(e);
    e.preventDefault();
  };
  const onUp = () => {
    if (!dragged) return;
    dragged.grabbed = false;
    dragged.el.classList.remove("is-grabbed");
    dragged = null;
  };

  window.addEventListener("pointermove", onMove);
  document.addEventListener("pointerleave", onLeave);
  layer.addEventListener("pointerdown", onDown);
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onUp);

  return {
    update,
    resize() {
      W = window.innerWidth;
      H = window.innerHeight;
      size = W < 768 ? 36 : 52;
      container.style.setProperty("--sb-size", `${size}px`);
      anchorCount = 0;
      relayout = true;
    },
    dispose() {
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
      layer.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      strings.remove();
      layer.remove();
    },
  };
}
