import * as THREE from "three";
import { useRef, useEffect } from "react";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls";
import { Water } from "three/examples/jsm/objects/Water.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import gsap from "gsap";
import useIntroAnimation from "../utils/store.js";
import { GATE_MODEL_URL, PATH_STONE_TEXTURE_URL } from "../utils/preloadAssets.js";
import { useNavigate } from "react-router-dom";
import { createLotusPortalGeometry, PORTAL_DEPTH } from "./lotusPortalGeometry.js";
import { createLotusPortalMaterial } from "./lotusPortalMaterial.js";
import { createMoonlitClouds } from "./moonlitClouds.js";
import { createNightSky, HORIZON_COLOR } from "./nightSky.js";
// import { GUI } from "lil-gui";

const GATE_Z = 20;
const GATE_HEIGHT = 7;
const HERO_CAMERA = { x: 0, y: 2.9, z: 41 };
const HERO_TARGET = { x: 0, y: 2.1, z: 0 };
// Center of the opening in the upright, ground-aligned gate.
const PORTAL_CENTER_Y = 2.02;
const PORTAL_GLOW = { intro: 0.1, idle: 0.24, entering: 0.38 };
const DOORS = [
  { x: -8.2, z: -0.9, scale: 1 },
  { x: 0, z: 0, scale: 1.25 },
  { x: 8.2, z: -0.9, scale: 1 },
];

