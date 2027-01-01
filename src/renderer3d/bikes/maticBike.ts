import * as THREE from 'three';
import {
  buildBrakeCaliper,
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
import { getMaticChampagnePbr, getMaticPearlWhitePbr } from '../materials/pbrMaterials';
import type { MotorcycleBuildResult } from '../motorcycleModels';

/**
 * TASK 1B (CAD-LOFT REBUILD) — Matic Bore-Up (Futura Neo Maxi-Scooter)
 * Matches docs/assets/ds_sheet_motorcycles.jpg #2:
 * - Sculpted double-curved pearl-white front apron, rear cowling & ducktail via `loftMesh.ts`
 * - Champagne-gold boomerang side blades, center tunnel spine, grab rail, wheels & bore-up exhaust
 * - Electric cyan HDR inner rim hoops & DRL brow blades, tall smoked touring windscreen
 * - ZERO `new THREE.BoxGeometry`!
 */
export function buildMaticBike(
  _riderColorHex: string,
  modelGroup: THREE.Group,
): Omit<MotorcycleBuildResult, 'flameLeft' | 'flameRight' | 'flameMat'> {
  const pearlPbr = getMaticPearlWhitePbr();
  const pearlWhiteMat = new THREE.MeshPhysicalMaterial({
    map: pearlPbr.map,
    normalMap: pearlPbr.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: pearlPbr.roughnessMap,
    roughness: 0.2,
    metalness: 0.26,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });

  const goldPbr = getMaticChampagnePbr();
  const champagneGoldMat = new THREE.MeshPhysicalMaterial({
    map: goldPbr.map,
    normalMap: goldPbr.normalMap,
    normalScale: new THREE.Vector2(0.6, 0.6),
    roughnessMap: goldPbr.roughnessMap,
    roughness: 0.26,
    metalness: 0.82,
    clearcoat: 0.65,
    clearcoatRoughness: 0.12,
  });

  const baseRimGlowHex = 0x22d3ee;
  const rimGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(baseRimGlowHex).multiplyScalar(2.1),
    transparent: true,
    opacity: 0.96,
    toneMapped: false,
  });

  // Grounded maxi-scooter proportions (both wheels touch y = 0.000)
  const wheelRadius = 0.355;
  const frontWheelRadius = 0.35;
  const tireTube = 0.074;
  const wheelbase = 1.54;
  const rearZ = -wheelbase * 0.5;
  const frontZ = wheelbase * 0.5;

  const anchors: BikeAnchors = {
    seatPos: [0, 0.78, -0.14],
    torsoLean: 0.18,
    leftGripPos: [0.35, frontWheelRadius + 0.7, frontZ - 0.34],
    rightGripPos: [-0.35, frontWheelRadius + 0.7, frontZ - 0.34],
    leftPegPos: [0.23, 0.37, 0.24],
    rightPegPos: [-0.23, 0.37, 0.24],
    kneeOutX: 0.14,
    elbowOutX: 0.15,
  };

  // 1. Sport Wheels + Champagne-Gold 5-Split-Spoke Rims + Electric Cyan HDR Hoops + Brembo Calipers
  const rearWheel = buildSportWheel(wheelRadius, tireTube, champagneGoldMat, rimGlowMat, 5, false);
  rearWheel.position.set(0, wheelRadius, rearZ);
  modelGroup.add(rearWheel);

  const rearCal = buildBrakeCaliper(MAT.caliperRed, wheelRadius, tireTube);
  rearCal.position.z += rearZ;
  rearCal.position.y += wheelRadius;
  modelGroup.add(rearCal);

  const forkGroup = new THREE.Group();
  forkGroup.position.set(0, frontWheelRadius, frontZ);
  modelGroup.add(forkGroup);

  const frontWheel = buildSportWheel(frontWheelRadius, tireTube * 0.92, champagneGoldMat, rimGlowMat, 5, false);
  forkGroup.add(frontWheel);
  forkGroup.add(buildBrakeCaliper(MAT.caliperRed, frontWheelRadius, tireTube * 0.92));

  // Front forks + dark lower axle brackets
  for (const sx of [-0.125, 0.125]) {
    forkGroup.add(
      buildCurvedTube(
        [
          [sx * 0.95, 0.22, -0.06],
          [sx * 0.92, 0.68, -0.26],
        ],
        0.026,
        MAT.goldBright,
        6,
        10,
      ),
    );
    forkGroup.add(
      buildCurvedTube(
        [
          [sx, 0, 0],
          [sx * 0.95, 0.25, -0.07],
        ],
        0.019,
        MAT.chrome,
        6,
        10,
      ),
    );
    const axleClamp = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.09, 10), MAT.darkMetal);
    axleClamp.position.set(sx, 0.02, -0.005);
    forkGroup.add(axleClamp);
  }

  // Watertight pearl-white front fender hugging the tire cleanly
  const frontFenderGeo = buildCurvedFenderGeo(
    frontWheelRadius + 0.022,
    Math.PI * 0.56,
    0.105,
    0.17,
    0.125,
    0.015,
    18,
    10,
    -0.05,
  );
  forkGroup.add(new THREE.Mesh(frontFenderGeo, pearlWhiteMat));

  // 2. Cockpit Handlebars & Mirrors
  buildHandlebarCockpit(forkGroup, {
    gripLocalX: 0.35,
    gripLocalY: 0.7,
    gripLocalZ: -0.34,
    barMat: champagneGoldMat,
    mirrorMat: MAT.darkMetal,
    glowMat: rimGlowMat,
    dashY: 0.78,
    dashZ: -0.22,
  });

  // 3. Sculpted Double-Curved Pearl-White Front Apron / Predatory Maxi Nose (modelGroup)
  const apronGeo = buildLoftedSurface({
    cacheKey: 'matic_apron_loft_v1',
    axis: 'z',
    uvMode: 'side',
    rings: 20,
    radialSegs: 24,
    capStart: true,
    capEnd: true,
    stations: [
      { z: 0.22, cx: 0, cy: 0.72, rx: 0.16, ry: 0.24, topPinch: 0.85, botPinch: 0.92, superExp: 2.35 },
      { z: 0.4, cx: 0, cy: 0.84, rx: 0.235, ry: 0.3, topPinch: 0.82, botPinch: 0.86, superExp: 2.5 },
      { z: 0.58, cx: 0, cy: 0.92, rx: 0.245, ry: 0.27, topPinch: 0.78, botPinch: 0.72, superExp: 2.55 },
      { z: 0.74, cx: 0, cy: 0.88, rx: 0.185, ry: 0.19, topPinch: 0.76, botPinch: 0.62, superExp: 2.5 },
      { z: 0.84, cx: 0, cy: 0.82, rx: 0.105, ry: 0.095, topPinch: 0.74, botPinch: 0.58, superExp: 2.35 },
    ],
  });
  modelGroup.add(new THREE.Mesh(apronGeo, pearlWhiteMat));

  // Lower champagne-gold chin cheek trim flanking the front apron
  const chinTrimGeo = buildLoftedSurface({
    cacheKey: 'matic_chin_trim_loft_v1',
    axis: 'z',
    uvMode: 'side',
    rings: 12,
    radialSegs: 18,
    capStart: true,
    capEnd: true,
    stations: [
      { z: 0.26, cx: 0, cy: 0.5, rx: 0.19, ry: 0.095, superExp: 2.5 },
      { z: 0.5, cx: 0, cy: 0.58, rx: 0.235, ry: 0.115, topPinch: 0.94, botPinch: 0.68, superExp: 2.55 },
      { z: 0.72, cx: 0, cy: 0.68, rx: 0.165, ry: 0.075, topPinch: 0.88, botPinch: 0.58, superExp: 2.45 },
      { z: 0.81, cx: 0, cy: 0.73, rx: 0.085, ry: 0.04, superExp: 2.25 },
    ],
  });
  modelGroup.add(new THREE.Mesh(chinTrimGeo, champagneGoldMat));

  // Recessed dark headlight housing + dual slanted LED headlights + glowing cyan DRL brow blades
  const lampHousing = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 12), MAT.darkMetal);
  lampHousing.scale.set(1.22, 0.72, 0.45);
  lampHousing.position.set(0, 0.81, 0.79);
  modelGroup.add(lampHousing);

  for (const sx of [-1, 1]) {
    const ledPod = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.075, 6, 8), MAT.headLampGlow);
    ledPod.rotation.z = Math.PI / 2 + sx * -0.32;
    ledPod.position.set(sx * 0.105, 0.805, 0.825);
    modelGroup.add(ledPod);

    // Swept electric cyan DRL brow blade
    modelGroup.add(
      buildCurvedTube(
        [
          [sx * 0.04, 0.89, 0.83],
          [sx * 0.16, 0.94, 0.76],
          [sx * 0.21, 1.03, 0.66],
        ],
        0.011,
        rimGlowMat,
        8,
        6,
      ),
    );
  }

  // Tall curved smoked touring windscreen with matte-black side mount tabs
  const ws = new THREE.Mesh(
    new THREE.CylinderGeometry(0.19, 0.24, 0.42, 16, 1, true, Math.PI * 0.16, Math.PI * 0.68),
    MAT.windscreenTint,
  );
  ws.rotation.x = -0.34;
  ws.position.set(0, 1.24, 0.56);
  modelGroup.add(ws);

  for (const sx of [-1, 1]) {
    const tab = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.11, 4, 6), MAT.darkMetal);
    tab.rotation.x = -0.34;
    tab.position.set(sx * 0.175, 1.12, 0.6);
    modelGroup.add(tab);
  }

  // 4. Stepped Maxi Floorboards + Center Tunnel Spine + Champagne-Gold Boomerang Side Blades
  const floorGeo = buildLoftedSurface({
    cacheKey: 'matic_floor_loft_v1',
    axis: 'z',
    uvMode: 'side',
    rings: 12,
    radialSegs: 18,
    capStart: true,
    capEnd: true,
    stations: [
      { z: -0.36, cx: 0, cy: 0.34, rx: 0.22, ry: 0.048, botFlat: 0.65, superExp: 2.7 },
      { z: -0.02, cx: 0, cy: 0.33, rx: 0.255, ry: 0.046, botFlat: 0.6, superExp: 2.75 },
      { z: 0.28, cx: 0, cy: 0.345, rx: 0.245, ry: 0.052, botFlat: 0.65, superExp: 2.7 },
      { z: 0.48, cx: 0, cy: 0.43, rx: 0.215, ry: 0.056, botFlat: 0.65, superExp: 2.6 },
    ],
  });
  modelGroup.add(new THREE.Mesh(floorGeo, MAT.carbon));

  const tunnelGeo = buildLoftedSurface({
    cacheKey: 'matic_tunnel_loft_v1',
    axis: 'z',
    uvMode: 'side',
    rings: 12,
    radialSegs: 18,
    capStart: true,
    capEnd: true,
    stations: [
      { z: -0.2, cx: 0, cy: 0.52, rx: 0.125, ry: 0.145, topPinch: 0.78, botPinch: 1.05, superExp: 2.5 },
      { z: 0.08, cx: 0, cy: 0.48, rx: 0.115, ry: 0.12, topPinch: 0.8, botPinch: 1.08, superExp: 2.5 },
      { z: 0.34, cx: 0, cy: 0.57, rx: 0.13, ry: 0.165, topPinch: 0.8, botPinch: 1.04, superExp: 2.5 },
    ],
  });
  modelGroup.add(new THREE.Mesh(tunnelGeo, champagneGoldMat));

  // Twin sculpted champagne-gold boomerang side blades sweeping mid-belly -> rear tail
  for (const sx of [-1, 1]) {
    const bladeGeo = buildLoftedSurface({
      cacheKey: `matic_blade_${sx > 0 ? 'l' : 'r'}_v1`,
      axis: 'z',
      uvMode: 'side',
      rings: 14,
      radialSegs: 16,
      capStart: true,
      capEnd: true,
      stations: [
        { z: -0.96, cx: sx * 0.165, cy: 0.87, rx: 0.032, ry: 0.056, superExp: 2.4 },
        { z: -0.58, cx: sx * 0.215, cy: 0.73, rx: 0.044, ry: 0.085, superExp: 2.55 },
        { z: -0.18, cx: sx * 0.23, cy: 0.56, rx: 0.042, ry: 0.092, superExp: 2.55 },
        { z: 0.18, cx: sx * 0.225, cy: 0.49, rx: 0.038, ry: 0.082, superExp: 2.5 },
        { z: 0.42, cx: sx * 0.195, cy: 0.61, rx: 0.034, ry: 0.09, superExp: 2.45 },
      ],
    });
    modelGroup.add(new THREE.Mesh(bladeGeo, champagneGoldMat));
  }

  // 5. Sculpted Pearl-White Rear Body Cowling & Angular Ducktail
  const rearBodyGeo = buildLoftedSurface({
    cacheKey: 'matic_rear_body_loft_v1',
    axis: 'z',
    uvMode: 'side',
    rings: 18,
    radialSegs: 24,
    capStart: true,
    capEnd: true,
    stations: [
      { z: -1.04, cx: 0, cy: 0.94, rx: 0.075, ry: 0.048, topPinch: 0.84, botPinch: 0.65, superExp: 2.35 },
      { z: -0.84, cx: 0, cy: 0.89, rx: 0.175, ry: 0.115, topPinch: 0.9, botPinch: 0.64, superExp: 2.45 },
      { z: -0.56, cx: 0, cy: 0.81, rx: 0.22, ry: 0.14, topPinch: 0.94, botPinch: 0.66, superExp: 2.45 },
      { z: -0.26, cx: 0, cy: 0.72, rx: 0.205, ry: 0.135, topPinch: 0.92, botPinch: 0.72, superExp: 2.4 },
      { z: -0.02, cx: 0, cy: 0.66, rx: 0.145, ry: 0.1, superExp: 2.35 },
    ],
  });
  modelGroup.add(new THREE.Mesh(rearBodyGeo, pearlWhiteMat));

  // Plush two-tier contoured maxi-scooter saddle with lumbar step
  const seatGeo = buildLoftedSurface({
    cacheKey: 'matic_seat_loft_v1',
    axis: 'z',
    uvMode: 'wrap',
    rings: 18,
    radialSegs: 20,
    capStart: true,
    capEnd: true,
    stations: [
      { z: -0.8, cx: 0, cy: 0.94, rx: 0.125, ry: 0.055, botFlat: 0.45, superExp: 2.3 },
      { z: -0.54, cx: 0, cy: 0.91, rx: 0.165, ry: 0.068, botFlat: 0.45, superExp: 2.35 },
      { z: -0.34, cx: 0, cy: 0.835, rx: 0.172, ry: 0.062, botFlat: 0.48, superExp: 2.25 },
      { z: -0.1, cx: 0, cy: 0.79, rx: 0.155, ry: 0.054, botFlat: 0.5, superExp: 2.2 },
      { z: 0.14, cx: 0, cy: 0.805, rx: 0.115, ry: 0.048, botFlat: 0.52, superExp: 2.15 },
    ],
  });
  modelGroup.add(new THREE.Mesh(seatGeo, MAT.seat));

  // Champagne-gold wrap-around rear grab rail
  modelGroup.add(
    buildCurvedTube(
      [
        [-0.18, 0.95, -0.7],
        [-0.17, 1.0, -0.96],
        [0, 1.02, -1.03],
        [0.17, 1.0, -0.96],
        [0.18, 0.95, -0.7],
      ],
      0.022,
      champagneGoldMat,
      10,
      8,
    ),
  );

  // 6. Engine Core, Sculpted CVT + Airbox, Carbon Hugger, Twin Coilovers & Bore-Up Exhaust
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

  // CVT transmission housing & dark finned airbox on left (+X)
  const cvtGeo = buildLoftedSurface({
    cacheKey: 'matic_cvt_loft_v1',
    axis: 'z',
    uvMode: 'side',
    rings: 12,
    radialSegs: 16,
    capStart: true,
    capEnd: true,
    stations: [
      { z: -0.78, cx: 0.195, cy: 0.375, rx: 0.068, ry: 0.088, superExp: 2.3 },
      { z: -0.46, cx: 0.21, cy: 0.39, rx: 0.072, ry: 0.095, superExp: 2.35 },
      { z: -0.18, cx: 0.205, cy: 0.4, rx: 0.066, ry: 0.085, superExp: 2.3 },
    ],
  });
  modelGroup.add(new THREE.Mesh(cvtGeo, MAT.engineAlu));

  const airboxGeo = buildLoftedSurface({
    cacheKey: 'matic_airbox_loft_v1',
    axis: 'z',
    uvMode: 'side',
    rings: 10,
    radialSegs: 14,
    capStart: true,
    capEnd: true,
    stations: [
      { z: -0.72, cx: 0.22, cy: 0.54, rx: 0.055, ry: 0.068, superExp: 2.5 },
      { z: -0.48, cx: 0.228, cy: 0.56, rx: 0.062, ry: 0.082, superExp: 2.5 },
      { z: -0.32, cx: 0.215, cy: 0.55, rx: 0.048, ry: 0.058, superExp: 2.4 },
    ],
  });
  modelGroup.add(new THREE.Mesh(airboxGeo, MAT.darkMetal));

  // Watertight carbon rear tire hugger
  const huggerGeo = buildCurvedFenderGeo(
    wheelRadius + 0.02,
    Math.PI * 0.46,
    0.15,
    0.16,
    0.11,
    0.013,
    14,
    8,
    0.68,
  );
  const hugger = new THREE.Mesh(huggerGeo, MAT.carbon);
  hugger.position.set(0, wheelRadius, rearZ);
  modelGroup.add(hugger);

  // Twin golden piggyback coilover shocks
  for (const sx of [-0.19, 0.19]) {
    modelGroup.add(
      buildCoiloverShock([sx, 0.74, -0.52], [sx, wheelRadius + 0.02, rearZ + 0.04], MAT.goldBright, true),
    );
  }

  // Upswept champagne-gold bore-up exhaust on right side (-X) with chrome bands & carbon end-cap
  modelGroup.add(
    buildCurvedTube(
      [
        [-0.09, 0.32, 0.06],
        [-0.22, 0.36, -0.3],
        [-0.255, 0.54, -0.78],
      ],
      0.03,
      MAT.chrome,
      10,
      8,
    ),
  );
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.048, 0.44, 16), champagneGoldMat);
  can.position.set(-0.26, 0.54, -0.66);
  can.rotation.x = Math.PI / 2 - 0.38;
  modelGroup.add(can);
  for (const [cy, cz] of [
    [0.49, -0.54],
    [0.58, -0.76],
  ] as const) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.008, 6, 14), MAT.chrome);
    band.position.set(-0.26, cy, cz);
    band.rotation.x = -0.38;
    modelGroup.add(band);
  }
  const carbonCap = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.062, 0.085, 14), MAT.carbon);
  carbonCap.position.set(-0.26, 0.625, -0.87);
  carbonCap.rotation.x = Math.PI / 2 - 0.38;
  modelGroup.add(carbonCap);
  const tip = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.01, 8, 12), rimGlowMat);
  tip.position.set(-0.26, 0.645, -0.92);
  tip.rotation.x = -0.38;
  modelGroup.add(tip);

  // Integrated wide LED taillight + tail-tidy license plate
  const tailLight = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.22, 6, 8), MAT.tailLampGlow);
  tailLight.rotation.z = Math.PI / 2;
  tailLight.position.set(0, 0.91, -1.03);
  modelGroup.add(tailLight);
  modelGroup.add(buildTailTidy(0.84, -0.96));

  return {
    frontWheel,
    rearWheel,
    forkGroup,
    rimGlowMat,
    baseRimGlowHex,
    exhaustX: 0.26,
    exhaustY: 0.645,
    exhaustZ: -0.92,
    anchors,
  };
}
