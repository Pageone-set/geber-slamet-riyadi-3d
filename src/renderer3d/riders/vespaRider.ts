import * as THREE from 'three';
import {
  buildAthleticTorsoGeo,
  buildFlatRibbon,
  MAT,
  type BikeAnchors,
} from '../bikeParts';
import {
  createBatikScarfTexture,
  createRiderFaceTexture,
  createRiderOutfitTexture,
} from '../textures';
import { buildIKLimb, captureRestTransforms, type RiderRigParts } from './riderShared';

/**
 * Rider 4: Scooterist Bogo Solo — extracted for dedicated Task 1D deep polish.
 */
export function buildVespaRider(anchors: BikeAnchors): RiderRigParts {
  const riderGroup = new THREE.Group();
  const outfitTex = createRiderOutfitTexture('vespa');
  const jacketMat = new THREE.MeshStandardMaterial({ map: outfitTex, roughness: 0.72, metalness: 0.06 });
  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x52613a, roughness: 0.84 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x26416b, roughness: 0.78 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.42 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.82 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x1b1f29, roughness: 0.58 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc9936d, roughness: 0.64 });
  const denimCuffMat = new THREE.MeshStandardMaterial({ color: 0x607fa8, roughness: 0.8 });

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
    color: 0x4f301b,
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
    color: new THREE.Color(0xfbbf24).multiplyScalar(1.95),
    toneMapped: false,
  });

  const headBase = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), skinMat);
  headBase.scale.set(0.84, 0.94, 0.88);
  headBase.position.set(0, -0.045, 0.055);
  helmetGroup.add(headBase);

  const faceTex = createRiderFaceTexture();
  const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.62 });
  const facePatch = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 16, 12, Math.PI * 0.22, Math.PI * 0.56, Math.PI * 0.24, Math.PI * 0.54),
    faceMat,
  );
  facePatch.scale.set(0.84, 0.94, 0.92);
  facePatch.position.set(0, -0.045, 0.062);
  helmetGroup.add(facePatch);

  const bogoTrim = new THREE.Mesh(
    new THREE.TorusGeometry(0.192, 0.016, 6, 22),
    new THREE.MeshStandardMaterial({ color: 0x26170e, roughness: 0.72 }),
  );
  bogoTrim.rotation.x = Math.PI * 0.64;
  bogoTrim.position.set(0, -0.02, 0.04);
  helmetGroup.add(bogoTrim);
  const peak = new THREE.Mesh(new THREE.SphereGeometry(0.155, 12, 8), MAT.darkMetal);
  peak.scale.set(1.04, 0.22, 0.48);
  peak.position.set(0, 0.085, 0.17);
  helmetGroup.add(peak);

  for (const gx of [-0.064, 0.064]) {
    const pod = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.012, 6, 14), MAT.chrome);
    pod.position.set(gx, 0.1, 0.195);
    helmetGroup.add(pod);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.042, 12), visorGlowMat);
    lens.position.set(gx, 0.1, 0.2);
    helmetGroup.add(lens);
  }

  const parkaCollar = new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.032, 8, 16), sleeveMat);
  parkaCollar.rotation.x = Math.PI / 2 + 0.18;
  parkaCollar.position.set(0, 0.5, 0.0);
  torsoGroup.add(parkaCollar);
  const placket = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.42, 4, 6), sleeveMat);
  placket.scale.set(1.1, 1.0, 0.42);
  placket.position.set(0, 0.26, 0.135);
  torsoGroup.add(placket);
  for (const sx of [-1, 1]) {
    const tab = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.08, 4, 6), sleeveMat);
    tab.rotation.z = Math.PI / 2;
    tab.position.set(sx * 0.14, 0.48, 0.0);
    torsoGroup.add(tab);
    for (const py of [0.32, 0.14]) {
      const pkt = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.045, 4, 6), sleeveMat);
      pkt.rotation.z = Math.PI / 2;
      pkt.scale.set(1, 1, 0.45);
      pkt.position.set(sx * 0.095, py, 0.13);
      torsoGroup.add(pkt);
    }
  }

  const batikTex = createBatikScarfTexture();
  const scarfMat = new THREE.MeshStandardMaterial({
    map: batikTex,
    roughness: 0.78,
    side: THREE.DoubleSide,
  });
  const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.034, 8, 16), scarfMat);
  wrap.rotation.x = Math.PI / 2 + 0.18;
  wrap.position.set(0, 0.525, 0.01);
  torsoGroup.add(wrap);

  const bibGeo = new THREE.ConeGeometry(0.11, 0.16, 3);
  bibGeo.rotateX(Math.PI);
  bibGeo.scale(1.15, 1.0, 0.28);
  const bib = new THREE.Mesh(bibGeo, scarfMat);
  bib.position.set(0, 0.44, 0.125);
  torsoGroup.add(bib);

  const flutterGroup = new THREE.Group();
  flutterGroup.position.set(0, 0.52, -0.1);
  flutterGroup.add(
    buildFlatRibbon(
      [
        [0.03, 0, 0],
        [0.08, -0.04, -0.26],
        [-0.02, -0.1, -0.56],
        [0.05, -0.06, -0.82],
      ],
      0.095,
      0.065,
      scarfMat,
    ),
  );
  flutterGroup.add(
    buildFlatRibbon(
      [
        [-0.04, -0.02, -0.01],
        [-0.08, -0.08, -0.24],
        [0.02, -0.14, -0.52],
      ],
      0.072,
      0.048,
      scarfMat,
    ),
  );
  torsoGroup.add(flutterGroup);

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
    upperRadiusTop: 0.062,
    upperRadiusMid: 0.068,
    upperRadiusBot: 0.05,
    lowerRadiusTop: 0.052,
    lowerRadiusMid: 0.056,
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
    upperRadiusTop: 0.062,
    upperRadiusMid: 0.068,
    upperRadiusBot: 0.05,
    lowerRadiusTop: 0.052,
    lowerRadiusMid: 0.056,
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
    const turnup = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.04, 10), denimCuffMat);
    turnup.position.set(0, 0.088, -0.005);
    bg.add(turnup);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.08, 10), bootMat);
    cuff.position.set(0, 0.036, -0.01);
    bg.add(cuff);
    const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.13, 6, 8), bootMat);
    foot.rotation.x = Math.PI / 2;
    foot.scale.set(0.95, 0.78, 1.0);
    foot.position.set(0, 0.015, 0.06);
    bg.add(foot);
    const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.046, 8, 8), MAT.plate);
    toeCap.scale.set(0.95, 0.62, 0.85);
    toeCap.position.set(0, 0.012, 0.13);
    bg.add(toeCap);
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
