import * as THREE from 'three';
import {
  buildBrakeCaliper,
  buildChainDrive,
  buildCoiloverShock,
  buildCurvedTube,
  buildEngineCore,
  buildHandlebarCockpit,
  buildSportWheel,
  buildTailTidy,
  extrudeSideProfile,
  MAT,
  type BikeAnchors,
} from '../bikeParts';
import type { MotorcycleBuildResult } from '../motorcycleModels';

/**
 * Banteng Herex (Superbike Streetfighter) — extracted for dedicated Task 1C deep polish.
 */
export function buildSportBike(
  riderColorHex: string,
  modelGroup: THREE.Group,
): Omit<MotorcycleBuildResult, 'flameLeft' | 'flameRight' | 'flameMat'> {
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(riderColorHex),
    roughness: 0.16,
    metalness: 0.78,
    clearcoat: 0.94,
    clearcoatRoughness: 0.08,
  });

  const baseRimGlowHex = 0xff6a00;
  const rimGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(baseRimGlowHex).multiplyScalar(2.1),
    transparent: true,
    opacity: 0.96,
    toneMapped: false,
  });

  const wheelRadius = 0.44;
  const tireTube = 0.105;
  const wheelbase = 1.64;
  const rearZ = -wheelbase * 0.48;
  const frontZ = wheelbase * 0.48;

  const anchors: BikeAnchors = {
    seatPos: [0, 0.9, -0.24],
    torsoLean: 0.48,
    leftGripPos: [0.36, wheelRadius + 0.64, frontZ - 0.25],
    rightGripPos: [-0.36, wheelRadius + 0.64, frontZ - 0.25],
    leftPegPos: [0.27, 0.46, -0.24],
    rightPegPos: [-0.27, 0.46, -0.24],
    kneeOutX: 0.18,
    elbowOutX: 0.2,
  };

  const rearWheel = buildSportWheel(wheelRadius, tireTube, MAT.gold, rimGlowMat, 5, false);
  rearWheel.position.set(0, wheelRadius, rearZ);
  modelGroup.add(rearWheel);

  const rearCal = buildBrakeCaliper(MAT.caliperGold, wheelRadius, tireTube);
  rearCal.position.z += rearZ;
  rearCal.position.y += wheelRadius;
  modelGroup.add(rearCal);

  const forkGroup = new THREE.Group();
  forkGroup.position.set(0, wheelRadius, frontZ);
  modelGroup.add(forkGroup);

  const frontWheel = buildSportWheel(wheelRadius * 0.98, tireTube * 0.92, MAT.gold, rimGlowMat, 5, false);
  forkGroup.add(frontWheel);
  forkGroup.add(buildBrakeCaliper(MAT.caliperGold, wheelRadius * 0.98, tireTube * 0.92));

  for (const sx of [-0.145, 0.145]) {
    forkGroup.add(
      buildCurvedTube(
        [
          [sx, 0, 0],
          [sx * 0.95, 0.4, -0.1],
          [sx * 0.9, 0.72, -0.22],
        ],
        0.036,
        MAT.gold,
        8,
        8,
      ),
    );
    const lowerLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.24, 8), MAT.darkMetal);
    lowerLeg.position.set(sx * 0.97, 0.12, -0.026);
    lowerLeg.rotation.x = -0.26;
    forkGroup.add(lowerLeg);
  }
  const fenderArc = new THREE.Mesh(
    new THREE.TorusGeometry(wheelRadius * 0.96, 0.068, 10, 18, Math.PI * 0.58),
    paintMat,
  );
  fenderArc.rotation.y = Math.PI / 2;
  fenderArc.rotation.x = -0.32;
  fenderArc.position.y = 0.02;
  forkGroup.add(fenderArc);

  buildHandlebarCockpit(forkGroup, {
    gripLocalX: 0.36,
    gripLocalY: 0.64,
    gripLocalZ: -0.25,
    barMat: MAT.darkMetal,
    mirrorMat: MAT.gold,
    glowMat: rimGlowMat,
    dashY: 0.78,
    dashZ: -0.16,
  });

  for (const sx of [-0.17, 0.17]) {
    modelGroup.add(
      buildCurvedTube(
        [
          [sx * 0.78, 0.95, 0.44],
          [sx * 1.15, 0.8, 0.08],
          [sx * 1.12, 0.56, -0.26],
          [sx * 1.2, wheelRadius, rearZ],
        ],
        0.028,
        MAT.gold,
        10,
        8,
      ),
    );
    modelGroup.add(
      buildCurvedTube(
        [
          [sx * 0.92, 0.88, 0.32],
          [sx * 1.14, 0.64, 0.08],
          [sx * 1.0, 0.5, -0.18],
        ],
        0.02,
        MAT.gold,
        8,
        6,
      ),
    );
  }

  modelGroup.add(
    buildEngineCore({
      tiltX: 0.34,
      finCount: 5,
      hasRadiator: true,
      caseMat: MAT.bronzeCase,
      leftPegPos: anchors.leftPegPos,
      rightPegPos: anchors.rightPegPos,
      showRearsets: true,
    }),
  );

  const belly = new THREE.Shape();
  belly.moveTo(-0.22, 0.24);
  belly.lineTo(0.32, 0.25);
  belly.quadraticCurveTo(0.46, 0.42, 0.36, 0.6);
  belly.quadraticCurveTo(0.08, 0.4, -0.26, 0.34);
  belly.closePath();
  modelGroup.add(extrudeSideProfile(belly, 0.32, 0.032, 0.02, paintMat));

  const tankShape = new THREE.Shape();
  tankShape.moveTo(-0.2, 0.84);
  tankShape.quadraticCurveTo(0.06, 1.16, 0.38, 1.06);
  tankShape.quadraticCurveTo(0.56, 0.96, 0.46, 0.8);
  tankShape.lineTo(-0.18, 0.8);
  tankShape.closePath();
  modelGroup.add(extrudeSideProfile(tankShape, 0.36, 0.048, 0.025, paintMat));

  const noseShape = new THREE.Shape();
  noseShape.moveTo(0.32, 0.82);
  noseShape.quadraticCurveTo(0.68, 0.86, 0.84, 0.96);
  noseShape.quadraticCurveTo(0.76, 1.14, 0.46, 1.12);
  noseShape.closePath();
  modelGroup.add(extrudeSideProfile(noseShape, 0.38, 0.04, 0.022, paintMat));

  const ws = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 14, 10, Math.PI * 0.16, Math.PI * 0.68, Math.PI * 0.14, Math.PI * 0.34),
    MAT.windscreenTint,
  );
  ws.rotation.x = -0.45;
  ws.position.set(0, 1.04, 0.54);
  modelGroup.add(ws);

  for (const sx of [-0.125, 0.125]) {
    const lamp = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.095, 6, 8), MAT.headLampGlow);
    lamp.rotation.z = Math.PI / 2 + sx * 2.2;
    lamp.position.set(sx, 0.95, 0.81);
    modelGroup.add(lamp);
  }

  for (const sx of [-1, 1]) {
    modelGroup.add(
      buildCurvedTube(
        [
          [sx * 0.19, 1.04, 0.68],
          [sx * 0.28, 1.12, 0.84],
          [sx * 0.31, 1.29, 0.89],
        ],
        0.032,
        MAT.goldBright,
        10,
        8,
      ),
    );
  }

  const seatLow = extrudeSideProfile(
    (() => {
      const s = new THREE.Shape();
      s.moveTo(-0.56, 0.88);
      s.lineTo(-0.08, 0.86);
      s.lineTo(-0.04, 0.93);
      s.lineTo(-0.54, 0.95);
      s.closePath();
      return s;
    })(),
    0.26,
    0.025,
    0.015,
    MAT.seat,
  );
  modelGroup.add(seatLow);

  const tailCowl = new THREE.Shape();
  tailCowl.moveTo(-1.08, 1.14);
  tailCowl.quadraticCurveTo(-0.68, 1.04, -0.44, 0.88);
  tailCowl.lineTo(-0.52, 0.96);
  tailCowl.quadraticCurveTo(-0.76, 1.14, -1.04, 1.2);
  tailCowl.closePath();
  modelGroup.add(extrudeSideProfile(tailCowl, 0.26, 0.032, 0.018, paintMat));

  modelGroup.add(buildCoiloverShock([0, 0.72, -0.34], [0, wheelRadius, -0.58], MAT.caliperRed, true));
  modelGroup.add(buildChainDrive(wheelRadius, rearZ, -0.18));

  for (const sx of [-0.21, 0.21]) {
    modelGroup.add(
      buildCurvedTube(
        [
          [sx * 0.65, 0.42, 0.16],
          [sx * 1.12, 0.44, -0.28],
          [sx * 1.06, 0.84, -0.84],
        ],
        0.036,
        MAT.gold,
        10,
        8,
      ),
    );
    const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.042, 0.38, 12), MAT.carbon);
    muffler.position.set(sx * 1.06, 0.88, -0.88);
    muffler.rotation.x = Math.PI / 2 - 0.64;
    modelGroup.add(muffler);
    const tip = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.012, 8, 12), rimGlowMat);
    tip.position.set(sx * 1.06, 0.99, -1.02);
    tip.rotation.x = -0.64;
    modelGroup.add(tip);
  }

  const tailLight = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.18, 6, 8), MAT.tailLampGlow);
  tailLight.rotation.z = Math.PI / 2;
  tailLight.position.set(0, 1.14, -1.08);
  modelGroup.add(tailLight);
  modelGroup.add(buildTailTidy(1.06, -0.96));

  return {
    frontWheel,
    rearWheel,
    forkGroup,
    rimGlowMat,
    baseRimGlowHex,
    exhaustX: 0.22,
    exhaustY: 0.98,
    exhaustZ: -1.02,
    anchors,
  };
}
