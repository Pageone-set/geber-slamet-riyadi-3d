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
  MAT,
  type BikeAnchors,
} from '../bikeParts';
import { buildCurvedFenderGeo, buildLoftedSurface } from '../loftMesh';
import { getBebekFairingPbr, getTitaniumExhaustPbr } from '../materials/pbrMaterials';
import type { MotorcycleBuildResult } from '../motorcycleModels';

/**
 * TASK 1A (CAD-LOFT REBUILD) — Bebek Road Race (Satria FU Ayam Jago)
 * Built with pure multi-station parametric lofted surfaces (`loftMesh.ts`):
 * - Crisp double-curved crimson clearcoat fairings matching ds_sheet_motorcycles.jpg #3
 * - Lean 17-inch proportions (R=0.375m, tube=0.068m, wheelbase=1.46m)
 * - Exposed golden diamond trellis frame, inverted gold forks & split-5-spoke rims
 * - Clean non-shared UV seams (zero barcode stretching, zero BoxGeometry!)
 */
export function buildBebekBike(
  riderColorHex: string,
  modelGroup: THREE.Group,
): Omit<MotorcycleBuildResult, 'flameLeft' | 'flameRight' | 'flameMat'> {
  const fairingPbr = getBebekFairingPbr(riderColorHex);
  const paintMat = new THREE.MeshPhysicalMaterial({
    map: fairingPbr.map,
    normalMap: fairingPbr.normalMap,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: fairingPbr.roughnessMap,
    roughness: 0.22,
    metalness: 0.65,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });

  const baseRimGlowHex = 0xfbbf24;
  const rimGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(baseRimGlowHex).multiplyScalar(2.05),
    transparent: true,
    opacity: 0.96,
    toneMapped: false,
  });
  const amberTurnMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xf59e0b).multiplyScalar(1.9),
    toneMapped: false,
  });

  // Lean 17-inch Satria FU proportions
  const wheelRadius = 0.375;
  const frontWheelRadius = 0.37;
  const tireTube = 0.068;
  const wheelbase = 1.46;
  const rearZ = -wheelbase * 0.5;
  const frontZ = wheelbase * 0.5;

  const anchors: BikeAnchors = {
    seatPos: [0, 0.8, -0.18],
    torsoLean: 0.34,
    leftGripPos: [0.32, frontWheelRadius + 0.65, frontZ - 0.25],
    rightGripPos: [-0.32, frontWheelRadius + 0.65, frontZ - 0.25],
    leftPegPos: [0.22, 0.39, -0.22],
    rightPegPos: [-0.22, 0.39, -0.22],
    kneeOutX: 0.14,
    elbowOutX: 0.15,
  };

  // 1. Lean 17-inch sport wheels + gold 5-split-spoke rims + drilled discs + red Brembo calipers
  const rearWheel = buildSportWheel(wheelRadius, tireTube, MAT.gold, rimGlowMat, 5, false);
  rearWheel.position.set(0, wheelRadius, rearZ);
  modelGroup.add(rearWheel);

  const rearCal = buildBrakeCaliper(MAT.caliperRed, wheelRadius, tireTube);
  rearCal.position.z += rearZ;
  rearCal.position.y += wheelRadius;
  modelGroup.add(rearCal);

  const forkGroup = new THREE.Group();
  forkGroup.position.set(0, frontWheelRadius, frontZ);
  modelGroup.add(forkGroup);

  const frontWheel = buildSportWheel(frontWheelRadius, tireTube * 0.92, MAT.gold, rimGlowMat, 5, false);
  forkGroup.add(frontWheel);
  forkGroup.add(buildBrakeCaliper(MAT.caliperRed, frontWheelRadius, tireTube * 0.92));

  // Inverted golden USD front forks + dark lower axle brackets
  for (const sx of [-0.115, 0.115]) {
    forkGroup.add(
      buildCurvedTube(
        [
          [sx * 0.94, 0.24, -0.06],
          [sx * 0.92, 0.66, -0.21],
        ],
        0.025,
        MAT.goldBright,
        6,
        10,
      ),
    );
    forkGroup.add(
      buildCurvedTube(
        [
          [sx, 0, 0],
          [sx * 0.95, 0.27, -0.07],
        ],
        0.018,
        MAT.chrome,
        6,
        10,
      ),
    );
    const caliperBracket = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.09, 10), MAT.darkMetal);
    caliperBracket.position.set(sx, 0.02, -0.005);
    forkGroup.add(caliperBracket);
  }

  // Sculpted double-sided glossy crimson front fender hugging the tire cleanly
  const frontFenderGeo = buildCurvedFenderGeo(
    frontWheelRadius + 0.022,
    Math.PI * 0.54,
    0.092,
    0.15,
    0.115,
    0.015,
    18,
    10,
    -0.06,
  );
  forkGroup.add(new THREE.Mesh(frontFenderGeo, paintMat));

  // 2. Cockpit + Sleek Pointed Ayam-Jago Headlamp Cowl ("Batok")
  buildHandlebarCockpit(forkGroup, {
    gripLocalX: 0.32,
    gripLocalY: 0.65,
    gripLocalZ: -0.25,
    barMat: MAT.darkMetal,
    mirrorMat: MAT.gold,
    glowMat: rimGlowMat,
    dashY: 0.72,
    dashZ: -0.15,
  });

  const batokGeo = buildLoftedSurface({
    cacheKey: 'bebek_batok_loft_v1',
    axis: 'z',
    uvMode: 'side',
    rings: 12,
    radialSegs: 20,
    capStart: true,
    capEnd: true,
    stations: [
      { z: -0.18, cx: 0, cy: 0.58, rx: 0.088, ry: 0.078, topPinch: 0.9, botPinch: 0.72, superExp: 2.3 },
      { z: -0.06, cx: 0, cy: 0.57, rx: 0.125, ry: 0.105, topPinch: 0.84, botPinch: 0.62, superExp: 2.6 },
      { z: 0.05, cx: 0, cy: 0.525, rx: 0.112, ry: 0.096, topPinch: 0.76, botPinch: 0.52, superExp: 2.6 },
      { z: 0.14, cx: 0, cy: 0.48, rx: 0.072, ry: 0.062, topPinch: 0.72, botPinch: 0.48, superExp: 2.5 },
      { z: 0.185, cx: 0, cy: 0.455, rx: 0.032, ry: 0.028, topPinch: 0.68, botPinch: 0.5, superExp: 2.3 },
    ],
  });
  forkGroup.add(new THREE.Mesh(batokGeo, paintMat));

  // Recessed dark headlamp bowl + sharp glowing diamond LED + amber brow slits
  const lampHousing = new THREE.Mesh(new THREE.SphereGeometry(0.072, 14, 12), MAT.darkMetal);
  lampHousing.scale.set(0.95, 1.15, 0.46);
  lampHousing.position.set(0, 0.5, 0.125);
  forkGroup.add(lampHousing);

  const diamondLamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.058, 1), MAT.headLampGlow);
  diamondLamp.scale.set(0.92, 1.18, 0.34);
  diamondLamp.position.set(0, 0.5, 0.155);
  forkGroup.add(diamondLamp);

  for (const sx of [-1, 1]) {
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.045, 4, 6), amberTurnMat);
    brow.rotation.z = Math.PI / 2 + sx * -0.48;
    brow.position.set(sx * 0.068, 0.575, 0.095);
    forkGroup.add(brow);
  }

  const flyscreen = new THREE.Mesh(
    new THREE.SphereGeometry(0.118, 14, 8, Math.PI * 0.22, Math.PI * 0.56, Math.PI * 0.14, Math.PI * 0.28),
    MAT.windscreenTint,
  );
  flyscreen.rotation.x = -0.44;
  flyscreen.position.set(0, 0.65, -0.05);
  forkGroup.add(flyscreen);

  // 3. Exposed Golden Diamond Trellis Frame (hero signature of Satria FU / ds_sheet_motorcycles.jpg #3!)
  for (const sx of [-0.115, 0.115]) {
    // Upper main spar from steering head to swingarm pivot
    modelGroup.add(
      buildCurvedTube(
        [
          [sx * 0.72, 0.85, 0.46],
          [sx * 1.05, 0.69, 0.1],
          [sx * 1.0, 0.52, -0.2],
          [sx * 1.12, wheelRadius, rearZ + 0.06],
        ],
        0.021,
        MAT.goldBright,
        10,
        8,
      ),
    );
    // Lower trellis brace framing the DOHC engine
    modelGroup.add(
      buildCurvedTube(
        [
          [sx * 0.8, 0.74, 0.34],
          [sx * 1.04, 0.53, 0.1],
          [sx * 0.94, 0.43, -0.18],
        ],
        0.015,
        MAT.gold,
        8,
        6,
      ),
    );
    // Diagonal truss cross-tube
    modelGroup.add(
      buildCurvedTube(
        [
          [sx * 0.86, 0.77, 0.22],
          [sx * 1.04, 0.55, 0.02],
        ],
        0.012,
        MAT.goldBright,
        4,
        6,
      ),
    );
  }

  // 4. Parametric Lofted Main Body: Razor Arrow Tail + Underseat Spine + Sayap Samping + Chin Belly-Pan
  const tailBodyGeo = buildLoftedSurface({
    cacheKey: 'bebek_tail_body_loft_v1',
    axis: 'z',
    uvMode: 'side',
    rings: 22,
    radialSegs: 22,
    capStart: true,
    capEnd: true,
    stations: [
      { z: -0.98, cx: 0, cy: 0.97, rx: 0.036, ry: 0.028, topPinch: 0.85, botPinch: 0.65, superExp: 2.3 },
      { z: -0.78, cx: 0, cy: 0.91, rx: 0.092, ry: 0.062, topPinch: 0.9, botPinch: 0.58, superExp: 2.45 },
      { z: -0.5, cx: 0, cy: 0.83, rx: 0.125, ry: 0.076, topPinch: 0.94, botPinch: 0.55, superExp: 2.45 },
      { z: -0.22, cx: 0, cy: 0.76, rx: 0.12, ry: 0.068, topPinch: 0.92, botPinch: 0.62, superExp: 2.4 },
      { z: 0.08, cx: 0, cy: 0.73, rx: 0.086, ry: 0.062, topPinch: 0.85, botPinch: 0.7, superExp: 2.35 },
      { z: 0.28, cx: 0, cy: 0.78, rx: 0.068, ry: 0.056, topPinch: 0.82, botPinch: 0.72, superExp: 2.3 },
    ],
  });
  modelGroup.add(new THREE.Mesh(tailBodyGeo, paintMat));

  // Twin sleek angled radiator side shrouds ("sayap samping" Ayam Jago!)
  for (const sx of [-1, 1]) {
    const shroudGeo = buildLoftedSurface({
      cacheKey: `bebek_shroud_${sx > 0 ? 'l' : 'r'}_v1`,
      axis: 'z',
      uvMode: 'side',
      rings: 10,
      radialSegs: 16,
      capStart: true,
      capEnd: true,
      stations: [
        { z: 0.04, cx: sx * 0.12, cy: 0.68, rx: 0.024, ry: 0.045, superExp: 2.5 },
        { z: 0.22, cx: sx * 0.155, cy: 0.64, rx: 0.036, ry: 0.105, topPinch: 0.85, botPinch: 0.55, superExp: 2.6 },
        { z: 0.36, cx: sx * 0.148, cy: 0.59, rx: 0.026, ry: 0.085, topPinch: 0.8, botPinch: 0.5, superExp: 2.5 },
        { z: 0.43, cx: sx * 0.115, cy: 0.55, rx: 0.014, ry: 0.032, superExp: 2.3 },
      ],
    });
    modelGroup.add(new THREE.Mesh(shroudGeo, paintMat));
  }

  // Lofted lower chin belly-pan (crimson outer nose fading over carbon under-guard)
  const bellyGeo = buildLoftedSurface({
    cacheKey: 'bebek_belly_loft_v1',
    axis: 'z',
    uvMode: 'side',
    rings: 12,
    radialSegs: 18,
    capStart: true,
    capEnd: true,
    stations: [
      { z: -0.22, cx: 0, cy: 0.275, rx: 0.085, ry: 0.048, topPinch: 1.05, botPinch: 0.65, superExp: 2.5 },
      { z: 0.05, cx: 0, cy: 0.255, rx: 0.112, ry: 0.068, topPinch: 1.1, botPinch: 0.6, superExp: 2.55 },
      { z: 0.26, cx: 0, cy: 0.305, rx: 0.095, ry: 0.088, topPinch: 1.02, botPinch: 0.52, superExp: 2.6 },
      { z: 0.37, cx: 0, cy: 0.365, rx: 0.038, ry: 0.042, superExp: 2.3 },
    ],
  });
  modelGroup.add(new THREE.Mesh(bellyGeo, paintMat));

  // Under-pan carbon skid accent strip
  const carbonSkidGeo = buildLoftedSurface({
    cacheKey: 'bebek_skid_loft_v1',
    axis: 'z',
    uvMode: 'side',
    rings: 8,
    radialSegs: 14,
    capStart: true,
    capEnd: true,
    stations: [
      { z: -0.2, cx: 0, cy: 0.245, rx: 0.072, ry: 0.018, superExp: 2.6 },
      { z: 0.08, cx: 0, cy: 0.225, rx: 0.09, ry: 0.022, superExp: 2.6 },
      { z: 0.28, cx: 0, cy: 0.26, rx: 0.065, ry: 0.018, superExp: 2.5 },
    ],
  });
  modelGroup.add(new THREE.Mesh(carbonSkidGeo, MAT.carbon));

  // Contoured stepped stitched-leather racing saddle
  const seatGeo = buildLoftedSurface({
    cacheKey: 'bebek_seat_loft_v1',
    axis: 'z',
    uvMode: 'wrap',
    rings: 16,
    radialSegs: 18,
    capStart: true,
    capEnd: true,
    stations: [
      { z: -0.68, cx: 0, cy: 0.925, rx: 0.082, ry: 0.04, botFlat: 0.5, superExp: 2.2 },
      { z: -0.44, cx: 0, cy: 0.875, rx: 0.105, ry: 0.048, botFlat: 0.5, superExp: 2.3 },
      { z: -0.24, cx: 0, cy: 0.81, rx: 0.108, ry: 0.044, botFlat: 0.52, superExp: 2.2 },
      { z: 0.02, cx: 0, cy: 0.79, rx: 0.092, ry: 0.042, botFlat: 0.52, superExp: 2.1 },
      { z: 0.22, cx: 0, cy: 0.825, rx: 0.064, ry: 0.036, botFlat: 0.55, superExp: 2.1 },
    ],
  });
  modelGroup.add(new THREE.Mesh(seatGeo, MAT.seat));

  // 5. Mechanical Engine Core, Swingarm, Carbon Hugger, Coilovers, Chain & Titanium Exhaust
  modelGroup.add(
    buildEngineCore({
      tiltX: 1.02,
      finCount: 5,
      hasRadiator: true,
      caseMat: MAT.bronzeCase,
      leftPegPos: anchors.leftPegPos,
      rightPegPos: anchors.rightPegPos,
      showRearsets: true,
    }),
  );

  // Golden rear tail grab rail
  modelGroup.add(
    buildCurvedTube(
      [
        [-0.1, 0.955, -0.76],
        [-0.082, 1.02, -0.96],
        [0, 1.03, -1.0],
        [0.082, 1.02, -0.96],
        [0.1, 0.955, -0.76],
      ],
      0.017,
      MAT.goldBright,
      10,
      8,
    ),
  );

  // Dual-arm steel swingarm + gold chain-adjuster blocks
  for (const sx of [-0.132, 0.132]) {
    modelGroup.add(
      buildCurvedTube(
        [
          [sx * 0.88, 0.43, -0.2],
          [sx, 0.4, -0.46],
          [sx, wheelRadius, rearZ],
        ],
        0.022,
        MAT.steel,
        6,
        6,
      ),
    );
    const adj = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.022, 8), MAT.goldBright);
    adj.rotation.z = Math.PI / 2;
    adj.position.set(sx * 1.06, wheelRadius, rearZ);
    modelGroup.add(adj);
  }

  // Watertight carbon rear tire hugger
  const huggerGeo = buildCurvedFenderGeo(
    wheelRadius + 0.018,
    Math.PI * 0.46,
    0.135,
    0.145,
    0.095,
    0.012,
    14,
    8,
    0.72,
  );
  const hugger = new THREE.Mesh(huggerGeo, MAT.carbon);
  hugger.position.set(0, wheelRadius, rearZ);
  modelGroup.add(hugger);

  // Twin yellow piggyback coilover shocks
  for (const sx of [-0.15, 0.15]) {
    modelGroup.add(
      buildCoiloverShock([sx, 0.78, -0.44], [sx, wheelRadius + 0.04, rearZ + 0.05], MAT.shockYellow, true),
    );
  }
  modelGroup.add(buildChainDrive(wheelRadius, rearZ, -0.14));

  // Swept heat-blued titanium conical exhaust (right side = -X in modelGroup!)
  modelGroup.add(
    buildCurvedTube(
      [
        [-0.075, 0.34, 0.16],
        [-0.19, 0.34, -0.22],
        [-0.215, 0.62, -0.84],
      ],
      0.028,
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
    roughness: 0.25,
    metalness: 0.92,
  });
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.036, 0.36, 16), titaniumMat);
  can.position.set(-0.215, 0.56, -0.68);
  can.rotation.x = Math.PI / 2 - 0.56;
  modelGroup.add(can);
  for (const [cy, cz] of [
    [0.49, -0.57],
    [0.62, -0.77],
  ] as const) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.047, 0.007, 6, 14), MAT.chrome);
    band.position.set(-0.215, cy, cz);
    band.rotation.x = -0.56;
    modelGroup.add(band);
  }
  const carbonCap = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.052, 0.08, 14), MAT.carbon);
  carbonCap.position.set(-0.215, 0.67, -0.85);
  carbonCap.rotation.x = Math.PI / 2 - 0.56;
  modelGroup.add(carbonCap);
  const tip = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.009, 8, 12), rimGlowMat);
  tip.position.set(-0.215, 0.7, -0.89);
  tip.rotation.x = -0.56;
  modelGroup.add(tip);

  // Slim LED taillight + tail-tidy license plate
  const tailLight = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.12, 6, 8), MAT.tailLampGlow);
  tailLight.rotation.z = Math.PI / 2;
  tailLight.position.set(0, 0.955, -0.975);
  modelGroup.add(tailLight);
  modelGroup.add(buildTailTidy(0.89, -0.9));

  return {
    frontWheel,
    rearWheel,
    forkGroup,
    rimGlowMat,
    baseRimGlowHex,
    exhaustX: 0.215,
    exhaustY: 0.7,
    exhaustZ: -0.89,
    anchors,
  };
}
