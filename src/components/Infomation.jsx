import React, { useEffect, useRef, useState } from "react";
import useIntroAnimation from "../utils/store.js";
import { useNavigate } from "react-router-dom";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { SKILLS } from "../data/skills.js";
import { createSkillBalloons } from "./info/skillBalloons.js";
import "./info/skillBalloons.css";

const color = (hex) => new THREE.Color(hex);

// How many letter tops hold balloon strings (each holds a small bunch).
const ANCHOR_COUNT = 11;

// Look (shell material, lights, background) + hover motion.
// motion() writes a WORLD-space offset (x right, y up, z toward camera) into `out`
// and local Euler offsets into `rot`; everything scales with `c.inf` (0..1).
const EFFECT = {
  spring: { stiffness: 28, damping: 8 },
  rates: { push: 4.5, ret: 0.9 },
  radius: 1,
  style: {
    // Molten palette.
    color: color(0xffb020), metalness: 0.75, roughness: 0.16, emissive: color(0xff4800),
    emissiveIntensity: 0.6, clearcoat: 1, iridescence: 0,
    ambient: 0.3, spot: color(0xffb347), spotI: 2.4, fillA: color(0xff6a00), fillAI: 1.6,
    fillB: color(0xff3d00), fillBI: 1.2, bg: color(0x0d0705),
  },
  motion: (out, rot, c) => {
    const swirl = Math.sin(c.seed * 1.37) * 0.35;
    const dx = c.dir.x - c.dir.y * swirl;
    const dy = c.dir.y + c.dir.x * swirl;
    const spread = 0.85 + (Math.sin(c.seed * 2.17) + 1) * 0.1;
    const wx = Math.sin(c.time * 0.7 + c.seed) * 0.6 + Math.sin(c.time * 1.3 + c.seed * 2.1) * 0.4;
    const wy = Math.cos(c.time * 0.6 + c.seed * 1.7) * 0.6 + Math.sin(c.time * 1.1 + c.seed * 0.9) * 0.4;
    out.set(
      (dx * 0.15 * spread + wx * 0.022) * c.W * c.inf,
      (dy * 0.15 * spread + wy * 0.022) * c.H * c.inf,
      (1.3 + Math.sin(c.time * 0.9 + c.seed * 0.5) * 0.5) * c.inf,
    );
    rot.set(
      (Math.sin(c.seed) * 0.42 + Math.sin(c.time * 0.8 + c.seed) * 0.18) * c.inf,
      (Math.cos(c.seed * 1.7) * 0.38 + Math.cos(c.time * 0.7 + c.seed * 1.3) * 0.18) * c.inf,
      (Math.sin(c.seed * 0.7) * 0.32 + Math.sin(c.time * 0.6 + c.seed * 0.4) * 0.18) * c.inf,
    );
  },
};

