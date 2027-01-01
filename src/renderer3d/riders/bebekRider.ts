import * as THREE from 'three';
import { MAT, type BikeAnchors } from '../bikeParts';
import {
  getBebekHelmetPbr,
  getBebekWearpackPbr,
  getRacingLeatherLimbPbr,
} from '../materials/pbrMaterials';
import {
  bakeSdfGeometry,
  sdCapsule,
  sdEllipsoid,
  sdRoundCone,
  sdSphere,
  smin,
  sSub,
} from '../sdf/sdfMesher';
import { buildIKLimb, captureRestTransforms, type RiderRigParts } from './riderShared';

/**
 * TASK 1A (SDF HYBRID EDITION) — Rider 3: Joki Road Race
 * - Seamless SDF-sculpted aerodynamic MotoGP helmet (cranial shell + chin-bar wedge
 *   + blended rear spoiler + carved visor eyeport recess & brow vents via sSub!).
 * - Seamless SDF-sculpted athletic V-tapered wearpack torso (pectorals + deltoids
 *   + blended back speed hump "punuk balap" + racing collar + baked 3D Cavity AO!).
 * - 2-Bone IK articulated PBR leather limbs so hands grip bars & boots lock onto footpegs!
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
    roughness: 0.46,
    metalness: 0.14,
    vertexColors: true,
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

  // Seamless SDF Sculpted Athletic V-Tapered Torso + Blended Speed Hump + Shoulder Deltoids!
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(seatV.x, seatV.y + 0.12, seatV.z + 0.02);
  torsoGroup.rotation.x = anchors.torsoLean;
  riderGroup.add(torsoGroup);

  const torsoGeo = bakeSdfGeometry('bebek_torso_sdf_v1', {
    bounds: [-0.3, -0.02, -0.28, 0.3, 0.58, 0.24],
    resolution: [26, 32, 24],
    uvMode: 'cylindrical',
    smoothPasses: 1,
    aoRadius: 0.065,
    sdf: (x, y, z) => {
      const ax = Math.abs(x);
      // Tapered athletic waist -> broad chest
      const waist = sdEllipsoid(x, y, z, 0, 0.11, 0.0, 0.142, 0.14, 0.105);
      const ribcage = sdEllipsoid(x, y, z, 0, 0.28, 0.008, 0.172, 0.14, 0.122);
      const chest = sdEllipsoid(x, y, z, 0, 0.4, 0.018, 0.195, 0.115, 0.128);
      let d = smin(smin(waist, ribcage, 0.07), chest, 0.065);

      // Subtle sculpted pectoral muscles on front (+Z)
      const pec = sdEllipsoid(ax, y, z, 0.075, 0.37, 0.09, 0.078, 0.065, 0.048);
      d = smin(d, pec, 0.035);

      // Broad shoulder deltoids smoothly blended into chest
      const shoulder = sdSphere(ax, y, z, 0.195, 0.44, 0.002, 0.088);
      d = smin(d, shoulder, 0.055);

      // Blended aerodynamic racing speed hump ("punuk balap") down upper spine (-Z)!
      const hump = sdRoundCone(x, y, z, 0, 0.49, -0.08, 0, 0.22, -0.135, 0.095, 0.052);
      d = smin(d, hump, 0.055);

      // High fitted collar rim
      const collar = sdCapsule(x, y, z, 0, 0.49, 0.01, 0, 0.54, 0.012, 0.084);
      d = smin(d, collar, 0.038);

      return d;
    },
  });
  torsoGroup.add(new THREE.Mesh(torsoGeo, suitMat));

  // Neck gaiter + waist leather belt/buckle + carbon shoulder armor caps
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.08, 0.13, 12), neckSuitMat);
  neck.position.set(0, 0.56, 0.015);
  torsoGroup.add(neck);

  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.02, 6, 18), MAT.tire);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.06, 0.78, 1.0);
  belt.position.set(0, 0.08, 0.0);
  torsoGroup.add(belt);
  const beltBuckle = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.036, 4, 6), MAT.chrome);
  beltBuckle.rotation.z = Math.PI / 2;
  beltBuckle.position.set(0, 0.08, 0.118);
  torsoGroup.add(beltBuckle);

  for (const sx of [-1, 1]) {
    const armor = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), MAT.carbon);
    armor.scale.set(0.92, 0.58, 1.08);
    armor.position.set(sx * 0.21, 0.465, 0.004);
    torsoGroup.add(armor);
  }

  // Seamless SDF Sculpted Aero MotoGP Helmet (cranial shell + chin wedge + spoiler + eyeport sSub!)
  const helmetMat = new THREE.MeshPhysicalMaterial({
    map: helmetPbr.map,
    normalMap: helmetPbr.normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: helmetPbr.roughnessMap,
    roughness: 0.2,
    metalness: 0.38,
    clearcoat: 0.96,
    clearcoatRoughness: 0.05,
    vertexColors: true,
  });

  const helmetGroup = new THREE.Group();
  helmetGroup.position.set(0, 0.72, 0.03);
  helmetGroup.rotation.x = -anchors.torsoLean * 0.72;
  torsoGroup.add(helmetGroup);

  const helmetGeo = bakeSdfGeometry('bebek_helmet_sdf_v1', {
    bounds: [-0.24, -0.22, -0.34, 0.24, 0.26, 0.3],
    resolution: [28, 28, 32],
    uvMode: 'spherical',
    smoothPasses: 1,
    aoRadius: 0.055,
    sdf: (x, y, z) => {
      const ax = Math.abs(x);
      // Cranial oval shell
      const dome = sdEllipsoid(x, y, z, 0, 0.015, -0.01, 0.178, 0.188, 0.205);
      // Aggressive protruding pointed MotoGP chin-bar!
      const chin = sdRoundCone(x, y, z, 0, -0.085, 0.08, 0, -0.092, 0.222, 0.092, 0.044);
      let d = smin(dome, chin, 0.068);
      // Cheek / jaw flare lines
      const jaw = sdRoundCone(ax, y, z, 0.098, -0.03, -0.02, 0.062, -0.082, 0.16, 0.068, 0.046);
      d = smin(d, jaw, 0.045);
      // Seamless blended aerodynamic rear spoiler wing (-Z)!
      const wing = sdRoundCone(x, y, z, 0, 0.085, -0.1, 0, 0.135, -0.285, 0.082, 0.028);
      const wingSide = sdRoundCone(ax, y, z, 0.07, 0.095, -0.13, 0.095, 0.13, -0.255, 0.032, 0.018);
      d = smin(d, smin(wing, wingSide, 0.035), 0.048);

      // Carve recessed visor eyeport cavity cleanly on front face (+Z)!
      const eyeport = sdEllipsoid(x, y, z, 0, 0.025, 0.22, 0.155, 0.082, 0.125);
      d = sSub(d, eyeport, 0.018);

      // Carve subtle top aero intake brow vents
      const vent = sdEllipsoid(ax, y, z, 0.055, 0.165, 0.12, 0.026, 0.018, 0.055);
      d = sSub(d, vent, 0.01);

      return d;
    },
  });
  helmetGroup.add(new THREE.Mesh(helmetGeo, helmetMat));

  // Glossy curved dark iridium visor seated inside the carved SDF eyeport recess!
  const iridiumVisorMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.06,
    metalness: 0.82,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
  });
  const darkVisor = new THREE.Mesh(
    new THREE.SphereGeometry(0.194, 20, 12, Math.PI * 0.18, Math.PI * 0.64, Math.PI * 0.31, Math.PI * 0.28),
    iridiumVisorMat,
  );
  darkVisor.scale.set(0.95, 0.96, 1.08);
  darkVisor.position.set(0, 0.012, 0.008);
  helmetGroup.add(darkVisor);

  // Thin sleek warm-amber HDR visor rim glint
  const visorGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xfbbf24).multiplyScalar(1.85),
    toneMapped: false,
  });
  const glint = new THREE.Mesh(
    new THREE.SphereGeometry(0.198, 18, 6, Math.PI * 0.24, Math.PI * 0.52, Math.PI * 0.345, Math.PI * 0.022),
    visorGlowMat,
  );
  glint.scale.set(0.95, 0.96, 1.09);
  glint.position.set(0, 0.012, 0.01);
  helmetGroup.add(glint);

  // Side visor pivot discs + chin intake grill + spoiler gold lip
  for (const sx of [-1, 1]) {
    const pivot = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.016, 10), MAT.carbon);
    pivot.rotation.z = Math.PI / 2;
    pivot.position.set(sx * 0.172, 0.018, 0.048);
    helmetGroup.add(pivot);
  }
  const chinVent = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.068, 4, 8), MAT.darkMetal);
  chinVent.rotation.z = Math.PI / 2;
  chinVent.position.set(0, -0.095, 0.236);
  helmetGroup.add(chinVent);
  const spoilerTrim = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.1, 4, 8), MAT.goldBright);
  spoilerTrim.rotation.z = Math.PI / 2;
  spoilerTrim.position.set(0, 0.135, -0.285);
  helmetGroup.add(spoilerTrim);

  // Analytic 2-Bone IK Arms (PBR leather sleeves + carbon elbow/forearm armor + gauntlets)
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

  const addForearmGuard = (elbow: THREE.Group, side: 1 | -1) => {
    const guard = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.11, 4, 6), MAT.carbon);
    guard.position.set(side * 0.046, -0.04, 0.04);
    guard.rotation.x = 0.65;
    elbow.add(guard);
  };
  addForearmGuard(leftArmIK.lowerGroup, 1);
  addForearmGuard(rightArmIK.lowerGroup, -1);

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
