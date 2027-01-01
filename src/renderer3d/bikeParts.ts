import * as THREE from 'three';
import {
  getBrakeDiscPbr,
  getBrushedMetalPbr,
  getCarbonFiberPbr,
  getStitchedSeatPbr,
  getTireTreadPbr,
} from './materials/pbrMaterials';

export interface BikeAnchors {
  seatPos: [number, number, number];
  torsoLean: number;
  leftGripPos: [number, number, number];
  rightGripPos: [number, number, number];
  leftPegPos: [number, number, number];
  rightPegPos: [number, number, number];
  kneeOutX: number;
  elbowOutX: number;
}

const TIRE_PBR = getTireTreadPbr();
const DISC_PBR = getBrakeDiscPbr();
const CARBON_PBR = getCarbonFiberPbr();
const SEAT_PBR = getStitchedSeatPbr();
const ALU_PBR = getBrushedMetalPbr('#525d6e', 16);
const BRONZE_PBR = getBrushedMetalPbr('#9c7942', 14);
const STEEL_PBR = getBrushedMetalPbr('#7b8798', 12);

export const MAT = {
  tire: new THREE.MeshStandardMaterial({
    map: TIRE_PBR.map,
    normalMap: TIRE_PBR.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: TIRE_PBR.roughnessMap,
    roughness: 0.92,
    metalness: 0.06,
  }),
  whitewall: new THREE.MeshStandardMaterial({ color: 0xfef9e7, roughness: 0.56, metalness: 0.05 }),
  chrome: new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.14, metalness: 0.95 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xd4a12a, roughness: 0.22, metalness: 0.9 }),
  goldBright: new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.18, metalness: 0.92 }),
  darkMetal: new THREE.MeshStandardMaterial({ color: 0x202430, roughness: 0.42, metalness: 0.74 }),
  steel: new THREE.MeshStandardMaterial({
    map: STEEL_PBR.map,
    normalMap: STEEL_PBR.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: STEEL_PBR.roughnessMap,
    roughness: 0.36,
    metalness: 0.84,
  }),
  engineAlu: new THREE.MeshStandardMaterial({
    map: ALU_PBR.map,
    normalMap: ALU_PBR.normalMap,
    normalScale: new THREE.Vector2(0.6, 0.6),
    roughnessMap: ALU_PBR.roughnessMap,
    roughness: 0.4,
    metalness: 0.78,
  }),
  bronzeCase: new THREE.MeshStandardMaterial({
    map: BRONZE_PBR.map,
    normalMap: BRONZE_PBR.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: BRONZE_PBR.roughnessMap,
    roughness: 0.32,
    metalness: 0.82,
  }),
  brakeDisc: new THREE.MeshStandardMaterial({
    map: DISC_PBR.map,
    normalMap: DISC_PBR.normalMap,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: DISC_PBR.roughnessMap,
    roughness: 0.32,
    metalness: 0.92,
    side: THREE.DoubleSide,
  }),
  caliperRed: new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.26, metalness: 0.55 }),
  caliperGold: new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.22, metalness: 0.82 }),
  seat: new THREE.MeshStandardMaterial({
    map: SEAT_PBR.map,
    normalMap: SEAT_PBR.normalMap,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughnessMap: SEAT_PBR.roughnessMap,
    roughness: 0.86,
    metalness: 0.08,
  }),
  shockYellow: new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.24, metalness: 0.58 }),
  carbon: new THREE.MeshStandardMaterial({
    map: CARBON_PBR.map,
    normalMap: CARBON_PBR.normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: CARBON_PBR.roughnessMap,
    roughness: 0.34,
    metalness: 0.42,
  }),
  hose: new THREE.MeshStandardMaterial({ color: 0x161920, roughness: 0.68, metalness: 0.12 }),
  windscreenTint: new THREE.MeshPhysicalMaterial({
    color: 0x1e293b,
    transparent: true,
    opacity: 0.56,
    roughness: 0.06,
    metalness: 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    side: THREE.DoubleSide,
  }),
  windscreenClear: new THREE.MeshPhysicalMaterial({
    color: 0xcbeafe,
    transparent: true,
    opacity: 0.42,
    roughness: 0.05,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    side: THREE.DoubleSide,
  }),
  plate: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.42, metalness: 0.12 }),
  dashGlow: new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x38bdf8).multiplyScalar(1.6),
    toneMapped: false,
  }),
  headLampGlow: new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xfff6d1).multiplyScalar(2.4),
    toneMapped: false,
  }),
  tailLampGlow: new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xff2244).multiplyScalar(2.5),
    toneMapped: false,
  }),
};

