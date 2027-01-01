import * as THREE from 'three';
import {
  buildBrakeCaliper,
  buildCoiloverShock,
  buildCurvedTube,
  buildHandlebarCockpit,
  buildSportWheel,
  extrudeSideProfile,
  MAT,
  type BikeAnchors,
} from '../bikeParts';
import type { MotorcycleBuildResult } from '../motorcycleModels';

/**
 * Tulang Klasik (Vintage Olive Metallic Vespa) — extracted for dedicated Task 1D deep polish.
 */
export function buildVespaBike(
  riderColorHex: string,
  modelGroup: THREE.Group,
): Omit<MotorcycleBuildResult, 'flameLeft' | 'flameRight' | 'flameMat'> {
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(riderColorHex),
    roughness: 0.16,
    metalness: 0.62,
    clearcoat: 0.94,
    clearcoatRoughness: 0.08,
  });

  const baseRimGlowHex = 0xe879f9;
  const rimGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(baseRimGlowHex).multiplyScalar(2.1),
    transparent: true,
    opacity: 0.96,
    toneMapped: false,
  });

  const wheelRadius = 0.34;
  const tireTube = 0.085;
  const wheelbase = 1.42;
  const rearZ = -wheelbase * 0.48;
  const frontZ = wheelbase * 0.48;

  const anchors: BikeAnchors = {
    seatPos: [0, 0.84, -0.22],
    torsoLean: 0.05,
    leftGripPos: [0.34, wheelRadius + 0.76, frontZ - 0.19],
    rightGripPos: [-0.34, wheelRadius + 0.76, frontZ - 0.19],
    leftPegPos: [0.24, 0.36, 0.18],
    rightPegPos: [-0.24, 0.36, 0.18],
    kneeOutX: 0.13,
    elbowOutX: 0.15,
  };

  const rearWheel = buildSportWheel(wheelRadius, tireTube, MAT.chrome, rimGlowMat, 5, true);
  rearWheel.position.set(0, wheelRadius, rearZ);
  modelGroup.add(rearWheel);

  const rearCal = buildBrakeCaliper(MAT.caliperRed, wheelRadius, tireTube);
  rearCal.position.z += rearZ;
  rearCal.position.y += wheelRadius;
  modelGroup.add(rearCal);

  const forkGroup = new THREE.Group();
  forkGroup.position.set(0, wheelRadius, frontZ);
  modelGroup.add(forkGroup);

  const frontWheel = buildSportWheel(wheelRadius * 0.98, tireTube * 0.92, MAT.chrome, rimGlowMat, 5, true);
  forkGroup.add(frontWheel);
  forkGroup.add(buildBrakeCaliper(MAT.caliperRed, wheelRadius * 0.98, tireTube * 0.92));

  // Hidden single central steerer + single-sided trailing-link & chrome springer coil shock
  forkGroup.add(
    buildCurvedTube(
      [
        [0, 0.24, -0.06],
        [0, 0.56, -0.14],
        [0, 0.8, -0.18],
      ],
      0.036,
      MAT.darkMetal,
      6,
      8,
    ),
  );
  forkGroup.add(
    buildCurvedTube(
      [
        [-0.125, 0.0, 0.0],
        [-0.135, 0.14, -0.075],
        [-0.115, 0.34, -0.1],
      ],
      0.022,
      MAT.chrome,
      6,
      6,
    ),
  );
  forkGroup.add(buildCoiloverShock([-0.135, 0.31, -0.03], [-0.135, 0.04, 0.03], MAT.chrome, false));

  const mudDome = new THREE.Mesh(
    new THREE.SphereGeometry(wheelRadius * 0.94, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.44),
    paintMat,
  );
  mudDome.scale.set(0.56, 0.88, 1.12);
  mudDome.position.set(0, 0.12, 0.01);
  mudDome.rotation.x = -0.16;
  forkGroup.add(mudDome);

  const mudCrest = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.16, 4, 8), MAT.chrome);
  mudCrest.rotation.x = 1.18;
  mudCrest.position.set(0, wheelRadius * 0.96, 0.12);
  forkGroup.add(mudCrest);

  buildHandlebarCockpit(forkGroup, {
    gripLocalX: 0.34,
    gripLocalY: 0.76,
    gripLocalZ: -0.19,
    barMat: paintMat,
    mirrorMat: MAT.chrome,
    glowMat: rimGlowMat,
    dashY: 0.82,
    dashZ: -0.1,
    classic: true,
  });
  const headset = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 12), paintMat);
  headset.scale.set(1.22, 0.86, 0.96);
  headset.position.set(0, 0.76, -0.06);
  forkGroup.add(headset);
  const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.018, 8, 18), MAT.chrome);
  bezel.position.set(0, 0.76, 0.08);
  forkGroup.add(bezel);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.106, 14, 10), MAT.headLampGlow);
  lamp.scale.set(1, 1, 0.45);
  lamp.position.set(0, 0.76, 0.085);
  forkGroup.add(lamp);

  const shieldProfile = new THREE.Shape();
  shieldProfile.moveTo(-0.34, 0.32);
  shieldProfile.lineTo(0.29, 0.32);
  shieldProfile.quadraticCurveTo(0.42, 0.54, 0.49, 1.0);
  shieldProfile.lineTo(0.42, 1.02);
  shieldProfile.quadraticCurveTo(0.32, 0.62, 0.2, 0.39);
  shieldProfile.lineTo(-0.34, 0.39);
  shieldProfile.closePath();
  modelGroup.add(extrudeSideProfile(shieldProfile, 0.46, 0.048, 0.022, paintMat));

  for (const sx of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), paintMat);
    wing.scale.set(0.45, 1.38, 0.65);
    wing.position.set(sx * 0.22, 0.58, 0.34);
    wing.rotation.x = -0.26;
    wing.rotation.z = sx * -0.14;
    modelGroup.add(wing);
  }

  modelGroup.add(
    buildCurvedTube(
      [
        [-0.29, 0.36, 0.26],
        [-0.28, 0.62, 0.4],
        [-0.22, 0.88, 0.48],
        [0, 1.04, 0.5],
        [0.22, 0.88, 0.48],
        [0.28, 0.62, 0.4],
        [0.29, 0.36, 0.26],
      ],
      0.015,
      MAT.chrome,
      18,
      8,
    ),
  );

  const nose = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.38, 8, 10), paintMat);
  nose.rotation.x = -0.22;
  nose.scale.set(1.08, 1.0, 0.72);
  nose.position.set(0, 0.74, 0.46);
  modelGroup.add(nose);
  for (const ny of [0.64, 0.69, 0.74]) {
    const grille = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.068, 4, 6), MAT.chrome);
    grille.rotation.z = Math.PI / 2;
    grille.position.set(0, ny, 0.502);
    modelGroup.add(grille);
  }
  const badge = new THREE.Mesh(new THREE.CircleGeometry(0.022, 10), MAT.chrome);
  badge.position.set(0, 0.86, 0.478);
  badge.rotation.x = -0.22;
  modelGroup.add(badge);

  for (const rx of [-0.18, -0.1, 0.1, 0.18]) {
    const strip = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.42, 4, 6), MAT.tire);
    strip.rotation.x = Math.PI / 2;
    strip.position.set(rx, 0.398, -0.02);
    modelGroup.add(strip);
  }
  const brakePedal = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.07, 4, 6), MAT.chrome);
  brakePedal.rotation.x = Math.PI / 2 - 0.35;
  brakePedal.position.set(-0.2, 0.425, 0.18);
  modelGroup.add(brakePedal);

  const spine = new THREE.Shape();
  spine.moveTo(-0.88, 0.52);
  spine.quadraticCurveTo(-0.56, 0.84, -0.1, 0.8);
  spine.lineTo(0.06, 0.48);
  spine.quadraticCurveTo(-0.34, 0.34, -0.84, 0.42);
  spine.closePath();
  modelGroup.add(extrudeSideProfile(spine, 0.38, 0.052, 0.024, paintMat));

  for (const sx of [-1, 1]) {
    const tepong = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), paintMat);
    tepong.scale.set(0.54, 0.72, 1.48);
    tepong.position.set(sx * 0.21, 0.55, -0.46);
    modelGroup.add(tepong);
    modelGroup.add(
      buildCurvedTube(
        [
          [sx * 0.24, 0.44, -0.14],
          [sx * 0.3, 0.65, -0.34],
          [sx * 0.25, 0.66, -0.68],
          [sx * 0.18, 0.46, -0.84],
        ],
        0.011,
        MAT.chrome,
        10,
        6,
      ),
    );
    for (let i = 0; i < 3; i += 1) {
      const louver = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.2, 4, 6), MAT.darkMetal);
      louver.rotation.x = Math.PI / 2 + 0.06;
      louver.position.set(sx * 0.335, 0.5 + i * 0.048, -0.44 - i * 0.04);
      modelGroup.add(louver);
    }
  }

  const benchShape = new THREE.Shape();
  benchShape.moveTo(-0.74, 0.8);
  benchShape.lineTo(-0.08, 0.8);
  benchShape.quadraticCurveTo(0.04, 0.84, 0.0, 0.91);
  benchShape.lineTo(-0.68, 0.91);
  benchShape.quadraticCurveTo(-0.76, 0.87, -0.74, 0.8);
  modelGroup.add(extrudeSideProfile(benchShape, 0.28, 0.036, 0.018, MAT.seat));

  modelGroup.add(
    buildCurvedTube(
      [
        [-0.17, 0.82, -0.38],
        [-0.17, 0.93, -0.38],
        [0, 0.945, -0.38],
        [0.17, 0.93, -0.38],
        [0.17, 0.82, -0.38],
      ],
      0.011,
      MAT.chrome,
      10,
      6,
    ),
  );
  for (const sx of [-0.165, 0.165]) {
    for (const rz of [-0.18, -0.38, -0.58]) {
      const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 6), MAT.chrome);
      rivet.position.set(sx, 0.84, rz);
      modelGroup.add(rivet);
    }
  }

  modelGroup.add(
    buildCurvedTube(
      [
        [-0.19, 0.66, -0.76],
        [-0.19, 0.92, -0.96],
        [0.19, 0.92, -0.96],
        [0.19, 0.66, -0.76],
      ],
      0.015,
      MAT.chrome,
      10,
      6,
    ),
  );
  const spare = buildSportWheel(0.26, 0.068, MAT.chrome, rimGlowMat, 4, true);
  spare.rotation.y = Math.PI / 2;
  spare.rotation.x = -0.14;
  spare.position.set(0, 0.86, -0.94);
  modelGroup.add(spare);

  modelGroup.add(
    buildCurvedTube(
      [
        [-0.12, 0.34, -0.12],
        [-0.22, 0.31, -0.52],
        [-0.22, 0.34, -0.82],
      ],
      0.028,
      MAT.chrome,
      8,
      8,
    ),
  );
  const tip = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.008, 6, 10), rimGlowMat);
  tip.position.set(-0.22, 0.34, -0.82);
  modelGroup.add(tip);

  const tailLight = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.08, 6, 8), MAT.tailLampGlow);
  tailLight.rotation.z = Math.PI / 2;
  tailLight.position.set(0, 0.64, -0.9);
  modelGroup.add(tailLight);

  return {
    frontWheel,
    rearWheel,
    forkGroup,
    rimGlowMat,
    baseRimGlowHex,
    exhaustX: 0.22,
    exhaustY: 0.34,
    exhaustZ: -0.82,
    anchors,
  };
}
