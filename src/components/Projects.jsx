import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import gsap from "gsap";
import { Flip } from "gsap/Flip";
import Lenis from "lenis";
import useIntroAnimation from "../utils/store.js";
import { PROJECTS } from "../data/projects.js";
import { createAsciiField } from "./projects/asciiField.js";
import "./projects/projects.css";

gsap.registerPlugin(Flip);

const N = PROJECTS.length;
const EASE_OUT = "power3.out";
const EASE_EXPO = "expo.out";
const FOCUSABLE = "a[href], button:not([disabled])";
// A broken preview URL is swapped for a blank pixel so the energy-colour
// gradient behind the <img> shows instead of the browser's broken icon.
const BLANK = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";

const pad = (n) => String(n + 1).padStart(2, "0");
const clampDeg = gsap.utils.clamp(-8, 8);
const hideBroken = (e) => {
  if (e.currentTarget.src !== BLANK) e.currentTarget.src = BLANK;
};
const isReduced = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const canHover = () =>
  window.matchMedia("(hover: hover) and (pointer: fine) and (min-width: 768px)")
    .matches;

/**
 * Projects — a monumental typographic index of every project over a
 * full-screen ASCII field. Hovering a row morphs the field into that
 * project's image and shows a lagging cursor preview; opening a row Flips
 * the preview (or the phone thumbnail) into a full-screen detail dialog.
 */
