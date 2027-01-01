import * as THREE from 'three';
import { MELEE_ANIM_DURATION } from '../shared/physics3d';
import type { BikeType, RacerState, TrafficKind } from '../shared/types';
import { createVolumetricConeMaterial } from './shaders';
import {
  createBatikScarfTexture,
  createNameTagTexture,
  createRiderOutfitTexture,
} from './textures';

export interface BikeRig3D {
  root: THREE.Group;
  tiltGroup: THREE.Group;
  modelGroup: THREE.Group;
  frontWheel: THREE.Object3D;
  rearWheel: THREE.Object3D;
  forkGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftElbow: THREE.Group;
  rightElbow: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  flutterGroup: THREE.Group | null;
  visorGlowMat: THREE.MeshBasicMaterial;
  flameLeft: THREE.Mesh;
  flameRight: THREE.Mesh;
  flameMat: THREE.MeshBasicMaterial;
  rimGlowMat: THREE.MeshBasicMaterial;
  speedRibbonGroup: THREE.Group;
  speedRibbonMat: THREE.MeshBasicMaterial;
  shockwaveRing: THREE.Mesh;
  shockwaveMat: THREE.MeshBasicMaterial;
  headlightCone: THREE.Mesh;
  headlightMat: THREE.ShaderMaterial;
  blobShadow: THREE.Mesh;
  nameTagSprite: THREE.Sprite | null;
}

const TIRE_MAT = new THREE.MeshStandardMaterial({ color: 0x151821, roughness: 0.86, metalness: 0.08 });
const WHITEWALL_MAT = new THREE.MeshStandardMaterial({ color: 0xfef9e7, roughness: 0.58, metalness: 0.05 });
const CHROME_MAT = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.14, metalness: 0.94 });
const GOLD_MAT = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.2, metalness: 0.88 });
const DARK_METAL = new THREE.MeshStandardMaterial({ color: 0x262a38, roughness: 0.42, metalness: 0.72 });
const STEEL_MAT = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.34, metalness: 0.82 });
const ENGINE_ALU_MAT = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.38, metalness: 0.78 });
const CALIPER_RED_MAT = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.28, metalness: 0.55 });
const CALIPER_GOLD_MAT = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.24, metalness: 0.78 });
const SEAT_MAT = new THREE.MeshStandardMaterial({ color: 0x1f232e, roughness: 0.72, metalness: 0.1 });
const SHOCK_YELLOW_MAT = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.55 });
const CARBON_MAT = new THREE.MeshStandardMaterial({ color: 0x11151d, roughness: 0.34, metalness: 0.55 });
const HOSE_MAT = new THREE.MeshStandardMaterial({ color: 0x181b22, roughness: 0.68, metalness: 0.12 });
const WINDSCREEN_TINT_MAT = new THREE.MeshPhysicalMaterial({
  color: 0x1e293b,
  transparent: true,
  opacity: 0.52,
  roughness: 0.08,
  metalness: 0.1,
  clearcoat: 1.0,
  clearcoatRoughness: 0.04,
  side: THREE.DoubleSide,
});
const WINDSCREEN_CLEAR_MAT = new THREE.MeshPhysicalMaterial({
  color: 0xbae6fd,
  transparent: true,
  opacity: 0.4,
  roughness: 0.06,
  metalness: 0.08,
  clearcoat: 1.0,
  clearcoatRoughness: 0.04,
  side: THREE.DoubleSide,
});
const PLATE_MAT = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4, metalness: 0.15 });
const DASH_GLOW_MAT = new THREE.MeshBasicMaterial({
  color: new THREE.Color(0x38bdf8).multiplyScalar(1.6),
  toneMapped: false,
});

/**
 * Helper: smooth rounded rectangle THREE.Shape (replaces boxy silhouettes everywhere!)
 */
function roundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const cr = Math.min(r, hw, hh);
  s.moveTo(-hw + cr, -hh);
  s.lineTo(hw - cr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  s.lineTo(hw, hh - cr);
  s.quadraticCurveTo(hw, hh, hw - cr, hh);
  s.lineTo(-hw + cr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  s.lineTo(-hw, -hh + cr);
  s.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  return s;
}

/**
 * Curved TubeHelper for frames, exhausts, bull horns, handlebars, chains & aerodynamic ribbons!
 */
function buildCurvedTube(
  pts: [number, number, number][],
  radius: number,
  mat: THREE.Material,
  tubularSegs = 16,
  radialSegs = 8,
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const geo = new THREE.TubeGeometry(curve, tubularSegs, radius, radialSegs, false);
  return new THREE.Mesh(geo, mat);
}

/**
 * High-Detail Sculpted Motorcycle Wheel:
 * Rounded fat tire + optional whitewall (Vespa) + lathe rim hub + axle caps +
 * radial spokes + chrome brake disc rotor + HDR neon rim rings!
 */
function buildDetailedWheel(
  radius: number,
  tube: number,
  rimMat: THREE.Material,
  glowMat: THREE.Material,
  spokes = 10,
  whitewall = false,
): THREE.Group {
  const g = new THREE.Group();

  // Smooth thick tire
  const tireGeo = new THREE.TorusGeometry(radius * 0.78, tube, 18, 34);
  tireGeo.rotateY(Math.PI / 2);
  g.add(new THREE.Mesh(tireGeo, TIRE_MAT));

  // Optional classic whitewall ring (Vespa Scooterist signature)
  if (whitewall) {
    const wwGeo = new THREE.TorusGeometry(radius * 0.71, tube * 0.24, 10, 30);
    wwGeo.rotateY(Math.PI / 2);
    for (const side of [-1, 1]) {
      const ww = new THREE.Mesh(wwGeo, WHITEWALL_MAT);
      ww.position.x = side * tube * 0.76;
      g.add(ww);
    }
  }

  // Glowing neon/fire outer rim ring ("Aspal Brutal" signature)
  const ringGeo = new THREE.TorusGeometry(radius * 0.63, tube * 0.2, 10, 30);
  ringGeo.rotateY(Math.PI / 2);
  for (const side of [-1, 1]) {
    const ring = new THREE.Mesh(ringGeo, glowMat);
    ring.position.x = side * tube * 0.62;
    g.add(ring);
  }

  // Sculpted hub barrel + chrome axle nut caps
  const hubGeo = new THREE.CylinderGeometry(radius * 0.23, radius * 0.23, tube * 1.48, 16);
  hubGeo.rotateZ(Math.PI / 2);
  g.add(new THREE.Mesh(hubGeo, DARK_METAL));

  const capGeo = new THREE.CylinderGeometry(radius * 0.085, radius * 0.085, tube * 1.82, 8);
  capGeo.rotateZ(Math.PI / 2);
  g.add(new THREE.Mesh(capGeo, CHROME_MAT));

  // Radial spokes
  const spokeGeo = new THREE.CylinderGeometry(0.016, 0.022, radius * 0.56, 6);
  for (let i = 0; i < spokes; i += 1) {
    const a = (i / spokes) * Math.PI * 2;
    const sp = new THREE.Mesh(spokeGeo, rimMat);
    sp.position.set(0, Math.cos(a) * radius * 0.34, Math.sin(a) * radius * 0.34);
    sp.rotation.x = a;
    g.add(sp);
  }

  // Metallic drilled-look brake disc rotor + inner carrier ring
  const discGeo = new THREE.RingGeometry(radius * 0.22, radius * 0.44, 24);
  discGeo.rotateY(Math.PI / 2);
  const disc = new THREE.Mesh(discGeo, CHROME_MAT);
  disc.position.x = -tube * 0.74;
  g.add(disc);
  const discBack = disc.clone();
  discBack.rotation.y = Math.PI;
  discBack.position.x = -tube * 0.75;
  g.add(discBack);

  const carrierGeo = new THREE.TorusGeometry(radius * 0.24, 0.018, 6, 18);
  carrierGeo.rotateY(Math.PI / 2);
  const carrier = new THREE.Mesh(carrierGeo, rimMat);
  carrier.position.x = -tube * 0.76;
  g.add(carrier);

  return g;
}

/**
 * Non-spinning brake caliper mounted to fork/swingarm hugging the disc rotor.
 */
function buildBrakeCaliper(mat: THREE.Material, radius: number, tube: number): THREE.Mesh {
  const cal = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.075, 6, 10), mat);
  cal.position.set(-tube * 0.82, radius * 0.24, -radius * 0.28);
  cal.rotation.x = 0.55;
  return cal;
}

/**
 * Shared high-detail mechanical engine assembly:
 * Crankcase + angled cylinder block + 5 cooling fins + radiator + coolant hoses + footpegs!
 */
