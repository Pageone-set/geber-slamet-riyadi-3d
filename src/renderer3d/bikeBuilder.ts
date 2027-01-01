import * as THREE from 'three';
import { MELEE_ANIM_DURATION } from '../shared/physics3d';
import type { BikeType, RacerState, TrafficKind } from '../shared/types';
import { createVolumetricConeMaterial } from './shaders';
import {
  createNameTagTexture,
  createRiderOutfitTexture,
} from './textures';

export interface BikeRig3D {
  root: THREE.Group;
  tiltGroup: THREE.Group;
  frontWheel: THREE.Object3D;
  rearWheel: THREE.Object3D;
  forkGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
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
const CHROME_MAT = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.14, metalness: 0.94 });
const GOLD_MAT = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.2, metalness: 0.88 });
const DARK_METAL = new THREE.MeshStandardMaterial({ color: 0x262a38, roughness: 0.42, metalness: 0.72 });
const SEAT_MAT = new THREE.MeshStandardMaterial({ color: 0x1f232e, roughness: 0.72, metalness: 0.1 });

/**
 * Helper: create a smooth rounded rectangle THREE.Shape (replaces boxy silhouettes everywhere!)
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
 * High-Detail Sculpted Motorcycle Wheel:
 * Rounded fat tire + lathe rim hub + 10 radial spokes + brake disc + glowing neon/fire rim ring!
 */
function buildDetailedWheel(
  radius: number,
  tube: number,
  rimMat: THREE.Material,
  glowMat: THREE.Material,
  spokes = 10,
): THREE.Group {
  const g = new THREE.Group();

  // Smooth thick tire
  const tireGeo = new THREE.TorusGeometry(radius * 0.78, tube, 16, 30);
  tireGeo.rotateY(Math.PI / 2);
  g.add(new THREE.Mesh(tireGeo, TIRE_MAT));

  // Glowing neon/fire outer rim ring ("Aspal Brutal" signature!)
  const ringGeo = new THREE.TorusGeometry(radius * 0.64, tube * 0.24, 10, 28);
  ringGeo.rotateY(Math.PI / 2);
  for (const side of [-1, 1]) {
    const ring = new THREE.Mesh(ringGeo, glowMat);
    ring.position.x = side * tube * 0.62;
    g.add(ring);
  }

  // Sculpted hub barrel
  const hubGeo = new THREE.CylinderGeometry(radius * 0.22, radius * 0.22, tube * 1.4, 16);
  hubGeo.rotateZ(Math.PI / 2);
  g.add(new THREE.Mesh(hubGeo, DARK_METAL));

  // Radial spokes
  const spokeGeo = new THREE.CylinderGeometry(0.018, 0.022, radius * 0.56, 6);
  for (let i = 0; i < spokes; i += 1) {
    const a = (i / spokes) * Math.PI * 2;
    const sp = new THREE.Mesh(spokeGeo, rimMat);
    sp.position.set(0, Math.cos(a) * radius * 0.34, Math.sin(a) * radius * 0.34);
    sp.rotation.x = a;
    g.add(sp);
  }

  // Metallic brake disc rotor
  const discGeo = new THREE.RingGeometry(radius * 0.22, radius * 0.42, 18);
  discGeo.rotateY(Math.PI / 2);
  const disc = new THREE.Mesh(discGeo, CHROME_MAT);
  disc.position.x = -tube * 0.72;
  g.add(disc);

  return g;
}

