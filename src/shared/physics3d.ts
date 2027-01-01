import { getSegmentAtZ, ROAD_HALF_WIDTH_METERS, UNITS_PER_METER } from './slametRiyadi';
import type {
  BikeSpec,
  BikeType,
  ItemKind,
  MeleeAction,
  OilSlick,
  RaceInput,
  RacerState,
  RoadBarricade,
  SlametRiyadiRoute,
  TrafficVehicle,
} from './types';

export const BIKE_SPECS: Readonly<Record<BikeType, BikeSpec>> = {
  bebek: {
    id: 'bebek',
    label: 'Bebek Road Race',
    tagline: 'Lincah & ikonik',
    maxSpeed: 1220,
    accel: 710,
    steerSpeed: 2.02,
    meleePower: 80,
    maxBalance: 78,
    nosGain: 1.08,
    color: '#dc2626',
    accentColor: '#fbbf24',
  },
  matic: {
    id: 'matic',
    label: 'Matic Bore-Up',
    tagline: 'Tarikan awal kilat',
    maxSpeed: 1190,
    accel: 820,
    steerSpeed: 1.94,
    meleePower: 72,
    maxBalance: 84,
    nosGain: 1.15,
    color: '#f8fafc',
    accentColor: '#cfa34a',
  },
  sport: {
    id: 'sport',
    label: 'Sport 250 / Herex',
    tagline: 'Top speed ganas',
    maxSpeed: 1320,
    accel: 680,
    steerSpeed: 1.78,
    meleePower: 92,
    maxBalance: 90,
    nosGain: 1.0,
    color: '#b91c1c',
    accentColor: '#ff6a00',
  },
  vespa: {
    id: 'vespa',
    label: 'Vespa 2-Tak Modif',
    tagline: 'Badan kokoh, pukul berat',
    maxSpeed: 1175,
    accel: 670,
    steerSpeed: 1.88,
    meleePower: 96,
    maxBalance: 100,
    nosGain: 1.05,
    color: '#5c6e32',
    accentColor: '#e2e8f0',
  },
};

export const NITRO_DURATION = 2.5;
export const OIL_SPIN_DURATION = 1.1;
export const GEBER_RANGE_Z = 480;
export const GEBER_RANGE_LANE = 0.95;

export const PUNCH_COOLDOWN = 0.6;
export const KICK_COOLDOWN = 1.2;
export const MELEE_ANIM_DURATION = 0.34;
export const GRAVITY_MPS2 = 23.0;
export const WIPEOUT_DURATION = 1.8;

export function createRacer3D(params: {
  id: string;
  name: string;
  bike: BikeType;
  color: string;
  isBot: boolean;
  slot: number;
}): RacerState {
  const row = Math.floor(params.slot / 2);
  const col = params.slot % 2 === 0 ? -0.42 : 0.38;
  return {
    id: params.id,
    name: params.name,
    bike: params.bike,
    color: params.color,
    isBot: params.isBot,
    z: Math.max(0, 520 - row * 180),
    laneX: col,
    y: 0,
    vy: 0,
    pitch: 0,
    rollSpin: 0,
    airborne: false,
    stuntSpinning: false,
    speed: 0,
    steer: 0,
    finished: false,
    finishTimeMs: null,
    item: null,
    nitroTimer: 0,
    nosGauge: 48, // Start with Lv.1 ready so players immediately feel Asphalt rush!
    nosTier: 0,
    spinTimer: 0,
    geberVisualTimer: 0,
    slipstreamActive: false,
    onRailTrack: false,
    offRoadLeft: false,
    invulnTimer: 0,
    balance: 100,
    wobbleTimer: 0,
    wipeoutTimer: 0,
    meleeAction: 'none',
    meleeTimer: 0,
    meleeCooldown: 0,
    takedownCount: 0,
    lastAttackerId: null,
    lastAttackedAtMs: 0,
  };
}

export interface MeleeResult {
  hitTarget: RacerState | null;
  takedown: boolean;
  impactLaneX: number;
  impactZ: number;
}