// Protect shared singleton materials from per-rig disposal when switching bikes in Garage!
for (const mat of Object.values(MAT)) {
  mat.userData['shared'] = true;
}

/**
 * Smooth rounded rectangle THREE.Shape (zero boxy silhouettes).
 */
export function roundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const cr = Math.min(r, hw, hh);
  s.moveTo(-hw + cr, -hh);
  s.lineTo(hw - cr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  s.lineTo(hw, hh - cr);
  s.quadraticCurveTo(hw, hh, hw - cr, hh);
  s.lineTo(-hw + cr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  s.lineTo(-hw, -hh + cr);
  s.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  return s;
}

/**
 * Build a smooth Catmull-Rom tube mesh between 3D waypoints.
 */
export function buildCurvedTube(
  pts: [number, number, number][],
  radius: number,
  mat: THREE.Material,
  tubularSegs = 12,
  radialSegs = 8,
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const geo = new THREE.TubeGeometry(curve, tubularSegs, radius, radialSegs, false);
  return new THREE.Mesh(geo, mat);
}

/**
 * Build a wide flat cloth/silk ribbon along a Catmull-Rom curve with proper UVs
 * (replaces stiff round worm tubes for scarves & cyber ribbons!).
 */
export function buildFlatRibbon(
  pts: [number, number, number][],
  widthStart: number,
  widthEnd: number,
  mat: THREE.Material,
  segs = 14,
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const upHint = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i <= segs; i += 1) {
    const t = i / segs;
    const p = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();
    let side = new THREE.Vector3().crossVectors(tangent, upHint);
    if (side.lengthSq() < 1e-4) {
      side.set(1, 0, 0);
    } else {
      side.normalize();
    }
    // Gentle organic twist along trailing scarf tail
    const twist = Math.sin(t * Math.PI * 1.4) * 0.35;
    const twistedSide = side
      .clone()
      .multiplyScalar(Math.cos(twist))
      .addScaledVector(upHint, Math.sin(twist))
      .normalize();
    const halfW = THREE.MathUtils.lerp(widthStart, widthEnd, t) * 0.5;

    const left = p.clone().addScaledVector(twistedSide, halfW);
    const right = p.clone().addScaledVector(twistedSide, -halfW);
    positions.push(left.x, left.y, left.z, right.x, right.y, right.z);
    uvs.push(t, 0, t, 1);

    if (i < segs) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

/**
 * Build an anatomical LatheGeometry limb segment centered at y in [-len/2, +len/2]
 * with natural muscle/sleeve/pant bulge contour (replaces straight cylinders!).
 */
export function buildSculptedLimbGeo(
  len: number,
  rBot: number,
  rMid: number,
  rTop: number,
  bulgeT = 0.6,
  radialSegs = 12,
): THREE.LatheGeometry {
  const half = len * 0.5;
  const bulgeY = -half + len * bulgeT;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -half),
    new THREE.Vector2(rBot, -half + len * 0.04),
    new THREE.Vector2(THREE.MathUtils.lerp(rBot, rMid, 0.58), -half + len * bulgeT * 0.45),
    new THREE.Vector2(rMid, bulgeY),
    new THREE.Vector2(THREE.MathUtils.lerp(rMid, rTop, 0.55), -half + len * (bulgeT + (1 - bulgeT) * 0.48)),
    new THREE.Vector2(rTop, half - len * 0.04),
    new THREE.Vector2(0.0, half),
  ];
  // V-tapered athletic 1:6 torso helper (phiStart = -PI/2 puts u=0.25 front +Z, u=0.75 back -Z!)
  return new THREE.LatheGeometry(pts, radialSegs);
}

