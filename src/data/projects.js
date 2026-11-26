/**
 * Project chapters + per-stop energy states for the sculpture.
 * Colors drive emissive / bloom / particle accent each chapter.
 */
export const PROJECTS = [
  {
    id: "ionu-poker",
    title: "IONU Poker",
    description: "A real-time multiplayer poker platform.",
    liveUrl: "https://ionupoker.com/",
    preview: "/images/projects/ionu-poker.png",
    previewAlt: "A 3D poker table with player avatars, cards, and betting controls.",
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
    id: "q99-car-customization",
    title: "3D Car Customization",
    description: "An interactive 3D car configurator from Q99 Studio.",
    liveUrl: "https://www.q99studio.com/3d-car-customization/",
    preview: "/images/projects/q99-car-customization.png",
    previewAlt: "A red race car in the configurator with paint and finish controls.",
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
    id: "3d-driving-game",
    title: "3D Driving Game",
    description: "A browser-based driving game with vehicle physics, ramps, and collectibles.",
    stack: ["TypeScript", "React Three Fiber", "Cannon.js"],
    year: "2026",
    liveUrl: "https://3-d-game-black.vercel.app/",
    githubUrl: "https://github.com/shivampandya2223-lang/3D-game",
    preview: "/images/projects/3d-driving-game.png",
    previewAlt: "A buggy on a desert course with cacti, cliffs, and driving controls.",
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
    id: "chess-website",
    title: "Chess Website",
    description: "A chess-themed website with 3D rendering and GSAP animations.",
    stack: ["React", "TypeScript", "React Three Fiber", "GSAP"],
    year: "2026",
    liveUrl: "https://chess-frontend-beige.vercel.app/",
    githubUrl: "https://github.com/shivampandya2223-lang/chessWebsite",
    preview: "/images/projects/chess-website.png",
    previewAlt: "The ChessPro home screen with a 3D chessboard and options to play offline, with a friend, or against AI.",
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
    id: "fizzi-soda",
    title: "Fizzi Soda",
    description: "A product site for Fizzi prebiotic soda with 3D can visuals.",
    liveUrl: "https://frizi-soda.vercel.app/",
    preview: "/images/projects/fizzi-soda.png",
    previewAlt: "Black cherry and lemon lime soda cans floating against a bright yellow background.",
    energy: {
      color: "#ffdf4d",
      bloom: 1.65,
      timeScale: -0.09,
      particleSpeed: 1.8,
      glowIntensity: 1.75,
      fogDensity: 0.024,
    },
  },
];

export const SECTION_VH = 150; // scroll height per project (vh) — long enough for slow, cinematic motion
