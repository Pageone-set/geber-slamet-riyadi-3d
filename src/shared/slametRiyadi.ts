import type {
  BoostPad,
  RoadBarricade,
  RoadProp,
  RoadRamp,
  RoadSegment,
  SlametRiyadiRoute,
  SlametRiyadiZone,
  TrafficKind,
  TrafficVehicle,
} from './types';

export const SEGMENT_LENGTH = 200;
export const UNITS_PER_METER = 20;
export const TOTAL_SEGMENTS = 480; // 4,800 meters (Purwosari -> Gladag)
export const ROUTE_TOTAL_Z = TOTAL_SEGMENTS * SEGMENT_LENGTH;
export const ROAD_HALF_WIDTH = 1200;
export const ROAD_HALF_WIDTH_METERS = 8; // -8m .. +8m = 4 lanes (16m wide)

// Toggleable flag for commercial/parody label mode (see landmark research doc)
export const USE_SAFE_PARODY_LABELS = false;

export const SLAMET_RIYADI_ZONES: readonly SlametRiyadiZone[] = [
  { id: 'purwosari', name: 'STASIUN PURWOSARI', startM: 0, endM: 900 },
  {
    id: 'solo_grand_mall',
    name: USE_SAFE_PARODY_LABELS ? 'SOLO GRAND PLAZA' : 'SOLO GRAND MALL',
    startM: 900,
    endM: 1900,
  },
  { id: 'sriwedari', name: 'LOJI GANDRUNG & SRIWEDARI', startM: 1900, endM: 3000 },
  { id: 'ngarsopuro', name: 'CITYWALK NGARSOPURO', startM: 3000, endM: 4100 },
  { id: 'gladag', name: 'BUNDARAN GLADAG', startM: 4100, endM: 4800 },
] as const;

export function getLandmarkDisplayName(realName: string, parodyAlias: string): string {
  return USE_SAFE_PARODY_LABELS ? parodyAlias : realName;
}

/**
 * Continuous 3D road centerline offset in meters (X axis).
 * Shared identically by Three.js world mesh generation & physics curvature!
 */
export function getRoadCenterX(zMeters: number): number {
  const m = Math.max(-60, Math.min(4950, zMeters));
  let x = 0;
  // Gentle authentic sweeping bends along Slamet Riyadi, bounded [-18, +18] m
  x += Math.sin(m * 0.0022) * 7.5;
  x += Math.sin(Math.max(0, m - 900) * 0.0038) * 5.2 * smoothRange(m, 900, 1400, 3600, 4200);
  x += Math.sin(Math.max(0, m - 2200) * 0.0046) * 4.5 * smoothRange(m, 2100, 2500, 3900, 4400);
  // Straighten into grand Bundaran Gladag finish vista
  const finishStraight = 1 - smoothStep(4350, 4680, m);
  return Math.max(-18, Math.min(18, x * finishStraight));
}

/**
 * Continuous 3D road elevation in meters (Y axis).
 * Flat (Y = 0) to match real Jalan Slamet Riyadi, Solo and enable razor-sharp
 * glitch-free Planar Reflections (THREE.Reflector) across the entire 4.8 km route!
 */
export function getRoadElevationY(_zMeters: number): number {
  return 0;
}

/**
 * Tangent angle (radians) of road centerline heading toward Three.js native -Z forward.
 * Positive dx (curve to screen-right +X) yields negative rotY so local -Z nose turns RIGHT!
 */
export function getRoadYawAt(zMeters: number): number {
  const eps = 2.0;
  const dx = getRoadCenterX(zMeters + eps) - getRoadCenterX(zMeters - eps);
  return Math.atan2(-dx, eps * 2);
}

function smoothStep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function smoothRange(x: number, in0: number, in1: number, out0: number, out1: number): number {
  return smoothStep(in0, in1, x) * (1 - smoothStep(out0, out1, x));
}

const RUKO_COLORS = ['#fef3c7', '#fecaca', '#bfdbfe', '#fed7aa', '#d9f99d'];
const HOTEL_COLORS = ['#334155', '#1e3a8a', '#475569', '#0f766e'];

