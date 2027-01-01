import * as THREE from 'three';
import { MELEE_ANIM_DURATION } from '../shared/physics3d';
import type { BikeType, RacerState, TrafficKind } from '../shared/types';
import { MAT, roundedRectShape } from './bikeParts';
import { buildMotorcycle } from './motorcycleModels';
import { buildRiderForBike, type LimbRestTransforms } from './riderModels';
import { createVolumetricConeMaterial } from './shaders';
import { createNameTagTexture, createRadialGlowTexture } from './textures';

export interface BikeRig3D {
  root: THREE.Group;
  tiltGroup: THREE.Group;
  modelGroup: THREE.Group;
  riderGroup: THREE.Group;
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
  restTransforms: LimbRestTransforms;
  flutterGroup: THREE.Group | null;
  visorGlowMat: THREE.MeshBasicMaterial;
  baseRimGlowHex: number;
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
  underGlowMesh: THREE.Mesh;
  underGlowMat: THREE.MeshBasicMaterial;
  blobShadow: THREE.Mesh;
  nameTagSprite: THREE.Sprite | null;
}

/**
 * Composes a sculpted high-craft Motorcycle + 2-Bone IK 1:6 Lokal Road Rash Rider.
 * ZERO new THREE.BoxGeometry anywhere!
 */