const IntroModel = () => {
  const mountRef = useRef(null);
  const cameraRef = useRef(null);
  const controlsRef = useRef(null);
  const gateTlRef = useRef(null);
  const gateTwoTlRef = useRef(null);
  const gateThreeTlRef = useRef(null);

  const { introPlayed, setIntroPlayed, enterGateTwo, enterGateThree } =
    useIntroAnimation();
  const portalGlow = useRef({ strength: introPlayed ? PORTAL_GLOW.idle : PORTAL_GLOW.intro });
  const setIntroAnimation = useIntroAnimation.getState().setIntroAnimation;
  const loaderDone = useIntroAnimation((state) => state.loaderDone);
  console.log("intorPlay", introPlayed);
  useEffect(() => {
    if (!mountRef.current) return;
    const mount = mountRef.current;

    // 1.============================================================== RENDERER SETUP==============================
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.95;
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      45,
      mount.clientWidth / mount.clientHeight,
      0.1,
      1000
    );

    camera.position.set(0, 1, 190);

    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(HERO_TARGET.x, HERO_TARGET.y, HERO_TARGET.z);
    controls.enableDamping = true;
    controls.enabled = false;
    controlsRef.current = controls;

    // Setup Bloom Postprocessing
    const composer = new EffectComposer(renderer);
    const renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);

    // Keep the halo around bright details from spreading across the gates.
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(mount.clientWidth, mount.clientHeight),
      0.3, // strength
      0.15, // radius
      0.75 // threshold
    );
    composer.addPass(bloomPass);
    const outputPass = new OutputPass();
    composer.addPass(outputPass);

    // 2.======================================================= ENVIRONMENT & LIGHTING=============================
    scene.background = HORIZON_COLOR;
    const sky = createNightSky();
    scene.add(sky);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    pmremGenerator.compileEquirectangularShader();
    let hdrEnv = null;
    let active = true;
    const portalGeometry = createLotusPortalGeometry();
    const portalMaterial = createLotusPortalMaterial(portalGeometry);
    const gateResources = new Set([portalGeometry, portalMaterial]);
    const gateMaterials = new Set();
    const applyGateEnvironment = (material) => {
      material.envMap = hdrEnv;
      material.envMapIntensity = 0.55;
      material.needsUpdate = true;
    };

    // Clock for animations
    const clock = new THREE.Clock();

    // Starfield variables
    let starsPoints = null;
    let starsGeo = null;
    let starsMaterial = null;
    const starsParams = {
      count: 4200,
      size: 0.68,
      spread: 230,
      twinkleSpeed: 0.75,
      intensity: 0.56,
      rotationSpeed: 0.008, // radians per second
      clockwise: true,
      orbit: true, // XY orbital motion
      depth: -150, // Fixed depth behind everything
      depthSpread: 100, // Variation in depth
      // New per-orbit controls
      orbitIntensity: 1.0,
      verticalWobble: 0.0, // Disabled for pure circular motion
      visible: true,
    };

    const waterGeometry = new THREE.PlaneGeometry(1600, 1600);
    const water = new Water(waterGeometry, {
      textureWidth: 512,
      textureHeight: 512,
      waterNormals: new THREE.TextureLoader().load(
        "https://raw.githubusercontent.com/mrdoob/three.js/master/examples/textures/waternormals.jpg",
        (t) => {
          t.wrapS = t.wrapT = THREE.RepeatWrapping;
        }
      ),
      sunDirection: new THREE.Vector3(5, 10, 5).normalize(),
      sunColor: 0x526775,
      waterColor: 0x1d3544,
      distortionScale: 2.5,
    });
    // Fade distant ripples into the same color as the sky at the horizon.
    water.material.uniforms.horizonColor = { value: HORIZON_COLOR };
    water.material.fragmentShader = water.material.fragmentShader
      .replace("uniform vec3 waterColor;", "uniform vec3 waterColor; uniform vec3 horizonColor;")
      .replace(
        "vec3 reflectionSample = vec3( texture2D( mirrorSampler, mirrorCoord.xy / mirrorCoord.w + distortion ) );",
        `vec2 reflectionUv = mirrorCoord.xy / mirrorCoord.w + distortion;
        vec2 blur = vec2(0.003, 0.004);
        vec3 reflectionSample = texture2D(mirrorSampler, reflectionUv).rgb * 0.5
          + texture2D(mirrorSampler, reflectionUv + blur).rgb * 0.25
          + texture2D(mirrorSampler, reflectionUv - blur).rgb * 0.25;`
      )
      .replace("vec3( 0.1 ) + reflectionSample * 0.9", "waterColor * 0.65 + reflectionSample * 0.67")
      .replace(
        "vec3 outgoingLight = albedo;",
        "vec3 outgoingLight = mix(horizonColor, albedo, smoothstep(0.014, 0.068, eyeDirection.y));"
      );
    water.position.z = 0;
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0;
    scene.add(water);

    new RGBELoader().load(
      "/field.hdr",
      (texture) => {
        if (!active) {
          texture.dispose();
          return;
        }
        hdrEnv = pmremGenerator.fromEquirectangular(texture).texture;
        texture.dispose();
        gateMaterials.forEach(applyGateEnvironment);
      },
      undefined,
      (err) => console.error("Failed to load HDR. Check file format:", err)
    );
    // ==========================================================STARFIELD (twinkling particles)======================
    const createStars = (
      count = starsParams.count,
      spread = starsParams.spread
    ) => {
      if (starsPoints) {
        scene.remove(starsPoints);
        starsGeo.dispose();
        starsMaterial.dispose();
      }

      starsGeo = new THREE.BufferGeometry();
      const positions = new Float32Array(count * 3);
      const aScale = new Float32Array(count);
      const aPhase = new Float32Array(count);

      // NEW: Attributes for circular orbit
      const aAngle = new Float32Array(count);
      const aRadius = new Float32Array(count);
      const aY = new Float32Array(count);

      for (let i = 0; i < count; i++) {
        // Spread stars in a wide XY plane
        const angle = Math.random() * Math.PI * 2;
        const radius = 20 + Math.random() * spread;
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius;
        const z = starsParams.depth - Math.random() * starsParams.depthSpread;

        positions[i * 3] = x;
        positions[i * 3 + 1] = y;
        positions[i * 3 + 2] = z;

        // compute angle & radius relative to (0,0) for XY clock-like orbit
        aAngle[i] = Math.atan2(y, x);
        aRadius[i] = Math.sqrt(x * x + y * y);
        aY[i] = z;
        aScale[i] = 1.0 + Math.random() * 2.0;
        aPhase[i] = Math.random() * Math.PI * 2.0;
      }

      starsGeo.setAttribute(
        "position",
        new THREE.BufferAttribute(positions, 3)
      );
      starsGeo.setAttribute("aScale", new THREE.BufferAttribute(aScale, 1));
      starsGeo.setAttribute("aPhase", new THREE.BufferAttribute(aPhase, 1));
      starsGeo.setAttribute("aAngle", new THREE.BufferAttribute(aAngle, 1));
      starsGeo.setAttribute("aRadius", new THREE.BufferAttribute(aRadius, 1));
      starsGeo.setAttribute("aY", new THREE.BufferAttribute(aY, 1));

      starsMaterial = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uSize: { value: starsParams.size },
          uIntensity: { value: starsParams.intensity },
          uColor: { value: new THREE.Color(0xffffff) },
        },
        vertexShader: `
          attribute float aScale;
          attribute float aPhase;
          uniform float uTime;
          uniform float uSize;
          varying float vAlpha;
          void main() {
            float tw = 0.5 + 0.5 * sin(uTime + aPhase);
            vAlpha = tw;
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = uSize * aScale * (300.0 / -mvPosition.z);
            gl_Position = projectionMatrix * mvPosition;
          }
        `,
        fragmentShader: `
          uniform vec3 uColor;
          uniform float uIntensity;
          varying float vAlpha;
          void main() {
            float dist = length(gl_PointCoord - vec2(0.5));
            float mask = 1.0 - smoothstep(0.0, 0.5, dist);
            vec3 col = uColor * uIntensity;
            gl_FragColor = vec4(col, mask * vAlpha);
            if (gl_FragColor.a < 0.01) discard;
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });

      starsPoints = new THREE.Points(starsGeo, starsMaterial);
      starsPoints.visible = starsParams.visible;
      scene.add(starsPoints);
    };

    // initial create
    createStars();
    const clouds = createMoonlitClouds();
    scene.add(clouds.group);

    const keyLight = new THREE.DirectionalLight(0xffd3a1, 2.55);
    keyLight.position.set(-4, 8, 6);
    const fillLight = new THREE.DirectionalLight(0xbbcaff, 0.95);
    fillLight.position.set(6, 4, 2);
    const ambientLight = new THREE.HemisphereLight(0xcad8ff, 0x412d36, 0.95);
    scene.add(keyLight, fillLight, ambientLight);

    const gateGroup = new THREE.Group();
    const portalLights = DOORS.map(({ x, z, scale }) => {
      const light = new THREE.PointLight(0x37dfff, 0, 4.2 * scale, 2);
      light.position.set(x, 1.4 * scale, z + 0.9 * scale);
      gateGroup.add(light);
      return light;
    });
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load(
      GATE_MODEL_URL,
      ({ scene: model }) => {
        const resources = new Set();
        const materials = new Set();
        model.traverse((mesh) => {
          if (!mesh.isMesh) return;
          resources.add(mesh.geometry);
          for (const material of [mesh.material].flat()) {
            materials.add(material);
            resources.add(material);
            for (const value of Object.values(material)) {
              if (value?.isTexture) resources.add(value);
            }
          }
        });

        if (!active) {
          resources.forEach((resource) => resource.dispose());
          return;
        }
        resources.forEach((resource) => gateResources.add(resource));
        for (const material of materials) {
          if (!material.isMeshStandardMaterial) continue;
          gateMaterials.add(material);
          applyGateEnvironment(material);
        }

        // The textured front faces +X in the GLB. Turn it toward the camera.
        model.rotation.y = -Math.PI / 2;
        const bounds = new THREE.Box3().setFromObject(model);
        const center = bounds.getCenter(new THREE.Vector3());
        const scale = GATE_HEIGHT / (bounds.max.y - bounds.min.y);
        model.scale.setScalar(scale);
        model.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);

        for (const door of DOORS) {
          const gate = new THREE.Group();
          gate.position.set(door.x, 0, door.z);
          gate.scale.setScalar(door.scale);
          gate.add(model.clone(), new THREE.Mesh(portalGeometry, portalMaterial));
          gateGroup.add(gate);
        }
      },
      undefined,
      (error) => {
        if (active) console.error("Failed to load the gate model:", error);
      }
    );

    // Low stone landings with short steps into the water.
    const stoneTexture = new THREE.TextureLoader().load(PATH_STONE_TEXTURE_URL);
    stoneTexture.colorSpace = THREE.SRGBColorSpace;
    stoneTexture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const stoneMaterial = new THREE.MeshStandardMaterial({
      color: 0xb5a293,
      map: stoneTexture,
      bumpMap: stoneTexture,
      bumpScale: 0.075,
      roughness: 0.78,
    });
    // Use the gate's environment lighting on the stone landings as well.
    gateMaterials.add(stoneMaterial);
    applyGateEnvironment(stoneMaterial);
    gateResources.add(stoneTexture);
    gateResources.add(stoneMaterial);
    const stepDimensions = [
      { width: 5.45, height: 0.32, depth: 1.85, z: 0.58 },
      { width: 3.55, height: 0.24, depth: 0.82, z: 1.86 },
      { width: 3.2, height: 0.16, depth: 0.78, z: 2.57 },
    ];
    const landing = stepDimensions[0];
    const frontStep = stepDimensions.at(-1);
    const pathStart = landing.z - landing.depth / 2;
    const pathLength = frontStep.z + frontStep.depth / 2 - pathStart;
    const steps = stepDimensions.map(({ width, height, depth, z }) => {
      const geometry = new THREE.BoxGeometry(width, height, depth);
      const { normal, position, uv } = geometry.attributes;
      for (let i = 0; i < uv.count; i++) {
        if (Math.abs(normal.getY(i)) === 1) {
          // Continue the flagstones along the path, with the carved bands at the edges.
          uv.setY(i, 1 - (z + position.getZ(i) - pathStart) / pathLength);
        } else {
          // Sample the uncarved stone for the vertical faces.
          const faceWidth = normal.getX(i) === 0 ? width : depth;
          const u = 0.5 + (uv.getX(i) - 0.5) * (0.7 * faceWidth) / landing.width;
          const v = 0.4 + (uv.getY(i) * height) / pathLength;
          uv.setXY(i, u, v);
        }
      }
      gateResources.add(geometry);
      return { geometry, y: height / 2 - 0.1, z };
    });
    for (const door of DOORS) {
      for (const step of steps) {
        const slab = new THREE.Mesh(step.geometry, stoneMaterial);
        slab.scale.setScalar(door.scale);
        slab.position.set(door.x, step.y * door.scale, door.z + step.z * door.scale);
        gateGroup.add(slab);
      }
    }

    gateGroup.position.set(0, 0, GATE_Z);
    scene.add(gateGroup);
    // 5b. ============================================ MOUSE PARALLAX ===================================
    // While the gates sit idle, the camera orbits a few degrees around a pivot at the gate's
    // depth. The gates (and the HTML dots over them) stay put on screen while the water,
    // clouds and stars slide behind them for depth. The orbit is applied only for the render
    // and undone right after, so the GSAP gate timelines keep full control of the camera.
    const PARALLAX_PIVOT = new THREE.Vector3(0, 4, GATE_Z);
    const PARALLAX_YAW = 0.11; // ~6 degrees at the screen edge
    const PARALLAX_PITCH = 0.045; // ~2.5 degrees
    const parallaxPointer = new THREE.Vector2();
    const parallaxSmoothed = new THREE.Vector2();
    const parallaxQuat = new THREE.Quaternion();
    const parallaxPitchQuat = new THREE.Quaternion();
    const parallaxSavedPosition = new THREE.Vector3();
    const parallaxSavedQuat = new THREE.Quaternion();
    const AXIS_X = new THREE.Vector3(1, 0, 0);
    const AXIS_Y = new THREE.Vector3(0, 1, 0);
    let parallaxStrength = 0;
    const doorScreen = new THREE.Vector3();
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const handleParallaxMove = (event) => {
      parallaxPointer.set(
        (event.clientX / window.innerWidth) * 2 - 1,
        (event.clientY / window.innerHeight) * 2 - 1
      );
    };
    const resetParallax = () => parallaxPointer.set(0, 0);
    window.addEventListener("pointermove", handleParallaxMove);
    document.addEventListener("mouseleave", resetParallax);

    // 5.=============================================== ANIMATION LOOP====================================
    let rafId;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const delta = clock.getDelta();
      const elapsed = clock.getElapsedTime();
      water.material.uniforms["time"].value += delta * 0.5;
      clouds.update(reduceMotion ? 0 : elapsed);
      if (starsMaterial) {
        starsMaterial.uniforms.uTime.value = elapsed * starsParams.twinkleSpeed;
      }

      if (starsPoints) {
        const dir = starsParams.clockwise ? -1 : 1;
        const deltaAngle = dir * starsParams.rotationSpeed * delta;

        if (
          starsParams.orbit &&
          starsGeo &&
          starsGeo.attributes.position &&
          starsGeo.attributes.aAngle &&
          starsGeo.attributes.aRadius &&
          starsGeo.attributes.aY
        ) {
          const positions = starsGeo.attributes.position.array;
          const angles = starsGeo.attributes.aAngle.array;
          const radii = starsGeo.attributes.aRadius.array;
          const fixedZs = starsGeo.attributes.aY.array;

          for (let i = 0; i < angles.length; i++) {
            const r = radii[i];
            const radiusSpeedFactor = 1.0; // Uniform speed for clock-like feel
            const localDelta =
              deltaAngle * radiusSpeedFactor * starsParams.orbitIntensity;
            angles[i] += localDelta;
            const a = angles[i];

            // XY circular motion (Clock-like)
            positions[i * 3] = Math.cos(a) * r;
            positions[i * 3 + 1] = Math.sin(a) * r;
            positions[i * 3 + 2] = fixedZs[i];
          }
          starsGeo.attributes.position.needsUpdate = true;
          starsGeo.attributes.aAngle.needsUpdate = true;
        } else {
          const speed = dir * starsParams.rotationSpeed * delta;
          switch (starsParams.axis) {
            case "x":
              starsPoints.rotation.x += speed;
              break;
            case "y":
              starsPoints.rotation.y += speed;
              break;
            case "both":
              starsPoints.rotation.y += speed * 0.6;
              starsPoints.rotation.z += speed;
              break;
            case "z":
            default:
              starsPoints.rotation.z += speed;
              break;
          }
        }
      }
      controls.update();

      // Fade the parallax in only once the intro is done and no gate is being entered.
      const { introPlayed: played, introAnimation: idle, dotClick: entering } =
        useIntroAnimation.getState();
      const parallaxOn = !reduceMotion && played && idle && !entering;
      parallaxStrength +=
        ((parallaxOn ? 1 : 0) - parallaxStrength) * (1 - Math.exp(-2 * delta));
      parallaxSmoothed.lerp(parallaxPointer, 1 - Math.exp(-3 * delta));

      parallaxSavedPosition.copy(camera.position);
      parallaxSavedQuat.copy(camera.quaternion);
      parallaxQuat.setFromAxisAngle(
        AXIS_Y,
        parallaxSmoothed.x * PARALLAX_YAW * parallaxStrength
      );
      parallaxPitchQuat.setFromAxisAngle(
        AXIS_X,
        parallaxSmoothed.y * PARALLAX_PITCH * parallaxStrength
      );
      parallaxQuat.multiply(parallaxPitchQuat);
      camera.position
        .sub(PARALLAX_PIVOT)
        .applyQuaternion(parallaxQuat)
        .add(PARALLAX_PIVOT);
      camera.quaternion.premultiply(parallaxQuat);

      // Keep each HTML entry dot centered in its doorway.
      camera.updateMatrixWorld();
      DOORS.forEach((door, i) => {
        const dot = document.getElementById(`gate-dot-${i}`);
        if (!dot) return;
        doorScreen
          .set(door.x, PORTAL_CENTER_Y * door.scale, GATE_Z + door.z + PORTAL_DEPTH * door.scale)
          .project(camera);
        const x = ((doorScreen.x + 1) / 2) * mount.clientWidth;
        const y = ((1 - doorScreen.y) / 2) * mount.clientHeight;
        dot.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
      });

      const glow = portalGlow.current.strength;
      portalMaterial.uniforms.uTime.value = reduceMotion ? 0 : elapsed;
      portalMaterial.uniforms.uGlow.value = glow;
      for (const light of portalLights) light.intensity = 3 + 10 * glow;
      composer.render();
      camera.position.copy(parallaxSavedPosition);
      camera.quaternion.copy(parallaxSavedQuat);
    };
    if (introPlayed) {
      gsap.set(cameraRef.current.position, { ...HERO_CAMERA });
    }
    const handleResize = () => {
      camera.aspect = mount.clientWidth / mount.clientHeight;
      // Keep the two outer gates in frame on portrait screens.
      camera.fov = Math.max(
        45,
        THREE.MathUtils.radToDeg(2 * Math.atan(0.6 / camera.aspect))
      );
      camera.updateProjectionMatrix();
      renderer.setSize(mount.clientWidth, mount.clientHeight);
      composer.setSize(mount.clientWidth, mount.clientHeight);
    };
    handleResize();
    animate();
    window.addEventListener("resize", handleResize);

    return () => {
      active = false;
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("pointermove", handleParallaxMove);
      document.removeEventListener("mouseleave", resetParallax);
      cancelAnimationFrame(rafId);
      gateResources.forEach((resource) => resource.dispose());
      clouds.dispose();
      sky.geometry.dispose();
      sky.material.dispose();
      waterGeometry.dispose();
      water.material.uniforms.normalSampler.value.dispose();
      water.material.uniforms.mirrorSampler.value.renderTarget.dispose();
      water.material.dispose();
      pmremGenerator.dispose();
      if (hdrEnv) hdrEnv.dispose();
      if (starsPoints) {
        try {
          if (starsGeo) starsGeo.dispose();
        } catch (e) {
          console.log(e);
        }
        try {
          if (starsMaterial) starsMaterial.dispose();
        } catch (e) {
          console.log(e);
        }
        try {
          scene.remove(starsPoints);
        } catch (e) {
          console.log(e);
        }
      }
      outputPass.dispose();
      bloomPass.dispose();
      composer.dispose();
      renderer.dispose();
      // gui.destroy();
      mount.removeChild(renderer.domElement);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // ==============================================....intro animation/.........==================================
  useEffect(() => {
    console.log("intro in this", introPlayed);
    if (introPlayed) return;
    // Hold the intro until the loader starts revealing the scene.
    if (!loaderDone) return;
    if (!cameraRef.current) return;
    const introTl = gsap.timeline({
      defaults: { ease: "power3.inOut" },
      onComplete: () => {
        gsap.set(cameraRef.current.position, { ...HERO_CAMERA });

        gsap.set(portalGlow.current, {
          strength: PORTAL_GLOW.idle,
        });
        setIntroAnimation(true);
        setIntroPlayed(true);
        gateTlRef.current?.progress(0).pause();
        console.log("after intorPlay", introPlayed);
      },
    });
    introTl.fromTo(
      portalGlow.current,
      { strength: PORTAL_GLOW.intro },
      {
        strength: PORTAL_GLOW.idle,
        duration: 3.7,
        ease: "power2.inOut",
      },
      "+=1"
    );

    introTl.to(
      cameraRef.current.position,
      {
        ...HERO_CAMERA,
        duration: 3,
      },
      "=>"
    );
    return () => introTl.kill();
  }, [introPlayed, loaderDone, setIntroAnimation, setIntroPlayed]);
  // The camera closes in until the portal fills the view.
  const flyThroughDoor = (tl, door) => {
    const y = PORTAL_CENTER_Y * door.scale;
    tl.fromTo(
      cameraRef.current.position,
      { ...HERO_CAMERA },
      { x: door.x, y, z: GATE_Z + door.z + (PORTAL_DEPTH + 0.35) * door.scale, immediateRender: false },
      "<"
    );
    tl.fromTo(
      controlsRef.current.target,
      { ...HERO_TARGET },
      { x: door.x, y, z: 0, immediateRender: false },
      "<"
    );
  };
  //=================================================.....center  gate animation...====================================
  useEffect(() => {
    if (!introPlayed || enterGate) return;
    console.log(introPlayed, "this this gate one:", enterGate);
    gateTlRef.current = gsap.timeline({
      paused: true,
      reversed: true,
      defaults: {
        duration: 1.4,
        ease: "power3.inOut",
      },
    });
    flyThroughDoor(gateTlRef.current, DOORS[1]);
    gateTlRef.current.fromTo(
      portalGlow.current,
      { strength: PORTAL_GLOW.idle },
      {
        strength: PORTAL_GLOW.entering,
        ease: "power3.inOut",
      },
      "<"
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [introPlayed]);
  const enterGate = useIntroAnimation.getState().enterGate;
  const reverseGate = useIntroAnimation((state) => state.reverseGate);
  const setReverseGate = useIntroAnimation.getState().setReverseGate;

  const navigate = useNavigate();

  useEffect(() => {
    console.log("reverseGate enterGate", enterGate);
    if (!enterGate || !gateTlRef.current) return;
    gateTlRef.current.eventCallback("onComplete", () => {
      navigate("/projects");
    });
    gateTlRef.current.play();
  }, [enterGate, navigate]);

  useEffect(() => {
    if (!reverseGate || !gateTlRef.current) return;
    console.log(reverseGate);
    const tl = gateTlRef.current;
    tl.eventCallback("onReverseComplete", null);

    tl.eventCallback("onReverseComplete", () => {
      navigate("/");

      setReverseGate(false);
    });

    if (tl.progress() === 0) {
      console.log("gate one P", tl.progress());
      tl.progress(1);
      console.log("gate one P::", tl.progress());
    }

    tl.reverse();
  }, [reverseGate, navigate, setReverseGate]);
  //============================================..second gate animation....=========================
  const { reverseGateTwo, setReverseGateTwo } = useIntroAnimation();
  useEffect(() => {
    if (!introPlayed || enterGateTwo) return;
    console.log(introPlayed, "this this gate 2:2", enterGateTwo);
    gateTwoTlRef.current = gsap.timeline({
      paused: true,
      reversed: true,
      defaults: {
        duration: 1.4,
        ease: "power3.inOut",
      },
    });
    flyThroughDoor(gateTwoTlRef.current, DOORS[0]);
    gateTwoTlRef.current.fromTo(
      portalGlow.current,
      { strength: PORTAL_GLOW.idle },
      {
        strength: PORTAL_GLOW.entering,
        ease: "power3.inOut",
      },
      "<"
    );
    console.log("doneeee;");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [introPlayed]);

  useEffect(() => {
    if (!enterGateTwo || !gateTwoTlRef.current) return;
    gateTwoTlRef.current.eventCallback("onComplete", () => {
      navigate("/contact");
    });
    console.log("second gate ", gateTwoTlRef.current.progress());
    gateTwoTlRef.current.play();
  }, [enterGateTwo, navigate]);
  useEffect(() => {
    if (!reverseGateTwo || !gateTwoTlRef.current) return;
    console.log(
      reverseGateTwo,
      "this is reverse gate 2 ::",
      gateTwoTlRef.current
    );
    const tl2 = gateTwoTlRef.current;

    tl2.eventCallback("onReverseComplete", null);

    tl2.eventCallback("onReverseComplete", () => {
      navigate("/");
      setReverseGateTwo(false);
    });

    if (tl2.progress() === 0) {
      console.log("gate one P:2:", tl2.progress());
      tl2.progress(1);
      console.log("tl 2 progress:2:::", tl2.progress());
    }

    tl2.reverse();
  }, [reverseGateTwo, navigate, setReverseGateTwo]);

  //============================================.Last gate animation....=========================
  const { reverseGateThree, setReverseGateThree } = useIntroAnimation();
  useEffect(() => {
    if (!introPlayed || enterGateThree) return;
    console.log(introPlayed, "this this gate 3:3", enterGateThree);
    gateThreeTlRef.current = gsap.timeline({
      paused: true,
      reversed: true,
      defaults: {
        duration: 1.4,
        ease: "power3.inOut",
      },
    });
    flyThroughDoor(gateThreeTlRef.current, DOORS[2]);
    gateThreeTlRef.current.fromTo(
      portalGlow.current,
      { strength: PORTAL_GLOW.idle },
      {
        strength: PORTAL_GLOW.entering,
        ease: "power3.inOut",
      },
      "<"
    );
    console.log("doneeee;");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [introPlayed]);

  useEffect(() => {
    if (!enterGateThree || !gateThreeTlRef.current) return;
    gateThreeTlRef.current.eventCallback("onComplete", () => {
      navigate("/info");
    });
    console.log("threeeee gate ", gateThreeTlRef.current.progress());
    gateThreeTlRef.current.play();
  }, [enterGateThree, navigate]);
  useEffect(() => {
    if (!reverseGateThree || !gateThreeTlRef.current) return;

    const tl3 = gateThreeTlRef.current;

    tl3.eventCallback("onReverseComplete", null);

    tl3.eventCallback("onReverseComplete", () => {
      navigate("/");
      setReverseGateThree(false);
    });

    if (tl3.progress() === 0) {
      console.log("gate one P:2:", tl3.progress());
      tl3.progress(1);
      console.log("tl 2 progress:2:::", tl3.progress());
    }

    tl3.reverse();
  }, [navigate, reverseGateThree, setReverseGateThree]);

  return <div ref={mountRef} className="h-screen w-screen fixed z-0" />;
};

export default IntroModel;
