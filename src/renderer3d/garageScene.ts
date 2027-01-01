import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { BIKE_SPECS, MELEE_ANIM_DURATION } from '../shared/physics3d';
import type { BikeType, RacerState, TimeThemeId } from '../shared/types';
import {
  createProceduralBikeRig,
  updateBikeRigAnimation,
  type BikeRig3D,
} from './bikeBuilder';
import { createSkyDomeTexture } from './textures';

export type GaragePose = 'idle' | 'nos' | 'punch' | 'kick' | 'finish';
export type GarageCameraPreset = 'hero34' | 'chaseBack' | 'sideProfile';

export interface GarageTurntableController {
  setBike: (bike: BikeType) => void;
  setTheme: (theme: TimeThemeId) => void;
  setPose: (pose: GaragePose) => void;
  setAutoRotate: (enabled: boolean) => void;
  setCameraPreset: (preset: GarageCameraPreset) => void;
  getTriangleCount: () => number;
  resize: () => void;
  dispose: () => void;
}

const PEDESTAL_TOP_Y = 0.08;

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

  const panelGeo = new THREE.PlaneGeometry(16, 6);
  const makePanel = (color: number, pos: [number, number, number]) => {
    const mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(panelGeo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(0, 0, 0);
    envScene.add(mesh);
    return mat;
  };

  const p1 = makePanel(isNight ? 0x38bdf8 : isSenja ? 0xffd166 : 0xffffff, [0, 11, -6]);
  const p2 = makePanel(isNight ? 0xe879f9 : isSenja ? 0xfb923c : 0xbae6fd, [-12, 3, 4]);
  const p3 = makePanel(isNight ? 0xfbbf24 : isSenja ? 0xfef08a : 0xe0f2fe, [12, 3, -4]);

  const rt = pmrem.fromScene(envScene, 0.04);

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

function countObjectTriangles(obj: THREE.Object3D): number {
  let tris = 0;
  obj.traverse((node) => {
    if (node instanceof THREE.Mesh) {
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
      if (node instanceof THREE.Mesh && node.geometry && !disposedGeos.has(node.geometry)) {
        disposedGeos.add(node.geometry);
        node.geometry.dispose();
      }
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      for (const m of mats) {
        if (!m || disposedMats.has(m)) continue;
        disposedMats.add(m);
        for (const val of Object.values(m)) {
          if (val instanceof THREE.Texture && !disposedTex.has(val)) {
            disposedTex.add(val);
            val.dispose();
          }
        }
        m.dispose();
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
  renderer.toneMappingExposure = 1.12;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 80);
  camera.position.set(2.9, 1.85, -3.2);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = 2.0;
  controls.maxDistance = 7.5;
  controls.minPolarAngle = 0.18;
  controls.maxPolarAngle = Math.PI * 0.485;
  controls.target.set(0, 0.92, 0);
  controls.autoRotate = true;
  controls.autoRotateSpeed = 1.4;
  controls.update();

  // Studio Three-Point Lighting
  const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 1.15);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.4);
  keyLight.position.set(4.5, 6.5, -4.5);
  scene.add(keyLight);

  const rimLeft = new THREE.DirectionalLight(0x22d3ee, 1.65);
  rimLeft.position.set(-5, 3.2, 3.8);
  scene.add(rimLeft);

  const rimRight = new THREE.DirectionalLight(0xfbbf24, 1.35);
  rimRight.position.set(4.8, 2.6, 4.2);
  scene.add(rimRight);

  // Sleek Circular Showroom Pedestal + Reflective Floor
  const floorGeo = new THREE.CircleGeometry(14, 48);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x0b0f1b,
    roughness: 0.28,
    metalness: 0.65,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.y = -0.02;
  scene.add(floor);

  const pedestalGeo = new THREE.CylinderGeometry(1.75, 1.9, PEDESTAL_TOP_Y, 48);
  const pedestalMat = new THREE.MeshStandardMaterial({
    color: 0x1e2436,
    roughness: 0.24,
    metalness: 0.78,
  });
  const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
  pedestal.position.y = PEDESTAL_TOP_Y / 2;
  scene.add(pedestal);

  const innerRingGeo = new THREE.RingGeometry(1.56, 1.62, 64);
  innerRingGeo.rotateX(-Math.PI / 2);
  const innerRingMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.85,
  });
  const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
  innerRing.position.y = PEDESTAL_TOP_Y + 0.004;
  scene.add(innerRing);

  const outerGlowGeo = new THREE.TorusGeometry(1.88, 0.024, 10, 64);
  outerGlowGeo.rotateX(Math.PI / 2);
  const outerGlowMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.9,
  });
  const outerGlow = new THREE.Mesh(outerGlowGeo, outerGlowMat);
  outerGlow.position.y = 0.03;
  scene.add(outerGlow);

  // State
  let currentBike: BikeType = initialBike;
  let currentTheme: TimeThemeId = initialTheme;
  let currentPose: GaragePose = 'idle';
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

  const applyTheme = (theme: TimeThemeId) => {
    currentTheme = theme;
    const isNight = theme === 'malam';
    const isSenja = theme === 'senja';

    if (skyTex) skyTex.dispose();
    skyTex = createSkyDomeTexture(theme);
    scene.background = skyTex;
    scene.fog = new THREE.FogExp2(isNight ? 0x090d1a : isSenja ? 0x2b193d : 0xc7e3fa, 0.038);

    if (envRT) envRT.dispose();
    envRT = buildStudioEnvMap(renderer, theme);
    scene.environment = envRT.texture;

    if (isNight) {
      hemi.intensity = 1.1;
      hemi.color.setHex(0xdbeafe);
      keyLight.color.setHex(0xfff7ed);
      keyLight.intensity = 2.35;
      rimLeft.color.setHex(0x22d3ee);
      rimLeft.intensity = 1.75;
      rimRight.color.setHex(0xe879f9);
      rimRight.intensity = 1.2;
      floorMat.color.setHex(0x0b0f1b);
      pedestalMat.color.setHex(0x1b2133);
      innerRingMat.color.setHex(0x22d3ee);
      outerGlowMat.color.setHex(0x22d3ee);
    } else if (isSenja) {
      hemi.intensity = 1.25;
      hemi.color.setHex(0xffedd5);
      keyLight.color.setHex(0xfde68a);
      keyLight.intensity = 2.7;
      rimLeft.color.setHex(0xfb923c);
      rimLeft.intensity = 1.6;
      rimRight.color.setHex(0xfbbf24);
      rimRight.intensity = 1.3;
      floorMat.color.setHex(0x1f172a);
      pedestalMat.color.setHex(0x2b233a);
      innerRingMat.color.setHex(0xfbbf24);
      outerGlowMat.color.setHex(0xfb923c);
    } else {
      hemi.intensity = 1.6;
      hemi.color.setHex(0xf0f9ff);
      keyLight.color.setHex(0xffffff);
      keyLight.intensity = 2.6;
      rimLeft.color.setHex(0x38bdf8);
      rimLeft.intensity = 1.05;
      rimRight.color.setHex(0xfef08a);
      rimRight.intensity = 0.9;
      floorMat.color.setHex(0x334155);
      pedestalMat.color.setHex(0x1e293b);
      innerRingMat.color.setHex(0x0ea5e9);
      outerGlowMat.color.setHex(0xfbbf24);
    }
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
    // Slight showroom lift on blob shadow so it never z-fights pedestal top
    rig.blobShadow.position.y = 0.015;
    scene.add(rig.root);
    activeRig = rig;
    synthetic = makeSyntheticRacer(bike);
    activeTris = countObjectTriangles(rig.modelGroup);
    onTriangleUpdate?.(activeTris);
  };

  const setCameraPreset = (preset: GarageCameraPreset) => {
    controls.target.set(0, 0.92, 0);
    if (preset === 'hero34') {
      camera.position.set(2.9, 1.85, -3.2);
    } else if (preset === 'chaseBack') {
      camera.position.set(0.0, 1.68, 3.85);
    } else {
      camera.position.set(3.8, 1.28, 0.15);
    }
    controls.update();
  };

  const resize = () => {
    if (disposed) return;
    const parent = canvas.parentElement;
    const w = parent ? parent.clientWidth : window.innerWidth;
    const h = parent ? parent.clientHeight : window.innerHeight;
    if (w <= 0 || h <= 0) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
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
      synthetic.steer = currentPose === 'idle' ? Math.sin(elapsed * 0.7) * 0.08 : 0;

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
      // Subtle ring pulse matching NOS overdrive
      const pulse = currentPose === 'nos' ? 0.75 + Math.sin(elapsed * 10) * 0.25 : 0.72 + Math.sin(elapsed * 2.4) * 0.14;
      innerRingMat.opacity = pulse;
      outerGlowMat.opacity = pulse;
    }

    controls.update();
    renderer.render(scene, camera);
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
      floorGeo.dispose();
      floorMat.dispose();
      pedestalGeo.dispose();
      pedestalMat.dispose();
      innerRingGeo.dispose();
      innerRingMat.dispose();
      outerGlowGeo.dispose();
      outerGlowMat.dispose();
      renderer.dispose();
    },
  };
}