/**
 * V-tapered athletic 1:6 torso with clean centered UV seam:
 * phiStart = -PI/2 maps u = 0.25 to +Z (front chest), u = 0.75 to -Z (center back)!
 */
export function buildAthleticTorsoGeo(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.145, 0.02),
    new THREE.Vector2(0.14, 0.14),
    new THREE.Vector2(0.165, 0.28),
    new THREE.Vector2(0.198, 0.42),
    new THREE.Vector2(0.184, 0.5),
    new THREE.Vector2(0.09, 0.53),
    new THREE.Vector2(0.0, 0.53),
  ];
  const geo = new THREE.LatheGeometry(pts, 20, -Math.PI / 2, Math.PI * 2);
  geo.scale(1.06, 1.0, 0.72);
  return geo;
}

/**
 * Extrude a 2D side-profile (x = Z forward, y = Y up) centered across X width,
 * with normalized [0,1]x[0,1] side-projected UVs so ClampToEdgeWrapping PBR maps
 * (panel lines, liveries, stitched seats, carbon weave) render cleanly without stretching!
 */
export function extrudeSideProfile(
  shape: THREE.Shape,
  width: number,
  bevelThickness = 0.022,
  bevelSize = 0.016,
  mat: THREE.Material,
): THREE.Mesh {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    curveSegments: 8,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments: 2,
  });
  // Shape +X maps to local +Z forward; extrude depth centered around X=0
  geo.rotateY(-Math.PI / 2);
  geo.translate(width / 2, 0, 0);

  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const pos = geo.getAttribute('position');
  const uv = geo.getAttribute('uv');
  if (bb && pos && uv) {
    const spanZ = Math.max(0.001, bb.max.z - bb.min.z);
    const spanY = Math.max(0.001, bb.max.y - bb.min.y);
    for (let i = 0; i < pos.count; i += 1) {
      const z = pos.getZ(i);
      const y = pos.getY(i);
      uv.setXY(i, (z - bb.min.z) / spanZ, (y - bb.min.y) / spanY);
    }
    uv.needsUpdate = true;
  }

  return new THREE.Mesh(geo, mat);
}

/**
 * Exact analytic law-of-cosines 2-bone IK solver.
 * Guarantees hands lock onto handlebar grips and boots lock onto footpegs!
 */
export function solveTwoBoneIK(
  root: THREE.Vector3,
  target: THREE.Vector3,
  upperLen: number,
  lowerLen: number,
  poleDir: THREE.Vector3,
): { jointPos: THREE.Vector3; clampedTarget: THREE.Vector3 } {
  const toTarget = target.clone().sub(root);
  const rawDist = toTarget.length();
  const minDist = Math.abs(upperLen - lowerLen) + 0.015;
  const maxDist = upperLen + lowerLen - 0.012;
  const d = Math.max(minDist, Math.min(maxDist, rawDist || 0.015));

  const dir = rawDist > 1e-5 ? toTarget.clone().divideScalar(rawDist) : new THREE.Vector3(0, 0, 1);
  const cosA = Math.max(
    -1,
    Math.min(1, (upperLen * upperLen + d * d - lowerLen * lowerLen) / (2 * upperLen * d)),
  );
  const along = upperLen * cosA;
  const perp = upperLen * Math.sqrt(Math.max(0, 1 - cosA * cosA));

  // Gram-Schmidt orthogonal pole direction
  const bendDir = poleDir.clone().sub(dir.clone().multiplyScalar(poleDir.dot(dir)));
  if (bendDir.lengthSq() < 1e-5) {
    bendDir.set(1, 0, 0);
  } else {
    bendDir.normalize();
  }

  const jointPos = root
    .clone()
    .addScaledVector(dir, along)
    .addScaledVector(bendDir, perp);
  const clampedTarget = root.clone().addScaledVector(dir, d);
  return { jointPos, clampedTarget };
}

