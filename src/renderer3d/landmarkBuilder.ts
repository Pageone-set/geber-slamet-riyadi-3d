import * as THREE from 'three';
import {
  getRoadCenterX,
  getRoadElevationY,
  getRoadYawAt,
  ROAD_HALF_WIDTH_METERS,
  UNITS_PER_METER,
} from '../shared/slametRiyadi';
import type { QualityTier, SlametRiyadiRoute, TimeThemeId } from '../shared/types';
import { createVolumetricConeMaterial, patchWetAsphaltWithPlanarReflection, type WetAsphaltUniforms } from './shaders';
import {
  createAsphaltTextures,
  createAwningStripeTexture,
  createBatikTexture,
  createBillboardTexture,
  createBrickPbrTextures,
  createBuildingTrimTexture,
  createCitywalkTexture,
  createRoofTilePbrTextures,
  createWindowFacadeTexture,
} from './textures';

export interface WorldHandles {
  group: THREE.Group;
  roadMesh: THREE.Mesh;
  wetUniforms: WetAsphaltUniforms;
  update: (time: number, trainNear?: boolean) => void;
  dispose: () => void;
}

function buildRibbonGeometry(
  startM: number,
  endM: number,
  stepM: number,
  xLeft: number,
  xRight: number,
  yOffset: number,
  uvRepeatZ: number,
): THREE.BufferGeometry {
  const steps = Math.floor((endM - startM) / stepM);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= steps; i += 1) {
    const m = startM + i * stepM;
    const cx = getRoadCenterX(m);
    const cy = getRoadElevationY(m) + yOffset;
    const v = (i * stepM) / uvRepeatZ;

    // Native Three.js -Z forward so +X is screen-RIGHT!
    positions.push(cx + xLeft, cy, -m);
    positions.push(cx + xRight, cy, -m);
    uvs.push(0, v);
    uvs.push(1, v);

    if (i < steps) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      // Upward-facing (+Y normal) triangle winding
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function placeAtRoad(obj: THREE.Object3D, zMeters: number, xOffset: number, yOffset = 0): void {
  const cx = getRoadCenterX(zMeters);
  const cy = getRoadElevationY(zMeters) + yOffset;
  const yaw = getRoadYawAt(zMeters);
  obj.position.set(cx + xOffset, cy, -zMeters);
  obj.rotation.y = yaw;
}

function createJogloRoofGeo(radius: number, height: number): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(radius, 0),
    new THREE.Vector2(radius * 0.72, height * 0.22),
    new THREE.Vector2(radius * 0.42, height * 0.56),
    new THREE.Vector2(radius * 0.16, height * 0.88),
    new THREE.Vector2(0.01, height),
  ];
  const geo = new THREE.LatheGeometry(pts, 4);
  geo.rotateY(Math.PI / 4);
  return geo;
}

function buildPurwosariStation(isNight: boolean, roofMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.48 });

  const wall = new THREE.Mesh(new THREE.BoxGeometry(11, 6.2, 36), wallMat);
  wall.position.set(3, 3.1, 0);
  g.add(wall);

  const canopyArch = new THREE.Mesh(
    new THREE.CylinderGeometry(3.4, 3.4, 35, 16, 1, true, 0, Math.PI),
    trimMat,
  );
  canopyArch.rotation.z = Math.PI / 2;
  canopyArch.rotation.x = Math.PI / 2;
  canopyArch.scale.set(1.0, 0.35, 1.0);
  canopyArch.position.set(-4.2, 4.4, 0);
  g.add(canopyArch);

  for (let z = -15; z <= 15; z += 5) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 4.3, 10), trimMat);
    col.position.set(-6.2, 2.15, z);
    g.add(col);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.16, 8, 12, Math.PI), trimMat);
    arch.rotation.y = Math.PI / 2;
    arch.position.set(-2.55, 2.6, z);
    g.add(arch);
  }

  const roof = new THREE.Mesh(createJogloRoofGeo(13.5, 4.8), roofMat);
  roof.scale.set(0.85, 1, 2.2);
  roof.position.set(3, 6.2, 0);
  g.add(roof);

  if (isNight) {
    const glow = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.32, 26, 6, 10),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(0xfef08a).multiplyScalar(1.9),
        toneMapped: false,
      }),
    );
    glow.rotation.x = Math.PI / 2;
    glow.position.set(-2.55, 3.5, 0);
    g.add(glow);
  }
  return g;
}

function buildSoloGrandMall(isNight: boolean, texturesToDispose: THREE.Texture[]): THREE.Group {
  const g = new THREE.Group();
  const win = createWindowFacadeTexture('#334155', '#38bdf8', isNight);
  texturesToDispose.push(win.map, win.normalMap, win.roughnessMap, win.metalnessMap, win.emissiveMap);

  // True PBR glass curtain-wall with isolated HDR emissive windows!
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    map: win.map,
    normalMap: win.normalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: win.roughnessMap,
    metalnessMap: win.metalnessMap,
    roughness: 1.0,
    metalness: 1.0,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: win.emissiveMap,
    emissiveIntensity: isNight ? 1.85 : 0,
  });

  const podium = new THREE.Mesh(new THREE.BoxGeometry(19, 10, 52), glassMat);
  podium.position.set(-3, 5, 0);
  g.add(podium);

  const tower = new THREE.Mesh(new THREE.BoxGeometry(15, 17, 42), glassMat);
  tower.position.set(-5, 18.5, 0);
  g.add(tower);

  const neonMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(isNight ? 0x22d3ee : 0x38bdf8).multiplyScalar(isNight ? 2.2 : 1.0),
    toneMapped: !isNight,
  });
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(19.6, 0.55, 52.6), neonMat);
  cornice.position.set(-3, 10.1, 0);
  g.add(cornice);

  const redFin = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.9, 24, 6, 10),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xe62e2d).multiplyScalar(isNight ? 1.9 : 1.0),
      toneMapped: !isNight,
    }),
  );
  redFin.position.set(5.2, 13, -16);
  g.add(redFin);

  const porteCochere = new THREE.Mesh(
    new THREE.CylinderGeometry(3.5, 3.5, 16, 12, 1, false, 0, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.2, metalness: 0.8 }),
  );
  porteCochere.rotation.z = Math.PI / 2;
  porteCochere.rotation.x = Math.PI / 2;
  porteCochere.scale.set(1.0, 0.22, 1.0);
  porteCochere.position.set(7.2, 4.6, 0);
  g.add(porteCochere);

  const signTex = createBillboardTexture('SOLO GRAND MALL', 'PURWOSARI · SLAMET RIYADI', '#0f172a', '#22d3ee');
  texturesToDispose.push(signTex);
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(0.6, 5.2, 18),
    new THREE.MeshBasicMaterial({
      map: signTex,
      color: new THREE.Color(0xffffff).multiplyScalar(isNight ? 1.35 : 1.0),
      toneMapped: !isNight,
    }),
  );
  sign.position.set(3.2, 24.5, 0);
  g.add(sign);

  return g;
}

