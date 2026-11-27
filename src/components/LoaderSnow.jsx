import { useEffect, useRef } from "react";

const SPRITE_SIZE = 96;
const CRYSTAL_TINT = "#e9faff";

function createSprite(crystal) {
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = SPRITE_SIZE;
  const ctx = sprite.getContext("2d");
  const center = SPRITE_SIZE / 2;

  if (crystal) {
    ctx.translate(center, center);
    ctx.lineCap = "round";
    ctx.strokeStyle = CRYSTAL_TINT;
    ctx.lineWidth = 3;
    ctx.shadowColor = "#7dcaff";
    ctx.shadowBlur = 5;
    for (let arm = 0; arm < 6; arm++) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -40);
      for (const [position, length] of [[11, 9], [22, 11], [32, 8]]) {
        ctx.moveTo(-length, -position - length * 0.6);
        ctx.lineTo(0, -position);
        ctx.lineTo(length, -position - length * 0.6);
      }
      ctx.stroke();
      ctx.rotate(Math.PI / 3);
    }
  } else {
    const glow = ctx.createRadialGradient(center, center, 0, center, center, center);
    glow.addColorStop(0, "#f4fcff");
    glow.addColorStop(0.28, "#e7f8ffdc");
    glow.addColorStop(0.64, "#b7dfff66");
    glow.addColorStop(1, "#b7dfff00");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
  }

  return sprite;
}

function makeFlakes(count) {
  return Array.from({ length: count }, (_, index) => {
    const depth = Math.random();
    const crystal = index % 6 === 0;
    const phase = Math.random() * Math.PI * 2;
    return {
      crystal,
      x: Math.random(),
      y: Math.random(),
      phase,
      spin: (Math.random() - 0.5) * 0.85,
      drift: 9 + 24 * depth,
      speed: 13 + depth * 49,
      size: crystal ? 9 + depth * 17 : 1.5 + depth * depth * 6,
      opacity: 0.29 + depth * 0.64,
    };
  });
}

const LoaderSnow = () => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const crystal = createSprite(true);
    const powder = createSprite(false);
    let flakes = [];
    let width = 0;
    let height = 0;
    let frame = 0;
    const start = performance.now();

    const draw = (elapsed) => {
      ctx.clearRect(0, 0, width, height);
      const margin = 24;
      const travel = height + margin * 2;
      for (const flake of flakes) {
        const x = flake.x * width + Math.sin(elapsed * 0.85 + flake.phase) * flake.drift;
        const y = (flake.y * travel + elapsed * flake.speed) % travel - margin;
        ctx.save();
        ctx.globalAlpha = flake.opacity;
        ctx.translate(x, y);
        if (flake.crystal) ctx.rotate(flake.phase + elapsed * flake.spin);
        const half = flake.size / 2;
        ctx.drawImage(flake.crystal ? crystal : powder, -half, -half, flake.size, flake.size);
        ctx.restore();
      }
    };

    const animate = (now) => {
      draw((now - start) / 1000);
      frame = requestAnimationFrame(animate);
    };

    const syncMotion = () => {
      cancelAnimationFrame(frame);
      if (motion.matches) draw(0);
      else frame = requestAnimationFrame(animate);
    };

    const resize = () => {
      const bounds = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = bounds.width;
      height = bounds.height;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const count = Math.round(Math.min(165, Math.max(65, (width * height) / 6200)));
      if (flakes.length !== count) flakes = makeFlakes(count);
      draw(motion.matches ? 0 : (performance.now() - start) / 1000);
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    motion.addEventListener("change", syncMotion);
    syncMotion();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      motion.removeEventListener("change", syncMotion);
    };
  }, []);

  return <canvas className="scene-loader__snow" ref={canvasRef} aria-hidden="true" />;
};

export default LoaderSnow;
