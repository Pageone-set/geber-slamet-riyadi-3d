import * as THREE from 'three';
import { buildAthleticTorsoGeo, MAT, type BikeAnchors } from '../bikeParts';
import { createRiderOutfitTexture } from '../textures';
import { buildIKLimb, captureRestTransforms, type RiderRigParts } from './riderShared';

/**
 * Rider 1: Streetfighter Cakil — extracted for dedicated Task 1C deep polish.
 */
export function buildSportRider(anchors: BikeAnchors): RiderRigParts {
  const riderGroup = new THREE.Group();
  const outfitTex = createRiderOutfitTexture('sport');
  const jacketMat = new THREE.MeshStandardMaterial({ map: outfitTex, roughness: 0.72, metalness: 0.06 });
  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x161922, roughness: 0.8 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x161922, roughness: 0.78 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.62 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0x11151d, roughness: 0.82 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x1b1f29, roughness: 0.58 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc9936d, roughness: 0.64 });

  const seatV = new THREE.Vector3(...anchors.seatPos);
  const pelvis = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.16, 8, 12), pantsMat);
  pelvis.rotation.z = Math.PI / 2;
  pelvis.scale.set(0.84, 1.0, 0.92);
  pelvis.position.set(seatV.x, seatV.y + 0.08, seatV.z);
  riderGroup.add(pelvis);

  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(seatV.x, seatV.y + 0.12, seatV.z + 0.02);
  torsoGroup.rotation.x = anchors.torsoLean;
  riderGroup.add(torsoGroup);

  torsoGroup.add(new THREE.Mesh(buildAthleticTorsoGeo(), jacketMat));

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.078, 0.13, 12), skinMat);
  neck.position.set(0, 0.56, 0.015);
  torsoGroup.add(neck);

  const helmetMat = new THREE.MeshPhysicalMaterial({
    color: 0x1b1e26,
    roughness: 0.58,
    metalness: 0.24,
    clearcoat: 0.18,
    clearcoatRoughness: 0.06,
  });
  const helmetGroup = new THREE.Group();
  helmetGroup.position.set(0, 0.72, 0.03);
  helmetGroup.rotation.x = -anchors.torsoLean * 0.72;
  torsoGroup.add(helmetGroup);

  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.195, 22, 18), helmetMat);
  shell.scale.set(0.94, 1.0, 1.07);
  helmetGroup.add(shell);

  const visorGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xff6a00).multiplyScalar(1.95),
    toneMapped: false,
  });

  const chinBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.15, 6, 10), helmetMat);
  chinBar.rotation.z = Math.PI / 2;
  chinBar.position.set(0, -0.095, 0.17);
  helmetGroup.add(chinBar);
  for (const vx of [-0.045, 0, 0.045]) {
    const slat = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.036, 4, 6), MAT.darkMetal);
    slat.position.set(vx, -0.095, 0.236);
    helmetGroup.add(slat);
  }
  const peak = new THREE.Mesh(new THREE.SphereGeometry(0.155, 12, 8), helmetMat);
  peak.scale.set(1.02, 0.2, 0.56);
  peak.position.set(0, 0.12, 0.15);
  helmetGroup.add(peak);

  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.198, 0.022, 6, 22), MAT.darkMetal);
  strap.rotation.x = Math.PI / 2;
  strap.scale.set(0.95, 1.08, 1.0);
  helmetGroup.add(strap);
  const frame = new THREE.Mesh(
    new THREE.SphereGeometry(0.205, 18, 10, Math.PI * 0.22, Math.PI * 0.56, Math.PI * 0.34, Math.PI * 0.24),
    MAT.darkMetal,
  );
  frame.scale.set(0.96, 1.0, 1.11);
  helmetGroup.add(frame);
  const lens = new THREE.Mesh(
    new THREE.SphereGeometry(0.209, 18, 10, Math.PI * 0.26, Math.PI * 0.48, Math.PI * 0.38, Math.PI * 0.16),
    visorGlowMat,
  );
  lens.scale.set(0.96, 1.0, 1.13);
  helmetGroup.add(lens);

  const hoodRoll = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.044, 8, 16, Math.PI * 1.45), sleeveMat);
  hoodRoll.rotation.x = Math.PI / 2 + 0.3;
  hoodRoll.rotation.z = Math.PI * 0.78;
  hoodRoll.position.set(0, 0.52, -0.04);
  torsoGroup.add(hoodRoll);
  const denimMat = new THREE.MeshStandardMaterial({ color: 0x2c3e55, roughness: 0.84 });
  const vestCollar = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.19, 6, 8), denimMat);
  vestCollar.rotation.z = Math.PI / 2;
  vestCollar.position.set(0, 0.48, -0.13);
  torsoGroup.add(vestCollar);
  for (const sx of [-1, 1]) {
    const lapel = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.16, 4, 6), denimMat);
    lapel.position.set(sx * 0.085, 0.36, 0.125);
    lapel.rotation.z = sx * 0.25;
    torsoGroup.add(lapel);
    const pocket = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.06, 4, 6), denimMat);
    pocket.rotation.z = Math.PI / 2;
    pocket.scale.set(1, 1, 0.45);
    pocket.position.set(sx * 0.095, 0.29, 0.138);
    torsoGroup.add(pocket);
    const armTrim = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.012, 6, 12), denimMat);
    armTrim.rotation.y = Math.PI / 2;
    armTrim.position.set(sx * 0.205, 0.42, 0.0);
    torsoGroup.add(armTrim);
  }

  torsoGroup.updateMatrix();
  const invTorso = new THREE.Matrix4().copy(torsoGroup.matrix).invert();
  const leftGripLocal = new THREE.Vector3(...anchors.leftGripPos).applyMatrix4(invTorso);
  const rightGripLocal = new THREE.Vector3(...anchors.rightGripPos).applyMatrix4(invTorso);

  const buildHand = () => (tip: THREE.Vector3) => {
    const hg = new THREE.Group();
    hg.position.copy(tip);
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), gloveMat);
    glove.scale.set(0.92, 0.85, 1.15);
    hg.add(glove);
    const knuckle = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.055, 4, 6), MAT.goldBright);
    knuckle.rotation.z = Math.PI / 2;
    knuckle.position.set(0, 0.046, 0);
    hg.add(knuckle);
    return hg;
  };

  const leftArmIK = buildIKLimb({
    rootPos: new THREE.Vector3(0.2, 0.44, 0.0),
    targetPos: leftGripLocal,
    upperLen: 0.31,
    lowerLen: 0.3,
    poleDir: new THREE.Vector3(anchors.elbowOutX, -0.14, -0.12),
    upperRadiusTop: 0.062 * 1.06,
    upperRadiusMid: 0.068 * 1.06,
    upperRadiusBot: 0.05 * 1.06,
    lowerRadiusTop: 0.052 * 1.06,
    lowerRadiusMid: 0.056 * 1.06,
    lowerRadiusBot: 0.038,
    upperMat: sleeveMat,
    lowerMat: skinMat,
    jointMat: skinMat,
    endDecorator: buildHand(),
  });
  torsoGroup.add(leftArmIK.upperGroup);

  const rightArmIK = buildIKLimb({
    rootPos: new THREE.Vector3(-0.2, 0.44, 0.0),
    targetPos: rightGripLocal,
    upperLen: 0.31,
    lowerLen: 0.3,
    poleDir: new THREE.Vector3(-anchors.elbowOutX, -0.14, -0.12),
    upperRadiusTop: 0.062 * 1.06,
    upperRadiusMid: 0.068 * 1.06,
    upperRadiusBot: 0.05 * 1.06,
    lowerRadiusTop: 0.052 * 1.06,
    lowerRadiusMid: 0.056 * 1.06,
    lowerRadiusBot: 0.038,
    upperMat: sleeveMat,
    lowerMat: skinMat,
    jointMat: skinMat,
    endDecorator: buildHand(),
  });
  torsoGroup.add(rightArmIK.upperGroup);

  const buildBoot = () => (tip: THREE.Vector3) => {
    const bg = new THREE.Group();
    bg.position.copy(tip);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.08, 10), bootMat);
    cuff.position.set(0, 0.036, -0.01);
    bg.add(cuff);
    const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.13, 6, 8), bootMat);
    foot.rotation.x = Math.PI / 2;
    foot.scale.set(0.95, 0.78, 1.0);
    foot.position.set(0, 0.015, 0.06);
    bg.add(foot);
    const sole = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.14, 6, 8), soleMat);
    sole.rotation.x = Math.PI / 2;
    sole.scale.set(0.98, 0.32, 1.0);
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
    upperRadiusTop: 0.084 * 1.08,
    upperRadiusMid: 0.088 * 1.08,
    upperRadiusBot: 0.064,
    lowerRadiusTop: 0.064,
    lowerRadiusMid: 0.068,
    lowerRadiusBot: 0.048,
    upperMat: pantsMat,
    lowerMat: pantsMat,
    jointMat: pantsMat,
    endDecorator: buildBoot(),
  });
  riderGroup.add(leftLegIK.upperGroup);

  const rightLegIK = buildIKLimb({
    rootPos: new THREE.Vector3(-0.15, seatV.y + 0.05, seatV.z + 0.02),
    targetPos: new THREE.Vector3(anchors.rightPegPos[0], anchors.rightPegPos[1] + 0.04, anchors.rightPegPos[2]),
    upperLen: 0.4,
    lowerLen: 0.38,
    poleDir: new THREE.Vector3(-anchors.kneeOutX, 0.18, 0.9),
    upperRadiusTop: 0.084 * 1.08,
    upperRadiusMid: 0.088 * 1.08,
    upperRadiusBot: 0.064,
    lowerRadiusTop: 0.064,
    lowerRadiusMid: 0.068,
    lowerRadiusBot: 0.048,
    upperMat: pantsMat,
    lowerMat: pantsMat,
    jointMat: pantsMat,
    endDecorator: buildBoot(),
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
