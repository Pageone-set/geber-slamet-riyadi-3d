import * as THREE from 'three';
import { MAT, type BikeAnchors } from '../bikeParts';
import { buildLoftedSurface } from '../loftMesh';
import {
  getBebekHelmetPbr,
  getBebekWearpackPbr,
  getRacingLeatherLimbPbr,
} from '../materials/pbrMaterials';
import { buildIKLimb, captureRestTransforms, type RiderRigParts } from './riderShared';

/**
 * TASK 1A (CAD-LOFT REBUILD) — Rider 3: Joki Road Race
 * Matches docs/assets/char_var_b_lokal_roadrash.jpg #3:
 * - Longitudinal Z-loft MotoGP aero helmet with sleek crimson clearcoat, narrow white/gold
 *   ridge pinstripe (zero UV seam jump!), flush smoked iridium visor & rear aero spoiler.
 * - Vertical Y-loft athletic V-tapered wearpack torso (u=0.25 front +Z, u=0.75 back -Z)
 *   with clean yellow V-chevron, white taper stripes, dark slate side panels & back speed hump.
 * - Analytic 2-Bone IK PBR leather limbs locked onto lean Bebek grips & footpegs!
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
    normalScale: new THREE.Vector2(0.85, 0.85),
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
  const pantsBaseMat = new THREE.MeshStandardMaterial({ color: 0x181b22, roughness: 0.6 });
  const bootBlackMat = new THREE.MeshStandardMaterial({ color: 0x161922, roughness: 0.42, metalness: 0.16 });
  const bootRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.34, metalness: 0.2 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0x0f1218, roughness: 0.86 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x181b22, roughness: 0.44, metalness: 0.18 });
  const neckSuitMat = new THREE.MeshStandardMaterial({ color: 0x1c202a, roughness: 0.72 });

  // Seated Pelvis anchored on seatPos
  const seatV = new THREE.Vector3(...anchors.seatPos);
  const pelvis = new THREE.Mesh(new THREE.CapsuleGeometry(0.132, 0.145, 8, 12), pantsBaseMat);
  pelvis.rotation.z = Math.PI / 2;
  pelvis.scale.set(0.84, 1.0, 0.9);
  pelvis.position.set(seatV.x, seatV.y + 0.08, seatV.z);
  riderGroup.add(pelvis);

  // Vertical Y-Loft Athletic V-Tapered Wearpack Torso
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(seatV.x, seatV.y + 0.12, seatV.z + 0.02);
  torsoGroup.rotation.x = anchors.torsoLean;
  riderGroup.add(torsoGroup);

  const torsoGeo = buildLoftedSurface({
    cacheKey: 'bebek_torso_loft_v1',
    axis: 'y',
    uvMode: 'wrap',
    rings: 18,
    radialSegs: 28,
    capStart: true,
    capEnd: true,
    stations: [
      { z: 0.0, cx: 0, cy: 0.0, rx: 0.128, ry: 0.092, superExp: 2.25 },
      { z: 0.14, cx: 0, cy: 0.004, rx: 0.132, ry: 0.098, topPinch: 1.04, botPinch: 0.96, superExp: 2.3 },
      { z: 0.28, cx: 0, cy: 0.012, rx: 0.162, ry: 0.116, topPinch: 1.08, botPinch: 0.95, superExp: 2.4 },
      { z: 0.42, cx: 0, cy: 0.016, rx: 0.196, ry: 0.122, topPinch: 1.08, botPinch: 0.94, superExp: 2.45 },
      { z: 0.495, cx: 0, cy: 0.012, rx: 0.172, ry: 0.104, superExp: 2.3 },
      { z: 0.535, cx: 0, cy: 0.01, rx: 0.078, ry: 0.074, superExp: 2.1 },
    ],
  });
  torsoGroup.add(new THREE.Mesh(torsoGeo, suitMat));

  // Aerodynamic lofted back speed hump ("punuk balap")
  const humpGeo = buildLoftedSurface({
    cacheKey: 'bebek_hump_loft_v1',
    axis: 'y',
    uvMode: 'side',
    rings: 10,
    radialSegs: 16,
    capStart: true,
    capEnd: true,
    stations: [
      { z: 0.22, cx: 0, cy: -0.105, rx: 0.036, ry: 0.022, superExp: 2.2 },
      { z: 0.34, cx: 0, cy: -0.138, rx: 0.068, ry: 0.048, superExp: 2.3 },
      { z: 0.45, cx: 0, cy: -0.128, rx: 0.088, ry: 0.058, superExp: 2.25 },
      { z: 0.505, cx: 0, cy: -0.078, rx: 0.062, ry: 0.038, superExp: 2.1 },
    ],
  });
  torsoGroup.add(new THREE.Mesh(humpGeo, bootRedMat));

  // High racing collar + neck gaiter + waist belt + carbon/silver shoulder armor shells
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.02, 8, 18), bootBlackMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.525, 0.01);
  torsoGroup.add(collar);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.072, 0.125, 12), neckSuitMat);
  neck.position.set(0, 0.56, 0.012);
  torsoGroup.add(neck);

  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.132, 0.018, 6, 18), MAT.tire);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.04, 0.78, 1.0);
  belt.position.set(0, 0.085, 0.0);
  torsoGroup.add(belt);
  const beltBuckle = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.032, 4, 6), MAT.chrome);
  beltBuckle.rotation.z = Math.PI / 2;
  beltBuckle.position.set(0, 0.085, 0.106);
  torsoGroup.add(beltBuckle);

  for (const sx of [-1, 1]) {
    const armor = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), MAT.carbon);
    armor.scale.set(0.92, 0.56, 1.06);
    armor.position.set(sx * 0.2, 0.455, 0.008);
    torsoGroup.add(armor);

    const silverCap = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), MAT.chrome);
    silverCap.scale.set(0.9, 0.46, 0.96);
    silverCap.position.set(sx * 0.222, 0.46, 0.012);
    torsoGroup.add(silverCap);
  }

  // Longitudinal Z-Loft MotoGP Aero Helmet (u=0.25 dead-center top ridge -> 0 UV seam jump!)
  const helmetMat = new THREE.MeshPhysicalMaterial({
    map: helmetPbr.map,
    normalMap: helmetPbr.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: helmetPbr.roughnessMap,
    roughness: 0.18,
    metalness: 0.32,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });

  const helmetGroup = new THREE.Group();
  helmetGroup.position.set(0, 0.695, 0.025);
  helmetGroup.rotation.x = -anchors.torsoLean * 0.72;
  torsoGroup.add(helmetGroup);

  const helmetGeo = buildLoftedSurface({
    cacheKey: 'bebek_helmet_loft_v1',
    axis: 'z',
    uvMode: 'wrap',
    rings: 20,
    radialSegs: 28,
    capStart: true,
    capEnd: true,
    stations: [
      { z: -0.25, cx: 0, cy: 0.095, rx: 0.052, ry: 0.018, topPinch: 0.9, botPinch: 0.85, superExp: 2.3 },
      { z: -0.175, cx: 0, cy: 0.055, rx: 0.118, ry: 0.105, topPinch: 0.88, botPinch: 0.82, superExp: 2.2 },
      { z: -0.05, cx: 0, cy: 0.02, rx: 0.146, ry: 0.156, topPinch: 0.9, botPinch: 0.82, superExp: 2.15 },
      { z: 0.06, cx: 0, cy: -0.004, rx: 0.142, ry: 0.145, topPinch: 0.88, botPinch: 0.76, botFlat: 0.86, superExp: 2.15 },
      { z: 0.14, cx: 0, cy: -0.036, rx: 0.108, ry: 0.102, topPinch: 0.84, botPinch: 0.68, botFlat: 0.78, superExp: 2.2 },
      { z: 0.196, cx: 0, cy: -0.068, rx: 0.06, ry: 0.048, topPinch: 0.8, botPinch: 0.66, botFlat: 0.72, superExp: 2.25 },
    ],
  });
  helmetGroup.add(new THREE.Mesh(helmetGeo, helmetMat));

  // Sleek dark smoked iridium visor flush across front face (+Z)
  const iridiumVisorMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1120,
    roughness: 0.05,
    metalness: 0.86,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
  });
  const darkVisor = new THREE.Mesh(
    new THREE.SphereGeometry(0.154, 22, 12, Math.PI * 0.19, Math.PI * 0.62, Math.PI * 0.34, Math.PI * 0.25),
    iridiumVisorMat,
  );
  darkVisor.scale.set(0.96, 0.98, 1.15);
  darkVisor.position.set(0, 0.015, 0.002);
  helmetGroup.add(darkVisor);

  // Thin matte-black rubber gasket brow border framing the top edge of the visor
  const browGasket = new THREE.Mesh(
    new THREE.SphereGeometry(0.156, 18, 4, Math.PI * 0.18, Math.PI * 0.64, Math.PI * 0.325, Math.PI * 0.022),
    MAT.tire,
  );
  browGasket.scale.set(0.96, 0.98, 1.15);
  browGasket.position.set(0, 0.015, 0.003);
  helmetGroup.add(browGasket);

  // Ultra-thin subtle warm-amber HDR visor reflection strip (minimal & classy, NOT a yellow block!)
  const visorGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xfbbf24).multiplyScalar(1.35),
    toneMapped: false,
  });
  const glint = new THREE.Mesh(
    new THREE.SphereGeometry(0.158, 16, 4, Math.PI * 0.28, Math.PI * 0.44, Math.PI * 0.38, Math.PI * 0.011),
    visorGlowMat,
  );
  glint.scale.set(0.96, 0.98, 1.16);
  glint.position.set(0, 0.015, 0.004);
  helmetGroup.add(glint);

  // Side visor pivot discs + chin intake grill + glossy crimson rear spoiler lip
  for (const sx of [-1, 1]) {
    const pivot = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.014, 10), MAT.carbon);
    pivot.rotation.z = Math.PI / 2;
    pivot.position.set(sx * 0.141, 0.012, 0.036);
    helmetGroup.add(pivot);
  }
  const chinVent = new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.052, 4, 8), MAT.darkMetal);
  chinVent.rotation.z = Math.PI / 2;
  chinVent.position.set(0, -0.072, 0.196);
  helmetGroup.add(chinVent);

  const spoilerWing = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.088, 4, 8), bootRedMat);
  spoilerWing.rotation.z = Math.PI / 2;
  spoilerWing.scale.set(1.0, 0.65, 1.0);
  spoilerWing.position.set(0, 0.095, -0.245);
  helmetGroup.add(spoilerWing);

  // Analytic 2-Bone IK Arms (PBR leather sleeves + carbon elbow guards + gauntlets)
  torsoGroup.updateMatrix();
  const invTorso = new THREE.Matrix4().copy(torsoGroup.matrix).invert();
  const leftGripLocal = new THREE.Vector3(...anchors.leftGripPos).applyMatrix4(invTorso);
  const rightGripLocal = new THREE.Vector3(...anchors.rightGripPos).applyMatrix4(invTorso);

  const buildGauntlet = () => (tip: THREE.Vector3) => {
    const hg = new THREE.Group();
    hg.position.copy(tip);
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), gloveMat);
    glove.scale.set(0.92, 0.84, 1.14);
    hg.add(glove);
    const knuckle = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.048, 4, 6), MAT.carbon);
    knuckle.rotation.z = Math.PI / 2;
    knuckle.position.set(0, 0.04, 0.004);
    hg.add(knuckle);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.038, 0.055, 8), bootRedMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(0, 0, -0.05);
    hg.add(cuff);
    return hg;
  };

  const leftArmIK = buildIKLimb({
    rootPos: new THREE.Vector3(0.195, 0.435, 0.008),
    targetPos: leftGripLocal,
    upperLen: 0.32,
    lowerLen: 0.31,
    poleDir: new THREE.Vector3(anchors.elbowOutX, -0.14, -0.12),
    upperRadiusTop: 0.058,
    upperRadiusMid: 0.064,
    upperRadiusBot: 0.046,
    lowerRadiusTop: 0.048,
    lowerRadiusMid: 0.052,
    lowerRadiusBot: 0.036,
    upperMat: armMat,
    lowerMat: armMat,
    jointMat: MAT.carbon,
    endDecorator: buildGauntlet(),
  });
  torsoGroup.add(leftArmIK.upperGroup);

  const rightArmIK = buildIKLimb({
    rootPos: new THREE.Vector3(-0.195, 0.435, 0.008),
    targetPos: rightGripLocal,
    upperLen: 0.32,
    lowerLen: 0.31,
    poleDir: new THREE.Vector3(-anchors.elbowOutX, -0.14, -0.12),
    upperRadiusTop: 0.058,
    upperRadiusMid: 0.064,
    upperRadiusBot: 0.046,
    lowerRadiusTop: 0.048,
    lowerRadiusMid: 0.052,
    lowerRadiusBot: 0.036,
    upperMat: armMat,
    lowerMat: armMat,
    jointMat: MAT.carbon,
    endDecorator: buildGauntlet(),
  });
  torsoGroup.add(rightArmIK.upperGroup);

  const addForearmGuard = (elbow: THREE.Group, side: 1 | -1) => {
    const guard = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.1, 4, 6), MAT.carbon);
    guard.position.set(side * 0.042, -0.04, 0.036);
    guard.rotation.x = 0.65;
    elbow.add(guard);
  };
  addForearmGuard(leftArmIK.lowerGroup, 1);
  addForearmGuard(rightArmIK.lowerGroup, -1);

  // Analytic 2-Bone IK Legs (PBR leather thighs + rounded knee pucks + tall black/crimson racing boots!)
  const buildRacingBoot = (side: 1 | -1) => (tip: THREE.Vector3) => {
    const bg = new THREE.Group();
    bg.position.copy(tip);
    const shinShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.054, 0.145, 10), bootBlackMat);
    shinShaft.position.set(0, 0.068, -0.01);
    bg.add(shinShaft);
    const shinPlate = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.088, 4, 6), MAT.plate);
    shinPlate.position.set(0, 0.08, 0.042);
    bg.add(shinPlate);
    const ankleBrace = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.01, 6, 12), MAT.carbon);
    ankleBrace.rotation.x = Math.PI / 2;
    ankleBrace.position.set(0, 0.035, -0.005);
    bg.add(ankleBrace);
    const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.125, 6, 8), bootRedMat);
    foot.rotation.x = Math.PI / 2;
    foot.scale.set(0.95, 0.78, 1.0);
    foot.position.set(0, 0.015, 0.058);
    bg.add(foot);
    const toeSlider = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 6), MAT.carbon);
    toeSlider.position.set(side * 0.04, 0.012, 0.11);
    bg.add(toeSlider);
    const sole = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.135, 6, 8), soleMat);
    sole.rotation.x = Math.PI / 2;
    sole.scale.set(0.98, 0.34, 1.0);
    sole.position.set(0, -0.015, 0.058);
    bg.add(sole);
    return bg;
  };

  const leftLegIK = buildIKLimb({
    rootPos: new THREE.Vector3(0.14, seatV.y + 0.05, seatV.z + 0.02),
    targetPos: new THREE.Vector3(anchors.leftPegPos[0], anchors.leftPegPos[1] + 0.04, anchors.leftPegPos[2]),
    upperLen: 0.38,
    lowerLen: 0.36,
    poleDir: new THREE.Vector3(anchors.kneeOutX, 0.18, 0.9),
    upperRadiusTop: 0.08,
    upperRadiusMid: 0.084,
    upperRadiusBot: 0.06,
    lowerRadiusTop: 0.06,
    lowerRadiusMid: 0.064,
    lowerRadiusBot: 0.046,
    upperMat: legMat,
    lowerMat: legMat,
    jointMat: MAT.carbon,
    endDecorator: buildRacingBoot(1),
    kneeSliderSide: 1,
  });
  riderGroup.add(leftLegIK.upperGroup);

  const rightLegIK = buildIKLimb({
    rootPos: new THREE.Vector3(-0.14, seatV.y + 0.05, seatV.z + 0.02),
    targetPos: new THREE.Vector3(anchors.rightPegPos[0], anchors.rightPegPos[1] + 0.04, anchors.rightPegPos[2]),
    upperLen: 0.38,
    lowerLen: 0.36,
    poleDir: new THREE.Vector3(-anchors.kneeOutX, 0.18, 0.9),
    upperRadiusTop: 0.08,
    upperRadiusMid: 0.084,
    upperRadiusBot: 0.06,
    lowerRadiusTop: 0.06,
    lowerRadiusMid: 0.064,
    lowerRadiusBot: 0.046,
    upperMat: legMat,
    lowerMat: legMat,
    jointMat: MAT.carbon,
    endDecorator: buildRacingBoot(-1),
    kneeSliderSide: -1,
  });
  riderGroup.add(rightLegIK.upperGroup);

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
