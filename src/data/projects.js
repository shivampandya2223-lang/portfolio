/**
 * Project chapters + per-stop energy states for the sculpture.
 * Colors drive emissive / bloom / particle accent each chapter.
 */
export const PROJECTS = [
  {
    id: "aurora-desk",
    title: "Aurora Desk",
    description:
      "A spatial productivity OS that turns daily workflows into calm, light-driven rituals.",
    stack: ["React", "Three.js", "WebGPU", "GSAP"],
    year: "2025",
    role: "Lead Creative Engineer",
    liveUrl: "#",
    githubUrl: "#",
    preview:
      "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80",
    energy: {
      color: "#ff8b4d",
      bloom: 1.15,
      timeScale: -0.045,
      particleSpeed: 1,
      glowIntensity: 1.2,
      fogDensity: 0.02,
    },
  },
  {
    id: "liquid-archive",
    title: "Liquid Archive",
    description:
      "Immersive archive explorer where memory fragments drift through a reflective data ocean.",
    stack: ["Next.js", "R3F", "Lenis", "GLSL"],
    year: "2024",
    role: "Creative Technologist",
    liveUrl: "#",
    githubUrl: "#",
    preview:
      "https://images.unsplash.com/photo-1634017839464-5c339bbe3c47?auto=format&fit=crop&w=1200&q=80",
    energy: {
      color: "#5ec8ff",
      bloom: 1.35,
      timeScale: -0.06,
      particleSpeed: 1.35,
      glowIntensity: 1.45,
      fogDensity: 0.018,
    },
  },
  {
    id: "neon-atelier",
    title: "Neon Atelier",
    description:
      "A boutique fashion configurator with cinematic lighting and real-time fabric simulation.",
    stack: ["Vue", "Three.js", "Cannon", "Tailwind"],
    year: "2024",
    role: "Frontend + 3D",
    liveUrl: "#",
    githubUrl: "#",
    preview:
      "https://images.unsplash.com/photo-1550684848-fac1c5b4e853?auto=format&fit=crop&w=1200&q=80",
    energy: {
      color: "#ff4d9a",
      bloom: 1.5,
      timeScale: -0.08,
      particleSpeed: 1.6,
      glowIntensity: 1.6,
      fogDensity: 0.022,
    },
  },
  {
    id: "orbit-ledger",
    title: "Orbit Ledger",
    description:
      "Fintech storytelling site where market pulses become orbital energy around a living core.",
    stack: ["React", "D3", "GSAP", "Zustand"],
    year: "2023",
    role: "Interaction Designer",
    liveUrl: "#",
    githubUrl: "#",
    preview:
      "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1200&q=80",
    energy: {
      color: "#7dffb3",
      bloom: 1.05,
      timeScale: -0.035,
      particleSpeed: 0.85,
      glowIntensity: 1.05,
      fogDensity: 0.019,
    },
  },
  {
    id: "void-signal",
    title: "Void Signal",
    description:
      "Experimental music visualizer — frequencies sculpt light into a breathing spectral form.",
    stack: ["Web Audio", "Three.js", "TSL", "Vite"],
    year: "2023",
    role: "Sole Developer",
    liveUrl: "#",
    githubUrl: "#",
    preview:
      "https://images.unsplash.com/photo-1614149162883-504ce4d13909?auto=format&fit=crop&w=1200&q=80",
    energy: {
      color: "#c48dff",
      bloom: 1.65,
      timeScale: -0.09,
      particleSpeed: 1.8,
      glowIntensity: 1.75,
      fogDensity: 0.024,
    },
  },
];

export const SECTION_VH = 150; // scroll height per project (vh) — long enough for slow, cinematic motion