function buildEngineAssembly(
  bikeType: BikeType,
  isSport: boolean,
  isMatic: boolean,
  isVespa: boolean,
): THREE.Group {
  const g = new THREE.Group();

  // Crankcase lower core
  const crank = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.34, 8, 14), DARK_METAL);
  crank.rotation.x = Math.PI / 2;
  crank.scale.set(1.12, 0.86, 1.0);
  crank.position.set(0, 0.44, -0.04);
  g.add(crank);

  // Side clutch/magneto sculpted covers
  for (const sx of [-1, 1]) {
    const cover = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.145, 0.08, 16), ENGINE_ALU_MAT);
    cover.rotation.z = Math.PI / 2;
    cover.position.set(sx * 0.21, 0.44, -0.06);
    g.add(cover);
    const boltRing = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.012, 6, 12), CHROME_MAT);
    boltRing.rotation.y = Math.PI / 2;
    boltRing.position.set(sx * 0.25, 0.44, -0.06);
    g.add(boltRing);
  }

  // Angled cylinder block + 5 stacked horizontal cooling-fin discs
  const cylGroup = new THREE.Group();
  cylGroup.position.set(0, 0.56, 0.08);
  cylGroup.rotation.x = isSport ? 0.28 : bikeType === 'bebek' ? 1.15 : 0.45;
  const cylCore = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.125, 0.28, 14), ENGINE_ALU_MAT);
  cylGroup.add(cylCore);
  const finCount = isMatic || isVespa ? 4 : 5;
  for (let i = 0; i < finCount; i += 1) {
    const fy = -0.1 + i * (0.2 / Math.max(1, finCount - 1));
    const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.016, 14), STEEL_MAT);
    fin.position.y = fy;
    cylGroup.add(fin);
  }
  const headCap = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.08, 6, 10), CHROME_MAT);
  headCap.rotation.z = Math.PI / 2;
  headCap.position.y = 0.16;
  cylGroup.add(headCap);
  g.add(cylGroup);

  // Front radiator core + dual curved coolant hoses (Sport & Bebek & Matic)
  if (!isVespa) {
    const radShape = roundedRectShape(0.32, 0.24, 0.04);
    const radGeo = new THREE.ExtrudeGeometry(radShape, {
      depth: 0.045,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.01,
      bevelSegments: 2,
    });
    const rad = new THREE.Mesh(radGeo, STEEL_MAT);
    rad.position.set(0, 0.56, 0.34);
    rad.rotation.x = -0.22;
    g.add(rad);

    const radFrame = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.014, 6, 14),
      DARK_METAL,
    );
    radFrame.scale.set(1.25, 0.92, 1);
    radFrame.position.set(0, 0.56, 0.39);
    radFrame.rotation.x = -0.22;
    g.add(radFrame);

    for (const sx of [-1, 1]) {
      g.add(
        buildCurvedTube(
          [
            [sx * 0.16, 0.62, 0.32],
            [sx * 0.21, 0.59, 0.19],
            [sx * 0.16, 0.56, 0.08],
          ],
          0.018,
          HOSE_MAT,
          8,
          6,
        ),
      );
    }
  }

  // Metallic footpeg bars (placed accurately under rider boots!)
  const pegY = isMatic || isVespa ? 0.39 : 0.44;
  const pegZ = isMatic || isVespa ? 0.18 : -0.18;
  const pegHalfW = isMatic || isVespa ? 0.32 : 0.29;
  for (const sx of [-1, 1]) {
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.18, 8), CHROME_MAT);
    peg.rotation.z = Math.PI / 2;
    peg.position.set(sx * pegHalfW, pegY, pegZ);
    g.add(peg);
    const pegRubber = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.09, 6, 8), TIRE_MAT);
    pegRubber.rotation.z = Math.PI / 2;
    pegRubber.position.set(sx * (pegHalfW + 0.05), pegY, pegZ);
    g.add(pegRubber);
  }

  return g;
}

/**
 * Rear sprocket & dual drive-chain tubes (Sport & Bebek authentic detail).
 */
function buildChainDrive(wheelRadius: number, wheelbase: number): THREE.Group {
  const g = new THREE.Group();
  const rearZ = -wheelbase * 0.48;
  const xPos = 0.215;

  const rearSprocket = new THREE.Mesh(
    new THREE.CylinderGeometry(wheelRadius * 0.36, wheelRadius * 0.36, 0.02, 20),
    STEEL_MAT,
  );
  rearSprocket.rotation.z = Math.PI / 2;
  rearSprocket.position.set(xPos, wheelRadius, rearZ);
  g.add(rearSprocket);

  const frontSprocket = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.022, 12), DARK_METAL);
  frontSprocket.rotation.z = Math.PI / 2;
  frontSprocket.position.set(xPos, 0.45, -0.18);
  g.add(frontSprocket);

  // Upper & lower chain runs
  g.add(
    buildCurvedTube(
      [
        [xPos, wheelRadius + wheelRadius * 0.34, rearZ],
        [xPos, 0.535, -0.18],
      ],
      0.015,
      GOLD_MAT,
      6,
      6,
    ),
  );
  g.add(
    buildCurvedTube(
      [
        [xPos, wheelRadius - wheelRadius * 0.34, rearZ],
        [xPos, 0.365, -0.18],
      ],
      0.015,
      GOLD_MAT,
      6,
      6,
    ),
  );
  return g;
}

/**
 * Coiled rear shock absorber with stacked Torus spring rings + piggyback gas canister.
 */
function buildCoilShock(
  x: number,
  top: [number, number, number],
  bottom: [number, number, number],
  springMat: THREE.Material,
  canister = false,
): THREE.Group {
  const g = new THREE.Group();
  const topV = new THREE.Vector3(...top);
  const botV = new THREE.Vector3(...bottom);
  const midV = topV.clone().lerp(botV, 0.5);
  const dir = topV.clone().sub(botV);
  const len = dir.length();

  const innerRod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, len, 8), CHROME_MAT);
  innerRod.position.copy(midV);
  innerRod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  g.add(innerRod);

  const springGroup = new THREE.Group();
  springGroup.position.copy(midV);
  springGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  const coilCount = 6;
  for (let i = 0; i < coilCount; i += 1) {
    const cy = -len * 0.3 + i * ((len * 0.6) / (coilCount - 1));
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.011, 6, 12), springMat);
    coil.rotation.x = Math.PI / 2 + 0.14;
    coil.position.y = cy;
    springGroup.add(coil);
  }
  g.add(springGroup);

  if (canister) {
    const gas = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.09, 6, 10), GOLD_MAT);
    gas.position.set(x > 0 ? x + 0.035 : x - 0.035, top[1] - 0.05, top[2] - 0.045);
    gas.rotation.x = 0.2;
    g.add(gas);
  }

  return g;
}

/**
 * Rear tail-tidy bracket + rounded Indonesian-style license plate.
 */
function buildTailTidy(y: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.add(
    buildCurvedTube(
      [
        [0, y, z],
        [0, y - 0.12, z - 0.14],
        [0, y - 0.24, z - 0.2],
      ],
      0.018,
      DARK_METAL,
      6,
      6,
    ),
  );
  const plateShape = roundedRectShape(0.24, 0.12, 0.02);
  const plateGeo = new THREE.ExtrudeGeometry(plateShape, {
    depth: 0.012,
    bevelEnabled: false,
  });
  const plate = new THREE.Mesh(plateGeo, PLATE_MAT);
  plate.position.set(0, y - 0.24, z - 0.21);
  plate.rotation.x = -0.35;
  g.add(plate);
  return g;
}

/**
 * 100% Organic Sculpted Motorcycle + Hybrid 1:6 Lokal Road Rash Articulated Rider — ZERO BoxGeometry!
 */
