import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  bakeSdfGeometry,
  sdCapsule,
  sdSphere,
  smin,
  sSub,
} from '../../src/renderer3d/sdf/sdfMesher';

describe('SDF Marching Cubes smooth-blending engine', () => {
  it('generates welded outward-facing CCW mesh with analytic normals and Cavity AO', () => {
    const geo = bakeSdfGeometry('test_unit_sphere', {
      bounds: [-1.25, -1.25, -1.25, 1.25, 1.25, 1.25],
      resolution: [18, 18, 18],
      sdf: (x, y, z) => sdSphere(x, y, z, 0, 0, 0, 0.85),
      uvMode: 'spherical',
      smoothPasses: 1,
    });

    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const norm = geo.getAttribute('normal') as THREE.BufferAttribute;
    const color = geo.getAttribute('color') as THREE.BufferAttribute;
    const idx = geo.getIndex();

    expect(pos.count).toBeGreaterThan(200);
    expect(idx).not.toBeNull();
    expect(idx!.count).toBeGreaterThan(600);

    // Check zero NaNs, radial normal alignment, and AO range
    for (let i = 0; i < pos.count; i += 1) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const pz = pos.getZ(i);
      const nx = norm.getX(i);
      const ny = norm.getY(i);
      const nz = norm.getZ(i);
      expect(Number.isFinite(px) && Number.isFinite(py) && Number.isFinite(pz)).toBe(true);
      expect(Number.isFinite(nx) && Number.isFinite(ny) && Number.isFinite(nz)).toBe(true);

      const pLen = Math.hypot(px, py, pz);
      expect(pLen).toBeGreaterThan(0.8);
      expect(pLen).toBeLessThan(0.9);
      const dot = (px * nx + py * ny + pz * nz) / pLen;
      expect(dot).toBeGreaterThan(0.96);

      const ao = color.getX(i);
      expect(ao).toBeGreaterThanOrEqual(0.35);
      expect(ao).toBeLessThanOrEqual(1.0);
    }

    // Check outward CCW winding on every emitted triangle!
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    const ab = new THREE.Vector3();
    const ac = new THREE.Vector3();
    const faceN = new THREE.Vector3();
    const vn = new THREE.Vector3();
    let outwardCount = 0;
    const totalTris = idx!.count / 3;

    for (let t = 0; t < idx!.count; t += 3) {
      const i0 = idx!.getX(t);
      const i1 = idx!.getX(t + 1);
      const i2 = idx!.getX(t + 2);
      a.fromBufferAttribute(pos, i0);
      b.fromBufferAttribute(pos, i1);
      c.fromBufferAttribute(pos, i2);
      ab.subVectors(b, a);
      ac.subVectors(c, a);
      faceN.crossVectors(ab, ac);
      vn.fromBufferAttribute(norm, i0);
      if (faceN.dot(vn) > 0) outwardCount += 1;
    }

    expect(outwardCount / totalTris).toBeGreaterThan(0.99);
  });

  it('supports smooth union (smin) and smooth subtraction (sSub) crevices with AO darkening', () => {
    const geo = bakeSdfGeometry('test_smin_sub', {
      bounds: [-1.2, -1.2, -1.2, 1.2, 1.2, 1.2],
      resolution: [20, 20, 20],
      sdf: (x, y, z) => {
        const body = sdSphere(x, y, z, 0, 0, 0, 0.7);
        const fin = sdCapsule(x, y, z, 0, 0.2, -0.2, 0, 0.75, -0.55, 0.16);
        const union = smin(body, fin, 0.14);
        const notch = sdSphere(x, y, z, 0, 0.05, 0.72, 0.28);
        return sSub(union, notch, 0.06);
      },
      uvMode: 'cylindrical',
      smoothPasses: 1,
    });

    const color = geo.getAttribute('color') as THREE.BufferAttribute;
    let minAo = 1;
    let maxAo = 0;
    for (let i = 0; i < color.count; i += 1) {
      const ao = color.getX(i);
      if (ao < minAo) minAo = ao;
      if (ao > maxAo) maxAo = ao;
    }
    // Carved cavity should be noticeably darker than exposed outer crown!
    expect(maxAo - minAo).toBeGreaterThan(0.08);
    expect(geo.userData['shared']).toBe(true);
  });
});
