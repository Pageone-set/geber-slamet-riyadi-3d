import * as THREE from 'three';
import {
  buildCurvedTube,
  buildFlatRibbon,
  MAT,
  type BikeAnchors,
} from '../bikeParts';
import { buildLoftedSurface } from '../loftMesh';
import {
  getMaticHelmetPbr,
  getMaticTechLimbPbr,
  getMaticWindbreakerPbr,
} from '../materials/pbrMaterials';
import { buildIKLimb, captureRestTransforms, type RiderRigParts } from './riderShared';

/**
 * TASK 1B (CAD-LOFT REBUILD) — Rider 2: Sunmori Techwear
 * Matches docs/assets/char_var_b_lokal_roadrash.jpg #2:
 * - Glossy turquoise-cyan full-face street helmet (Z-loft, flush smoked iridium visor & subtle cyan glint)
 * - Relaxed teal-cyan waterproof windbreaker with crisp white chest V-chevron & sleeve bands (Y-loft)
 * - Signature black crossbody techwear chest sling bag (+Z) with chrome buckle & cyan zip accent
 * - Matte charcoal tactical joggers & chunky white/grey/black athletic sneakers on forward floorboards
 */
export function buildMaticRider(anchors: BikeAnchors): RiderRigParts {
  const riderGroup = new THREE.Group();

  const jacketPbr = getMaticWindbreakerPbr();
  const helmetPbr = getMaticHelmetPbr();
  const armPbr = getMaticTechLimbPbr('arm');
  const legPbr = getMaticTechLimbPbr('leg');

  const jacketMat = new THREE.MeshStandardMaterial({
    map: jacketPbr.map,
    normalMap: jacketPbr.normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: jacketPbr.roughnessMap,
    roughness: 0.62,
    metalness: 0.08,
  });
  const armMat = new THREE.MeshStandardMaterial({
    map: armPbr.map,
    normalMap: armPbr.normalMap,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughnessMap: armPbr.roughnessMap,
    roughness: 0.62,
    metalness: 0.06,
  });
  const legMat = new THREE.MeshStandardMaterial({
    map: legPbr.map,
    normalMap: legPbr.normalMap,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughnessMap: legPbr.roughnessMap,
    roughness: 0.78,
    metalness: 0.04,
  });
  const tealCollarMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.62 });
  const pantsBaseMat = new THREE.MeshStandardMaterial({ color: 0x181b22, roughness: 0.8 });
  const sneakerWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.44 });
  const sneakerGreyMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.56 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.86 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x181b22, roughness: 0.52, metalness: 0.14 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc9936d, roughness: 0.66 });

  const seatV = new THREE.Vector3(...anchors.seatPos);
  const pelvis = new THREE.Mesh(new THREE.CapsuleGeometry(0.135, 0.15, 8, 12), pantsBaseMat);
  pelvis.rotation.z = Math.PI / 2;
  pelvis.scale.set(0.84, 1.0, 0.92);
  pelvis.position.set(seatV.x, seatV.y + 0.08, seatV.z);
  riderGroup.add(pelvis);

  // Vertical Y-Loft Relaxed Athletic Techwear Windbreaker Torso
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(seatV.x, seatV.y + 0.12, seatV.z + 0.02);
  torsoGroup.rotation.x = anchors.torsoLean;
  riderGroup.add(torsoGroup);

  const torsoGeo = buildLoftedSurface({
    cacheKey: 'matic_torso_loft_v1',
    axis: 'y',
    uvMode: 'wrap',
    rings: 18,
    radialSegs: 28,
    capStart: true,
    capEnd: true,
    stations: [
      { z: 0.0, cx: 0, cy: 0.0, rx: 0.138, ry: 0.1, superExp: 2.2 },
      { z: 0.14, cx: 0, cy: 0.005, rx: 0.144, ry: 0.108, topPinch: 1.04, botPinch: 0.96, superExp: 2.25 },
      { z: 0.28, cx: 0, cy: 0.012, rx: 0.168, ry: 0.124, topPinch: 1.06, botPinch: 0.96, superExp: 2.35 },
      { z: 0.42, cx: 0, cy: 0.014, rx: 0.194, ry: 0.126, topPinch: 1.06, botPinch: 0.94, superExp: 2.4 },
      { z: 0.495, cx: 0, cy: 0.01, rx: 0.172, ry: 0.108, superExp: 2.3 },
      { z: 0.535, cx: 0, cy: 0.008, rx: 0.082, ry: 0.076, superExp: 2.1 },
    ],
  });
  torsoGroup.add(new THREE.Mesh(torsoGeo, jacketMat));

  // High zipped techwear collar + folded hood roll draped behind neck
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.024, 8, 18), tealCollarMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.525, 0.008);
  torsoGroup.add(collar);

  const hoodRoll = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.16, 6, 10), tealCollarMat);
  hoodRoll.rotation.z = Math.PI / 2;
  hoodRoll.scale.set(0.85, 1.0, 0.85);
  hoodRoll.position.set(0, 0.5, -0.095);
  torsoGroup.add(hoodRoll);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.072, 0.12, 12), skinMat);
  neck.position.set(0, 0.555, 0.012);
  torsoGroup.add(neck);

  // Subtle cyan glow material shared by visor reflection & sling zipper accent
  const visorGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x22d3ee).multiplyScalar(1.4),
    toneMapped: false,
  });

  // Signature Front Crossbody Techwear Sling Bag (matching char_var_b_lokal_roadrash.jpg #2!)
  torsoGroup.add(
    buildCurvedTube(
      [
        [0.145, 0.495, -0.05],
        [0.115, 0.44, 0.12],
        [-0.02, 0.28, 0.15],
        [-0.145, 0.14, 0.095],
      ],
      0.015,
      MAT.darkMetal,
      10,
      6,
    ),
  );
  // Back strap continuation wrapping neatly over shoulder to lower waist
  torsoGroup.add(
    buildCurvedTube(
      [
        [0.145, 0.495, -0.05],
        [0.02, 0.3, -0.142],
        [-0.145, 0.14, -0.095],
      ],
      0.015,
      MAT.darkMetal,
      10,
      6,
    ),
  );

  // Sculpted diagonal lofted carbon chest sling pack (+Z front chest)
  const slingGroup = new THREE.Group();
  slingGroup.position.set(-0.01, 0.295, 0.148);
  slingGroup.rotation.z = -0.62;
  const packGeo = buildLoftedSurface({
    cacheKey: 'matic_sling_pack_loft_v1',
    axis: 'z',
    uvMode: 'side',
    rings: 10,
    radialSegs: 16,
    capStart: true,
    capEnd: true,
    stations: [
      { z: -0.032, cx: 0, cy: 0, rx: 0.095, ry: 0.048, superExp: 2.5 },
      { z: 0.008, cx: 0, cy: 0, rx: 0.118, ry: 0.062, superExp: 2.55 },
      { z: 0.042, cx: 0, cy: 0, rx: 0.088, ry: 0.045, superExp: 2.4 },
    ],
  });
  slingGroup.add(new THREE.Mesh(packGeo, MAT.carbon));
  const slingZip = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.16, 4, 6), visorGlowMat);
  slingZip.rotation.z = Math.PI / 2;
  slingZip.position.set(0, 0.012, 0.046);
  slingGroup.add(slingZip);
  const buckle = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.024, 4, 6), MAT.chrome);
  buckle.position.set(0.115, 0.0, 0.01);
  slingGroup.add(buckle);
  torsoGroup.add(slingGroup);

  // Urban Full-Face Sunmori Helmet (Z-loft clearcoat cyan shell)
  const helmetMat = new THREE.MeshPhysicalMaterial({
    map: helmetPbr.map,
    normalMap: helmetPbr.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: helmetPbr.roughnessMap,
    roughness: 0.16,
    metalness: 0.28,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });

  const helmetGroup = new THREE.Group();
  helmetGroup.position.set(0, 0.69, 0.022);
  helmetGroup.rotation.x = -anchors.torsoLean * 0.72;
  torsoGroup.add(helmetGroup);

  const helmetGeo = buildLoftedSurface({
    cacheKey: 'matic_helmet_loft_v1',
    axis: 'z',
    uvMode: 'wrap',
    rings: 20,
    radialSegs: 28,
    capStart: true,
    capEnd: true,
    stations: [
      { z: -0.195, cx: 0, cy: 0.04, rx: 0.078, ry: 0.075, superExp: 2.1 },
      { z: -0.11, cx: 0, cy: 0.024, rx: 0.142, ry: 0.148, topPinch: 0.92, botPinch: 0.86, superExp: 2.08 },
      { z: 0.01, cx: 0, cy: 0.008, rx: 0.15, ry: 0.158, topPinch: 0.92, botPinch: 0.84, superExp: 2.08 },
      { z: 0.11, cx: 0, cy: -0.02, rx: 0.128, ry: 0.126, topPinch: 0.88, botPinch: 0.76, botFlat: 0.84, superExp: 2.12 },
      { z: 0.18, cx: 0, cy: -0.056, rx: 0.072, ry: 0.058, topPinch: 0.82, botPinch: 0.72, botFlat: 0.76, superExp: 2.2 },
    ],
  });
  helmetGroup.add(new THREE.Mesh(helmetGeo, helmetMat));

  // Flush curved dark smoked iridium visor
  const iridiumVisorMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1120,
    roughness: 0.05,
    metalness: 0.86,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
  });
  const darkVisor = new THREE.Mesh(
    new THREE.SphereGeometry(0.158, 22, 12, Math.PI * 0.19, Math.PI * 0.62, Math.PI * 0.34, Math.PI * 0.25),
    iridiumVisorMat,
  );
  darkVisor.scale.set(0.96, 0.98, 1.08);
  darkVisor.position.set(0, 0.012, 0.004);
  helmetGroup.add(darkVisor);

  // Thin matte-black rubber brow gasket
  const browGasket = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 18, 4, Math.PI * 0.18, Math.PI * 0.64, Math.PI * 0.325, Math.PI * 0.022),
    MAT.tire,
  );
  browGasket.scale.set(0.96, 0.98, 1.08);
  browGasket.position.set(0, 0.012, 0.005);
  helmetGroup.add(browGasket);

  // Ultra-thin subtle cyan reflection strip
  const glint = new THREE.Mesh(
    new THREE.SphereGeometry(0.162, 16, 4, Math.PI * 0.28, Math.PI * 0.44, Math.PI * 0.382, Math.PI * 0.011),
    visorGlowMat,
  );
  glint.scale.set(0.96, 0.98, 1.09);
  glint.position.set(0, 0.012, 0.006);
  helmetGroup.add(glint);

  // Carbon side visor pivots + dark chin intake vent
  for (const sx of [-1, 1]) {
    const pivot = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.014, 10), MAT.carbon);
    pivot.rotation.z = Math.PI / 2;
    pivot.position.set(sx * 0.145, 0.01, 0.032);
    helmetGroup.add(pivot);
  }
  const chinVent = new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.048, 4, 8), MAT.darkMetal);
  chinVent.rotation.z = Math.PI / 2;
  chinVent.position.set(0, -0.06, 0.18);
  helmetGroup.add(chinVent);

  // Slender animated trailing cyan + pearl-white helmet ribbons (driven by bikeBuilder.ts!)
  const flutterGroup = new THREE.Group();
  flutterGroup.position.set(0, 0.038, -0.185);
  const ribMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x22d3ee).multiplyScalar(1.65),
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
        [0.05, -0.025, -0.26],
        [-0.035, -0.08, -0.56],
        [0.035, -0.04, -0.82],
      ],
      0.042,
      0.024,
      ribMat,
    ),
  );
  flutterGroup.add(
    buildFlatRibbon(
      [
        [-0.025, -0.018, 0],
        [-0.055, -0.06, -0.22],
        [0.025, -0.11, -0.48],
      ],
      0.032,
      0.018,
      whiteRibMat,
    ),
  );
  helmetGroup.add(flutterGroup);

  // Analytic 2-Bone IK Arms (relaxed windbreaker sleeves + short-cuff street gloves)
  torsoGroup.updateMatrix();
  const invTorso = new THREE.Matrix4().copy(torsoGroup.matrix).invert();
  const leftGripLocal = new THREE.Vector3(...anchors.leftGripPos).applyMatrix4(invTorso);
  const rightGripLocal = new THREE.Vector3(...anchors.rightGripPos).applyMatrix4(invTorso);

  const buildStreetGlove = () => (tip: THREE.Vector3) => {
    const hg = new THREE.Group();
    hg.position.copy(tip);
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), gloveMat);
    glove.scale.set(0.92, 0.84, 1.14);
    hg.add(glove);
    const knuckle = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.044, 4, 6), MAT.carbon);
    knuckle.rotation.z = Math.PI / 2;
    knuckle.position.set(0, 0.038, 0.004);
    hg.add(knuckle);
    return hg;
  };

  const leftArmIK = buildIKLimb({
    rootPos: new THREE.Vector3(0.195, 0.435, 0.008),
    targetPos: leftGripLocal,
    upperLen: 0.31,
    lowerLen: 0.3,
    poleDir: new THREE.Vector3(anchors.elbowOutX, -0.14, -0.12),
    upperRadiusTop: 0.064,
    upperRadiusMid: 0.072,
    upperRadiusBot: 0.054,
    lowerRadiusTop: 0.056,
    lowerRadiusMid: 0.06,
    lowerRadiusBot: 0.038,
    upperMat: armMat,
    lowerMat: armMat,
    jointMat: tealCollarMat,
    endDecorator: buildStreetGlove(),
  });
  torsoGroup.add(leftArmIK.upperGroup);

  const rightArmIK = buildIKLimb({
    rootPos: new THREE.Vector3(-0.195, 0.435, 0.008),
    targetPos: rightGripLocal,
    upperLen: 0.31,
    lowerLen: 0.3,
    poleDir: new THREE.Vector3(-anchors.elbowOutX, -0.14, -0.12),
    upperRadiusTop: 0.064,
    upperRadiusMid: 0.072,
    upperRadiusBot: 0.054,
    lowerRadiusTop: 0.056,
    lowerRadiusMid: 0.06,
    lowerRadiusBot: 0.038,
    upperMat: armMat,
    lowerMat: armMat,
    jointMat: tealCollarMat,
    endDecorator: buildStreetGlove(),
  });
  torsoGroup.add(rightArmIK.upperGroup);

  // Analytic 2-Bone IK Legs (tactical joggers + chunky white/grey/black sneakers on floorboards!)
  const buildChunkySneaker = () => (tip: THREE.Vector3) => {
    const bg = new THREE.Group();
    bg.position.copy(tip);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.056, 0.07, 10), pantsBaseMat);
    cuff.position.set(0, 0.04, -0.01);
    bg.add(cuff);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.12, 6, 8), sneakerWhiteMat);
    upper.rotation.x = Math.PI / 2;
    upper.scale.set(0.96, 0.78, 1.0);
    upper.position.set(0, 0.016, 0.058);
    bg.add(upper);
    const heelAccent = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.05, 6, 8), sneakerGreyMat);
    heelAccent.rotation.x = Math.PI / 2;
    heelAccent.scale.set(1.02, 0.72, 1.0);
    heelAccent.position.set(0, 0.02, 0.0);
    bg.add(heelAccent);
    const midsole = new THREE.Mesh(new THREE.CapsuleGeometry(0.049, 0.135, 6, 8), sneakerWhiteMat);
    midsole.rotation.x = Math.PI / 2;
    midsole.scale.set(1.06, 0.42, 1.0);
    midsole.position.set(0, -0.008, 0.06);
    bg.add(midsole);
    const outsole = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.136, 6, 8), soleMat);
    outsole.rotation.x = Math.PI / 2;
    outsole.scale.set(1.08, 0.2, 1.0);
    outsole.position.set(0, -0.022, 0.06);
    bg.add(outsole);
    return bg;
  };

  const leftLegIK = buildIKLimb({
    rootPos: new THREE.Vector3(0.14, seatV.y + 0.05, seatV.z + 0.02),
    targetPos: new THREE.Vector3(anchors.leftPegPos[0], anchors.leftPegPos[1] + 0.04, anchors.leftPegPos[2]),
    upperLen: 0.39,
    lowerLen: 0.37,
    poleDir: new THREE.Vector3(anchors.kneeOutX, 0.18, 0.9),
    upperRadiusTop: 0.082,
    upperRadiusMid: 0.086,
    upperRadiusBot: 0.062,
    lowerRadiusTop: 0.062,
    lowerRadiusMid: 0.064,
    lowerRadiusBot: 0.046,
    upperMat: legMat,
    lowerMat: legMat,
    jointMat: pantsBaseMat,
    endDecorator: buildChunkySneaker(),
  });
  riderGroup.add(leftLegIK.upperGroup);

  const rightLegIK = buildIKLimb({
    rootPos: new THREE.Vector3(-0.14, seatV.y + 0.05, seatV.z + 0.02),
    targetPos: new THREE.Vector3(anchors.rightPegPos[0], anchors.rightPegPos[1] + 0.04, anchors.rightPegPos[2]),
    upperLen: 0.39,
    lowerLen: 0.37,
    poleDir: new THREE.Vector3(-anchors.kneeOutX, 0.18, 0.9),
    upperRadiusTop: 0.082,
    upperRadiusMid: 0.086,
    upperRadiusBot: 0.062,
    lowerRadiusTop: 0.062,
    lowerRadiusMid: 0.064,
    lowerRadiusBot: 0.046,
    upperMat: legMat,
    lowerMat: legMat,
    jointMat: pantsBaseMat,
    endDecorator: buildChunkySneaker(),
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