/**
 * Curved TubeHelper for frames, exhausts, bull horns, handlebars & aerodynamic speed ribbons!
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
 * 100% Organic Sculpted Motorcycle + Stylized Rider Rig — ZERO BoxGeometry!
 * Inspired by "Aspal Brutal" (buildwithangga): glowing wheel rings, curved tubes,
 * cyber visor LED eyes, horns/ears/halo/crown silhouettes, and wind-stream ribbons.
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
    roughness: 0.16,
    metalness: isMatic ? 0.48 : 0.74,
    clearcoat: 0.92,
    clearcoatRoughness: 0.1,
  });
  const pearlWhiteMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.16,
    metalness: 0.38,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
  });
  const primaryBodyMat = isMatic ? pearlWhiteMat : paintMat;
  const trimMat = isSport || isVespa ? GOLD_MAT : isMatic ? GOLD_MAT : CHROME_MAT;
  const rimGlowHex = isSport ? 0xff6a00 : isMatic ? 0x22d3ee : isVespa ? 0xe879f9 : 0xfbbf24;
  // HDR luminance > 1.0 triggers Selective UnrealBloomPass halo!
  const rimGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(rimGlowHex).multiplyScalar(2.1),
    transparent: true,
    opacity: 0.95,
    toneMapped: false,
  });

  const wheelRadius = isVespa ? 0.36 : isMatic ? 0.4 : 0.46;
  const wheelTube = isSport ? 0.16 : isMatic ? 0.15 : 0.125;
  const wheelbase = isVespa ? 1.44 : isSport ? 1.66 : 1.54;

  // 1. Sculpted Wheels with Glowing Rings
  const rearWheel = buildDetailedWheel(wheelRadius, wheelTube, trimMat, rimGlowMat, 12);
  rearWheel.position.set(0, wheelRadius, -wheelbase * 0.48);
  modelGroup.add(rearWheel);

  const forkGroup = new THREE.Group();
  forkGroup.position.set(0, wheelRadius, wheelbase * 0.48);
  modelGroup.add(forkGroup);

  const frontWheel = buildDetailedWheel(wheelRadius * 0.96, wheelTube * 0.88, trimMat, rimGlowMat, 10);
  forkGroup.add(frontWheel);

  // Curved Front Fork Legs + Fender Arch
  for (const sx of [-0.17, 0.17]) {
    forkGroup.add(
      buildCurvedTube(
        [
          [sx, 0, 0],
          [sx * 0.95, 0.45, -0.09],
          [sx * 0.9, 0.82, -0.22],
        ],
        0.04,
        isSport ? GOLD_MAT : CHROME_MAT,
        10,
        8,
      ),
    );
  }
  const fenderArc = new THREE.Mesh(
    new THREE.TorusGeometry(wheelRadius * 0.98, 0.085, 8, 16, Math.PI * 0.58),
    primaryBodyMat,
  );
  fenderArc.rotation.y = Math.PI / 2;
  fenderArc.rotation.x = -0.35;
  fenderArc.position.y = 0.02;
  forkGroup.add(fenderArc);

  // Curved Swept Handlebars + Grips + Mirrors
  const hBar = buildCurvedTube(
    [
      [-0.48, 0.78, -0.3],
      [-0.24, 0.84, -0.2],
      [0, 0.81, -0.18],
      [0.24, 0.84, -0.2],
      [0.48, 0.78, -0.3],
    ],
    0.032,
    DARK_METAL,
    14,
    8,
  );
  forkGroup.add(hBar);
  for (const sx of [-1, 1]) {
    const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.12, 6, 8), rimGlowMat);
    grip.rotation.z = Math.PI / 2;
    grip.position.set(sx * 0.48, 0.78, -0.3);
    forkGroup.add(grip);

    forkGroup.add(
      buildCurvedTube(
        [
          [sx * 0.34, 0.82, -0.24],
          [sx * 0.42, 0.98, -0.26],
        ],
        0.015,
        CHROME_MAT,
        6,
        6,
      ),
    );
    const mirror = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), trimMat);
    mirror.scale.set(1.2, 0.7, 0.35);
    mirror.position.set(sx * 0.43, 1.0, -0.26);
    forkGroup.add(mirror);
  }

  // 2. Curved Trellis Chassis & Rear Swingarm Tubes
  for (const sx of [-0.19, 0.19]) {
    modelGroup.add(
      buildCurvedTube(
        [
          [sx, wheelRadius, -wheelbase * 0.48],
          [sx * 1.15, 0.56, -0.22],
          [sx * 0.95, 0.88, 0.25],
          [sx * 0.7, 0.92, wheelbase * 0.4],
        ],
        0.044,
        DARK_METAL,
        14,
        8,
      ),
    );
  }
  const eng = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), DARK_METAL);
  eng.scale.set(0.95, 0.88, 1.2);
  eng.position.set(0, 0.52, -0.02);
  modelGroup.add(eng);

  if (isSport) {
    const fairing = new THREE.Shape();
    fairing.moveTo(-0.55, 0.1);
    fairing.quadraticCurveTo(0.05, 0.58, 0.78, 0.24);
    fairing.quadraticCurveTo(0.86, 0.0, 0.55, -0.18);
    fairing.quadraticCurveTo(-0.1, -0.22, -0.58, 0.0);
    const fGeo = new THREE.ExtrudeGeometry(fairing, {
      depth: 0.46,
      bevelEnabled: true,
      bevelThickness: 0.12,
      bevelSize: 0.09,
      bevelSegments: 4,
    });
    fGeo.rotateY(-Math.PI / 2);
    fGeo.translate(0.23, 0.68, 0.1);
    modelGroup.add(new THREE.Mesh(fGeo, paintMat));

    for (const sx of [-1, 1]) {
      modelGroup.add(
        buildCurvedTube(
          [
            [sx * 0.22, 0.94, 0.74],
            [sx * 0.42, 1.06, 0.96],
            [sx * 0.52, 1.28, 1.04],
          ],
          0.048,
          GOLD_MAT,
          12,
          8,
        ),
      );
    }

    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), paintMat);
    tail.scale.set(0.95, 0.58, 2.05);
    tail.rotation.x = 0.26;
    tail.position.set(0, 0.94, -0.68);
    modelGroup.add(tail);
  } else if (isMatic) {
    const pod = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.75, 10, 14), primaryBodyMat);
    pod.rotation.x = Math.PI * 0.42;
    pod.position.set(0, 0.74, 0.34);
    modelGroup.add(pod);

    for (const sx of [-1, 1]) {
      modelGroup.add(
        buildCurvedTube(
          [
            [sx * 0.26, 0.92, 0.65],
            [sx * 0.34, 0.68, 0.08],
            [sx * 0.28, 0.78, -0.58],
            [sx * 0.18, 0.88, -0.92],
          ],
          0.095,
          GOLD_MAT,
          16,
          10,
        ),
      );
    }
    const rearShell = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), primaryBodyMat);
    rearShell.scale.set(0.92, 0.72, 1.65);
    rearShell.position.set(0, 0.72, -0.45);
    modelGroup.add(rearShell);
  } else if (isVespa) {
    const cowlGeo = new THREE.SphereGeometry(0.42, 16, 12);
    cowlGeo.scale(1.08, 0.76, 1.38);
    const cowl = new THREE.Mesh(cowlGeo, paintMat);
    cowl.position.set(0, 0.62, -0.44);
    modelGroup.add(cowl);

    const apron = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.42, 8, 14), paintMat);
    apron.scale.set(1.25, 1, 0.62);
    apron.rotation.x = -0.22;
    apron.position.set(0, 0.74, 0.44);
    modelGroup.add(apron);

    const spare = buildDetailedWheel(0.27, 0.09, CHROME_MAT, rimGlowMat, 8);
    spare.rotation.y = Math.PI / 2;
    spare.position.set(0, 0.76, -1.04);
    modelGroup.add(spare);
  } else {
    const body = new THREE.Shape();
    body.moveTo(-0.52, -0.05);
    body.quadraticCurveTo(0.0, 0.36, 0.66, 0.32);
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
      const wing = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.38, 6, 10), GOLD_MAT);
      wing.rotation.x = -0.3;
      wing.position.set(sx * 0.24, 0.7, 0.42);
      modelGroup.add(wing);
    }
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), paintMat);
    tail.scale.set(0.9, 0.62, 1.85);
    tail.position.set(0, 0.84, -0.62);
    modelGroup.add(tail);

    // Bebek Road Race Twin Yellow Rear Coil Shocks!
    const shockMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.6 });
    for (const sx of [-0.21, 0.21]) {
      modelGroup.add(
        buildCurvedTube(
          [
            [sx, 0.48, -wheelbase * 0.45],
            [sx, 0.78, -0.44],
          ],
          0.036,
          shockMat,
          6,
          8,
        ),
      );
    }
  }

  const seat = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.48, 8, 12), SEAT_MAT);
  seat.scale.set(1.05, 0.56, 1.0);
  seat.rotation.x = Math.PI / 2;
  seat.position.set(0, isSport ? 0.88 : 0.82, -0.22);
  modelGroup.add(seat);

  const exhSides = isVespa ? [0.24] : [-0.26, 0.26];
  for (const sx of exhSides) {
    modelGroup.add(
      buildCurvedTube(
        [
          [sx * 0.55, 0.48, 0.15],
          [sx * 1.15, 0.46, -0.32],
          [sx * 1.18, 0.72, -0.96],
        ],
        0.056,
        trimMat,
        12,
        10,
      ),
    );
    const tip = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.014, 8, 12), rimGlowMat);
    tip.position.set(sx * 1.18, 0.72, -0.96);
    modelGroup.add(tip);
  }

  const headLamp = new THREE.Mesh(
    new THREE.SphereGeometry(isVespa ? 0.15 : 0.16, 12, 10),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xfff8dc).multiplyScalar(2.4),
      toneMapped: false,
    }),
  );
  headLamp.scale.set(isSport ? 1.45 : 1.15, 0.72, 0.75);
  headLamp.position.set(0, isVespa ? 1.04 : 0.92, isVespa ? 0.58 : 0.78);
  modelGroup.add(headLamp);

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
  flameRight.position.set(0.28, 0.72, -0.98);
  flameRight.scale.setScalar(0.001);
  modelGroup.add(flameRight);

  const flameLeft = new THREE.Mesh(flameGeo, flameMat);
  flameLeft.position.set(-0.28, 0.72, -0.98);
  flameLeft.scale.setScalar(0.001);
  modelGroup.add(flameLeft);

  const speedRibbonGroup = new THREE.Group();
  const speedRibbonMat = new THREE.MeshBasicMaterial({
    color: isSport ? 0xfbbf24 : 0xe0f2fe,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  for (const sx of [-0.62, 0.62]) {
    const rib = buildCurvedTube(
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
    );
    speedRibbonGroup.add(rib);
  }
  modelGroup.add(speedRibbonGroup);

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

  const coneGeo = new THREE.ConeGeometry(3.4, 18, 16, 1, true);
  coneGeo.rotateX(-Math.PI / 2);
  coneGeo.translate(0, 0, 9.0);
  const headlightMat = createVolumetricConeMaterial(0xfff1c2, 0.0);
  const headlightCone = new THREE.Mesh(coneGeo, headlightMat);
  headlightCone.position.set(0, 0.76, 0.82);
  modelGroup.add(headlightCone);

  // ---- OPTION 2: HYBRID 1:6 LOKAL ROAD RASH RIDERS (Non-Chibi Athletic + HDR Glow!) ----
  const outfitTex = createRiderOutfitTexture(bikeType);
  const jacketMat = new THREE.MeshStandardMaterial({
    map: outfitTex,
    roughness: bikeType === 'bebek' ? 0.36 : 0.72,
    metalness: bikeType === 'bebek' ? 0.24 : 0.08,
  });
  const sleeveMat = new THREE.MeshStandardMaterial({
    color: isSport ? 0x161922 : isMatic ? 0x0d9488 : isVespa ? 0x4d5b36 : 0xdc2626,
    roughness: isSport ? 0.78 : isMatic ? 0.48 : isVespa ? 0.82 : 0.35,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: isVespa ? 0x25406b : bikeType === 'bebek' ? 0x1f2937 : 0x141821,
    roughness: 0.78,
  });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x1e222d, roughness: 0.65 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc99672, roughness: 0.68 });

  const torso = new THREE.Group();
  torso.position.set(0, 0.96, -0.14);
  torso.rotation.x = isSport ? 0.42 : bikeType === 'bebek' ? 0.34 : isMatic ? 0.18 : 0.08;
  modelGroup.add(torso);

  // Athletic 1:6 tapered torso
  const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.42, 10, 16), jacketMat);
  chest.scale.set(1.08, 1.0, 0.78);
  chest.position.set(0, 0.3, 0);
  torso.add(chest);

  // Sleek 1:6 Proportionate Helmet (0.215m — NOT chibi bobblehead!)
  const helmetColor = isSport ? 0x1c1e26 : isMatic ? 0x06b6d4 : isVespa ? 0x5c3a21 : 0xdc2626;
  const helmetMat = new THREE.MeshPhysicalMaterial({
    color: helmetColor,
    roughness: isSport ? 0.58 : 0.14,
    metalness: isSport ? 0.25 : 0.42,
    clearcoat: isSport ? 0.2 : 0.92,
    clearcoatRoughness: 0.08,
  });
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.215, 22, 18), helmetMat);
  helmet.scale.set(0.95, 1.0, 1.08);
  helmet.position.set(0, 0.76, 0.04);
  torso.add(helmet);

  // HDR glowing visor / goggles material (reactive brightness on NOS / Melee!)
  const visorHex = isSport ? 0xff6a00 : isMatic ? 0x22d3ee : isVespa ? 0xfbbf24 : 0xfacc15;
  const visorGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(visorHex).multiplyScalar(2.1),
    toneMapped: false,
  });
  let flutterGroup: THREE.Group | null = null;

  if (isSport) {
    // RIDER 1 — Streetfighter Cakil: retro chin-guard + orange HDR motocross goggles!
    const chinGuard = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.18, 6, 10), helmetMat);
    chinGuard.rotation.z = Math.PI / 2;
    chinGuard.position.set(0, 0.65, 0.19);
    torso.add(chinGuard);

    const goggleStrap = new THREE.Mesh(new THREE.TorusGeometry(0.218, 0.024, 6, 20), DARK_METAL);
    goggleStrap.rotation.x = Math.PI / 2;
    goggleStrap.position.set(0, 0.76, 0.03);
    torso.add(goggleStrap);

    const goggleLens = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.14, 6, 10), visorGlowMat);
    goggleLens.rotation.z = Math.PI / 2;
    goggleLens.position.set(0, 0.77, 0.22);
    torso.add(goggleLens);
  } else if (isMatic) {
    // RIDER 2 — Sunmori Techwear: cyan full-face + crossbody sling bag + fluttering cyan ribbon!
    const visor = new THREE.Mesh(
      new THREE.SphereGeometry(0.205, 16, 12, -Math.PI * 0.4, Math.PI * 0.8, Math.PI * 0.32, Math.PI * 0.34),
      visorGlowMat,
    );
    visor.rotation.y = Math.PI / 2;
    visor.position.set(0, 0.76, 0.05);
    torso.add(visor);

    // Crossbody black sling bag across rider's BACK (iconic chase-cam silhouette!)
    const strap = buildCurvedTube(
      [
        [0.19, 0.56, -0.05],
        [0.0, 0.32, -0.19],
        [-0.2, 0.14, -0.12],
      ],
      0.022,
      DARK_METAL,
      10,
      6,
    );
    torso.add(strap);
    const pouch = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.22, 6, 10), DARK_METAL);
    pouch.rotation.z = -0.55;
    pouch.position.set(-0.04, 0.28, -0.19);
    torso.add(pouch);

    // Fluttering cyan cyber ribbon streaming off rear helmet!
    flutterGroup = new THREE.Group();
    flutterGroup.position.set(0, 0.82, -0.18);
    const ribMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x22d3ee).multiplyScalar(1.8),
      toneMapped: false,
    });
    flutterGroup.add(
      buildCurvedTube(
        [
          [0, 0, 0],
          [0.04, -0.06, -0.28],
          [-0.05, -0.12, -0.62],
          [0.03, -0.06, -0.92],
        ],
        0.024,
        ribMat,
        12,
        6,
      ),
    );
    torso.add(flutterGroup);
  } else if (isVespa) {
    // RIDER 4 — Scooterist Bogo Solo: brown open-face Bogo + chrome aviator goggles + fluttering Batik scarf!
    const visor = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), CHROME_MAT);
    visor.scale.set(1.05, 0.38, 0.45);
    visor.position.set(0, 0.82, 0.18);
    torso.add(visor);
    for (const gx of [-0.07, 0.07]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.014, 6, 12), CHROME_MAT);
      ring.position.set(gx, 0.83, 0.22);
      torso.add(ring);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.046, 10), visorGlowMat);
      lens.position.set(gx, 0.83, 0.225);
      torso.add(lens);
    }

    // Animated Batik Solo neck scarf trailing gracefully behind the parka!
    flutterGroup = new THREE.Group();
    flutterGroup.position.set(0, 0.56, -0.12);
    const scarfMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.78 });
    const scarfTrim = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.5 });
    flutterGroup.add(
      buildCurvedTube(
        [
          [0.04, 0, 0],
          [0.08, -0.04, -0.26],
          [-0.02, -0.1, -0.56],
          [0.06, -0.06, -0.84],
        ],
        0.044,
        scarfMat,
        12,
        8,
      ),
    );
    flutterGroup.add(
      buildCurvedTube(
        [
          [-0.05, -0.02, -0.02],
          [-0.08, -0.08, -0.28],
          [0.02, -0.14, -0.52],
        ],
        0.028,
        scarfTrim,
        10,
        6,
      ),
    );
    torso.add(flutterGroup);
  } else {
    // RIDER 3 — Joki Road Race: crimson aero helmet + rear spoiler + racing speed hump!
    const visor = new THREE.Mesh(
      new THREE.SphereGeometry(0.205, 16, 12, -Math.PI * 0.4, Math.PI * 0.8, Math.PI * 0.32, Math.PI * 0.34),
      visorGlowMat,
    );
    visor.rotation.y = Math.PI / 2;
    visor.position.set(0, 0.76, 0.05);
    torso.add(visor);

    const spoiler = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), GOLD_MAT);
    spoiler.scale.set(0.95, 0.32, 1.45);
    spoiler.position.set(0, 0.9, -0.16);
    torso.add(spoiler);

    // Aerodynamic Racing Speed Hump ("punuk balap") on upper back!
    const hump = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.22, 8, 10), jacketMat);
    hump.scale.set(1.0, 1.0, 0.65);
    hump.position.set(0, 0.42, -0.16);
    torso.add(hump);
  }

  // NOTE: inside modelGroup (rotated Y=PI), local +X maps to screen-LEFT (-X)!
  const leftArm = new THREE.Group();
  leftArm.position.set(0.26, 0.46, 0.04);
  leftArm.add(new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), isSport ? sleeveMat : sleeveMat));
  const lArmCap = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.4, 8, 10), isSport ? skinMat : sleeveMat);
  lArmCap.rotation.x = Math.PI / 2;
  lArmCap.position.set(0, 0, 0.27);
  leftArm.add(lArmCap);
  const lGlove = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 10), gloveMat);
  lGlove.position.set(0, 0, 0.54);
  leftArm.add(lGlove);
  torso.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(-0.26, 0.46, 0.04);
  rightArm.add(new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), sleeveMat));
  const rArmCap = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.4, 8, 10), isSport ? skinMat : sleeveMat);
  rArmCap.rotation.x = Math.PI / 2;
  rArmCap.position.set(0, 0, 0.27);
  rightArm.add(rArmCap);
  const rGlove = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 10), gloveMat);
  rGlove.position.set(0, 0, 0.54);
  rightArm.add(rGlove);
  torso.add(rightArm);

  const leftLeg = new THREE.Group();
  leftLeg.position.set(0.24, 0.84, -0.05);
  const lLegCap = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.48, 8, 10), pantsMat);
  lLegCap.rotation.x = Math.PI / 2;
  lLegCap.position.set(0, -0.02, 0.3);
  leftLeg.add(lLegCap);
  const lBoot = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.14, 6, 8), trimMat);
  lBoot.rotation.x = Math.PI / 2;
  lBoot.position.set(0, -0.06, 0.6);
  leftLeg.add(lBoot);
  modelGroup.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(-0.24, 0.84, -0.05);
  const rLegCap = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.48, 8, 10), pantsMat);
  rLegCap.rotation.x = Math.PI / 2;
  rLegCap.position.set(0, -0.02, 0.3);
  rightLeg.add(rLegCap);
  const rBoot = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.14, 6, 8), trimMat);
  rBoot.rotation.x = Math.PI / 2;
  rBoot.position.set(0, -0.06, 0.6);
  rightLeg.add(rBoot);
  modelGroup.add(rightLeg);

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
    frontWheel,
    rearWheel,
    forkGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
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

  // Road Rash Melee Animations (inside modelGroup rotated Y=PI)
  const t = r.meleeTimer > 0 ? 1 - r.meleeTimer / MELEE_ANIM_DURATION : 0;
  const swing = r.meleeTimer > 0 ? Math.sin(t * Math.PI) : 0;

  rig.leftArm.rotation.set(0.08, 0.18, 0);
  rig.rightArm.rotation.set(0.08, -0.18, 0);
  rig.leftLeg.rotation.set(-0.32, 0.14, 0);
  rig.rightLeg.rotation.set(-0.32, -0.14, 0);

  if (r.finished) {
    // Finish-Line Victory Celebration: triumphant raised right arm!
    rig.rightArm.rotation.set(-1.35, -0.15, 0.22);
  } else if (r.meleeAction === 'punch_l') {
    rig.leftArm.rotation.set(-0.08, Math.PI * 0.54 * swing, -0.18 * swing);
  } else if (r.meleeAction === 'punch_r') {
    rig.rightArm.rotation.set(-0.08, -Math.PI * 0.54 * swing, 0.18 * swing);
  } else if (r.meleeAction === 'kick_l') {
    rig.leftLeg.rotation.set(0.15 * swing, Math.PI * 0.5 * swing, 0.22 * swing);
  } else if (r.meleeAction === 'kick_r') {
    rig.rightLeg.rotation.set(0.15 * swing, -Math.PI * 0.5 * swing, -0.22 * swing);
  }

  // Fluttering scarf (Vespa Batik) & cyber ribbon (Matic Sunmori)
  const spdRatio = Math.max(0, Math.min(1, r.speed / 1200));
  if (rig.flutterGroup) {
    const freq = 6 + spdRatio * 14;
    rig.flutterGroup.rotation.y = Math.sin(time * freq) * (0.14 + spdRatio * 0.18);
    rig.flutterGroup.rotation.x = -0.12 - spdRatio * 0.22 + Math.cos(time * freq * 0.8) * 0.08;
  }

  // Reactive HDR visor/goggles pulse on NOS / Melee
  const visorBase = r.nosTier > 0 || r.meleeTimer > 0 ? 1.15 : 1.0;
  rig.visorGlowMat.opacity = visorBase;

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
    // Ojol with smooth rounded scooter + green helmet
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

    // Rounded Ojol Thermal Delivery Box on rear rack!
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