export function createProceduralBikeRig(
  bikeType: BikeType,
  riderColorHex: string,
  name?: string,
  isSelf = false,
): BikeRig3D {
  const root = new THREE.Group();
  const tiltGroup = new THREE.Group();
  // Inner modelGroup rotates PI so local +Z nose faces native Three.js -Z forward!
  // Keeping tiltGroup in native -Z forward / +X screen-right makes lean, pitch & L/R punches 100% exact!
  const modelGroup = new THREE.Group();
  modelGroup.rotation.y = Math.PI;
  tiltGroup.add(modelGroup);
  root.add(tiltGroup);

  const isSport = bikeType === 'sport';
  const isMatic = bikeType === 'matic';
  const isVespa = bikeType === 'vespa';

  const paintHex = new THREE.Color(riderColorHex);
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: paintHex,
    roughness: 0.15,
    metalness: isMatic ? 0.46 : 0.76,
    clearcoat: 0.94,
    clearcoatRoughness: 0.08,
  });
  const pearlWhiteMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.16,
    metalness: 0.36,
    clearcoat: 0.92,
    clearcoatRoughness: 0.08,
  });
  const primaryBodyMat = isMatic ? pearlWhiteMat : paintMat;
  const trimMat = isSport || isVespa ? GOLD_MAT : isMatic ? GOLD_MAT : CHROME_MAT;
  const rimGlowHex = isSport ? 0xff6a00 : isMatic ? 0x22d3ee : isVespa ? 0xe879f9 : 0xfbbf24;
  const rimGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(rimGlowHex).multiplyScalar(2.1),
    transparent: true,
    opacity: 0.95,
    toneMapped: false,
  });

  const wheelRadius = isVespa ? 0.36 : isMatic ? 0.4 : 0.46;
  const wheelTube = isSport ? 0.16 : isMatic ? 0.15 : 0.125;
  const wheelbase = isVespa ? 1.44 : isSport ? 1.66 : 1.54;

  // 1. High-Detail Sculpted Wheels + Brake Calipers
  const rearWheel = buildDetailedWheel(wheelRadius, wheelTube, trimMat, rimGlowMat, 12, isVespa);
  rearWheel.position.set(0, wheelRadius, -wheelbase * 0.48);
  modelGroup.add(rearWheel);

  const rearCaliper = buildBrakeCaliper(
    isSport ? CALIPER_GOLD_MAT : CALIPER_RED_MAT,
    wheelRadius,
    wheelTube,
  );
  rearCaliper.position.z += -wheelbase * 0.48;
  rearCaliper.position.y += wheelRadius;
  modelGroup.add(rearCaliper);

  const forkGroup = new THREE.Group();
  forkGroup.position.set(0, wheelRadius, wheelbase * 0.48);
  modelGroup.add(forkGroup);

  const frontWheel = buildDetailedWheel(
    wheelRadius * 0.96,
    wheelTube * 0.88,
    trimMat,
    rimGlowMat,
    10,
    isVespa,
  );
  forkGroup.add(frontWheel);

  forkGroup.add(
    buildBrakeCaliper(
      isSport ? CALIPER_GOLD_MAT : CALIPER_RED_MAT,
      wheelRadius * 0.96,
      wheelTube * 0.88,
    ),
  );

  // Curved Front Fork Legs (USD Gold on Sport / Chrome Springer on Vespa) + Fender Arch
  for (const sx of [-0.175, 0.175]) {
    forkGroup.add(
      buildCurvedTube(
        [
          [sx, 0, 0],
          [sx * 0.95, 0.45, -0.09],
          [sx * 0.9, 0.82, -0.22],
        ],
        isSport ? 0.044 : 0.036,
        isSport ? GOLD_MAT : CHROME_MAT,
        10,
        8,
      ),
    );
    // Fork lower axle stanchion collar
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.05, 10), DARK_METAL);
    collar.position.set(sx * 0.97, 0.25, -0.05);
    collar.rotation.x = -0.24;
    forkGroup.add(collar);
  }
  if (isVespa) {
    // Classic Vespa chrome front springer coil shock!
    forkGroup.add(buildCoilShock(0.19, [0.19, 0.34, -0.04], [0.19, 0.04, 0.06], CHROME_MAT, false));
  }

  const fenderArc = new THREE.Mesh(
    new THREE.TorusGeometry(wheelRadius * 0.98, 0.088, 10, 18, Math.PI * 0.6),
    primaryBodyMat,
  );
  fenderArc.rotation.y = Math.PI / 2;
  fenderArc.rotation.x = -0.35;
  fenderArc.position.y = 0.02;
  forkGroup.add(fenderArc);
  if (isVespa) {
    // Chrome front mudguard crest
    const crest = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.18, 6, 8), CHROME_MAT);
    crest.rotation.x = 1.1;
    crest.position.set(0, wheelRadius + 0.1, 0.2);
    forkGroup.add(crest);
  }

  // Triple Clamp Crown + Instrument Cluster Dial + Swept Handlebars + Levers + Mirrors
  const tripleClamp = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.3, 6, 10), DARK_METAL);
  tripleClamp.rotation.z = Math.PI / 2;
  tripleClamp.position.set(0, 0.81, -0.21);
  forkGroup.add(tripleClamp);

  // Digital / Analog Speedo Instrument Cluster
  const dash = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.088, 0.05, 16), DARK_METAL);
  dash.position.set(0, 0.9, -0.17);
  dash.rotation.x = 0.68;
  forkGroup.add(dash);
  const dashFace = new THREE.Mesh(new THREE.CircleGeometry(0.066, 16), DASH_GLOW_MAT);
  dashFace.position.set(0, 0.922, -0.19);
  dashFace.rotation.x = -Math.PI / 2 + 0.68;
  forkGroup.add(dashFace);

  const gripY = isSport ? 0.74 : 0.82;
  const gripZ = isSport ? -0.28 : -0.3;
  const gripX = isSport ? 0.44 : 0.46;
  const hBar = buildCurvedTube(
    [
      [-gripX, gripY, gripZ],
      [-0.24, gripY + 0.07, -0.2],
      [0, gripY + 0.04, -0.18],
      [0.24, gripY + 0.07, -0.2],
      [gripX, gripY, gripZ],
    ],
    0.03,
    DARK_METAL,
    14,
    8,
  );
  forkGroup.add(hBar);

  for (const sx of [-1, 1]) {
    // Handlebar grip + bar-end glow cap
    const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.12, 6, 8), TIRE_MAT);
    grip.rotation.z = Math.PI / 2;
    grip.position.set(sx * gripX, gripY, gripZ);
    forkGroup.add(grip);
    const barEnd = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), rimGlowMat);
    barEnd.position.set(sx * (gripX + 0.08), gripY, gripZ);
    forkGroup.add(barEnd);

    // Brake / Clutch lever
    forkGroup.add(
      buildCurvedTube(
        [
          [sx * 0.34, gripY + 0.03, gripZ + 0.05],
          [sx * 0.46, gripY + 0.015, gripZ + 0.07],
        ],
        0.011,
        CHROME_MAT,
        6,
        6,
      ),
    );

    // Mirrors
    forkGroup.add(
      buildCurvedTube(
        [
          [sx * 0.34, gripY + 0.06, -0.24],
          [sx * 0.42, gripY + 0.22, -0.25],
        ],
        0.014,
        CHROME_MAT,
        6,
        6,
      ),
    );
    const mirror = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), trimMat);
    mirror.scale.set(1.25, 0.72, 0.34);
    mirror.position.set(sx * 0.43, gripY + 0.24, -0.25);
    forkGroup.add(mirror);
  }

  // 2. Curved Trellis Chassis, Engine Cooling Fins, Radiator, Footpegs & Rear Swingarm
  for (const sx of [-0.19, 0.19]) {
    modelGroup.add(
      buildCurvedTube(
        [
          [sx, wheelRadius, -wheelbase * 0.48],
          [sx * 1.16, 0.56, -0.22],
          [sx * 0.96, 0.88, 0.24],
          [sx * 0.72, 0.92, wheelbase * 0.4],
        ],
        isSport ? 0.046 : 0.04,
        isSport ? GOLD_MAT : DARK_METAL,
        14,
        8,
      ),
    );
    if (isSport) {
      // Secondary exposed truss strut
      modelGroup.add(
        buildCurvedTube(
          [
            [sx * 0.95, 0.88, 0.24],
            [sx * 1.1, 0.62, 0.04],
            [sx * 0.95, 0.48, -0.2],
          ],
          0.024,
          GOLD_MAT,
          8,
          6,
        ),
      );
    }
  }

  modelGroup.add(buildEngineAssembly(bikeType, isSport, isMatic, isVespa));
  if (isSport || bikeType === 'bebek') {
    modelGroup.add(buildChainDrive(wheelRadius, wheelbase));
  }

  // 3. Per-Class Sculpted Body Fairings & Hero Mechanical Features
  if (isSport) {
    // Layered sharp sport fairing + gold tank shoulder
    const fairing = new THREE.Shape();
    fairing.moveTo(-0.55, 0.1);
    fairing.quadraticCurveTo(0.05, 0.58, 0.78, 0.24);
    fairing.quadraticCurveTo(0.86, 0.0, 0.55, -0.18);
    fairing.quadraticCurveTo(-0.1, -0.22, -0.58, 0.0);
    const fGeo = new THREE.ExtrudeGeometry(fairing, {
      depth: 0.48,
      bevelEnabled: true,
      bevelThickness: 0.12,
      bevelSize: 0.09,
      bevelSegments: 4,
    });
    fGeo.rotateY(-Math.PI / 2);
    fGeo.translate(0.24, 0.68, 0.1);
    modelGroup.add(new THREE.Mesh(fGeo, paintMat));

    // Sculpted side fuel-tank knee recesses & carbon belly pan
    const tankCap = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), paintMat);
    tankCap.scale.set(1.08, 0.66, 1.38);
    tankCap.position.set(0, 1.0, 0.2);
    modelGroup.add(tankCap);
    const bellyPan = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.55, 8, 12), CARBON_MAT);
    bellyPan.rotation.x = Math.PI / 2;
    bellyPan.scale.set(1.15, 0.48, 1.0);
    bellyPan.position.set(0, 0.34, 0.14);
    modelGroup.add(bellyPan);

    // Tinted transparent aerodynamic windscreen
    const ws = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 14, 12, -Math.PI * 0.32, Math.PI * 0.64, Math.PI * 0.14, Math.PI * 0.36),
      WINDSCREEN_TINT_MAT,
    );
    ws.rotation.x = -0.35;
    ws.rotation.y = Math.PI / 2;
    ws.position.set(0, 1.02, 0.62);
    modelGroup.add(ws);

    // Golden bull-horn fairing accents
    for (const sx of [-1, 1]) {
      modelGroup.add(
        buildCurvedTube(
          [
            [sx * 0.22, 0.94, 0.74],
            [sx * 0.42, 1.06, 0.96],
            [sx * 0.52, 1.28, 1.04],
          ],
          0.044,
          GOLD_MAT,
          12,
          8,
        ),
      );
    }

    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 12), paintMat);
    tail.scale.set(0.92, 0.52, 2.1);
    tail.rotation.x = 0.26;
    tail.position.set(0, 0.95, -0.68);
    modelGroup.add(tail);

    // Monoshock tucked cleanly in frame
    modelGroup.add(buildCoilShock(0, [0, 0.72, -0.34], [0, 0.45, -0.58], CALIPER_RED_MAT, true));
    modelGroup.add(buildTailTidy(0.9, -0.98));
  } else if (isMatic) {
    // Wide maxi-scooter front apron + step-through footboard deck
    const pod = new THREE.Mesh(new THREE.CapsuleGeometry(0.27, 0.72, 12, 16), primaryBodyMat);
    pod.rotation.x = Math.PI * 0.42;
    pod.scale.set(1.12, 1.0, 0.96);
    pod.position.set(0, 0.74, 0.36);
    modelGroup.add(pod);

    const floorDeck = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.62, 8, 14), CARBON_MAT);
    floorDeck.rotation.x = Math.PI / 2;
    floorDeck.scale.set(1.32, 0.28, 1.0);
    floorDeck.position.set(0, 0.38, 0.08);
    modelGroup.add(floorDeck);

    // Tall clear touring windscreen
    const ws = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.32, 0.46, 16, 1, true, -Math.PI * 0.38, Math.PI * 0.76),
      WINDSCREEN_CLEAR_MAT,
    );
    ws.rotation.x = -0.34;
    ws.position.set(0, 1.24, 0.54);
    modelGroup.add(ws);

    // Sculpted gold boomerang side trim
    for (const sx of [-1, 1]) {
      modelGroup.add(
        buildCurvedTube(
          [
            [sx * 0.27, 0.92, 0.65],
            [sx * 0.36, 0.68, 0.08],
            [sx * 0.3, 0.78, -0.58],
            [sx * 0.2, 0.88, -0.92],
          ],
          0.072,
          GOLD_MAT,
          16,
          10,
        ),
      );
    }

    const rearShell = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 14), primaryBodyMat);
    rearShell.scale.set(0.96, 0.72, 1.65);
    rearShell.position.set(0, 0.74, -0.45);
    modelGroup.add(rearShell);

    // Left-side CVT transmission casing
    const cvt = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.56, 8, 12), ENGINE_ALU_MAT);
    cvt.rotation.x = Math.PI / 2;
    cvt.scale.set(0.66, 0.85, 1.0);
    cvt.position.set(0.24, 0.42, -0.45);
    modelGroup.add(cvt);

    // Rear passenger grab rail
    modelGroup.add(
      buildCurvedTube(
        [
          [-0.24, 0.9, -0.68],
          [-0.22, 0.98, -0.98],
          [0, 1.0, -1.06],
          [0.22, 0.98, -0.98],
          [0.24, 0.9, -0.68],
        ],
        0.026,
        DARK_METAL,
        14,
        8,
      ),
    );
    modelGroup.add(buildTailTidy(0.84, -0.96));
  } else if (isVespa) {
    // Authentic teardrop rear cowls with embossed cooling louver capsules
    const cowlGeo = new THREE.SphereGeometry(0.42, 18, 14);
    cowlGeo.scale(1.1, 0.76, 1.38);
    const cowl = new THREE.Mesh(cowlGeo, paintMat);
    cowl.position.set(0, 0.62, -0.44);
    modelGroup.add(cowl);

    for (const sx of [-1, 1]) {
      for (let i = 0; i < 3; i += 1) {
        const louver = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.24, 4, 8), DARK_METAL);
        louver.rotation.x = Math.PI / 2 + 0.08;
        louver.position.set(sx * 0.44, 0.58 + i * 0.055, -0.42 - i * 0.04);
        modelGroup.add(louver);
      }
    }

    // Steel curved legshield apron + chrome edge beading
    const apron = new THREE.Mesh(new THREE.CapsuleGeometry(0.29, 0.46, 10, 16), paintMat);
    apron.scale.set(1.26, 1, 0.56);
    apron.rotation.x = -0.22;
    apron.position.set(0, 0.72, 0.44);
    modelGroup.add(apron);

    modelGroup.add(
      buildCurvedTube(
        [
          [-0.36, 0.42, 0.24],
          [-0.38, 0.78, 0.42],
          [0, 1.06, 0.52],
          [0.38, 0.78, 0.42],
          [0.36, 0.42, 0.24],
        ],
        0.02,
        CHROME_MAT,
        20,
        8,
      ),
    );

    const floorDeck = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 0.48, 8, 12), DARK_METAL);
    floorDeck.rotation.x = Math.PI / 2;
    floorDeck.scale.set(1.32, 0.22, 1.0);
    floorDeck.position.set(0, 0.36, 0.06);
    modelGroup.add(floorDeck);

    // Classic chrome rear luggage rack + whitewall spare wheel
    modelGroup.add(
      buildCurvedTube(
        [
          [-0.22, 0.72, -0.82],
          [-0.22, 0.94, -1.04],
          [0.22, 0.94, -1.04],
          [0.22, 0.72, -0.82],
        ],
        0.018,
        CHROME_MAT,
        14,
        8,
      ),
    );
    const spare = buildDetailedWheel(0.27, 0.088, CHROME_MAT, rimGlowMat, 8, true);
    spare.rotation.y = Math.PI / 2;
    spare.position.set(0, 0.76, -1.06);
    modelGroup.add(spare);
  } else {
    // Bebek Garuda Road Race: slim underbone fairing + layered leg-shield wings
    const body = new THREE.Shape();
    body.moveTo(-0.52, -0.05);
    body.quadraticCurveTo(0.0, 0.38, 0.68, 0.32);
    body.quadraticCurveTo(0.55, -0.06, 0.1, -0.18);
    body.closePath();
    const bGeo = new THREE.ExtrudeGeometry(body, {
      depth: 0.32,
      bevelEnabled: true,
      bevelThickness: 0.09,
      bevelSize: 0.07,
      bevelSegments: 4,
    });
    bGeo.rotateY(-Math.PI / 2);
    bGeo.translate(0.16, 0.68, 0.0);
    modelGroup.add(new THREE.Mesh(bGeo, paintMat));

    for (const sx of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.42, 8, 12), GOLD_MAT);
      wing.rotation.x = -0.32;
      wing.scale.set(0.65, 1.0, 1.15);
      wing.position.set(sx * 0.25, 0.7, 0.42);
      modelGroup.add(wing);
    }

    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), paintMat);
    tail.scale.set(0.92, 0.62, 1.88);
    tail.position.set(0, 0.85, -0.62);
    modelGroup.add(tail);

    // Hero Bebek Road Race Twin Yellow Coilover Shocks with piggyback gas reservoirs!
    for (const sx of [-0.215, 0.215]) {
      modelGroup.add(
        buildCoilShock(
          sx,
          [sx, 0.8, -0.44],
          [sx, 0.46, -wheelbase * 0.45],
          SHOCK_YELLOW_MAT,
          true,
        ),
      );
    }
    modelGroup.add(buildTailTidy(0.84, -0.94));
  }

  // Ergonomic contoured saddle
  const seat = new THREE.Mesh(new THREE.CapsuleGeometry(0.195, 0.48, 8, 14), SEAT_MAT);
  seat.scale.set(1.06, 0.56, 1.0);
  seat.rotation.x = Math.PI / 2;
  seat.position.set(0, isSport ? 0.88 : 0.82, -0.22);
  modelGroup.add(seat);

  // Curved Exhaust Pipes + Perforated Heat Guard + Glowing Rim Tip
  const exhSides = isVespa ? [0.24] : [-0.27, 0.27];
  for (const sx of exhSides) {
    modelGroup.add(
      buildCurvedTube(
        [
          [sx * 0.5, 0.46, 0.16],
          [sx * 1.18, 0.44, -0.32],
          [sx * 1.2, 0.72, -0.96],
        ],
        0.056,
        isSport ? CARBON_MAT : trimMat,
        12,
        10,
      ),
    );
    const guard = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.28, 6, 10), CHROME_MAT);
    guard.rotation.x = 1.24;
    guard.position.set(sx * 1.22, 0.6, -0.68);
    guard.scale.set(0.5, 1.0, 1.0);
    modelGroup.add(guard);

    const tip = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.015, 8, 12), rimGlowMat);
    tip.position.set(sx * 1.2, 0.72, -0.96);
    modelGroup.add(tip);
  }

  // Dual LED Projector Headlights (Sport/Matic) or Classic Round Chrome Bezel (Vespa/Bebek)
  const lampMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xfff8dc).multiplyScalar(2.4),
    toneMapped: false,
  });
  if (isSport || isMatic) {
    for (const sx of [-0.14, 0.14]) {
      const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.018, 8, 16), DARK_METAL);
      bezel.position.set(sx, isMatic ? 0.96 : 0.92, isMatic ? 0.66 : 0.79);
      modelGroup.add(bezel);
      const lens = new THREE.Mesh(new THREE.SphereGeometry(0.078, 12, 10), lampMat);
      lens.scale.set(1.15, 0.72, 0.55);
      lens.position.set(sx, isMatic ? 0.96 : 0.92, isMatic ? 0.67 : 0.8);
      modelGroup.add(lens);
    }
    if (isMatic) {
      // Split LED DRL brows
      for (const sx of [-1, 1]) {
        modelGroup.add(
          buildCurvedTube(
            [
              [sx * 0.08, 1.06, 0.68],
              [sx * 0.24, 1.11, 0.62],
              [sx * 0.3, 1.16, 0.54],
            ],
            0.016,
            rimGlowMat,
            8,
            6,
          ),
        );
      }
    }
  } else {
    const bezel = new THREE.Mesh(
      new THREE.TorusGeometry(isVespa ? 0.155 : 0.145, 0.025, 10, 20),
      CHROME_MAT,
    );
    bezel.position.set(0, isVespa ? 1.04 : 0.92, isVespa ? 0.59 : 0.77);
    modelGroup.add(bezel);
    const headLamp = new THREE.Mesh(
      new THREE.SphereGeometry(isVespa ? 0.14 : 0.135, 14, 12),
      lampMat,
    );
    headLamp.scale.set(isVespa ? 1.0 : 1.18, 0.82, 0.55);
    headLamp.position.set(0, isVespa ? 1.04 : 0.92, isVespa ? 0.6 : 0.78);
    modelGroup.add(headLamp);
  }

  // HDR Taillight Strip
  const tailStrip = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.042, 0.24, 6, 8),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xff2244).multiplyScalar(2.6),
      toneMapped: false,
    }),
  );
  tailStrip.rotation.z = Math.PI / 2;
  tailStrip.position.set(0, isSport ? 0.96 : 0.85, -0.98);
  modelGroup.add(tailStrip);

  // 3-Tier NOS Flames
  const flameGeo = new THREE.ConeGeometry(0.18, 1.5, 10);
  flameGeo.rotateX(-Math.PI / 2);
  flameGeo.translate(0, 0, -0.75);
  const flameMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x22d3ee).multiplyScalar(2.5),
    transparent: true,
    opacity: 0.94,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const flameRight = new THREE.Mesh(flameGeo, flameMat);
  flameRight.position.set(0.3, 0.72, -0.98);
  flameRight.scale.setScalar(0.001);
  modelGroup.add(flameRight);

  const flameLeft = new THREE.Mesh(flameGeo, flameMat);
  flameLeft.position.set(-0.3, 0.72, -0.98);
  flameLeft.scale.setScalar(0.001);
  modelGroup.add(flameLeft);

  // Aerodynamic Speed Ribbons
  const speedRibbonGroup = new THREE.Group();
  const speedRibbonMat = new THREE.MeshBasicMaterial({
    color: isSport ? 0xfbbf24 : 0xe0f2fe,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  for (const sx of [-0.62, 0.62]) {
    speedRibbonGroup.add(
      buildCurvedTube(
        [
          [sx * 0.7, 1.15, 0.55],
          [sx * 1.15, 1.25, -0.2],
          [sx * 1.05, 0.92, -1.3],
          [sx * 0.82, 0.62, -2.5],
        ],
        0.018,
        speedRibbonMat,
        18,
        6,
      ),
    );
  }
  modelGroup.add(speedRibbonGroup);

  // NOS Lv.3 Shockwave Ring
  const shockwaveMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xe879f9).multiplyScalar(2.4),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const shockwaveRing = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.085, 10, 32), shockwaveMat);
  shockwaveRing.position.set(0, 0.9, -0.65);
  modelGroup.add(shockwaveRing);

  // Volumetric Headlight Cone
  const coneGeo = new THREE.ConeGeometry(3.4, 18, 16, 1, true);
  coneGeo.rotateX(-Math.PI / 2);
  coneGeo.translate(0, 0, 9.0);
  const headlightMat = createVolumetricConeMaterial(0xfff1c2, 0.0);
  const headlightCone = new THREE.Mesh(coneGeo, headlightMat);
  headlightCone.position.set(0, 0.76, 0.82);
  modelGroup.add(headlightCone);

  // =========================================================================
  // 4. HYBRID 1:6 LOKAL ROAD RASH ARTICULATED RIDERS (2-Segment Bent Limbs!)
  // =========================================================================
  const outfitTex = createRiderOutfitTexture(bikeType);
  const jacketMat = new THREE.MeshStandardMaterial({
    map: outfitTex,
    roughness: bikeType === 'bebek' ? 0.34 : 0.74,
    metalness: bikeType === 'bebek' ? 0.22 : 0.08,
  });
  const sleeveMat = new THREE.MeshStandardMaterial({
    color: isSport ? 0x161922 : isMatic ? 0x0d9488 : isVespa ? 0x4d5b36 : 0xdc2626,
    roughness: isSport ? 0.78 : isMatic ? 0.46 : isVespa ? 0.82 : 0.34,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: isVespa ? 0x25406b : bikeType === 'bebek' ? 0x1f2937 : 0x141821,
    roughness: 0.78,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: isSport ? 0x1c1917 : isMatic ? 0xf8fafc : isVespa ? 0x78350f : 0xdc2626,
    roughness: isSport ? 0.62 : 0.42,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: isMatic || isVespa ? 0xe2e8f0 : 0x111827,
    roughness: 0.8,
  });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x1e222d, roughness: 0.6 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc99672, roughness: 0.66 });

  // Seated Pelvis / Hips anchored cleanly on saddle
  const pelvis = new THREE.Mesh(new THREE.CapsuleGeometry(0.165, 0.2, 8, 12), pantsMat);
  pelvis.rotation.z = Math.PI / 2;
  pelvis.scale.set(0.85, 1.0, 0.96);
  pelvis.position.set(0, isSport ? 0.98 : 0.92, -0.22);
  modelGroup.add(pelvis);

  const torso = new THREE.Group();
  torso.position.set(0, isSport ? 1.02 : 0.96, -0.18);
  torso.rotation.x = isSport ? 0.48 : bikeType === 'bebek' ? 0.36 : isMatic ? 0.16 : 0.08;
  modelGroup.add(torso);

  // Athletic 1:6 tapered torso
  const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.195, 0.4, 12, 16), jacketMat);
  chest.scale.set(1.1, 1.0, 0.78);
  chest.position.set(0, 0.29, 0);
  torso.add(chest);

  // Neck cylinder
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.088, 0.14, 12), skinMat);
  neck.position.set(0, 0.56, 0.02);
  torso.add(neck);

  // Sleek 1:6 Proportionate Helmet (0.21m — non-chibi!)
  const helmetColor = isSport ? 0x1c1e26 : isMatic ? 0x06b6d4 : isVespa ? 0x5c3a21 : 0xdc2626;
  const helmetMat = new THREE.MeshPhysicalMaterial({
    color: helmetColor,
    roughness: isSport ? 0.56 : 0.14,
    metalness: isSport ? 0.26 : 0.42,
    clearcoat: isSport ? 0.2 : 0.94,
    clearcoatRoughness: 0.07,
  });
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.21, 24, 20), helmetMat);
  helmet.scale.set(0.95, 1.0, 1.08);
  helmet.position.set(0, 0.76, 0.04);
  torso.add(helmet);

  const visorHex = isSport ? 0xff6a00 : isMatic ? 0x22d3ee : isVespa ? 0xfbbf24 : 0xfacc15;
  const visorGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(visorHex).multiplyScalar(2.1),
    toneMapped: false,
  });
  let flutterGroup: THREE.Group | null = null;

  if (isSport) {
    // ---- RIDER 1: Streetfighter Cakil ----
    // Angular Cakil chin-guard + forehead vents + thick goggle strap + dual-frame HDR orange goggles
    const chinGuard = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.17, 6, 12), helmetMat);
    chinGuard.rotation.z = Math.PI / 2;
    chinGuard.position.set(0, 0.65, 0.19);
    torso.add(chinGuard);
    for (const vx of [-0.07, 0.07]) {
      const vent = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.06, 4, 6), DARK_METAL);
      vent.rotation.x = Math.PI / 2;
      vent.position.set(vx, 0.89, 0.17);
      torso.add(vent);
    }
    const goggleStrap = new THREE.Mesh(new THREE.TorusGeometry(0.214, 0.025, 6, 22), DARK_METAL);
    goggleStrap.rotation.x = Math.PI / 2;
    goggleStrap.position.set(0, 0.77, 0.03);
    torso.add(goggleStrap);
    const goggleFrame = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.15, 6, 10), DARK_METAL);
    goggleFrame.rotation.z = Math.PI / 2;
    goggleFrame.position.set(0, 0.77, 0.215);
    torso.add(goggleFrame);
    const goggleLens = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.13, 6, 10), visorGlowMat);
    goggleLens.rotation.z = Math.PI / 2;
    goggleLens.position.set(0, 0.77, 0.232);
    torso.add(goggleLens);

    // Bunched black hoodie collar behind neck + layered denim vest shoulder lapels
    const hoodRoll = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.048, 8, 16, Math.PI * 1.4), sleeveMat);
    hoodRoll.rotation.x = Math.PI / 2 + 0.3;
    hoodRoll.rotation.z = Math.PI * 0.8;
    hoodRoll.position.set(0, 0.54, -0.04);
    torso.add(hoodRoll);
    const vestCollar = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.22, 6, 8), new THREE.MeshStandardMaterial({ color: 0x2c3e55, roughness: 0.82 }));
    vestCollar.rotation.z = Math.PI / 2;
    vestCollar.position.set(0, 0.5, -0.14);
    torso.add(vestCollar);
  } else if (isMatic) {
    // ---- RIDER 2: Sunmori Techwear ----
    // Dark recessed visor + glowing cyan HDR strip + top aero vents
    const darkVisor = new THREE.Mesh(
      new THREE.SphereGeometry(0.206, 16, 12, -Math.PI * 0.42, Math.PI * 0.84, Math.PI * 0.3, Math.PI * 0.36),
      CARBON_MAT,
    );
    darkVisor.rotation.y = Math.PI / 2;
    darkVisor.position.set(0, 0.76, 0.045);
    torso.add(darkVisor);
    const visorTrim = new THREE.Mesh(
      new THREE.SphereGeometry(0.208, 16, 8, -Math.PI * 0.38, Math.PI * 0.76, Math.PI * 0.43, Math.PI * 0.1),
      visorGlowMat,
    );
    visorTrim.rotation.y = Math.PI / 2;
    visorTrim.position.set(0, 0.76, 0.048);
    torso.add(visorTrim);

    // High-collar techwear ring
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.135, 0.1, 14), sleeveMat);
    collar.position.set(0, 0.53, 0.01);
    torso.add(collar);

    // Crossbody black sling bag across rider's BACK with metallic buckle & zip strip
    torso.add(
      buildCurvedTube(
        [
          [0.19, 0.55, -0.05],
          [0.02, 0.32, -0.195],
          [-0.2, 0.13, -0.11],
        ],
        0.024,
        DARK_METAL,
        12,
        6,
      ),
    );
    const buckle = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.036, 4, 8), CHROME_MAT);
    buckle.position.set(0.12, 0.45, -0.145);
    buckle.rotation.z = -0.6;
    torso.add(buckle);
    const pouch = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.23, 8, 12), CARBON_MAT);
    pouch.rotation.z = -0.58;
    pouch.scale.set(0.92, 1.0, 0.72);
    pouch.position.set(-0.04, 0.28, -0.19);
    torso.add(pouch);
    const bagZip = new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.18, 4, 6), visorGlowMat);
    bagZip.rotation.z = -0.58;
    bagZip.position.set(-0.04, 0.28, -0.245);
    torso.add(bagZip);

    // Dual-strand fluttering cyan cyber ribbon streaming off helmet rear
    flutterGroup = new THREE.Group();
    flutterGroup.position.set(0, 0.83, -0.17);
    const ribMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x22d3ee).multiplyScalar(1.9),
      toneMapped: false,
    });
    flutterGroup.add(
      buildCurvedTube(
        [
          [0.02, 0, 0],
          [0.06, -0.05, -0.3],
          [-0.04, -0.12, -0.66],
          [0.05, -0.08, -0.98],
        ],
        0.022,
        ribMat,
        14,
        6,
      ),
    );
    flutterGroup.add(
      buildCurvedTube(
        [
          [-0.03, -0.02, 0],
          [-0.07, -0.08, -0.24],
          [0.03, -0.16, -0.56],
        ],
        0.014,
        pearlWhiteMat,
        10,
        6,
      ),
    );
    torso.add(flutterGroup);
  } else if (isVespa) {
    // ---- RIDER 4: Scooterist Bogo Solo ----
    // Lower sculpted chin/face beneath open-face Bogo helmet + stitched rim beading
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), skinMat);
    face.scale.set(0.88, 0.92, 0.92);
    face.position.set(0, 0.68, 0.08);
    torso.add(face);
    const bogoTrim = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.018, 6, 22), new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: 0.72 }));
    bogoTrim.rotation.x = Math.PI * 0.64;
    bogoTrim.position.set(0, 0.72, 0.06);
    torso.add(bogoTrim);
    const peak = new THREE.Mesh(new THREE.SphereGeometry(0.175, 12, 10), DARK_METAL);
    peak.scale.set(1.06, 0.28, 0.55);
    peak.position.set(0, 0.83, 0.19);
    torso.add(peak);

    // Chrome twin-ring aviator goggles with warm amber HDR glow
    for (const gx of [-0.072, 0.072]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.014, 6, 14), CHROME_MAT);
      ring.position.set(gx, 0.85, 0.22);
      torso.add(ring);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.046, 12), visorGlowMat);
      lens.position.set(gx, 0.85, 0.226);
      torso.add(lens);
    }

    // Folded olive parka collar
    const parkaCollar = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.036, 8, 16), sleeveMat);
    parkaCollar.rotation.x = Math.PI / 2 + 0.18;
    parkaCollar.position.set(0, 0.52, 0.0);
    torso.add(parkaCollar);

    // Multi-strand fluttering Solo Batik neck scarf (procedural Parang/Kawung texture!)
    const batikTex = createBatikScarfTexture();
    const scarfMat = new THREE.MeshStandardMaterial({ map: batikTex, roughness: 0.76 });
    const neckWrap = new THREE.Mesh(new THREE.TorusGeometry(0.132, 0.042, 8, 18), scarfMat);
    neckWrap.rotation.x = Math.PI / 2 + 0.15;
    neckWrap.position.set(0, 0.55, 0.01);
    torso.add(neckWrap);

    flutterGroup = new THREE.Group();
    flutterGroup.position.set(0, 0.55, -0.12);
    flutterGroup.add(
      buildCurvedTube(
        [
          [0.04, 0, 0],
          [0.09, -0.05, -0.28],
          [-0.02, -0.12, -0.6],
          [0.07, -0.07, -0.9],
        ],
        0.045,
        scarfMat,
        14,
        8,
      ),
    );
    flutterGroup.add(
      buildCurvedTube(
        [
          [-0.05, -0.02, -0.01],
          [-0.09, -0.09, -0.28],
          [0.02, -0.16, -0.58],
        ],
        0.032,
        scarfMat,
        12,
        8,
      ),
    );
    torso.add(flutterGroup);
  } else {
    // ---- RIDER 3: Joki Road Race ----
    const visor = new THREE.Mesh(
      new THREE.SphereGeometry(0.205, 16, 12, -Math.PI * 0.4, Math.PI * 0.8, Math.PI * 0.32, Math.PI * 0.34),
      visorGlowMat,
    );
    visor.rotation.y = Math.PI / 2;
    visor.position.set(0, 0.76, 0.05);
    torso.add(visor);

    // Rear aerodynamic helmet spoiler (gold + translucent wing)
    const spoiler = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), GOLD_MAT);
    spoiler.scale.set(0.95, 0.3, 1.55);
    spoiler.position.set(0, 0.9, -0.17);
    torso.add(spoiler);

    // Shoulder armor caps + aerodynamic back speed hump ("punuk balap")
    for (const sx of [-1, 1]) {
      const armor = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), CARBON_MAT);
      armor.scale.set(1.0, 0.7, 1.2);
      armor.position.set(sx * 0.23, 0.48, 0.01);
      torso.add(armor);
    }
    const hump = new THREE.Mesh(new THREE.CapsuleGeometry(0.112, 0.22, 8, 12), jacketMat);
    hump.scale.set(1.0, 1.0, 0.68);
    hump.position.set(0, 0.42, -0.165);
    torso.add(hump);
  }

  // ---- 2-SEGMENT BENT ARMS (Shoulders → Upper Arm → Elbow → Forearm → Glove on Grip!) ----
  const upperArmMat = sleeveMat;
  const forearmMat = isSport ? skinMat : sleeveMat;

  const buildArm = (side: 1 | -1): { arm: THREE.Group; elbow: THREE.Group } => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.24, 0.45, 0.02);

    // Shoulder deltoid cap
    arm.add(new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 8), upperArmMat));

    // Upper arm extending slightly out & forward to elbow
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.22, 8, 10), upperArmMat);
    upper.rotation.x = Math.PI / 2;
    upper.position.set(side * 0.05, -0.05, 0.14);
    upper.rotation.y = side * 0.26;
    arm.add(upper);

    // Elbow joint pivot
    const elbow = new THREE.Group();
    elbow.position.set(side * 0.09, -0.09, 0.26);
    elbow.add(new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), forearmMat));

    // Forearm angling inward & forward right onto the handlebar grip
    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.22, 8, 10), forearmMat);
    forearm.rotation.x = Math.PI / 2;
    forearm.position.set(side * 0.06, 0.02, 0.14);
    forearm.rotation.y = side * 0.12;
    elbow.add(forearm);

    // Gloved hand + thumb wrapped around grip
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 10), gloveMat);
    glove.position.set(side * 0.09, 0.03, 0.28);
    elbow.add(glove);
    if (isSport) {
      // Knuckle guard gold accent on fingerless streetfighter gloves
      const knuckle = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.07, 4, 6), GOLD_MAT);
      knuckle.rotation.z = Math.PI / 2;
      knuckle.position.set(side * 0.09, 0.075, 0.28);
      elbow.add(knuckle);
    }

    arm.add(elbow);
    return { arm, elbow };
  };

  // NOTE: inside modelGroup (rotated Y=PI), local +X maps to screen-LEFT (-X)!
  const leftArmRig = buildArm(1);
  const rightArmRig = buildArm(-1);
  torso.add(leftArmRig.arm);
  torso.add(rightArmRig.arm);

  // ---- 2-SEGMENT BENT LEGS (Hips → Thigh → Knee (+slider) → Shin → 2-part Boot on Footpeg!) ----
  const buildLeg = (side: 1 | -1): { leg: THREE.Group; knee: THREE.Group } => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.2, isSport ? 0.94 : 0.88, -0.16);

    // Upper thigh angling slightly forward & down
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.3, 8, 12), pantsMat);
    thigh.rotation.x = Math.PI / 2 + 0.34;
    thigh.position.set(side * 0.07, -0.08, 0.2);
    leg.add(thigh);

    // Knee joint pivot
    const knee = new THREE.Group();
    knee.position.set(side * 0.11, -0.15, 0.37);
    knee.add(new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), pantsMat));

    // Racing knee slider pads for Bebek Joki Road Race!
    if (bikeType === 'bebek') {
      const slider = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.06, 4, 8), CARBON_MAT);
      slider.position.set(side * 0.065, -0.01, 0.04);
      knee.add(slider);
    }

    // Lower shin dropping down to footpeg/footboard
    const shinForward = isMatic || isVespa ? 0.05 : -0.14;
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.066, 0.28, 8, 12), pantsMat);
    shin.rotation.x = isMatic || isVespa ? -0.16 : 0.42;
    shin.position.set(side * 0.01, -0.18, shinForward * 0.5);
    knee.add(shin);

    // 2-part Boot / Sneaker (ankle cuff + toe box + rubber sole)
    const bootGroup = new THREE.Group();
    bootGroup.position.set(side * 0.01, -0.34, shinForward);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.068, 0.09, 10), bootMat);
    cuff.position.set(0, 0.04, -0.01);
    bootGroup.add(cuff);
    const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.14, 6, 10), bootMat);
    foot.rotation.x = Math.PI / 2;
    foot.scale.set(0.95, 0.8, 1.0);
    foot.position.set(0, -0.01, 0.065);
    bootGroup.add(foot);
    const sole = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.15, 6, 10), soleMat);
    sole.rotation.x = Math.PI / 2;
    sole.scale.set(0.98, 0.34, 1.0);
    sole.position.set(0, -0.042, 0.065);
    bootGroup.add(sole);

    knee.add(bootGroup);
    leg.add(knee);
    return { leg, knee };
  };

  const leftLegRig = buildLeg(1);
  const rightLegRig = buildLeg(-1);
  modelGroup.add(leftLegRig.leg);
  modelGroup.add(rightLegRig.leg);

  // Soft Ground Blob Shadow
  const shadowGeo = new THREE.CircleGeometry(1.25, 22);
  shadowGeo.rotateX(-Math.PI / 2);
  shadowGeo.scale(0.88, 1, 1.55);
  const blobShadow = new THREE.Mesh(
    shadowGeo,
    new THREE.MeshBasicMaterial({
      color: 0x05070c,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    }),
  );
  blobShadow.position.y = 0.04;
  root.add(blobShadow);

  // Floating NameTag for rivals
  let nameTagSprite: THREE.Sprite | null = null;
  if (!isSelf && name) {
    const tex = createNameTagTexture(name, riderColorHex);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    nameTagSprite = new THREE.Sprite(mat);
    nameTagSprite.scale.set(2.2, 0.55, 1);
    nameTagSprite.position.set(0, 2.65, 0);
    root.add(nameTagSprite);
  }

  return {
    root,
    tiltGroup,
    modelGroup,
    frontWheel,
    rearWheel,
    forkGroup,
    leftArm: leftArmRig.arm,
    rightArm: rightArmRig.arm,
    leftElbow: leftArmRig.elbow,
    rightElbow: rightArmRig.elbow,
    leftLeg: leftLegRig.leg,
    rightLeg: rightLegRig.leg,
    leftKnee: leftLegRig.knee,
    rightKnee: rightLegRig.knee,
    flutterGroup,
    visorGlowMat,
    flameLeft,
    flameRight,
    flameMat,
    rimGlowMat,
    speedRibbonGroup,
    speedRibbonMat,
    shockwaveRing,
    shockwaveMat,
    headlightCone,
    headlightMat,
    blobShadow,
    nameTagSprite,
  };
}

