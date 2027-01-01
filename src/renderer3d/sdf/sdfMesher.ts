import * as THREE from 'three';
import { edgeTable, triTable } from 'three/examples/jsm/objects/MarchingCubes.js';

export type SdfFn = (x: number, y: number, z: number) => number;
export type SdfColorFn = (x: number, y: number, z: number) => [number, number, number];
export type SdfUvMode = 'side' | 'cylindrical' | 'spherical';

export interface SdfBakeOptions {
  /** [minX, minY, minZ, maxX, maxY, maxZ] */
  bounds: [number, number, number, number, number, number];
  /** Grid samples along [X, Y, Z] */
  resolution: [number, number, number];
  sdf: SdfFn;
  uvMode: SdfUvMode;
  /** Optional vertex color tint (multiplied with baked 3D SDF Cavity AO) */
  colorFn?: SdfColorFn;
  /** Optional Laplacian smooth passes before Newton projection onto zero isosurface */
  smoothPasses?: number;
  /** Cavity AO max ray distance in world units (default 0.085) */
  aoRadius?: number;
  /** Minimum AO darkening floor (default 0.44) */
  aoFloor?: number;
}

const sdfGeoCache = new Map<string, THREE.BufferGeometry>();

// ---------------------------------------------------------------------------
// SDF Primitives & Smooth Blending Operators (Polynomial smin / smax / sSub)
// ---------------------------------------------------------------------------

export function sdSphere(
  x: number,
  y: number,
  z: number,
  cx: number,
  cy: number,
  cz: number,
  r: number,
): number {
  const dx = x - cx;
  const dy = y - cy;
  const dz = z - cz;
  return Math.sqrt(dx * dx + dy * dy + dz * dz) - r;
}

export function sdEllipsoid(
  x: number,
  y: number,
  z: number,
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  ry: number,
  rz: number,
): number {
  const px = (x - cx) / rx;
  const py = (y - cy) / ry;
  const pz = (z - cz) / rz;
  const k0 = Math.sqrt(px * px + py * py + pz * pz);
  if (k0 < 1e-6) return -Math.min(rx, ry, rz);
  const qx = px / rx;
  const qy = py / ry;
  const qz = pz / rz;
  const k1 = Math.sqrt(qx * qx + qy * qy + qz * qz);
  return (k0 * (k0 - 1.0)) / Math.max(1e-6, k1);
}

export function sdCapsule(
  x: number,
  y: number,
  z: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  r: number,
): number {
  const pax = x - ax;
  const pay = y - ay;
  const paz = z - az;
  const bax = bx - ax;
  const bay = by - ay;
  const baz = bz - az;
  const baLenSq = bax * bax + bay * bay + baz * baz;
  const h = baLenSq > 1e-8
    ? Math.max(0, Math.min(1, (pax * bax + pay * bay + paz * baz) / baLenSq))
    : 0;
  const dx = pax - bax * h;
  const dy = pay - bay * h;
  const dz = paz - baz * h;
  return Math.sqrt(dx * dx + dy * dy + dz * dz) - r;
}

export function sdRoundCone(
  x: number,
  y: number,
  z: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  r1: number,
  r2: number,
): number {
  const bax = bx - ax;
  const bay = by - ay;
  const baz = bz - az;
  const l2 = bax * bax + bay * bay + baz * baz;
  if (l2 < 1e-8) return sdSphere(x, y, z, ax, ay, az, Math.max(r1, r2));
  const rr = r1 - r2;
  const a2 = l2 - rr * rr;
  const il2 = 1.0 / l2;

  const pax = x - ax;
  const pay = y - ay;
  const paz = z - az;
  const dotPB = pax * bax + pay * bay + paz * baz;
  const zc = dotPB - l2;

  const rx = pax * l2 - bax * dotPB;
  const ry = pay * l2 - bay * dotPB;
  const rz = paz * l2 - baz * dotPB;
  const x2 = rx * rx + ry * ry + rz * rz;
  const y2 = dotPB * dotPB * l2;
  const z2 = zc * zc * l2;

  const k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(zc) * a2 * z2 > k) {
    return Math.sqrt(x2 + z2) * il2 - r2;
  }
  if (Math.sign(dotPB) * a2 * y2 < k) {
    return Math.sqrt(x2 + y2) * il2 - r1;
  }
  return (Math.sqrt(Math.max(0, x2 * a2 * il2)) + dotPB * rr) * il2 - r1;
}