export function performMeleeAttack(
  attacker: RacerState,
  action: Exclude<MeleeAction, 'none'>,
  allRacers: readonly RacerState[],
  nowMs: number,
): MeleeResult {
  if (
    attacker.finished ||
    attacker.wipeoutTimer > 0 ||
    attacker.meleeCooldown > 0
  ) {
    return { hitTarget: null, takedown: false, impactLaneX: attacker.laneX, impactZ: attacker.z };
  }

  const isKick = action === 'kick_l' || action === 'kick_r';
  const sideDir = action === 'punch_l' || action === 'kick_l' ? -1 : 1;
  const spec = BIKE_SPECS[attacker.bike];

  attacker.meleeAction = action;
  attacker.meleeTimer = MELEE_ANIM_DURATION;
  attacker.meleeCooldown = isKick ? KICK_COOLDOWN : PUNCH_COOLDOWN;

  const rangeLane = (isKick ? 2.8 : 2.3) / ROAD_HALF_WIDTH_METERS;
  const rangeZ = (isKick ? 4.8 : 4.2) * UNITS_PER_METER;

  let bestTarget: RacerState | null = null;
  let bestDist = Infinity;

  for (const cand of allRacers) {
    if (cand.id === attacker.id || cand.finished || cand.wipeoutTimer > 0) continue;
    if (cand.invulnTimer > 0 || cand.nosTier === 3) continue; // Shockwave immunity!

    const dz = Math.abs(cand.z - attacker.z);
    const dl = cand.laneX - attacker.laneX;
    if (dz > rangeZ) continue;
    if (Math.abs(cand.y - attacker.y) > 2.2) continue;

    // Allow hitting strictly on side or slightly overlapping center line
    const onSide = sideDir < 0 ? dl <= 0.14 && dl >= -rangeLane - 0.16 : dl >= -0.14 && dl <= rangeLane + 0.16;
    if (!onSide) continue;

    const d = Math.hypot(dl * 6, dz / UNITS_PER_METER);
    if (d < bestDist) {
      bestDist = d;
      bestTarget = cand;
    }
  }

  if (!bestTarget) {
    return { hitTarget: null, takedown: false, impactLaneX: attacker.laneX, impactZ: attacker.z };
  }

  const targetSpec = BIKE_SPECS[bestTarget.bike];
  const rawDmg = isKick ? 55 : 30;
  const scaledDmg = (rawDmg * (spec.meleePower / 85)) * (85 / targetSpec.maxBalance);

  bestTarget.balance = Math.max(0, bestTarget.balance - scaledDmg);
  bestTarget.lastAttackerId = attacker.id;
  bestTarget.lastAttackedAtMs = nowMs;

  const knockDir = bestTarget.laneX >= attacker.laneX ? 1 : -1;
  bestTarget.laneX = Math.max(-1.45, Math.min(1.45, bestTarget.laneX + knockDir * (isKick ? 0.44 : 0.24)));
  bestTarget.speed *= isKick ? 0.84 : 0.92;

  attacker.nosGauge = Math.min(100, attacker.nosGauge + (isKick ? 25 : 15) * spec.nosGain);

  let takedown = false;
  if (bestTarget.balance <= 0) {
    bestTarget.wipeoutTimer = WIPEOUT_DURATION;
    bestTarget.invulnTimer = WIPEOUT_DURATION + 1.5;
    bestTarget.speed *= 0.28;
    bestTarget.balance = 100;
    attacker.takedownCount += 1;
    attacker.nosGauge = Math.min(100, attacker.nosGauge + 40);
    takedown = true;
  } else if (bestTarget.balance <= 30) {
    bestTarget.wobbleTimer = 0.95;
  } else {
    bestTarget.wobbleTimer = 0.35;
  }

  return {
    hitTarget: bestTarget,
    takedown,
    impactLaneX: (attacker.laneX + bestTarget.laneX) * 0.5,
    impactZ: (attacker.z + bestTarget.z) * 0.5,
  };
}