/**
 * Orient a Y-aligned tapered cylinder/capsule mesh cleanly from point `from` to point `to`.
 */
export function orientLimbSegment(
  mesh: THREE.Object3D,
  from: THREE.Vector3,
  to: THREE.Vector3,
): void {
  const dir = to.clone().sub(from);
  const len = dir.length();
  mesh.position.copy(from).addScaledVector(dir, 0.5);
  if (len > 1e-4) {
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  }
}

/**
 * Sleek Sport-Alloy Motorcycle Wheel (matching ds_sheet_motorcycles.jpg):
 * Low-profile rounded tire, ~72% open Y-spoke alloy rim, crisp inner-lip HDR neon glow ring,
 * axle nut, and slotted brake rotor with carrier.
 */
export function buildSportWheel(
  radius: number,
  tireTube: number,
  rimMat: THREE.Material,
  glowMat: THREE.Material,
  spokePairs = 5,
  whitewall = false,
): THREE.Group {
  const g = new THREE.Group();
  const majorR = Math.max(0.12, radius - tireTube);
  const rimR = majorR - tireTube * 0.56;

  // Low-profile rounded sport tire (optimized 12x24 budget)
  const tireGeo = new THREE.TorusGeometry(majorR, tireTube, 12, 24);
  tireGeo.rotateY(Math.PI / 2);
  g.add(new THREE.Mesh(tireGeo, MAT.tire));

  // Alloy rim barrel ring
  const barrelGeo = new THREE.CylinderGeometry(rimR + 0.012, rimR + 0.012, tireTube * 1.48, 18, 1, true);
  barrelGeo.rotateZ(Math.PI / 2);
  g.add(new THREE.Mesh(barrelGeo, rimMat));

  // Optional classic whitewall stripe (Vespa)
  if (whitewall) {
    const wwGeo = new THREE.TorusGeometry(majorR - tireTube * 0.24, tireTube * 0.22, 8, 22);
    wwGeo.rotateY(Math.PI / 2);
    for (const side of [-1, 1]) {
      const ww = new THREE.Mesh(wwGeo, MAT.whitewall);
      ww.position.x = side * tireTube * 0.84;
      g.add(ww);
    }
  }

  // Crisp inner-lip HDR glowing neon ring
  const ringGeo = new THREE.TorusGeometry(rimR - 0.008, tireTube * 0.17, 6, 22);
  ringGeo.rotateY(Math.PI / 2);
  for (const side of [-1, 1]) {
    const ring = new THREE.Mesh(ringGeo, glowMat);
    ring.position.x = side * tireTube * 0.72;
    g.add(ring);
  }

  // Hub barrel + chrome axle nut caps
  const hubGeo = new THREE.CylinderGeometry(radius * 0.17, radius * 0.17, tireTube * 1.56, 14);
  hubGeo.rotateZ(Math.PI / 2);
  g.add(new THREE.Mesh(hubGeo, MAT.darkMetal));

  const capGeo = new THREE.CylinderGeometry(radius * 0.068, radius * 0.068, tireTube * 1.92, 8);
  capGeo.rotateZ(Math.PI / 2);
  g.add(new THREE.Mesh(capGeo, MAT.chrome));

  // Twin-spoke Y-alloy pattern (looks sharp & authentic!)
  const spokeLen = rimR - radius * 0.14;
  const spokeGeo = new THREE.CylinderGeometry(0.011, 0.017, spokeLen, 6);
  for (let i = 0; i < spokePairs; i += 1) {
    const baseAngle = (i / spokePairs) * Math.PI * 2;
    for (const spread of [-0.11, 0.11]) {
      const a = baseAngle + spread;
      const midR = radius * 0.14 + spokeLen * 0.5;
      const sp = new THREE.Mesh(spokeGeo, rimMat);
      sp.position.set(0, Math.cos(a) * midR, Math.sin(a) * midR);
      sp.rotation.x = a;
      g.add(sp);
    }
  }

  // Drilled vented brake disc rotor PBR + inner carrier ring
  const discOuter = radius * 0.48;
  const discInner = radius * 0.25;
  const discGeo = new THREE.RingGeometry(discInner, discOuter, 24);
  discGeo.rotateY(Math.PI / 2);
  const disc = new THREE.Mesh(discGeo, MAT.brakeDisc);
  disc.position.x = -tireTube * 0.86;
  g.add(disc);

  const carrierGeo = new THREE.TorusGeometry(discInner, 0.014, 6, 16);
  carrierGeo.rotateY(Math.PI / 2);
  const carrier = new THREE.Mesh(carrierGeo, rimMat);
  carrier.position.x = -tireTube * 0.88;
  g.add(carrier);

  return g;
}

