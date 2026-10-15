import { useEffect, useRef } from "react";
import gsap from "gsap";

const RING_SIZE = 36;
const RING_HOVER_SIZE = 56;
const RING_LABEL_SIZE = 84;
const INTERACTIVE = "a, button, [role='button'], [data-cursor]";

/**
 * Ocean-themed cursor: a precise dot plus a trailing glass ring.
 * Over interactive elements the ring grows and is magnetically pulled to the
 * element's center; `data-cursor="Label"` shows that label inside the ring.
 * Clicks send out a ripple. Mouse/trackpad only; touch keeps the native behavior.
 */
const CustomCursor = () => {
  const dotRef = useRef(null);
  const ringRef = useRef(null);
  const labelRef = useRef(null);
  const rippleRef = useRef(null);

  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

    const root = document.documentElement;
    const dot = dotRef.current;
    const ring = ringRef.current;
    const label = labelRef.current;
    const ripple = rippleRef.current;
    root.classList.add("has-custom-cursor");

    const ctx = gsap.context(() => {
      gsap.set([dot, ring, ripple], { xPercent: -50, yPercent: -50, opacity: 0 });
    });
    const dotX = gsap.quickTo(dot, "x", { duration: 0.12, ease: "power3" });
    const dotY = gsap.quickTo(dot, "y", { duration: 0.12, ease: "power3" });
    const ringX = gsap.quickTo(ring, "x", { duration: 0.55, ease: "power3" });
    const ringY = gsap.quickTo(ring, "y", { duration: 0.55, ease: "power3" });

    let hovered = null;
    let visible = false;

    const show = (value) => {
      if (visible === value) return;
      visible = value;
      gsap.to([dot, ring], { opacity: value ? 1 : 0, duration: 0.3, overwrite: "auto" });
    };

    const setHovered = (target) => {
      hovered = target;
      const text = target?.dataset.cursor || "";
      label.textContent = text;
      const size = target ? (text ? RING_LABEL_SIZE : RING_HOVER_SIZE) : RING_SIZE;
      gsap.to(ring, {
        width: size,
        height: size,
        backgroundColor: target ? "rgba(79,195,255,0.14)" : "rgba(79,195,255,0)",
        borderColor: target ? "rgba(159,227,255,0.95)" : "rgba(159,227,255,0.55)",
        duration: 0.5,
        ease: "expo.out",
        overwrite: "auto",
      });
      gsap.to(dot, { scale: target ? 0 : 1, duration: 0.3, ease: "power3.out", overwrite: "auto" });
      gsap.to(label, { opacity: text ? 1 : 0, duration: 0.3, overwrite: "auto" });
    };

    const handleMove = (event) => {
      const { clientX: x, clientY: y } = event;
      show(true);
      dotX(x);
      dotY(y);

      const target = event.target.closest?.(INTERACTIVE) ?? null;
      if (target !== hovered) setHovered(target);

      if (hovered) {
        // Magnetic: the ring sits on the element's center, leaning a little toward the pointer.
        const rect = hovered.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        ringX(cx + (x - cx) * 0.25);
        ringY(cy + (y - cy) * 0.25);
      } else {
        ringX(x);
        ringY(y);
      }
    };

    const handleDown = () => gsap.to(ring, { scale: 0.82, duration: 0.2, ease: "power3.out" });
    const handleUp = (event) => {
      gsap.to(ring, { scale: 1, duration: 0.5, ease: "elastic.out(1, 0.5)" });
      gsap.fromTo(
        ripple,
        { x: event.clientX, y: event.clientY, scale: 0.4, opacity: 0.7 },
        { scale: 2.6, opacity: 0, duration: 0.7, ease: "power2.out", overwrite: true },
      );
    };
    const handleLeave = () => show(false);

    window.addEventListener("pointermove", handleMove, { passive: true });
    window.addEventListener("pointerdown", handleDown);
    window.addEventListener("pointerup", handleUp);
    document.addEventListener("mouseleave", handleLeave);

    return () => {
      root.classList.remove("has-custom-cursor");
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerdown", handleDown);
      window.removeEventListener("pointerup", handleUp);
      document.removeEventListener("mouseleave", handleLeave);
      ctx.revert();
      gsap.killTweensOf([dot, ring, label, ripple]);
    };
  }, []);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-200">
      <div
        ref={rippleRef}
        className="absolute top-0 left-0 rounded-full border border-[#9fe3ff]/70"
        style={{ width: RING_SIZE, height: RING_SIZE }}
      />
      <div
        ref={ringRef}
        className="absolute top-0 left-0 flex items-center justify-center rounded-full border backdrop-blur-[2px]"
        style={{
          width: RING_SIZE,
          height: RING_SIZE,
          borderColor: "rgba(159,227,255,0.55)",
          boxShadow: "0 0 18px rgba(79,195,255,0.18)",
        }}
      >
        <span
          ref={labelRef}
          className="text-[10px] uppercase tracking-[0.25em] text-[#e3f3ff] opacity-0"
          style={{ fontFamily: "var(--font-display)" }}
        />
      </div>
      <div
        ref={dotRef}
        className="absolute top-0 left-0 h-1.5 w-1.5 rounded-full bg-[#9fe3ff]"
        style={{ boxShadow: "0 0 10px 2px rgba(79,195,255,0.8)" }}
      />
    </div>
  );
};

export default CustomCursor;
