import * as THREE from 'three';
import type { BikeType } from '../shared/types';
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
} from './bikeParts';

export interface MotorcycleBuildResult {
  frontWheel: THREE.Object3D;
  rearWheel: THREE.Object3D;
  forkGroup: THREE.Group;
  rimGlowMat: THREE.MeshBasicMaterial;
  baseRimGlowHex: number;
  flameLeft: THREE.Mesh;
  flameRight: THREE.Mesh;
  flameMat: THREE.MeshBasicMaterial;
  exhaustY: number;
  exhaustZ: number;
  exhaustX: number;
  anchors: BikeAnchors;
}

/**
 * Individually sculpted hero motorcycles matching docs/assets/ds_sheet_motorcycles.jpg!
 * ZERO new THREE.BoxGeometry anywhere.
 */
export function buildMotorcycle(
  bikeType: BikeType,
  riderColorHex: string,
  modelGroup: THREE.Group,
): MotorcycleBuildResult {
  const isSport = bikeType === 'sport';
  const isMatic = bikeType === 'matic';
  const isVespa = bikeType === 'vespa';

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(riderColorHex),
    roughness: 0.16,
    metalness: isVespa ? 0.62 : 0.78,
    clearcoat: 0.94,
    clearcoatRoughness: 0.08,
  });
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

  const baseRimGlowHex = isSport
    ? 0xff6a00
    : isMatic
      ? 0x22d3ee
      : isVespa
        ? 0xe879f9
        : 0xfbbf24;
  const rimGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(baseRimGlowHex).multiplyScalar(2.1),
    transparent: true,
    opacity: 0.96,
    toneMapped: false,
  });

  const wheelRadius = isSport ? 0.44 : isMatic ? 0.37 : isVespa ? 0.34 : 0.41;
  const tireTube = isSport ? 0.105 : isMatic ? 0.095 : isVespa ? 0.085 : 0.088;
  const wheelbase = isSport ? 1.64 : isVespa ? 1.42 : 1.54;
  const rearZ = -wheelbase * 0.48;
  const frontZ = wheelbase * 0.48;
  const rimMat = isSport || bikeType === 'bebek' ? MAT.gold : isMatic ? champagneGoldMat : MAT.chrome;

  // 1. Sleek Sport-Alloy Wheels + Brake Calipers
  const rearWheel = buildSportWheel(wheelRadius, tireTube, rimMat, rimGlowMat, 5, isVespa);
  rearWheel.position.set(0, wheelRadius, rearZ);
  modelGroup.add(rearWheel);

  const rearCal = buildBrakeCaliper(isSport ? MAT.caliperGold : MAT.caliperRed, wheelRadius, tireTube);
  rearCal.position.z += rearZ;
  rearCal.position.y += wheelRadius;
  modelGroup.add(rearCal);

  const forkGroup = new THREE.Group();
  forkGroup.position.set(0, wheelRadius, frontZ);
  modelGroup.add(forkGroup);

  const frontWheel = buildSportWheel(wheelRadius * 0.98, tireTube * 0.92, rimMat, rimGlowMat, 5, isVespa);
  forkGroup.add(frontWheel);
  forkGroup.add(
    buildBrakeCaliper(isSport ? MAT.caliperGold : MAT.caliperRed, wheelRadius * 0.98, tireTube * 0.92),
  );

  // Front suspension: twin telescopic/USD forks ONLY for Sport/Bebek/Matic;
  // Vespa uses its authentic single hidden steerer + right-side trailing link & chrome springer!
  if (isVespa) {
    // Hidden single central steerer column behind legshield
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
    // Authentic single-sided trailing-link arm + short chrome coil springer beside front hub (-X = right side)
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

    // Classic wide, rounded olive front mudguard dome + chrome crest fin!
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
  } else {
    const forkTopY = isSport ? 0.72 : isMatic ? 0.76 : 0.74;
    const forkTopZ = -0.22;
    for (const sx of [-0.145, 0.145]) {
      forkGroup.add(
        buildCurvedTube(
          [
            [sx, 0, 0],
            [sx * 0.95, forkTopY * 0.56, forkTopZ * 0.46],
            [sx * 0.9, forkTopY, forkTopZ],
          ],
          isSport ? 0.036 : 0.03,
          MAT.gold,
          8,
          8,
        ),
      );
      const lowerLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.24, 8), MAT.darkMetal);
      lowerLeg.position.set(sx * 0.97, 0.12, forkTopZ * 0.12);
      lowerLeg.rotation.x = -0.26;
      forkGroup.add(lowerLeg);
    }

    // Sculpted Front Fender Arch
    const fenderArc = new THREE.Mesh(
      new THREE.TorusGeometry(wheelRadius * 0.96, 0.068, 10, 18, Math.PI * 0.58),
      isMatic ? pearlWhiteMat : paintMat,
    );
    fenderArc.rotation.y = Math.PI / 2;
    fenderArc.rotation.x = -0.32;
    fenderArc.position.y = 0.02;
    forkGroup.add(fenderArc);
  }

  let anchors: BikeAnchors;
  let exhaustY = 0.68;
  let exhaustZ = -0.92;
  let exhaustX = 0.26;

  if (bikeType === 'bebek') {
    // =======================================================================
    // GARUDA ROAD RACE (Satria FU Ayam Jago — #3 in ds_sheet_motorcycles.jpg)
    // =======================================================================
    anchors = {
      seatPos: [0, 0.84, -0.22],
      torsoLean: 0.3,
      leftGripPos: [0.34, wheelRadius + 0.72, frontZ - 0.25],
      rightGripPos: [-0.34, wheelRadius + 0.72, frontZ - 0.25],
      leftPegPos: [0.24, 0.42, -0.2],
      rightPegPos: [-0.24, 0.42, -0.2],
      kneeOutX: 0.16,
      elbowOutX: 0.16,
    };

    // Cockpit mounted on forkGroup + compact angular Ayam-Jago headlamp batok!
    buildHandlebarCockpit(forkGroup, {
      gripLocalX: 0.34,
      gripLocalY: 0.72,
      gripLocalZ: -0.25,
      barMat: MAT.darkMetal,
      mirrorMat: MAT.gold,
      glowMat: rimGlowMat,
      dashY: 0.8,
      dashZ: -0.14,
    });

    const batok = new THREE.Shape();
    batok.moveTo(-0.08, 0.48);
    batok.quadraticCurveTo(0.14, 0.56, 0.2, 0.7);
    batok.quadraticCurveTo(0.06, 0.82, -0.12, 0.78);
    batok.closePath();
    forkGroup.add(extrudeSideProfile(batok, 0.24, 0.028, 0.016, paintMat));

    const diamondLamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 1), MAT.headLampGlow);
    diamondLamp.scale.set(1.1, 1.15, 0.48);
    diamondLamp.position.set(0, 0.65, 0.14);
    forkGroup.add(diamondLamp);

    const flyscreen = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.16, 0.18, 10, 1, true, Math.PI * 0.2, Math.PI * 0.6),
      MAT.windscreenTint,
    );
    flyscreen.rotation.x = -0.35;
    flyscreen.position.set(0, 0.81, 0.03);
    forkGroup.add(flyscreen);

    // Exposed golden tubular underbone trellis frame (criss-cross pipes in open bay!)
    for (const sx of [-0.13, 0.13]) {
      modelGroup.add(
        buildCurvedTube(
          [
            [sx * 0.78, 0.9, 0.44],
            [sx * 1.1, 0.68, 0.08],
            [sx * 1.05, 0.54, -0.22],
            [sx * 1.15, wheelRadius, rearZ],
          ],
          0.024,
          MAT.gold,
          10,
          8,
        ),
      );
      modelGroup.add(
        buildCurvedTube(
          [
            [sx * 0.9, 0.79, 0.26],
            [sx * 1.06, 0.52, 0.06],
            [sx * 0.98, 0.44, -0.18],
          ],
          0.018,
          MAT.gold,
          8,
          6,
        ),
      );
    }

    // Exposed finned engine + bronze clutch cover + radiator + sharp crimson belly-pan chin cowl
    modelGroup.add(
      buildEngineCore({
        tiltX: 0.98,
        finCount: 5,
        hasRadiator: true,
        caseMat: MAT.bronzeCase,
        leftPegPos: anchors.leftPegPos,
        rightPegPos: anchors.rightPegPos,
        showRearsets: true,
      }),
    );

    const belly = new THREE.Shape();
    belly.moveTo(-0.18, 0.26);
    belly.lineTo(0.24, 0.24);
    belly.quadraticCurveTo(0.38, 0.34, 0.3, 0.46);
    belly.quadraticCurveTo(0.05, 0.36, -0.22, 0.36);
    belly.closePath();
    modelGroup.add(extrudeSideProfile(belly, 0.2, 0.022, 0.014, paintMat));

    // Sleek upward-sweeping razor side/tail fairing (NO bloated gold side sausages!)
    const tailBody = new THREE.Shape();
    tailBody.moveTo(-1.04, 1.01);
    tailBody.quadraticCurveTo(-0.62, 0.9, -0.16, 0.74);
    tailBody.quadraticCurveTo(0.08, 0.68, 0.22, 0.78);
    tailBody.lineTo(0.08, 0.88);
    tailBody.quadraticCurveTo(-0.34, 0.78, -0.92, 0.95);
    tailBody.closePath();
    modelGroup.add(extrudeSideProfile(tailBody, 0.22, 0.026, 0.016, paintMat));

    // Stepped black racing seat nestled into tail cutout
    const seatProfile = new THREE.Shape();
    seatProfile.moveTo(-0.68, 0.9);
    seatProfile.lineTo(-0.14, 0.79);
    seatProfile.quadraticCurveTo(0.08, 0.78, 0.16, 0.85);
    seatProfile.lineTo(-0.02, 0.88);
    seatProfile.quadraticCurveTo(-0.34, 0.86, -0.66, 0.98);
    seatProfile.closePath();
    modelGroup.add(extrudeSideProfile(seatProfile, 0.21, 0.024, 0.012, MAT.seat));

    // Golden rear tail grab rail
    modelGroup.add(
      buildCurvedTube(
        [
          [-0.12, 0.99, -0.78],
          [-0.1, 1.07, -1.04],
          [0, 1.08, -1.08],
          [0.1, 1.07, -1.04],
          [0.12, 0.99, -0.78],
        ],
        0.02,
        MAT.goldBright,
        10,
        8,
      ),
    );

    // Twin yellow rear coilover shocks with golden piggyback reservoirs
    for (const sx of [-0.16, 0.16]) {
      modelGroup.add(
        buildCoiloverShock([sx, 0.79, -0.44], [sx, wheelRadius + 0.04, rearZ + 0.06], MAT.shockYellow, true),
      );
    }
    modelGroup.add(buildChainDrive(wheelRadius, rearZ, -0.14));

    // Upswept stainless/gold conical racing muffler (right side = -X in modelGroup)
    modelGroup.add(
      buildCurvedTube(
        [
          [-0.08, 0.36, 0.16],
          [-0.22, 0.38, -0.24],
          [-0.24, 0.68, -0.88],
        ],
        0.036,
        MAT.chrome,
        10,
        8,
      ),
    );
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.04, 0.42, 12), MAT.gold);
    can.position.set(-0.24, 0.62, -0.72);
    can.rotation.x = Math.PI / 2 - 0.56;
    modelGroup.add(can);
    const tip = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.012, 8, 12), rimGlowMat);
    tip.position.set(-0.24, 0.73, -0.9);
    tip.rotation.x = -0.56;
    modelGroup.add(tip);

    exhaustX = 0.24;
    exhaustY = 0.73;
    exhaustZ = -0.9;

    const tailLight = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.16, 6, 8), MAT.tailLampGlow);
    tailLight.rotation.z = Math.PI / 2;
    tailLight.position.set(0, 0.96, -1.04);
    modelGroup.add(tailLight);
    modelGroup.add(buildTailTidy(0.92, -0.96));
  } else if (bikeType === 'sport') {
    // =======================================================================
    // BANTENG HEREX (Superbike Streetfighter — #1 in ds_sheet_motorcycles.jpg)
    // =======================================================================
    anchors = {
      seatPos: [0, 0.9, -0.24],
      torsoLean: 0.48,
      leftGripPos: [0.36, wheelRadius + 0.64, frontZ - 0.25],
      rightGripPos: [-0.36, wheelRadius + 0.64, frontZ - 0.25],
      leftPegPos: [0.27, 0.46, -0.24],
      rightPegPos: [-0.27, 0.46, -0.24],
      kneeOutX: 0.18,
      elbowOutX: 0.2,
    };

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

    // Exposed golden tubular trellis chassis connecting headstock to swingarm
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

    // Exposed finned engine + radiator + crimson belly cowl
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

    // Muscular sculpted crimson fuel tank + sharp hunched nose fairing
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

    // Dark-tinted bubble windscreen curving seamlessly over the nose
    const ws = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 14, 10, Math.PI * 0.16, Math.PI * 0.68, Math.PI * 0.14, Math.PI * 0.34),
      MAT.windscreenTint,
    );
    ws.rotation.x = -0.45;
    ws.position.set(0, 1.04, 0.54);
    modelGroup.add(ws);

    // Twin slanted angry LED projector eyes
    for (const sx of [-0.125, 0.125]) {
      const lamp = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.095, 6, 8), MAT.headLampGlow);
      lamp.rotation.z = Math.PI / 2 + sx * 2.2;
      lamp.position.set(sx, 0.95, 0.81);
      modelGroup.add(lamp);
    }

    // Twin metallic gold bull horns curving upward from nose fairing corners!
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

    // Split racing seat + razor upswept tail cowl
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

    // Monoshock + golden drive chain + twin upswept under-tail carbon/gold mufflers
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

    exhaustX = 0.22;
    exhaustY = 0.98;
    exhaustZ = -1.02;

    const tailLight = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.18, 6, 8), MAT.tailLampGlow);
    tailLight.rotation.z = Math.PI / 2;
    tailLight.position.set(0, 1.14, -1.08);
    modelGroup.add(tailLight);
    modelGroup.add(buildTailTidy(1.06, -0.96));
  } else if (bikeType === 'matic') {
    // =======================================================================
    // FUTURA NEO (Maxi-Scooter Bore-Up — #2 in ds_sheet_motorcycles.jpg)
    // =======================================================================
    anchors = {
      seatPos: [0, 0.82, -0.22],
      torsoLean: 0.12,
      leftGripPos: [0.36, wheelRadius + 0.76, frontZ - 0.24],
      rightGripPos: [-0.36, wheelRadius + 0.76, frontZ - 0.24],
      leftPegPos: [0.27, 0.39, 0.22],
      rightPegPos: [-0.27, 0.39, 0.22],
      kneeOutX: 0.16,
      elbowOutX: 0.16,
    };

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

    // Tall sculpted pearl-white front fairing apron
    const apronShape = new THREE.Shape();
    apronShape.moveTo(0.24, 0.42);
    apronShape.quadraticCurveTo(0.66, 0.46, 0.78, 0.74);
    apronShape.quadraticCurveTo(0.76, 1.16, 0.46, 1.2);
    apronShape.quadraticCurveTo(0.32, 0.92, 0.24, 0.56);
    apronShape.closePath();
    modelGroup.add(extrudeSideProfile(apronShape, 0.44, 0.058, 0.028, pearlWhiteMat));

    // Tall angular dark-tinted touring windscreen
    const ws = new THREE.Mesh(
      new THREE.CylinderGeometry(0.21, 0.26, 0.44, 14, 1, true, Math.PI * 0.16, Math.PI * 0.68),
      MAT.windscreenTint,
    );
    ws.rotation.x = -0.36;
    ws.position.set(0, 1.34, 0.5);
    modelGroup.add(ws);

    // Dual sharp LED headlamps + cyan DRL brows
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

    // Wide step-through footboard + center tunnel spine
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

    // Interlocking champagne-gold boomerang panel + pearl-white rear flank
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

    // Two-tier stepped maxi-scooter seat + gold rear grab rail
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

    // Subtle lower engine + left CVT casing + twin gold rear coil shocks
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

    // Right upswept gold racing muffler
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.052, 0.48, 12), champagneGoldMat);
    can.position.set(-0.29, 0.56, -0.68);
    can.rotation.x = Math.PI / 2 - 0.36;
    modelGroup.add(can);
    const tip = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.013, 8, 12), rimGlowMat);
    tip.position.set(-0.29, 0.65, -0.9);
    tip.rotation.x = -0.36;
    modelGroup.add(tip);

    exhaustX = 0.29;
    exhaustY = 0.65;
    exhaustZ = -0.9;

    const tailLight = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.24, 6, 8), MAT.tailLampGlow);
    tailLight.rotation.z = Math.PI / 2;
    tailLight.position.set(0, 0.9, -1.03);
    modelGroup.add(tailLight);
    modelGroup.add(buildTailTidy(0.84, -0.96));
  } else {
    // =======================================================================
    // TULANG KLASIK (Vintage Olive Metallic Vespa — #4 in ds_sheet_motorcycles.jpg)
    // =======================================================================
    anchors = {
      seatPos: [0, 0.84, -0.22],
      torsoLean: 0.05,
      leftGripPos: [0.34, wheelRadius + 0.76, frontZ - 0.19],
      rightGripPos: [-0.34, wheelRadius + 0.76, frontZ - 0.19],
      leftPegPos: [0.24, 0.36, 0.18],
      rightPegPos: [-0.24, 0.36, 0.18],
      kneeOutX: 0.13,
      elbowOutX: 0.15,
    };

    // Round olive headset fairing + classic chrome-bezel round headlight!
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

    // Sweeping gracefully tapered Vespa legshield apron (wide bottom -> narrow curved neck!)
    const shieldProfile = new THREE.Shape();
    shieldProfile.moveTo(-0.34, 0.32);
    shieldProfile.lineTo(0.29, 0.32);
    shieldProfile.quadraticCurveTo(0.42, 0.54, 0.49, 1.0);
    shieldProfile.lineTo(0.42, 1.02);
    shieldProfile.quadraticCurveTo(0.32, 0.62, 0.2, 0.39);
    shieldProfile.lineTo(-0.34, 0.39);
    shieldProfile.closePath();
    modelGroup.add(extrudeSideProfile(shieldProfile, 0.46, 0.048, 0.022, paintMat));

    // Rounded lower apron wings flaring outward on each side for classic wasp silhouette
    for (const sx of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), paintMat);
      wing.scale.set(0.45, 1.38, 0.65);
      wing.position.set(sx * 0.22, 0.58, 0.34);
      wing.rotation.x = -0.26;
      wing.rotation.z = sx * -0.14;
      modelGroup.add(wing);
    }

    // Chrome edge beading wrapping smoothly up the tapered legshield!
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

    // Sculpted horn-cast nose ("dasi Vespa") + 3 chrome grille slots + vintage badge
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

    // Black ribbed rubber floorboard strips + chrome rear brake pedal!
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

    // Integrated sculpted Vespa rear monocoque frame + flush teardrop cowls ("tepong")!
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
      // Chrome cowl trim beading arch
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

    // Classic long stitched Vespa bench saddle with chrome grab strap & rivets
    const benchShape = new THREE.Shape();
    benchShape.moveTo(-0.74, 0.8);
    benchShape.lineTo(-0.08, 0.8);
    benchShape.quadraticCurveTo(0.04, 0.84, 0.0, 0.91);
    benchShape.lineTo(-0.68, 0.91);
    benchShape.quadraticCurveTo(-0.76, 0.87, -0.74, 0.8);
    modelGroup.add(extrudeSideProfile(benchShape, 0.28, 0.036, 0.018, MAT.seat));
    // Chrome grab strap across center of bench saddle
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

    // Chrome rear luggage rack holding angled whitewall spare wheel with magenta rim glow!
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

    // Classic under-belly chrome exhaust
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

    exhaustX = 0.22;
    exhaustY = 0.34;
    exhaustZ = -0.82;

    const tailLight = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.08, 6, 8), MAT.tailLampGlow);
    tailLight.rotation.z = Math.PI / 2;
    tailLight.position.set(0, 0.64, -0.9);
    modelGroup.add(tailLight);
  }

  // 3-Tier NOS Exhaust Flames
  const flameGeo = new THREE.ConeGeometry(0.14, 1.35, 10);
  flameGeo.rotateX(-Math.PI / 2);
  flameGeo.translate(0, 0, -0.68);
  const flameMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x22d3ee).multiplyScalar(2.5),
    transparent: true,
    opacity: 0.94,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const flameRight = new THREE.Mesh(flameGeo, flameMat);
  flameRight.position.set(-exhaustX, exhaustY, exhaustZ);
  flameRight.scale.setScalar(0.001);
  modelGroup.add(flameRight);

  const flameLeft = new THREE.Mesh(flameGeo, flameMat);
  flameLeft.position.set(exhaustX, exhaustY, exhaustZ);
  flameLeft.scale.setScalar(0.001);
  modelGroup.add(flameLeft);

  return {
    frontWheel,
    rearWheel,
    forkGroup,
    rimGlowMat,
    baseRimGlowHex,
    flameLeft,
    flameRight,
    flameMat,
    exhaustY,
    exhaustZ,
    exhaustX,
    anchors,
  };
}