export function updateBikeRigAnimation(
  rig: BikeRig3D,
  r: RacerState,
  dt: number,
  time: number,
  isNight: boolean,
): void {
  const spin = (r.speed / 20) * dt * 2.5;
  rig.frontWheel.rotation.x += spin;
  rig.rearWheel.rotation.x += spin;

  rig.forkGroup.rotation.y = -r.steer * 0.3;
  const wobble = r.wobbleTimer > 0 ? Math.sin(time * 28) * 0.34 : 0;
  const wipeoutRoll = r.wipeoutTimer > 0 ? Math.sin(time * 16) * 1.15 : 0;
  const targetRoll = -r.steer * 0.54 + wobble + wipeoutRoll + (r.stuntSpinning ? r.rollSpin : 0);

  rig.tiltGroup.position.y = r.y + (r.wipeoutTimer > 0 ? Math.abs(Math.sin(time * 14)) * 0.35 : 0);
  rig.tiltGroup.rotation.z = targetRoll;
  rig.tiltGroup.rotation.x = r.pitch;

  rig.tiltGroup.visible =
    r.invulnTimer <= 0 || r.wipeoutTimer > 0 || Math.floor(time * 14) % 2 === 0;
  rig.blobShadow.scale.setScalar(Math.max(0.42, 1 - r.y * 0.1));

  // Road Rash 2-Segment Articulated Melee & Rest Animations (inside modelGroup rotated Y=PI)
  const t = r.meleeTimer > 0 ? 1 - r.meleeTimer / MELEE_ANIM_DURATION : 0;
  const swing = r.meleeTimer > 0 ? Math.sin(t * Math.PI) : 0;

  // Natural bent-elbow grip pose on handlebars & bent-knee stance on footpegs
  rig.leftArm.rotation.set(0.06, 0.08, 0);
  rig.rightArm.rotation.set(0.06, -0.08, 0);
  rig.leftElbow.rotation.set(-0.22, 0.18, 0);
  rig.rightElbow.rotation.set(-0.22, -0.18, 0);
  rig.leftLeg.rotation.set(0, 0.06, 0);
  rig.rightLeg.rotation.set(0, -0.06, 0);
  rig.leftKnee.rotation.set(0, 0, 0);
  rig.rightKnee.rotation.set(0, 0, 0);

  if (r.finished) {
    // Finish-Line Victory Celebration: triumphant raised right arm!
    rig.rightArm.rotation.set(-1.38, -0.14, 0.24);
    rig.rightElbow.rotation.set(-0.18, 0, 0);
  } else if (r.meleeAction === 'punch_l') {
    rig.leftArm.rotation.set(-0.08, Math.PI * 0.52 * swing, -0.22 * swing);
    rig.leftElbow.rotation.set(0.2 * swing, -0.18 * swing, 0);
  } else if (r.meleeAction === 'punch_r') {
    rig.rightArm.rotation.set(-0.08, -Math.PI * 0.52 * swing, 0.22 * swing);
    rig.rightElbow.rotation.set(0.2 * swing, 0.18 * swing, 0);
  } else if (r.meleeAction === 'kick_l') {
    rig.leftLeg.rotation.set(0.14 * swing, Math.PI * 0.42 * swing, 0.34 * swing);
    rig.leftKnee.rotation.set(-0.62 * swing, 0, 0.2 * swing);
  } else if (r.meleeAction === 'kick_r') {
    rig.rightLeg.rotation.set(0.14 * swing, -Math.PI * 0.42 * swing, -0.34 * swing);
    rig.rightKnee.rotation.set(-0.62 * swing, 0, -0.2 * swing);
  }

  // Fluttering scarf (Vespa Batik) & cyber ribbon (Matic Sunmori) — gentle breeze even at idle!
  const spdRatio = Math.max(0.08, Math.min(1, r.speed / 1200));
  if (rig.flutterGroup) {
    const freq = 3.2 + spdRatio * 14;
    rig.flutterGroup.rotation.y = Math.sin(time * freq) * (0.12 + spdRatio * 0.2);
    rig.flutterGroup.rotation.x = -0.06 - spdRatio * 0.26 + Math.cos(time * freq * 0.8) * 0.08;
  }

  // Reactive HDR visor/goggles pulse on NOS / Melee
  const visorPulse = r.nosTier > 0 || r.meleeTimer > 0 ? 1.15 : 1.0;
  rig.visorGlowMat.opacity = visorPulse;

  // Dynamic Speed Ribbons
  const speedRatio = Math.max(0, Math.min(1, (r.speed - 650) / 700));
  const tier = Math.max(r.nosTier, r.nitroTimer > 0 ? 2 : 0);
  rig.speedRibbonMat.opacity = Math.min(0.62, speedRatio * 0.28 + (tier > 0 ? 0.34 : 0));
  rig.speedRibbonGroup.scale.z = 0.85 + speedRatio * 0.65 + (tier > 0 ? 0.45 : 0);

  // 3-Tier NOS Flames + Glowing Wheel Rim Color Shift!
  if (tier > 0) {
    const flicker = 0.88 + Math.sin(time * 52) * 0.24;
    const len = (tier === 3 ? 2.6 : tier === 2 ? 1.9 : 1.25) * flicker;
    const nosHex = tier === 3 ? 0xe879f9 : tier === 2 ? 0xfb923c : 0x22d3ee;
    rig.flameMat.color.setHex(nosHex).multiplyScalar(2.5);
    rig.rimGlowMat.color.setHex(nosHex).multiplyScalar(2.1);
    rig.flameLeft.scale.set(0.95, 0.95, len);
    rig.flameRight.scale.set(0.95, 0.95, len);

    if (tier === 3) {
      const pulse = (time * 3.8) % 1;
      rig.shockwaveRing.scale.setScalar(0.85 + pulse * 1.45);
      rig.shockwaveMat.opacity = (1 - pulse) * 0.65;
    } else {
      rig.shockwaveMat.opacity = 0;
    }
  } else {
    rig.flameLeft.scale.setScalar(0.001);
    rig.flameRight.scale.setScalar(0.001);
    rig.shockwaveMat.opacity = 0;
  }

  const uOpacity = rig.headlightMat.uniforms['uOpacity'];
  if (uOpacity) uOpacity.value = isNight ? 0.3 : 0.05;
}

