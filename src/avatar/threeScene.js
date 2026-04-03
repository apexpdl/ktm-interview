const THREE_URL = "https://esm.sh/three@0.164.1";
const GLTF_LOADER_URL =
  "https://esm.sh/three@0.164.1/examples/jsm/loaders/GLTFLoader.js";

let modulePromise = null;

function loadThreeModules() {
  if (!modulePromise) {
    modulePromise = Promise.all([import(THREE_URL), import(GLTF_LOADER_URL)]).then(
      ([THREE, { GLTFLoader }]) => ({
        THREE,
        GLTFLoader
      })
    );
  }

  return modulePromise;
}

function createShell(mount) {
  const shell = document.createElement("div");
  shell.className = "avatar-shell";

  const canvasHost = document.createElement("div");
  canvasHost.className = "avatar-shell__canvas";

  const loading = document.createElement("div");
  loading.className = "avatar-loading";
  loading.textContent = "Loading officer.";

  shell.append(canvasHost, loading);
  mount.replaceChildren(shell);

  return {
    shell,
    canvasHost,
    loading
  };
}

function createStaticFallbackMarkup(officer) {
  return `
    <div class="avatar-static">
      <div class="avatar-static__head" style="--skin:${officer.skin}; --hair:${officer.hair};"></div>
      <div class="avatar-static__torso" style="--tie:${officer.tie};"></div>
    </div>
  `;
}

function hexToColor(THREE, value) {
  return new THREE.Color(value || "#cccccc");
}

