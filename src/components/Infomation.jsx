import React, { useEffect, useRef, useState } from "react";
import useIntroAnimation from "../utils/store.js";
import { useNavigate } from "react-router-dom";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

const Infomation = () => {
  const { setReverseGateThree, setEnterGateThree, setDotClick, setIntroAnimation } =
    useIntroAnimation();
  const navigate = useNavigate();
  const mountRef = useRef(null);
  const sceneRef = useRef(null);
  const cameraRef = useRef(null);
  const rendererRef = useRef(null);
  const fragmentsRef = useRef([]);
  const originalPositionsRef = useRef([]);
  const originalRotationsRef = useRef([]);
  const mouseRef = useRef({ x: 0, y: 0 });
  const raycasterRef = useRef(new THREE.Raycaster());
  const isHoveringRef = useRef(false);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    if (!mountRef.current) return;

    const mount = mountRef.current;

    // Scene setup
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0a0a);
    sceneRef.current = scene;

    // Camera
    const camera = new THREE.PerspectiveCamera(
      45,
      window.innerWidth / window.innerHeight,
      0.1,
      1000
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
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
    scene.add(ambientLight);

    const spotLight = new THREE.SpotLight(0xffd700, 2);
    spotLight.position.set(0, 20, 30);
    spotLight.castShadow = true;
    scene.add(spotLight);

    const pointLight1 = new THREE.PointLight(0xffaa00, 1, 100);
    pointLight1.position.set(-20, 10, 20);
    scene.add(pointLight1);

    const pointLight2 = new THREE.PointLight(0xffaa00, 1, 100);
    pointLight2.position.set(20, 10, 20);
    scene.add(pointLight2);

    // Load GLB file with cell fracture
    const loader = new GLTFLoader();
    loader.load(
      "/fullstack.glb",
      (gltf) => {
        const model = gltf.scene;
        
        // Process all fragments
        const fragments = [];
        const originalPositions = [];
        const originalRotations = [];

        model.traverse((child) => {
          if (child.isMesh) {
            // Golden material for fragments
            const goldenMaterial = new THREE.MeshPhysicalMaterial({
              color: 0xffd700,
              metalness: 0.9,
              roughness: 0.15,
              emissive: 0xffaa00,
              emissiveIntensity: 0.3,
              clearcoat: 1,
              clearcoatRoughness: 0.05,
            });

            child.material = goldenMaterial;
            child.castShadow = true;
            child.receiveShadow = true;

            // Store original transform
            originalPositions.push(child.position.clone());
            originalRotations.push(child.rotation.clone());

            // Add random velocity data
            child.userData = {
              velocity: new THREE.Vector3(
                (Math.random() - 0.5) * 10,
                (Math.random() - 0.5) * 10,
                (Math.random() - 0.5) * 10
              ),
              rotationSpeed: new THREE.Vector3(
                (Math.random() - 0.5) * 2,
                (Math.random() - 0.5) * 2,
                (Math.random() - 0.5) * 2
              ),
              randomness: Math.random(),
            };

            fragments.push(child);
          }
        });

        // Center the model
        const box = new THREE.Box3().setFromObject(model);
        const center = box.getCenter(new THREE.Vector3());
        model.position.sub(center);

        scene.add(model);
        fragmentsRef.current = fragments;
        originalPositionsRef.current = originalPositions;
        originalRotationsRef.current = originalRotations;

        setIsLoaded(true);
      },
      undefined,
      (error) => {
        console.error("Error loading GLB:", error);
      }
    );

    // Mouse move handler
    const handleMouseMove = (event) => {
      const rect = renderer.domElement.getBoundingClientRect();
      mouseRef.current.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      mouseRef.current.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

      // Check if hovering over text area
      raycasterRef.current.setFromCamera(mouseRef.current, camera);
      const intersects = raycasterRef.current.intersectObjects(
        fragmentsRef.current,
        false
      );
      
      isHoveringRef.current = intersects.length > 0;
    };

    renderer.domElement.addEventListener("mousemove", handleMouseMove);

    // Animation loop
    let animationId;
    const clock = new THREE.Clock();

    const animate = () => {
      animationId = requestAnimationFrame(animate);
      const delta = clock.getDelta();
      const time = clock.getElapsedTime();

      // Animate fragments
      if (fragmentsRef.current.length > 0) {
        fragmentsRef.current.forEach((fragment, i) => {
          const origPos = originalPositionsRef.current[i];
          const origRot = originalRotationsRef.current[i];

          if (isHoveringRef.current) {
            // DISTORTION: Move fragments away from original position
            const explodeSpeed = 3;
            const distance = 5 + fragment.userData.randomness * 10;
            
            // Calculate target position (exploded)
            const targetX = origPos.x + fragment.userData.velocity.x * distance * 0.3;
            const targetY = origPos.y + fragment.userData.velocity.y * distance * 0.3;
            const targetZ = origPos.z + fragment.userData.velocity.z * distance * 0.5 + 5;

            // Smoothly move to exploded position
            fragment.position.x += (targetX - fragment.position.x) * explodeSpeed * delta;
            fragment.position.y += (targetY - fragment.position.y) * explodeSpeed * delta;
            fragment.position.z += (targetZ - fragment.position.z) * explodeSpeed * delta;

            // Rotate while exploding
            fragment.rotation.x += fragment.userData.rotationSpeed.x * delta;
            fragment.rotation.y += fragment.userData.rotationSpeed.y * delta;
            fragment.rotation.z += fragment.userData.rotationSpeed.z * delta;

            // Increase glow on hover
            fragment.material.emissiveIntensity = 0.6;
          } else {
            // RETURN: Smoothly return to original position
            const returnSpeed = 2;
            
            // Add subtle floating animation
            const floatX = Math.sin(time * 1.5 + origPos.y * 0.1) * 0.2;
            const floatY = Math.cos(time * 1.2 + origPos.x * 0.1) * 0.2;
            const floatZ = Math.sin(time * 2 + fragment.userData.randomness * 10) * 0.1;

            fragment.position.x += (origPos.x + floatX - fragment.position.x) * returnSpeed * delta;
            fragment.position.y += (origPos.y + floatY - fragment.position.y) * returnSpeed * delta;
            fragment.position.z += (origPos.z + floatZ - fragment.position.z) * returnSpeed * delta;

            // Return to original rotation
            fragment.rotation.x += (origRot.x - fragment.rotation.x) * returnSpeed * delta;
            fragment.rotation.y += (origRot.y - fragment.rotation.y) * returnSpeed * delta;
            fragment.rotation.z += (origRot.z - fragment.rotation.z) * returnSpeed * delta;

            // Normal glow
            fragment.material.emissiveIntensity = 0.3 + Math.sin(time * 2 + i) * 0.1;
          }
        });
      }

      renderer.render(scene, camera);
    };

    animate();

    // Resize handler
    const handleResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };

    window.addEventListener("resize", handleResize);

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener("resize", handleResize);
      renderer.domElement.removeEventListener("mousemove", handleMouseMove);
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
          <svg className="w-5 h-5 group-hover:-translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          <span>Back</span>
        </button>
      </div>

      {/* 3D Canvas */}
      <div
        ref={mountRef}
        className="h-full w-full cursor-pointer"
        style={{ background: "linear-gradient(to bottom, #0a0a0a, #1a1a2e)" }}
      >
        {!isLoaded && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-white/50 text-lg animate-pulse">Loading...</div>
          </div>
        )}
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 text-white/30 text-sm pointer-events-none">
          Hover over text to see distortion effect
        </div>
      </div>
    </div>
  );
};

export default Infomation;
