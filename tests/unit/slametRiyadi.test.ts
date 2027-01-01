import { describe, expect, it } from 'vitest';
import {
  createInitialTraffic,
  getCurrentZoneName,
  getRoadCenterX,
  getRoadElevationY,
  getRoadYawAt,
  getSegmentAtZ,
  SLAMET_RIYADI,
  UNITS_PER_METER,
} from '../../src/shared/slametRiyadi';

describe('Jalan Slamet Riyadi 3D route & verified landmarks', () => {
  it('contains 480 segments covering 4,800m with verified Solo landmarks, ramps & boost pads', () => {
    expect(SLAMET_RIYADI.totalSegments).toBe(480);
    expect(SLAMET_RIYADI.totalMeters).toBe(4800);
    expect(SLAMET_RIYADI.itemSpots.length).toBeGreaterThanOrEqual(10);
    expect(SLAMET_RIYADI.ramps.length).toBe(8);
    expect(SLAMET_RIYADI.boostPads.length).toBe(6);
    expect(SLAMET_RIYADI.barricades.length).toBe(10);
    for (const bar of SLAMET_RIYADI.barricades) {
      for (const ramp of SLAMET_RIYADI.ramps) {
        expect(Math.abs(bar.z - ramp.z)).toBeGreaterThan(200);
      }
    }

    expect(getCurrentZoneName(100 * UNITS_PER_METER)).toBe('STASIUN PURWOSARI');
    expect(getCurrentZoneName(1250 * UNITS_PER_METER)).toBe('SOLO GRAND MALL');
    expect(getCurrentZoneName(2300 * UNITS_PER_METER)).toBe('LOJI GANDRUNG & SRIWEDARI');
    expect(getCurrentZoneName(3400 * UNITS_PER_METER)).toBe('CITYWALK NGARSOPURO');
    expect(getCurrentZoneName(4500 * UNITS_PER_METER)).toBe('BUNDARAN GLADAG');

    expect(getSegmentAtZ(SLAMET_RIYADI, 4 * 200).landmarkLabel).toContain('PURWOSARI');
    expect(getSegmentAtZ(SLAMET_RIYADI, 475 * 200).landmarkLabel).toContain('GLADAG');

    // Spline stays safely bounded & flat (Y = 0) for glitch-free Planar Reflections
    expect(Math.abs(getRoadCenterX(2400))).toBeLessThanOrEqual(18);
    expect(getRoadElevationY(2400)).toBe(0);
    // Verify Three.js native -Z forward yaw sign: curving right (dx > 0) produces negative rotY
    const dx = getRoadCenterX(102) - getRoadCenterX(98);
    if (dx > 0) expect(getRoadYawAt(100)).toBeLessThan(0);
    else if (dx < 0) expect(getRoadYawAt(100)).toBeGreaterThan(0);
  });

  it('spawns local Solo traffic including Batik Solo Trans (bst) buses', () => {
    const traffic = createInitialTraffic();
    expect(traffic.length).toBe(24);
    const kinds = new Set(traffic.map((t) => t.kind));
    expect(kinds.has('becak')).toBe(true);
    expect(kinds.has('angkot')).toBe(true);
    expect(kinds.has('ojol')).toBe(true);
    expect(kinds.has('bst')).toBe(true);
  });
});
