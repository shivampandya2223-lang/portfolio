import {
  Color,
  DoubleSide,
  Group,
  Mesh,
  MirroredRepeatWrapping,
  PlaneGeometry,
  ShaderMaterial,
  TextureLoader,
} from "three";
import { CLOUD_TEXTURE_URL, MIST_TEXTURE_URL } from "../utils/preloadAssets.js";

const SKY_SPAN = 720;
// Far to near, with the mist layered behind the gates and over their steps.
const LAYERS = [
  { z: -110, y: 40, width: 245, height: 76, offset: 0.22, speed: 0.003, opacity: 0.17 },
  { z: -32, y: 2.1, width: 96, height: 20, offset: 0.72, speed: 0.004, opacity: 0.52, mist: true },
  { z: 12.5, y: 1.25, width: 52, height: 10.8, offset: 0.24, speed: 0.009, opacity: 0.82, mist: true },
  { z: 24.1, y: 0.58, width: 41, height: 5.2, offset: 0.56, speed: 0.013, opacity: 0.65, mist: true },
];

const vertexShader = `
  varying vec2 vCloudUv;
  varying float vAltitude;

  void main() {
    vCloudUv = uv;
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vAltitude = worldPosition.y;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const fragmentShader = `
  uniform sampler2D uCloudTexture;
  uniform vec3 uShadow;
  uniform vec3 uHighlight;
  uniform float uRepeat;
  uniform float uOffset;
  uniform float uOpacity;
  uniform vec2 uDensityRange;
  varying vec2 vCloudUv;
  varying float vAltitude;

  void main() {
    vec2 cloudUv = vec2((vCloudUv.x - 0.5) * uRepeat + uOffset, vCloudUv.y);
    vec3 sampleColor = texture2D(uCloudTexture, cloudUv).rgb;
    float density = dot(sampleColor, vec3(0.21, 0.50, 0.29));
    // Feather each bank into the water before the surface clips its geometry.
    float alpha = smoothstep(0.016, uDensityRange.x, density) * uOpacity;
    alpha *= smoothstep(0.0, 0.35, vAltitude);
    vec3 color = mix(uShadow, uHighlight, smoothstep(0.035, uDensityRange.y, density));
    gl_FragColor = vec4(color, alpha);
  }
`;

export function createMoonlitClouds() {
  const group = new Group();
  const geometry = new PlaneGeometry(1, 1);
  // Read the source as a density map. The shader supplies the scene's colors.
  const loader = new TextureLoader();
  const cloudTexture = loader.load(CLOUD_TEXTURE_URL);
  const mistTexture = loader.load(MIST_TEXTURE_URL);
  cloudTexture.wrapS = mistTexture.wrapS = MirroredRepeatWrapping;

  const materials = LAYERS.map(({ z, y, width, height, offset, opacity, mist }, index) => {
    const material = new ShaderMaterial({
      uniforms: {
        uCloudTexture: { value: mist ? mistTexture : cloudTexture },
        uShadow: { value: new Color(mist ? 0x425669 : 0x172434) },
        uHighlight: { value: new Color(mist ? 0x93a5b1 : 0x5d7187) },
        uRepeat: { value: SKY_SPAN / width },
        uOffset: { value: offset },
        uOpacity: { value: opacity },
        uDensityRange: { value: mist ? [0.24, 0.36] : [0.28, 0.64] },
      },
      vertexShader,
      fragmentShader,
      side: DoubleSide,
      forceSinglePass: true,
      transparent: true,
      depthWrite: false,
    });
    const cloud = new Mesh(geometry, material);
    cloud.position.set(0, y, z);
    cloud.scale.set(SKY_SPAN, height, 1);
    cloud.renderOrder = index + 1;
    group.add(cloud);
    return material;
  });

  return {
    group,
    update(elapsed) {
      LAYERS.forEach(({ offset, speed }, index) => {
        materials[index].uniforms.uOffset.value = offset - (elapsed * speed) % 2;
      });
    },
    dispose() {
      group.removeFromParent();
      geometry.dispose();
      cloudTexture.dispose();
      mistTexture.dispose();
      materials.forEach((material) => material.dispose());
    },
  };
}