const Infomation = () => {
  const {
    setReverseGateThree,
    setEnterGateThree,
    setDotClick,
    setIntroAnimation,
  } = useIntroAnimation();
  const navigate = useNavigate();
  const mountRef = useRef(null);
  const sceneRef = useRef(null);
  const cameraRef = useRef(null);
  const rendererRef = useRef(null);
  const modelRef = useRef(null);
  const balloonsRef = useRef(null);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    if (!mountRef.current) return;

    const mount = mountRef.current;
    const initialStyle = EFFECT.style;

    // Scene setup
    const scene = new THREE.Scene();
    scene.background = initialStyle.bg.clone();
    sceneRef.current = scene;

    // Camera
    const camera = new THREE.PerspectiveCamera(
      45,
      window.innerWidth / window.innerHeight,
      0.1,
      1000,
    );
    camera.position.set(0, 0, 30);
    cameraRef.current = camera;

    // Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, initialStyle.ambient);
    scene.add(ambientLight);

    const spotLight = new THREE.SpotLight(initialStyle.spot, initialStyle.spotI);
    spotLight.position.set(0, 20, 30);
    spotLight.castShadow = true;
    scene.add(spotLight);

    const pointLight1 = new THREE.PointLight(initialStyle.fillA, initialStyle.fillAI, 100);
    pointLight1.position.set(-20, 10, 20);
    scene.add(pointLight1);

    const pointLight2 = new THREE.PointLight(initialStyle.fillB, initialStyle.fillBI, 100);
    pointLight2.position.set(20, 10, 20);
    scene.add(pointLight2);

    const goldMaterial = new THREE.MeshPhysicalMaterial({
      color: initialStyle.color,
      metalness: initialStyle.metalness,
      roughness: initialStyle.roughness,
      emissive: initialStyle.emissive,
      emissiveIntensity: initialStyle.emissiveIntensity,
      clearcoat: initialStyle.clearcoat,
      clearcoatRoughness: 0.12,
      iridescence: initialStyle.iridescence,
      // Both layers share identical bounds; pull the gold shell forward in the
      // depth test so it fully covers the inner text at rest (no z-fighting).
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
    });
    const innerMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 0,
      roughness: 0.3,
      emissive: 0xffffff,
      emissiveIntensity: 0.55,
      clearcoat: 0.7,
      clearcoatRoughness: 0.12,
    });

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    // Cursor is projected onto the text plane, so gaps between letters/lines
    // never drop the hover (that drop was the cause of the jumps).
    const hoverPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    const rawHoverPoint = new THREE.Vector3();
    const hoverPoint = new THREE.Vector3();
    const awayDirection = new THREE.Vector3();
    const worldOffset = new THREE.Vector3();
    const rotationOffset = new THREE.Vector3();
    const targetPosition = new THREE.Vector3();
    const springForce = new THREE.Vector3();
    const inverseModelQuaternion = new THREE.Quaternion();
    const motionContext = { rel: new THREE.Vector3() };
    const fragments = [];
    const clock = new THREE.Clock();
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Balloon strings hang from the tops of the highest fragments, spread
    // evenly across the word; projected to screen px every frame.
    let anchorFragments = [];
    const anchors = [];
    const anchorBox = new THREE.Box3();
    const anchorPoint = new THREE.Vector3();
    const balloons = createSkillBalloons(balloonsRef.current, SKILLS, {
      reduced: reducedMotion,
    });

    const pickAnchors = (model) => {
      const box = new THREE.Box3().setFromObject(model);
      const topBand = box.max.y - (box.max.y - box.min.y) * 0.3;
      const tops = fragments
        .map((f) => ({ f, b: new THREE.Box3().setFromObject(f) }))
        .filter(({ b }) => b.max.y >= topBand)
        .sort((a, b) => a.b.getCenter(anchorPoint).x - b.b.getCenter(anchorPoint).x);
      const count = Math.min(ANCHOR_COUNT, tops.length);
      anchorFragments = Array.from(
        { length: count },
        (_, i) => tops[Math.round(((i + 0.5) / count) * (tops.length - 1))].f,
      );
      anchors.length = 0;
      anchorFragments.forEach(() => anchors.push({ x: 0, y: 0 }));
    };

    const updateAnchors = () => {
      anchorFragments.forEach((f, i) => {
        anchorBox.setFromObject(f);
        anchorBox.getCenter(anchorPoint);
        anchorPoint.y = anchorBox.max.y;
        anchorPoint.project(camera);
        anchors[i].x = (anchorPoint.x * 0.5 + 0.5) * window.innerWidth;
        anchors[i].y = (-anchorPoint.y * 0.5 + 0.5) * window.innerHeight;
      });
    };
    let pointerInside = false;
    let hoverStrength = 0;
    let hoverRadius = 1;
    let viewportWorldWidth = 1;
    let viewportWorldHeight = 1;

    const fitModelToViewport = (model) => {
      model.position.set(0, 0, 0);
      model.scale.setScalar(1);
      model.rotation.x = Math.PI / 2;
      model.updateMatrixWorld(true);

      const box = new THREE.Box3().setFromObject(model);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      const viewHeight =
        2 *
        Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) *
        camera.position.z;
      const viewWidth = viewHeight * camera.aspect;
      viewportWorldWidth = viewWidth;
      viewportWorldHeight = viewHeight;
      const scale = Math.min(
        (viewWidth * 0.5) / size.x,
        (viewHeight * 0.25) / size.y,
      );
      hoverRadius = Math.min(viewWidth, viewHeight) * 0.24;

      model.scale.setScalar(scale);
      model.position.set(
        -center.x * scale,
        // Sit the text near the bottom edge with an 8% margin.
        -center.y * scale - viewHeight * 0.42 + (size.y * scale) / 2,
        -center.z * scale,
      );
      model.updateMatrixWorld(true);
    };

    // Load the text model.
    const loader = new GLTFLoader();
    loader.load(
      "/fullstack.glb",
      (gltf) => {
        const model = gltf.scene;

        model.traverse((child) => {
          if (child.isMesh) {
            const isInnerLayer = child.name === "Text";
            child.material = isInnerLayer ? innerMaterial : goldMaterial;
            child.castShadow = true;
            child.receiveShadow = !isInnerLayer;

            if (isInnerLayer) return;

            child.geometry.computeBoundingBox();
            child.userData.hoverBasePosition = child.position.clone();
            child.userData.hoverBaseRotation = child.rotation.clone();
            child.userData.hoverCenter = child.geometry.boundingBox.getCenter(
              new THREE.Vector3(),
            );
            const seed = fragments.length * 2.399963;
            const rand = Math.sin(seed * 12.9898) * 43758.5453;
            child.userData.hoverSeed = seed;
            child.userData.hoverRand = rand - Math.floor(rand);
            child.userData.hoverInfluence = 0;
            child.userData.hoverVelocity = new THREE.Vector3();
            // World-space push heading (xy), smoothed per fragment.
            child.userData.hoverDirection = new THREE.Vector3(
              Math.cos(seed),
              Math.sin(seed),
              0,
            );
            fragments.push(child);
          }
        });

        fitModelToViewport(model);
        scene.add(model);
        modelRef.current = model;
        scene.updateMatrixWorld(true);

        fragments.forEach((fragment) => {
          fragment.userData.hoverCenter.applyMatrix4(fragment.matrixWorld);
        });
        pickAnchors(model);

        setIsLoaded(true);
      },
      undefined,
      (error) => {
        console.error("Error loading GLB:", error);
      },
    );

    const handlePointerMove = (event) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      if (raycaster.ray.intersectPlane(hoverPlane, rawHoverPoint)) {
        // Fresh entry: start the smoothed point at the cursor instead of sliding in from far away.
        if (hoverStrength < 0.01) hoverPoint.copy(rawHoverPoint);
        pointerInside = true;
      }
    };

    const clearHoverPoint = () => {
      pointerInside = false;
    };

    renderer.domElement.addEventListener("pointermove", handlePointerMove);
    renderer.domElement.addEventListener("pointerleave", clearHoverPoint);

    let animationId;
    const animate = () => {
      animationId = requestAnimationFrame(animate);
      // Clamp so a background tab doesn't explode the spring on return.
      const delta = Math.min(clock.getDelta(), 1 / 30);
      const time = clock.elapsedTime;
      const active = EFFECT;
      const { stiffness, damping } = active.spring;

      hoverStrength +=
        ((pointerInside ? 1 : 0) - hoverStrength) *
        (1 - Math.exp(-(pointerInside ? 4 : 1.5) * delta));
      if (pointerInside) hoverPoint.lerp(rawHoverPoint, 1 - Math.exp(-8 * delta));

      if (modelRef.current) {
        inverseModelQuaternion.copy(modelRef.current.quaternion).invert();
      }
      const modelScale = modelRef.current?.scale.x ?? 1;
      const radius = hoverRadius * active.radius;
      const rotationBlend = 1 - Math.exp(-6 * delta);

      const c = motionContext;
      c.time = time;
      c.W = viewportWorldWidth;
      c.H = viewportWorldHeight;
      c.R = radius;

      fragments.forEach((fragment) => {
        const data = fragment.userData;

        c.rel.copy(data.hoverCenter).sub(hoverPoint);
        c.rel.z = 0;
        const distance = c.rel.length();
        const falloff = Math.max(0, 1 - distance / radius);
        const targetInfluence = falloff * falloff * (3 - 2 * falloff) * hoverStrength;
        const rate =
          targetInfluence > data.hoverInfluence ? active.rates.push : active.rates.ret;
        data.hoverInfluence +=
          (targetInfluence - data.hoverInfluence) * (1 - Math.exp(-rate * delta));

        // Only steer while the cursor is near; returning pieces keep their heading.
        if (targetInfluence > 0.001) {
          if (distance < 0.01) {
            awayDirection.set(Math.cos(data.hoverSeed), Math.sin(data.hoverSeed), 0);
          } else {
            awayDirection.copy(c.rel).divideScalar(distance);
          }
          // Unnormalized blend: a heading flip slides through center instead of snapping.
          data.hoverDirection.lerp(awayDirection, 1 - Math.exp(-3 * delta));
        }

        c.dir = data.hoverDirection;
        c.dist = distance;
        c.inf = data.hoverInfluence;
        c.seed = data.hoverSeed;
        c.rand = data.hoverRand;
        active.motion(worldOffset, rotationOffset, c);

        // World offset -> model-local space.
        worldOffset.applyQuaternion(inverseModelQuaternion).divideScalar(modelScale);
        targetPosition.copy(data.hoverBasePosition).add(worldOffset);

        const velocity = data.hoverVelocity;
        springForce
          .copy(targetPosition)
          .sub(fragment.position)
          .multiplyScalar(stiffness)
          .addScaledVector(velocity, -damping);
        velocity.addScaledVector(springForce, delta);
        fragment.position.addScaledVector(velocity, delta);

        const baseRotation = data.hoverBaseRotation;
        fragment.rotation.x +=
          (baseRotation.x + rotationOffset.x - fragment.rotation.x) * rotationBlend;
        fragment.rotation.y +=
          (baseRotation.y + rotationOffset.y - fragment.rotation.y) * rotationBlend;
        fragment.rotation.z +=
          (baseRotation.z + rotationOffset.z - fragment.rotation.z) * rotationBlend;
      });

      renderer.render(scene, camera);

      if (anchorFragments.length) {
        updateAnchors();
        balloons.update(delta, anchors);
      }
    };

    animate();

    // Resize handler
    const handleResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
      if (modelRef.current) {
        fragments.forEach((fragment) => {
          fragment.position.copy(fragment.userData.hoverBasePosition);
          fragment.rotation.copy(fragment.userData.hoverBaseRotation);
          fragment.userData.hoverVelocity.set(0, 0, 0);
          fragment.userData.hoverInfluence = 0;
        });
        hoverStrength = 0;
        fitModelToViewport(modelRef.current);
        scene.updateMatrixWorld(true);
        fragments.forEach((fragment) => {
          fragment.userData.hoverCenter
            .copy(fragment.geometry.boundingBox.getCenter(new THREE.Vector3()))
            .applyMatrix4(fragment.matrixWorld);
        });
        pickAnchors(modelRef.current);
      }
      balloons.resize();
    };

    window.addEventListener("resize", handleResize);

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener("resize", handleResize);
      renderer.domElement.removeEventListener("pointermove", handlePointerMove);
      renderer.domElement.removeEventListener("pointerleave", clearHoverPoint);
      balloons.dispose();
      renderer.dispose();
      if (mount.contains(renderer.domElement)) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="h-screen w-screen bg-[#0a0a0a] relative overflow-hidden">
      {/* Back button */}
      <div className="absolute top-6 left-6 z-20">
        <button
          className="group flex items-center gap-3 px-6 py-3 bg-white/10 hover:bg-white/20 text-white rounded-xl border border-white/20 transition-all duration-300 backdrop-blur-sm"
          onClick={() => {
            setReverseGateThree(true);
            setEnterGateThree(false);
            setDotClick(false);
            setIntroAnimation(true);
            navigate("/");
          }}
        >
          <svg
            className="w-5 h-5 group-hover:-translate-x-1 transition-transform"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M10 19l-7-7m0 0l7-7m-7 7h18"
            />
          </svg>
          <span>Back</span>
        </button>
      </div>

      {/* Skill balloons tied to the model (decorative; list below for screen readers) */}
      <div ref={balloonsRef} className="sb-root" />
      <ul className="sb-sr" aria-label="Tools I work with">
        {SKILLS.map((s) => (
          <li key={s.name}>{s.name}</li>
        ))}
      </ul>

      {/* 3D Canvas */}
      <div
        ref={mountRef}
        className="h-full w-full"
        style={{ background: "linear-gradient(to bottom, #0a0a0a, #1a1a2e)" }}
      >
        {!isLoaded && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-white/50 text-lg animate-pulse">
              Loading...
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Infomation;
