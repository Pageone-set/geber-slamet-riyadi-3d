import * as THREE from 'three';
import {
  buildBrakeCaliper,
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
 * Futura Neo (Maxi-Scooter Bore-Up) — extracted for dedicated Task 1B deep polish.
 */
export function buildMaticBike(
  _riderColorHex: string,
  modelGroup: THREE.Group,
): Omit<MotorcycleBuildResult, 'flameLeft' | 'flameRight' | 'flameMat'> {
  const pearlWhiteMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.16,
    metalness: 0.34,
    clearcoat: 0.92,
    clearcoatRoughness: 0.07,
  });
  const champagneGoldMat = new THREE.MeshPhysicalMaterial({
    color: 0xcfa34a,
    roughness: 0.24,
    metalness: 0.84,
    clearcoat: 0.65,
    clearcoatRoughness: 0.14,
  });

  const baseRimGlowHex = 0x22d3ee;
  const rimGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(baseRimGlowHex).multiplyScalar(2.1),
    transparent: true,
    opacity: 0.96,
    toneMapped: false,
  });

  const wheelRadius = 0.37;
  const tireTube = 0.095;
  const wheelbase = 1.54;
  const rearZ = -wheelbase * 0.48;
  const frontZ = wheelbase * 0.48;

  const anchors: BikeAnchors = {
    seatPos: [0, 0.82, -0.22],
    torsoLean: 0.12,
    leftGripPos: [0.36, wheelRadius + 0.76, frontZ - 0.24],
    rightGripPos: [-0.36, wheelRadius + 0.76, frontZ - 0.24],
    leftPegPos: [0.27, 0.39, 0.22],
    rightPegPos: [-0.27, 0.39, 0.22],
    kneeOutX: 0.16,
    elbowOutX: 0.16,
  };

  const rearWheel = buildSportWheel(wheelRadius, tireTube, champagneGoldMat, rimGlowMat, 5, false);
  rearWheel.position.set(0, wheelRadius, rearZ);
  modelGroup.add(rearWheel);

  const rearCal = buildBrakeCaliper(MAT.caliperRed, wheelRadius, tireTube);
  rearCal.position.z += rearZ;
  rearCal.position.y += wheelRadius;
  modelGroup.add(rearCal);

  const forkGroup = new THREE.Group();
  forkGroup.position.set(0, wheelRadius, frontZ);
  modelGroup.add(forkGroup);

  const frontWheel = buildSportWheel(wheelRadius * 0.98, tireTube * 0.92, champagneGoldMat, rimGlowMat, 5, false);
  forkGroup.add(frontWheel);
  forkGroup.add(buildBrakeCaliper(MAT.caliperRed, wheelRadius * 0.98, tireTube * 0.92));

  for (const sx of [-0.145, 0.145]) {
    forkGroup.add(
      buildCurvedTube(
        [
          [sx, 0, 0],
          [sx * 0.95, 0.42, -0.1],
          [sx * 0.9, 0.76, -0.22],
        ],
        0.03,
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
    pearlWhiteMat,
  );
  fenderArc.rotation.y = Math.PI / 2;
  fenderArc.rotation.x = -0.32;
  fenderArc.position.y = 0.02;
  forkGroup.add(fenderArc);

  buildHandlebarCockpit(forkGroup, {
    gripLocalX: 0.36,
    gripLocalY: 0.76,
    gripLocalZ: -0.24,
    barMat: champagneGoldMat,
    mirrorMat: MAT.darkMetal,
    glowMat: rimGlowMat,
    dashY: 0.88,
    dashZ: -0.15,
  });

  const apronShape = new THREE.Shape();
  apronShape.moveTo(0.24, 0.42);
  apronShape.quadraticCurveTo(0.66, 0.46, 0.78, 0.74);
  apronShape.quadraticCurveTo(0.76, 1.16, 0.46, 1.2);
  apronShape.quadraticCurveTo(0.32, 0.92, 0.24, 0.56);
  apronShape.closePath();
  modelGroup.add(extrudeSideProfile(apronShape, 0.44, 0.058, 0.028, pearlWhiteMat));

  const ws = new THREE.Mesh(
    new THREE.CylinderGeometry(0.21, 0.26, 0.44, 14, 1, true, Math.PI * 0.16, Math.PI * 0.68),
    MAT.windscreenTint,
  );
  ws.rotation.x = -0.36;
  ws.position.set(0, 1.34, 0.5);
  modelGroup.add(ws);

  for (const sx of [-0.135, 0.135]) {
    const lamp = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.1, 6, 8), MAT.headLampGlow);
    lamp.rotation.z = Math.PI / 2 + sx * 1.4;
    lamp.position.set(sx, 0.88, 0.79);
    modelGroup.add(lamp);
  }
  for (const sx of [-1, 1]) {
    modelGroup.add(
      buildCurvedTube(
        [
          [sx * 0.06, 0.96, 0.79],
          [sx * 0.2, 1.02, 0.71],
          [sx * 0.24, 1.12, 0.6],
        ],
        0.014,
        rimGlowMat,
        8,
        6,
      ),
    );
  }

  const floor = extrudeSideProfile(
    (() => {
      const s = new THREE.Shape();
      s.moveTo(-0.34, 0.34);
      s.lineTo(0.32, 0.34);
      s.lineTo(0.36, 0.42);
      s.lineTo(-0.32, 0.42);
      s.closePath();
      return s;
    })(),
    0.52,
    0.025,
    0.015,
    MAT.carbon,
  );
  modelGroup.add(floor);

  const tunnel = extrudeSideProfile(
    (() => {
      const s = new THREE.Shape();
      s.moveTo(-0.18, 0.4);
      s.lineTo(0.32, 0.4);
      s.lineTo(0.32, 0.68);
      s.quadraticCurveTo(0.04, 0.56, -0.18, 0.68);
      s.closePath();
      return s;
    })(),
    0.24,
    0.028,
    0.016,
    champagneGoldMat,
  );
  modelGroup.add(tunnel);

  const boomerang = new THREE.Shape();
  boomerang.moveTo(-0.98, 0.88);
  boomerang.quadraticCurveTo(-0.5, 0.72, 0.08, 0.44);
  boomerang.quadraticCurveTo(0.36, 0.48, 0.48, 0.74);
  boomerang.quadraticCurveTo(0.2, 0.62, -0.18, 0.68);
  boomerang.quadraticCurveTo(-0.54, 0.82, -0.94, 0.96);
  boomerang.closePath();
  modelGroup.add(extrudeSideProfile(boomerang, 0.44, 0.036, 0.02, champagneGoldMat));

  const rearFlank = new THREE.Shape();
  rearFlank.moveTo(-1.02, 0.98);
  rearFlank.quadraticCurveTo(-0.52, 0.94, -0.12, 0.76);
  rearFlank.quadraticCurveTo(-0.36, 0.64, -0.84, 0.76);
  rearFlank.closePath();
  modelGroup.add(extrudeSideProfile(rearFlank, 0.46, 0.042, 0.022, pearlWhiteMat));

  const maxiSeat = new THREE.Shape();
  maxiSeat.moveTo(-0.78, 0.94);
  maxiSeat.lineTo(-0.46, 0.94);
  maxiSeat.quadraticCurveTo(-0.34, 0.84, -0.22, 0.84);
  maxiSeat.lineTo(0.14, 0.84);
  maxiSeat.lineTo(0.12, 0.74);
  maxiSeat.lineTo(-0.8, 0.84);
  maxiSeat.closePath();
  modelGroup.add(extrudeSideProfile(maxiSeat, 0.36, 0.042, 0.02, MAT.seat));

  modelGroup.add(
    buildCurvedTube(
      [
        [-0.2, 0.96, -0.7],
        [-0.2, 1.02, -0.98],
        [0, 1.04, -1.04],
        [0.2, 1.02, -0.98],
        [0.2, 0.96, -0.7],
      ],
      0.024,
      champagneGoldMat,
      10,
      8,
    ),
  );

  modelGroup.add(
    buildEngineCore({
      tiltX: 0.7,
      finCount: 3,
      hasRadiator: false,
      caseMat: MAT.engineAlu,
      leftPegPos: anchors.leftPegPos,
      rightPegPos: anchors.rightPegPos,
    }),
  );
  const cvt = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.48, 8, 10), MAT.engineAlu);
  cvt.rotation.x = Math.PI / 2;
  cvt.scale.set(0.62, 0.82, 1.0);
  cvt.position.set(0.22, 0.4, -0.44);
  modelGroup.add(cvt);

  for (const sx of [-0.21, 0.21]) {
    modelGroup.add(
      buildCoiloverShock([sx, 0.76, -0.52], [sx, wheelRadius, rearZ + 0.04], MAT.goldBright, true),
    );
  }

  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.052, 0.48, 12), champagneGoldMat);
  can.position.set(-0.29, 0.56, -0.68);
  can.rotation.x = Math.PI / 2 - 0.36;
  modelGroup.add(can);
  const tip = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.013, 8, 12), rimGlowMat);
  tip.position.set(-0.29, 0.65, -0.9);
  tip.rotation.x = -0.36;
  modelGroup.add(tip);

  const tailLight = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.24, 6, 8), MAT.tailLampGlow);
  tailLight.rotation.z = Math.PI / 2;
  tailLight.position.set(0, 0.9, -1.03);
  modelGroup.add(tailLight);
  modelGroup.add(buildTailTidy(0.84, -0.96));

  return {
    frontWheel,
    rearWheel,
    forkGroup,
    rimGlowMat,
    baseRimGlowHex,
    exhaustX: 0.29,
    exhaustY: 0.65,
    exhaustZ: -0.9,
    anchors,
  };
}