function createFallbackBust(THREE, officer) {
  const root = new THREE.Group();
  root.name = "avatarRoot";

  const torso = new THREE.Group();
  torso.position.set(0, -0.8, 0);
  root.add(torso);

  const suitMaterial = new THREE.MeshStandardMaterial({
    color: officer.build === "full" ? "#3a4351" : "#2f3946",
    roughness: 0.82,
    metalness: 0.04
  });
  const shirtMaterial = new THREE.MeshStandardMaterial({
    color: "#dbe2e8",
    roughness: 0.9,
    metalness: 0.02
  });
  const tieMaterial = new THREE.MeshStandardMaterial({
    color: officer.tie,
    roughness: 0.6,
    metalness: 0.05
  });
  const skinMaterial = new THREE.MeshStandardMaterial({
    color: officer.skin,
    roughness: 0.95,
    metalness: 0.01
  });
  const hairMaterial = new THREE.MeshStandardMaterial({
    color: officer.hair,
    roughness: 0.92,
    metalness: 0
  });
  const eyeWhiteMaterial = new THREE.MeshStandardMaterial({
    color: "#f4f7fa",
    roughness: 0.42,
    metalness: 0.02
  });
  const pupilMaterial = new THREE.MeshStandardMaterial({
    color: "#364553",
    roughness: 0.38,
    metalness: 0.04
  });
  const lipMaterial = new THREE.MeshStandardMaterial({
    color: "#7d5046",
    roughness: 0.78,
    metalness: 0.02
  });

  const shoulderMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.42, 36, 24, 0, Math.PI * 2, 0, Math.PI / 2.1),
    suitMaterial
  );
  shoulderMesh.scale.set(1.18, 0.56, 0.74);
  shoulderMesh.position.set(0, 0.08, 0);
  torso.add(shoulderMesh);

  const shirt = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.82, 1.5, 28), shirtMaterial);
  shirt.position.set(0, 0.1, 0.12);
  shirt.scale.set(0.82, 1, 0.54);
  torso.add(shirt);

  const tie = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.25, 0.06), tieMaterial);
  tie.position.set(0, -0.18, 0.55);
  torso.add(tie);

  const jacketLeft = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.56, 0.54), suitMaterial);
  jacketLeft.position.set(-0.47, -0.08, 0.08);
  jacketLeft.rotation.z = 0.12;
  torso.add(jacketLeft);

  const jacketRight = jacketLeft.clone();
  jacketRight.position.x = 0.47;
  jacketRight.rotation.z = -0.12;
  torso.add(jacketRight);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.44, 24), skinMaterial);
  neck.position.set(0, 0.98, 0.08);
  root.add(neck);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.72, 0);
  root.add(headPivot);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.74, 40, 40), skinMaterial);
  head.scale.set(0.96, 1.08, 0.92);
  headPivot.add(head);

  const chinShadow = new THREE.Mesh(
    new THREE.SphereGeometry(0.56, 26, 20, 0, Math.PI * 2, Math.PI / 2.4, Math.PI / 2.8),
    new THREE.MeshStandardMaterial({
      color: "#8b6558",
      transparent: true,
      opacity: 0.14,
      roughness: 1
    })
  );
  chinShadow.position.set(0, -0.2, 0.18);
  chinShadow.scale.set(1, 0.54, 0.82);
  headPivot.add(chinShadow);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.76, 40, 26, 0, Math.PI * 2, 0, Math.PI / 1.85),
    hairMaterial
  );
  hair.position.set(0, 0.1, -0.04);
  hair.scale.set(1.02, 0.76, 0.96);
  if (officer.hairStyle === "bald") {
    hair.visible = false;
  }
  if (officer.hairStyle === "balding") {
    hair.scale.set(1.02, 0.48, 0.96);
    hair.position.y = 0.18;
  }
  if (officer.hairStyle === "lady") {
    hair.scale.set(1.14, 1.08, 1.04);
    hair.position.y = 0.04;
  }
  headPivot.add(hair);

  const eyeLeft = new THREE.Group();
  eyeLeft.position.set(-0.21, 0.05, 0.62);
  headPivot.add(eyeLeft);

  const eyeRight = eyeLeft.clone();
  eyeRight.position.x = 0.21;
  headPivot.add(eyeRight);

  const eyeWhiteGeometry = new THREE.SphereGeometry(0.1, 18, 14);
  const pupilGeometry = new THREE.SphereGeometry(0.038, 12, 12);
  const lidGeometry = new THREE.BoxGeometry(0.22, 0.05, 0.05);

  const leftWhite = new THREE.Mesh(eyeWhiteGeometry, eyeWhiteMaterial);
  leftWhite.scale.set(1.35, 0.95, 0.6);
  eyeLeft.add(leftWhite);

  const leftPupil = new THREE.Mesh(pupilGeometry, pupilMaterial);
  leftPupil.position.set(0.01, -0.005, 0.082);
  eyeLeft.add(leftPupil);

  const rightWhite = leftWhite.clone();
  eyeRight.add(rightWhite);

  const rightPupil = leftPupil.clone();
  eyeRight.add(rightPupil);

  const upperLidLeft = new THREE.Mesh(lidGeometry, skinMaterial);
  upperLidLeft.position.set(0, 0.06, 0.075);
  eyeLeft.add(upperLidLeft);

  const lowerLidLeft = new THREE.Mesh(lidGeometry, skinMaterial);
  lowerLidLeft.position.set(0, -0.06, 0.075);
  eyeLeft.add(lowerLidLeft);

  const upperLidRight = upperLidLeft.clone();
  eyeRight.add(upperLidRight);

  const lowerLidRight = lowerLidLeft.clone();
  eyeRight.add(lowerLidRight);

  const browGeometry = new THREE.BoxGeometry(0.26, 0.03, 0.03);
  const browLeft = new THREE.Mesh(browGeometry, hairMaterial);
  browLeft.position.set(-0.21, 0.21, 0.65);
  headPivot.add(browLeft);

  const browRight = browLeft.clone();
  browRight.position.x = 0.21;
  headPivot.add(browRight);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.24, 14), skinMaterial);
  nose.position.set(0, -0.04, 0.7);
  nose.rotation.x = Math.PI / 2;
  headPivot.add(nose);

  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.028, 0.04), lipMaterial);
  mouth.position.set(0, -0.28, 0.66);
  headPivot.add(mouth);

  if (officer.facialHair === "subtle" || officer.facialHair === "moustache") {
    const moustache = new THREE.Mesh(
      new THREE.BoxGeometry(officer.facialHair === "moustache" ? 0.22 : 0.16, 0.02, 0.03),
      hairMaterial
    );
    moustache.position.set(0, -0.18, 0.69);
    headPivot.add(moustache);
  }

  if (officer.glasses) {
    const ringMaterial = new THREE.MeshStandardMaterial({
      color: "#2b221f",
      roughness: 0.7,
      metalness: 0.2
    });
    const frameLeft = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.012, 10, 26), ringMaterial);
    frameLeft.position.set(-0.21, 0.05, 0.68);
    headPivot.add(frameLeft);

    const frameRight = frameLeft.clone();
    frameRight.position.x = 0.21;
    headPivot.add(frameRight);

    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.012, 0.012), ringMaterial);
    bridge.position.set(0, 0.05, 0.69);
    headPivot.add(bridge);
  }

  return {
    root,
    control: {
      headPivot,
      torso,
      eyeLeft,
      eyeRight,
      leftPupil,
      rightPupil,
      upperLidLeft,
      upperLidRight,
      lowerLidLeft,
      lowerLidRight,
      browLeft,
      browRight,
      mouth
    }
  };
}

