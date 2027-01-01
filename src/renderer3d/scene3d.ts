import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {
  getRoadCenterX,
  getRoadElevationY,
  getRoadYawAt,
  ROAD_HALF_WIDTH_METERS,
  UNITS_PER_METER,
} from '../shared/slametRiyadi';
import type {
  ItemCrateState,
  OilSlick,
  QualityTier,
  RacerState,
  RoadBarricade,
  SlametRiyadiRoute,
  TimeThemeId,
  TrafficVehicle,
} from '../shared/types';
import {
  createBataraKresnaTrain,
  createProceduralBikeRig,
  createTrafficMesh,
  updateBikeRigAnimation,
  type BikeRig3D,
} from './bikeBuilder';
import { buildSlametRiyadiWorld, type WorldHandles } from './landmarkBuilder';
import { RaceVfxPools } from './particleSystem';
import { PlanarMirrorRenderer } from './planarReflection';
import { createColorGradingBlurShader } from './shaders';
import { createBarricadeStripeTexture, createSkyDomeTexture } from './textures';

export interface RenderFrameInput {
  racers: readonly RacerState[];
  selfId: string;
  traffic: readonly TrafficVehicle[];
  crates: readonly ItemCrateState[];
  oilSlicks: readonly OilSlick[];
  barricades: readonly RoadBarricade[];
  railbusZ: number;
  dt: number;
  time: number;
  shakeIntensity: number;
  prefersReducedMotion: boolean;
}

function buildProceduralEnvMap(
  renderer: THREE.WebGLRenderer,
  themeId: TimeThemeId,
): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  const isNight = themeId === 'malam';
  const isSenja = themeId === 'senja';

  const skyGeo = new THREE.SphereGeometry(20, 12, 8);
  const skyTex = createSkyDomeTexture(themeId);
  const skyMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide });
  envScene.add(new THREE.Mesh(skyGeo, skyMat));

  const panelGeo = new THREE.PlaneGeometry(14, 6);
  const topPanel = new THREE.Mesh(
    panelGeo,
    new THREE.MeshBasicMaterial({
      color: isNight ? 0x38bdf8 : isSenja ? 0xffd166 : 0xffffff,
      side: THREE.DoubleSide,
    }),
  );
  topPanel.position.set(0, 10, -6);
  topPanel.lookAt(0, 0, 0);
  envScene.add(topPanel);

  const sideLeft = new THREE.Mesh(
    panelGeo,
    new THREE.MeshBasicMaterial({
      color: isNight ? 0xe879f9 : isSenja ? 0xfb923c : 0xbae6fd,
      side: THREE.DoubleSide,
    }),
  );
  sideLeft.position.set(-12, 2, 0);
  sideLeft.lookAt(0, 0, 0);
  envScene.add(sideLeft);

  const sideRight = new THREE.Mesh(
    panelGeo,
    new THREE.MeshBasicMaterial({
      color: isNight ? 0xfbbf24 : isSenja ? 0xfef08a : 0xe0f2fe,
      side: THREE.DoubleSide,
    }),
  );
  sideRight.position.set(12, 2, 0);
  sideRight.lookAt(0, 0, 0);
  envScene.add(sideRight);

  const envRT = pmrem.fromScene(envScene, 0.03);
  skyGeo.dispose();
  skyMat.dispose();
  skyTex.dispose();
  panelGeo.dispose();
  pmrem.dispose();
  return envRT.texture;
}

export class SlametRiyadi3DEngine {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private envMap: THREE.Texture;
  private camera: THREE.PerspectiveCamera;
  private world: WorldHandles;
  private vfx: RaceVfxPools;
  private heroGlowLight: THREE.PointLight;
  private mirror: PlanarMirrorRenderer;

  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private gradingPass: ShaderPass | null = null;

  private themeId: TimeThemeId;
  private qualityTier: QualityTier;

  private bikeRigs: Map<string, BikeRig3D> = new Map();
  private trafficMeshes: Map<number, THREE.Group> = new Map();
  private crateMeshes: Map<number, THREE.Mesh> = new Map();
  private oilMeshes: Map<string, THREE.Mesh> = new Map();
  private barricadeMeshes: Map<number, THREE.Group> = new Map();
  private barricadeStripeTex: THREE.CanvasTexture;
  private trainMesh: THREE.Group;

