import * as THREE from 'three';

/**
 * Parametric cross-section station for CAD-grade multi-station lofted surfaces.
 * Uses explicit non-shared seam columns (u = 0 and u = 1) with averaged seam normals
 * so automotive fairings, helmets, and wearpacks stay silky-smooth with ZERO UV stretching.
 */
export interface LoftStation {
  /** Coordinate along the loft axis (Z when axis='z', Y when axis='y'). */
  z: number;
  /** Cross-section center X offset. */
  cx: number;
  /** Cross-section center perpendicular offset (Y when axis='z', Z when axis='y'). */
  cy: number;
  /** Half-width along X. */
  rx: number;
  /** Half-height/depth along perpendicular axis. */
  ry: number;
  /** Optional width multiplier for the top/front half (sin >= 0). Default 1. */
  topPinch?: number;
  /** Optional width multiplier for the bottom/back half (sin < 0). Default 1. */
  botPinch?: number;
  /** Superellipse exponent (2 = smooth ellipse, >2 = crisper automotive bevel). Default 2. */
  superExp?: number;
  /** Optional vertical squash/stretch multiplier for the bottom/back half (sin < 0). Default 1. */
  botFlat?: number;
}

export interface LoftSurfaceOptions {
  stations: LoftStation[];
  /** Number of longitudinal rings emitted after Catmull-Rom interpolation. */
  rings: number;
  /** Number of radial segments around each ring (emits radialSegs + 1 columns). */
  radialSegs: number;
  /** Loft progression axis. Default 'z'. */
  axis?: 'z' | 'y';
  /** UV projection mode. 'wrap' uses [0..1] around circumference; 'side' projects bounding (Z, Y). */
  uvMode?: 'wrap' | 'side';
  /** Close the start station with an outward cap. Default true. */
  capStart?: boolean;
  /** Close the end station with an outward cap. Default true. */
  capEnd?: boolean;
  /** Optional UV tile repeat (U, V). Default [1, 1]. */
  uvScale?: [number, number];
  /** Optional cache key to reuse geometry with userData.shared = true. */
  cacheKey?: string;
}

const loftCache = new Map<string, THREE.BufferGeometry>();

function signedPow(v: number, exp: number): number {
  const s = v < 0 ? -1 : 1;
  return s * Math.pow(Math.abs(v), exp);
}

interface InterpStation {
  z: number;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  topPinch: number;
  botPinch: number;
  superExp: number;
  botFlat: number;
}

