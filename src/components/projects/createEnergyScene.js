import * as THREE from "three/webgpu";
import {
  luminance,
  cos,
  min,
  time,
  atan,
  uniform,
  pass,
  PI,
  TWO_PI,
  color,
  positionLocal,
  sin,
  texture,
  Fn,
  uv,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import { FOCUS_Y, getOrbitLayout } from "./orbit.js";

/** Turns the sculpture makes over the whole scroll sequence. */
const MODEL_TURNS = 1.25;
/** Damping rates — cards track scroll tighter than the model, so the two
 *  never feel mechanically locked together. */
const CARD_LAMBDA = 4.2;
const MODEL_LAMBDA = 2.4;

/**
 * WebGPU energy sculpture scene.
 * Exposes camera + energy-state API for scroll-driven storytelling.
 */
export function createEnergyScene(mount) {
  const state = {
    disposed: false,
    clock: new THREE.Clock(),
    breathPhase: 0,
    energy: {
      color: new THREE.Color("#ff8b4d"),
      bloom: 1.15,
      timeScale: -0.045,
      particleSpeed: 1,
      glowIntensity: 1.2,
      fogDensity: 0.035,
    },
    targetEnergy: null,
    // One source of truth: ScrollTrigger writes `target`, the render loop
    // damps `cards` and `model` toward it at different rates.
    scroll: { target: 0, cards: 0, model: 0 },
  };

  let layout = getOrbitLayout(mount.clientWidth, mount.clientHeight);

  // ~42mm equivalent on full frame (cinematic mid-range)
  const camera = new THREE.PerspectiveCamera(
    layout.fov,
    mount.clientWidth / mount.clientHeight,
    0.05,
    80,
  );

  /** Camera is locked. It is only ever re-framed on resize. */
  function frameCamera() {
    camera.fov = layout.fov;
    camera.position.set(0, layout.camY, layout.camZ);
    camera.lookAt(0, FOCUS_Y, 0);
    camera.updateProjectionMatrix();
  }
  frameCamera();

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x100e0e, 0.022);
  scene.background = new THREE.Color(0x100e0e);

  const sculptureGroup = new THREE.Group();
  // Taller center sculpture so full 360 orbit still fills frame
  sculptureGroup.scale.set(1.2, 2.15, 1.2);
  scene.add(sculptureGroup);

  const textureLoader = new THREE.TextureLoader();
  const perlinTexture = textureLoader.load(
    "/textures/noises/perlin/rgb-256x256.png",
  );
  perlinTexture.wrapS = THREE.RepeatWrapping;
  perlinTexture.wrapT = THREE.RepeatWrapping;

  // --- TSL helpers ---
  const toRadialUv = Fn(([uvNode, multiplier, rotation, offset]) => {
    const centeredUv = uvNode.sub(0.5).toVar();
    const distanceToCenter = centeredUv.length();
    const angle = atan(centeredUv.y, centeredUv.x);
    const radialUv = vec2(
      angle.add(PI).div(TWO_PI),
      distanceToCenter,
    ).toVar();
    radialUv.mulAssign(multiplier);
    radialUv.x.addAssign(rotation);
    radialUv.y.addAssign(offset);
    return radialUv;
  });

  const toSkewedUv = Fn(([uvNode, skew]) => {
    return vec2(
      uvNode.x.add(uvNode.y.mul(skew.x)),
      uvNode.y.add(uvNode.x.mul(skew.y)),
    );
  });

  const twistedCylinder = Fn(
    ([position, parabolStrength, parabolOffset, parabolAmplitude, timeNode]) => {
      const angle = atan(position.z, position.x).toVar();
      const elevation = position.y;
      const radius = parabolStrength
        .mul(position.y.sub(parabolOffset))
        .pow(2)
        .add(parabolAmplitude)
        .toVar();
      radius.addAssign(
        sin(elevation.sub(timeNode).mul(20).add(angle.mul(2))).mul(0.05),
      );
      return vec3(cos(angle).mul(radius), elevation, sin(angle).mul(radius));
    },
  );

  const emissiveColor = uniform(color("#ff8b4d"));
  const timeScale = uniform(-0.04);
  const parabolStrength = uniform(0.46);
  const parabolOffset = uniform(0.3);
  const parabolAmplitude = uniform(0.2);
  const glowBoost = uniform(1.2);

  // Liquid floor
  const floorMaterial = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    wireframe: false,
  });

  floorMaterial.outputNode = Fn(() => {
    const scaledTime = time.mul(timeScale);
    const noise1Uv = toRadialUv(
      uv(),
      vec2(0.5, 0.5),
      scaledTime,
      scaledTime,
    );
    noise1Uv.assign(toSkewedUv(noise1Uv, vec2(-1, 0)));
    noise1Uv.mulAssign(vec2(4, 1));
    const noise1 = texture(perlinTexture, noise1Uv, 1).r.remap(0.45, 0.7);

    const noise2Uv = toRadialUv(
      uv(),
      vec2(2, 8),
      scaledTime.mul(2),
      scaledTime.mul(8),
    );
    noise2Uv.assign(toSkewedUv(noise2Uv, vec2(-0.25, 0)));
    noise2Uv.mulAssign(vec2(2, 0.25));
    const noise2 = texture(perlinTexture, noise2Uv, 1).b.remap(0.45, 0.7);

    const distanceToCenter = uv().sub(0.5).toVar();
    const outerFade = min(
      distanceToCenter.length().oneMinus().smoothstep(0.5, 0.9),
      distanceToCenter.length().smoothstep(0, 0.2),
    );

    // Subtle ripple rings
    const ripple = sin(
      distanceToCenter.length().mul(40).sub(scaledTime.mul(30)),
    )
      .mul(0.08)
      .add(0.92);

    const effect = noise1.mul(noise2).mul(outerFade).mul(ripple).toVar();

    return vec4(
      emissiveColor.mul(effect.step(0.2)).mul(glowBoost).mul(2.6),
      effect.smoothstep(0, 0.01),
    );
  })();

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2), floorMaterial);
  floor.rotation.x = -Math.PI * 0.5;
  sculptureGroup.add(floor);

  // Dark reflective disc under liquid
  const mirrorGeo = new THREE.CircleGeometry(1.7, 64);
  const mirrorMat = new THREE.MeshBasicMaterial({
    color: 0x050405,
    transparent: true,
    opacity: 0.72,
  });
  const mirror = new THREE.Mesh(mirrorGeo, mirrorMat);
  mirror.rotation.x = -Math.PI * 0.5;
  mirror.position.y = -0.002;
  sculptureGroup.add(mirror);

  const cylinderGeometry = new THREE.CylinderGeometry(1, 1, 1, 48, 48, true);
  cylinderGeometry.translate(0, 0.5, 0);

  // Emissive core
  const emissiveMaterial = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    wireframe: false,
  });

  emissiveMaterial.positionNode = twistedCylinder(
    positionLocal,
    parabolStrength,
    parabolOffset,
    parabolAmplitude.sub(0.05),
    time.mul(timeScale),
  );

  emissiveMaterial.outputNode = Fn(() => {
    const scaledTime = time.mul(timeScale);
    const noise1Uv = uv().add(vec2(scaledTime, scaledTime.negate())).toVar();
    noise1Uv.assign(toSkewedUv(noise1Uv, vec2(-1, 0)));
    noise1Uv.mulAssign(vec2(2, 0.25));
    const noise1 = texture(perlinTexture, noise1Uv, 1).r.remap(0.45, 0.7);

    const noise2Uv = uv()
      .add(vec2(scaledTime.mul(0.5), scaledTime.negate()))
      .toVar();
    noise2Uv.assign(toSkewedUv(noise2Uv, vec2(-1, 0)));
    noise2Uv.mulAssign(vec2(5, 1));
    const noise2 = texture(perlinTexture, noise2Uv, 1).g.remap(0.45, 0.7);

    const outerFade = min(
      uv().y.smoothstep(0, 0.1),
      uv().y.oneMinus().smoothstep(0, 0.4),
    );

    const effect = noise1.mul(noise2).mul(outerFade);
    const emissiveColorLuminance = luminance(emissiveColor);

    return vec4(
      emissiveColor.mul(glowBoost).div(emissiveColorLuminance),
      effect.smoothstep(0, 0.1),
    );
  })();

  const emissive = new THREE.Mesh(cylinderGeometry, emissiveMaterial);
  sculptureGroup.add(emissive);

  // Dark shell
  const darkMaterial = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    wireframe: false,
  });

  darkMaterial.positionNode = twistedCylinder(
    positionLocal,
    parabolStrength,
    parabolOffset,
    parabolAmplitude,
    time.mul(timeScale),
  );

  darkMaterial.outputNode = Fn(() => {
    const scaledTime = time.mul(timeScale).add(123.4);
    const noise1Uv = uv().add(vec2(scaledTime, scaledTime.negate())).toVar();
    noise1Uv.assign(toSkewedUv(noise1Uv, vec2(-1, 0)));
    noise1Uv.mulAssign(vec2(2, 0.25));
    const noise1 = texture(perlinTexture, noise1Uv, 1).g.remap(0.45, 0.7);

    const noise2Uv = uv()
      .add(vec2(scaledTime.mul(0.5), scaledTime.negate()))
      .toVar();
    noise2Uv.assign(toSkewedUv(noise2Uv, vec2(-1, 0)));
    noise2Uv.mulAssign(vec2(5, 1));
    const noise2 = texture(perlinTexture, noise2Uv, 1).b.remap(0.45, 0.7);

    const outerFade = min(
      uv().y.smoothstep(0, 0.2),
      uv().y.oneMinus().smoothstep(0, 0.4),
    );

    const effect = noise1.mul(noise2).mul(outerFade);
    return vec4(vec3(0), effect.smoothstep(0, 0.01));
  })();

  const dark = new THREE.Mesh(cylinderGeometry, darkMaterial);
  sculptureGroup.add(dark);

  // Floating dust
  const dustCount = 280;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustPhases = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) {
    const r = 0.5 + Math.random() * 2.8;
    const theta = Math.random() * Math.PI * 2;
    const y = Math.random() * 2.6 - 0.1;
    dustPositions[i * 3] = Math.cos(theta) * r;
    dustPositions[i * 3 + 1] = y;
    dustPositions[i * 3 + 2] = Math.sin(theta) * r;
    dustPhases[i] = Math.random() * Math.PI * 2;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xffc9a8,
    size: 0.012,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  scene.add(dust);

  // Soft volumetric light shafts (cheap billboard planes)
  const rayGroup = new THREE.Group();
  const rayMat = new THREE.MeshBasicMaterial({
    color: 0xff8b4d,
    transparent: true,
    opacity: 0.035,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < 5; i++) {
    const ray = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 2.8), rayMat.clone());
    const a = (i / 5) * Math.PI * 2;
    ray.position.set(Math.cos(a) * 0.12, 0.55, Math.sin(a) * 0.12);
    ray.rotation.y = a;
    ray.rotation.z = 0.1;
    rayGroup.add(ray);
  }
  sculptureGroup.add(rayGroup);

  let renderer;
  let postProcessing;
  let bloomPass;
  let scenePassColor;
  let worldCards = null;
  let onAfterRender = null;

  async function init() {
    renderer = new THREE.WebGPURenderer({ antialias: true, alpha: false });
    renderer.setClearColor(0x100e0e);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    mount.appendChild(renderer.domElement);

    await renderer.init();

    postProcessing = new THREE.PostProcessing(renderer);
    const scenePass = pass(scene, camera);
    scenePassColor = scenePass.getTextureNode("output");
    bloomPass = bloom(scenePassColor, 1.15, 0.18, 0.85);
    postProcessing.outputNode = scenePassColor.add(bloomPass);

    renderer.setAnimationLoop(tick);
  }

  function attachWorldCards(api) {
    worldCards = api;
    onAfterRender = (t, progress) => {
      worldCards?.render(t, progress);
    };
  }

  function tick() {
    if (state.disposed) return;
    const dt = Math.min(state.clock.getDelta(), 0.05);
    const t = state.clock.elapsedTime;

    // Damp scroll progress. Model lags the cards slightly -> organic, not synced.
    const sc = state.scroll;
    sc.cards += (sc.target - sc.cards) * (1 - Math.exp(-dt * CARD_LAMBDA));
    sc.model += (sc.target - sc.model) * (1 - Math.exp(-dt * MODEL_LAMBDA));

    // Model stays centred: it only breathes and spins on its own axis.
    state.breathPhase += dt;
    const breath = Math.sin(state.breathPhase * 0.7) * 0.012;
    const pulse = 0.5 + 0.5 * Math.sin(state.breathPhase * 1.4);
    sculptureGroup.position.y = breath;
    sculptureGroup.rotation.y = sc.model * Math.PI * 2 * MODEL_TURNS;

    // Lerp energy uniforms
    if (state.targetEnergy) {
      const e = state.energy;
      const te = state.targetEnergy;
      e.color.lerp(te.color, 1 - Math.exp(-dt * 2.2));
      e.bloom += (te.bloom - e.bloom) * (1 - Math.exp(-dt * 2));
      e.timeScale += (te.timeScale - e.timeScale) * (1 - Math.exp(-dt * 2));
      e.particleSpeed +=
        (te.particleSpeed - e.particleSpeed) * (1 - Math.exp(-dt * 2));
      e.glowIntensity +=
        (te.glowIntensity - e.glowIntensity) * (1 - Math.exp(-dt * 2));
      e.fogDensity +=
        (te.fogDensity - e.fogDensity) * (1 - Math.exp(-dt * 2));

      emissiveColor.value.set(e.color);
      timeScale.value = e.timeScale;
      glowBoost.value = e.glowIntensity * (0.92 + pulse * 0.16);
      if (bloomPass?.strength) {
        bloomPass.strength.value = e.bloom * (0.95 + pulse * 0.12);
      }
      scene.fog.density = e.fogDensity;
      dustMat.color.copy(e.color).multiplyScalar(1.15);
      rayGroup.children.forEach((ray) => {
        ray.material.color.copy(e.color);
        ray.material.opacity = 0.025 + pulse * 0.02 * e.glowIntensity;
      });
    } else {
      glowBoost.value = state.energy.glowIntensity * (0.92 + pulse * 0.16);
      if (bloomPass?.strength) {
        bloomPass.strength.value =
          state.energy.bloom * (0.95 + pulse * 0.12);
      }
    }

    // Dust drift
    const pos = dustGeo.attributes.position.array;
    const speed = state.energy.particleSpeed;
    for (let i = 0; i < dustCount; i++) {
      const i3 = i * 3;
      pos[i3 + 1] += Math.sin(t * 0.4 * speed + dustPhases[i]) * 0.0008 * speed;
      pos[i3] += Math.cos(t * 0.25 * speed + dustPhases[i]) * 0.00035;
      if (pos[i3 + 1] > 2.7) pos[i3 + 1] = -0.1;
    }
    dustGeo.attributes.position.needsUpdate = true;

    postProcessing?.render();
    onAfterRender?.(t, sc.cards);
  }

  function setEnergyState(energyConfig) {
    state.targetEnergy = {
      color: new THREE.Color(energyConfig.color),
      bloom: energyConfig.bloom,
      timeScale: energyConfig.timeScale,
      particleSpeed: energyConfig.particleSpeed,
      glowIntensity: energyConfig.glowIntensity,
      fogDensity: energyConfig.fogDensity,
    };
  }

  function resize() {
    if (!renderer || state.disposed) return;
    const w = mount.clientWidth;
    const h = mount.clientHeight;
    layout = getOrbitLayout(w, h);
    camera.aspect = w / h;
    frameCamera();
    renderer.setSize(w, h);
    worldCards?.resize();
  }

  function dispose() {
    state.disposed = true;
    try {
      renderer?.setAnimationLoop(null);
    } catch {
      /* ignore */
    }
    try {
      worldCards?.dispose();
    } catch {
      /* ignore */
    }
    worldCards = null;
    onAfterRender = null;
    try {
      postProcessing?.dispose?.();
    } catch {
      /* ignore */
    }
    [
      floor,
      mirror,
      emissive,
      dark,
      dust,
      ...rayGroup.children,
    ].forEach((obj) => {
      obj.geometry?.dispose?.();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose?.());
      } else {
        obj.material?.dispose?.();
      }
    });
    cylinderGeometry.dispose();
    perlinTexture.dispose();
    try {
      if (renderer?.domElement?.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
      renderer?.dispose?.();
    } catch {
      /* ignore */
    }
  }

  // Seed initial energy
  setEnergyState({
    color: "#ff8b4d",
    bloom: 1.15,
    timeScale: -0.045,
    particleSpeed: 1,
    glowIntensity: 1.2,
    fogDensity: 0.02,
  });

  /**
   * Only scroll input into the scene. Damping happens in tick().
   * `immediate` snaps the damped followers too (initial state, jump-to).
   */
  function setScrollProgress(p, immediate = false) {
    const v = THREE.MathUtils.clamp(p, 0, 1);
    state.scroll.target = v;
    if (immediate) {
      state.scroll.cards = v;
      state.scroll.model = v;
    }
  }

  return {
    camera,
    scene,
    sculptureGroup,
    focusY: FOCUS_Y,
    setScrollProgress,
    init,
    resize,
    dispose,
    setEnergyState,
    attachWorldCards,
    getLookTarget: () =>
      new THREE.Vector3(
        0,
        FOCUS_Y + Math.sin(state.breathPhase * 0.7) * 0.012,
        0,
      ),
  };
}