const Projects = () => {
  const rootRef = useRef(null);
  const canvasRef = useRef(null);
  const fieldRef = useRef(null);
  const listRef = useRef(null);
  const previewRef = useRef(null);
  const clipRef = useRef(null);
  const imgRefs = useRef([]);
  const rowRefs = useRef([]);
  const thumbRefs = useRef([]);
  const dialogRef = useRef(null);
  const mediaRef = useRef(null);
  const ctxRef = useRef(null);
  const lenisRef = useRef(null);
  const moverRef = useRef(null);
  const flipStateRef = useRef(null);
  const prevActiveRef = useRef(-1);
  const shownRef = useRef(false);
  const openRef = useRef(-1);
  const returnFocusRef = useRef(null);

  const [active, setActive] = useState(-1);
  const [hovering, setHovering] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const projectId = new URLSearchParams(location.search).get("project");
  const openIdx = PROJECTS.findIndex((project) => project.id === projectId);
  const {
    setReverseGate,
    triggerGateEnter,
    setDotClick,
    setIntroAnimation,
    setIntroPlayed,
  } = useIntroAnimation();

  const goHome = useCallback(() => {
    setReverseGate(true);
    triggerGateEnter(false);
    setDotClick(false);
    setIntroAnimation(true);
    setIntroPlayed(true);
    navigate("/");
  }, [
    navigate,
    setReverseGate,
    triggerGateEnter,
    setDotClick,
    setIntroAnimation,
    setIntroPlayed,
  ]);

  // Smooth scroll (native scroll under reduced motion).
  useEffect(() => {
    if (isReduced()) return;
    const lenis = new Lenis({
      autoRaf: true,
      duration: 1.4,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      touchMultiplier: 1.15,
    });
    lenisRef.current = lenis;
    if (openRef.current >= 0) lenis.stop();
    return () => {
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  // Entrance + cursor-follow preview, all scoped to one context.
  useLayoutEffect(() => {
    const reduced = isReduced();
    const ctx = gsap.context(() => {
      const lines = gsap.utils.toArray(".pidx-line");
      if (reduced) {
        gsap.set(lines, { scaleX: 1 });
      } else {
        gsap.set(lines, { scaleX: 0 });
        gsap.to(lines, { scaleX: 1, duration: 1.1, ease: EASE_EXPO, stagger: 0.08, delay: 0.2 });
        gsap.from(".pidx-title", { yPercent: 110, duration: 0.9, ease: EASE_OUT, stagger: 0.08, delay: 0.3 });
        gsap.from(".pidx-index, .pidx-meta, .pidx-thumb", {
          y: 14,
          autoAlpha: 0,
          duration: 0.6,
          ease: EASE_OUT,
          stagger: 0.04,
          delay: 0.5,
        });
      }

      const el = previewRef.current;
      gsap.set(el, { xPercent: -50, yPercent: -50, x: innerWidth * 0.7, y: innerHeight * 0.5 });
      if (reduced || !canHover()) return;

      const xTo = gsap.quickTo(el, "x", { duration: 0.7, ease: EASE_OUT });
      const yTo = gsap.quickTo(el, "y", { duration: 0.7, ease: EASE_OUT });
      const rTo = gsap.quickTo(el, "rotation", { duration: 0.5, ease: EASE_OUT });
      const sTo = gsap.quickTo(el, "skewX", { duration: 0.5, ease: EASE_OUT });
      // Tilt follows horizontal cursor velocity, then relaxes once it stops.
      const settle = gsap.delayedCall(0.1, () => {
        rTo(0);
        sTo(0);
      }).pause();
      moverRef.current = { xTo, yTo };

      let lastX = null;
      const onMove = (e) => {
        const dx = lastX == null ? 0 : e.clientX - lastX;
        lastX = e.clientX;
        xTo(e.clientX);
        yTo(e.clientY);
        fieldRef.current?.setPointer(e.clientX, e.clientY);
        rTo(clampDeg(dx * 0.4));
        sTo(clampDeg(dx * 0.25));
        settle.restart(true);
      };
      window.addEventListener("pointermove", onMove);
      return () => {
        window.removeEventListener("pointermove", onMove);
        moverRef.current = null;
      };
    }, rootRef);
    ctxRef.current = ctx;
    return () => ctx.revert();
  }, []);

  // ASCII backdrop.
  useEffect(() => {
    const reduced = isReduced();
    const field = createAsciiField(canvasRef.current, { reduced });
    fieldRef.current = field;
    if (reduced) field.setTarget(PROJECTS[0]);
    if (openRef.current >= 0) field.setBurst(true);
    return () => {
      field.dispose();
      fieldRef.current = null;
    };
  }, []);

  // Field morphs into the hovered/open project; under reduced motion it
  // keeps the last one instead of fading back to noise.
  useEffect(() => {
    const field = fieldRef.current;
    if (!field) return;
    if (openIdx >= 0) field.setTarget(PROJECTS[openIdx]);
    else if (active >= 0 && hovering) field.setTarget(PROJECTS[active]);
    else if (!isReduced()) field.setTarget(null);
  }, [active, hovering, openIdx]);

  // Preview: vertical clip wipe between projects, direction follows the list.
  useEffect(() => {
    const prev = prevActiveRef.current;
    prevActiveRef.current = active;
    if (active < 0 || !ctxRef.current) return;
    ctxRef.current.add(() => {
      const imgs = imgRefs.current;
      gsap.set(imgs, { zIndex: 0 });
      if (prev >= 0) gsap.set(imgs[prev], { zIndex: 1 });
      if (prev < 0 || isReduced()) {
        gsap.set(imgs[active], { zIndex: 2, clipPath: "inset(0% 0% 0% 0%)" });
        return;
      }
      gsap.fromTo(
        imgs[active],
        { zIndex: 2, clipPath: active > prev ? "inset(100% 0% 0% 0%)" : "inset(0% 0% 100% 0%)" },
        { clipPath: "inset(0% 0% 0% 0%)", duration: 0.55, ease: EASE_EXPO, overwrite: true },
      );
    });
  }, [active]);

  const showPreview = (show) => {
    if (shownRef.current === show || !ctxRef.current) return;
    shownRef.current = show;
    ctxRef.current.add(() => {
      gsap.to(clipRef.current, {
        clipPath: show ? "inset(0% 0% 0% 0%)" : "inset(100% 0% 0% 0%)",
        duration: isReduced() ? 0 : 0.6,
        ease: EASE_EXPO,
        overwrite: true,
      });
    });
  };

  const activate = (i) => {
    if (openRef.current >= 0) return;
    setActive(i);
    setHovering(true);
    showPreview(true);
  };

  const deactivate = () => {
    if (openRef.current >= 0) return;
    setHovering(false);
    showPreview(false);
  };

  // Keyboard focus parks the preview beside the focused row.
  const onRowFocus = (i) => {
    activate(i);
    const r = rowRefs.current[i]?.getBoundingClientRect();
    const m = moverRef.current;
    if (r && m) {
      m.xTo(r.right - innerWidth * 0.2);
      m.yTo(r.top + r.height / 2);
    }
  };

  const onRowBlur = (e) => {
    if (!listRef.current?.contains(e.relatedTarget)) deactivate();
  };

  // The element the detail image Flips from/to: the cursor preview on
  // desktop, the row thumbnail on touch, none (plain fade) on reduced motion.
  const flipSource = (i) => {
    if (isReduced()) return null;
    if (canHover()) return previewRef.current;
    return thumbRefs.current[i] ?? null;
  };

  const open = (i) => {
    const src = flipSource(i);
    // Flip pairs elements by data-flip-id; the dialog image carries the same id.
    if (src) src.dataset.flipId = "pidx-media";
    flipStateRef.current = src ? Flip.getState(src) : null;
    setActive(i);
    const search = new URLSearchParams(location.search);
    search.set("project", PROJECTS[i].id);
    navigate(
      { search: search.toString(), hash: location.hash },
      { state: { ...location.state, fromProjectList: true } },
    );
  };

  // Keep the dialog's animations and scroll lock scoped to the open project.
  useLayoutEffect(() => {
    openRef.current = openIdx;
    if (openIdx < 0) {
      returnFocusRef.current?.focus({ preventScroll: true });
      returnFocusRef.current = null;
      return;
    }

    lenisRef.current?.stop();
    fieldRef.current?.setBurst(true);
    returnFocusRef.current = rowRefs.current[openIdx];
    const dialog = dialogRef.current;
    const motion = gsap.context(() => {
      gsap.set(previewRef.current, { autoAlpha: 0 });
      const state = flipStateRef.current;
      flipStateRef.current = null;
      if (!state || isReduced()) return;
      // width/height (not scale) so object-fit keeps the image undistorted.
      Flip.from(state, { targets: mediaRef.current, duration: 0.9, ease: "expo.inOut" });
      gsap.from(dialog.querySelectorAll("[data-reveal]"), {
        y: 24,
        autoAlpha: 0,
        duration: 0.6,
        ease: EASE_OUT,
        stagger: 0.06,
        delay: 0.45,
      });
      gsap.from(dialog, { backgroundColor: "rgba(16,14,14,0)", duration: 0.7, delay: 0.35 });
    }, dialog);
    dialog.querySelector(".pidx-close").focus({ preventScroll: true });

    return () => {
      motion.revert();
      fieldRef.current?.setBurst(false);
      lenisRef.current?.start();
    };
  }, [openIdx]);

  const close = () => {
    if (openRef.current < 0) return;
    openRef.current = -1;
    if (location.state?.fromProjectList) {
      navigate(-1);
      return;
    }
    const search = new URLSearchParams(location.search);
    search.delete("project");
    navigate({ search: search.toString(), hash: location.hash }, { replace: true });
  };

  // Esc closes; Tab is trapped inside the dialog.
  const onDialogKey = (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      close();
      return;
    }
    if (e.key !== "Tab") return;
    const f = [...dialogRef.current.querySelectorAll(FOCUSABLE)].filter(
      (element) => getComputedStyle(element).visibility === "visible",
    );
    const first = f[0];
    const last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const p = openIdx >= 0 ? PROJECTS[openIdx] : null;

  return (
    <div ref={rootRef} className="relative min-h-screen bg-[#100e0e] text-white">
      <canvas ref={canvasRef} className="pidx-field" aria-hidden />
      <div className="projects-vignette pointer-events-none fixed inset-0 z-[3]" />
      <div className="projects-grain pointer-events-none fixed inset-0 z-[3]" />
      <div className="pidx-header-fade" aria-hidden />

      <header
        className="fixed top-0 left-0 right-0 z-30 flex items-start justify-between p-5 md:p-8 pointer-events-none"
        inert={openIdx >= 0 || undefined}
      >
        <div>
          <p className="font-[family-name:var(--font-display)] text-[11px] md:text-xs tracking-[0.35em] uppercase text-white/55">
            Projects
          </p>
          <p className="mt-2 font-[family-name:var(--font-body)] text-xs text-white/40">
            <span className="pidx-hint--pointer">Hover to preview — click to open</span>
            <span className="pidx-hint--touch">Tap a project to open</span>
          </p>
        </div>
        <button
          type="button"
          onClick={goHome}
          className="projects-back pointer-events-auto"
        >
          ← Gate
        </button>
      </header>

      <main
        className="pidx-main relative z-10 px-4 md:px-10 pt-[22vh] pb-[18vh]"
        inert={openIdx >= 0 ? true : undefined}
        aria-hidden={openIdx >= 0 || undefined}
      >
        <ul
          ref={listRef}
          className={`pidx-list ${hovering ? "is-hovering" : ""}`}
          onPointerLeave={deactivate}
        >
          {PROJECTS.map((proj, i) => (
            <li key={proj.id} className="relative">
              <span className="pidx-line" aria-hidden />
              {i === N - 1 && <span className="pidx-line pidx-line--end" aria-hidden />}
              <button
                type="button"
                ref={(el) => (rowRefs.current[i] = el)}
                className={`pidx-row ${active === i && hovering ? "is-active" : ""}`}
                style={{ "--c": proj.energy.color }}
                data-cursor="Open"
                aria-haspopup="dialog"
                onPointerEnter={() => activate(i)}
                onFocus={() => onRowFocus(i)}
                onBlur={onRowBlur}
                onClick={() => open(i)}
              >
                <span className="pidx-index">{pad(i)}</span>
                <span className="pidx-mask">
                  <span className="pidx-title">{proj.title}</span>
                </span>
                <span className="pidx-meta">
                  {proj.liveUrl ? "Live Project" : proj.year}
                  {proj.stack && (
                    <>
                      <br />
                      {proj.stack.join(" / ")}
                    </>
                  )}
                </span>
                <span
                  ref={(el) => (thumbRefs.current[i] = el)}
                  className="pidx-thumb pidx-layer"
                  aria-hidden
                >
                  {proj.preview && <img src={proj.preview} alt="" onError={hideBroken} />}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </main>

      <div ref={previewRef} className="pidx-preview" aria-hidden>
        <div ref={clipRef} className="pidx-preview__clip">
          {PROJECTS.map((proj, i) => (
            <div
              key={proj.id}
              ref={(el) => (imgRefs.current[i] = el)}
              className="pidx-layer"
              style={{ "--c": proj.energy.color }}
            >
              {proj.preview && <img src={proj.preview} alt="" onError={hideBroken} />}
            </div>
          ))}
        </div>
      </div>

      {p && (
        <div
          ref={dialogRef}
          className="pidx-detail"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pidx-detail-title"
          data-lenis-prevent
          onKeyDown={onDialogKey}
        >
          <div
            ref={mediaRef}
            data-flip-id="pidx-media"
            className="pidx-detail__media pidx-layer"
            style={{ "--c": p.energy.color }}
          >
            {p.preview && (
              <img src={p.preview} alt={p.previewAlt ?? ""} onError={hideBroken} />
            )}
          </div>
          <button type="button" className="projects-back pidx-close" onClick={close}>
            ← All Projects
          </button>
          <div className="pidx-detail__body">
            <p data-reveal className="pidx-index" style={{ color: p.energy.color }}>
              {pad(openIdx)} / {pad(N - 1)}
            </p>
            <h2
              id="pidx-detail-title"
              data-reveal
              className="mt-3 font-[family-name:var(--font-display)] font-bold uppercase leading-[0.92] tracking-[-0.02em] text-[clamp(40px,7vw,120px)]"
            >
              {p.title}
            </h2>
            <p
              data-reveal
              className="mt-6 max-w-[38rem] font-[family-name:var(--font-body)] text-xl md:text-2xl leading-snug text-white/80"
            >
              {p.description}
            </p>
            {p.stack && (
              <ul data-reveal className="mt-6 flex flex-wrap gap-2" aria-label="Stack">
                {p.stack.map((s) => (
                  <li key={s} className="pidx-chip">
                    {s}
                  </li>
                ))}
              </ul>
            )}
            {p.year && (
              <p data-reveal className="mt-5 pidx-meta pidx-detail__meta">
                {p.year}
              </p>
            )}
            <div data-reveal className="mt-8 flex flex-wrap gap-3">
              {p.liveUrl && (
                <a
                  href={p.liveUrl}
                  className="project-card__btn project-card__btn--primary"
                  target="_blank"
                  rel="noreferrer"
                >
                  Visit Live Site
                </a>
              )}
              {p.githubUrl && (
                <a
                  href={p.githubUrl}
                  className="project-card__btn"
                  target="_blank"
                  rel="noreferrer"
                >
                  View on GitHub
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Projects;
