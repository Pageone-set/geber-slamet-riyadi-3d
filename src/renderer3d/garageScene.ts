import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { BIKE_SPECS, MELEE_ANIM_DURATION } from '../shared/physics3d';
import type { BikeType, RacerState, TimeThemeId } from '../shared/types';
import {
  createProceduralBikeRig,
  updateBikeRigAnimation,
  type BikeRig3D,
} from './bikeBuilder';
import { getStudioFloorPbr } from './materials/pbrMaterials';
import { createSkyDomeTexture } from './textures';

export type GaragePose = 'idle' | 'nos' | 'punch' | 'kick' | 'finish';
export type GarageCameraPreset = 'hero34' | 'chaseBack' | 'sideProfile';
export type GarageRenderMode = 'pbr' | 'clay' | 'wire';

export interface GarageTurntableController {
  setBike: (bike: BikeType) => void;
  setTheme: (theme: TimeThemeId) => void;
  setPose: (pose: GaragePose) => void;
  setAutoRotate: (enabled: boolean) => void;
  setRiderVisible: (visible: boolean) => void;
  setRenderMode: (mode: GarageRenderMode) => void;
  setCameraPreset: (preset: GarageCameraPreset) => void;
  getTriangleCount: () => number;
  resize: () => void;
  dispose: () => void;
}

const PEDESTAL_TOP_Y = 0.06;

/**
 * Seamless radial dark studio cyclorama backdrop (eliminates harsh horizon line!)
 */
function createStudioBackdropTexture(themeId: TimeThemeId): THREE.CanvasTexture {
  if (themeId !== 'malam') {
    return createSkyDomeTexture(themeId);
  }
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(256, 290, 24, 256, 260, 340);
    g.addColorStop(0, '#182034');
    g.addColorStop(0.45, '#0c101b');
    g.addColorStop(1, '#03050a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildStudioEnvMap(
  renderer: THREE.WebGLRenderer,
  themeId: TimeThemeId,
): THREE.WebGLRenderTarget {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  const isNight = themeId === 'malam';
  const isSenja = themeId === 'senja';

  const skyGeo = new THREE.SphereGeometry(24, 16, 12);
  const skyTex = createSkyDomeTexture(themeId);
  const skyMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide });
  envScene.add(new THREE.Mesh(skyGeo, skyMat));

  const panelGeo = new THREE.PlaneGeometry(18, 6);
  const makePanel = (color: number, pos: [number, number, number]) => {
    const mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(panelGeo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(0, 0, 0);
    envScene.add(mesh);
    return mat;
  };

  // Bright studio softbox panels for crisp metallic clearcoat reflections
  const p1 = makePanel(isNight ? 0x93c5fd : isSenja ? 0xffd166 : 0xffffff, [0, 12, -5]);
  const p2 = makePanel(isNight ? 0x22d3ee : isSenja ? 0xfb923c : 0xbae6fd, [-12, 3.5, 4]);
  const p3 = makePanel(isNight ? 0xfbbf24 : isSenja ? 0xfef08a : 0xe0f2fe, [12, 3.5, -4]);

  const rt = pmrem.fromScene(envScene, 0.035);

  skyGeo.dispose();
  skyMat.dispose();
  skyTex.dispose();
  panelGeo.dispose();
  p1.dispose();
  p2.dispose();
  p3.dispose();
  pmrem.dispose();

  return rt;
}

function makeSyntheticRacer(bike: BikeType): RacerState {
  const spec = BIKE_SPECS[bike];
  return {
    id: 'garage-preview',
    name: spec.label,
    bike,
    color: spec.color,
    isBot: false,
    z: 0,
    laneX: 0,
    y: 0,
    vy: 0,
    pitch: 0,
    rollSpin: 0,
    airborne: false,
    stuntSpinning: false,
    speed: 0,
    steer: 0,
    finished: false,
    finishTimeMs: null,
    item: null,
    nitroTimer: 0,
    nosGauge: 100,
    nosTier: 0,
    spinTimer: 0,
    geberVisualTimer: 0,
    slipstreamActive: false,
    onRailTrack: false,
    offRoadLeft: false,
    invulnTimer: 0,
    balance: 100,
    wobbleTimer: 0,
    wipeoutTimer: 0,
    meleeAction: 'none',
    meleeTimer: 0,
    meleeCooldown: 0,
    takedownCount: 0,
    lastAttackerId: null,
    lastAttackedAtMs: 0,
  };
}