/**
 * Radial-mount brake caliper hugging the rotor edge.
 */
export function buildBrakeCaliper(
  mat: THREE.Material,
  radius: number,
  tireTube: number,
): THREE.Mesh {
  const cal = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.062, 6, 8), mat);
  cal.position.set(-tireTube * 0.96, radius * 0.24, -radius * 0.28);
  cal.rotation.x = 0.58;
  return cal;
}

/**
 * Sculpted Mechanical Engine Core:
 * Crankcase, bronze/alu clutch & stator covers, angled finned cylinder block,
 * optional front radiator + coolant hoses, and rearset brackets with metallic footpegs.
 */
export function buildEngineCore(opts: {
  tiltX: number;
  finCount: number;
  hasRadiator: boolean;
  caseMat?: THREE.Material;
  leftPegPos: [number, number, number];
  rightPegPos: [number, number, number];
  showRearsets?: boolean;
}): THREE.Group {
  const g = new THREE.Group();
  const sideCaseMat = opts.caseMat ?? MAT.bronzeCase;

  const crank = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.28, 8, 12), MAT.darkMetal);
  crank.rotation.x = Math.PI / 2;
  crank.scale.set(1.05, 0.84, 1.0);
  crank.position.set(0, 0.42, -0.02);
  g.add(crank);

  for (const sx of [-1, 1]) {
    const cover = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.122, 0.072, 14), sideCaseMat);
    cover.rotation.z = Math.PI / 2;
    cover.position.set(sx * 0.165, 0.42, -0.04);
    g.add(cover);

    const boltRing = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.009, 6, 12), MAT.chrome);
    boltRing.rotation.y = Math.PI / 2;
    boltRing.position.set(sx * 0.204, 0.42, -0.04);
    g.add(boltRing);
  }

  const cylGroup = new THREE.Group();
  cylGroup.position.set(0, 0.52, 0.08);
  cylGroup.rotation.x = opts.tiltX;
  const cylCore = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.105, 0.24, 12), MAT.engineAlu);
  cylGroup.add(cylCore);
  for (let i = 0; i < opts.finCount; i += 1) {
    const fy = -0.09 + i * (0.18 / Math.max(1, opts.finCount - 1));
    const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.013, 12), MAT.steel);
    fin.position.y = fy;
    cylGroup.add(fin);
  }
  const headCap = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.06, 6, 8), MAT.chrome);
  headCap.rotation.z = Math.PI / 2;
  headCap.position.y = 0.14;
  cylGroup.add(headCap);
  g.add(cylGroup);

  if (opts.hasRadiator) {
    const rad = extrudeSideProfile(roundedRectShape(0.045, 0.22, 0.012), 0.28, 0.01, 0.008, MAT.steel);
    rad.position.set(0, 0.54, 0.34);
    rad.rotation.x = -0.22;
    g.add(rad);

    for (const sx of [-1, 1]) {
      g.add(
        buildCurvedTube(
          [
            [sx * 0.13, 0.59, 0.32],
            [sx * 0.17, 0.56, 0.2],
            [sx * 0.13, 0.53, 0.09],
          ],
          0.014,
          MAT.hose,
          8,
          6,
        ),
      );
    }
  }

  // Rearset plates & metallic footpegs anchored directly to exact IK peg positions
  for (const pegPos of [opts.leftPegPos, opts.rightPegPos]) {
    const side = pegPos[0] >= 0 ? 1 : -1;
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.14, 8), MAT.chrome);
    peg.rotation.z = Math.PI / 2;
    peg.position.set(pegPos[0] - side * 0.03, pegPos[1], pegPos[2]);
    g.add(peg);
    const rubber = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.075, 4, 8), MAT.tire);
    rubber.rotation.z = Math.PI / 2;
    rubber.position.set(pegPos[0], pegPos[1], pegPos[2]);
    g.add(rubber);

    if (opts.showRearsets) {
      g.add(
        buildCurvedTube(
          [
            [side * 0.17, 0.44, -0.14],
            [pegPos[0] - side * 0.08, pegPos[1], pegPos[2]],
          ],
          0.016,
          MAT.steel,
          6,
          6,
        ),
      );
    }
  }

  return g;
}