function buildSlametRiyadiRoute(): SlametRiyadiRoute {
  const segments: RoadSegment[] = [];

  for (let i = 0; i < TOTAL_SEGMENTS; i += 1) {
    const z = i * SEGMENT_LENGTH;
    const m = z / UNITS_PER_METER;
    const d1 = getRoadCenterX(m + 8) - getRoadCenterX(m);
    const d0 = getRoadCenterX(m) - getRoadCenterX(m - 8);
    const curve = (d1 - d0) * 6.5;
    const hillY = getRoadElevationY(m) * 400;

    const props: RoadProp[] = [];
    let landmarkLabel: string | undefined;

    if (i === 4) {
      landmarkLabel = 'START · PURWOSARI';
      props.push({ kind: 'gate_start', offset: 0, scale: 1, color: '#e62e2d', label: 'PURWOSARI' });
    } else if (i === 125) {
      landmarkLabel = getLandmarkDisplayName('SOLO GRAND MALL', 'SOLO GRAND PLAZA');
      props.push({
        kind: 'gate_landmark',
        offset: 0,
        scale: 1,
        color: '#2563eb',
        label: landmarkLabel,
      });
    } else if (i === 205) {
      landmarkLabel = 'LOJI GANDRUNG';
      props.push({ kind: 'gate_landmark', offset: 0, scale: 1, color: '#ff6a00', label: 'LOJI GANDRUNG' });
    } else if (i === 245) {
      landmarkLabel = 'TAMAN SRIWEDARI';
      props.push({ kind: 'gate_landmark', offset: 0, scale: 1, color: '#14b8a6', label: 'SRIWEDARI' });
    } else if (i === 275) {
      landmarkLabel = 'MUSEUM RADYA PUSTAKA';
      props.push({ kind: 'gate_landmark', offset: 0, scale: 1, color: '#f59e0b', label: 'RADYA PUSTAKA' });
    } else if (i === 315) {
      landmarkLabel = 'NGARSOPURO';
      props.push({ kind: 'gate_landmark', offset: 0, scale: 1, color: '#ffd000', label: 'NGARSOPURO' });
    } else if (i === TOTAL_SEGMENTS - 5) {
      landmarkLabel = 'FINISH · GLADAG';
      props.push({ kind: 'gate_finish', offset: 0, scale: 1, color: '#ffd000', label: 'BUNDARAN GLADAG' });
    }

    if (i % 7 === 0) {
      props.push({ kind: 'lamp', offset: -1.16, scale: 1, color: '#ffd000' });
      props.push({ kind: 'lamp', offset: 1.56, scale: 1, color: '#ffd000' });
    }

    if (m < 900) {
      if (i % 5 === 0) {
        props.push({
          kind: i % 10 === 0 ? 'ruko' : 'tree',
          offset: -1.75,
          scale: 1.05,
          color: RUKO_COLORS[i % RUKO_COLORS.length]!,
        });
      }
      if (i % 6 === 0) {
        props.push({
          kind: i % 12 === 0 ? 'hotel' : 'tree',
          offset: 2.05,
          scale: 1.0,
          color: HOTEL_COLORS[i % HOTEL_COLORS.length]!,
        });
      }
    } else if (m < 1900) {
      if (i % 5 === 0) {
        props.push({
          kind: i % 10 === 0 ? 'mall' : 'hotel',
          offset: -1.9,
          scale: 1.2,
          color: i % 10 === 0 ? '#1d4ed8' : HOTEL_COLORS[i % HOTEL_COLORS.length]!,
        });
      }
      if (i % 6 === 0) {
        props.push({
          kind: i % 12 === 0 ? 'ruko' : 'angkringan',
          offset: 1.98,
          scale: 1.05,
          color: RUKO_COLORS[i % RUKO_COLORS.length]!,
        });
      }
    } else if (m < 3000) {
      if (i % 4 === 0) {
        props.push({
          kind: i % 8 === 0 ? 'joglo' : 'tree',
          offset: -1.8,
          scale: 1.15,
          color: i % 8 === 0 ? '#b45309' : '#16a34a',
        });
      }
    } else if (m < 4100) {
      if (i % 5 === 0) {
        props.push({ kind: 'lampion', offset: -1.25, scale: 1.0, color: '#fbbf24' });
        props.push({
          kind: i % 10 === 0 ? 'angkringan' : 'ruko',
          offset: -1.82,
          scale: 1.05,
          color: RUKO_COLORS[i % RUKO_COLORS.length]!,
        });
      }
    } else {
      if (i % 4 === 0) {
        props.push({
          kind: i % 8 === 0 ? 'hotel' : 'lampion',
          offset: -1.85,
          scale: 1.18,
          color: i % 8 === 0 ? '#7c3aed' : '#ffd000',
        });
      }
    }

    segments.push({ index: i, z, curve, hillY, landmarkLabel, props });
  }

  // 14 Item Crate spots
  const itemSpots: { id: number; z: number; laneX: number }[] = [];
  const lanePattern = [-0.55, 0.0, 0.55, -0.35, 0.42];
  for (let i = 1; i <= 14; i += 1) {
    const z = i * 320 * UNITS_PER_METER;
    if (z >= ROUTE_TOTAL_Z - 6000) break;
    itemSpots.push({ id: i, z, laneX: lanePattern[i % lanePattern.length] ?? 0 });
  }

  // 8 Asphalt-style Jump Ramps (Flat + Barrel Roll)
  const rampSpecs: { m: number; laneX: number; barrelRoll: boolean }[] = [
    { m: 460, laneX: 0.62, barrelRoll: false },
    { m: 1180, laneX: 0.65, barrelRoll: false }, // Right next to Solo Grand Mall / Rel
    { m: 1680, laneX: -0.58, barrelRoll: true },
    { m: 2240, laneX: 0.12, barrelRoll: false },
    { m: 2820, laneX: 0.64, barrelRoll: true },
    { m: 3420, laneX: -0.62, barrelRoll: true }, // Ngarsopuro showcase jump!
    { m: 3960, laneX: 0.05, barrelRoll: false },
    { m: 4460, laneX: 0.55, barrelRoll: true }, // Final stunt before Gladag finish arch!
  ];
  const ramps: RoadRamp[] = rampSpecs.map((s, idx) => ({
    id: idx + 1,
    z: s.m * UNITS_PER_METER,
    laneX: s.laneX,
    width: 3.4,
    length: 11,
    barrelRoll: s.barrelRoll,
  }));

  // 6 Glowing Boost Pads
  const boostSpecs: { m: number; laneX: number }[] = [
    { m: 260, laneX: -0.25 },
    { m: 980, laneX: 0.32 },
    { m: 1960, laneX: -0.45 },
    { m: 2660, laneX: 0.25 },
    { m: 3680, laneX: 0.0 },
    { m: 4580, laneX: -0.28 },
  ];
  const boostPads: BoostPad[] = boostSpecs.map((s, idx) => ({
    id: idx + 1,
    z: s.m * UNITS_PER_METER,
    laneX: s.laneX,
  }));

  // 10 Destructible Roadworks Barricades (never overlapping ramps or boost pads!)
  const barricadeSpecs: { m: number; laneX: number }[] = [
    { m: 380, laneX: -0.45 },
    { m: 820, laneX: 0.38 },
    { m: 1420, laneX: -0.2 },
    { m: 1860, laneX: 0.52 },
    { m: 2360, laneX: -0.52 },
    { m: 2720, laneX: 0.12 },
    { m: 3260, laneX: -0.35 },
    { m: 3760, laneX: 0.48 },
    { m: 4180, laneX: -0.42 },
    { m: 4520, laneX: 0.22 },
  ];
  const barricades: RoadBarricade[] = barricadeSpecs.map((s, idx) => ({
    id: idx + 1,
    z: s.m * UNITS_PER_METER,
    laneX: s.laneX,
    smashed: false,
  }));

  return {
    name: 'Jalan Slamet Riyadi, Solo',
    segmentLength: SEGMENT_LENGTH,
    totalSegments: TOTAL_SEGMENTS,
    totalZ: ROUTE_TOTAL_Z,
    totalMeters: Math.round(ROUTE_TOTAL_Z / UNITS_PER_METER),
    roadHalfWidth: ROAD_HALF_WIDTH,
    segments,
    zones: [...SLAMET_RIYADI_ZONES],
    itemSpots,
    ramps,
    boostPads,
    barricades,
  };
}