function buildLojiGandrung(isNight: boolean, roofMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
  const greenTrim = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.46 });

  const terrace = new THREE.Mesh(
    new THREE.BoxGeometry(15.5, 0.9, 32),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 }),
  );
  terrace.position.set(2.5, 0.45, 0);
  g.add(terrace);

  const body = new THREE.Mesh(new THREE.BoxGeometry(13, 8.6, 30), whiteMat);
  body.position.set(3, 5.2, 0);
  g.add(body);

  for (let z = -11; z <= 11; z += 4.4) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.6, 0.6, 8), whiteMat);
    base.position.set(-4.3, 1.2, z);
    g.add(base);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 7.6, 12), whiteMat);
    col.position.set(-4.3, 5.0, z);
    g.add(col);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.4, 0.48, 8), whiteMat);
    cap.position.set(-4.3, 8.8, z);
    g.add(cap);
  }

  const ped = new THREE.Mesh(new THREE.ConeGeometry(7.6, 2.8, 3), whiteMat);
  ped.rotation.y = Math.PI / 2;
  ped.scale.set(0.38, 1, 1.32);
  ped.position.set(-4.2, 10.2, 0);
  g.add(ped);

  for (let z = -10; z <= 10; z += 5) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.8, 1.85), greenTrim);
    win.position.set(-3.55, 3.2, z);
    g.add(win);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.14, 8, 12, Math.PI), whiteMat);
    arch.rotation.y = Math.PI / 2;
    arch.position.set(-3.52, 4.6, z);
    g.add(arch);
  }

  const roof = new THREE.Mesh(createJogloRoofGeo(14.5, 4.8), roofMat);
  roof.scale.set(0.95, 1, 1.9);
  roof.position.set(3, 9.5, 0);
  g.add(roof);

  if (isNight) {
    const uplight = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.22, 24, 6, 8),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(0xfbbf24).multiplyScalar(2.0),
        toneMapped: false,
      }),
    );
    uplight.rotation.x = Math.PI / 2;
    uplight.position.set(-4.4, 1.1, 0);
    g.add(uplight);
  }
  return g;
}

function buildJogloSriwedari(isNight: boolean, roofMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c2d16, roughness: 0.68 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.68 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(15, 1.1, 30), creamMat);
  base.position.set(3.5, 0.55, 0);
  g.add(base);

  for (let z = -11; z <= 11; z += 5.5) {
    for (const px of [-2.2, 8.8]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 4.5, 10), woodMat);
      col.position.set(px, 3.25, z);
      g.add(col);
    }
  }

  const lowerRoof = new THREE.Mesh(createJogloRoofGeo(14.8, 3.6), roofMat);
  lowerRoof.scale.set(0.98, 1, 1.75);
  lowerRoof.position.set(3.5, 5.2, 0);
  g.add(lowerRoof);

  const upperRoof = new THREE.Mesh(createJogloRoofGeo(7.6, 5.0), roofMat);
  upperRoof.scale.set(0.85, 1, 1.45);
  upperRoof.position.set(3.5, 8.4, 0);
  g.add(upperRoof);

  if (isNight) {
    const bulbMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xfde047).multiplyScalar(2.2),
      toneMapped: false,
    });
    for (const lz of [-8, 0, 8]) {
      const glow = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), bulbMat);
      glow.position.set(-2.2, 4.6, lz);
      g.add(glow);
    }
  }
  return g;
}

function buildRadyaPustaka(
  roofMat: THREE.Material,
  texturesToDispose: THREE.Texture[],
  isDanarHadi = false,
): THREE.Group {
  const g = new THREE.Group();
  const ivoryMat = new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.65 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(12, 7.6, 24), ivoryMat);
  body.position.set(2.5, 3.8, 0);
  g.add(body);

  for (let z = -8; z <= 8; z += 5.3) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.42, 7.2, 12), ivoryMat);
    col.position.set(-4.0, 3.6, z);
    g.add(col);
  }

  const roof = new THREE.Mesh(createJogloRoofGeo(12.2, 4.2), roofMat);
  roof.scale.set(0.92, 1, 1.72);
  roof.position.set(2.5, 7.5, 0);
  g.add(roof);

  if (isDanarHadi) {
    const batikTex = createBatikTexture('#451a03', '#fbbf24');
    texturesToDispose.push(batikTex);
    const banner = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.1, 12, 12, 1, true, 0, Math.PI),
      new THREE.MeshStandardMaterial({ map: batikTex, roughness: 0.55, side: THREE.DoubleSide }),
    );
    banner.rotation.x = Math.PI / 2;
    banner.position.set(-4.35, 4.2, 0);
    g.add(banner);
  }
  return g;
}

