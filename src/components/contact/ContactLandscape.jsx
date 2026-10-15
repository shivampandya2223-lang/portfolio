import { useLayoutEffect, useMemo, useRef } from "react";
import gsap from "gsap";
import { buildLandscape, cloud, VB_W, VB_H } from "./landscape.js";
import "./landscape.css";

const STAR_COUNT = 90;
const FIREFLIES = 16;

// Deterministic scatter (stable markup between renders).
const hash = (i, s) => {
  const v = Math.sin(i * 91.7 + s * 47.3) * 43758.5453;
  return v - Math.floor(v);
};

const STARS = Array.from({ length: STAR_COUNT }, (_, i) => ({
  left: hash(i, 1) * 100,
  top: Math.pow(hash(i, 2), 1.6) * 58,
  size: 1 + hash(i, 3) * 2.2,
  delay: hash(i, 4) * 6,
  dur: 2.5 + hash(i, 5) * 4,
  sparkle: hash(i, 6) > 0.9,
}));

const CLOUDS = [
  { seed: 3, x: 120, y: 120, s: 1.4, o: 0.55 },
  { seed: 8, x: 760, y: 70, s: 1.0, o: 0.4 },
  { seed: 13, x: 1180, y: 200, s: 1.7, o: 0.5 },
  { seed: 21, x: 420, y: 260, s: 0.9, o: 0.32 },
].map((c) => ({ ...c, ...cloud(c.seed) }));

const MIST_BLOBS = 7;

