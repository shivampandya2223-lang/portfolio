import { useEffect, useRef, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import useIntroAnimation from "../utils/store.js";
import { PROJECTS, SECTION_VH } from "../data/projects.js";
import { createEnergyScene } from "./projects/createEnergyScene.js";
import { createWorldCards } from "./projects/createWorldCards.js";
import { getActiveIndex } from "./projects/orbit.js";

gsap.registerPlugin(ScrollTrigger);

const Projects = () => {
  const mountRef = useRef(null);
  const scrollRootRef = useRef(null);
  const sceneApiRef = useRef(null);
  const worldCardsRef = useRef(null);
  const lenisRef = useRef(null);
  const activeIndexRef = useRef(0);

  const [activeIndex, setActiveIndex] = useState(0);
  const [introDone, setIntroDone] = useState(false);
  const [ready, setReady] = useState(false);
  const [webgpuError, setWebgpuError] = useState(null);

  const navigate = useNavigate();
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

  useEffect(() => {
    if (!mountRef.current || !scrollRootRef.current) return;

    let disposed = false;
    let st = null;
    let introCall = null;
    const mount = mountRef.current;
    const api = createEnergyScene(mount);
    sceneApiRef.current = api;

    const boot = async () => {
      try {
        await api.init();
        if (disposed) {
          api.dispose();
          return;
        }

        // Persistent 3D glass panels orbiting the sculpture.
        const worldCards = createWorldCards({
          mount,
          camera: api.camera,
          projects: PROJECTS,
        });
        worldCardsRef.current = worldCards;
        api.attachWorldCards(worldCards);

        introCall = gsap.delayedCall(1.1, () => {
          if (!disposed) setIntroDone(true);
        });

        const lenis = new Lenis({
          duration: 1.4,
          easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
          smoothWheel: true,
          touchMultiplier: 1.15,
        });
        lenisRef.current = lenis;
        lenis.on("scroll", ScrollTrigger.update);

        const tickerFn = (time) => {
          lenis.raf(time * 1000);
        };
        gsap.ticker.add(tickerFn);
        gsap.ticker.lagSmoothing(0);
        lenis._tickerFn = tickerFn;

        // Single source of scroll truth. The scene damps it internally —
        // no competing tweens or animation loops.
        st = ScrollTrigger.create({
          trigger: scrollRootRef.current,
          start: "top top",
          end: "bottom bottom",
          scrub: 0.6,
          onUpdate: (self) => {
            api.setScrollProgress(self.progress);

            const idx = getActiveIndex(self.progress, PROJECTS.length);
            if (idx !== activeIndexRef.current) {
              activeIndexRef.current = idx;
              worldCards.setActive(idx);
              setActiveIndex(idx);
            }
          },
        });

        window.addEventListener("resize", onResize);
        setReady(true);
      } catch (err) {
        console.error(err);
        if (!disposed) {
          setWebgpuError(
            "WebGPU scene failed to start. Use a Chromium browser with WebGPU enabled.",
          );
        }
      }
    };

    const onResize = () => {
      api.resize();
      ScrollTrigger.refresh();
    };

    boot();

    return () => {
      disposed = true;
      window.removeEventListener("resize", onResize);
      introCall?.kill();
      st?.kill();
      if (lenisRef.current?._tickerFn) {
        gsap.ticker.remove(lenisRef.current._tickerFn);
      }
      lenisRef.current?.destroy();
      lenisRef.current = null;
      worldCardsRef.current = null;
      api.dispose();
      sceneApiRef.current = null;
      ScrollTrigger.getAll().forEach((t) => t.kill());
    };
  }, []);

  useEffect(() => {
    activeIndexRef.current = activeIndex;
    const api = sceneApiRef.current;
    if (!api || !ready) return;
    api.setEnergyState(PROJECTS[activeIndex].energy);
    worldCardsRef.current?.setActive(activeIndex);
  }, [activeIndex, ready]);

  const totalHeight = `${PROJECTS.length * SECTION_VH}vh`;

  return (
    <div className="projects-experience relative bg-[#100e0e] text-white">
      <div
        ref={mountRef}
        className="fixed inset-0 z-0 w-screen h-screen overflow-hidden"
        aria-hidden
      />

      <div className="projects-vignette pointer-events-none fixed inset-0 z-[3]" />
      <div className="projects-grain pointer-events-none fixed inset-0 z-[3]" />

      <div
        ref={scrollRootRef}
        className="relative z-10 w-screen pointer-events-none"
        style={{ height: totalHeight }}
      >
        {PROJECTS.map((p, i) => (
          <section
            key={p.id}
            className="w-full"
            style={{ height: `${SECTION_VH}vh` }}
            aria-label={`Chapter ${i + 1}: ${p.title}`}
          />
        ))}
      </div>

      <header className="fixed top-0 left-0 right-0 z-30 flex items-start justify-between p-5 md:p-8 pointer-events-none">
        <div>
          <p className="font-[family-name:var(--font-display)] text-[11px] md:text-xs tracking-[0.35em] uppercase text-white/55">
            Projects
          </p>
          <p
            className={`mt-2 font-[family-name:var(--font-body)] text-xs text-white/40 transition-opacity duration-700 ${
              introDone ? "opacity-100" : "opacity-0"
            }`}
          >
            Scroll — descend the orbit
          </p>
        </div>

        <div className="flex flex-col items-end gap-3 pointer-events-auto">
          <button type="button" onClick={goHome} className="projects-back">
            ← Gate
          </button>
          <ol className="flex gap-1.5" aria-label="Project progress">
            {PROJECTS.map((p, i) => (
              <li key={p.id}>
                <span
                  className={`block h-1 w-5 md:w-7 transition-all duration-500 ${
                    i === activeIndex
                      ? "bg-white/90"
                      : i < activeIndex
                        ? "bg-white/35"
                        : "bg-white/12"
                  }`}
                />
              </li>
            ))}
          </ol>
        </div>
      </header>

      {webgpuError && (
        <p className="fixed bottom-24 left-6 z-40 max-w-sm text-sm text-red-300/90 pointer-events-auto">
          {webgpuError}
        </p>
      )}

      <footer className="fixed bottom-6 left-6 md:bottom-8 md:left-8 z-30 pointer-events-none">
        <p className="font-[family-name:var(--font-display)] text-sm tracking-[0.2em] text-white/50">
          <span className="text-white/90">
            {String(activeIndex + 1).padStart(2, "0")}
          </span>
          <span className="mx-2 text-white/25">/</span>
          {String(PROJECTS.length).padStart(2, "0")}
        </p>
      </footer>
    </div>
  );
};

export default Projects;
