import { useEffect, useRef } from "react";
import gsap from "gsap";
import { preloadAssets } from "../utils/preloadAssets.js";

// Shortest time the loader stays up, so its motion never flashes past on a warm cache.
const MIN_MS = 2600;

const DISPLAY = { fontFamily: "var(--font-display)" };
const SERIF = { fontFamily: "var(--font-body)" };

// Ocean palette, matched to the gate scene (sky 0x001247, water 0x0c56e9).
const INK = "#020b24";
const FOAM = "#e3f3ff";
const ACCENT = "#4fc3ff";
const OCEAN = "linear-gradient(90deg, #9fe3ff, #4fc3ff 45%, #0c56e9)";
const LIQUID = "linear-gradient(180deg, #c8f0ff, #4fc3ff 40%, #0c56e9 80%, #4fc3ff)";

const WORD = "PORTFOLIO SITE".split("");
const COLUMNS = 8;
const WAVE_POINTS = 24;

const clamp01 = (value) => Math.min(1, Math.max(0, value));
const setText = (q, selector, text) => {
  const el = q(selector)[0];
  if (el && el.textContent !== text) el.textContent = text;
};

const View = () => (
  <>
    <div className="absolute inset-0 flex">
      {Array.from({ length: COLUMNS }, (_, i) => (
        <div
          key={i}
          className="ld-col relative h-full flex-1 overflow-hidden border-r border-white/4 last:border-r-0"
          style={{ background: INK }}
        >
          <div
            className="ld-colfill absolute inset-0 origin-bottom scale-y-0"
            style={{ background: "linear-gradient(to top, rgba(79,195,255,0.14), transparent 65%)" }}
          />
        </div>
      ))}
    </div>

    <div className="ld-center absolute inset-0" style={{ color: FOAM }}>
      <p
        className="ld-name absolute inset-x-0 top-8 sm:top-10 text-center text-xs sm:text-sm uppercase tracking-[0.5em] text-white/80"
        style={DISPLAY}
      >
        Pandya Shivam
      </p>

      <div className="absolute inset-0 flex flex-col items-center justify-center px-4">
        <div
          className="relative whitespace-nowrap text-[10vw] sm:text-[8.5vw] font-bold leading-none tracking-tight"
          style={DISPLAY}
        >
          <div
            className="ld-outline flex"
            style={{ color: "transparent", WebkitTextStroke: "1px rgba(79,195,255,0.45)" }}
          >
            {WORD.map((letter, i) => (
              <span key={i}>{letter}</span>
            ))}
          </div>
          <div
            className="ld-fill absolute inset-0 flex"
            style={{ clipPath: "inset(100% 0 0 0)", filter: "drop-shadow(0 0 18px rgba(12,86,233,0.55))" }}
            aria-hidden
          >
            {WORD.map((letter, i) => (
              <span
                key={i}
                style={{
                  color: "transparent",
                  backgroundImage: LIQUID,
                  backgroundSize: "100% 200%",
                  WebkitBackgroundClip: "text",
                  backgroundClip: "text",
                }}
              >
                {letter}
              </span>
            ))}
          </div>
        </div>

        <div className="ld-meta mt-8 flex flex-col items-center">
          <div className="h-px w-[min(60vw,320px)] bg-white/10">
            <div className="ld-bar h-full origin-left scale-x-0" style={{ background: OCEAN }} />
          </div>
          <div
            className="mt-4 flex items-center gap-4 text-[11px] uppercase tracking-[0.4em] text-white/55"
            style={DISPLAY}
          >
            <span>Loading</span>
            <span className="h-px w-10 bg-white/20" />
            <span className="ld-pct tabular-nums" style={{ color: ACCENT }}>
              0%
            </span>
          </div>
          <span className="mt-3 text-lg italic text-white/45" style={SERIF}>
            Diving into the deep
          </span>
        </div>
      </div>
    </div>
  </>
);