export function sdRoundBox(
  x: number,
  y: number,
  z: number,
  cx: number,
  cy: number,
  cz: number,
  hx: number,
  hy: number,
  hz: number,
  r: number,
): number {
  const qx = Math.abs(x - cx) - hx + r;
  const qy = Math.abs(y - cy) - hy + r;
  const qz = Math.abs(z - cz) - hz + r;
  const ox = Math.max(qx, 0);
  const oy = Math.max(qy, 0);
  const oz = Math.max(qz, 0);
  const out = Math.sqrt(ox * ox + oy * oy + oz * oz);
  const inside = Math.min(Math.max(qx, Math.max(qy, qz)), 0);
  return out + inside - r;
}

export function sdTorus(
  x: number,
  y: number,
  z: number,
  cx: number,
  cy: number,
  cz: number,
  majorR: number,
  minorR: number,
  axis: 'x' | 'y' | 'z' = 'y',
): number {
  const px = x - cx;
  const py = y - cy;
  const pz = z - cz;
  let q1 = 0;
  let q2 = 0;
  if (axis === 'y') {
    q1 = Math.sqrt(px * px + pz * pz) - majorR;
    q2 = py;
  } else if (axis === 'x') {
    q1 = Math.sqrt(py * py + pz * pz) - majorR;
    q2 = px;
  } else {
    q1 = Math.sqrt(px * px + py * py) - majorR;
    q2 = pz;
  }
  return Math.sqrt(q1 * q1 + q2 * q2) - minorR;
}