export function findNearestMeleeTarget(
  attacker: RacerState,
  allRacers: readonly RacerState[],
): { target: RacerState; side: -1 | 1 } | null {
  let best: { target: RacerState; side: -1 | 1; d: number } | null = null;
  const maxLane = 2.8 / ROAD_HALF_WIDTH_METERS + 0.16;
  const maxZ = 4.8 * UNITS_PER_METER;
  for (const cand of allRacers) {
    if (cand.id === attacker.id || cand.finished || cand.wipeoutTimer > 0) continue;
    const dz = Math.abs(cand.z - attacker.z);
    const dl = cand.laneX - attacker.laneX;
    if (dz > maxZ || Math.abs(dl) > maxLane) continue;
    const d = Math.hypot(dl * 8, dz / UNITS_PER_METER);
    if (!best || d < best.d) {
      best = { target: cand, side: dl < 0 ? -1 : 1, d };
    }
  }
  return best ? { target: best.target, side: best.side } : null;
}

export interface Step3DResult {
  finishedNow: boolean;
  hitOil: boolean;
  hitTrafficKind: TrafficVehicle['kind'] | null;
  hitRailbus: boolean;
  hitBarricade: 'none' | 'bump' | 'smashed';
  rampLaunched: boolean;
  barrelRollLaunched: boolean;
  landedHard: boolean;
  barrelRollLanded: boolean;
  boostPadHit: boolean;
  takedownVictimId: string | null;
  takedownAttackerId: string | null;
}

