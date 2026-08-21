import * as THREE from "three";
import {
  CSS3DRenderer,
  CSS3DObject,
} from "three/addons/renderers/CSS3DRenderer.js";
import { getCardTransform, getOrbitLayout } from "./orbit.js";

/**
 * Liquid-glass CSS3D panels riding the vertical orbit around the sculpture.
 * Positions come entirely from getCardTransform() — nothing is hardcoded.
 */
export function createWorldCards({ mount, camera, projects }) {
  const cssScene = new THREE.Scene();
  const cssRenderer = new CSS3DRenderer();
  cssRenderer.setSize(mount.clientWidth, mount.clientHeight);

  const dom = cssRenderer.domElement;
  dom.className = "world-cards-layer";
  dom.style.position = "absolute";
  dom.style.inset = "0";
  dom.style.pointerEvents = "none";
  mount.appendChild(dom);

  let layout = getOrbitLayout(mount.clientWidth, mount.clientHeight);

  const count = projects.length;
  const cards = projects.map((project, i) => {
    const el = buildCardElement(project);
    const obj = new CSS3DObject(el);
    obj.scale.setScalar(layout.cardScale);
    cssScene.add(obj);
    return { obj, el, phase: i * 1.1 };
  });

  let activeIndex = 0;

  function setActive(index) {
    activeIndex = index;
    cards.forEach((c, i) => c.el.classList.toggle("is-active", i === index));
  }

  function render(timeSec = 0, progress = 0) {
    for (let i = 0; i < cards.length; i++) {
      const c = cards[i];
      const t = getCardTransform(i, count, progress, layout);

      // CSS3DRenderer rewrites element.style.display every frame, so culling
      // has to go through object.visible or dead cards pile up at the origin.
      c.obj.visible = t.visible;
      if (!t.visible) continue;

      // Idle drift so the composition never feels frozen between scrolls.
      const floatY = Math.sin(timeSec * 0.65 + c.phase) * 0.03;

      c.obj.position.set(t.x, t.y + floatY, t.z);
      c.obj.rotation.set(t.tilt, t.yaw, 0, "YXZ");
      c.obj.scale.setScalar(t.scale);
      c.el.style.opacity = String(t.opacity.toFixed(3));
      c.el.style.setProperty("--card-active", t.activeness.toFixed(3));
    }

    cssRenderer.render(cssScene, camera);
  }

  function resize() {
    layout = getOrbitLayout(mount.clientWidth, mount.clientHeight);
    cssRenderer.setSize(mount.clientWidth, mount.clientHeight);
  }

  function dispose() {
    cards.forEach((c) => {
      cssScene.remove(c.obj);
      c.el.remove();
    });
    if (dom.parentNode === mount) mount.removeChild(dom);
  }

  setActive(0);

  return { setActive, render, resize, dispose, cards, getActive: () => activeIndex };
}

function buildCardElement(project) {
  const root = document.createElement("div");
  root.className = "world-card";
  root.dataset.projectId = project.id;
  root.style.setProperty("--card-accent", project.energy?.color ?? "#ff8b4d");

  const stack = project.stack
    .map((t) => `<li class="world-card__tech">${escapeHtml(t)}</li>`)
    .join("");

  root.innerHTML = `
    <div class="world-card__glass">
      <div class="world-card__sheen" aria-hidden="true"></div>
      <div class="world-card__media">
        <img src="${escapeAttr(project.preview)}" alt="" draggable="false" />
        <div class="world-card__media-fade"></div>
        <span class="world-card__meta">${escapeHtml(project.year)} · ${escapeHtml(project.role)}</span>
      </div>
      <div class="world-card__body">
        <h2 class="world-card__title">${escapeHtml(project.title)}</h2>
        <p class="world-card__desc">${escapeHtml(project.description)}</p>
        <ul class="world-card__stack">${stack}</ul>
        <div class="world-card__actions">
          <a class="project-card__btn project-card__btn--primary" href="${escapeAttr(project.liveUrl)}" target="_blank" rel="noreferrer">Live Demo</a>
          <a class="project-card__btn" href="${escapeAttr(project.githubUrl)}" target="_blank" rel="noreferrer">GitHub</a>
        </div>
      </div>
    </div>
  `;

  return root;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeAttr(str) {
  return escapeHtml(str).replace(/'/g, "&#39;");
}