/** Polynomial smooth union */
export function smin(a: number, b: number, k: number): number {
  if (k <= 0) return a < b ? a : b;
  const h = Math.max(k - Math.abs(a - b), 0.0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

/** Polynomial smooth intersection */
export function smax(a: number, b: number, k: number): number {
  return -smin(-a, -b, k);
}

/** Polynomial smooth subtraction (carve `cut` out of `base`) */
export function sSub(base: number, cut: number, k: number): number {
  return smax(base, -cut, k);
}

/** Rotate point (x, y, z) around pivot (cy, cz) in YZ plane by angle radians */
export function rotX(y: number, z: number, cy: number, cz: number, angle: number): [number, number] {
  const dy = y - cy;
  const dz = z - cz;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [cy + dy * c - dz * s, cz + dy * s + dz * c];
}

// ---------------------------------------------------------------------------
// Marching Cubes Extractor + Analytic Normals + Laplacian/Newton + Cavity AO
// ---------------------------------------------------------------------------

const CORNER_OFFSETS: readonly [number, number, number][] = [
  [0, 0, 0], // 0: q0
  [1, 0, 0], // 1: q1
  [1, 1, 0], // 2: q3
  [0, 1, 0], // 3: q2
  [0, 0, 1], // 4: q4
  [1, 0, 1], // 5: q5
  [1, 1, 1], // 6: q7
  [0, 1, 1], // 7: q6
];

const EDGE_CORNERS: readonly [number, number][] = [
  [0, 1], // 0
  [1, 2], // 1
  [3, 2], // 2
  [0, 3], // 3
  [4, 5], // 4
  [5, 6], // 5
  [7, 6], // 6
  [4, 7], // 7
  [0, 4], // 8
  [1, 5], // 9
  [2, 6], // 10
  [3, 7], // 11
];

function evalGradient(
  sdf: SdfFn,
  x: number,
  y: number,
  z: number,
  eps: number,
): [number, number, number] {
  const gx = sdf(x + eps, y, z) - sdf(x - eps, y, z);
  const gy = sdf(x, y + eps, z) - sdf(x, y - eps, z);
  const gz = sdf(x, y, z + eps) - sdf(x, y, z - eps);
  const len = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
  return [gx / len, gy / len, gz / len];
}

/**
 * Bake an SDF function into a smooth, indexed, welded Three.js BufferGeometry
 * with analytic gradient normals, baked 3D Cavity AO vertex colors, and clean UVs.
 * Cached permanently by `cacheKey` with `userData['shared'] = true`.
 */
export function bakeSdfGeometry(
  cacheKey: string,
  opts: SdfBakeOptions,
): THREE.BufferGeometry {
  const cached = sdfGeoCache.get(cacheKey);
  if (cached) return cached;

  const [minX, minY, minZ, maxX, maxY, maxZ] = opts.bounds;
  const [nx, ny, nz] = opts.resolution;
  const dx = (maxX - minX) / (nx - 1);
  const dy = (maxY - minY) / (ny - 1);
  const dz = (maxZ - minZ) / (nz - 1);
  const strideY = nx;
  const strideZ = nx * ny;
  const sdf = opts.sdf;

  // 1. Sample 3D SDF scalar field
  const field = new Float32Array(nx * ny * nz);
  for (let iz = 0; iz < nz; iz += 1) {
    const z = minZ + iz * dz;
    const zOff = iz * strideZ;
    for (let iy = 0; iy < ny; iy += 1) {
      const y = minY + iy * dy;
      const rowOff = zOff + iy * strideY;
      for (let ix = 0; ix < nx; ix += 1) {
        const x = minX + ix * dx;
        field[rowOff + ix] = sdf(x, y, z);
      }
    }
  }

  // 2. Welded Marching Cubes extraction (bit=1 for d > 0 => outward CCW winding!)
  const vertexMap = new Map<number, number>();
  const positions: number[] = [];
  const indices: number[] = [];
  const cellVerts = new Int32Array(12);
  const cornerVal = new Float32Array(8);
  const edgeBase = nx * ny * nz;

  const getOrEmitEdge = (ix: number, iy: number, iz: number, edge: number): number => {
    const [ca, cb] = EDGE_CORNERS[edge]!;
    const oa = CORNER_OFFSETS[ca]!;
    const ob = CORNER_OFFSETS[cb]!;
    const ax = ix + oa[0];
    const ay = iy + oa[1];
    const az = iz + oa[2];
    const bx = ix + ob[0];
    const by = iy + ob[1];
    const bz = iz + ob[2];

    const iA = az * strideZ + ay * strideY + ax;
    const iB = bz * strideZ + by * strideY + bx;
    // Canonical axis-aligned edge key for exact welding across neighboring cells
    const minIdx = iA < iB ? iA : iB;
    const axis = ax !== bx ? 0 : ay !== by ? 1 : 2;
    const key = minIdx + axis * edgeBase;

    const existing = vertexMap.get(key);
    if (existing !== undefined) return existing;

    const va = field[iA]!;
    const vb = field[iB]!;
    const denom = vb - va;
    const t = Math.abs(denom) > 1e-7 ? Math.max(0, Math.min(1, -va / denom)) : 0.5;

    const px = minX + (ax + (bx - ax) * t) * dx;
    const py = minY + (ay + (by - ay) * t) * dy;
    const pz = minZ + (az + (bz - az) * t) * dz;

    const vIdx = positions.length / 3;
    positions.push(px, py, pz);
    vertexMap.set(key, vIdx);
    return vIdx;
  };

  for (let iz = 0; iz < nz - 1; iz += 1) {
    const zOff = iz * strideZ;
    for (let iy = 0; iy < ny - 1; iy += 1) {
      const yOff = zOff + iy * strideY;
      for (let ix = 0; ix < nx - 1; ix += 1) {
        const q0 = yOff + ix;
        const v0 = field[q0]!;
        const v1 = field[q0 + 1]!;
        const v3 = field[q0 + strideY]!;
        const v2 = field[q0 + strideY + 1]!;
        const v4 = field[q0 + strideZ]!;
        const v5 = field[q0 + strideZ + 1]!;
        const v7 = field[q0 + strideZ + strideY]!;
        const v6 = field[q0 + strideZ + strideY + 1]!;

        cornerVal[0] = v0;
        cornerVal[1] = v1;
        cornerVal[2] = v2;
        cornerVal[3] = v3;
        cornerVal[4] = v4;
        cornerVal[5] = v5;
        cornerVal[6] = v6;
        cornerVal[7] = v7;

        // Setting bit = 1 when d > 0 (outside) makes Three.js triTable emit outward CCW triangles!
        const cubeIndex =
          (v0 > 0 ? 1 : 0) |
          (v1 > 0 ? 2 : 0) |
          (v2 > 0 ? 4 : 0) |
          (v3 > 0 ? 8 : 0) |
          (v4 > 0 ? 16 : 0) |
          (v5 > 0 ? 32 : 0) |
          (v6 > 0 ? 64 : 0) |
          (v7 > 0 ? 128 : 0);

        const bits = edgeTable[cubeIndex] ?? 0;
        if (bits === 0) continue;

        for (let e = 0; e < 12; e += 1) {
          if (bits & (1 << e)) {
            cellVerts[e] = getOrEmitEdge(ix, iy, iz, e);
          }
        }

        const triOff = cubeIndex << 4;
        for (let i = 0; i < 16; i += 3) {
          const e0 = triTable[triOff + i]!;
          if (e0 === -1) break;
          const e1 = triTable[triOff + i + 1]!;
          const e2 = triTable[triOff + i + 2]!;
          indices.push(cellVerts[e0]!, cellVerts[e1]!, cellVerts[e2]!);
        }
      }
    }
  }

  const vCount = positions.length / 3;
  const posArr = new Float32Array(positions);
  const eps = Math.min(dx, dy, dz) * 0.25;

  // 3. Light Laplacian vertex relaxation + 1-step Newton projection onto exact SDF surface
  const smoothPasses = opts.smoothPasses ?? 1;
  if (smoothPasses > 0 && vCount > 0) {
    const accum = new Float32Array(vCount * 3);
    const counts = new Uint16Array(vCount);
    const lambda = 0.28;

    for (let pass = 0; pass < smoothPasses; pass += 1) {
      accum.fill(0);
      counts.fill(0);
      for (let i = 0; i < indices.length; i += 3) {
        const a = indices[i]!;
        const b = indices[i + 1]!;
        const c = indices[i + 2]!;
        const pairs: [number, number][] = [
          [a, b],
          [b, c],
          [c, a],
        ];
        for (const [u, v] of pairs) {
          accum[u * 3] = (accum[u * 3] ?? 0) + (posArr[v * 3] ?? 0);
          accum[u * 3 + 1] = (accum[u * 3 + 1] ?? 0) + (posArr[v * 3 + 1] ?? 0);
          accum[u * 3 + 2] = (accum[u * 3 + 2] ?? 0) + (posArr[v * 3 + 2] ?? 0);
          counts[u] = (counts[u] ?? 0) + 1;

          accum[v * 3] = (accum[v * 3] ?? 0) + (posArr[u * 3] ?? 0);
          accum[v * 3 + 1] = (accum[v * 3 + 1] ?? 0) + (posArr[u * 3 + 1] ?? 0);
          accum[v * 3 + 2] = (accum[v * 3 + 2] ?? 0) + (posArr[u * 3 + 2] ?? 0);
          counts[v] = (counts[v] ?? 0) + 1;
        }
      }
      for (let v = 0; v < vCount; v += 1) {
        const cnt = counts[v]!;
        if (cnt === 0) continue;
        const px = posArr[v * 3]!;
        const py = posArr[v * 3 + 1]!;
        const pz = posArr[v * 3 + 2]!;
        let sx = px + (accum[v * 3]! / cnt - px) * lambda;
        let sy = py + (accum[v * 3 + 1]! / cnt - py) * lambda;
        let sz = pz + (accum[v * 3 + 2]! / cnt - pz) * lambda;

        // Newton project back onto exact zero isosurface!
        const d = sdf(sx, sy, sz);
        const [gx, gy, gz] = evalGradient(sdf, sx, sy, sz, eps);
        sx -= d * gx;
        sy -= d * gy;
        sz -= d * gz;
        posArr[v * 3] = sx;
        posArr[v * 3 + 1] = sy;
        posArr[v * 3 + 2] = sz;
      }
    }
  }

  // 4. Compute exact analytic SDF normals, baked 3D Cavity AO vertex colors & clean UVs
  const normals = new Float32Array(vCount * 3);
  const colors = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);

  let bMinY = Infinity;
  let bMaxY = -Infinity;
  let bMinZ = Infinity;
  let bMaxZ = -Infinity;
  let sumX = 0;
  let sumY = 0;
  let sumZ = 0;
  for (let v = 0; v < vCount; v += 1) {
    const px = posArr[v * 3]!;
    const py = posArr[v * 3 + 1]!;
    const pz = posArr[v * 3 + 2]!;
    sumX += px;
    sumY += py;
    sumZ += pz;
    if (py < bMinY) bMinY = py;
    if (py > bMaxY) bMaxY = py;
    if (pz < bMinZ) bMinZ = pz;
    if (pz > bMaxZ) bMaxZ = pz;
  }
  const cx = vCount > 0 ? sumX / vCount : 0;
  const cy = vCount > 0 ? sumY / vCount : 0;
  const cz = vCount > 0 ? sumZ / vCount : 0;
  const spanY = Math.max(0.001, bMaxY - bMinY);
  const spanZ = Math.max(0.001, bMaxZ - bMinZ);

  const aoRadius = opts.aoRadius ?? Math.max(dx, dy, dz) * 2.1;
  const aoFloor = opts.aoFloor ?? 0.44;
  const stepFactors = [0.28, 0.54, 0.78, 1.0];

  for (let v = 0; v < vCount; v += 1) {
    const px = posArr[v * 3]!;
    const py = posArr[v * 3 + 1]!;
    const pz = posArr[v * 3 + 2]!;
    const [nxv, nyv, nzv] = evalGradient(sdf, px, py, pz, eps);
    normals[v * 3] = nxv;
    normals[v * 3 + 1] = nyv;
    normals[v * 3 + 2] = nzv;

    // 4-tap SDF Ambient Occlusion along surface normal (deepens visor/fairing crevices!)
    let occ = 0;
    let sca = 1.0;
    for (let s = 0; s < 4; s += 1) {
      const h = aoRadius * stepFactors[s]!;
      const d = sdf(px + nxv * h, py + nyv * h, pz + nzv * h);
      occ += Math.max(0, h - d) * sca;
      sca *= 0.58;
    }
    const ao = Math.max(aoFloor, Math.min(1.0, 1.0 - (occ / aoRadius) * 1.15));

    if (opts.colorFn) {
      const [cr, cg, cb] = opts.colorFn(px, py, pz);
      colors[v * 3] = cr * ao;
      colors[v * 3 + 1] = cg * ao;
      colors[v * 3 + 2] = cb * ao;
    } else {
      colors[v * 3] = ao;
      colors[v * 3 + 1] = ao;
      colors[v * 3 + 2] = ao;
    }

    if (opts.uvMode === 'side') {
      uvs[v * 2] = (pz - bMinZ) / spanZ;
      uvs[v * 2 + 1] = (py - bMinY) / spanY;
    } else if (opts.uvMode === 'cylindrical') {
      // u = 0.25 front (+Z), u = 0.75 back (-Z), hidden seam at -X
      let u = (Math.atan2(px - cx, pz - cz) + Math.PI * 0.5) / (Math.PI * 2);
      u = u - Math.floor(u);
      uvs[v * 2] = u;
      uvs[v * 2 + 1] = (py - bMinY) / spanY;
    } else {
      // spherical: matches Three.js SphereGeometry UV layout (u=0.25 front +Z, u=0.75 back -Z)
      const dxC = px - cx;
      const dyC = py - cy;
      const dzC = pz - cz;
      const rLen = Math.sqrt(dxC * dxC + dyC * dyC + dzC * dzC) || 1;
      let u = Math.atan2(dzC, -dxC) / (Math.PI * 2);
      u = u - Math.floor(u);
      const vv = 1.0 - Math.acos(Math.max(-1, Math.min(1, dyC / rLen))) / Math.PI;
      uvs[v * 2] = u;
      uvs[v * 2 + 1] = vv;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  geo.userData['shared'] = true;

  sdfGeoCache.set(cacheKey, geo);
  return geo;
}