export function stepRacer3D(
  r: RacerState,
  input: RaceInput,
  route: SlametRiyadiRoute,
  allRacers: readonly RacerState[],
  traffic: readonly TrafficVehicle[],
  oilSlicks: readonly OilSlick[],
  dtRaw: number,
  raceElapsedMs: number,
  railbusZ?: number,
  barricades: readonly RoadBarricade[] = [],
): Step3DResult {
  const dt = Math.min(0.05, Math.max(0.001, dtRaw));
  const spec = BIKE_SPECS[r.bike];
  let hitOil = false;
  let hitTrafficKind: TrafficVehicle['kind'] | null = null;
  let hitRailbus = false;
  let hitBarricade: 'none' | 'bump' | 'smashed' = 'none';
  let rampLaunched = false;
  let barrelRollLaunched = false;
  let landedHard = false;
  let barrelRollLanded = false;
  let boostPadHit = false;
  let takedownVictimId: string | null = null;
  let takedownAttackerId: string | null = null;

  if (r.nitroTimer > 0) r.nitroTimer = Math.max(0, r.nitroTimer - dt);
  if (r.geberVisualTimer > 0) r.geberVisualTimer = Math.max(0, r.geberVisualTimer - dt);
  if (r.invulnTimer > 0) r.invulnTimer = Math.max(0, r.invulnTimer - dt);
  if (r.meleeTimer > 0) {
    r.meleeTimer = Math.max(0, r.meleeTimer - dt);
    if (r.meleeTimer === 0) r.meleeAction = 'none';
  }
  if (r.meleeCooldown > 0) r.meleeCooldown = Math.max(0, r.meleeCooldown - dt);
  if (r.wobbleTimer > 0) r.wobbleTimer = Math.max(0, r.wobbleTimer - dt);

  // Passive balance recovery
  if (r.wipeoutTimer <= 0 && r.wobbleTimer <= 0 && r.balance < 100) {
    r.balance = Math.min(100, r.balance + 12 * dt);
  }

  const seg = getSegmentAtZ(route, r.z);

  // Slipstream drafting behind nearby racer directly ahead
  r.slipstreamActive = false;
  if (!r.finished && !r.airborne && r.speed > 550) {
    for (const other of allRacers) {
      if (other.id === r.id) continue;
      const dz = other.z - r.z;
      const dl = Math.abs(other.laneX - r.laneX);
      if (dz > 120 && dz < 750 && dl < 0.28) {
        r.slipstreamActive = true;
        break;
      }
    }
  }

  r.onRailTrack = r.laneX > 1.02;
  r.offRoadLeft = r.laneX < -1.04;

  // 3-Tier NOS State Machine
  if (r.nitroTimer > 0) {
    r.nosTier = 2;
  } else if (input.nos && r.nosGauge >= 30 && r.wipeoutTimer <= 0 && !r.finished) {
    if (r.nosTier === 0) {
      r.nosTier = r.nosGauge >= 95 ? 3 : r.nosGauge >= 65 ? 2 : 1;
    }
  } else if (r.nosTier > 0 && (!input.nos || r.nosGauge <= 2)) {
    r.nosTier = 0;
  }

  if (r.nosTier > 0 && r.nitroTimer <= 0) {
    const drain = r.nosTier === 3 ? 34 : r.nosTier === 2 ? 27 : 22;
    r.nosGauge = Math.max(0, r.nosGauge - drain * dt);
    if (r.nosGauge <= 1) r.nosTier = 0;
  } else if (r.wipeoutTimer <= 0 && !r.finished) {
    // Passive NOS build from aggressive play!
    let gain = 2.4;
    if (r.slipstreamActive) gain += 14;
    if (input.brake && r.speed > 450 && Math.abs(r.steer) > 0.35) gain += 18; // drift charge
    if (r.onRailTrack) gain += 10; // Batara Kresna risk bonus
    r.nosGauge = Math.min(100, r.nosGauge + gain * spec.nosGain * dt);
  }

  let maxSpeed = spec.maxSpeed;
  let accel = spec.accel;
  if (r.slipstreamActive) {
    maxSpeed *= 1.14;
    accel *= 1.2;
  }
  if (r.nosTier === 1) {
    maxSpeed *= 1.22;
    accel *= 1.48;
  } else if (r.nosTier === 2) {
    maxSpeed *= 1.36;
    accel *= 1.75;
  } else if (r.nosTier === 3) {
    maxSpeed *= 1.5;
    accel *= 2.05;
  }

  if (r.wobbleTimer > 0) {
    maxSpeed *= 0.8;
  }
  if (r.onRailTrack && r.nosTier === 0 && !r.airborne) {
    maxSpeed *= 0.84;
  } else if (r.offRoadLeft && r.nosTier === 0 && !r.airborne) {
    maxSpeed *= 0.78;
  }

  if (r.wipeoutTimer > 0) {
    r.wipeoutTimer = Math.max(0, r.wipeoutTimer - dt);
    r.speed *= Math.pow(0.18, dt);
    r.steer = Math.sin(raceElapsedMs * 0.025) * 1.6;
  } else if (r.spinTimer > 0) {
    r.spinTimer = Math.max(0, r.spinTimer - dt);
    r.speed *= Math.pow(0.35, dt);
    r.steer = Math.sin(raceElapsedMs * 0.03) * 1.4;
  } else {
    const steerDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    r.steer += (steerDir - r.steer) * Math.min(1, dt * 12);

    if (input.throttle || r.nosTier > 0) {
      const launchBoost = r.speed < 480 ? 1.38 : 1.0;
      r.speed += accel * launchBoost * dt;
    } else {
      r.speed -= 340 * dt;
    }

    if (input.brake) {
      r.speed -= 820 * dt;
    }

    r.speed = Math.max(0, Math.min(maxSpeed, r.speed));

    const speedRatio = Math.min(1, r.speed / 650);
    const airFactor = r.airborne ? 0.52 : 1.0;
    r.laneX += steerDir * spec.steerSpeed * 1.12 * airFactor * (0.4 + 0.6 * speedRatio) * dt;

    // Gentle centrifugal push on curves when grounded
    if (!r.airborne) {
      r.laneX -= seg.curve * speedRatio * speedRatio * 0.1 * dt;
    }
  }

  r.laneX = Math.max(-1.45, Math.min(1.42, r.laneX));
  const prevZ = r.z;
  r.z += r.speed * dt;

  // Smooth ramp climb & launch at lip (Asphalt stunts!)
  let onRampDeck = false;
  if (!r.airborne && r.wipeoutTimer <= 0 && r.speed > 380) {
    for (const ramp of route.ramps) {
      const laneTol = ramp.width / (ROAD_HALF_WIDTH_METERS * 2) + 0.2;
      if (Math.abs(r.laneX - ramp.laneX) > laneTol) continue;

      const rampStart = ramp.z - 100;
      const rampLip = ramp.z + 60;
      if (r.z >= rampStart && r.z < rampLip) {
        onRampDeck = true;
        const t = (r.z - rampStart) / (rampLip - rampStart);
        r.y = Math.max(r.y, t * 1.85);
        r.pitch = 0.22;
      }
      if (prevZ < rampLip && r.z >= rampLip - 20) {
        r.airborne = true;
        r.y = Math.max(1.6, r.y);
        r.vy = ramp.barrelRoll ? 12.6 : 10.6;
        r.stuntSpinning = ramp.barrelRoll;
        r.rollSpin = 0;
        rampLaunched = true;
        barrelRollLaunched = ramp.barrelRoll;
        break;
      }
    }
  }
  if (!r.airborne && !onRampDeck && r.y > 0) {
    r.y = Math.max(0, r.y - dt * 10);
  }

  // Boost Pad check
  if (!r.airborne && r.wipeoutTimer <= 0) {
    for (const pad of route.boostPads) {
      if (prevZ < pad.z && r.z >= pad.z - 25 && Math.abs(r.laneX - pad.laneX) < 0.24) {
        r.nosGauge = Math.min(100, r.nosGauge + 28);
        r.speed = Math.min(spec.maxSpeed * 1.45, r.speed + 260);
        r.nitroTimer = Math.max(r.nitroTimer, 0.9);
        boostPadHit = true;
        break;
      }
    }
  }

  // Airborne vertical arc & landing
  if (r.airborne) {
    r.y += r.vy * dt;
    r.vy -= GRAVITY_MPS2 * dt;
    r.pitch = Math.max(-0.45, Math.min(0.45, r.vy * 0.032));
    if (r.stuntSpinning) {
      r.rollSpin += Math.PI * 2 * 1.15 * dt;
    }
    if (r.y <= 0) {
      r.y = 0;
      r.vy = 0;
      r.pitch = 0.08;
      r.airborne = false;
      landedHard = true;
      if (r.stuntSpinning) {
        barrelRollLanded = true;
        r.nosGauge = Math.min(100, r.nosGauge + 45);
      } else {
        r.nosGauge = Math.min(100, r.nosGauge + 20);
      }
      r.stuntSpinning = false;
      r.rollSpin = 0;
    }
  } else {
    const targetPitch = r.nosTier >= 2 ? -0.13 : r.nosTier === 1 ? -0.07 : input.brake ? 0.06 : 0;
    r.pitch += (targetPitch - r.pitch) * Math.min(1, dt * 8);
    r.rollSpin *= Math.pow(0.05, dt);
  }

  // Body-to-body NOS Ramming (Lv.2 / Lv.3 Shockwave instant Takedown!)
  if (r.nosTier >= 2 && r.wipeoutTimer <= 0 && !r.finished) {
    for (const other of allRacers) {
      if (other.id === r.id || other.finished || other.wipeoutTimer > 0) continue;
      if (other.invulnTimer > 0 || other.nosTier === 3) continue;
      if (Math.abs(other.z - r.z) < 120 && Math.abs(other.laneX - r.laneX) < 0.24 && Math.abs(other.y - r.y) < 1.8) {
        other.wipeoutTimer = WIPEOUT_DURATION;
        other.invulnTimer = WIPEOUT_DURATION + 1.5;
        other.speed *= 0.25;
        other.laneX = Math.max(-1.42, Math.min(1.42, other.laneX + (other.laneX >= r.laneX ? 0.45 : -0.45)));
        r.takedownCount += 1;
        r.nosGauge = Math.min(100, r.nosGauge + 35);
        takedownVictimId = other.id;
        takedownAttackerId = r.id;
        break;
      }
    }
  }

  // Oil slick check
  if (!r.airborne && r.invulnTimer <= 0 && r.spinTimer <= 0 && r.nosTier === 0 && r.wipeoutTimer <= 0) {
    for (const oil of oilSlicks) {
      if (oil.ownerId === r.id && raceElapsedMs - oil.createdAt < 1800) continue;
      if (Math.abs(r.z - oil.z) < 110 && Math.abs(r.laneX - oil.laneX) < 0.24) {
        r.spinTimer = OIL_SPIN_DURATION;
        r.invulnTimer = OIL_SPIN_DURATION + 1.0;
        hitOil = true;
        break;
      }
    }
  }

  // Local traffic collision (Becak / Angkot / Ojol / BST)
  if (!r.airborne && r.invulnTimer <= 0 && r.spinTimer <= 0 && r.wipeoutTimer <= 0) {
    for (const car of traffic) {
      const hitW = car.kind === 'bst' ? 0.34 : 0.27;
      const hitL = car.kind === 'bst' ? 210 : 140;
      if (Math.abs(r.z - car.z) < hitL && Math.abs(r.laneX - car.laneX) < hitW) {
        r.speed = r.nosTier > 0 ? r.speed * 0.72 : r.speed * 0.44;
        r.laneX += r.laneX >= car.laneX ? 0.36 : -0.36;
        r.laneX = Math.max(-1.4, Math.min(1.4, r.laneX));
        r.invulnTimer = 1.0;
        hitTrafficKind = car.kind;

        // Credit Takedown if kicked into traffic recently!
        if (r.lastAttackerId && raceElapsedMs - r.lastAttackedAtMs < 2400) {
          r.wipeoutTimer = WIPEOUT_DURATION;
          takedownVictimId = r.id;
          takedownAttackerId = r.lastAttackerId;
          const attacker = allRacers.find((a) => a.id === r.lastAttackerId);
          if (attacker) {
            attacker.takedownCount += 1;
            attacker.nosGauge = Math.min(100, attacker.nosGauge + 45);
          }
          r.lastAttackerId = null;
        }
        break;
      }
    }
  }

  // Kereta Batara Kresna hazard collision (on right rail track!)
  if (
    railbusZ !== undefined &&
    !r.airborne &&
    r.onRailTrack &&
    r.invulnTimer <= 0 &&
    r.wipeoutTimer <= 0
  ) {
    if (Math.abs(r.z - railbusZ) < 420) {
      r.wipeoutTimer = WIPEOUT_DURATION;
      r.invulnTimer = WIPEOUT_DURATION + 1.8;
      r.speed *= 0.2;
      r.laneX = 0.65;
      hitRailbus = true;
      if (r.lastAttackerId && raceElapsedMs - r.lastAttackedAtMs < 2600) {
        takedownVictimId = r.id;
        takedownAttackerId = r.lastAttackerId;
        const attacker = allRacers.find((a) => a.id === r.lastAttackerId);
        if (attacker) {
          attacker.takedownCount += 1;
          attacker.nosGauge = Math.min(100, attacker.nosGauge + 55);
        }
        r.lastAttackerId = null;
      }
    }
  }

  // Destructible Roadworks Barricades!
  if (!r.airborne && r.wipeoutTimer <= 0 && barricades.length > 0) {
    for (const bar of barricades) {
      if (bar.smashed) continue;
      if (Math.abs(r.z - bar.z) < 95 && Math.abs(r.laneX - bar.laneX) < 0.28) {
        if (r.nosTier >= 2 || r.nitroTimer > 0) {
          // Smash straight through with NOS!
          bar.smashed = true;
          r.nosGauge = Math.min(100, r.nosGauge + 12);
          hitBarricade = 'smashed';
        } else if (r.invulnTimer <= 0) {
          bar.smashed = true;
          r.speed *= 0.56;
          r.wobbleTimer = 0.5;
          r.invulnTimer = 0.8;
          hitBarricade = 'bump';
        }
        break;
      }
    }
  }

  let finishedNow = false;
  if (r.z >= route.totalZ && !r.finished) {
    r.z = route.totalZ;
    r.finished = true;
    r.finishTimeMs = Math.max(500, Math.round(raceElapsedMs));
    finishedNow = true;
  }

  return {
    finishedNow,
    hitOil,
    hitTrafficKind,
    hitRailbus,
    hitBarricade,
    rampLaunched,
    barrelRollLaunched,
    landedHard,
    barrelRollLanded,
    boostPadHit,
    takedownVictimId,
    takedownAttackerId,
  };
}