function Shape({ s }) {
  if (s.t === "rect") {
    return (
      <rect
        x={s.x ?? -200}
        y={s.y}
        width={s.w ?? VB_W + 400}
        height={s.h}
        fill={s.fill}
      />
    );
  }
  if (s.t === "path") {
    return (
      <path
        d={s.d}
        fill={s.fill}
        stroke={s.stroke}
        strokeWidth={s.strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={s.opacity}
        clipPath={s.clip ? `url(#${s.clip})` : undefined}
      />
    );
  }
  return null;
}

/**
 * Cartoon night landscape behind the contact card: layered, cel-shaded
 * mountains and pine hills that rise in, breathe, and shift with the
 * pointer by depth. Each layer is its own <svg> so motion stays on the
 * compositor.
 */
const ContactLandscape = () => {
  const rootRef = useRef(null);
  const layers = useMemo(() => buildLandscape(), []);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const mm = gsap.matchMedia();
    mm.add(
      {
        motion: "(prefers-reduced-motion: no-preference)",
        reduce: "(prefers-reduced-motion: reduce)",
      },
      (ctx) => {
        if (ctx.conditions.reduce) return;
        const q = gsap.utils.selector(root);
        const wrappers = q(".cl-pl");
        const arts = q(".cl-art");

        // Intro: sky settles, layers rise back-to-front, then breathe.
        const intro = gsap.timeline({ defaults: { ease: "expo.out" } });
        intro.from(q(".cl-sky, .cl-stars, .cl-moon"), { autoAlpha: 0, duration: 1.6, ease: "power1.inOut" }, 0);
        arts.forEach((el, i) => {
          const depth = Number(el.dataset.depth);
          intro.from(el, { y: 80 + depth * 260, autoAlpha: 0, duration: 1.9 }, 0.15 + i * 0.09);
        });
        intro.add(() => {
          arts.forEach((el) => {
            const depth = Number(el.dataset.depth);
            gsap.to(el, {
              y: -(2 + depth * 9),
              duration: 6.5 - depth * 3,
              ease: "sine.inOut",
              yoyo: true,
              repeat: -1,
            });
          });
        });

        // Pointer parallax by depth (on wrappers, so it never fights the float).
        const movers = wrappers.map((el) => ({
          depth: Number(el.dataset.depth),
          x: gsap.quickTo(el, "x", { duration: 1.4, ease: "power3.out" }),
          y: gsap.quickTo(el, "y", { duration: 1.4, ease: "power3.out" }),
        }));
        const onMove = (e) => {
          const nx = (e.clientX / window.innerWidth) * 2 - 1;
          const ny = (e.clientY / window.innerHeight) * 2 - 1;
          movers.forEach((m) => {
            m.x(-nx * m.depth * 55);
            m.y(-ny * m.depth * 18);
          });
        };
        window.addEventListener("pointermove", onMove);

        // Clouds drift; mist rolls; the moon's halo breathes.
        q(".cl-cloud").forEach((el, i) => {
          gsap.to(el, { x: `+=${180 + i * 60}`, duration: 70 + i * 25, ease: "sine.inOut", yoyo: true, repeat: -1 });
        });
        q(".cl-mist-blob").forEach((el, i) => {
          gsap.to(el, {
            x: `+=${(i % 2 ? -1 : 1) * (90 + (i % 3) * 40)}`,
            duration: 14 + (i % 4) * 5,
            ease: "sine.inOut",
            yoyo: true,
            repeat: -1,
          });
        });
        gsap.to(q(".cl-moon-halo"), { scale: 1.08, opacity: 0.85, duration: 5, ease: "sine.inOut", yoyo: true, repeat: -1 });
        gsap.to(q(".cl-moon"), { y: -8, duration: 9, ease: "sine.inOut", yoyo: true, repeat: -1 });

        // Fireflies wander and glow.
        q(".cl-firefly").forEach((el) => {
          gsap.to(el, {
            x: "random(-60, 60)",
            y: "random(-40, 30)",
            duration: "random(3, 6)",
            ease: "sine.inOut",
            repeat: -1,
            repeatRefresh: true,
          });
          gsap.to(el, { opacity: "random(0.15, 1)", duration: "random(0.8, 2)", repeat: -1, repeatRefresh: true, yoyo: true });
        });

        // A shooting star every so often.
        const shoot = q(".cl-shoot")[0];
        const fire = () => {
          gsap.set(shoot, {
            left: `${15 + Math.random() * 55}%`,
            top: `${6 + Math.random() * 22}%`,
            x: 0,
            y: 0,
            scaleX: 0.2,
            opacity: 0,
          });
          gsap
            .timeline({ onComplete: () => gsap.delayedCall(6 + Math.random() * 8, fire) })
            .to(shoot, { opacity: 1, scaleX: 1, duration: 0.25, ease: "power2.out" })
            .to(shoot, { x: 260, y: 120, duration: 0.9, ease: "power2.in" }, 0)
            .to(shoot, { opacity: 0, duration: 0.35 }, 0.6);
        };
        gsap.delayedCall(3.5, fire);

        return () => window.removeEventListener("pointermove", onMove);
      },
    );
    return () => mm.revert();
  }, []);

  return (
    <div ref={rootRef} className="cl-root" aria-hidden>
      <div className="cl-sky" />

      <div className="cl-stars">
        {STARS.map((s, i) => (
          <span
            key={i}
            className={s.sparkle ? "cl-star cl-star--sparkle" : "cl-star"}
            style={{
              left: `${s.left}%`,
              top: `${s.top}%`,
              width: s.size,
              height: s.size,
              animationDelay: `${s.delay}s`,
              animationDuration: `${s.dur}s`,
            }}
          />
        ))}
      </div>

      <div className="cl-moon">
        <div className="cl-moon-halo" />
        <svg viewBox="0 0 100 100">
          <defs>
            <radialGradient id="cl-moon-g" cx="38%" cy="35%" r="70%">
              <stop offset="0" stopColor="#ffffff" />
              <stop offset="0.7" stopColor="#e6eefb" />
              <stop offset="1" stopColor="#c3d3ea" />
            </radialGradient>
          </defs>
          <circle cx="50" cy="50" r="46" fill="url(#cl-moon-g)" />
          <circle cx="36" cy="40" r="9" fill="#d3e0f1" />
          <circle cx="60" cy="62" r="12" fill="#d6e2f2" />
          <circle cx="64" cy="32" r="5" fill="#d3e0f1" />
          <circle cx="30" cy="66" r="4.5" fill="#d8e3f2" />
          <path d="M18 62a38 38 0 0 0 62 14a44 44 0 0 1-62-14z" fill="#b9cbe4" opacity="0.6" />
        </svg>
      </div>

      <div className="cl-pl" data-depth="0.04">
        <svg className="cl-art" data-depth="0.04" viewBox={`0 0 ${VB_W} ${VB_H}`} preserveAspectRatio="xMidYMax slice">
          {CLOUDS.map((c) => (
            <g key={c.seed} transform={`translate(${c.x} ${c.y}) scale(${c.s})`} opacity={c.o}>
              <g className="cl-cloud">
                {c.puffs.map((p, i) => (
                  <circle key={i} cx={p.cx} cy={p.cy} r={p.r} fill="#1c3b5d" />
                ))}
                <rect x={c.puffs[0].cx} y={40} width={c.width - 60} height={22} rx={11} fill="#1c3b5d" />
                {c.puffs.map((p, i) => (
                  <circle key={`l${i}`} cx={p.cx + p.r * 0.18} cy={p.cy - p.r * 0.2} r={p.r * 0.72} fill="#2b5179" />
                ))}
              </g>
            </g>
          ))}
        </svg>
      </div>

      <div className="cl-shoot" />

      {layers.map((layer) => (
        <div key={layer.key} className="cl-pl" data-depth={layer.depth}>
          <svg
            className="cl-art"
            data-depth={layer.depth}
            viewBox={`0 0 ${VB_W} ${VB_H}`}
            preserveAspectRatio="xMidYMax slice"
          >
            <defs>
              {layer.grad && (
                <linearGradient id={layer.grad.id} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor={layer.grad.top} />
                  <stop offset="0.5" stopColor={layer.grad.bottom} />
                </linearGradient>
              )}
              {layer.mist && (
                <radialGradient id={`mist-${layer.key}`}>
                  <stop offset="0" stopColor={layer.mist.color} stopOpacity={layer.mist.opacity} />
                  <stop offset="1" stopColor={layer.mist.color} stopOpacity="0" />
                </radialGradient>
              )}
              {layer.shapes
                ?.filter((s) => s.t === "clip")
                .map((s) => (
                  <clipPath key={s.id} id={s.id}>
                    <path d={s.d} />
                  </clipPath>
                ))}
            </defs>
            {layer.shapes?.map((s, i) => <Shape key={i} s={s} />)}
            {layer.mist &&
              Array.from({ length: MIST_BLOBS }, (_, i) => (
                <ellipse
                  key={i}
                  className="cl-mist-blob"
                  cx={-100 + (i / (MIST_BLOBS - 1)) * (VB_W + 200)}
                  cy={layer.mist.y + (i % 2 ? 10 : -6)}
                  rx={300 + (i % 3) * 60}
                  ry={46 + (i % 2) * 14}
                  fill={`url(#mist-${layer.key})`}
                />
              ))}
          </svg>
        </div>
      ))}

      <div className="cl-fireflies">
        {Array.from({ length: FIREFLIES }, (_, i) => (
          <span
            key={i}
            className="cl-firefly"
            style={{ left: `${4 + hash(i, 9) * 92}%`, bottom: `${4 + hash(i, 10) * 22}%` }}
          />
        ))}
      </div>
    </div>
  );
};

export default ContactLandscape;
