import { ExtrudeGeometry, Path, Shape, ShapeGeometry, Vector2 } from "three";

export const PORTAL_DEPTH = 0.44;

// The upper contour follows the inside of scalloped_arch_inner_119 in the GLB.
// Continue it down the jambs to a threshold that meets the pillar feet.
const doorway = [
  [-1.46, 0.18], [-1.46, 3.61],
  [-1.57, 3.85], [-1.46, 3.94], [-1.215, 3.98],
  [-1.14, 4.20], [-1.035, 4.29], [-0.72, 4.31],
  [-0.53, 4.485], [-0.28, 4.595], [0, 4.855],
  [0.28, 4.595], [0.53, 4.485], [0.72, 4.31],
  [1.035, 4.29], [1.14, 4.20], [1.215, 3.98],
  [1.46, 3.94], [1.57, 3.85],
  [1.46, 3.61], [1.46, 0.18],
].map(([x, y]) => new Vector2(x, y));

export function createLotusPortalGeometry() {
  const surface = new ShapeGeometry(new Shape(doorway));
  surface.translate(0, 0, PORTAL_DEPTH);

  // The frame spans from the columns' interior to just behind the gold arch.
  // Its aperture shares the exact contour of the glowing surface.
  const surround = new Shape([
    new Vector2(-1.78, 0.045),
    ...doorway.slice(1, -1).map(({ x, y }) => new Vector2(x * 1.13, y + 0.12)),
    new Vector2(1.78, 0.045),
  ]);
  surround.holes.push(new Path([...doorway].reverse()));
  const frame = new ExtrudeGeometry(surround, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  frame.translate(0, 0, 0.32);

  return { surface, frame };
}