/**
 * Rear sprocket, front sprocket & upper/lower golden drive chain tubes.
 */
export function buildChainDrive(wheelRadius: number, rearZ: number, frontZ: number): THREE.Group {
  const g = new THREE.Group();
  const xPos = 0.175;

  const rearSprocket = new THREE.Mesh(
    new THREE.CylinderGeometry(wheelRadius * 0.34, wheelRadius * 0.34, 0.016, 18),
    MAT.gold,
  );
  rearSprocket.rotation.z = Math.PI / 2;
  rearSprocket.position.set(xPos, wheelRadius, rearZ);
  g.add(rearSprocket);

  const frontSprocket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.068, 0.018, 12),
    MAT.darkMetal,
  );
  frontSprocket.rotation.z = Math.PI / 2;
  frontSprocket.position.set(xPos, 0.43, frontZ);
  g.add(frontSprocket);

  g.add(
    buildCurvedTube(
      [
        [xPos, wheelRadius + wheelRadius * 0.32, rearZ],
        [xPos, 0.495, frontZ],
      ],
      0.012,
      MAT.goldBright,
      6,
      6,
    ),
  );
  g.add(
    buildCurvedTube(
      [
        [xPos, wheelRadius - wheelRadius * 0.32, rearZ],
        [xPos, 0.365, frontZ],
      ],
      0.012,
      MAT.goldBright,
      6,
      6,
    ),
  );
  return g;
}

/**
 * Coiled shock absorber with stacked Torus springs + optional piggyback gas canister.
 */
export function buildCoiloverShock(
  top: [number, number, number],
  bottom: [number, number, number],
  springMat: THREE.Material,
  canister = false,
): THREE.Group {
  const g = new THREE.Group();
  const topV = new THREE.Vector3(...top);
  const botV = new THREE.Vector3(...bottom);
  const midV = topV.clone().lerp(botV, 0.5);
  const dir = topV.clone().sub(botV);
  const len = dir.length();

  const innerRod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, len, 8), MAT.chrome);
  innerRod.position.copy(midV);
  innerRod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  g.add(innerRod);

  const springGroup = new THREE.Group();
  springGroup.position.copy(midV);
  springGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  const coilCount = 6;
  for (let i = 0; i < coilCount; i += 1) {
    const cy = -len * 0.29 + i * ((len * 0.58) / (coilCount - 1));
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.009, 6, 12), springMat);
    coil.rotation.x = Math.PI / 2 + 0.14;
    coil.position.y = cy;
    springGroup.add(coil);
  }
  g.add(springGroup);

  if (canister) {
    const side = top[0] >= 0 ? 1 : -1;
    const gas = new THREE.Mesh(new THREE.CapsuleGeometry(0.021, 0.072, 6, 8), MAT.goldBright);
    gas.position.set(top[0] + side * 0.028, top[1] - 0.04, top[2] - 0.042);
    gas.rotation.x = 0.22;
    g.add(gas);
  }

  return g;
}

