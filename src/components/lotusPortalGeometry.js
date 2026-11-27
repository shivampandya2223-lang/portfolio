import { PlaneGeometry } from "three";

// Set the surface between the inset texture and the raised stone trim.
export const PORTAL_DEPTH = -0.84;

export function createLotusPortalGeometry() {
  // Overlap the opening slightly so the stone masks the edges of the plane.
  return new PlaneGeometry(1.7, 2.84).translate(0, 1.73, PORTAL_DEPTH);
}
