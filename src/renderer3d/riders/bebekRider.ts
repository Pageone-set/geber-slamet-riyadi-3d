import * as THREE from 'three';
import { buildAthleticTorsoGeo, MAT, type BikeAnchors } from '../bikeParts';
import {
  getBebekHelmetPbr,
  getBebekWearpackPbr,
  getRacingLeatherLimbPbr,
} from '../materials/pbrMaterials';
import { buildIKLimb, captureRestTransforms, type RiderRigParts } from './riderShared';

/**
 * TASK 1A DEEP POLISH — Rider 3: Joki Road Race (Bebek Garuda)
 * - 512x512 True PBR Leather Wearpack (V-chevron front, "01" back graphic, accordion stretch,
 *   perforated chest vents, leather pebble grain & stitch-seam Sobel normalMap!).
 * - 512x512 True PBR Aero Racing Helmet + rubber eyeport gasket + glossy dark iridium visor
 *   with thin sleek warm-amber HDR accent strip (NO chunky yellow bar!) + blended aero spoiler.
 * - Carbon-weave shoulder/elbow/knee armor, blended speed hump, matching PBR leather limbs,
 *   and tall crimson/black/white armored racing boots locked to footpegs via 2-bone IK!
 */
export function buildBebekRider(anchors: BikeAnchors): RiderRigParts {
  const riderGroup = new THREE.Group();

  const suitPbr = getBebekWearpackPbr();
  const helmetPbr = getBebekHelmetPbr();
  const armPbr = getRacingLeatherLimbPbr('arm');
  const legPbr = getRacingLeatherLimbPbr('leg');

  const suitMat = new THREE.MeshStandardMaterial({
    map: suitPbr.map,
    normalMap: suitPbr.normalMap,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: suitPbr.roughnessMap,
    roughness: 0.48,
    metalness: 0.14,
  });
  const armMat = new THREE.MeshStandardMaterial({
    map: armPbr.map,
    normalMap: armPbr.normalMap,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: armPbr.roughnessMap,
    roughness: 0.48,
    metalness: 0.12,
  });
  const legMat = new THREE.MeshStandardMaterial({
    map: legPbr.map,
    normalMap: legPbr.normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: legPbr.roughnessMap,
    roughness: 0.52,
    metalness: 0.1,
  });
  const pantsBaseMat = new THREE.MeshStandardMaterial({ color: 0x181b22, roughness: 0.62 });
  const bootRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.36, metalness: 0.18 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0x11151d, roughness: 0.86 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x181b22, roughness: 0.46, metalness: 0.15 });
  const neckSuitMat = new THREE.MeshStandardMaterial({ color: 0x1f2430, roughness: 0.72 });

  // Seated Pelvis anchored on seatPos
  const seatV = new THREE.Vector3(...anchors.seatPos);
  const pelvis = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.16, 8, 12), pantsBaseMat);
  pelvis.rotation.z = Math.PI / 2;
  pelvis.scale.set(0.84, 1.0, 0.92);
  pelvis.position.set(seatV.x, seatV.y + 0.08, seatV.z);
  riderGroup.add(pelvis);

  // V-Tapered Athletic Torso with centered front/back UVs (phiStart = -PI/2!)
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(seatV.x, seatV.y + 0.12, seatV.z + 0.02);
  torsoGroup.rotation.x = anchors.torsoLean;
  riderGroup.add(torsoGroup);

  const chest = new THREE.Mesh(buildAthleticTorsoGeo(), suitMat);
  torsoGroup.add(chest);

  // High racing collar + neck gaiter
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.084, 0.13, 12), neckSuitMat);
  neck.position.set(0, 0.56, 0.015);
  torsoGroup.add(neck);
  const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.022, 6, 16), MAT.carbon);
  collarRing.rotation.x = Math.PI / 2 + 0.12;
  collarRing.position.set(0, 0.52, 0.01);
  torsoGroup.add(collarRing);

  // Sculpted 3D chest armor pad contour & waist leather belt + buckle
  const chestPad = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 10), suitMat);
  chestPad.scale.set(1.18, 0.78, 0.34);
  chestPad.position.set(0, 0.34, 0.125);
  torsoGroup.add(chestPad);

  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.022, 6, 18), MAT.tire);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.08, 0.74, 1.0);
  belt.position.set(0, 0.08, 0.0);
  torsoGroup.add(belt);
  const beltBuckle = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.038, 4, 6), MAT.chrome);
  beltBuckle.rotation.z = Math.PI / 2;
  beltBuckle.position.set(0, 0.08, 0.112);
  torsoGroup.add(beltBuckle);

  // Carbon-weave shoulder armor caps + blended aerodynamic speed hump ("punuk balap")
  for (const sx of [-1, 1]) {
    const armor = new THREE.Mesh(new THREE.SphereGeometry(0.084, 12, 10), MAT.carbon);
    armor.scale.set(0.95, 0.65, 1.15);
    armor.position.set(sx * 0.2, 0.45, 0.0);
    torsoGroup.add(armor);
  }
  const hump = new THREE.Mesh(new THREE.CapsuleGeometry(0.096, 0.19, 8, 12), bootRedMat);
  hump.scale.set(0.94, 1.0, 0.62);
  hump.position.set(0, 0.38, -0.145);
  torsoGroup.add(hump);
  const humpStripe = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.16, 4, 8), MAT.goldBright);
  humpStripe.position.set(0, 0.38, -0.2);
  torsoGroup.add(humpStripe);

  // PBR Aero Racing Helmet + Rubber Gasket + Glossy Dark Iridium Visor + Thin Amber HDR Edge!
  const helmetMat = new THREE.MeshPhysicalMaterial({
    map: helmetPbr.map,
    normalMap: helmetPbr.normalMap,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: helmetPbr.roughnessMap,
    roughness: 0.22,
    metalness: 0.38,
    clearcoat: 0.96,
    clearcoatRoughness: 0.06,
  });

  const helmetGroup = new THREE.Group();
  helmetGroup.position.set(0, 0.72, 0.03);
  helmetGroup.rotation.x = -anchors.torsoLean * 0.72;
  torsoGroup.add(helmetGroup);

  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.195, 24, 18), helmetMat);
  shell.scale.set(0.94, 1.0, 1.07);
  helmetGroup.add(shell);

  // Sculpted lower rubber gasket rim around base of helmet
  const baseTrim = new THREE.Mesh(new THREE.TorusGeometry(0.172, 0.014, 6, 22), MAT.tire);
  baseTrim.rotation.x = Math.PI / 2;
  baseTrim.scale.set(0.96, 1.06, 1.0);
  baseTrim.position.set(0, -0.125, -0.005);
  helmetGroup.add(baseTrim);

  // Sculpted rubber eyeport frame behind dark iridium visor
  const gasket = new THREE.Mesh(
    new THREE.SphereGeometry(0.201, 20, 12, Math.PI * 0.15, Math.PI * 0.7, Math.PI * 0.28, Math.PI * 0.34),
    MAT.tire,
  );
  gasket.scale.set(0.955, 1.0, 1.095);
  helmetGroup.add(gasket);

  // Glossy curved dark iridium visor (realistic metallic reflection — NOT flat block!)
  const iridiumVisorMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.07,
    metalness: 0.78,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });
  const darkVisor = new THREE.Mesh(
    new THREE.SphereGeometry(0.205, 20, 12, Math.PI * 0.17, Math.PI * 0.66, Math.PI * 0.30, Math.PI * 0.29),
    iridiumVisorMat,
  );
  darkVisor.scale.set(0.96, 1.0, 1.11);
  helmetGroup.add(darkVisor);

  // Thin sleek warm-amber HDR visor rim glint (replaces chunky flat yellow bar!)
  const visorGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xfbbf24).multiplyScalar(1.85),
    toneMapped: false,
  });
  const glint = new THREE.Mesh(
    new THREE.SphereGeometry(0.208, 18, 6, Math.PI * 0.24, Math.PI * 0.52, Math.PI * 0.335, Math.PI * 0.022),
    visorGlowMat,
  );
  glint.scale.set(0.96, 1.0, 1.118);
  helmetGroup.add(glint);

  // Side visor pivot discs
  for (const sx of [-1, 1]) {
    const pivot = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.018, 10), MAT.carbon);
    pivot.rotation.z = Math.PI / 2;
    pivot.position.set(sx * 0.184, 0.015, 0.05);
    helmetGroup.add(pivot);
  }

  // Aerodynamic pointed MotoGP lower chin-guard wedge + side jaw vents (breaks round-ball look!)
  const chinWedge = new THREE.Mesh(new THREE.ConeGeometry(0.112, 0.15, 8), helmetMat);
  chinWedge.rotation.x = Math.PI / 2 + 0.18;
  chinWedge.scale.set(1.12, 0.76, 1.0);
  chinWedge.position.set(0, -0.075, 0.155);
  helmetGroup.add(chinWedge);

  for (const sx of [-1, 1]) {
    const jawVent = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.042, 4, 6), MAT.carbon);
    jawVent.rotation.x = Math.PI / 2;
    jawVent.position.set(sx * 0.095, -0.075, 0.178);
    helmetGroup.add(jawVent);
  }

  // Chin intake vent
  const chinVent = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.075, 4, 8), MAT.darkMetal);
  chinVent.rotation.z = Math.PI / 2;
  chinVent.position.set(0, -0.092, 0.218);
  helmetGroup.add(chinVent);

  // Flush blended aerodynamic rear spoiler + gold lip accent
  const spoiler = new THREE.Mesh(new THREE.SphereGeometry(0.118, 14, 10), bootRedMat);
  spoiler.scale.set(0.84, 0.28, 1.28);
  spoiler.position.set(0, 0.105, -0.13);
  spoiler.rotation.x = 0.24;
  helmetGroup.add(spoiler);
  const spoilerTrim = new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.11, 4, 8), MAT.goldBright);
  spoilerTrim.rotation.z = Math.PI / 2;
  spoilerTrim.position.set(0, 0.125, -0.255);
  helmetGroup.add(spoilerTrim);

  // Analytic 2-Bone IK Arms (PBR leather sleeves + carbon elbow armor + racing gauntlets)
  torsoGroup.updateMatrix();
  const invTorso = new THREE.Matrix4().copy(torsoGroup.matrix).invert();
  const leftGripLocal = new THREE.Vector3(...anchors.leftGripPos).applyMatrix4(invTorso);
  const rightGripLocal = new THREE.Vector3(...anchors.rightGripPos).applyMatrix4(invTorso);

  const buildGauntlet = () => (tip: THREE.Vector3) => {
    const hg = new THREE.Group();
    hg.position.copy(tip);
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), gloveMat);
    glove.scale.set(0.92, 0.85, 1.15);
    hg.add(glove);
    const knuckle = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.052, 4, 6), MAT.carbon);
    knuckle.rotation.z = Math.PI / 2;
    knuckle.position.set(0, 0.044, 0.005);
    hg.add(knuckle);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.042, 0.06, 8), bootRedMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(0, 0, -0.055);
    hg.add(cuff);
    return hg;
  };

  const leftArmIK = buildIKLimb({
    rootPos: new THREE.Vector3(0.2, 0.44, 0.0),
    targetPos: leftGripLocal,
    upperLen: 0.31,
    lowerLen: 0.3,
    poleDir: new THREE.Vector3(anchors.elbowOutX, -0.14, -0.12),
    upperRadiusTop: 0.062,
    upperRadiusMid: 0.068,
    upperRadiusBot: 0.05,
    lowerRadiusTop: 0.052,
    lowerRadiusMid: 0.056,
    lowerRadiusBot: 0.038,
    upperMat: armMat,
    lowerMat: armMat,
    jointMat: MAT.carbon,
    endDecorator: buildGauntlet(),
  });
  torsoGroup.add(leftArmIK.upperGroup);

  const rightArmIK = buildIKLimb({
    rootPos: new THREE.Vector3(-0.2, 0.44, 0.0),
    targetPos: rightGripLocal,
    upperLen: 0.31,
    lowerLen: 0.3,
    poleDir: new THREE.Vector3(-anchors.elbowOutX, -0.14, -0.12),
    upperRadiusTop: 0.062,
    upperRadiusMid: 0.068,
    upperRadiusBot: 0.05,
    lowerRadiusTop: 0.052,
    lowerRadiusMid: 0.056,
    lowerRadiusBot: 0.038,
    upperMat: armMat,
    lowerMat: armMat,
    jointMat: MAT.carbon,
    endDecorator: buildGauntlet(),
  });
  torsoGroup.add(rightArmIK.upperGroup);

  // Analytic 2-Bone IK Legs (PBR leather thighs + knee sliders + tall armored racing boots!)
  const buildRacingBoot = (side: 1 | -1) => (tip: THREE.Vector3) => {
    const bg = new THREE.Group();
    bg.position.copy(tip);
    const shinShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.14, 10), bootRedMat);
    shinShaft.position.set(0, 0.065, -0.01);
    bg.add(shinShaft);
    const shinPlate = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.09, 4, 6), MAT.plate);
    shinPlate.position.set(0, 0.08, 0.044);
    bg.add(shinPlate);
    const ankleBrace = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.012, 6, 12), MAT.carbon);
    ankleBrace.rotation.x = Math.PI / 2;
    ankleBrace.position.set(0, 0.035, -0.005);
    bg.add(ankleBrace);
    const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.13, 6, 8), bootRedMat);
    foot.rotation.x = Math.PI / 2;
    foot.scale.set(0.95, 0.78, 1.0);
    foot.position.set(0, 0.015, 0.06);
    bg.add(foot);
    const toeSlider = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), MAT.carbon);
    toeSlider.position.set(side * 0.042, 0.012, 0.115);
    bg.add(toeSlider);
    const sole = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.14, 6, 8), soleMat);
    sole.rotation.x = Math.PI / 2;
    sole.scale.set(0.98, 0.34, 1.0);
    sole.position.set(0, -0.015, 0.06);
    bg.add(sole);
    return bg;
  };

  const leftLegIK = buildIKLimb({
    rootPos: new THREE.Vector3(0.15, seatV.y + 0.05, seatV.z + 0.02),
    targetPos: new THREE.Vector3(anchors.leftPegPos[0], anchors.leftPegPos[1] + 0.04, anchors.leftPegPos[2]),
    upperLen: 0.4,
    lowerLen: 0.38,
    poleDir: new THREE.Vector3(anchors.kneeOutX, 0.18, 0.9),
    upperRadiusTop: 0.084,
    upperRadiusMid: 0.088,
    upperRadiusBot: 0.064,
    lowerRadiusTop: 0.064,
    lowerRadiusMid: 0.068,
    lowerRadiusBot: 0.048,
    upperMat: legMat,
    lowerMat: legMat,
    jointMat: MAT.carbon,
    endDecorator: buildRacingBoot(1),
    kneeSliderSide: 1,
  });
  riderGroup.add(leftLegIK.upperGroup);

  const rightLegIK = buildIKLimb({
    rootPos: new THREE.Vector3(-0.15, seatV.y + 0.05, seatV.z + 0.02),
    targetPos: new THREE.Vector3(anchors.rightPegPos[0], anchors.rightPegPos[1] + 0.04, anchors.rightPegPos[2]),
    upperLen: 0.4,
    lowerLen: 0.38,
    poleDir: new THREE.Vector3(-anchors.kneeOutX, 0.18, 0.9),
    upperRadiusTop: 0.084,
    upperRadiusMid: 0.088,
    upperRadiusBot: 0.064,
    lowerRadiusTop: 0.064,
    lowerRadiusMid: 0.068,
    lowerRadiusBot: 0.048,
    upperMat: legMat,
    lowerMat: legMat,
    jointMat: MAT.carbon,
    endDecorator: buildRacingBoot(-1),
    kneeSliderSide: -1,
  });
  riderGroup.add(rightLegIK.upperGroup);

  // Carbon forearm guard on outer sleeve near elbow
  const addForearmGuard = (elbow: THREE.Group, side: 1 | -1) => {
    const guard = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.11, 4, 6), MAT.carbon);
    guard.position.set(side * 0.046, -0.04, 0.04);
    guard.rotation.x = 0.65;
    elbow.add(guard);
  };
  addForearmGuard(leftArmIK.lowerGroup, 1);
  addForearmGuard(rightArmIK.lowerGroup, -1);

  return {
    riderGroup,
    torsoGroup,
    leftArm: leftArmIK.upperGroup,
    rightArm: rightArmIK.upperGroup,
    leftElbow: leftArmIK.lowerGroup,
    rightElbow: rightArmIK.lowerGroup,
    leftLeg: leftLegIK.upperGroup,
    rightLeg: rightLegIK.upperGroup,
    leftKnee: leftLegIK.lowerGroup,
    rightKnee: rightLegIK.lowerGroup,
    flutterGroup: null,
    visorGlowMat,
    restTransforms: captureRestTransforms(
      leftArmIK.upperGroup,
      rightArmIK.upperGroup,
      leftArmIK.lowerGroup,
      rightArmIK.lowerGroup,
      leftLegIK.upperGroup,
      rightLegIK.upperGroup,
      leftLegIK.lowerGroup,
      rightLegIK.lowerGroup,
    ),
  };
}