/**
 * Slim tail-tidy bracket + rounded Indonesian-style license plate.
 */
export function buildTailTidy(y: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.add(
    buildCurvedTube(
      [
        [0, y, z],
        [0, y - 0.1, z - 0.12],
        [0, y - 0.21, z - 0.17],
      ],
      0.015,
      MAT.darkMetal,
      6,
      6,
    ),
  );
  const plate = extrudeSideProfile(roundedRectShape(0.012, 0.1, 0.018), 0.22, 0.004, 0.004, MAT.plate);
  plate.position.set(0, y - 0.21, z - 0.18);
  plate.rotation.x = -0.34;
  g.add(plate);
  return g;
}

/**
 * Compact triple clamp, TFT dash dial, handlebars, levers & oval mirrors.
 */
export function buildHandlebarCockpit(
  forkGroup: THREE.Group,
  opts: {
    gripLocalX: number;
    gripLocalY: number;
    gripLocalZ: number;
    barMat: THREE.Material;
    mirrorMat: THREE.Material;
    glowMat: THREE.Material;
    dashY: number;
    dashZ: number;
    classic?: boolean;
  },
): void {
  const gx = opts.gripLocalX;
  const gy = opts.gripLocalY;
  const gz = opts.gripLocalZ;

  // Triple clamp crown
  const clamp = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.26, 6, 8), MAT.darkMetal);
  clamp.rotation.z = Math.PI / 2;
  clamp.position.set(0, gy + 0.01, gz + 0.08);
  forkGroup.add(clamp);

  // Instrument cluster
  const dash = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.072, 0.04, 14), MAT.darkMetal);
  dash.position.set(0, opts.dashY, opts.dashZ);
  dash.rotation.x = 0.68;
  forkGroup.add(dash);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.056, 14), MAT.dashGlow);
  face.position.set(0, opts.dashY + 0.018, opts.dashZ - 0.018);
  face.rotation.x = -Math.PI / 2 + 0.68;
  forkGroup.add(face);

  // Swept handlebars
  forkGroup.add(
    buildCurvedTube(
      [
        [-gx, gy, gz],
        [-gx * 0.56, gy + 0.06, gz + 0.09],
        [0, gy + 0.04, gz + 0.1],
        [gx * 0.56, gy + 0.06, gz + 0.09],
        [gx, gy, gz],
      ],
      opts.classic ? 0.024 : 0.022,
      opts.barMat,
      12,
      8,
    ),
  );

  for (const sx of [-1, 1]) {
    const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.11, 6, 8), MAT.tire);
    grip.rotation.z = Math.PI / 2;
    grip.position.set(sx * gx, gy, gz);
    forkGroup.add(grip);

    const endCap = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), opts.glowMat);
    endCap.position.set(sx * (gx + 0.068), gy, gz);
    forkGroup.add(endCap);

    // Brake/clutch lever
    forkGroup.add(
      buildCurvedTube(
        [
          [sx * (gx - 0.09), gy + 0.02, gz + 0.04],
          [sx * (gx + 0.02), gy + 0.01, gz + 0.06],
        ],
        0.009,
        MAT.chrome,
        6,
        6,
      ),
    );

    // Oval mirrors
    forkGroup.add(
      buildCurvedTube(
        [
          [sx * (gx - 0.1), gy + 0.04, gz + 0.04],
          [sx * (gx - 0.03), gy + 0.19, gz + 0.03],
        ],
        0.011,
        MAT.chrome,
        6,
        6,
      ),
    );
    const mirror = new THREE.Mesh(
      new THREE.SphereGeometry(opts.classic ? 0.048 : 0.045, 10, 8),
      opts.mirrorMat,
    );
    mirror.scale.set(opts.classic ? 1.0 : 1.32, opts.classic ? 1.0 : 0.68, 0.3);
    mirror.position.set(sx * (gx - 0.02), gy + 0.21, gz + 0.03);
    forkGroup.add(mirror);
  }
}
