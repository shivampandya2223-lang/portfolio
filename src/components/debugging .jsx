// // DEBUG GUI - COMPREHENSIVE CONTROLS
// // Camera folder
// const cameraFolder = gui.addFolder("Camera");
// cameraFolder.add(camera.position, "x", -50, 50, 0.1).name("Position X");
// cameraFolder.add(camera.position, "y", -50, 50, 0.1).name("Position Y");
// cameraFolder.add(camera.position, "z", -50, 50, 0.1).name("Position Z");
// cameraFolder
//   .add(camera, "fov", 10, 120, 1)
//   .name("FOV")
//   .onChange(() => {
//     camera.updateProjectionMatrix();
//   });

// // Emissive Plane folder
// const emissiveFolder = gui.addFolder("Emissive Plane");
// emissiveFolder
//   .add(emissivePlane.position, "x", -20, 20, 0.1)
//   .name("Position X");
// emissiveFolder
//   .add(emissivePlane.position, "y", -20, 20, 0.1)
//   .name("Position Y");
// emissiveFolder.add(emissivePlane.position, "z", -20, 5, 0.1).name("Position Z");
// emissiveFolder
//   .addColor({ color: "#001f7a" }, "color")
//   .name("Color")
//   .onChange((val) => {
//     emissivePlaneMat.color.set(val);
//     emissivePlaneMat.emissive.set(val);
//   });
// emissiveFolder
//   .add(emissivePlaneMat, "emissiveIntensity", 0, 100, 0.1)
//   .name("Emissive Intensity");

// // Blue Light folder
// const blueLightFolder = gui.addFolder("Blue Light");
// blueLightFolder.add(blueLight.position, "x", -50, 50, 0.1).name("Position X");
// blueLightFolder.add(blueLight.position, "y", -50, 50, 0.1).name("Position Y");
// blueLightFolder.add(blueLight.position, "z", -50, 50, 0.1).name("Position Z");
// blueLightFolder.add(blueLight, "intensity", 0, 5, 0.1).name("Intensity");
// blueLightFolder.add(blueLight, "distance", 10, 500, 10).name("Distance");
// blueLightFolder.add(blueLight, "decay", 0, 5, 0.1).name("Decay");

// // Sun Light folder
// const sunFolder = gui.addFolder("Sun Light");
// sunFolder.add(sun.position, "x", -50, 50, 0.1).name("Position X");
// sunFolder.add(sun.position, "y", -50, 50, 0.1).name("Position Y");
// sunFolder.add(sun.position, "z", -50, 50, 0.1).name("Position Z");
// sunFolder.add(sun, "intensity", 0, 5, 0.1).name("Intensity");

// // Water folder
// const waterFolder = gui.addFolder("Water");
// waterFolder
//   .add(water.material.uniforms.distortionScale, "value", 0, 20, 0.1)
//   .name("Distortion Scale");
// waterFolder
//   .addColor({ sunColor: "#ffffff" }, "sunColor")
//   .name("Sun Color")
//   .onChange((val) => {
//     water.material.uniforms.sunColor.value.set(val);
//   });
// waterFolder
//   .addColor({ waterColor: "#001e0f" }, "waterColor")
//   .name("Water Color")
//   .onChange((val) => {
//     water.material.uniforms.waterColor.value.set(val);
//   });
// waterFolder.add(water.position, "z", -50, 100, 0.5).name("Position Z");

// // Bloom folder - Main Bloom
// const bloomFolder = gui.addFolder("Bloom - General");
// bloomFolder.add(bloomPass, "strength", 0, 3, 0.1).name("Strength");
// bloomFolder.add(bloomPass, "radius", 0, 2, 0.1).name("Radius");
// bloomFolder.add(bloomPass, "threshold", 0, 1, 0.01).name("Threshold");

// // Bloom folder - Emissive Bloom (dedicated to the emissive plane)
// const emissiveBloomFolder = gui.addFolder("Bloom - Emissive Plane");
// emissiveBloomFolder
//   .add(emissiveBloomPass, "strength", 0, 5, 0.1)
//   .name("Strength");
// emissiveBloomFolder.add(emissiveBloomPass, "radius", 0, 3, 0.1).name("Radius");
// emissiveBloomFolder
//   .add(emissiveBloomPass, "threshold", 0, 1, 0.01)
//   .name("Threshold");

// // Stars folder
// const starsFolder = gui.addFolder("Stars");
// starsFolder
//   .add(starsParams, "count", 100, 5000, 1)
//   .name("Count")
//   .onChange((v) => createStars(Math.floor(v), starsParams.spread));
// starsFolder
//   .add(starsParams, "size", 0.1, 10, 0.1)
//   .name("Size")
//   .onChange((v) => {
//     if (starsMaterial) starsMaterial.uniforms.uSize.value = v;
//   });
// starsFolder
//   .add(starsParams, "spread", 10, 500, 1)
//   .name("Spread")
//   .onChange((v) => createStars(starsParams.count, v));
// starsFolder.add(starsParams, "twinkleSpeed", 0.1, 5, 0.1).name("Twinkle Speed");
// starsFolder
//   .add(starsParams, "intensity", 0, 5, 0.1)
//   .name("Intensity")
//   .onChange((v) => {
//     if (starsMaterial) starsMaterial.uniforms.uIntensity.value = v;
//   });
// starsFolder
//   .add(starsParams, "rotationSpeed", 0, 3, 0.001)
//   .name("Rotation Speed (rad/s)");
// starsFolder.add(starsParams, "axis", ["x", "y", "z", "both"]).name("Axis");
// starsFolder.add(starsParams, "clockwise").name("Clockwise");
// starsFolder.add(starsParams, "orbit").name("Orbit Motion");
// starsFolder
//   .add(starsParams, "depth", -500, -10, 1)
//   .name("Base Depth")
//   .onChange(() => createStars(starsParams.count, starsParams.spread));
// starsFolder
//   .add(starsParams, "depthSpread", 0, 500, 1)
//   .name("Depth Spread")
//   .onChange(() => createStars(starsParams.count, starsParams.spread));
// starsFolder
//   .add(starsParams, "orbitIntensity", 0, 3, 0.01)
//   .name("Orbit Intensity");
// starsFolder
//   .add(starsParams, "verticalWobble", 0, 1, 0.01)
//   .name("Vertical Wobble");
// starsFolder
//   .add(starsParams, "visible")
//   .name("Visible")
//   .onChange((v) => {
//     if (starsPoints) starsPoints.visible = v;
//   });
//  const gateFolder = gui.addFolder("Gate Material");
//     gateFolder.addColor({ color: "#444444" }, "color").onChange((val) => {
//       gateMaterial.color.set(val);
//     });
//     gateFolder.add(gateMaterial, "metalness", 0, 1, 0.01).name("Metalness");
//     gateFolder.add(gateMaterial, "roughness", 0, 1, 0.01).name("Roughness");
//     gateFolder.add(gateMaterial, "wireframe").name("Show Wireframe");
//     gateFolder.open();