export function createProceduralBikeRig(
  bikeType: BikeType,
  riderColorHex: string,
  name?: string,
  isSelf = false,
): BikeRig3D {
  const root = new THREE.Group();
  const tiltGroup = new THREE.Group();
  // Rotate modelGroup PI so local +Z nose faces native Three.js -Z forward!
  const modelGroup = new THREE.Group();
  modelGroup.rotation.y = Math.PI;
  tiltGroup.add(modelGroup);
  root.add(tiltGroup);

  const moto = buildMotorcycle(bikeType, riderColorHex, modelGroup);
  const rider = buildRiderForBike(bikeType, moto.anchors);
  modelGroup.add(rider.riderGroup);

  // Aerodynamic Speed Ribbons (appear at high speed / NOS)
  const speedRibbonGroup = new THREE.Group();
  const speedRibbonMat = new THREE.MeshBasicMaterial({
    color: bikeType === 'sport' ? 0xfbbf24 : 0xe0f2fe,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  for (const sx of [-0.58, 0.58]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.72, 1.12, 0.5),
      new THREE.Vector3(sx * 1.1, 1.2, -0.2),
      new THREE.Vector3(sx * 1.0, 0.9, -1.25),
      new THREE.Vector3(sx * 0.78, 0.6, -2.35),
    ]);
    speedRibbonGroup.add(
      new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.015, 6, false), speedRibbonMat),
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
  const shockwaveRing = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.072, 10, 28), shockwaveMat);
  shockwaveRing.position.set(0, 0.86, -0.62);
  modelGroup.add(shockwaveRing);

  // Volumetric Headlight Cone
  const coneGeo = new THREE.ConeGeometry(3.2, 17, 14, 1, true);
  coneGeo.rotateX(-Math.PI / 2);
  coneGeo.translate(0, 0, 8.5);
  const headlightMat = createVolumetricConeMaterial(0xfff1c2, 0.0);
  const headlightCone = new THREE.Mesh(coneGeo, headlightMat);
  headlightCone.position.set(0, 0.76, 0.8);
  modelGroup.add(headlightCone);

  // Under-Bike Neon/Fire Asphalt Ground Glow (Video 2 00:50 signature!)
  const underGlowGeo = new THREE.PlaneGeometry(1.9, 2.8);
  underGlowGeo.rotateX(-Math.PI / 2);
  const underGlowMat = new THREE.MeshBasicMaterial({
    map: createRadialGlowTexture(),
    color: new THREE.Color(moto.baseRimGlowHex).multiplyScalar(1.15),
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const underGlowMesh = new THREE.Mesh(underGlowGeo, underGlowMat);
  underGlowMesh.position.y = 0.032;
  root.add(underGlowMesh);

  // Soft Ground Blob Shadow
  const shadowGeo = new THREE.CircleGeometry(1.18, 22);
  shadowGeo.rotateX(-Math.PI / 2);
  shadowGeo.scale(0.84, 1, 1.52);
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
    nameTagSprite.position.set(0, 2.6, 0);
    root.add(nameTagSprite);
  }

  return {
    root,
    tiltGroup,
    modelGroup,
    riderGroup: rider.riderGroup,
    frontWheel: moto.frontWheel,
    rearWheel: moto.rearWheel,
    forkGroup: moto.forkGroup,
    leftArm: rider.leftArm,
    rightArm: rider.rightArm,
    leftElbow: rider.leftElbow,
    rightElbow: rider.rightElbow,
    leftLeg: rider.leftLeg,
    rightLeg: rider.rightLeg,
    leftKnee: rider.leftKnee,
    rightKnee: rider.rightKnee,
    restTransforms: rider.restTransforms,
    flutterGroup: rider.flutterGroup,
    visorGlowMat: rider.visorGlowMat,
    baseRimGlowHex: moto.baseRimGlowHex,
    flameLeft: moto.flameLeft,
    flameRight: moto.flameRight,
    flameMat: moto.flameMat,
    rimGlowMat: moto.rimGlowMat,
    speedRibbonGroup,
    speedRibbonMat,
    shockwaveRing,
    shockwaveMat,
    headlightCone,
    headlightMat,
    underGlowMesh,
    underGlowMat,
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

  rig.forkGroup.rotation.y = -r.steer * 0.28;
  const wobble = r.wobbleTimer > 0 ? Math.sin(time * 28) * 0.34 : 0;
  const wipeoutRoll = r.wipeoutTimer > 0 ? Math.sin(time * 16) * 1.15 : 0;
  const targetRoll = -r.steer * 0.54 + wobble + wipeoutRoll + (r.stuntSpinning ? r.rollSpin : 0);

  rig.tiltGroup.position.y = r.y + (r.wipeoutTimer > 0 ? Math.abs(Math.sin(time * 14)) * 0.35 : 0);
  rig.tiltGroup.rotation.z = targetRoll;
  rig.tiltGroup.rotation.x = r.pitch;

  rig.tiltGroup.visible =
    r.invulnTimer <= 0 || r.wipeoutTimer > 0 || Math.floor(time * 14) % 2 === 0;
  rig.blobShadow.scale.setScalar(Math.max(0.42, 1 - r.y * 0.1));

  // Restore exact IK rest transforms so hands stay locked on grips & boots on footpegs!
  const rest = rig.restTransforms;
  rig.leftArm.rotation.copy(rest.leftArm);
  rig.rightArm.rotation.copy(rest.rightArm);
  rig.leftElbow.rotation.copy(rest.leftElbow);
  rig.rightElbow.rotation.copy(rest.rightElbow);
  rig.leftLeg.rotation.copy(rest.leftLeg);
  rig.rightLeg.rotation.copy(rest.rightLeg);
  rig.leftKnee.rotation.copy(rest.leftKnee);
  rig.rightKnee.rotation.copy(rest.rightKnee);

  const t = r.meleeTimer > 0 ? 1 - r.meleeTimer / MELEE_ANIM_DURATION : 0;
  const swing = r.meleeTimer > 0 ? Math.sin(t * Math.PI) : 0;

  // Melee / Victory poses inside modelGroup (local +X = screen-LEFT, -X = screen-RIGHT)
  if (r.finished) {
    rig.rightArm.rotation.set(rest.rightArm.x - 1.48, rest.rightArm.y - 0.12, rest.rightArm.z + 0.2);
    rig.rightElbow.rotation.set(rest.rightElbow.x - 0.15, rest.rightElbow.y, rest.rightElbow.z);
  } else if (r.meleeAction === 'punch_l') {
    rig.leftArm.rotation.set(rest.leftArm.x - 0.08, rest.leftArm.y + Math.PI * 0.48 * swing, rest.leftArm.z - 0.2 * swing);
    rig.leftElbow.rotation.set(rest.leftElbow.x + 0.22 * swing, rest.leftElbow.y, rest.leftElbow.z);
  } else if (r.meleeAction === 'punch_r') {
    rig.rightArm.rotation.set(rest.rightArm.x - 0.08, rest.rightArm.y - Math.PI * 0.48 * swing, rest.rightArm.z + 0.2 * swing);
    rig.rightElbow.rotation.set(rest.rightElbow.x + 0.22 * swing, rest.rightElbow.y, rest.rightElbow.z);
  } else if (r.meleeAction === 'kick_l') {
    rig.leftLeg.rotation.set(rest.leftLeg.x + 0.12 * swing, rest.leftLeg.y + 0.34 * swing, rest.leftLeg.z + 0.46 * swing);
    rig.leftKnee.rotation.set(rest.leftKnee.x - 0.35 * swing, rest.leftKnee.y, rest.leftKnee.z + 0.25 * swing);
  } else if (r.meleeAction === 'kick_r') {
    rig.rightLeg.rotation.set(rest.rightLeg.x + 0.12 * swing, rest.rightLeg.y - 0.34 * swing, rest.rightLeg.z - 0.46 * swing);
    rig.rightKnee.rotation.set(rest.rightKnee.x - 0.35 * swing, rest.rightKnee.y, rest.rightKnee.z - 0.25 * swing);
  }

  // Fluttering scarf (Vespa Batik) & cyber ribbon (Matic Sunmori)
  const spdRatio = Math.max(0.08, Math.min(1, r.speed / 1200));
  if (rig.flutterGroup) {
    const freq = 3.2 + spdRatio * 14;
    rig.flutterGroup.rotation.y = Math.sin(time * freq) * (0.12 + spdRatio * 0.18);
    rig.flutterGroup.rotation.x = -0.04 - spdRatio * 0.24 + Math.cos(time * freq * 0.8) * 0.06;
  }

  rig.visorGlowMat.opacity = r.nosTier > 0 || r.meleeTimer > 0 ? 1.15 : 1.0;

  // Dynamic Speed Ribbons
  const speedRatio = Math.max(0, Math.min(1, (r.speed - 650) / 700));
  const tier = Math.max(r.nosTier, r.nitroTimer > 0 ? 2 : 0);
  rig.speedRibbonMat.opacity = Math.min(0.62, speedRatio * 0.28 + (tier > 0 ? 0.34 : 0));
  rig.speedRibbonGroup.scale.z = 0.85 + speedRatio * 0.65 + (tier > 0 ? 0.45 : 0);

  // 3-Tier NOS Flames + Wheel Rim Color Reset Fix!
  if (tier > 0) {
    const flicker = 0.88 + Math.sin(time * 52) * 0.24;
    const len = (tier === 3 ? 2.4 : tier === 2 ? 1.75 : 1.15) * flicker;
    const nosHex = tier === 3 ? 0xe879f9 : tier === 2 ? 0xfb923c : 0x22d3ee;
    rig.flameMat.color.setHex(nosHex).multiplyScalar(2.5);
    rig.rimGlowMat.color.setHex(nosHex).multiplyScalar(2.1);
    rig.underGlowMat.color.setHex(nosHex).multiplyScalar(1.45);
    rig.underGlowMat.opacity = Math.max(0.28, (0.48 + tier * 0.14) * (1 - r.y * 0.08));
    rig.flameLeft.scale.set(0.92, 0.92, len);
    rig.flameRight.scale.set(0.92, 0.92, len);

    if (tier === 3) {
      const pulse = (time * 3.8) % 1;
      rig.shockwaveRing.scale.setScalar(0.85 + pulse * 1.4);
      rig.shockwaveMat.opacity = (1 - pulse) * 0.6;
    } else {
      rig.shockwaveMat.opacity = 0;
    }
  } else {
    // Always restore the bike's signature base rim & under-bike glow color when NOS turns off!
    rig.rimGlowMat.color.setHex(rig.baseRimGlowHex).multiplyScalar(2.1);
    rig.underGlowMat.color.setHex(rig.baseRimGlowHex).multiplyScalar(1.1);
    rig.underGlowMat.opacity = (isNight ? 0.34 : 0.14) * Math.max(0.25, 1 - r.y * 0.12);
    rig.flameLeft.scale.setScalar(0.001);
    rig.flameRight.scale.setScalar(0.001);
    rig.shockwaveMat.opacity = 0;
  }

  const uOpacity = rig.headlightMat.uniforms['uOpacity'];
  if (uOpacity) uOpacity.value = isNight ? 0.28 : 0.04;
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
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 2.62, 16), MAT.tire);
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
      MAT.tailLampGlow,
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

    const driver = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.38, 6, 10), MAT.darkMetal);
    driver.position.set(0, 1.05, -0.5);
    g.add(driver);
  } else {
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.95, 8, 12), MAT.darkMetal);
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