export function applyGeberImpulse3D(
  srcZ: number,
  srcLaneX: number,
  srcId: string,
  target: RacerState,
): boolean {
  if (target.id === srcId || target.finished || target.nosTier === 3) return false;
  const dz = Math.abs(target.z - srcZ);
  const dl = Math.abs(target.laneX - srcLaneX);
  if (dz > GEBER_RANGE_Z || dl > GEBER_RANGE_LANE) return false;

  const pushDir = target.laneX >= srcLaneX ? 1 : -1;
  target.laneX = Math.max(-1.4, Math.min(1.4, target.laneX + pushDir * 0.45));
  target.speed *= 0.84;
  target.spinTimer = Math.max(target.spinTimer, 0.48);
  return true;
}

export function rollRandomItem(rand = Math.random): ItemKind {
  const v = rand();
  if (v < 0.44) return 'nitro';
  if (v < 0.74) return 'geber';
  return 'oli';
}

export function computeBotInput3D(
  bot: RacerState,
  allRacers: readonly RacerState[],
  traffic: readonly TrafficVehicle[],
  oilSlicks: readonly OilSlick[],
  barricades: readonly RoadBarricade[] = [],
): RaceInput {
  let targetLane = Math.sin(bot.z * 0.00055 + bot.id.length) * 0.42;

  for (const car of traffic) {
    const dz = car.z - bot.z;
    if (dz > 0 && dz < 780 && Math.abs(car.laneX - bot.laneX) < 0.36) {
      targetLane = car.laneX >= 0 ? -0.58 : 0.48;
      break;
    }
  }

  for (const bar of barricades) {
    if (bar.smashed) continue;
    const dz = bar.z - bot.z;
    if (dz > 0 && dz < 650 && Math.abs(bar.laneX - bot.laneX) < 0.32) {
      targetLane = bar.laneX >= 0 ? -0.55 : 0.52;
      break;
    }
  }

  for (const oil of oilSlicks) {
    const dz = oil.z - bot.z;
    if (dz > 0 && dz < 520 && Math.abs(oil.laneX - bot.laneX) < 0.3) {
      targetLane = oil.laneX >= 0 ? -0.55 : 0.45;
      break;
    }
  }

  targetLane = Math.max(-0.82, Math.min(0.82, targetLane));

  let useItem = false;
  if (bot.item === 'nitro') {
    useItem = true;
  } else if (bot.item === 'geber') {
    useItem = allRacers.some(
      (o) =>
        o.id !== bot.id &&
        Math.abs(o.z - bot.z) < GEBER_RANGE_Z * 0.8 &&
        Math.abs(o.laneX - bot.laneX) < GEBER_RANGE_LANE * 0.8,
    );
  } else if (bot.item === 'oli') {
    useItem = Math.random() < 0.012;
  }

  const near = findNearestMeleeTarget(bot, allRacers);
  const tryPunch = near !== null && bot.meleeCooldown <= 0 && Math.random() < 0.035;

  return {
    throttle: true,
    brake: false,
    left: targetLane < bot.laneX - 0.08,
    right: targetLane > bot.laneX + 0.08,
    useItem,
    nos: bot.nosGauge >= 68,
    punchLeft: tryPunch && near?.side === -1,
    punchRight: tryPunch && near?.side === 1,
    kick: false,
  };
}
