import { BackSide, Color, Mesh, ShaderMaterial, SphereGeometry } from "three";

export const HORIZON_COLOR = new Color(0x526474);

export function createNightSky() {
  return new Mesh(
    new SphereGeometry(460, 32, 16),
    new ShaderMaterial({
      side: BackSide,
      depthWrite: false,
      uniforms: {
        uHorizon: { value: HORIZON_COLOR },
        uMidSky: { value: new Color(0x243445) },
        uZenith: { value: new Color(0x0a151e) },
      },
      vertexShader: `
        varying vec3 vWorldPosition;

        void main() {
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPosition.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 uHorizon;
        uniform vec3 uMidSky;
        uniform vec3 uZenith;
        varying vec3 vWorldPosition;

        float hash(vec2 point) {
          return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453);
        }

        float hazeNoise(vec2 point) {
          vec2 cell = floor(point);
          vec2 blend = smoothstep(0.0, 1.0, fract(point));
          return mix(
            mix(hash(cell), hash(cell + vec2(1.0, 0.0)), blend.x),
            mix(hash(cell + vec2(0.0, 1.0)), hash(cell + 1.0), blend.x),
            blend.y
          );
        }

        void main() {
          vec3 direction = normalize(vWorldPosition - cameraPosition);
          float elevation = direction.y;
          vec3 sky = mix(uHorizon, uMidSky, smoothstep(0.0, 0.19, elevation));
          sky = mix(sky, uZenith, smoothstep(0.11, 0.46, elevation));
          vec2 hazePosition = direction.xy * vec2(9.0, 15.0);
          float haze = hazeNoise(hazePosition) * 0.7 + hazeNoise(hazePosition * 2.2) * 0.3;
          float hazeHeight = smoothstep(0.0, 0.13, elevation) * (1.0 - smoothstep(0.16, 0.45, elevation));
          sky = mix(sky, uHorizon, hazeHeight * haze * 0.20);
          gl_FragColor = vec4(sky, 1.0);
        }
      `,
    })
  );
}