/**
 * Rounded Non-Boxy Local Traffic Vehicles (Bus BST, Angkot, Becak, Ojol)
 */
export function createTrafficMesh(kind: TrafficKind, colorHex: string): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(colorHex), roughness: 0.28, metalness: 0.32 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.28, metalness: 0.25 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1, metalness: 0.9 });

  if (kind === 'bst') {
    const profile = roundedRectShape(2.42, 2.7, 0.32);
    const geo = new THREE.ExtrudeGeometry(profile, {
      depth: 8.2,
      bevelEnabled: true,
      bevelThickness: 0.22,
      bevelSize: 0.12,
      bevelSegments: 3,
    });
    geo.translate(0, 1.85, -4.1);
    g.add(new THREE.Mesh(geo, bodyMat));

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(1.18, 6.2, 6, 12), whiteMat);
    upper.scale.set(1.06, 0.56, 1.0);
    upper.rotation.x = Math.PI / 2;
    upper.position.y = 2.65;
    g.add(upper);

    const win = new THREE.Mesh(new THREE.CylinderGeometry(1.24, 1.24, 6.8, 12), glassMat);
    win.scale.set(1.05, 1.0, 0.32);
    win.rotation.x = Math.PI / 2;
    win.position.y = 2.38;
    g.add(win);

    for (const wz of [-2.6, 2.5]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 2.62, 16), TIRE_MAT);
      w.rotation.z = Math.PI / 2;
      w.position.set(0, 0.48, wz);
      g.add(w);
    }
  } else if (kind === 'angkot') {
    const profile = roundedRectShape(1.78, 1.48, 0.28);
    const geo = new THREE.ExtrudeGeometry(profile, {
      depth: 3.6,
      bevelEnabled: true,
      bevelThickness: 0.18,
      bevelSize: 0.1,
      bevelSegments: 3,
    });
    geo.translate(0, 1.22, -1.8);
    g.add(new THREE.Mesh(geo, bodyMat));

    const tail = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.08, 1.15, 6, 8),
      new THREE.MeshBasicMaterial({ color: 0xff2244 }),
    );
    tail.rotation.z = Math.PI / 2;
    tail.position.set(0, 0.92, -2.02);
    g.add(tail);
  } else if (kind === 'becak') {
    const tub = new THREE.Mesh(new THREE.SphereGeometry(0.68, 14, 10), bodyMat);
    tub.scale.set(1.0, 0.65, 1.05);
    tub.position.set(0, 0.62, 0.42);
    g.add(tub);

    const canopy = new THREE.Mesh(
      new THREE.SphereGeometry(0.72, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.78 }),
    );
    canopy.position.set(0, 0.98, 0.36);
    g.add(canopy);

    const driver = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.38, 6, 10), DARK_METAL);
    driver.position.set(0, 1.05, -0.5);
    g.add(driver);
  } else {
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.95, 8, 12), DARK_METAL);
    body.rotation.x = Math.PI / 2;
    body.position.y = 0.58;
    g.add(body);
    const rider = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.23, 0.38, 8, 12),
      new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.55 }),
    );
    rider.position.set(0, 1.24, -0.1);
    g.add(rider);
    const helm = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.2 }),
    );
    helm.position.set(0, 1.76, -0.04);
    g.add(helm);

    const boxProfile = roundedRectShape(0.62, 0.56, 0.1);
    const boxGeo = new THREE.ExtrudeGeometry(boxProfile, {
      depth: 0.52,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.04,
      bevelSegments: 2,
    });
    const deliveryBox = new THREE.Mesh(
      boxGeo,
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55 }),
    );
    deliveryBox.position.set(0, 1.05, -0.88);
    g.add(deliveryBox);
  }

  const outer = new THREE.Group();
  g.rotation.y = Math.PI;
  outer.add(g);
  return outer;
}

