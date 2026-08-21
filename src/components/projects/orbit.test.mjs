// node src/components/projects/orbit.test.mjs
import assert from "node:assert/strict";
import * as THREE from "three";
import {
  getCardTransform,
  getActiveIndex,
  getOrbitLayout,
  FOCUS_Y,
} from "./orbit.js";

const CARD_PX_W = 350;
const CARD_PX_H = 460;

/** Widest NDC extent of a card's four corners, as the real camera sees it. */
function ndcExtent(index, count, progress, layout, w, h) {
  const cam = new THREE.PerspectiveCamera(layout.fov, w / h, 0.05, 80);
  cam.position.set(0, layout.camY, layout.camZ);
  cam.lookAt(0, FOCUS_Y, 0);
  cam.updateMatrixWorld(true);
  cam.updateProjectionMatrix();

  const t = getCardTransform(index, count, progress, layout);
  const o = new THREE.Object3D();
  o.position.set(t.x, t.y, t.z);
  o.rotation.set(t.tilt, t.yaw, 0, "YXZ");
  o.scale.setScalar(t.scale);
  o.updateMatrixWorld(true);

  let extent = 0;
  for (const sx of [-0.5, 0.5])
    for (const sy of [-0.5, 0.5]) {
      const p = new THREE.Vector3(sx * CARD_PX_W, sy * CARD_PX_H, 0)
        .applyMatrix4(o.matrixWorld)
        .project(cam);
      extent = Math.max(extent, Math.abs(p.x), Math.abs(p.y));
    }
  return { extent, t };
}

const layout = getOrbitLayout(1600, 900);

for (const count of [1, 3, 5, 9]) {
  let prevY = -Infinity;
  for (let s = 0; s <= 100; s++) {
    const p = s / 100;
    const t = getCardTransform(0, count, p, layout);
    assert.ok(t.y > prevY, "cards must rise monotonically (bottom -> top)");
    prevY = t.y;
    for (let i = 0; i < count; i++) {
      const c = getCardTransform(i, count, p, layout);
      assert.ok(c.opacity >= 0 && c.opacity <= 1, "opacity in range");
      assert.ok(c.scale > 0, "scale positive");
    }
    const active = getActiveIndex(p, count);
    assert.ok(active >= 0 && active < count, "active index in range");
  }

  // At the moment each card is dead-centre it must be front, lit and readable.
  for (let i = 0; i < count; i++) {
    let best = null;
    for (let s = 0; s <= 2000; s++) {
      const c = getCardTransform(i, count, s / 2000, layout);
      if (!best || Math.abs(c.u) < Math.abs(best.u)) best = c;
    }
    assert.ok(Math.abs(best.u) < 0.01, `card ${i} reaches the active zone`);
    assert.ok(best.z > 0, "active card sits in front of the model");
    assert.ok(Math.abs(best.x) < 0.02, "active card is horizontally centred");
    assert.ok(Math.abs(best.y - FOCUS_Y) < 0.01, "active card at focus height");
    assert.ok(best.opacity > 0.95 && best.activeness > 0.95, "active card dominant");
  }
}

// The dominant card must stay fully on screen at every supported viewport.
for (const [w, h] of [
  [1920, 1080],
  [1440, 900],
  [1280, 800],
  [1024, 1366],
  [834, 1112],
  [390, 844],
]) {
  const L = getOrbitLayout(w, h);
  for (let s = 0; s <= 400; s++) {
    const p = s / 400;
    const { extent, t } = ndcExtent(getActiveIndex(p, 5), 5, p, L, w, h);
    if (Math.abs(t.u) > 0.28) continue; // only judge the settled active card
    assert.ok(extent < 1, `active card clipped at ${w}x${h} (extent ${extent.toFixed(2)})`);
  }
}

// Full sequence sweeps a complete 360° (plus lead-in / lead-out).
const sweep =
  Math.abs(
    getCardTransform(0, 5, 1, layout).u - getCardTransform(0, 5, 0, layout).u,
  ) * (360 / 5);
assert.ok(sweep >= 360, `sequence sweeps >= 360deg, got ${sweep.toFixed(1)}`);

console.log("orbit: ok");