function buildGladagFinishComplex(
  isNight: boolean,
  texturesToDispose: THREE.Texture[],
  volMaterials: THREE.ShaderMaterial[],
  sweepingBeams: { mesh: THREE.Mesh; baseRotZ: number; phase: number }[],
): THREE.Group {
  const g = new THREE.Group();

  // 1. Curved Multi-Ribbed HDR Neon Finish Arch!
  const archGeo = new THREE.TorusGeometry(11.4, 0.55, 12, 36, Math.PI);
  const archCyan = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x22d3ee).multiplyScalar(isNight ? 2.4 : 1.1),
    toneMapped: !isNight,
  });
  const archMagenta = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xe879f9).multiplyScalar(isNight ? 2.4 : 1.1),
    toneMapped: !isNight,
  });

  g.add(new THREE.Mesh(archGeo, archCyan));
  const innerArch = new THREE.Mesh(new THREE.TorusGeometry(10.6, 0.28, 10, 36, Math.PI), archMagenta);
  innerArch.position.set(0, 0, -0.7);
  g.add(innerArch);

  const archTex = createBillboardTexture('FINISH · GLADAG', 'TITIK NOL SOLO', '#090d16', '#22d3ee');
  texturesToDispose.push(archTex);
  const archBoard = new THREE.Mesh(
    new THREE.BoxGeometry(13.5, 2.2, 0.35),
    new THREE.MeshBasicMaterial({
      map: archTex,
      color: new THREE.Color(0xffffff).multiplyScalar(isNight ? 1.4 : 1.0),
      toneMapped: !isNight,
    }),
  );
  archBoard.position.set(0, 10.6, 0.3);
  g.add(archBoard);

  // Sweeping Upward Volumetric Spotlights slicing the night sky!
  const beamGeo = new THREE.ConeGeometry(2.9, 46, 14, 1, true);
  beamGeo.translate(0, 23, 0);
  const beamSpecs = [
    { x: -10, color: 0x22d3ee, rotZ: -0.24, phase: 0 },
    { x: -5, color: 0xfbbf24, rotZ: -0.1, phase: 1.4 },
    { x: 0, color: 0xe879f9, rotZ: 0.08, phase: 2.6 },
    { x: 5, color: 0x22d3ee, rotZ: 0.14, phase: 3.9 },
    { x: 10, color: 0xe879f9, rotZ: 0.25, phase: 5.1 },
  ];
  for (const b of beamSpecs) {
    const mat = createVolumetricConeMaterial(b.color, isNight ? 0.45 : 0.14);
    volMaterials.push(mat);
    const beam = new THREE.Mesh(beamGeo, mat);
    beam.position.set(b.x, 1.0, -2.5);
    beam.rotation.z = b.rotZ;
    g.add(beam);
    sweepingBeams.push({ mesh: beam, baseRotZ: b.rotZ, phase: b.phase });
  }

  // 2. Sculpted Patung Brigjen Slamet Riyadi (ahead beyond arch at -48!)
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(6.2, 7.6, 2.2, 24),
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.65 }),
  );
  plinth.position.set(0, 1.1, -48);
  g.add(plinth);
  const ped = new THREE.Mesh(
    new THREE.CylinderGeometry(2.2, 2.6, 4.4, 8),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55 }),
  );
  ped.position.set(0, 4.1, -48);
  g.add(ped);
  const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x1e3a32, roughness: 0.28, metalness: 0.85 });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.95, 2.6, 8, 12), bronzeMat);
  torso.position.set(0, 8.2, -48);
  g.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.66, 12, 12), bronzeMat);
  head.position.set(0, 10.6, -48);
  g.add(head);
  const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 2.2, 6, 8), bronzeMat);
  arm.position.set(0.75, 11.4, -48);
  arm.rotation.z = -0.25;
  g.add(arm);

  // 3. Bank Indonesia Solo (ribbed colonial dome — left/east backdrop)
  const biMat = new THREE.MeshStandardMaterial({ color: 0xfef9e7, roughness: 0.56 });
  const domeMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.24, metalness: 0.72 });
  const biMain = new THREE.Mesh(new THREE.BoxGeometry(28, 13, 18), biMat);
  biMain.position.set(-18, 6.5, -62);
  g.add(biMain);
  const biTower = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.9, 17, 16), biMat);
  biTower.position.set(-8, 8.5, -56);
  g.add(biTower);
  const domePts = [
    new THREE.Vector2(4.4, 0),
    new THREE.Vector2(4.2, 1.4),
    new THREE.Vector2(3.1, 3.2),
    new THREE.Vector2(1.4, 4.5),
    new THREE.Vector2(0.2, 5.8),
  ];
  const biDome = new THREE.Mesh(new THREE.LatheGeometry(domePts, 16), domeMat);
  biDome.position.set(-8, 17.0, -56);
  g.add(biDome);

  // 4. Benteng Vastenburg with TRUE PBR Weathered Brick (right/east backdrop!)
  const brick = createBrickPbrTextures('#b45309', '#57534e');
  texturesToDispose.push(brick.map, brick.normalMap, brick.roughnessMap);
  const brickMat = new THREE.MeshStandardMaterial({
    map: brick.map,
    normalMap: brick.normalMap,
    normalScale: new THREE.Vector2(1.5, 1.5),
    roughnessMap: brick.roughnessMap,
    roughness: 1.0,
  });
  const fortWall = new THREE.Mesh(new THREE.BoxGeometry(26, 6.8, 22), brickMat);
  fortWall.position.set(22, 3.4, -52);
  g.add(fortWall);
  const bastion = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 5.4, 7.6, 8), brickMat);
  bastion.position.set(11, 3.8, -43);
  g.add(bastion);
  for (let i = 0; i < 6; i += 1) {
    const merlon = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, 1.6), brickMat);
    merlon.position.set(12 + i * 3.8, 7.2, -41.5);
    g.add(merlon);
  }

  return g;
}