/**
 * Rounded Iconic Kereta Batara Kresna with Volumetric Headlights!
 */
export function createBataraKresnaTrain(): THREE.Group {
  const g = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.28, metalness: 0.35 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.35 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1, metalness: 0.9 });

  const carShape = roundedRectShape(2.65, 3.1, 0.42);
  const carGeo = new THREE.ExtrudeGeometry(carShape, {
    depth: 12.8,
    bevelEnabled: true,
    bevelThickness: 0.35,
    bevelSize: 0.14,
    bevelSegments: 3,
  });

  for (const cz of [0, -14.2]) {
    const car = new THREE.Mesh(carGeo, redMat);
    car.position.set(0, 2.05, cz - 6.4);
    g.add(car);
    const stripe = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 12.4, 6, 10), creamMat);
    stripe.rotation.x = Math.PI / 2;
    stripe.scale.set(4.5, 1.0, 1.0);
    stripe.position.set(0, 1.75, cz);
    g.add(stripe);
    const win = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 10.6, 6, 10), glassMat);
    win.rotation.x = Math.PI / 2;
    win.scale.set(4.35, 1.0, 1.0);
    win.position.set(0, 2.55, cz);
    g.add(win);
  }

  const beamGeo = new THREE.ConeGeometry(4.0, 24, 16, 1, true);
  beamGeo.rotateX(-Math.PI / 2);
  beamGeo.translate(0, 0, 12);
  const beamMat = createVolumetricConeMaterial(0xfff0b3, 0.28);
  for (const hx of [-0.68, 0.68]) {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 10), new THREE.MeshBasicMaterial({ color: 0xfff8dc }));
    bulb.position.set(hx, 2.05, 6.85);
    g.add(bulb);
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(hx, 2.05, 6.9);
    g.add(beam);
  }

  const outer = new THREE.Group();
  g.rotation.y = Math.PI;
  outer.add(g);
  return outer;
}
