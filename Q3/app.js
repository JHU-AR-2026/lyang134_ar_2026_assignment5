"use strict";

const actionNames = ["Smile", "Surprise", "Walk"];
const canvas = document.getElementById("scene");
const status = document.getElementById("status");
const arStatus = document.getElementById("ar-status");
const arButton = document.getElementById("enter-ar");
const previewButtons = document.querySelectorAll("[data-action]");

async function main() {
  const engine = new BABYLON.Engine(canvas, true);
  const scene = new BABYLON.Scene(engine);
  scene.useRightHandedSystem = true;
  const previewBackground = new BABYLON.Color4(0.09, 0.16, 0.20, 1);
  scene.clearColor = previewBackground;

  const preview = new BABYLON.ArcRotateCamera(
    "Preview", 1.33, 1.15, 2.0, new BABYLON.Vector3(0, 0.35, 0.10), scene,
  );
  preview.lowerRadiusLimit = 0.8;
  preview.upperRadiusLimit = 5;
  preview.attachControl(canvas, true);

  const light = new BABYLON.HemisphericLight(
    "Ambient", new BABYLON.Vector3(0.3, 1, 0.4), scene,
  );
  light.intensity = 1.15;

  const previewFloor = BABYLON.MeshBuilder.CreateGround(
    "Preview floor", { width: 5, height: 5 }, scene,
  );
  previewFloor.position.y = -0.005;
  const floorMaterial = new BABYLON.StandardMaterial("Floor", scene);
  floorMaterial.diffuseColor = new BABYLON.Color3(0.24, 0.34, 0.39);
  floorMaterial.specularColor = BABYLON.Color3.Black();
  previewFloor.material = floorMaterial;

  const robot = await loadRobot(scene);
  engine.runRenderLoop(() => scene.render());
  window.addEventListener("resize", () => engine.resize());

  for (const button of previewButtons) {
    button.disabled = false;
    button.addEventListener("click", () => robot.play(button.dataset.action));
  }
  status.textContent = "Ready · choose an action to preview.";

  await setUpAR(scene, robot, previewFloor, previewBackground);
}

async function importRobot(scene) {
  const options = { pluginOptions: { gltf: { animationStartMode: 0 } } };
  if (window.location.protocol !== "file:") {
    try {
      return await BABYLON.ImportMeshAsync("./robot_final.glb", scene, options);
    } catch (error) {
      console.warn("GLB request failed. Trying the offline model.", error);
    }
  }

  // A classic script can load alongside index.html even when file URLs block GLB requests.
  await new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "./robot_model.js";
    script.onload = resolve;
    script.onerror = () => reject(new Error("Keep robot_model.js beside index.html."));
    document.head.appendChild(script);
  });
  const bytes = Uint8Array.from(atob(window.Q3_ROBOT_GLB), (character) => character.charCodeAt(0));
  return BABYLON.ImportMeshAsync(bytes, scene, { ...options, pluginExtension: ".glb" });
}

async function loadRobot(scene) {
  const asset = await importRobot(scene);
  const clips = new Map(asset.animationGroups.map((clip) => [clip.name, clip]));
  const missing = actionNames.filter((name) => !clips.has(name));
  if (missing.length) {
    throw new Error(`Missing GLB clips: ${missing.join(", ")}.`);
  }

  const anchor = new BABYLON.TransformNode("Robot placement", scene);
  const model = asset.meshes[0];
  model.parent = anchor;
  const bounds = model.getHierarchyBoundingVectors(true);
  const scale = 0.65 / (bounds.max.y - bounds.min.y);
  model.scaling.scaleInPlace(scale);
  model.position.y -= bounds.min.y * scale;

  const mouth = asset.meshes.find((mesh) => mesh.name === "Mouth");
  const morphs = mouth?.morphTargetManager;
  const walk = clips.get("Walk");
  let active = null;

  function stop() {
    active?.stop(true);
    active = null;
    for (let i = 0; i < (morphs?.numTargets ?? 0); i += 1) {
      morphs.getTarget(i).influence = 0;
    }
  }

  function resetPose() {
    stop();
    walk.start(false);
    walk.goToFrame(walk.from);
    walk.stop(true);
  }

  function play(name) {
    stop();
    active = clips.get(name);
    active.start(false);
    status.textContent = `Playing ${name}`;
  }

  return { anchor, play, resetPose };
}

async function setUpAR(scene, robot, floor, previewBackground) {
  try {
    if (!navigator.xr || !await navigator.xr.isSessionSupported("immersive-ar")) {
      arStatus.textContent = "For simulated AR, open http://localhost:8000 and enable the Immersive Web Emulator.";
      return;
    }

    const xr = await BABYLON.WebXRExperienceHelper.CreateAsync(scene);
    let next = 0;

    xr.sessionManager.onXRSessionInit.add((session) => {
      next = 0;
      robot.resetPose();
      robot.anchor.setEnabled(false);
      floor.setEnabled(false);
      scene.clearColor = new BABYLON.Color4(0, 0, 0, 0);

      // A completed primary action is the trigger press and release on Quest.
      session.addEventListener("select", (event) => {
        const source = event.inputSource;
        if (source.handedness !== "right" || source.targetRayMode !== "tracked-pointer") {
          return;
        }
        if (!robot.anchor.isEnabled()) {
          placeInFrontOfCamera(robot.anchor, xr.camera);
          robot.anchor.setEnabled(true);
        }
        robot.play(actionNames[next]);
        next = (next + 1) % actionNames.length;
      });

      session.addEventListener("end", () => {
        robot.resetPose();
        robot.anchor.position.set(0, 0, 0);
        robot.anchor.rotation.y = 0;
        robot.anchor.setEnabled(true);
        floor.setEnabled(true);
        scene.clearColor = previewBackground;
        arButton.disabled = false;
        status.textContent = "Ready · choose an action to preview.";
      }, { once: true });
    });

    arButton.disabled = false;
    arButton.addEventListener("click", async () => {
      arButton.disabled = true;
      try {
        await xr.enterXRAsync("immersive-ar", "local-floor");
      } catch (error) {
        arStatus.textContent = `Could not start AR. ${error.message}`;
        arButton.disabled = false;
      }
    });
  } catch (error) {
    arStatus.textContent = `WebXR setup failed. ${error.message}`;
  }
}

function placeInFrontOfCamera(anchor, camera) {
  const direction = camera.getForwardRay().direction.clone();
  direction.y = 0;
  if (direction.lengthSquared() < 0.0001) {
    direction.set(0, 0, -1);
  }
  direction.normalize();
  anchor.position.set(
    camera.position.x + 1.45 * direction.x,
    0,
    camera.position.z + 1.45 * direction.z,
  );
  // The exported robot faces local +Z. Point it back toward the viewer.
  anchor.rotation.y = Math.atan2(-direction.x, -direction.z);
}

main().catch((error) => {
  console.error(error);
  status.textContent = `Could not load the robot. ${error.message}`;
});