  private crateGeo = new THREE.OctahedronGeometry(0.95, 1);
  private crateMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xff6a00,
    emissiveIntensity: 1.5,
    roughness: 0.16,
    metalness: 0.85,
  });
  private oilGeo = new THREE.CircleGeometry(1.5, 20);
  private oilMat = new THREE.MeshStandardMaterial({
    color: 0x0f0f17,
    roughness: 0.08,
    metalness: 0.92,
    transparent: true,
    opacity: 0.9,
  });

  private currentFov = 58;
  private currentBank = 0;
  private camPos = new THREE.Vector3(0, 2.5, 6);
  private camLook = new THREE.Vector3(0, 1.35, -18);
  private contextLost = false;
  private onContextLostBound: (e: Event) => void;
  private onContextRestoredBound: () => void;

  constructor(
    canvas: HTMLCanvasElement,
    route: SlametRiyadiRoute,
    themeId: TimeThemeId,
    qualityTier: QualityTier,
  ) {
    this.canvas = canvas;
    this.themeId = themeId;
    this.qualityTier = qualityTier;
    this.oilGeo.rotateX(-Math.PI / 2);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: qualityTier !== 'lite',
      powerPreference: 'high-performance',
    });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = themeId === 'malam' ? 1.18 : 1.04;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();

    this.envMap = buildProceduralEnvMap(this.renderer, themeId);
    this.scene.environment = this.envMap;

    const isNight = themeId === 'malam';
    const fogColor = themeId === 'pagi' ? 0xbae6fd : themeId === 'senja' ? 0xd97742 : 0x0b1020;
    const fogDensity =
      qualityTier === 'lite' ? (isNight ? 0.0042 : 0.0034) : isNight ? 0.003 : 0.0023;
    this.scene.fog = new THREE.FogExp2(fogColor, fogDensity);

    this.camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.25, qualityTier === 'lite' ? 380 : 540);

    // Sky Dome
    const skyTex = createSkyDomeTexture(themeId);
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(480, 18, 12),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false }),
    );
    sky.name = 'skyDome';
    this.scene.add(sky);

    // Key & Rim Lights
    const hemi = new THREE.HemisphereLight(
      themeId === 'pagi' ? 0xe0f2fe : themeId === 'senja' ? 0xfed7aa : 0x64748b,
      themeId === 'malam' ? 0x1e1b4b : 0x451a03,
      themeId === 'malam' ? 0.92 : 1.25,
    );
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(
      themeId === 'pagi' ? 0xffffff : themeId === 'senja' ? 0xffb36b : 0x93c5fd,
      themeId === 'malam' ? 1.05 : 2.3,
    );
    sun.position.set(themeId === 'senja' ? -30 : 40, themeId === 'senja' ? 28 : 65, -90);
    this.scene.add(sun);

    if (isNight) {
      const rimFill = new THREE.DirectionalLight(0xe879f9, 0.65);
      rimFill.position.set(-40, 22, 30);
      this.scene.add(rimFill);
    }

    this.heroGlowLight = new THREE.PointLight(0x22d3ee, isNight ? 24 : 10, 18, 1.7);
    this.scene.add(this.heroGlowLight);

    // Clipped Planar Mirror Renderer (NO floating rectangle leaking onto sidewalks!)
    this.mirror = new PlanarMirrorRenderer(qualityTier === 'ultra' ? 512 : 320);

    this.world = buildSlametRiyadiWorld(
      this.scene,
      route,
      themeId,
      qualityTier,
      this.mirror.texture,
    );
    this.vfx = new RaceVfxPools(this.scene);

    this.trainMesh = createBataraKresnaTrain();
    this.scene.add(this.trainMesh);
    this.barricadeStripeTex = createBarricadeStripeTexture();

    this.initComposer();

    this.onContextLostBound = (e: Event) => {
      e.preventDefault();
      this.contextLost = true;
    };
    this.onContextRestoredBound = () => {
      this.contextLost = false;
      this.resize();
    };
    canvas.addEventListener('webglcontextlost', this.onContextLostBound);
    canvas.addEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.resize();
  }

  private initComposer(): void {
    const w = Math.max(1, this.canvas.clientWidth);
    const h = Math.max(1, this.canvas.clientHeight);
    const isNight = this.themeId === 'malam';

    // Safe WebGL2/Mobile RenderTarget (samples: 0 prevents black-screen MSAA FBO failures on mobile!)
    const useHalfFloat = this.renderer.capabilities.isWebGL2;
    let rt: THREE.WebGLRenderTarget;
    try {
      rt = new THREE.WebGLRenderTarget(w, h, {
        type: useHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
        samples: 0,
      });
    } catch {
      rt = new THREE.WebGLRenderTarget(w, h, {
        type: THREE.UnsignedByteType,
        samples: 0,
      });
    }

    this.composer = new EffectComposer(this.renderer, rt);
    this.composer.addPass(new RenderPass(this.scene, this.camera));

    const bloomStrength = isNight ? 0.56 : this.themeId === 'senja' ? 0.34 : 0.2;
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), bloomStrength, 0.52, 1.02);
    this.composer.addPass(this.bloomPass);

    this.gradingPass = new ShaderPass(createColorGradingBlurShader(this.themeId));
    this.composer.addPass(this.gradingPass);

    this.composer.addPass(new OutputPass());
  }

  public setQualityTier(tier: QualityTier): void {
    this.qualityTier = tier;
    this.camera.far = tier === 'lite' ? 380 : 540;
    this.camera.updateProjectionMatrix();
    const isNight = this.themeId === 'malam';
    this.world.wetUniforms.uReflectionStrength.value =
      tier === 'lite' ? 0 : isNight ? 0.85 : this.themeId === 'senja' ? 0.45 : 0;
    this.resize();
  }

  public resize(): void {
    const w = Math.max(1, this.canvas.clientWidth);
    const h = Math.max(1, this.canvas.clientHeight);
    const cap = this.qualityTier === 'lite' ? 1.25 : this.qualityTier === 'balanced' ? 1.5 : 2.0;
    const dpr = Math.min(cap, window.devicePixelRatio || 1);

    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();

    this.world.wetUniforms.uViewportSize.value.set(Math.floor(w * dpr), Math.floor(h * dpr));

    if (this.composer) {
      this.composer.setPixelRatio(dpr);
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.setSize(Math.floor(w * dpr * 0.5), Math.floor(h * dpr * 0.5));
    }
  }

  public emitMeleeSparks(laneX: number, z: number, colorHex = 0xffa500, count = 20): void {
    const zm = z / UNITS_PER_METER;
    const wx = getRoadCenterX(zm) + laneX * ROAD_HALF_WIDTH_METERS;
    const wy = getRoadElevationY(zm) + 1.1;
    this.vfx.emitSparks(new THREE.Vector3(wx, wy, -zm), count, colorHex);
  }

  public emitLandingVfx(laneX: number, z: number, crack = true): void {
    const zm = z / UNITS_PER_METER;
    const wx = getRoadCenterX(zm) + laneX * ROAD_HALF_WIDTH_METERS;
    const wy = getRoadElevationY(zm);
    this.vfx.emitDust(new THREE.Vector3(wx, wy + 0.1, -zm), 12);
    this.vfx.emitSparks(new THREE.Vector3(wx, wy + 0.3, -zm), 16, 0xfbbf24);
    if (crack) this.vfx.stampCrackDecal(wx, wy, -zm);
  }

  public emitBarricadeSmashVfx(laneX: number, z: number): void {
    const zm = z / UNITS_PER_METER;
    const wx = getRoadCenterX(zm) + laneX * ROAD_HALF_WIDTH_METERS;
    const wy = getRoadElevationY(zm);
    this.vfx.emitSparks(new THREE.Vector3(wx, wy + 0.85, -zm), 28, 0xff6a00);
    this.vfx.emitDust(new THREE.Vector3(wx, wy + 0.4, -zm), 10);
  }

  public renderFrame(input: RenderFrameInput): void {
    if (this.contextLost) return;
    const isNight = this.themeId === 'malam';
    const { racers, selfId, traffic, crates, oilSlicks, barricades, railbusZ, dt, time, shakeIntensity } = input;

    const selfRef = racers.find((r) => r.id === selfId);
    const trainNear = selfRef ? Math.abs(railbusZ - selfRef.z) < 5500 : false;
    this.world.update(time, trainNear);

    let selfRacer: RacerState | undefined;
    const shadowsToHide: THREE.Object3D[] = [this.world.roadMesh];

    for (const r of racers) {
      if (r.id === selfId) selfRacer = r;
      let rig = this.bikeRigs.get(r.id);
      if (!rig) {
        rig = createProceduralBikeRig(r.bike, r.color, r.name, r.id === selfId);
        this.bikeRigs.set(r.id, rig);
        this.scene.add(rig.root);
      }

      const zm = r.z / UNITS_PER_METER;
      const wx = getRoadCenterX(zm) + r.laneX * ROAD_HALF_WIDTH_METERS;
      const wy = getRoadElevationY(zm);
      const yaw = getRoadYawAt(zm);

      rig.root.position.set(wx, wy, -zm);
      rig.root.rotation.y = yaw;
      updateBikeRigAnimation(rig, r, dt, time, isNight);
      shadowsToHide.push(rig.blobShadow);

      if (r.onRailTrack && !r.airborne && r.speed > 450 && Math.random() < 0.4) {
        this.vfx.emitSparks(new THREE.Vector3(wx, wy + 0.15, -zm + 0.8), 2, 0xfde047);
      }
      if ((r.nosTier > 0 || r.nitroTimer > 0) && Math.random() < 0.55) {
        const sparkHex = r.nosTier === 3 ? 0xe879f9 : r.nosTier === 2 ? 0xfb923c : 0x22d3ee;
        this.vfx.emitSparks(new THREE.Vector3(wx, wy + 0.25, -zm + 1.15), 2, sparkHex);
      }
    }

    for (const car of traffic) {
      let mesh = this.trafficMeshes.get(car.id);
      if (!mesh) {
        mesh = createTrafficMesh(car.kind, car.color);
        this.trafficMeshes.set(car.id, mesh);
        this.scene.add(mesh);
      }
      const zm = car.z / UNITS_PER_METER;
      mesh.position.set(getRoadCenterX(zm) + car.laneX * ROAD_HALF_WIDTH_METERS, getRoadElevationY(zm), -zm);
      mesh.rotation.y = getRoadYawAt(zm);
    }

    const trainM = railbusZ / UNITS_PER_METER;
    this.trainMesh.position.set(getRoadCenterX(trainM) + 10.1, getRoadElevationY(trainM) + 0.15, -trainM);
    this.trainMesh.rotation.y = getRoadYawAt(trainM);

    for (const c of crates) {
      let mesh = this.crateMeshes.get(c.id);
      if (!mesh) {
        mesh = new THREE.Mesh(this.crateGeo, this.crateMat);
        this.crateMeshes.set(c.id, mesh);
        this.scene.add(mesh);
      }
      mesh.visible = c.respawnTimer <= 0;
      if (mesh.visible) {
        const zm = c.z / UNITS_PER_METER;
        mesh.position.set(
          getRoadCenterX(zm) + c.laneX * ROAD_HALF_WIDTH_METERS,
          getRoadElevationY(zm) + 1.25 + Math.sin(time * 4 + c.id) * 0.25,
          -zm,
        );
        mesh.rotation.y = time * 2.4 + c.id;
      }
    }

    const activeOilIds = new Set<string>();
    for (const o of oilSlicks) {
      activeOilIds.add(o.id);
      let mesh = this.oilMeshes.get(o.id);
      if (!mesh) {
        mesh = new THREE.Mesh(this.oilGeo, this.oilMat);
        this.oilMeshes.set(o.id, mesh);
        this.scene.add(mesh);
      }
      const zm = o.z / UNITS_PER_METER;
      mesh.position.set(getRoadCenterX(zm) + o.laneX * ROAD_HALF_WIDTH_METERS, getRoadElevationY(zm) + 0.06, -zm);
    }
    for (const [id, mesh] of this.oilMeshes.entries()) {
      if (!activeOilIds.has(id)) {
        this.scene.remove(mesh);
        this.oilMeshes.delete(id);
      }
    }

    // Sync Destructible Roadworks Barricades (board + 2 glowing HDR cones!)
    for (const bar of barricades) {
      let group = this.barricadeMeshes.get(bar.id);
      if (!group) {
        group = new THREE.Group();
        const board = new THREE.Mesh(
          new THREE.BoxGeometry(2.8, 0.56, 0.16),
          new THREE.MeshBasicMaterial({ map: this.barricadeStripeTex }),
        );
        board.position.set(0, 0.86, 0);
        group.add(board);

        const legMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 });
        for (const lx of [-1.1, 1.1]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.05, 6), legMat);
          leg.position.set(lx, 0.52, 0);
          group.add(leg);
        }

        const coneMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(0xff6a00).multiplyScalar(1.9),
          toneMapped: false,
        });
        for (const cx of [-1.75, 1.75]) {
          const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.72, 8), coneMat);
          cone.position.set(cx, 0.36, 0.2);
          group.add(cone);
        }
        this.barricadeMeshes.set(bar.id, group);
        this.scene.add(group);
      }
      group.visible = !bar.smashed;
      if (!bar.smashed) {
        const zm = bar.z / UNITS_PER_METER;
        group.position.set(getRoadCenterX(zm) + bar.laneX * ROAD_HALF_WIDTH_METERS, 0, -zm);
        group.rotation.y = getRoadYawAt(zm);
      }
    }

    if (selfRacer) {
      const zm = selfRacer.z / UNITS_PER_METER;
      const wx = getRoadCenterX(zm) + selfRacer.laneX * ROAD_HALF_WIDTH_METERS;
      const wy = getRoadElevationY(zm) + selfRacer.y * 0.55;
      const yaw = getRoadYawAt(zm);
      const isPortrait = this.camera.aspect < 0.85;

      const speedRatio = Math.min(1, selfRacer.speed / 1280);
      const tier = Math.max(selfRacer.nosTier, selfRacer.nitroTimer > 0 ? 2 : 0);

      // Forward direction for native -Z space
      const fwdX = -Math.sin(yaw);
      const fwdZ = -Math.cos(yaw);

      this.heroGlowLight.position.set(wx, wy + 0.9, -zm + 0.5);
      const glowHex =
        tier === 3
          ? 0xe879f9
          : tier === 2
            ? 0xfb923c
            : tier === 1
              ? 0x22d3ee
              : selfRacer.bike === 'matic'
                ? 0x22d3ee
                : 0xffb703;
      this.heroGlowLight.color.setHex(glowHex);
      this.heroGlowLight.intensity = (isNight ? 24 : 10) + tier * 12;

      let targetFov = input.prefersReducedMotion ? 60 : 58 + speedRatio * 10;
      if (!input.prefersReducedMotion) {
        if (tier === 1) targetFov = 70;
        else if (tier === 2) targetFov = 80;
        else if (tier === 3) targetFov = 88;
      }
      if (isPortrait) targetFov = Math.min(94, targetFov + 10);
      this.currentFov += (targetFov - this.currentFov) * Math.min(1, dt * 6.8);
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();

      const distBack = (isPortrait ? 6.9 : 5.2) + speedRatio * 0.65;
      const heightUp = isPortrait ? 2.85 : 2.15;

      const shakeX = shakeIntensity > 0 ? (Math.random() - 0.5) * shakeIntensity * 0.08 : 0;
      const shakeY = shakeIntensity > 0 ? (Math.random() - 0.5) * shakeIntensity * 0.08 : 0;
      const railRumble =
        selfRacer.onRailTrack && !selfRacer.airborne ? Math.sin(time * 62) * 0.065 : 0;

      const targetCam = new THREE.Vector3(
        wx - fwdX * distBack + shakeX,
        wy + heightUp + shakeY + railRumble,
        -zm - fwdZ * distBack,
      );
      const targetLook = new THREE.Vector3(wx + fwdX * 18, wy + 1.38, -zm + fwdZ * 18);

      this.camPos.lerp(targetCam, Math.min(1, dt * 12));
      this.camLook.lerp(targetLook, Math.min(1, dt * 14));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);

      const targetBank = input.prefersReducedMotion ? 0 : -selfRacer.steer * 0.048;
      this.currentBank += (targetBank - this.currentBank) * Math.min(1, dt * 8);
      this.camera.rotation.z += this.currentBank;

      const sky = this.scene.getObjectByName('skyDome');
      if (sky) sky.position.copy(this.camPos);

      this.vfx.update(dt, this.camPos);

      // Clipped Planar Reflection pass (only inside wet puddles on the curved road!)
      if (this.qualityTier !== 'lite' && (isNight || this.themeId === 'senja')) {
        this.mirror.render(this.renderer, this.scene, this.camera, shadowsToHide);
      }

      if (this.qualityTier === 'lite' || !this.composer || !this.gradingPass || !this.bloomPass) {
        this.renderer.render(this.scene, this.camera);
      } else {
        const blurIntensity = input.prefersReducedMotion
          ? 0
          : tier === 3
            ? 1.0
            : tier === 2
              ? 0.68
              : tier === 1
                ? 0.44
                : Math.max(0, (speedRatio - 0.62) * 0.72);
        const uInt = this.gradingPass.uniforms['uIntensity'];
        const uChr = this.gradingPass.uniforms['uChroma'];
        if (uInt) uInt.value = blurIntensity;
        if (uChr) uChr.value = tier === 3 ? 0.65 : tier === 2 ? 0.25 : 0;

        this.bloomPass.strength = (isNight ? 0.56 : this.themeId === 'senja' ? 0.34 : 0.2) + tier * 0.08;
        this.composer.render();
      }
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  public dispose(): void {
    this.canvas.removeEventListener('webglcontextlost', this.onContextLostBound);
    this.canvas.removeEventListener('webglcontextrestored', this.onContextRestoredBound);
    this.world.dispose();
    this.vfx.dispose();
    this.mirror.dispose();
    this.composer?.dispose();
    this.bloomPass?.dispose();
    this.envMap.dispose();
    this.crateGeo.dispose();
    this.crateMat.dispose();
    this.oilGeo.dispose();
    this.oilMat.dispose();
    this.barricadeStripeTex.dispose();
    this.renderer.dispose();
  }
}