function countObjectTriangles(obj: THREE.Object3D, includeHidden = false): number {
  let tris = 0;
  obj.traverse((node) => {
    if (!includeHidden && !node.visible) return;
    if (node instanceof THREE.Mesh) {
      let p: THREE.Object3D | null = node;
      let vis = true;
      while (p) {
        if (!p.visible) {
          vis = false;
          break;
        }
        p = p.parent;
      }
      if (!includeHidden && !vis) return;
      const geo = node.geometry;
      if (geo.index) {
        tris += geo.index.count / 3;
      } else {
        const pos = geo.getAttribute('position');
        if (pos) tris += pos.count / 3;
      }
    }
  });
  return Math.round(tris);
}

function disposeObjectTree(obj: THREE.Object3D): void {
  const disposedMats = new Set<THREE.Material>();
  const disposedTex = new Set<THREE.Texture>();
  const disposedGeos = new Set<THREE.BufferGeometry>();

  obj.traverse((node) => {
    if (node instanceof THREE.Mesh || node instanceof THREE.Sprite) {
      if (
        node instanceof THREE.Mesh &&
        node.geometry &&
        !node.geometry.userData['shared'] &&
        !disposedGeos.has(node.geometry)
      ) {
        disposedGeos.add(node.geometry);
        node.geometry.dispose();
      }
      const origMat = node.userData['origMat'] as THREE.Material | THREE.Material[] | undefined;
      const matsToCheck = origMat
        ? Array.isArray(origMat)
          ? origMat
          : [origMat]
        : Array.isArray(node.material)
          ? node.material
          : [node.material];
      for (const m of matsToCheck) {
        if (!m || disposedMats.has(m)) continue;
        disposedMats.add(m);
        for (const val of Object.values(m)) {
          if (val instanceof THREE.Texture && !val.userData['shared'] && !disposedTex.has(val)) {
            disposedTex.add(val);
            val.dispose();
          }
        }
        // Only dispose per-rig materials (not shared cached PBR MAT.* instances)
        if (!m.userData['shared']) {
          m.dispose();
        }
      }
    }
  });
}