function createIdleMixer(THREE, root) {
  const mixer = new THREE.AnimationMixer(root);
  const clip = new THREE.AnimationClip("idleBreath", 4.8, [
    new THREE.NumberKeyframeTrack(".position[y]", [0, 1.6, 3.2, 4.8], [0, 0.03, 0, 0]),
    new THREE.NumberKeyframeTrack(".scale[x]", [0, 2.4, 4.8], [1, 1.01, 1]),
    new THREE.NumberKeyframeTrack(".scale[y]", [0, 2.4, 4.8], [1, 1.008, 1])
  ]);
  const action = mixer.clipAction(clip);
  action.play();
  return mixer;
}

function modeTarget(mode) {
  switch (mode) {
    case "listening":
      return { headX: -0.01, headY: 0, eyeOpen: 1, brow: 0, mouth: 1.02, lean: 0.02 };
    case "speaking":
      return { headX: 0.02, headY: 0.01, eyeOpen: 0.94, brow: 0, mouth: 1.38, lean: 0 };
    case "processing":
    case "typing":
      return { headX: 0.16, headY: -0.04, eyeOpen: 0.72, brow: -0.01, mouth: 0.92, lean: -0.01 };
    case "skeptical":
      return { headX: 0.05, headY: -0.02, eyeOpen: 0.62, brow: 0.03, mouth: 0.9, lean: 0.01 };
    case "smirk":
      return { headX: 0.01, headY: 0.03, eyeOpen: 0.92, brow: 0.01, mouth: 1.08, lean: 0 };
    case "decision":
      return { headX: 0.08, headY: 0, eyeOpen: 0.88, brow: 0, mouth: 0.94, lean: 0 };
    case "idle":
    default:
      return { headX: 0, headY: 0, eyeOpen: 0.96, brow: 0, mouth: 1, lean: 0 };
  }
}

async function tryLoadOfficerAsset(THREE, GLTFLoader, manager, officer) {
  const loader = new GLTFLoader(manager);
  const candidates = [`./assets/avatar/${officer.id}.glb`, "./assets/avatar/default-officer.glb"];

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const path = candidates[Math.min(attempt, candidates.length - 1)];
    try {
      console.log("[AvatarLoadStatus]", `loading ${path}`);
      const gltf = await loader.loadAsync(path);
      console.log("[AvatarLoadStatus]", `loaded ${path}`);
      return {
        root: gltf.scene,
        animations: gltf.animations,
        control: null
      };
    } catch (error) {
      console.warn("[AvatarLoadStatus]", `load failed ${path}`, error);
    }
  }

  console.warn("Avatar failed to load – fallback triggered.");
  return null;
}

function disposeSceneGraph(object) {
  object.traverse?.((child) => {
    if (child.geometry) {
      child.geometry.dispose?.();
    }
    if (Array.isArray(child.material)) {
      child.material.forEach((item) => item.dispose?.());
    } else {
      child.material?.dispose?.();
    }
  });
}

