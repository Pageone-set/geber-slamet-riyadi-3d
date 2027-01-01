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
import { getBebekFairingPbr, getTitaniumExhaustPbr } from '../materials/pbrMaterials';
import type { MotorcycleBuildResult } from '../motorcycleModels';

/**
 * TASK 1A DEEP POLISH — Bebek Garuda Road Race (Satria FU Ayam Jago)
 * - Narrow, pointed V-shaped Ayam-Jago headlamp cowl with dark reflector bowl,
 *   curved diamond LED lens, amber turn-signal brow slits, and tinted flyscreen!
 * - True PBR metallic crimson flake + gold/white livery + Sobel panel lines!
 * - Carbon-weave chin belly-pan & muffler end-cap, drilled vented brake discs,
 *   exposed golden diamond trellis frame, finned alu/bronze engine, stitched seat,
 *   twin yellow piggyback coilovers, and treaded sport tires!
 */
export function buildBebekBike(
  riderColorHex: string,
  modelGroup: THREE.Group,
): Omit<MotorcycleBuildResult, 'flameLeft' | 'flameRight' | 'flameMat'> {
  const fairingPbr = getBebekFairingPbr(riderColorHex);
  const paintMat = new THREE.MeshPhysicalMaterial({
    map: fairingPbr.map,
    normalMap: fairingPbr.normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: fairingPbr.roughnessMap,
    roughness: 0.28,
    metalness: 0.68,
    clearcoat: 0.94,
    clearcoatRoughness: 0.08,
  });

  const baseRimGlowHex = 0xfbbf24;
  const rimGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(baseRimGlowHex).multiplyScalar(2.05),
    transparent: true,
    opacity: 0.96,
    toneMapped: false,
  });
  const amberTurnMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xf59e0b).multiplyScalar(2.0),
    toneMapped: false,
  });

  const wheelRadius = 0.41;
  const tireTube = 0.088;
  const wheelbase = 1.54;
  const rearZ = -wheelbase * 0.48;
  const frontZ = wheelbase * 0.48;

  const anchors: BikeAnchors = {
    seatPos: [0, 0.84, -0.22],
    torsoLean: 0.3,
    leftGripPos: [0.34, wheelRadius + 0.72, frontZ - 0.25],
    rightGripPos: [-0.34, wheelRadius + 0.72, frontZ - 0.25],
    leftPegPos: [0.24, 0.42, -0.2],
    rightPegPos: [-0.24, 0.42, -0.2],
    kneeOutX: 0.16,
    elbowOutX: 0.16,
  };

  // 1. Treaded low-profile sport wheels + gold Y-spoke rims + drilled brake discs + red Brembo calipers
  const rearWheel = buildSportWheel(wheelRadius, tireTube, MAT.gold, rimGlowMat, 5, false);
  rearWheel.position.set(0, wheelRadius, rearZ);
  modelGroup.add(rearWheel);

  const rearCal = buildBrakeCaliper(MAT.caliperRed, wheelRadius, tireTube);
  rearCal.position.z += rearZ;
  rearCal.position.y += wheelRadius;
  modelGroup.add(rearCal);

  const forkGroup = new THREE.Group();
  forkGroup.position.set(0, wheelRadius, frontZ);
  modelGroup.add(forkGroup);

  const frontWheel = buildSportWheel(wheelRadius * 0.98, tireTube * 0.92, MAT.gold, rimGlowMat, 5, false);
  forkGroup.add(frontWheel);
  forkGroup.add(buildBrakeCaliper(MAT.caliperRed, wheelRadius * 0.98, tireTube * 0.92));

  // Long Ayago USD gold forks + dark lower stanchions + sleek pointed front fender
  for (const sx of [-0.135, 0.135]) {
    forkGroup.add(
      buildCurvedTube(
        [
          [sx, 0, 0],
          [sx * 0.96, 0.42, -0.1],
          [sx * 0.92, 0.75, -0.22],
        ],
        0.028,
        MAT.goldBright,
        8,
        8,
      ),
    );
    const lowerLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.034, 0.26, 8), MAT.darkMetal);
    lowerLeg.position.set(sx * 0.98, 0.13, -0.028);
    lowerLeg.rotation.x = -0.26;
    forkGroup.add(lowerLeg);
  }
  const fenderArc = new THREE.Mesh(
    new THREE.TorusGeometry(wheelRadius * 0.97, 0.062, 10, 18, Math.PI * 0.56),
    paintMat,
  );
  fenderArc.rotation.y = Math.PI / 2;
  fenderArc.rotation.x = -0.32;
  fenderArc.position.y = 0.02;
  forkGroup.add(fenderArc);

  // 2. Cockpit + Narrow, Pointed V-Shaped Ayam-Jago Headlamp Cowl ("batok kepala")!
  buildHandlebarCockpit(forkGroup, {
    gripLocalX: 0.34,
    gripLocalY: 0.72,
    gripLocalZ: -0.25,
    barMat: MAT.darkMetal,
    mirrorMat: MAT.gold,
    glowMat: rimGlowMat,
    dashY: 0.81,
    dashZ: -0.13,
  });

  // Sleek narrow predatory Ayam-Jago V-batok shell (tucked close to forks!)
  const cowlProfile = new THREE.Shape();
  cowlProfile.moveTo(-0.15, 0.54);
  cowlProfile.quadraticCurveTo(0.06, 0.5, 0.24, 0.56);
  cowlProfile.quadraticCurveTo(0.16, 0.72, -0.01, 0.81);
  cowlProfile.lineTo(-0.14, 0.75);
  cowlProfile.closePath();
  forkGroup.add(extrudeSideProfile(cowlProfile, 0.135, 0.022, 0.014, paintMat));

  // Angled sharp side cheek shrouds flanking headlamp
  for (const sx of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.16, 4, 8), MAT.carbon);
    cheek.position.set(sx * 0.088, 0.64, 0.065);
    cheek.rotation.x = -0.62;
    cheek.rotation.z = sx * 0.24;
    cheek.scale.set(0.48, 1.0, 1.15);
    forkGroup.add(cheek);
  }

  // Dark recessed reflector bowl + curved diamond LED headlamp + amber turn-signal slits!
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 10), MAT.darkMetal);
  bowl.scale.set(1.02, 1.24, 0.44);
  bowl.position.set(0, 0.615, 0.155);
  forkGroup.add(bowl);

  const diamondLamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 1), MAT.headLampGlow);
  diamondLamp.scale.set(0.96, 1.25, 0.4);
  diamondLamp.position.set(0, 0.615, 0.184);
  forkGroup.add(diamondLamp);

  for (const sx of [-1, 1]) {
    const blinker = new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.048, 4, 6), amberTurnMat);
    blinker.rotation.z = Math.PI / 2 + sx * -0.46;
    blinker.position.set(sx * 0.078, 0.7, 0.145);
    forkGroup.add(blinker);
  }

  // Smoked curved meter flyscreen
  const flyscreen = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 14, 8, Math.PI * 0.22, Math.PI * 0.56, Math.PI * 0.16, Math.PI * 0.3),
    MAT.windscreenTint,
  );
  flyscreen.rotation.x = -0.42;
  flyscreen.position.set(0, 0.78, 0.0);
  forkGroup.add(flyscreen);

  // 3. Exposed Golden Tubular Diamond Trellis Frame (criss-cross underbone bay!)
  for (const sx of [-0.125, 0.125]) {
    modelGroup.add(
      buildCurvedTube(
        [
          [sx * 0.78, 0.9, 0.44],
          [sx * 1.12, 0.69, 0.08],
          [sx * 1.06, 0.54, -0.22],
          [sx * 1.16, wheelRadius, rearZ],
        ],
        0.023,
        MAT.goldBright,
        10,
        8,
      ),
    );
    modelGroup.add(
      buildCurvedTube(
        [
          [sx * 0.88, 0.8, 0.28],
          [sx * 1.08, 0.52, 0.06],
          [sx * 0.98, 0.44, -0.18],
        ],
        0.017,
        MAT.gold,
        8,
        6,
      ),
    );
  }

  // 4. PBR Finned Cast-Alu Engine + Bronze Clutch Cover + Radiator + Carbon Belly-Pan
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
  belly.moveTo(-0.2, 0.26);
  belly.lineTo(0.24, 0.23);
  belly.quadraticCurveTo(0.39, 0.34, 0.32, 0.47);
  belly.quadraticCurveTo(0.05, 0.36, -0.24, 0.35);
  belly.closePath();
  modelGroup.add(extrudeSideProfile(belly, 0.2, 0.02, 0.012, MAT.carbon));

  // Small crimson front chin fairing fin accents over carbon belly
  const chinWing = new THREE.Shape();
  chinWing.moveTo(0.08, 0.33);
  chinWing.lineTo(0.34, 0.41);
  chinWing.lineTo(0.28, 0.5);
  chinWing.lineTo(0.04, 0.4);
  chinWing.closePath();
  modelGroup.add(extrudeSideProfile(chinWing, 0.22, 0.016, 0.01, paintMat));

  // 5. Sleek Arrow Side/Tail Fairing + Stitched Leather Racing Seat + Golden Grab Bar
  const tailBody = new THREE.Shape();
  tailBody.moveTo(-1.06, 1.03);
  tailBody.quadraticCurveTo(-0.62, 0.91, -0.15, 0.74);
  tailBody.quadraticCurveTo(0.1, 0.68, 0.24, 0.78);
  tailBody.lineTo(0.08, 0.89);
  tailBody.quadraticCurveTo(-0.34, 0.78, -0.94, 0.96);
  tailBody.closePath();
  modelGroup.add(extrudeSideProfile(tailBody, 0.22, 0.026, 0.016, paintMat));

  const seatProfile = new THREE.Shape();
  seatProfile.moveTo(-0.69, 0.91);
  seatProfile.lineTo(-0.14, 0.79);
  seatProfile.quadraticCurveTo(0.08, 0.78, 0.16, 0.85);
  seatProfile.lineTo(-0.02, 0.88);
  seatProfile.quadraticCurveTo(-0.34, 0.86, -0.66, 0.98);
  seatProfile.closePath();
  modelGroup.add(extrudeSideProfile(seatProfile, 0.21, 0.024, 0.012, MAT.seat));

  modelGroup.add(
    buildCurvedTube(
      [
        [-0.12, 1.0, -0.78],
        [-0.1, 1.08, -1.04],
        [0, 1.09, -1.08],
        [0.1, 1.08, -1.04],
        [0.12, 1.0, -0.78],
      ],
      0.019,
      MAT.goldBright,
      10,
      8,
    ),
  );

  // Twin angled radiator side shrouds ("sayap samping Satria FU") with carbon louvers!
  const shroudShape = new THREE.Shape();
  shroudShape.moveTo(0.08, 0.54);
  shroudShape.lineTo(0.42, 0.74);
  shroudShape.lineTo(0.36, 0.56);
  shroudShape.lineTo(0.16, 0.44);
  shroudShape.closePath();
  for (const sx of [-1, 1]) {
    const shroud = extrudeSideProfile(shroudShape, 0.022, 0.012, 0.008, paintMat);
    shroud.position.x = sx * 0.185;
    shroud.rotation.y = sx * 0.12;
    modelGroup.add(shroud);
    const intake = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.13, 4, 6), MAT.carbon);
    intake.position.set(sx * 0.205, 0.58, 0.26);
    intake.rotation.x = 0.65;
    modelGroup.add(intake);
  }

  // Sculpted Dual-Arm Aluminum Swingarm + Gold Chain Adjuster Blocks + Carbon Rear Tire Hugger!
  for (const sx of [-0.145, 0.145]) {
    const arm = buildCurvedTube(
      [
        [sx * 0.9, 0.45, -0.22],
        [sx, 0.43, -0.48],
        [sx, wheelRadius, rearZ],
      ],
      0.024,
      MAT.steel,
      6,
      6,
    );
    modelGroup.add(arm);
    // Machined gold chain-adjuster block at rear axle
    const adj = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.026, 8), MAT.goldBright);
    adj.rotation.z = Math.PI / 2;
    adj.position.set(sx * 1.06, wheelRadius, rearZ);
    modelGroup.add(adj);
  }
  const hugger = new THREE.Mesh(
    new THREE.TorusGeometry(wheelRadius * 0.96, 0.056, 8, 14, Math.PI * 0.46),
    MAT.carbon,
  );
  hugger.rotation.y = Math.PI / 2;
  hugger.rotation.x = 0.72;
  hugger.position.set(0, wheelRadius, rearZ);
  modelGroup.add(hugger);

  // 6. Twin Yellow Piggyback Coilover Shocks + Golden Drive Chain + Heat-Blued Titanium Racing Exhaust
  for (const sx of [-0.16, 0.16]) {
    modelGroup.add(
      buildCoiloverShock([sx, 0.79, -0.44], [sx, wheelRadius + 0.04, rearZ + 0.06], MAT.shockYellow, true),
    );
  }
  modelGroup.add(buildChainDrive(wheelRadius, rearZ, -0.14));

  modelGroup.add(
    buildCurvedTube(
      [
        [-0.08, 0.36, 0.16],
        [-0.22, 0.38, -0.24],
        [-0.24, 0.68, -0.88],
      ],
      0.034,
      MAT.chrome,
      10,
      8,
    ),
  );
  const tiPbr = getTitaniumExhaustPbr();
  const titaniumMat = new THREE.MeshStandardMaterial({
    map: tiPbr.map,
    normalMap: tiPbr.normalMap,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughnessMap: tiPbr.roughnessMap,
    roughness: 0.28,
    metalness: 0.9,
  });
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.039, 0.38, 14), titaniumMat);
  can.position.set(-0.24, 0.61, -0.71);
  can.rotation.x = Math.PI / 2 - 0.56;
  modelGroup.add(can);
  // 2 stainless mounting band clamps on titanium muffler canister
  for (const [cy, cz] of [
    [0.54, -0.6],
    [0.67, -0.8],
  ] as const) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.051, 0.008, 6, 14), MAT.chrome);
    band.position.set(-0.24, cy, cz);
    band.rotation.x = -0.56;
    modelGroup.add(band);
  }
  const carbonCap = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.056, 0.09, 12), MAT.carbon);
  carbonCap.position.set(-0.24, 0.72, -0.88);
  carbonCap.rotation.x = Math.PI / 2 - 0.56;
  modelGroup.add(carbonCap);
  const tip = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.011, 8, 12), rimGlowMat);
  tip.position.set(-0.24, 0.75, -0.92);
  tip.rotation.x = -0.56;
  modelGroup.add(tip);

  const tailLight = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.16, 6, 8), MAT.tailLampGlow);
  tailLight.rotation.z = Math.PI / 2;
  tailLight.position.set(0, 0.97, -1.05);
  modelGroup.add(tailLight);
  modelGroup.add(buildTailTidy(0.92, -0.96));

  return {
    frontWheel,
    rearWheel,
    forkGroup,
    rimGlowMat,
    baseRimGlowHex,
    exhaustX: 0.24,
    exhaustY: 0.75,
    exhaustZ: -0.92,
    anchors,
  };
}