export function buildSlametRiyadiWorld(
  scene: THREE.Scene,
  route: SlametRiyadiRoute,
  themeId: TimeThemeId,
  qualityTier: QualityTier,
  reflectionTex: THREE.Texture,
): WorldHandles {
  const isNight = themeId === 'malam';
  const isSenja = themeId === 'senja';
  const group = new THREE.Group();
  const textures: THREE.Texture[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const volMaterials: THREE.ShaderMaterial[] = [];
  const sweepingBeams: { mesh: THREE.Mesh; baseRotZ: number; phase: number }[] = [];

  // Shared true PBR terracotta roof tile material
  const roofTex = createRoofTilePbrTextures('#b45309');
  textures.push(roofTex.map, roofTex.normalMap, roofTex.roughnessMap);
  const sharedRoofMat = new THREE.MeshStandardMaterial({
    map: roofTex.map,
    normalMap: roofTex.normalMap,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughnessMap: roofTex.roughnessMap,
    roughness: 1.0,
  });
  materials.push(sharedRoofMat);

  // 1. Surrounding terrain ground plane
  const groundGeo = new THREE.PlaneGeometry(800, 5400);
  groundGeo.rotateX(-Math.PI / 2);
  const groundMat = new THREE.MeshStandardMaterial({
    color: isNight ? 0x0b101b : isSenja ? 0x2c221d : 0x3b6e3f,
    roughness: 0.95,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.position.set(0, -0.35, -2400);
  group.add(ground);
  geometries.push(groundGeo);
  materials.push(groundMat);

  // 2. Main 4-Lane Wet Asphalt Ribbon: 100% OPAQUE + TRUE PBR + Clipped Planar Reflection!
  // Zero floating mirror rectangles leaking onto sidewalks/grass and zero transparency sorting bugs!
  const asphaltTex = createAsphaltTextures(themeId);
  textures.push(asphaltTex.map, asphaltTex.normalMap, asphaltTex.roughnessMap, asphaltTex.alphaMap);
  const roadGeo = buildRibbonGeometry(-40, 4920, 10, -ROAD_HALF_WIDTH_METERS, ROAD_HALF_WIDTH_METERS, 0.0, 18);
  const roadMat = new THREE.MeshStandardMaterial({
    map: asphaltTex.map,
    normalMap: asphaltTex.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: asphaltTex.roughnessMap,
    transparent: false,
    depthWrite: true,
    roughness: isNight ? 0.56 : isSenja ? 0.72 : 0.92,
    metalness: isNight ? 0.35 : isSenja ? 0.16 : 0.04,
  });
  const baseReflStrength =
    qualityTier === 'lite' ? 0 : isNight ? 0.85 : isSenja ? 0.45 : 0;
  const wetUniforms = patchWetAsphaltWithPlanarReflection(roadMat, reflectionTex, baseReflStrength);
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  group.add(roadMesh);
  geometries.push(roadGeo);
  materials.push(roadMat);

  // 3. Left Citywalk Utara
  const citywalkTex = createCitywalkTexture();
  textures.push(citywalkTex);
  const walkGeo = buildRibbonGeometry(-40, 4920, 10, -14.8, -8.05, 0.16, 14);
  const walkMat = new THREE.MeshStandardMaterial({ map: citywalkTex, roughness: 0.78 });
  group.add(new THREE.Mesh(walkGeo, walkMat));
  geometries.push(walkGeo);
  materials.push(walkMat);

  // 4. Right Rel Batara Kresna Gravel Bed & Instanced Wooden Sleepers
  const railBedGeo = buildRibbonGeometry(-40, 4920, 10, 8.05, 12.4, 0.02, 10);
  const railBedMat = new THREE.MeshStandardMaterial({ color: isNight ? 0x1e1d20 : 0x57534e, roughness: 0.96 });
  group.add(new THREE.Mesh(railBedGeo, railBedMat));
  geometries.push(railBedGeo);
  materials.push(railBedMat);

  const railSteelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.94 });
  materials.push(railSteelMat);
  for (const rx of [9.3, 10.9]) {
    const rGeo = buildRibbonGeometry(-40, 4880, 10, rx - 0.09, rx + 0.09, 0.18, 20);
    group.add(new THREE.Mesh(rGeo, railSteelMat));
    geometries.push(rGeo);
  }

  const sleeperGeo = new THREE.BoxGeometry(2.4, 0.1, 0.34);
  const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.9 });
  const sleeperCount = 1200;
  const sleepers = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < sleeperCount; i += 1) {
    placeAtRoad(dummy, i * 4.05, 10.1, 0.1);
    dummy.updateMatrix();
    sleepers.setMatrixAt(i, dummy.matrix);
  }
  sleepers.instanceMatrix.needsUpdate = true;
  group.add(sleepers);
  geometries.push(sleeperGeo);
  materials.push(sleeperMat);

  // 5. Tier A — 8 Verified Hero Landmarks!
  const purwosari = buildPurwosariStation(isNight, sharedRoofMat);
  placeAtRoad(purwosari, 110, 18.5);
  group.add(purwosari);

  const sgm = buildSoloGrandMall(isNight, textures);
  placeAtRoad(sgm, 1250, -19.5);
  group.add(sgm);

  const loji = buildLojiGandrung(isNight, sharedRoofMat);
  placeAtRoad(loji, 2050, 18.5);
  group.add(loji);

  const sriwedari = buildJogloSriwedari(isNight, sharedRoofMat);
  placeAtRoad(sriwedari, 2450, 19.0);
  group.add(sriwedari);

  const radya = buildRadyaPustaka(sharedRoofMat, textures, false);
  placeAtRoad(radya, 2740, 18.5);
  group.add(radya);

  const danarHadi = buildRadyaPustaka(sharedRoofMat, textures, true);
  placeAtRoad(danarHadi, 2940, 18.5);
  group.add(danarHadi);

  const gladag = buildGladagFinishComplex(isNight, textures, volMaterials, sweepingBeams);
  placeAtRoad(gladag, route.totalMeters - 20, 0);
  group.add(gladag);

  // 6. INSTANCED Overhead Neon Archway Tunnel (2 draw calls total!)
  const archTunnelGeo = new THREE.TorusGeometry(11.6, 0.36, 10, 28, Math.PI);
  const archSteelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.84 });
  const archGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(isNight ? 0x22d3ee : 0xfbbf24).multiplyScalar(isNight ? 2.2 : 1.0),
    toneMapped: !isNight,
  });
  const steelArchMesh = new THREE.InstancedMesh(archTunnelGeo, archSteelMat, 8);
  const glowArchMesh = new THREE.InstancedMesh(archTunnelGeo, archGlowMat, 8);
  let saIdx = 0;
  let gaIdx = 0;
  for (let tm = 3520; tm <= 3680; tm += 14) {
    placeAtRoad(dummy, tm, 0.4, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    if (tm % 28 === 0 && gaIdx < 8) {
      glowArchMesh.setMatrixAt(gaIdx++, dummy.matrix);
    } else if (saIdx < 8) {
      steelArchMesh.setMatrixAt(saIdx++, dummy.matrix);
    }
  }
  steelArchMesh.count = saIdx;
  glowArchMesh.count = gaIdx;
  steelArchMesh.instanceMatrix.needsUpdate = true;
  glowArchMesh.instanceMatrix.needsUpdate = true;
  group.add(steelArchMesh, glowArchMesh);
  geometries.push(archTunnelGeo);
  materials.push(archSteelMat, archGlowMat);

  // 7. INSTANCED Rukos, Hotels (True PBR!) & Organic Multi-Sphere Angsana Trees!
  const rukoGeo = new THREE.BoxGeometry(9.5, 9.6, 16);
  const rukoTex = createBuildingTrimTexture('#e5e0d5', '#c2410c');
  textures.push(rukoTex);
  const rukoMat = new THREE.MeshStandardMaterial({ map: rukoTex, roughness: 0.68 });
  const rukoMesh = new THREE.InstancedMesh(rukoGeo, rukoMat, 140);
  let rukoIdx = 0;

  const hotelGeo = new THREE.BoxGeometry(13.5, 25, 18.5);
  const hotelWin = createWindowFacadeTexture('#1e293b', '#fef08a', isNight);
  textures.push(hotelWin.map, hotelWin.normalMap, hotelWin.roughnessMap, hotelWin.metalnessMap, hotelWin.emissiveMap);
  const hotelMat = new THREE.MeshStandardMaterial({
    map: hotelWin.map,
    normalMap: hotelWin.normalMap,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: hotelWin.roughnessMap,
    metalnessMap: hotelWin.metalnessMap,
    roughness: 1.0,
    metalness: 1.0,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: hotelWin.emissiveMap,
    emissiveIntensity: isNight ? 1.75 : 0,
  });
  const hotelMesh = new THREE.InstancedMesh(hotelGeo, hotelMat, 48);
  let hotelIdx = 0;

  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.44, 4.4, 8);
  const foliageGeo = new THREE.SphereGeometry(2.6, 12, 10);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 });
  const foliageMat = new THREE.MeshStandardMaterial({ color: isNight ? 0x166534 : 0x22c55e, roughness: 0.8 });
  const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, 220);
  const foliageMesh = new THREE.InstancedMesh(foliageGeo, foliageMat, 600);
  let treeIdx = 0;
  let folIdx = 0;

  const rukoPalette = [0xfef3c7, 0xfecaca, 0xbfdbfe, 0xfed7aa, 0xe2e8f0];
  const greenPalette = isNight ? [0x14532d, 0x166534, 0x065f46] : [0x15803d, 0x16a34a, 0x4d7c0f];
  for (let m = 40; m < 4710; m += 38) {
    const nearRightHero =
      (m > 75 && m < 150) || (m > 2010 && m < 2090) || (m > 2410 && m < 2490) || (m > 2700 && m < 2990);
    const nearLeftHero = m > 1205 && m < 1295;

    if (!nearLeftHero) {
      if ((m < 900 || (m > 1300 && m < 1900)) && m % 76 === 40 && hotelIdx < 48) {
        const sY = 0.85 + (m % 5) * 0.14;
        placeAtRoad(dummy, m, -22, 12.5 * sY);
        dummy.scale.set(1, sY, 1);
        dummy.updateMatrix();
        hotelMesh.setMatrixAt(hotelIdx++, dummy.matrix);
      } else if (rukoIdx < 140) {
        const sY = 0.78 + (m % 4) * 0.14;
        placeAtRoad(dummy, m, -21, 4.8 * sY);
        dummy.scale.set(1, sY, 1);
        dummy.updateMatrix();
        rukoMesh.setMatrixAt(rukoIdx, dummy.matrix);
        rukoMesh.setColorAt(rukoIdx, new THREE.Color(rukoPalette[(m / 38) % rukoPalette.length | 0]!));
        rukoIdx += 1;
      }
    }

    if (!nearRightHero && rukoIdx < 140 && m % 76 !== 40) {
      const sY = 0.8 + ((m + 19) % 4) * 0.13;
      placeAtRoad(dummy, m, 20.5, 4.8 * sY);
      dummy.scale.set(1, sY, 1);
      dummy.updateMatrix();
      rukoMesh.setMatrixAt(rukoIdx, dummy.matrix);
      rukoMesh.setColorAt(rukoIdx, new THREE.Color(rukoPalette[(m / 19) % rukoPalette.length | 0]!));
      rukoIdx += 1;
    }

    if (treeIdx < 210 && folIdx + 3 < 600) {
      placeAtRoad(dummy, m + 12, -10.8, 2.2);
      dummy.scale.setScalar(0.92 + (m % 3) * 0.1);
      dummy.updateMatrix();
      trunkMesh.setMatrixAt(treeIdx++, dummy.matrix);

      const offsets: [number, number, number, number][] = [
        [0, 5.4, 0, 1.05],
        [-1.3, 4.8, 0.8, 0.78],
        [1.1, 4.9, -0.7, 0.72],
      ];
      for (const [ox, oy, oz, sc] of offsets) {
        placeAtRoad(dummy, m + 12 + oz, -10.8 + ox, oy);
        dummy.scale.set(sc, sc * 0.78, sc);
        dummy.updateMatrix();
        foliageMesh.setMatrixAt(folIdx, dummy.matrix);
        foliageMesh.setColorAt(folIdx, new THREE.Color(greenPalette[(folIdx + m) % greenPalette.length]!));
        folIdx += 1;
      }
    }
  }
  rukoMesh.count = rukoIdx;
  hotelMesh.count = hotelIdx;
  trunkMesh.count = treeIdx;
  foliageMesh.count = folIdx;
  rukoMesh.instanceMatrix.needsUpdate = true;
  if (rukoMesh.instanceColor) rukoMesh.instanceColor.needsUpdate = true;
  hotelMesh.instanceMatrix.needsUpdate = true;
  trunkMesh.instanceMatrix.needsUpdate = true;
  foliageMesh.instanceMatrix.needsUpdate = true;
  if (foliageMesh.instanceColor) foliageMesh.instanceColor.needsUpdate = true;
  group.add(rukoMesh, hotelMesh, trunkMesh, foliageMesh);
  geometries.push(rukoGeo, hotelGeo, trunkGeo, foliageGeo);
  materials.push(rukoMat, hotelMat, trunkMat, foliageMat);

  // 8. FULL INSTANCING: Streetlamps + HDR Bulbs + Animated Volumetric Cones + Merah-Putih Flags!
  // Replaces ~350 draw calls with just 5 draw calls total!
  const lampStep = qualityTier === 'lite' ? 95 : 58;
  const maxLamps = 180;
  const poleGeo = new THREE.CylinderGeometry(0.11, 0.18, 7.2, 8);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.38, metalness: 0.8 });
  const bulbGeo = new THREE.SphereGeometry(0.32, 10, 8);
  const bulbMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(isNight ? 0xfef08a : 0xfff7e1).multiplyScalar(isNight ? 2.4 : 1.0),
    toneMapped: !isNight,
  });
  const coneGeo = new THREE.ConeGeometry(4.8, 8.6, 12, 1, true);
  coneGeo.translate(0, -4.3, 0);
  const coneMat = createVolumetricConeMaterial(isSenja ? 0xfb923c : 0xfde68a, isNight ? 0.28 : 0.1);
  volMaterials.push(coneMat);

  const flagGeo = new THREE.PlaneGeometry(1.4, 0.48);
  const flagRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.65, side: THREE.DoubleSide });
  const flagWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65, side: THREE.DoubleSide });

  const poleIM = new THREE.InstancedMesh(poleGeo, poleMat, maxLamps);
  const bulbIM = new THREE.InstancedMesh(bulbGeo, bulbMat, maxLamps);
  const coneIM = new THREE.InstancedMesh(coneGeo, coneMat, maxLamps);
  const flagRedIM = new THREE.InstancedMesh(flagGeo, flagRedMat, 80);
  const flagWhiteIM = new THREE.InstancedMesh(flagGeo, flagWhiteMat, 80);

  let lampIdx = 0;
  let flagIdx = 0;
  const maxCones = qualityTier === 'lite' ? 24 : qualityTier === 'balanced' ? 80 : 160;
  let coneIdx = 0;

  for (let m = 30; m < 4740 && lampIdx < maxLamps; m += lampStep) {
    for (const sx of [-9.4, 13.0]) {
      if (lampIdx >= maxLamps) break;
      const dir = sx < 0 ? 1 : -1;

      placeAtRoad(dummy, m, sx, 3.6);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      poleIM.setMatrixAt(lampIdx, dummy.matrix);

      placeAtRoad(dummy, m, sx + dir * 0.9, 7.2);
      dummy.updateMatrix();
      bulbIM.setMatrixAt(lampIdx, dummy.matrix);

      if ((isNight || isSenja) && coneIdx < maxCones) {
        placeAtRoad(dummy, m, sx + dir * 0.9, 7.1);
        dummy.updateMatrix();
        coneIM.setMatrixAt(coneIdx++, dummy.matrix);
      }

      if (m % (lampStep * 3) === 30 && flagIdx < 80) {
        placeAtRoad(dummy, m, sx + dir * 0.85, 5.4);
        dummy.rotation.y += Math.PI * 0.08;
        dummy.updateMatrix();
        flagRedIM.setMatrixAt(flagIdx, dummy.matrix);
        placeAtRoad(dummy, m, sx + dir * 0.85, 4.92);
        dummy.rotation.y += Math.PI * 0.08;
        dummy.updateMatrix();
        flagWhiteIM.setMatrixAt(flagIdx, dummy.matrix);
        flagIdx += 1;
      }
      lampIdx += 1;
    }
  }
  poleIM.count = lampIdx;
  bulbIM.count = lampIdx;
  coneIM.count = coneIdx;
  flagRedIM.count = flagIdx;
  flagWhiteIM.count = flagIdx;
  poleIM.instanceMatrix.needsUpdate = true;
  bulbIM.instanceMatrix.needsUpdate = true;
  coneIM.instanceMatrix.needsUpdate = true;
  flagRedIM.instanceMatrix.needsUpdate = true;
  flagWhiteIM.instanceMatrix.needsUpdate = true;
  group.add(poleIM, bulbIM, coneIM, flagRedIM, flagWhiteIM);
  geometries.push(poleGeo, bulbGeo, coneGeo, flagGeo);
  materials.push(poleMat, bulbMat, coneMat, flagRedMat, flagWhiteMat);

  // 8b. Sun God-Ray Volumetric Shafts (for Pagi & Senja golden hour!)
  if (!isNight) {
    const shaftGeo = new THREE.ConeGeometry(8, 56, 12, 1, true);
    const shaftMat = createVolumetricConeMaterial(isSenja ? 0xffb36b : 0xe0f2fe, isSenja ? 0.14 : 0.08);
    volMaterials.push(shaftMat);
    const shaftIM = new THREE.InstancedMesh(shaftGeo, shaftMat, 12);
    for (let i = 0; i < 12; i += 1) {
      placeAtRoad(dummy, 280 + i * 380, isSenja ? -8 : 8, 22);
      dummy.rotation.z = isSenja ? -0.45 : 0.35;
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      shaftIM.setMatrixAt(i, dummy.matrix);
    }
    shaftIM.instanceMatrix.needsUpdate = true;
    group.add(shaftIM);
    geometries.push(shaftGeo);
    materials.push(shaftMat);
  }

  // 9. Ngarsopuro Overhead Catenary Lantern Strings (HDR Golden Lanterns for Bloom!)
  const lanternGeo = new THREE.SphereGeometry(0.42, 10, 8);
  const lanternMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xfbbf24).multiplyScalar(isNight ? 2.5 : 1.0),
    toneMapped: !isNight,
  });
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x334155 });
  const lanterns = new THREE.InstancedMesh(lanternGeo, lanternMat, 84);
  let lIdx = 0;

  for (let sm = 3060; sm <= 3900; sm += 60) {
    if (sm >= 3510 && sm <= 3695) continue;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-12.5, 7.1, 0),
      new THREE.Vector3(-4.0, 6.2, 0),
      new THREE.Vector3(4.0, 6.2, 0),
      new THREE.Vector3(12.5, 7.1, 0),
    ]);
    const wire = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.04, 5, false), wireMat);
    placeAtRoad(wire, sm, 0, 0);
    group.add(wire);

    for (let k = 0; k < 6 && lIdx < 84; k += 1) {
      const pt = curve.getPoint((k + 0.5) / 6);
      placeAtRoad(dummy, sm, pt.x, pt.y - 0.35);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      lanterns.setMatrixAt(lIdx++, dummy.matrix);
    }
  }
  lanterns.count = lIdx;
  lanterns.instanceMatrix.needsUpdate = true;
  group.add(lanterns);
  geometries.push(lanternGeo);
  materials.push(lanternMat, wireMat);

  // 10. Local Parody Billboards
  const boards = [
    { m: 320, x: -13.5, title: 'KOPI NGEBUT', sub: 'SOLO ESPRESSO 2-TAK', bg: '#1e1b4b', ac: '#fbbf24' },
    { m: 1620, x: 15.2, title: 'TIMLO TURBO', sub: 'GURIH SAMPAI FINISH', bg: '#450a0a', ac: '#38bdf8' },
    { m: 2620, x: -13.5, title: 'BATIK DRIFT', sub: 'HERITAGE SLAMET RIYADI', bg: '#064e3b', ac: '#fbbf24' },
    { m: 3820, x: 15.2, title: 'WEDANG NOS', sub: 'JAHE + SHOCKWAVE', bg: '#3b0764', ac: '#e879f9' },
  ];
  for (const b of boards) {
    const tex = createBillboardTexture(b.title, b.sub, b.bg, b.ac);
    textures.push(tex);
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(9.6, 3.6, 0.35),
      new THREE.MeshBasicMaterial({
        map: tex,
        color: new THREE.Color(0xffffff).multiplyScalar(isNight ? 1.25 : 1.0),
        toneMapped: !isNight,
      }),
    );
    placeAtRoad(panel, b.m, b.x, 7.2);
    panel.rotation.y += Math.PI * 0.08 * (b.x < 0 ? 1 : -1);
    group.add(panel);
  }

  // 11. Steel Asphalt Jump Ramps (slopes UPWARD toward -Z forward!)
  const rampMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.38, metalness: 0.8 });
  const arrowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x22d3ee).multiplyScalar(isNight ? 2.1 : 1.0),
    toneMapped: !isNight,
  });
  const barrelMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xe879f9).multiplyScalar(isNight ? 2.2 : 1.0),
    toneMapped: !isNight,
  });
  materials.push(rampMat, arrowMat, barrelMat);
  for (const ramp of route.ramps) {
    const wedge = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(ramp.width, 0.28, ramp.length), rampMat);
    deck.position.set(0, 1.0, 0);
    deck.rotation.x = 0.2;
    if (ramp.barrelRoll) deck.rotation.z = 0.2;
    wedge.add(deck);

    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(ramp.width * 0.85, 0.32, ramp.length * 0.9),
      ramp.barrelRoll ? barrelMat : arrowMat,
    );
    strip.position.set(0, 1.02, 0);
    strip.rotation.x = 0.2;
    if (ramp.barrelRoll) strip.rotation.z = 0.2;
    wedge.add(strip);

    placeAtRoad(wedge, ramp.z / UNITS_PER_METER, ramp.laneX * ROAD_HALF_WIDTH_METERS, 0);
    group.add(wedge);
  }

  // 12. INSTANCED Glowing Boost Pads (1 draw call!)
  const padGeo = new THREE.PlaneGeometry(3.2, 7.8);
  padGeo.rotateX(-Math.PI / 2);
  const padMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x22d3ee).multiplyScalar(isNight ? 2.2 : 1.1),
    transparent: true,
    opacity: 0.88,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    toneMapped: !isNight,
  });
  const padIM = new THREE.InstancedMesh(padGeo, padMat, route.boostPads.length);
  route.boostPads.forEach((pad, idx) => {
    placeAtRoad(dummy, pad.z / UNITS_PER_METER, pad.laneX * ROAD_HALF_WIDTH_METERS, 0.08);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    padIM.setMatrixAt(idx, dummy.matrix);
  });
  padIM.instanceMatrix.needsUpdate = true;
  padIM.renderOrder = 2;
  group.add(padIM);
  geometries.push(padGeo);
  materials.push(padMat);

  // 13. v5 Ruko Striped Shopfront Awnings (1 InstancedMesh!)
  const awningTex = createAwningStripeTexture();
  textures.push(awningTex);
  const awningGeo = new THREE.BoxGeometry(3.2, 0.16, 12.0);
  const awningMat = new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.72 });
  const awningIM = new THREE.InstancedMesh(awningGeo, awningMat, 120);
  let awnIdx = 0;
  for (let m = 40; m < 4700 && awnIdx < 120; m += 76) {
    placeAtRoad(dummy, m, -15.6, 3.8);
    dummy.rotation.z = -0.32;
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    awningIM.setMatrixAt(awnIdx++, dummy.matrix);
    if (awnIdx < 120) {
      placeAtRoad(dummy, m + 38, 15.1, 3.8);
      dummy.rotation.z = 0.32;
      dummy.updateMatrix();
      awningIM.setMatrixAt(awnIdx++, dummy.matrix);
    }
  }
  awningIM.count = awnIdx;
  awningIM.instanceMatrix.needsUpdate = true;
  group.add(awningIM);
  geometries.push(awningGeo);
  materials.push(awningMat);

  // 14. v5 Tenda Angkringan Solo along Citywalk Utara Shortcut (2 InstancedMesh!)
  const tentGeo = new THREE.BoxGeometry(2.8, 0.2, 4.4);
  const tentMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.75 });
  const cartLampGeo = new THREE.SphereGeometry(0.28, 8, 8);
  const cartLampMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xfde047).multiplyScalar(isNight ? 2.4 : 1.0),
    toneMapped: !isNight,
  });
  const angkringanMs = [2180, 2420, 2680, 2940, 3180, 3440, 3700, 3920];
  const tentIM = new THREE.InstancedMesh(tentGeo, tentMat, angkringanMs.length);
  const cartLampIM = new THREE.InstancedMesh(cartLampGeo, cartLampMat, angkringanMs.length);
  angkringanMs.forEach((am, i) => {
    placeAtRoad(dummy, am, -13.2, 2.35);
    dummy.rotation.z = -0.18;
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    tentIM.setMatrixAt(i, dummy.matrix);

    placeAtRoad(dummy, am, -12.6, 1.85);
    dummy.rotation.z = 0;
    dummy.updateMatrix();
    cartLampIM.setMatrixAt(i, dummy.matrix);
  });
  tentIM.instanceMatrix.needsUpdate = true;
  cartLampIM.instanceMatrix.needsUpdate = true;
  group.add(tentIM, cartLampIM);
  geometries.push(tentGeo, cartLampGeo);
  materials.push(tentMat, cartLampMat);

  // 15. v5 Rel Batara Kresna Flashing Warning Posts! (2 InstancedMesh!)
  const warnPoleGeo = new THREE.CylinderGeometry(0.08, 0.1, 3.2, 6);
  const warnPoleMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45, metalness: 0.5 });
  const warnLampGeo = new THREE.SphereGeometry(0.26, 8, 8);
  const warnLampMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xff2244).multiplyScalar(0.8),
    toneMapped: false,
  });
  const warnCount = 14;
  const warnPoleIM = new THREE.InstancedMesh(warnPoleGeo, warnPoleMat, warnCount);
  const warnLampIM = new THREE.InstancedMesh(warnLampGeo, warnLampMat, warnCount);
  for (let i = 0; i < warnCount; i += 1) {
    const wm = 220 + i * 330;
    placeAtRoad(dummy, wm, 8.45, 1.6);
    dummy.rotation.z = 0;
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    warnPoleIM.setMatrixAt(i, dummy.matrix);

    placeAtRoad(dummy, wm, 8.45, 3.25);
    dummy.updateMatrix();
    warnLampIM.setMatrixAt(i, dummy.matrix);
  }
  warnPoleIM.instanceMatrix.needsUpdate = true;
  warnLampIM.instanceMatrix.needsUpdate = true;
  group.add(warnPoleIM, warnLampIM);
  geometries.push(warnPoleGeo, warnLampGeo);
  materials.push(warnPoleMat, warnLampMat);

  scene.add(group);

  return {
    group,
    roadMesh,
    wetUniforms,
    update: (time: number, trainNear = false) => {
      for (const vm of volMaterials) {
        const uTime = vm.uniforms['uTime'];
        if (uTime) uTime.value = time;
      }
      for (const sb of sweepingBeams) {
        sb.mesh.rotation.z = sb.baseRotZ + Math.sin(time * 1.15 + sb.phase) * 0.22;
      }
      // Pulse red railway warning lights rapidly when Kereta Batara Kresna approaches!
      const pulse = trainNear
        ? Math.sin(time * 16) > 0
          ? 3.2
          : 0.4
        : 0.65 + Math.sin(time * 2.4) * 0.25;
      warnLampMat.color.setHex(0xff2244).multiplyScalar(pulse);
    },
    dispose: () => {
      textures.forEach((t) => t.dispose());
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      scene.remove(group);
    },
  };
}