export function createGarageTurntable(
  canvas: HTMLCanvasElement,
  initialBike: BikeType,
  initialTheme: TimeThemeId,
  onTriangleUpdate?: (tris: number) => void,
): GarageTurntableController {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 80);
  camera.position.set(2.35, 1.42, -2.55);

  // True HDR HalfFloatType Bloom Composer (WebGL2) with safe UnsignedByteType fallback
  let composer: EffectComposer | null = null;
  let bloomPass: UnrealBloomPass | null = null;
  let isHdrBloom = false;
  const initW = Math.max(1, canvas.clientWidth || 640);
  const initH = Math.max(1, canvas.clientHeight || 480);
  try {
    const fboType = renderer.capabilities.isWebGL2
      ? THREE.HalfFloatType
      : THREE.UnsignedByteType;
    const rt = new THREE.WebGLRenderTarget(initW, initH, { type: fboType, samples: 0 });
    isHdrBloom = fboType === THREE.HalfFloatType;
    composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, camera));
    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(initW, initH),
      isHdrBloom ? 0.42 : 0.28,
      0.38,
      isHdrBloom ? 1.02 : 0.85,
    );
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());
  } catch {
    try {
      const rt = new THREE.WebGLRenderTarget(initW, initH, {
        type: THREE.UnsignedByteType,
        samples: 0,
      });
      isHdrBloom = false;
      composer = new EffectComposer(renderer, rt);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(new THREE.Vector2(initW, initH), 0.28, 0.38, 0.85);
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
    } catch {
      composer = null;
      bloomPass = null;
    }
  }

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = 1.7;
  controls.maxDistance = 6.5;
  controls.minPolarAngle = 0.18;
  controls.maxPolarAngle = Math.PI * 0.485;
  controls.target.set(0, 0.84, 0);
  controls.autoRotate = true;
  controls.autoRotateSpeed = 1.35;
  controls.update();

  // Dramatic Studio Three-Point + Softbox Rim Lighting
  const hemi = new THREE.HemisphereLight(0xe2e8f0, 0x0f172a, 1.05);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfffaf0, 2.75);
  keyLight.position.set(3.8, 6.2, -3.5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 14;
  keyLight.shadow.camera.left = -2.4;
  keyLight.shadow.camera.right = 2.4;
  keyLight.shadow.camera.top = 2.4;
  keyLight.shadow.camera.bottom = -2.4;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.018;
  scene.add(keyLight);

  // Raised tighter rim lights so highlights kiss bike fairings & chrome instead of flooding floor
  const rimLeft = new THREE.DirectionalLight(0x22d3ee, 1.35);
  rimLeft.position.set(-4.2, 4.8, 2.8);
  scene.add(rimLeft);

  const rimRight = new THREE.DirectionalLight(0xfbbf24, 1.25);
  rimRight.position.set(4.2, 4.6, 3.0);
  scene.add(rimRight);

  const backSpot = new THREE.DirectionalLight(0xf8fafc, 0.9);
  backSpot.position.set(0, 5.2, 4.6);
  scene.add(backSpot);

  // Textured PBR Dark Concrete/Asphalt Studio Floor + Sleek Low Turntable Pedestal
  const floorPbr = getStudioFloorPbr();
  const floorGeo = new THREE.CircleGeometry(14, 48);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x6b7280,
    map: floorPbr.map,
    normalMap: floorPbr.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: floorPbr.roughnessMap,
    roughness: 0.72,
    metalness: 0.28,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.y = -0.02;
  floor.receiveShadow = true;
  scene.add(floor);

  const pedestalGeo = new THREE.CylinderGeometry(1.58, 1.72, PEDESTAL_TOP_Y, 48);
  const pedestalMat = new THREE.MeshStandardMaterial({
    color: 0x161a26,
    roughness: 0.42,
    metalness: 0.72,
  });
  const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
  pedestal.position.y = PEDESTAL_TOP_Y / 2;
  pedestal.receiveShadow = true;
  scene.add(pedestal);

  const innerRingGeo = new THREE.RingGeometry(1.42, 1.46, 64);
  innerRingGeo.rotateX(-Math.PI / 2);
  const innerRingMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x22d3ee).multiplyScalar(1.05),
    transparent: true,
    opacity: 0.72,
    toneMapped: false,
  });
  const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
  innerRing.position.y = PEDESTAL_TOP_Y + 0.004;
  scene.add(innerRing);

  const outerGlowGeo = new THREE.TorusGeometry(1.69, 0.015, 10, 64);
  outerGlowGeo.rotateX(Math.PI / 2);
  const outerGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x22d3ee).multiplyScalar(1.12),
    transparent: true,
    opacity: 0.76,
    toneMapped: false,
  });
  const outerGlow = new THREE.Mesh(outerGlowGeo, outerGlowMat);
  outerGlow.position.y = 0.024;
  scene.add(outerGlow);

  // Shared inspection mode materials (TikTok Reference Workflow: CLAY 00:46 & WIRE 00:18!)
  const clayAoMat = new THREE.MeshStandardMaterial({
    color: 0xd8dde6,
    roughness: 0.62,
    metalness: 0.06,
    vertexColors: true,
  });
  const clayPlainMat = new THREE.MeshStandardMaterial({
    color: 0xd8dde6,
    roughness: 0.62,
    metalness: 0.06,
  });
  const wireMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x22d3ee).multiplyScalar(1.25),
    wireframe: true,
    transparent: true,
    opacity: 0.85,
    toneMapped: false,
  });
  clayAoMat.userData['shared'] = true;
  clayPlainMat.userData['shared'] = true;
  wireMat.userData['shared'] = true;

  // State
  let currentBike: BikeType = initialBike;
  let currentTheme: TimeThemeId = initialTheme;
  let currentPose: GaragePose = 'idle';
  let currentRenderMode: GarageRenderMode = 'pbr';
  let riderVisible = true;
  let poseTimer = 0;
  let activeRig: BikeRig3D | null = null;
  let synthetic = makeSyntheticRacer(initialBike);
  let activeTris = 0;
  let envRT: THREE.WebGLRenderTarget | null = null;
  let skyTex: THREE.CanvasTexture | null = null;
  let rafId = 0;
  let lastNow = performance.now();
  let elapsed = 0;
  let disposed = false;

  const refreshTris = () => {
    if (!activeRig) return;
    activeTris = countObjectTriangles(activeRig.modelGroup, false);
    onTriangleUpdate?.(activeTris);
  };

  const applyTheme = (theme: TimeThemeId) => {
    currentTheme = theme;
    const isNight = theme === 'malam';
    const isSenja = theme === 'senja';

    if (skyTex) skyTex.dispose();
    skyTex = createStudioBackdropTexture(theme);
    scene.background = skyTex;
    scene.fog = new THREE.FogExp2(isNight ? 0x050811 : isSenja ? 0x241634 : 0xc7e3fa, isNight ? 0.055 : 0.038);

    if (envRT) envRT.dispose();
    envRT = buildStudioEnvMap(renderer, theme);
    scene.environment = envRT.texture;

    if (isNight) {
      hemi.intensity = 1.02;
      hemi.color.setHex(0xdbeafe);
      keyLight.color.setHex(0xfffaf0);
      keyLight.intensity = 2.65;
      rimLeft.color.setHex(0x22d3ee);
      rimLeft.intensity = 1.25;
      rimRight.color.setHex(0xfbbf24);
      rimRight.intensity = 1.15;
      floorMat.color.setHex(0x7c8599);
      pedestalMat.color.setHex(0x161a26);
      innerRingMat.color.setHex(0x22d3ee).multiplyScalar(1.0);
      outerGlowMat.color.setHex(0x22d3ee).multiplyScalar(1.08);
      if (bloomPass) bloomPass.strength = isHdrBloom ? 0.42 : 0.28;
    } else if (isSenja) {
      hemi.intensity = 1.25;
      hemi.color.setHex(0xffedd5);
      keyLight.color.setHex(0xfde68a);
      keyLight.intensity = 2.85;
      rimLeft.color.setHex(0xfb923c);
      rimLeft.intensity = 1.45;
      rimRight.color.setHex(0xfbbf24);
      rimRight.intensity = 1.25;
      floorMat.color.setHex(0x9a89a8);
      pedestalMat.color.setHex(0x272036);
      innerRingMat.color.setHex(0xfbbf24).multiplyScalar(1.2);
      outerGlowMat.color.setHex(0xfb923c).multiplyScalar(1.25);
      if (bloomPass) bloomPass.strength = 0.4;
    } else {
      hemi.intensity = 1.6;
      hemi.color.setHex(0xf0f9ff);
      keyLight.color.setHex(0xffffff);
      keyLight.intensity = 2.65;
      rimLeft.color.setHex(0x38bdf8);
      rimLeft.intensity = 1.0;
      rimRight.color.setHex(0xfef08a);
      rimRight.intensity = 0.85;
      floorMat.color.setHex(0xcbd5e1);
      pedestalMat.color.setHex(0x1e293b);
      innerRingMat.color.setHex(0x0ea5e9).multiplyScalar(1.05);
      outerGlowMat.color.setHex(0xfbbf24).multiplyScalar(1.1);
      if (bloomPass) bloomPass.strength = 0.22;
    }
  };

  const applyRenderMode = (mode: GarageRenderMode) => {
    currentRenderMode = mode;
    if (!activeRig) return;
    activeRig.modelGroup.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const isEffect =
        node === activeRig!.headlightCone ||
        node === activeRig!.flameLeft ||
        node === activeRig!.flameRight ||
        node === activeRig!.shockwaveRing;
      if (isEffect) return;

      if (!node.userData['origMat']) {
        node.userData['origMat'] = node.material;
      }
      if (mode === 'pbr') {
        node.material = node.userData['origMat'] as THREE.Material | THREE.Material[];
      } else if (mode === 'clay') {
        const hasColor = Boolean(node.geometry.getAttribute('color'));
        node.material = hasColor ? clayAoMat : clayPlainMat;
      } else {
        node.material = wireMat;
      }
    });
  };

  const mountBike = (bike: BikeType) => {
    currentBike = bike;
    if (activeRig) {
      scene.remove(activeRig.root);
      disposeObjectTree(activeRig.root);
      activeRig = null;
    }
    const spec = BIKE_SPECS[bike];
    const rig = createProceduralBikeRig(bike, spec.color, undefined, true);
    rig.root.position.set(0, PEDESTAL_TOP_Y, 0);
    // Use real PCFSoftShadowMap studio shadow instead of flat blob shadow!
    rig.blobShadow.visible = false;
    rig.underGlowMesh.position.y = 0.015;
    rig.modelGroup.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        const mat = Array.isArray(node.material) ? node.material[0] : node.material;
        const isTransparent = Boolean(mat && 'transparent' in mat && mat.transparent);
        const isCone =
          node === rig.headlightCone ||
          node === rig.flameLeft ||
          node === rig.flameRight ||
          node === rig.shockwaveRing;
        if (!isTransparent && !isCone) {
          node.castShadow = true;
          node.receiveShadow = true;
        }
      }
    });
    rig.riderGroup.visible = riderVisible;
    scene.add(rig.root);
    activeRig = rig;
    synthetic = makeSyntheticRacer(bike);
    if (currentRenderMode !== 'pbr') {
      applyRenderMode(currentRenderMode);
    }
    refreshTris();
  };

  const setCameraPreset = (preset: GarageCameraPreset) => {
    controls.target.set(0, 0.84, 0);
    if (preset === 'hero34') {
      camera.position.set(2.35, 1.42, -2.55);
    } else if (preset === 'chaseBack') {
      camera.position.set(0.0, 1.45, 3.15);
    } else {
      camera.position.set(3.15, 1.15, 0.12);
    }
    controls.update();
  };

  const resize = () => {
    if (disposed) return;
    const parent = canvas.parentElement;
    const w = parent ? parent.clientWidth : window.innerWidth;
    const h = parent ? parent.clientHeight : window.innerHeight;
    if (w <= 0 || h <= 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (composer) {
      composer.setPixelRatio(dpr);
      composer.setSize(w, h);
    }
    if (bloomPass) {
      bloomPass.setSize(w, h);
    }
  };

  applyTheme(initialTheme);
  mountBike(initialBike);
  resize();

  const animate = (now: number) => {
    if (disposed) return;
    rafId = requestAnimationFrame(animate);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;
    elapsed += dt;
    poseTimer += dt;

    if (activeRig) {
      synthetic.speed = currentPose === 'nos' ? 1150 : 0;
      synthetic.nosTier = currentPose === 'nos' ? 3 : 0;
      synthetic.nitroTimer = currentPose === 'nos' ? 1 : 0;
      synthetic.finished = currentPose === 'finish';
      synthetic.steer = currentPose === 'idle' ? Math.sin(elapsed * 0.7) * 0.06 : 0;

      if (currentPose === 'punch') {
        const cycle = poseTimer % 1.0;
        const activeDur = MELEE_ANIM_DURATION;
        synthetic.meleeAction = Math.floor(poseTimer) % 2 === 0 ? 'punch_r' : 'punch_l';
        synthetic.meleeTimer = cycle < activeDur ? activeDur - cycle : 0;
      } else if (currentPose === 'kick') {
        const cycle = poseTimer % 1.1;
        const activeDur = MELEE_ANIM_DURATION;
        synthetic.meleeAction = Math.floor(poseTimer / 1.1) % 2 === 0 ? 'kick_r' : 'kick_l';
        synthetic.meleeTimer = cycle < activeDur ? activeDur - cycle : 0;
      } else {
        synthetic.meleeAction = 'none';
        synthetic.meleeTimer = 0;
      }

      updateBikeRigAnimation(activeRig, synthetic, dt, elapsed, currentTheme === 'malam');
      const pulse =
        currentPose === 'nos'
          ? 0.78 + Math.sin(elapsed * 10) * 0.22
          : 0.76 + Math.sin(elapsed * 2.2) * 0.14;
      innerRingMat.opacity = pulse;
      outerGlowMat.opacity = pulse;
    }

    controls.update();
    if (composer) {
      composer.render();
    } else {
      renderer.render(scene, camera);
    }
  };

  rafId = requestAnimationFrame(animate);

  return {
    setBike: (bike) => {
      if (bike !== currentBike) mountBike(bike);
    },
    setTheme: (theme) => {
      if (theme !== currentTheme) applyTheme(theme);
    },
    setPose: (pose) => {
      currentPose = pose;
      poseTimer = 0;
    },
    setAutoRotate: (enabled) => {
      controls.autoRotate = enabled;
    },
    setRiderVisible: (visible) => {
      riderVisible = visible;
      if (activeRig) {
        activeRig.riderGroup.visible = visible;
        refreshTris();
      }
    },
    setRenderMode: applyRenderMode,
    setCameraPreset,
    getTriangleCount: () => activeTris,
    resize,
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      controls.dispose();
      if (activeRig) {
        scene.remove(activeRig.root);
        disposeObjectTree(activeRig.root);
        activeRig = null;
      }
      if (envRT) envRT.dispose();
      if (skyTex) skyTex.dispose();
      if (composer) composer.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      pedestalGeo.dispose();
      pedestalMat.dispose();
      innerRingGeo.dispose();
      innerRingMat.dispose();
      outerGlowGeo.dispose();
      outerGlowMat.dispose();
      clayAoMat.dispose();
      clayPlainMat.dispose();
      wireMat.dispose();
      renderer.dispose();
    },
  };
}
