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
import {
  bakeSdfGeometry,
  sdEllipsoid,
  sdRoundCone,
  smin,
  sSub,
} from '../sdf/sdfMesher';

/**
 * TASK 1A (SDF HYBRID EDITION) — Bebek Garuda Road Race (Satria FU Ayam Jago)
 * Combines smooth-blended SDF sculpted organic body shells (with baked 3D Cavity AO
 * & analytic normals) + crisp precision mechanical parts (ZERO BoxGeometry!).
 */
export function buildBebekBike(
  riderColorHex: string,
  modelGroup: THREE.Group,
): Omit<MotorcycleBuildResult, 'flameLeft' | 'flameRight' | 'flameMat'> {
  const fairingPbr = getBebekFairingPbr(riderColorHex);
  const paintMat = new THREE.MeshPhysicalMaterial({
    map: fairingPbr.map,
    normalMap: fairingPbr.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: fairingPbr.roughnessMap,
    roughness: 0.24,
    metalness: 0.68,
    clearcoat: 0.96,
    clearcoatRoughness: 0.06,
    vertexColors: true,
  });

  const seatSdfMat = MAT.seat.clone();
  seatSdfMat.vertexColors = true;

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

  // 1. Treaded sport wheels + gold Y-spoke rims + drilled discs + red Brembo calipers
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
    MAT.carbon,
  );
  fenderArc.rotation.y = Math.PI / 2;
  fenderArc.rotation.x = -0.32;
  fenderArc.position.y = 0.02;
  forkGroup.add(fenderArc);

  // 2. Cockpit + SDF Sculpted Narrow Ayam-Jago V-Batok with Carved Headlamp Recess!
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

  const batokGeo = bakeSdfGeometry('bebek_batok_sdf_v1', {
    bounds: [-0.22, 0.44, -0.2, 0.22, 0.9, 0.28],
    resolution: [22, 24, 24],
    uvMode: 'side',
    smoothPasses: 1,
    aoRadius: 0.06,
    sdf: (x, y, z) => {
      const ax = Math.abs(x);
      // Narrow pointed V-nose core
      const crown = sdRoundCone(x, y, z, 0, 0.75, -0.09, 0, 0.61, 0.14, 0.092, 0.068);
      const snout = sdRoundCone(x, y, z, 0, 0.61, 0.11, 0, 0.55, 0.21, 0.066, 0.032);
      let d = smin(crown, snout, 0.065);
      // Swept sculpted cheek shrouds flaring symmetrically
      const cheek = sdRoundCone(ax, y, z, 0.045, 0.74, -0.04, 0.11, 0.58, 0.09, 0.046, 0.034);
      d = smin(d, cheek, 0.048);
      // Carve crisp headlamp pocket recess on front face!
      const lampPocket = sdEllipsoid(x, y, z, 0, 0.625, 0.2, 0.068, 0.088, 0.075);
      d = sSub(d, lampPocket, 0.022);
      // Trim rear cleanly against fork triple-clamp
      const rearCut = sdEllipsoid(x, y, z, 0, 0.65, -0.24, 0.2, 0.25, 0.11);
      d = sSub(d, rearCut, 0.025);
      return d;
    },
  });
  forkGroup.add(new THREE.Mesh(batokGeo, paintMat));

  // Recessed diamond LED headlamp + amber brow turn-signals + smoked meter flyscreen
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.078, 12, 10), MAT.darkMetal);
  bowl.scale.set(1.0, 1.24, 0.42);
  bowl.position.set(0, 0.62, 0.145);
  forkGroup.add(bowl);

  const diamondLamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.064, 1), MAT.headLampGlow);
  diamondLamp.scale.set(0.96, 1.24, 0.4);
  diamondLamp.position.set(0, 0.62, 0.172);
  forkGroup.add(diamondLamp);

  for (const sx of [-1, 1]) {
    const blinker = new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.046, 4, 6), amberTurnMat);
    blinker.rotation.z = Math.PI / 2 + sx * -0.46;
    blinker.position.set(sx * 0.084, 0.7, 0.135);
    forkGroup.add(blinker);
  }

  const flyscreen = new THREE.Mesh(
    new THREE.SphereGeometry(0.145, 14, 8, Math.PI * 0.22, Math.PI * 0.56, Math.PI * 0.16, Math.PI * 0.3),
    MAT.windscreenTint,
  );
  flyscreen.rotation.x = -0.42;
  flyscreen.position.set(0, 0.78, -0.01);
  forkGroup.add(flyscreen);

  // 3. SDF Sculpted Seamless Main Body Shell (Spine + Side Shrouds + Arrow Tail + Carved Saddle Pocket!)
  const bodyGeo = bakeSdfGeometry('bebek_body_sdf_v1', {
    bounds: [-0.28, 0.4, -1.16, 0.28, 1.14, 0.56],
    resolution: [26, 28, 52],
    uvMode: 'side',
    smoothPasses: 1,
    aoRadius: 0.08,
    sdf: (x, y, z) => {
      const ax = Math.abs(x);
      // Central underbone spine & sleek tapered tail rising sharply upward
      const spine = sdRoundCone(x, y, z, 0, 0.76, 0.18, 0, 0.85, -0.35, 0.085, 0.105);
      const tailMain = sdRoundCone(x, y, z, 0, 0.84, -0.3, 0, 1.03, -1.04, 0.125, 0.046);
      let d = smin(spine, tailMain, 0.09);

      // Swept symmetrical razor side fairings flanking the tail
      const flank = sdRoundCone(ax, y, z, 0.1, 0.77, -0.14, 0.068, 0.99, -0.96, 0.068, 0.036);
      d = smin(d, flank, 0.055);

      // Forward-flaring Satria FU radiator side shrouds ("sayap samping")
      const shroudUpper = sdRoundCone(ax, y, z, 0.115, 0.69, 0.16, 0.175, 0.73, 0.41, 0.046, 0.03);
      const shroudLower = sdRoundCone(ax, y, z, 0.13, 0.51, 0.24, 0.175, 0.71, 0.4, 0.032, 0.036);
      d = smin(d, smin(shroudUpper, shroudLower, 0.045), 0.06);

      // Subtle under-tail sport diffuser notch
      const tailNotch = sdEllipsoid(x, y, z, 0, 0.72, -0.78, 0.26, 0.16, 0.34);
      d = sSub(d, tailNotch, 0.05);

      // Carve clean saddle pocket so SDF racing seat nests flush inside!
      const seatPocket = sdEllipsoid(x, y, z, 0, 0.92, -0.22, 0.105, 0.11, 0.36);
      d = sSub(d, seatPocket, 0.035);

      return d;
    },
  });
  modelGroup.add(new THREE.Mesh(bodyGeo, paintMat));

  // SDF Contoured Stepped Racing Saddle (stitched leather PBR + baked AO!)
  const seatGeo = bakeSdfGeometry('bebek_seat_sdf_v1', {
    bounds: [-0.17, 0.74, -0.76, 0.17, 1.04, 0.24],
    resolution: [18, 16, 34],
    uvMode: 'side',
    smoothPasses: 1,
    aoRadius: 0.05,
    sdf: (x, y, z) => {
      const riderPad = sdEllipsoid(x, y, z, 0, 0.85, -0.1, 0.115, 0.052, 0.26);
      const pillion = sdRoundCone(x, y, z, 0, 0.89, -0.26, 0, 0.97, -0.64, 0.11, 0.088);
      let d = smin(riderPad, pillion, 0.06);
      // Slight sculpted seating dish
      const dish = sdEllipsoid(x, y, z, 0, 0.935, -0.12, 0.085, 0.06, 0.16);
      d = sSub(d, dish, 0.03);
      return d;
    },
  });
  modelGroup.add(new THREE.Mesh(seatGeo, seatSdfMat));

  // 4. Precision Mechanical Parts: Exposed Gold Diamond Trellis + Engine + Carbon Belly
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

  // Sharp carbon-weave chin belly pan
  const belly = new THREE.Shape();
  belly.moveTo(-0.2, 0.26);
  belly.lineTo(0.24, 0.23);
  belly.quadraticCurveTo(0.39, 0.34, 0.32, 0.47);
  belly.quadraticCurveTo(0.05, 0.36, -0.24, 0.35);
  belly.closePath();
  modelGroup.add(extrudeSideProfile(belly, 0.2, 0.02, 0.012, MAT.carbon));

  // Golden rear tail grab rail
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

  // Dual-arm aluminum swingarm + gold chain-adjuster blocks + carbon rear tire hugger
  for (const sx of [-0.145, 0.145]) {
    modelGroup.add(
      buildCurvedTube(
        [
          [sx * 0.9, 0.45, -0.22],
          [sx, 0.43, -0.48],
          [sx, wheelRadius, rearZ],
        ],
        0.024,
        MAT.steel,
        6,
        6,
      ),
    );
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

  // 5. Twin Yellow Piggyback Coilovers + Gold Chain + Heat-Blued Titanium Racing Exhaust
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