export function createThreeScene({ mount, officer }) {
  const shell = createShell(mount);
  let destroyed = false;
  let currentMode = "idle";
  let renderer = null;
  let scene = null;
  let camera = null;
  let avatarRoot = null;
  let avatarControl = null;
  let mixer = null;
  let clock = null;
  let frameId = 0;
  let resizeObserver = null;
  let removeResizeListener = null;
  let nextBlinkAt = 0;
  let blinkUntil = 0;
  let nextPostureAt = 0;
  let postureOffset = 0;
  let postureTarget = 0;
  let nextNodAt = 0;
  let nodOffset = 0;

  function setLoading(text) {
    shell.loading.textContent = text;
    shell.loading.hidden = false;
  }

  function hideLoading() {
    shell.loading.hidden = true;
  }

  function setStaticFallback() {
    shell.canvasHost.innerHTML = createStaticFallbackMarkup(officer);
    hideLoading();
  }

  function updateSize() {
    if (!renderer || !camera || destroyed) {
      return;
    }

    const width = shell.canvasHost.clientWidth || 640;
    const height = shell.canvasHost.clientHeight || 720;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function scheduleBlink(now) {
    nextBlinkAt = now + 3000 + Math.random() * 3000;
  }

  function schedulePostureShift(now) {
    nextPostureAt = now + 15000 + Math.random() * 10000;
    postureTarget = (Math.random() - 0.5) * 0.08;
  }

  function scheduleNod(now) {
    nextNodAt = now + 4500 + Math.random() * 6000;
  }

  function applyFallbackControls(delta, elapsed) {
    if (!avatarControl) {
      avatarRoot.rotation.x += (modeTarget(currentMode).headX - avatarRoot.rotation.x) * 0.06;
      avatarRoot.rotation.y += (modeTarget(currentMode).headY - avatarRoot.rotation.y) * 0.06;
      return;
    }

    const target = modeTarget(currentMode);
    const now = performance.now();

    if (now > nextBlinkAt) {
      blinkUntil = now + 160;
      scheduleBlink(now);
    }

    if (now > nextPostureAt) {
      schedulePostureShift(now);
    }

    if (currentMode === "listening" && now > nextNodAt) {
      nodOffset = -0.08;
      scheduleNod(now);
    }

    nodOffset += (0 - nodOffset) * 0.09;
    postureOffset += (postureTarget - postureOffset) * 0.014;

    const blinkFactor = now < blinkUntil ? 0.06 : target.eyeOpen;
    const speakingBounce = currentMode === "speaking" ? Math.sin(elapsed * 11) * 0.18 : 0;
    const glanceDown = currentMode === "processing" || currentMode === "typing" ? 0.03 : 0;

    avatarControl.headPivot.rotation.x +=
      (target.headX + nodOffset + postureOffset * 0.3 - avatarControl.headPivot.rotation.x) * 0.08;
    avatarControl.headPivot.rotation.y +=
      (target.headY + postureOffset - avatarControl.headPivot.rotation.y) * 0.08;
    avatarControl.torso.rotation.z += (target.lean * 0.4 - avatarControl.torso.rotation.z) * 0.04;

    avatarControl.eyeLeft.scale.y += (blinkFactor - avatarControl.eyeLeft.scale.y) * 0.22;
    avatarControl.eyeRight.scale.y += (blinkFactor - avatarControl.eyeRight.scale.y) * 0.22;

    avatarControl.upperLidLeft.position.y +=
      (0.06 - (1 - blinkFactor) * 0.08 - avatarControl.upperLidLeft.position.y) * 0.22;
    avatarControl.upperLidRight.position.y +=
      (0.06 - (1 - blinkFactor) * 0.08 - avatarControl.upperLidRight.position.y) * 0.22;
    avatarControl.lowerLidLeft.position.y +=
      (-0.06 + (1 - blinkFactor) * 0.05 - avatarControl.lowerLidLeft.position.y) * 0.22;
    avatarControl.lowerLidRight.position.y +=
      (-0.06 + (1 - blinkFactor) * 0.05 - avatarControl.lowerLidRight.position.y) * 0.22;

    avatarControl.browLeft.rotation.z +=
      (target.brow * 1.8 - avatarControl.browLeft.rotation.z) * 0.08;
    avatarControl.browRight.rotation.z +=
      (-target.brow * 1.4 - avatarControl.browRight.rotation.z) * 0.08;

    avatarControl.leftPupil.position.y +=
      (-glanceDown - avatarControl.leftPupil.position.y + -0.005) * 0.12;
    avatarControl.rightPupil.position.y +=
      (-glanceDown - avatarControl.rightPupil.position.y + -0.005) * 0.12;

    avatarControl.mouth.scale.y +=
      (target.mouth + speakingBounce - avatarControl.mouth.scale.y) * 0.18;
  }

  function animate() {
    if (destroyed || !renderer || !scene || !camera || !clock) {
      return;
    }

    const delta = clock.getDelta();
    const elapsed = clock.elapsedTime;
    mixer?.update(delta);
    applyFallbackControls(delta, elapsed);
    renderer.render(scene, camera);
    frameId = window.requestAnimationFrame(animate);
  }

  async function init() {
    setLoading("Loading officer.");

    try {
      const { THREE, GLTFLoader } = await loadThreeModules();
      if (destroyed) {
        return;
      }

      console.log("[AvatarLoadStatus]", "modules ready");

      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.shadowMap.enabled = false;
      shell.canvasHost.replaceChildren(renderer.domElement);
      renderer.domElement.className = "avatar-canvas";

      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(28, 1, 0.1, 40);
      camera.position.set(0, 1.64, 4.8);
      camera.lookAt(0, 1.48, 0);

      const hemi = new THREE.HemisphereLight("#dbe7f3", "#16202a", 1.5);
      hemi.position.set(0, 6, 0);
      scene.add(hemi);

      const directional = new THREE.DirectionalLight("#eef4ff", 1.3);
      directional.position.set(2.6, 4.8, 5);
      scene.add(directional);

      const backdrop = new THREE.Mesh(
        new THREE.PlaneGeometry(12, 9),
        new THREE.MeshBasicMaterial({
          color: "#0e1820"
        })
      );
      backdrop.position.set(0, 1.8, -4.5);
      scene.add(backdrop);

      const floorGlow = new THREE.Mesh(
        new THREE.CircleGeometry(2.2, 36),
        new THREE.MeshBasicMaterial({
          color: "#0a0f13",
          transparent: true,
          opacity: 0.45
        })
      );
      floorGlow.rotation.x = -Math.PI / 2;
      floorGlow.position.set(0, -0.82, 0.4);
      scene.add(floorGlow);

      const manager = new THREE.LoadingManager();
      manager.onStart = () => console.log("[AvatarLoadStatus]", "load start");
      manager.onError = (url) => console.warn("[AvatarLoadStatus]", `error ${url}`);
      manager.onLoad = () => console.log("[AvatarLoadStatus]", "load complete");

      let loaded = await tryLoadOfficerAsset(THREE, GLTFLoader, manager, officer);

      if (!loaded) {
        loaded = createFallbackBust(THREE, officer);
        console.log("[AvatarLoadStatus]", "fallback-ready");
      }

      avatarRoot = loaded.root;
      avatarControl = loaded.control;
      avatarRoot.position.set(0, -0.18, 0);
      avatarRoot.scale.setScalar(1.4);

      if (!avatarControl) {
        avatarRoot.traverse((child) => {
          if (child.isMesh) {
            child.castShadow = false;
            child.receiveShadow = false;
          }
        });
      }

      scene.add(avatarRoot);

      mixer = createIdleMixer(THREE, avatarRoot);
      clock = new THREE.Clock();
      scheduleBlink(performance.now());
      schedulePostureShift(performance.now());
      scheduleNod(performance.now());
      updateSize();

      if (window.ResizeObserver) {
        resizeObserver = new ResizeObserver(() => updateSize());
        resizeObserver.observe(shell.canvasHost);
      } else {
        const onResize = () => updateSize();
        window.addEventListener("resize", onResize);
        removeResizeListener = () => window.removeEventListener("resize", onResize);
      }

      hideLoading();
      currentMode = "idle";
      animate();
    } catch (error) {
      console.error("[AvatarLoadStatus]", error);
      console.warn("Avatar failed to load – fallback triggered.");
      setStaticFallback();
    }
  }

  init();

  return {
    setMode(mode) {
      currentMode = mode || "idle";
    },
    destroy() {
      destroyed = true;
      window.cancelAnimationFrame(frameId);
      resizeObserver?.disconnect?.();
      removeResizeListener?.();
      if (scene && avatarRoot) {
        scene.remove(avatarRoot);
        disposeSceneGraph(avatarRoot);
      }
      renderer?.dispose?.();
      mount.replaceChildren();
    }
  };
}
