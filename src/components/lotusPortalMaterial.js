import { DoubleSide, ShaderMaterial, Vector4 } from "three";

export function createLotusPortalMaterial(geometry) {
  // Use the fitted surface outline so the glow follows each scallop.
  const { index, attributes: { position } } = geometry;
  const edges = new Map();
  for (let i = 0; i < index.count; i += 3) {
    const triangle = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    triangle.forEach((start, j) => {
      const end = triangle[(j + 1) % 3];
      const key = start < end ? `${start}:${end}` : `${end}:${start}`;
      if (edges.has(key)) edges.delete(key);
      else edges.set(key, new Vector4(
        position.getX(start), position.getY(start),
        position.getX(end), position.getY(end)
      ));
    });
  }

  return new ShaderMaterial({
    side: DoubleSide,
    defines: { EDGE_COUNT: edges.size },
    uniforms: {
      uEdges: { value: [...edges.values()] },
      uTime: { value: 0 },
      uGlow: { value: 0 },
    },
    vertexShader: `
      varying vec2 vPortal;

      void main() {
        vPortal = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec4 uEdges[EDGE_COUNT];
      uniform float uTime;
      uniform float uGlow;
      varying vec2 vPortal;

      float distanceToSegment(vec2 p, vec2 a, vec2 b) {
        vec2 segment = b - a;
        float along = clamp(dot(p - a, segment) / dot(segment, segment), 0.0, 1.0);
        return length(p - a - along * segment);
      }

      float petal(vec2 p, vec2 tip, float width) {
        float halfLength = length(tip) * 0.5;
        vec2 axis = normalize(tip);
        vec2 local = vec2(dot(p, vec2(axis.y, -axis.x)), dot(p, axis) - halfLength);
        float offset = (halfLength * halfLength - width * width) / (2.0 * width);
        return length(vec2(abs(local.x) + offset, local.y)) - offset - width;
      }

      float lotusOutline(vec2 p) {
        p.x = abs(p.x);
        float center = abs(petal(p, vec2(0.0, 0.60), 0.13));
        float upper = abs(petal(p, vec2(0.30, 0.49), 0.098));
        float outer = abs(petal(p, vec2(0.54, 0.27), 0.09));
        float base = abs(petal(p, vec2(0.37, -0.05), 0.052));
        return min(min(center, upper), min(outer, base));
      }

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      void main() {
        vec2 p = vPortal;
        float pixel = max(length(dFdx(p)), length(dFdy(p)));

        // Broad blue currents carry thin turquoise strands through the surface.
        float phase = 4.8 * p.x - 3.85 * p.y + 1.2 * sin(2.3 * p.y + 0.8 * p.x + 0.5 * uTime);
        phase += 0.25 * sin(4.0 * p.y - 2.0 * p.x) - uTime * 0.85;
        float wave = 0.5 + 0.5 * cos(phase);
        float current = pow(wave, 3.0);
        float strand = pow(wave, 27.0) * (0.55 + 0.45 * sin(2.2 * p.y + uTime));
        float wisps = pow(0.5 + 0.5 * cos(phase * 1.9 + 1.4 * sin(p.y)), 16.0);

        vec3 color = mix(vec3(0.002, 0.055, 0.18), vec3(0.006, 0.23, 0.44), current);
        color += vec3(0.02, 0.30, 0.36) * (strand + wisps * 0.22);

        vec2 dust = p * 15.0 + vec2(-0.55, -1.2) * uTime;
        vec2 cell = floor(dust);
        float seed = hash(cell);
        vec2 point = vec2(seed, hash(cell + 29.0)) * 0.66 + 0.17;
        float spark = 1.0 - smoothstep(0.025, 0.11, length(fract(dust) - point));
        spark *= step(0.92, seed) * (0.65 + 0.35 * sin(17.0 * seed + uTime * 2.0));
        spark *= 1.0 - smoothstep(0.04, 0.10, pixel);
        color += vec3(0.42, 0.77, 0.86) * spark;

        float edge = 10.0;
        for (int i = 0; i < EDGE_COUNT; i++) {
          edge = min(edge, distanceToSegment(p, uEdges[i].xy, uEdges[i].zw));
        }
        float contact = smoothstep(0.0, 0.075, edge);
        color *= mix(0.55, 1.0, contact);
        color += vec3(0.012, 0.26, 0.38) * exp(-edge * 10.0) * contact;

        float lotus = lotusOutline(p - vec2(0.0, 2.35));
        float line = 1.0 - smoothstep(0.007, 0.013 + pixel * 0.65, lotus);
        color += vec3(0.03, 0.21, 0.26) * exp(-lotus * 30.0);
        color = mix(color, vec3(0.46, 0.93, 1.04), line);

        gl_FragColor = vec4(color * (0.86 + uGlow), 1.0);
      }
    `,
  });
}