export const SLAMET_RIYADI = buildSlametRiyadiRoute();

export function createInitialBarricades(): RoadBarricade[] {
  return SLAMET_RIYADI.barricades.map((b) => ({ ...b, smashed: false }));
}

export function getSegmentAtZ(route: SlametRiyadiRoute, z: number): RoadSegment {
  const clampedZ = Math.max(0, Math.min(route.totalZ - 1, z));
  const idx = Math.floor(clampedZ / route.segmentLength) % route.totalSegments;
  return route.segments[idx]!;
}

export function getCurrentZoneName(z: number): string {
  const meters = Math.max(0, z / UNITS_PER_METER);
  for (const zone of SLAMET_RIYADI_ZONES) {
    if (meters >= zone.startM && meters < zone.endM) {
      return zone.name;
    }
  }
  return SLAMET_RIYADI_ZONES[SLAMET_RIYADI_ZONES.length - 1]!.name;
}

export function createInitialTraffic(): TrafficVehicle[] {
  const kinds: TrafficKind[] = ['becak', 'angkot', 'ojol', 'bst'];
  const colors: Record<TrafficKind, string> = {
    becak: '#22c55e',
    angkot: '#2563eb',
    ojol: '#16a34a',
    bst: '#dc2626',
  };
  const lanes = [-0.66, -0.18, 0.28, 0.7];

  const list: TrafficVehicle[] = [];
  for (let i = 0; i < 24; i += 1) {
    const kind = kinds[i % kinds.length]!;
    let z = (240 + i * 182) * UNITS_PER_METER;
    // Keep traffic clear of jump ramp launch aprons
    for (const ramp of SLAMET_RIYADI.ramps) {
      if (Math.abs(z - ramp.z) < 260) {
        z += 380;
      }
    }
    list.push({
      id: i + 1,
      kind,
      z,
      laneX: lanes[(i * 3) % lanes.length] ?? 0,
      speed: kind === 'becak' ? 210 : kind === 'bst' ? 390 : kind === 'angkot' ? 430 : 510,
      color: colors[kind],
    });
  }
  return list;
}
