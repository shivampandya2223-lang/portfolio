import { useEffect, useRef } from "react";
import gsap from "gsap";

/**
 * Liquid glass project card — locked to screen center when featured.
 */
export default function LiquidCard({ project, featured }) {
  const cardRef = useRef(null);
  const imageWrapRef = useRef(null);
  const wasFeatured = useRef(false);

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;

    if (featured && !wasFeatured.current) {
      gsap.killTweensOf(el);
      gsap.fromTo(
        el,
        {
          autoAlpha: 0,
          scale: 0.88,
          y: 28,
          filter: "blur(14px)",
        },
        {
          autoAlpha: 1,
          scale: 1,
          y: 0,
          filter: "blur(0px)",
          duration: 0.9,
          ease: "power3.out",
        },
      );
      const lines = el.querySelectorAll("[data-stagger]");
      gsap.fromTo(
        lines,
        { autoAlpha: 0, y: 16 },
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.65,
          stagger: 0.06,
          delay: 0.12,
          ease: "power2.out",
        },
      );
    } else if (!featured && wasFeatured.current) {
      gsap.killTweensOf(el);
      gsap.to(el, {
        autoAlpha: 0,
        scale: 0.92,
        y: -16,
        filter: "blur(10px)",
        duration: 0.45,
        ease: "power2.in",
      });
    } else if (!featured) {
      gsap.set(el, { autoAlpha: 0 });
    }

    wasFeatured.current = featured;
  }, [featured]);

  useEffect(() => {
    const wrap = imageWrapRef.current;
    const card = cardRef.current;
    if (!wrap || !card || !featured) return;

    const onMove = (e) => {
      const rect = card.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width - 0.5;
      const py = (e.clientY - rect.top) / rect.height - 0.5;
      gsap.to(wrap, {
        x: px * 16,
        y: py * 12,
        duration: 0.55,
        ease: "power2.out",
      });
    };
    const onLeave = () => {
      gsap.to(wrap, { x: 0, y: 0, duration: 0.75, ease: "power3.out" });
    };

    card.addEventListener("pointermove", onMove);
    card.addEventListener("pointerleave", onLeave);
    return () => {
      card.removeEventListener("pointermove", onMove);
      card.removeEventListener("pointerleave", onLeave);
    };
  }, [featured]);

  return (
    <div
      className={`liquid-card-anchor fixed z-20 left-1/2 top-1/2 pointer-events-none ${
        featured ? "" : "invisible"
      }`}
      aria-hidden={!featured}
    >
      <article
        ref={cardRef}
        className="liquid-card w-[min(92vw,420px)] md:w-[min(48vw,460px)] pointer-events-auto"
        style={{
          visibility: "hidden",
          opacity: 0,
        }}
      >
        <div className="liquid-card__glass overflow-hidden">
          <div className="liquid-card__sheen" aria-hidden />
          <div
            ref={imageWrapRef}
            className="relative h-44 md:h-52 overflow-hidden"
          >
            <img
              src={project.preview}
              alt=""
              className="h-[120%] w-[120%] max-w-none object-cover -ml-[10%] -mt-[10%] select-none"
              draggable={false}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20" />
            <span
              data-stagger
              className="absolute bottom-3 left-4 font-[family-name:var(--font-display)] text-[11px] tracking-[0.28em] uppercase text-white/70"
            >
              {project.year} · {project.role}
            </span>
          </div>

          <div className="p-5 md:p-6 space-y-3">
            <h2
              data-stagger
              className="font-[family-name:var(--font-display)] text-2xl md:text-3xl text-white tracking-tight leading-tight"
            >
              {project.title}
            </h2>
            <p
              data-stagger
              className="font-[family-name:var(--font-body)] text-sm md:text-[15px] leading-relaxed text-white/65"
            >
              {project.description}
            </p>

            <ul data-stagger className="flex flex-wrap gap-2 pt-1">
              {project.stack.map((tech) => (
                <li
                  key={tech}
                  className="text-[11px] tracking-wide uppercase text-white/80 border border-white/15 bg-white/5 px-2.5 py-1"
                >
                  {tech}
                </li>
              ))}
            </ul>

            <div data-stagger className="flex gap-3 pt-3">
              <a
                href={project.liveUrl}
                target="_blank"
                rel="noreferrer"
                className="project-card__btn project-card__btn--primary"
              >
                Live Demo
              </a>
              <a
                href={project.githubUrl}
                target="_blank"
                rel="noreferrer"
                className="project-card__btn"
              >
                GitHub
              </a>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}
