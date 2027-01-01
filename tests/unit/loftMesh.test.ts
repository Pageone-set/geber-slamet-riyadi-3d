import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildCurvedFenderGeo, buildLoftedSurface } from '../../src/renderer3d/loftMesh';

function verifyMeshIntegrity(geo: THREE.BufferGeometry): { outwardRatio: number } {
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const norm = geo.getAttribute('normal') as THREE.BufferAttribute;
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  const idx = geo.getIndex();

  expect(pos.count).toBeGreaterThan(20);
  expect(idx).not.toBeNull();
  expect(idx!.count).toBeGreaterThan(30);

  for (let i = 0; i < pos.count; i += 1) {
    expect(Number.isFinite(pos.getX(i))).toBe(true);
    expect(Number.isFinite(pos.getY(i))).toBe(true);
    expect(Number.isFinite(pos.getZ(i))).toBe(true);
    expect(Number.isFinite(norm.getX(i))).toBe(true);
    expect(Number.isFinite(norm.getY(i))).toBe(true);
    expect(Number.isFinite(norm.getZ(i))).toBe(true);
    const u = uv.getX(i);
    const v = uv.getY(i);
    expect(u).toBeGreaterThanOrEqual(-0.001);
    expect(u).toBeLessThanOrEqual(1.001);
    expect(v).toBeGreaterThanOrEqual(-0.001);
    expect(v).toBeLessThanOrEqual(1.001);
  }

  geo.computeBoundingBox();
  const size = new THREE.Vector3();
  geo.boundingBox!.getSize(size);
  expect(size.x).toBeGreaterThan(0.05);
  expect(size.y).toBeGreaterThan(0.05);
  expect(size.z).toBeGreaterThan(0.05);

  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const fn = new THREE.Vector3();
  const n0 = new THREE.Vector3();
  const n1 = new THREE.Vector3();
  const n2 = new THREE.Vector3();
  let outward = 0;
  const total = idx!.count / 3;

  for (let t = 0; t < idx!.count; t += 3) {
    const i0 = idx!.getX(t);
    const i1 = idx!.getX(t + 1);
    const i2 = idx!.getX(t + 2);
    // No UV seam jump triangles (|u1 - u0| < 0.5)
    expect(Math.abs(uv.getX(i1) - uv.getX(i0))).toBeLessThan(0.5);
    expect(Math.abs(uv.getX(i2) - uv.getX(i1))).toBeLessThan(0.5);
    expect(Math.abs(uv.getX(i0) - uv.getX(i2))).toBeLessThan(0.5);

    a.fromBufferAttribute(pos, i0);
    b.fromBufferAttribute(pos, i1);
    c.fromBufferAttribute(pos, i2);
    ab.subVectors(b, a);
    ac.subVectors(c, a);
    fn.crossVectors(ab, ac);
    n0.fromBufferAttribute(norm, i0);
    n1.fromBufferAttribute(norm, i1);
    n2.fromBufferAttribute(norm, i2);
    n0.add(n1).add(n2);
    if (fn.dot(n0) >= 0) outward += 1;
  }

  return { outwardRatio: outward / total };
}

describe('Parametric multi-station loftMesh engine', () => {
  it('builds longitudinal Z-loft with zero UV seam jumps and outward CCW winding', () => {
    const geo = buildLoftedSurface({
      axis: 'z',
      uvMode: 'wrap',
      rings: 18,
      radialSegs: 24,
      stations: [
        { z: -0.4, cx: 0, cy: 0.05, rx: 0.05, ry: 0.04, superExp: 2.2 },
        { z: -0.1, cx: 0, cy: 0.02, rx: 0.16, ry: 0.17, superExp: 2.4, topPinch: 0.85 },
        { z: 0.2, cx: 0, cy: -0.02, rx: 0.14, ry: 0.12, superExp: 2.1, botPinch: 0.72 },
      ],
    });
    const { outwardRatio } = verifyMeshIntegrity(geo);
    expect(outwardRatio).toBeGreaterThan(0.99);
  });

  it('builds vertical Y-loft torso with u=0.25 front (+Z) and u=0.75 back (-Z)', () => {
    const geo = buildLoftedSurface({
      axis: 'y',
      uvMode: 'wrap',
      rings: 16,
      radialSegs: 24,
      capStart: true,
      capEnd: true,
      stations: [
        { z: 0.0, cx: 0, cy: 0, rx: 0.135, ry: 0.095, superExp: 2.2 },
        { z: 0.26, cx: 0, cy: 0.01, rx: 0.165, ry: 0.115, superExp: 2.3 },
        { z: 0.48, cx: 0, cy: 0.01, rx: 0.2, ry: 0.12, superExp: 2.4 },
      ],
    });
    const { outwardRatio } = verifyMeshIntegrity(geo);
    expect(outwardRatio).toBeGreaterThan(0.99);

    // Check exact UV alignment on mid ring (i = 8 -> row of 25 cols)
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
    let foundFront = false;
    let foundBack = false;
    for (let i = 0; i < pos.count; i += 1) {
      const u = uv.getX(i);
      const y = pos.getY(i);
      if (y > 0.2 && y < 0.3 && Math.abs(u - 0.25) < 0.01) {
        expect(pos.getZ(i)).toBeGreaterThan(0.08);
        foundFront = true;
      }
      if (y > 0.2 && y < 0.3 && Math.abs(u - 0.75) < 0.01) {
        expect(pos.getZ(i)).toBeLessThan(-0.08);
        foundBack = true;
      }
    }
    expect(foundFront).toBe(true);
    expect(foundBack).toBe(true);
  });

  it('builds watertight double-sided curved motorcycle fender', () => {
    const geo = buildCurvedFenderGeo(0.395, Math.PI * 0.52, 0.12, 0.155, 0.11, 0.014, 16, 8);
    const { outwardRatio } = verifyMeshIntegrity(geo);
    expect(outwardRatio).toBeGreaterThan(0.99);
  });
});