function resampleStations(stations: LoftStation[], rings: number): InterpStation[] {
  if (stations.length < 2) {
    throw new Error('buildLoftedSurface requires at least 2 stations');
  }
  const safeRings = Math.max(2, rings);

  // Use 2D interpolation along parameter u ∈ [0,1] across control stations
  const zVals = stations.map((s) => s.z);
  const cxVals = stations.map((s) => s.cx);
  const cyVals = stations.map((s) => s.cy);
  const rxVals = stations.map((s) => s.rx);
  const ryVals = stations.map((s) => s.ry);
  const tpVals = stations.map((s) => s.topPinch ?? 1);
  const bpVals = stations.map((s) => s.botPinch ?? 1);
  const seVals = stations.map((s) => s.superExp ?? 2);
  const bfVals = stations.map((s) => s.botFlat ?? 1);

  const sampleLinearOrSmooth = (arr: number[], t: number): number => {
    const n = arr.length;
    if (n === 2) return THREE.MathUtils.lerp(arr[0]!, arr[1]!, t);
    const f = t * (n - 1);
    const i1 = Math.min(n - 2, Math.max(0, Math.floor(f)));
    const localT = f - i1;
    const i0 = Math.max(0, i1 - 1);
    const i2 = i1 + 1;
    const i3 = Math.min(n - 1, i1 + 2);
    // Catmull-Rom 1D spline
    const p0 = arr[i0]!;
    const p1 = arr[i1]!;
    const p2 = arr[i2]!;
    const p3 = arr[i3]!;
    const t2 = localT * localT;
    const t3 = t2 * localT;
    return (
      0.5 *
      (2 * p1 +
        (-p0 + p2) * localT +
        (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
        (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
    );
  };

  const out: InterpStation[] = [];
  for (let i = 0; i <= safeRings; i += 1) {
    const t = i / safeRings;
    out.push({
      z: sampleLinearOrSmooth(zVals, t),
      cx: sampleLinearOrSmooth(cxVals, t),
      cy: sampleLinearOrSmooth(cyVals, t),
      rx: Math.max(0.002, sampleLinearOrSmooth(rxVals, t)),
      ry: Math.max(0.002, sampleLinearOrSmooth(ryVals, t)),
      topPinch: Math.max(0.25, sampleLinearOrSmooth(tpVals, t)),
      botPinch: Math.max(0.25, sampleLinearOrSmooth(bpVals, t)),
      superExp: Math.max(1.2, Math.min(4.5, sampleLinearOrSmooth(seVals, t))),
      botFlat: Math.max(0.3, Math.min(1.5, sampleLinearOrSmooth(bfVals, t))),
    });
  }
  return out;
}

/**
 * Ensures triangles wind outward CCW relative to each station's ring center.
 */
function ensureOutwardWinding(
  positions: number[],
  indices: number[],
  ringCenters: THREE.Vector3[],
  cols: number,
  ringCount: number,
): void {
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const fn = new THREE.Vector3();
  const rad = new THREE.Vector3();

  let score = 0;
  for (let t = 0; t < indices.length; t += 3) {
    const i0 = indices[t]!;
    const i1 = indices[t + 1]!;
    const i2 = indices[t + 2]!;
    a.set(positions[i0 * 3]!, positions[i0 * 3 + 1]!, positions[i0 * 3 + 2]!);
    b.set(positions[i1 * 3]!, positions[i1 * 3 + 1]!, positions[i1 * 3 + 2]!);
    c.set(positions[i2 * 3]!, positions[i2 * 3 + 1]!, positions[i2 * 3 + 2]!);
    ab.subVectors(b, a);
    ac.subVectors(c, a);
    fn.crossVectors(ab, ac);
    const ringIdx = Math.min(ringCount - 1, Math.floor(i0 / cols));
    const center = ringCenters[ringIdx]!;
    rad.copy(a).add(b).add(c).multiplyScalar(1 / 3).sub(center);
    if (fn.dot(rad) >= 0) score += 1;
    else score -= 1;
  }

  if (score < 0) {
    for (let t = 0; t < indices.length; t += 3) {
      const tmp = indices[t + 1]!;
      indices[t + 1] = indices[t + 2]!;
      indices[t + 2] = tmp;
    }
  }
}

/**
 * Build a smooth CAD-grade multi-station lofted surface BufferGeometry.
 * - Clean quad-flow wireframe topology
 * - Separate u=0 and u=1 seam vertices (zero texture barcode stretch)
 * - Averaged normals across the seam (zero visible lighting crease)
 * - Verified outward CCW winding on body & caps
 */
export function buildLoftedSurface(opts: LoftSurfaceOptions): THREE.BufferGeometry {
  if (opts.cacheKey) {
    const cached = loftCache.get(opts.cacheKey);
    if (cached) return cached;
  }

  const axis = opts.axis ?? 'z';
  const uvMode = opts.uvMode ?? 'wrap';
  const capStart = opts.capStart ?? true;
  const capEnd = opts.capEnd ?? true;
  const [uvScaleU, uvScaleV] = opts.uvScale ?? [1, 1];
  const radialSegs = Math.max(8, opts.radialSegs);
  const cols = radialSegs + 1;

  const samples = resampleStations(opts.stations, opts.rings);
  const ringCount = samples.length;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const ringCenters: THREE.Vector3[] = [];

  for (let i = 0; i < ringCount; i += 1) {
    const s = samples[i]!;
    const pExp = 2 / s.superExp;
    if (axis === 'y') {
      ringCenters.push(new THREE.Vector3(s.cx, s.z, s.cy));
    } else {
      ringCenters.push(new THREE.Vector3(s.cx, s.cy, s.z));
    }

    for (let j = 0; j <= radialSegs; j += 1) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      // theta=0 -> (-rx, 0) [-X seam]
      // theta=PI/2 -> (0, +ry) [+Y top for axis='z', +Z front for axis='y']
      // theta=PI -> (+rx, 0) [+X side]
      // theta=3PI/2 -> (0, -ry) [-Y bot for axis='z', -Z back for axis='y']
      const rawX = -Math.cos(theta);
      const rawP = Math.sin(theta);
      const pinch = rawP >= 0
        ? THREE.MathUtils.lerp(1, s.topPinch, Math.abs(rawP))
        : THREE.MathUtils.lerp(1, s.botPinch, Math.abs(rawP));
      const flat = rawP < 0 ? s.botFlat : 1;

      const lx = s.cx + signedPow(rawX, pExp) * s.rx * pinch;
      const lp = s.cy + signedPow(rawP, pExp) * s.ry * flat;

      if (axis === 'y') {
        positions.push(lx, s.z, lp);
      } else {
        positions.push(lx, lp, s.z);
      }
      uvs.push(u * uvScaleU, (i / (ringCount - 1)) * uvScaleV);
    }
  }

  // Body quad strip
  for (let i = 0; i < ringCount - 1; i += 1) {
    for (let j = 0; j < radialSegs; j += 1) {
      const a = i * cols + j;
      const b = a + 1;
      const c = (i + 1) * cols + j;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  ensureOutwardWinding(positions, indices, ringCenters, cols, ringCount);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // Average seam normals between column j=0 and column j=radialSegs on every ring
  const normAttr = geo.getAttribute('normal') as THREE.BufferAttribute;
  for (let i = 0; i < ringCount; i += 1) {
    const i0 = i * cols;
    const i1 = i * cols + radialSegs;
    const nx = normAttr.getX(i0) + normAttr.getX(i1);
    const ny = normAttr.getY(i0) + normAttr.getY(i1);
    const nz = normAttr.getZ(i0) + normAttr.getZ(i1);
    const len = Math.hypot(nx, ny, nz) || 1;
    normAttr.setXYZ(i0, nx / len, ny / len, nz / len);
    normAttr.setXYZ(i1, nx / len, ny / len, nz / len);
  }
  normAttr.needsUpdate = true;

  // Apply normalized bounding-box side-projected UVs if requested
  if (uvMode === 'side') {
    geo.computeBoundingBox();
    const bb = geo.boundingBox;
    const uvAttr = geo.getAttribute('uv') as THREE.BufferAttribute;
    const posAttr = geo.getAttribute('position') as THREE.BufferAttribute;
    if (bb) {
      const spanZ = Math.max(0.001, bb.max.z - bb.min.z);
      const spanY = Math.max(0.001, bb.max.y - bb.min.y);
      for (let i = 0; i < posAttr.count; i += 1) {
        const u = ((posAttr.getZ(i) - bb.min.z) / spanZ) * uvScaleU;
        const v = ((posAttr.getY(i) - bb.min.y) / spanY) * uvScaleV;
        uvAttr.setXY(i, u, v);
      }
      uvAttr.needsUpdate = true;
    }
  } else if (axis === 'y') {
    // Flip V range proportionally to real Y height so textures match anatomical proportions
    geo.computeBoundingBox();
    const bb = geo.boundingBox;
    const uvAttr = geo.getAttribute('uv') as THREE.BufferAttribute;
    const posAttr = geo.getAttribute('position') as THREE.BufferAttribute;
    if (bb) {
      const spanY = Math.max(0.001, bb.max.y - bb.min.y);
      for (let i = 0; i < posAttr.count; i += 1) {
        const v = ((posAttr.getY(i) - bb.min.y) / spanY) * uvScaleV;
        uvAttr.setY(i, v);
      }
      uvAttr.needsUpdate = true;
    }
  }

  // Append clean separate-normal end caps so edges stay sharp & watertight
  if (capStart || capEnd) {
    const posFinal = Array.from((geo.getAttribute('position') as THREE.BufferAttribute).array);
    const normFinal = Array.from((geo.getAttribute('normal') as THREE.BufferAttribute).array);
    const uvFinal = Array.from((geo.getAttribute('uv') as THREE.BufferAttribute).array);
    const idxFinal = Array.from(geo.getIndex()!.array);

    const addCap = (ringIdx: number, isEnd: boolean) => {
      const center = ringCenters[ringIdx]!;
      const neighbor = ringCenters[isEnd ? ringIdx - 1 : ringIdx + 1]!;
      const outDir = center.clone().sub(neighbor).normalize();
      if (outDir.lengthSq() < 1e-5) {
        outDir.set(0, axis === 'y' ? (isEnd ? 1 : -1) : 0, axis === 'z' ? (isEnd ? 1 : -1) : 0);
      }

      const centerIdx = posFinal.length / 3;
      posFinal.push(center.x, center.y, center.z);
      normFinal.push(outDir.x, outDir.y, outDir.z);
      uvFinal.push(0.5, 0.5);

      const rimBase = posFinal.length / 3;
      for (let j = 0; j <= radialSegs; j += 1) {
        const src = ringIdx * cols + j;
        posFinal.push(
          positions[src * 3]!,
          positions[src * 3 + 1]!,
          positions[src * 3 + 2]!,
        );
        normFinal.push(outDir.x, outDir.y, outDir.z);
        const angle = (j / radialSegs) * Math.PI * 2;
        uvFinal.push(0.5 - Math.cos(angle) * 0.45, 0.5 + Math.sin(angle) * 0.45);
      }

      // Emit first cap triangle and check its winding against outDir
      const p0 = new THREE.Vector3(posFinal[rimBase * 3]!, posFinal[rimBase * 3 + 1]!, posFinal[rimBase * 3 + 2]!);
      const p1 = new THREE.Vector3(
        posFinal[(rimBase + 1) * 3]!,
        posFinal[(rimBase + 1) * 3 + 1]!,
        posFinal[(rimBase + 1) * 3 + 2]!,
      );
      const testCross = p0.clone().sub(center).cross(p1.clone().sub(center));
      const flip = testCross.dot(outDir) < 0;

      for (let j = 0; j < radialSegs; j += 1) {
        const r0 = rimBase + j;
        const r1 = rimBase + j + 1;
        if (flip) {
          idxFinal.push(centerIdx, r1, r0);
        } else {
          idxFinal.push(centerIdx, r0, r1);
        }
      }
    };

    if (capStart) addCap(0, false);
    if (capEnd) addCap(ringCount - 1, true);

    const capped = new THREE.BufferGeometry();
    capped.setAttribute('position', new THREE.Float32BufferAttribute(posFinal, 3));
    capped.setAttribute('normal', new THREE.Float32BufferAttribute(normFinal, 3));
    capped.setAttribute('uv', new THREE.Float32BufferAttribute(uvFinal, 2));
    capped.setIndex(idxFinal);
    if (opts.cacheKey) {
      capped.userData['shared'] = true;
      loftCache.set(opts.cacheKey, capped);
    }
    return capped;
  }

  if (opts.cacheKey) {
    geo.userData['shared'] = true;
    loftCache.set(opts.cacheKey, geo);
  }
  return geo;
}

/**
 * Closed double-sided curved motorcycle fender / rear tire hugger shell.
 * Hugs a wheel centered at (0, 0, 0) in the YZ plane, tapering smoothly from front to rear
 * with crowned arch cross-section and watertight outer/inner walls.
 */
export function buildCurvedFenderGeo(
  radius: number,
  arcSpan: number,
  widthFront: number,
  widthMid: number,
  widthRear: number,
  thickness: number,
  arcSegs = 20,
  crossSegs = 10,
  startAngleOffset = 0,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const cols = crossSegs + 1;
  const ringCount = arcSegs + 1;

  // Center arc around top (+Y, theta=0 -> y=R, z=0; +theta sweeps forward toward +Z)
  const aStart = -arcSpan * 0.5 + startAngleOffset;
  const aEnd = arcSpan * 0.5 + startAngleOffset;

  const evalHalfWidth = (t: number) => {
    // Quadratic taper through front (t=1), mid (t=0.5), rear (t=0)
    const w =
      (1 - t) * (1 - t) * widthRear +
      2 * (1 - t) * t * widthMid +
      t * t * widthFront;
    return Math.max(0.02, w * 0.5);
  };

  // Emit outer skin (0 .. ringCount*cols-1) then inner skin (offset)
  const sampleRing = (isOuter: boolean) => {
    for (let i = 0; i < ringCount; i += 1) {
      const t = i / arcSegs;
      const a = THREE.MathUtils.lerp(aStart, aEnd, t);
      const hw = evalHalfWidth(t);
      const sinA = Math.sin(a);
      const cosA = Math.cos(a);
      const crownDrop = 0.028 * (0.65 + 0.35 * Math.sin(t * Math.PI));

      for (let j = 0; j <= crossSegs; j += 1) {
        const u = j / crossSegs;
        const s = u * 2 - 1; // -1 .. +1 across width
        const x = s * hw;
        const arch = -crownDrop * s * s;
        const r = radius + arch + (isOuter ? thickness : 0);
        const y = r * cosA;
        const z = r * sinA;
        positions.push(x, y, z);
        uvs.push(t, u);
      }
    }
  };

  sampleRing(true);
  const innerOffset = ringCount * cols;
  sampleRing(false);

  // Outer surface faces radially outward
  for (let i = 0; i < arcSegs; i += 1) {
    for (let j = 0; j < crossSegs; j += 1) {
      const a = i * cols + j;
      const b = a + 1;
      const c = (i + 1) * cols + j;
      const d = c + 1;
      indices.push(a, d, b, a, c, d);
    }
  }

  // Inner surface faces radially inward
  for (let i = 0; i < arcSegs; i += 1) {
    for (let j = 0; j < crossSegs; j += 1) {
      const a = innerOffset + i * cols + j;
      const b = a + 1;
      const c = innerOffset + (i + 1) * cols + j;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  // Side walls (j = 0 and j = crossSegs)
  for (let i = 0; i < arcSegs; i += 1) {
    // Left wall (j=0, -X outward)
    const o0 = i * cols;
    const o1 = (i + 1) * cols;
    const n0 = innerOffset + o0;
    const n1 = innerOffset + o1;
    indices.push(o0, n0, o1, o1, n0, n1);

    // Right wall (j=crossSegs, +X outward)
    const ro0 = i * cols + crossSegs;
    const ro1 = (i + 1) * cols + crossSegs;
    const rn0 = innerOffset + ro0;
    const rn1 = innerOffset + ro1;
    indices.push(ro0, ro1, rn0, ro1, rn1, rn0);
  }

  // Rear edge (i = 0) and Front edge (i = arcSegs)
  for (let j = 0; j < crossSegs; j += 1) {
    const rO0 = j;
    const rO1 = j + 1;
    const rN0 = innerOffset + j;
    const rN1 = innerOffset + j + 1;
    indices.push(rO0, rO1, rN0, rO1, rN1, rN0);

    const fO0 = arcSegs * cols + j;
    const fO1 = fO0 + 1;
    const fN0 = innerOffset + fO0;
    const fN1 = innerOffset + fO1;
    indices.push(fO0, fN0, fO1, fO1, fN0, fN1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
