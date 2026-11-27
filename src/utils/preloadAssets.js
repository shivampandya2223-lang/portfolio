import * as THREE from "three";
import { PROJECTS } from "../data/projects.js";

// Scene loaders (GLTF, RGBE, Texture) read from THREE.Cache, so everything
// fetched here is reused instantly instead of being downloaded twice.
THREE.Cache.enabled = true;

// Skip a stuck asset instead of trapping the visitor on the loader.
const TIMEOUT_MS = 12000;

export const GATE_MODEL_URL = "/gate-web.glb";
export const CLOUD_TEXTURE_URL = "/textures/moonlit-clouds.webp";
export const MIST_TEXTURE_URL = "/textures/water-mist.webp";
export const PATH_STONE_TEXTURE_URL = "/textures/temple-path-stone.webp";

const ASSETS = [
  { url: GATE_MODEL_URL, type: "file", weight: 3 },
  { url: CLOUD_TEXTURE_URL, type: "image", weight: 0.5 },
  { url: MIST_TEXTURE_URL, type: "image", weight: 0.5 },
  { url: PATH_STONE_TEXTURE_URL, type: "image", weight: 0.5 },
  { url: "/fullstack.glb", type: "file", weight: 3 },
  { url: "/field.hdr", type: "file", weight: 4 },
  {
    url: "https://raw.githubusercontent.com/mrdoob/three.js/master/examples/textures/waternormals.jpg",
    type: "image",
    weight: 1,
  },
  { url: "/textures/noises/perlin/rgb-256x256.png", type: "image", weight: 0.5 },
  ...PROJECTS.filter((project) => project.preview).map((project) => ({
    url: project.preview,
    type: "html-image",
    weight: 0.5,
  })),
];

const load = (asset, onProgress) =>
  new Promise((resolve) => {
    const done = () => resolve();
    if (asset.type === "file") {
      const loader = new THREE.FileLoader();
      loader.setResponseType("arraybuffer");
      loader.load(
        asset.url,
        done,
        (event) => event.lengthComputable && onProgress(event.loaded / event.total),
        done,
      );
    } else if (asset.type === "image") {
      new THREE.ImageLoader().load(asset.url, done, undefined, done);
    } else {
      const image = new Image();
      image.onload = image.onerror = done;
      image.src = asset.url;
    }
  });

/** Loads every scene asset; `onProgress` receives 0..1. Never rejects. */
export const preloadAssets = (onProgress) => {
  const fractions = ASSETS.map(() => 0);
  const totalWeight = ASSETS.reduce((sum, asset) => sum + asset.weight, 0);
  const report = () =>
    onProgress(
      ASSETS.reduce((sum, asset, i) => sum + asset.weight * fractions[i], 0) / totalWeight,
    );

  const jobs = ASSETS.map((asset, i) => {
    const setFraction = (value) => {
      fractions[i] = Math.max(fractions[i], value);
      report();
    };
    const timeout = new Promise((resolve) => setTimeout(resolve, TIMEOUT_MS));
    return Promise.race([load(asset, setFraction), timeout]).then(() => setFraction(1));
  });

  return Promise.all([...jobs, document.fonts?.ready]);
};
