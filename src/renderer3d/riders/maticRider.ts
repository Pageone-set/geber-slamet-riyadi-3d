import * as THREE from 'three';
import {
  buildAthleticTorsoGeo,
  buildCurvedTube,
  buildFlatRibbon,
  MAT,
  type BikeAnchors,
} from '../bikeParts';
import { createRiderOutfitTexture } from '../textures';
import { buildIKLimb, captureRestTransforms, type RiderRigParts } from './riderShared';

/**
 * Rider 2: Sunmori Techwear — extracted for dedicated Task 1B deep polish.
 */
export function buildMaticRider(anchors: BikeAnchors): RiderRigParts {
  const riderGroup = new THREE.Group();
  const outfitTex = createRiderOutfitTexture('matic');
  const jacketMat = new THREE.MeshStandardMaterial({ map: outfitTex, roughness: 0.72, metalness: 0.06 });
  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.48 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x161922, roughness: 0.78 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.42 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.82 });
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
    color: 0x06b6d4,
    roughness: 0.14,
    metalness: 0.36,
    clearcoat: 0.95,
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
    color: new THREE.Color(0x22d3ee).multiplyScalar(1.95),
    toneMapped: false,
  });

  const darkVisor = new THREE.Mesh(
    new THREE.SphereGeometry(0.204, 20, 12, Math.PI * 0.17, Math.PI * 0.66, Math.PI * 0.30, Math.PI * 0.30),
    MAT.carbon,
  );
  darkVisor.scale.set(0.96, 1.0, 1.11);
  helmetGroup.add(darkVisor);
  const browGlow = new THREE.Mesh(
    new THREE.SphereGeometry(0.208, 18, 8, Math.PI * 0.24, Math.PI * 0.52, Math.PI * 0.36, Math.PI * 0.065),
    visorGlowMat,
  );
  browGlow.scale.set(0.96, 1.0, 1.12);
  helmetGroup.add(browGlow);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.125, 0.09, 14), sleeveMat);
  collar.position.set(0, 0.52, 0.01);
  torsoGroup.add(collar);

  torsoGroup.add(
    buildCurvedTube(
      [
        [0.16, 0.5, -0.05],
        [0.01, 0.29, -0.155],
        [-0.17, 0.12, -0.09],
      ],
      0.022,
      MAT.darkMetal,
      10,
      6,
    ),
  );
  const buckle = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.03, 4, 8), MAT.chrome);
  buckle.position.set(0.1, 0.42, -0.12);
  buckle.rotation.z = -0.6;
  torsoGroup.add(buckle);
  const pack = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.21, 8, 12), MAT.carbon);
  pack.rotation.z = -0.58;
  pack.scale.set(0.9, 1.0, 0.68);
  pack.position.set(-0.04, 0.27, -0.16);
  torsoGroup.add(pack);
  const zip = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.17, 4, 6), visorGlowMat);
  zip.rotation.z = -0.58;
  zip.position.set(-0.04, 0.27, -0.21);
  torsoGroup.add(zip);

  const flutterGroup = new THREE.Group();
  flutterGroup.position.set(0, 0.05, -0.19);
  const ribMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x22d3ee).multiplyScalar(1.75),
    toneMapped: false,
    side: THREE.DoubleSide,
  });
  const whiteRibMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.45,
    side: THREE.DoubleSide,
  });
  flutterGroup.add(
    buildFlatRibbon(
      [
        [0.02, 0, 0],
        [0.06, -0.03, -0.28],
        [-0.04, -0.09, -0.6],
        [0.04, -0.05, -0.9],
      ],
      0.055,
      0.032,
      ribMat,
    ),
  );
  flutterGroup.add(
    buildFlatRibbon(
      [
        [-0.03, -0.02, 0],
        [-0.06, -0.07, -0.22],
        [0.03, -0.13, -0.52],
      ],
      0.042,
      0.022,
      whiteRibMat,
    ),
  );
  helmetGroup.add(flutterGroup);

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
    return hg;
  };

  const leftArmIK = buildIKLimb({
    rootPos: new THREE.Vector3(0.2, 0.44, 0.0),
    targetPos: leftGripLocal,
    upperLen: 0.31,
    lowerLen: 0.3,
    poleDir: new THREE.Vector3(anchors.elbowOutX, -0.14, -0.12),
    upperRadiusTop: 0.062 * 1.18,
    upperRadiusMid: 0.068 * 1.18,
    upperRadiusBot: 0.05 * 1.18,
    lowerRadiusTop: 0.052 * 1.18,
    lowerRadiusMid: 0.056 * 1.18,
    lowerRadiusBot: 0.038,
    upperMat: sleeveMat,
    lowerMat: sleeveMat,
    jointMat: sleeveMat,
    endDecorator: buildHand(),
  });
  torsoGroup.add(leftArmIK.upperGroup);

  const rightArmIK = buildIKLimb({
    rootPos: new THREE.Vector3(-0.2, 0.44, 0.0),
    targetPos: rightGripLocal,
    upperLen: 0.31,
    lowerLen: 0.3,
    poleDir: new THREE.Vector3(-anchors.elbowOutX, -0.14, -0.12),
    upperRadiusTop: 0.062 * 1.18,
    upperRadiusMid: 0.068 * 1.18,
    upperRadiusBot: 0.05 * 1.18,
    lowerRadiusTop: 0.052 * 1.18,
    lowerRadiusMid: 0.056 * 1.18,
    lowerRadiusBot: 0.038,
    upperMat: sleeveMat,
    lowerMat: sleeveMat,
    jointMat: sleeveMat,
    endDecorator: buildHand(),
  });
  torsoGroup.add(rightArmIK.upperGroup);

  const buildSneaker = () => (tip: THREE.Vector3) => {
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
    sole.scale.set(1.06, 0.44, 1.0);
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
    upperMat: pantsMat,
    lowerMat: pantsMat,
    jointMat: pantsMat,
    endDecorator: buildSneaker(),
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
    upperMat: pantsMat,
    lowerMat: pantsMat,
    jointMat: pantsMat,
    endDecorator: buildSneaker(),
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
    flutterGroup,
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
