import * as THREE from "three";

/**
 * Single source of truth for the vertical orbit.
 *
 * The camera never moves. Cards ride a helix centred on the sculpture: they
 * rise from below, swing to dead centre as they become active, then continue
 * up and around behind the model. Scrolling down pulls the stream upward, so
 * the viewer feels like they are descending past the gallery.
 */

/** World-space height the camera aims at — the middle of the sculpture. */
export const FOCUS_Y = 1.05;

/** Card element size in CSS px — must match .world-card in index.css. */
const CARD_PX_W = 350;
const CARD_PX_H = 460;

/** Extra card-slots of run-up below / run-out above the first & last project. */
const LEAD = 0.62;

/** |u| (in card slots) at which a card has fully faded out. */
const FADE_SPAN = 1.6;

const DEG2RAD = Math.PI / 180;

const BASE = {
  radius: 2.05, // orbital radius of the card ring
  camZ: 4.55,
  camY: FOCUS_Y + 0.1,
};

/**
 * How much of the frame the active card fills. Expressed as fractions rather
 * than world units so the composition holds at any aspect ratio.
 */
function framing(mobile, tablet) {
  if (mobile) return { widthFrac: 0.56, heightFrac: 0.56, fov: 54, k: 0.62, push: 1.1 };
  if (tablet) return { widthFrac: 0.44, heightFrac: 0.54, fov: 46, k: 0.85, push: 0.4 };
  return { widthFrac: 0.34, heightFrac: 0.56, fov: 42, k: 1, push: 0 };
}

/** Responsive layout, derived from the viewport — no hardcoded card sizes. */
export function getOrbitLayout(width, height) {
  const mobile = width < 768;
  const tablet = !mobile && width < 1180;
  const f = framing(mobile, tablet);

  const aspect = width / height;
  const radius = BASE.radius * f.k;
  const camZ = BASE.camZ + f.push + (height > width ? 0.5 : 0);

  // The active card sits at angle 0, i.e. nearest the camera.
  const depth = camZ - radius;
  const halfH = Math.tan(f.fov * 0.5 * DEG2RAD) * depth;
  const halfW = halfH * aspect;

  // Fit by whichever axis binds first, so the card never clips.
  const cardScale = Math.min(
    (f.widthFrac * 2 * halfW) / CARD_PX_W,
    (f.heightFrac * 2 * halfH) / CARD_PX_H,
  );

  return {
    radius,
    // Space the helix by actual card height so neighbours never collide.
    yStep: CARD_PX_H * cardScale * 1.05,
    cardScale,
    camZ,
    camY: BASE.camY,
    fov: f.fov,
  };
}

/** Playhead position in card-slot units. 0 == first project centred. */
function playhead(progress, count) {
  const span = count - 1 + LEAD * 2;
  return progress * span - LEAD;
}

/** Which project owns the active/front zone at this progress. */
export function getActiveIndex(progress, count) {
  return THREE.MathUtils.clamp(
    Math.round(playhead(progress, count)),
    0,
    count - 1,
  );
}

function wrapAngle(a) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

/**
 * Everything about one card at one moment, derived purely from index+progress.
 * No hardcoded per-card positions — add or remove projects freely.
 */
export function getCardTransform(index, count, progress, layout) {
  // u === 0 is the active slot. u > 0 has not arrived yet: below and behind.
  const u = index - playhead(progress, count);
  const angleStep = (Math.PI * 2) / count; // full 360° across the sequence
  const angle = u * angleStep;

  const x = Math.sin(angle) * layout.radius;
  const z = Math.cos(angle) * layout.radius;
  const y = FOCUS_Y - u * layout.yStep; // incoming from below, exiting above

  const dist = Math.abs(u);
  const fade = 1 - THREE.MathUtils.smoothstep(dist, FADE_SPAN * 0.5, FADE_SPAN);
  const activeness = 1 - THREE.MathUtils.smoothstep(dist, 0.1, 0.85);
  // 0 while in front of the model, 1 when directly behind it.
  const behind = THREE.MathUtils.smoothstep(-z, 0, layout.radius * 0.8);

  // Turn partially toward the camera; the active card turns almost fully.
  const camYaw = Math.atan2(-x, layout.camZ - z);
  const yaw = angle + wrapAngle(camYaw - angle) * (0.32 + 0.55 * activeness);

  return {
    u,
    x,
    y,
    z,
    activeness,
    yaw,
    // Cards below tip their face up, cards above tip down.
    tilt: THREE.MathUtils.clamp(u * 0.09, -0.2, 0.2),
    opacity: fade * (1 - behind * 0.75),
    scale: layout.cardScale * (1 + activeness * 0.08 - behind * 0.12),
    visible: fade > 0.012,
  };
}
