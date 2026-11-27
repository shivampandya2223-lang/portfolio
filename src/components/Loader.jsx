import { useEffect, useEffectEvent, useRef, useState } from "react";
import gsap from "gsap";
import LoaderSnow from "./LoaderSnow.jsx";
import { preloadAssets } from "../utils/preloadAssets.js";
import "./Loader.css";

const MIN_VISIBLE_MS = 1150;

const Loader = ({ onReady, onReveal, onDone }) => {
  const rootRef = useRef(null);
  const revealRef = useRef(null);
  const [phase, setPhase] = useState("loading");
  const notifyReady = useEffectEvent(onReady);

  useEffect(() => {
    const root = rootRef.current;
    const meter = root.querySelector('[role="progressbar"]');
    const number = root.querySelector(".scene-loader__percent");
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const minVisible = reduced ? 0 : MIN_VISIBLE_MS;
    const start = performance.now();
    let real = 0;
    let shown = 0;
    let percent = 0;
    let assetsDone = false;
    let cancelled = false;

    preloadAssets((value) => {
      real = value;
    }).then(() => {
      if (cancelled) return;
      assetsDone = true;
      notifyReady();
    });

    const tick = (_, delta) => {
      const target = assetsDone ? 1 : Math.min(real, 0.99);
      shown += (target - shown) * (1 - Math.exp(-delta / 95));
      if (reduced || target - shown < 0.002) shown = target;

      root.style.setProperty("--loader-progress", shown);
      const next = shown === 1 ? 100 : Math.min(99, Math.round(shown * 100));
      if (next !== percent) {
        percent = next;
        number.textContent = `${percent}%`;
        meter.setAttribute("aria-valuenow", String(percent));
      }

      if (!assetsDone || shown < 1 || performance.now() - start < minVisible)
        return;

      gsap.ticker.remove(tick);
      setPhase("ready");
    };
    gsap.ticker.add(tick);

    return () => {
      cancelled = true;
      gsap.ticker.remove(tick);
      revealRef.current?.kill();
    };
  }, []);

  const enter = () => {
    if (phase !== "ready" || revealRef.current) return;
    setPhase("entering");
    const root = rootRef.current;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const reveal = gsap.timeline({ onComplete: onDone });
    revealRef.current = reveal;

    if (reduced) {
      reveal
        .call(onReveal)
        .to(root, { opacity: 0, duration: 0.18, ease: "sine.out" });
      return;
    }

    reveal
      .to(root.querySelector(".scene-loader__content"), {
        opacity: 0,
        y: -7,
        duration: 0.38,
        ease: "sine.inOut",
      }, 0)
      .to(root.querySelector(".scene-loader__snow"), {
        opacity: 0.25,
        duration: 0.7,
        ease: "sine.inOut",
      }, 0.08)
      .to(root, { opacity: 0, duration: 0.92, ease: "sine.inOut" }, 0.12)
      .call(onReveal, null, 0.2);
  };

  return (
    <div className="scene-loader" ref={rootRef}>
      <div className="scene-loader__fog" aria-hidden="true" />
      <LoaderSnow />

      <div className="scene-loader__content">
        <p className="scene-loader__welcome">
          A warm welcome to my portfolio By
        </p>
        <p className="scene-loader__name">Pandya Shivam</p>

        <div className="scene-loader__action">
          {phase === "loading" ? (
            <div
              className="scene-loader__meter"
              role="progressbar"
              aria-label="Loading portfolio"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={0}
            >
              <div className="scene-loader__caption">
                <span>Loading portfolio</span>
                <span className="scene-loader__percent">0%</span>
              </div>
              <div className="scene-loader__track">
                <div className="scene-loader__fill" />
              </div>
            </div>
          ) : (
            <button
              className="scene-loader__enter"
              type="button"
              onClick={enter}
              disabled={phase === "entering"}
              autoFocus
            >
              Enter portfolio
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default Loader;
