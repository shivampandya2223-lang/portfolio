import * as THREE from "three";
import { useRef, useEffect } from "react";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls";
import { Water } from "three/examples/jsm/objects/Water.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import gsap from "gsap";
import useIntroAnimation from "../utils/store.js";
import { useNavigate } from "react-router-dom";
// import { GUI } from "lil-gui";

// Doorway centers (world space, gate plane at z = 20): left = Contact, middle = Projects,
// right = About. Shared by the torii, the glowing portals, the HTML dots and the fly-ins.
const GATE_Z = 20;
const DOORS = [
  { x: -9.5, y: 2.4 },
  { x: 0, y: 3 },
  { x: 9.5, y: 2.4 },
];

const IntroModel = () => {
  const mountRef = useRef(null);
  const cameraRef = useRef(null);
  const controlsRef = useRef(null);
  const emissivePlaneRef = useRef();
  const gateTlRef = useRef(null);
  const gateTwoTlRef = useRef(null);
  const gateThreeTlRef = useRef(null);

  const { introPlayed, setIntroPlayed, enterGateTwo, enterGateThree } =
    useIntroAnimation();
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
    controls.enableDamping = true;
    controls.enabled = false;
    controlsRef.current = controls;

    // Setup Bloom Postprocessing
    const composer = new EffectComposer(renderer);
    const renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);

    // Bloom Pass 1: General bloom for the entire scene
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(mount.clientWidth, mount.clientHeight),
      1.5, // strength
      0.4, // radius
      0.85 // threshold
    );
    composer.addPass(bloomPass);

    // Bloom Pass 2: Dedicated bloom for emissive plane (lower threshold to catch bright colors)
    const emissiveBloomPass = new UnrealBloomPass(
      new THREE.Vector2(mount.clientWidth, mount.clientHeight),
      0.5, // strength (stronger)
      0.9, // radius (larger glow)
      0.19 // threshold (lower, catches the bright emissive plane)
    );
    composer.addPass(emissiveBloomPass);

    // 2.======================================================= ENVIRONMENT & LIGHTING=============================
    scene.background = new THREE.Color(0x001247);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    pmremGenerator.compileEquirectangularShader();
    let hdrEnv = null;

    // Clock for animations
    const clock = new THREE.Clock();

    // Starfield variables
    let starsPoints = null;
    let starsGeo = null;
    let starsMaterial = null;
    const starsParams = {
      count: 2200,
      size: 2.5,
      spread: 230,
      twinkleSpeed: 1.6,
      intensity: 1.2,
      rotationSpeed: 0.04, // radians per second
      clockwise: true,
      orbit: true, // XY orbital motion
      depth: -150, // Fixed depth behind everything
      depthSpread: 100, // Variation in depth
      // New per-orbit controls
      orbitIntensity: 1.0,
      verticalWobble: 0.0, // Disabled for pure circular motion
      visible: true,
    };

    // 4. CREATE WATER FIRST (before HDR, so applyHdrToWater can reference it)
    const waterGeometry = new THREE.PlaneGeometry(300, 400);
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
      sunColor: 0x0021c7,
      waterColor: 0x0c56e9,
      distortionScale: 20,
    });
    water.position.z = 0;
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0;
    scene.add(water);

    // Function to apply HDR only to water
    const applyHdrToWater = (envMap) => {
      if (!envMap || !water) return;
      if (water.material.uniforms && water.material.uniforms.mirrorSampler) {
        water.material.uniforms.mirrorSampler.value = envMap;
        water.material.needsUpdate = true;
      }
    };

    new RGBELoader().load(
      "/field.hdr",
      (texture) => {
        hdrEnv = pmremGenerator.fromEquirectangular(texture).texture;
        texture.dispose();
        pmremGenerator.dispose();
        applyHdrToWater(hdrEnv);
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
            float mask = smoothstep(0.5, 0.0, dist);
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
    // ============================================...Emissive portals...===============================
    // One glowing panel inside each torii doorway. They share a material, so the gate
    // timelines tweening emissivePlaneRef's material light all three together.
    const emissiveColor = new THREE.Color(0x248dc2);
    const emissivePlaneMat = new THREE.MeshStandardMaterial({
      color: emissiveColor,
      emissive: emissiveColor,
      emissiveIntensity: 1.2,
      side: THREE.DoubleSide,
    });
    const createPortal = (x, width, height) => {
      const portal = new THREE.Mesh(
        new THREE.PlaneGeometry(width, height),
        emissivePlaneMat
      );
      portal.position.set(x, height / 2, GATE_Z - 0.1);
      scene.add(portal);
      return portal;
    };
    createPortal(DOORS[0].x, 3.45, 4.85);
    emissivePlaneRef.current = createPortal(DOORS[1].x, 4.3, 6.1);
    createPortal(DOORS[2].x, 3.45, 4.85);

    // Create lights BEFORE GUI
    const blueLight = new THREE.PointLight(0x248dc2, 1.6, 100, 2);
    blueLight.position.set(0, 5, 18);
    scene.add(blueLight);

    const sun = new THREE.DirectionalLight(0xffffff, 0.8);
    sun.position.set(5, 10, 5);
    scene.add(sun);

    // 3. ================================================CREATE THE GATES (three torii)===========================
    // A large vermilion torii flanked by two smaller ones, standing apart in the water
    // like the Hakone shrine gate. Each doorway is centered on its DOORS entry.
    const gateGroup = new THREE.Group();
    const vermilion = new THREE.MeshStandardMaterial({
      color: 0xd8321e,
      emissive: 0x5a0d04,
      emissiveIntensity: 0.35,
      roughness: 0.55,
      metalness: 0.05,
    });
    const lacquerBlack = new THREE.MeshStandardMaterial({
      color: 0x15110f,
      roughness: 0.35,
      metalness: 0.2,
    });

    // Kasagi: the black top lintel whose ends sweep upward.
    const createKasagi = (length, thickness, depth, lift) => {
      const half = length / 2;
      const shape = new THREE.Shape();
      shape.moveTo(-half, lift);
      shape.quadraticCurveTo(0, -lift * 0.35, half, lift);
      shape.lineTo(half, lift + thickness);
      shape.quadraticCurveTo(0, thickness - lift * 0.35, -half, lift + thickness);
      shape.closePath();
      const geometry = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.04,
        bevelSegments: 2,
        curveSegments: 24,
      });
      geometry.translate(0, 0, -depth / 2);
      return new THREE.Mesh(geometry, lacquerBlack);
    };

    const createTorii = (centerX, halfSpan, height, withStrut) => {
      const s = height / 7.6; // proportions are authored for the main gate
      const torii = new THREE.Group();
      torii.position.x = centerX;

      [-1, 1].forEach((side) => {
        const pillar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.26 * s, 0.32 * s, height, 24),
          vermilion
        );
        pillar.position.set(side * halfSpan, height / 2, 0);
        pillar.rotation.z = side * 0.02; // slight inward lean (uchikorobi)
        const base = new THREE.Mesh(
          new THREE.CylinderGeometry(0.37 * s, 0.4 * s, 0.7 * s, 24),
          lacquerBlack
        );
        base.position.set(side * halfSpan, 0.3 * s, 0);
        torii.add(pillar, base);
      });

      const nukiY = height * 0.82;
      const nuki = new THREE.Mesh(
        new THREE.BoxGeometry(halfSpan * 2 + 2.2 * s, 0.42 * s, 0.32 * s),
        vermilion
      );
      nuki.position.y = nukiY;

      const shimaki = new THREE.Mesh(
        new THREE.BoxGeometry(halfSpan * 2 + 2.6 * s, 0.46 * s, 0.5 * s),
        vermilion
      );
      shimaki.position.y = height + 0.2 * s;

      const kasagi = createKasagi(halfSpan * 2 + 4.2 * s, 0.36 * s, 0.7 * s, 0.5 * s);
      kasagi.position.y = height + 0.38 * s;
      torii.add(nuki, shimaki, kasagi);

      if (withStrut) {
        // Gakuzuka: the short center post between the two crossbeams.
        const strut = new THREE.Mesh(
          new THREE.BoxGeometry(0.45 * s, height + 0.2 * s - nukiY, 0.26 * s),
          vermilion
        );
        strut.position.y = (nukiY + height + 0.2 * s) / 2;
        torii.add(strut);
      }
      return torii;
    };

    gateGroup.add(
      createTorii(DOORS[0].x, 2, 6, true),
      createTorii(DOORS[1].x, 2.5, 7.6, true),
      createTorii(DOORS[2].x, 2, 6, true)
    );

    // Stone causeway leading across the water to the main gate.
    const stoneMaterial = new THREE.MeshStandardMaterial({
      color: 0x8a8378,
      roughness: 0.9,
    });
    DOORS.forEach((door, d) => {
      const slabs = d === 1 ? 7 : 5;
      for (let i = 0; i < slabs; i++) {
        const slab = new THREE.Mesh(
          new THREE.BoxGeometry((d === 1 ? 2.3 : 1.9) - i * 0.04, 0.22, 1.55),
          stoneMaterial
        );
        slab.position.set(
          door.x + Math.sin(i * 2.1 + d) * 0.06,
          0.08,
          1.4 + i * 1.62
        );
        slab.rotation.y = Math.sin(i * 1.7 + d) * 0.03;
        gateGroup.add(slab);
      }
    });

    // Warm key light so the vermilion reads against the blue night.
    const gateLight = new THREE.PointLight(0xff7a45, 1.4, 30, 2);
    gateLight.position.set(0, 6, 26);
    scene.add(gateLight);

    gateGroup.position.set(0, 0, GATE_Z);
    scene.add(gateGroup);
    // 5b. ============================================ MOUSE PARALLAX ===================================
    // While the gates sit idle, the camera orbits a few degrees around a pivot at the gate's
    // depth. The gates (and the HTML dots over them) stay put on screen while the water,
    // glow and stars slide behind them for depth. The orbit is applied only for the render
    // and undone right after, so the GSAP gate timelines keep full control of the camera.
    const PARALLAX_PIVOT = new THREE.Vector3(0, 4, 20);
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

      // Pin each HTML entry dot to the center of its doorway on screen.
      camera.updateMatrixWorld();
      DOORS.forEach((door, i) => {
        const dot = document.getElementById(`gate-dot-${i}`);
        if (!dot) return;
        doorScreen.set(door.x, door.y, GATE_Z).project(camera);
        const x = ((doorScreen.x + 1) / 2) * mount.clientWidth;
        const y = ((1 - doorScreen.y) / 2) * mount.clientHeight;
        dot.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
      });

      composer.render();
      camera.position.copy(parallaxSavedPosition);
      camera.quaternion.copy(parallaxSavedQuat);
    };
    animate();

    if (introPlayed) {
      gsap.set(cameraRef.current.position, {
        x: 0,
        y: 2.2,
        z: 50,
      });
    }
    const handleResize = () => {
      camera.aspect = mount.clientWidth / mount.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(mount.clientWidth, mount.clientHeight);
      composer.setSize(mount.clientWidth, mount.clientHeight);
    };
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("pointermove", handleParallaxMove);
      document.removeEventListener("mouseleave", resetParallax);
      cancelAnimationFrame(rafId);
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
    if (!cameraRef.current || !emissivePlaneRef.current) return;
    const introTl = gsap.timeline({
      defaults: { ease: "power3.inOut" },
      onComplete: () => {
        gsap.set(cameraRef.current.position, {
          x: 0,
          y: 2.2,
          z: 50,
        });

        gsap.set(emissivePlaneRef.current.material, {
          emissiveIntensity: 1.5,
        });
        setIntroAnimation(true);
        setIntroPlayed(true);
        gateTlRef.current?.progress(0).pause();
        console.log("after intorPlay", introPlayed);
      },
    });
    introTl.fromTo(
      emissivePlaneRef.current.material,
      { emissiveIntensity: 0.7 },
      {
        emissiveIntensity: 1.5,
        duration: 3.7,
        ease: "power2.inOut",
      },
      "+=1"
    );

    introTl.to(
      cameraRef.current.position,
      {
        x: 0,
        y: 2.2,
        z: 50,
        duration: 3,
      },
      "=>"
    );
  }, [introPlayed, loaderDone, setIntroAnimation, setIntroPlayed]);
  // Camera glides up to the doorway until its glowing portal fills the screen,
  // turning to look straight through it. Reversing the timeline flies back out.
  const flyThroughDoor = (tl, door) => {
    tl.fromTo(
      cameraRef.current.position,
      { x: 0, y: 2.2, z: 50 },
      { x: door.x, y: door.y, z: GATE_Z + 0.4, immediateRender: false },
      "<"
    );
    tl.fromTo(
      controlsRef.current.target,
      { x: 0, y: 0, z: 0 },
      { x: door.x, y: door.y, z: 0, immediateRender: false },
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
      emissivePlaneRef.current.material,
      { emissiveIntensity: 1.5 },
      {
        emissiveIntensity: 1.9,
        ease: "power3.inOut",
        onUpdate: () => emissivePlaneRef.current.material.color.set(0x248dc2),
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
      emissivePlaneRef.current.material,
      { emissiveIntensity: 1.5 },
      {
        emissiveIntensity: 1.9,
        ease: "power3.inOut",
        onUpdate: () => emissivePlaneRef.current.material.color.set(0x248dc2),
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
      emissivePlaneRef.current.material,
      { emissiveIntensity: 1.5 },
      {
        emissiveIntensity: 1.9,
        ease: "power3.inOut",
        onUpdate: () => emissivePlaneRef.current.material.color.set(0x248dc2),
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