const intro = (q) => {
  gsap.from(q(".ld-name"), { opacity: 0, y: -12, duration: 1.1, ease: "power3.out" });
  gsap.from(q(".ld-outline span, .ld-fill span"), {
    yPercent: 40,
    opacity: 0,
    stagger: 0.04,
    duration: 1.1,
    ease: "expo.out",
  });
  gsap.from(q(".ld-meta"), { opacity: 0, y: 12, duration: 1, delay: 0.3, ease: "power3.out" });
  gsap.to(q(".ld-fill span"), {
    backgroundPosition: "0% 100%",
    duration: 2.4,
    repeat: -1,
    yoyo: true,
    ease: "sine.inOut",
  });
};

const update = (q, p) => {
  // Liquid level rises through the glyphs; the wave calms to flat at empty and full.
  const time = performance.now() / 1000;
  const level = 100 - p * 108;
  const amp = 4 * Math.sin(Math.PI * p);
  const points = [];
  for (let i = 0; i <= WAVE_POINTS; i++) {
    const t = i / WAVE_POINTS;
    const y = level + amp * Math.sin(t * Math.PI * 4 + time * 3);
    points.push(`${(t * 100).toFixed(2)}% ${y.toFixed(2)}%`);
  }
  const fill = q(".ld-fill")[0];
  if (fill) fill.style.clipPath = `polygon(0% 100%, ${points.join(", ")}, 100% 100%)`;

  setText(q, ".ld-pct", `${Math.round(p * 100)}%`);
  gsap.set(q(".ld-bar"), { scaleX: p });
  q(".ld-colfill").forEach((el, i) => gsap.set(el, { scaleY: clamp01(p * COLUMNS - i) }));
};

const exit = (q, tl) => {
  const letterOut = {
    yPercent: -30,
    opacity: 0,
    filter: "blur(10px)",
    duration: 0.8,
    stagger: { each: 0.04, from: "center" },
    ease: "power3.in",
  };
  tl.to(q(".ld-name, .ld-meta"), { opacity: 0, y: -10, duration: 0.45, ease: "power2.in" })
    .to(q(".ld-outline span"), letterOut, "<")
    .to(q(".ld-fill span"), letterOut, "<")
    .to(
      q(".ld-col"),
      {
        yPercent: (i) => (i % 2 ? 100 : -100),
        duration: 1.1,
        stagger: 0.06,
        ease: "expo.inOut",
      },
      "-=0.25",
    );
};

/**
 * Preloads every scene asset behind a full-screen loader.
 * onReady: assets cached (mount the app underneath now).
 * onReveal: reveal is underway (start the intro).
 * onDone: loader fully gone (unmount it).
 */
const Loader = ({ onReady, onReveal, onDone }) => {
  const rootRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    const q = gsap.utils.selector(root);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const minMs = reduced ? 400 : MIN_MS;
    const start = performance.now();
    let real = 0;
    let shown = 0;
    let assetsDone = false;
    let cancelled = false;

    const ctx = gsap.context(() => intro(q), root);

    preloadAssets((value) => {
      real = value;
    }).then(() => {
      if (cancelled) return;
      real = 1;
      assetsDone = true;
      onReady?.();
    });

    const reveal = () =>
      ctx.add(() => {
        const tl = gsap.timeline({ delay: 0.3, onComplete: () => onDone?.() });
        exit(q, tl);
        tl.call(() => onReveal?.(), null, tl.duration() * 0.45);
        if (reduced) tl.timeScale(2.5);
      });

    // Displayed progress eases toward the real one, capped by elapsed time.
    const tick = () => {
      const target = Math.min(real, (performance.now() - start) / minMs);
      shown += (target - shown) * 0.08;
      if (target - shown < 0.0015) shown = target;
      update(q, shown);
      root.setAttribute("aria-valuenow", String(Math.round(shown * 100)));
      if (assetsDone && shown >= 1) {
        gsap.ticker.remove(tick);
        reveal();
      }
    };
    gsap.ticker.add(tick);

    return () => {
      cancelled = true;
      gsap.ticker.remove(tick);
      ctx.revert();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      ref={rootRef}
      className="fixed inset-0 z-100 overflow-hidden select-none"
      role="progressbar"
      aria-label="Loading portfolio"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={0}
    >
      <View />
    </div>
  );
};

export default Loader;
