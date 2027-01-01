import { describe, expect, it } from 'vitest';
import {
  applyGeberImpulse3D,
  computeBotInput3D,
  createRacer3D,
  NITRO_DURATION,
  performMeleeAttack,
  stepRacer3D,
} from '../../src/shared/physics3d';
import { SLAMET_RIYADI, UNITS_PER_METER } from '../../src/shared/slametRiyadi';

describe('3D motorcycle physics, Asphalt NOS/stunts & Road Rash melee combat', () => {
  it('accelerates faster on Nitro/NOS and drags on Rel Batara Kresna (laneX > 1.02)', () => {
    const normal = createRacer3D({ id: 'p1', name: 'A', bike: 'bebek', color: '#e62e2d', isBot: false, slot: 0 });
    const nitro = createRacer3D({ id: 'p2', name: 'B', bike: 'bebek', color: '#2563eb', isBot: false, slot: 0 });
    const onRail = createRacer3D({ id: 'p3', name: 'C', bike: 'bebek', color: '#22c55e', isBot: false, slot: 0 });
    nitro.nitroTimer = NITRO_DURATION;
    onRail.laneX = 1.25;

    const input = { throttle: true, brake: false, left: false, right: false, useItem: false, nos: false };
    for (let i = 0; i < 60; i += 1) {
      stepRacer3D(normal, input, SLAMET_RIYADI, [normal], [], [], 0.04, i * 40);
      stepRacer3D(nitro, input, SLAMET_RIYADI, [nitro], [], [], 0.04, i * 40);
      stepRacer3D(onRail, { ...input, right: true }, SLAMET_RIYADI, [onRail], [], [], 0.04, i * 40);
    }

    expect(nitro.speed).toBeGreaterThan(normal.speed);
    expect(onRail.onRailTrack).toBe(true);
    expect(onRail.speed).toBeLessThan(normal.speed);
  });

  it('handles Road Rash punch/kick damage, balance depletion, Takedown & NOS Lv.3 immunity', () => {
    const attacker = createRacer3D({ id: 'p1', name: 'Gamblis', bike: 'vespa', color: '#eab308', isBot: false, slot: 0 });
    const victim = createRacer3D({ id: 'p2', name: 'Rival', bike: 'bebek', color: '#e62e2d', isBot: false, slot: 1 });
    attacker.laneX = 0;
    victim.laneX = 0.16; // right beside attacker
    attacker.z = 1000;
    victim.z = 1010;

    // Punch deals balance damage and grants NOS
    const punchRes = performMeleeAttack(attacker, 'punch_r', [attacker, victim], 1000);
    expect(punchRes.hitTarget?.id).toBe('p2');
    expect(victim.balance).toBeLessThan(100);
    expect(attacker.nosGauge).toBeGreaterThan(48);

    // Clear cooldown and kick victim to zero balance -> Takedown!
    attacker.meleeCooldown = 0;
    victim.laneX = attacker.laneX + 0.18;
    victim.balance = 20;
    const kickRes = performMeleeAttack(attacker, 'kick_r', [attacker, victim], 2200);
    expect(kickRes.takedown).toBe(true);
    expect(attacker.takedownCount).toBe(1);
    expect(victim.wipeoutTimer).toBeGreaterThan(0);

    // NOS Lv.3 Shockwave immunity prevents hits
    attacker.meleeCooldown = 0;
    victim.wipeoutTimer = 0;
    victim.invulnTimer = 0;
    victim.nosTier = 3;
    victim.laneX = attacker.laneX + 0.15;
    const immuneRes = performMeleeAttack(attacker, 'punch_r', [attacker, victim], 4000);
    expect(immuneRes.hitTarget).toBeNull();
  });

  it('launches off Asphalt jump ramps and awards barrel-roll NOS bonus on landing', () => {
    const r = createRacer3D({ id: 'p1', name: 'Stunt', bike: 'sport', color: '#06b6d4', isBot: false, slot: 0 });
    const barrelRamp = SLAMET_RIYADI.ramps.find((rm) => rm.barrelRoll)!;
    r.z = barrelRamp.z - 40;
    r.laneX = barrelRamp.laneX;
    r.speed = 900;
    r.nosGauge = 20;

    let launchRes = stepRacer3D(
      r,
      { throttle: true, brake: false, left: false, right: false, useItem: false },
      SLAMET_RIYADI,
      [r],
      [],
      [],
      0.04,
      1000,
    );
    // Climb along the ramp deck until launching cleanly at the lip
    for (let i = 0; i < 12 && !launchRes.rampLaunched; i += 1) {
      launchRes = stepRacer3D(
        r,
        { throttle: true, brake: false, left: false, right: false, useItem: false },
        SLAMET_RIYADI,
        [r],
        [],
        [],
        0.04,
        1040 + i * 40,
      );
    }
    expect(launchRes.rampLaunched).toBe(true);
    expect(launchRes.barrelRollLaunched).toBe(true);
    expect(r.airborne).toBe(true);

    // Simulate until landing
    let landed = false;
    for (let i = 0; i < 60; i += 1) {
      const step = stepRacer3D(
        r,
        { throttle: true, brake: false, left: false, right: false, useItem: false },
        SLAMET_RIYADI,
        [r],
        [],
        [],
        0.04,
        1040 + i * 40,
      );
      if (step.barrelRollLanded) {
        landed = true;
        break;
      }
    }
    expect(landed).toBe(true);
    expect(r.nosGauge).toBeGreaterThan(60);
  });

  it('triggers oil spin-out, geber pushback, train rail takedown, and finish at Bundaran Gladag', () => {
    const r = createRacer3D({ id: 'p1', name: 'Gamblis', bike: 'vespa', color: '#ffd000', isBot: false, slot: 0 });
    const oil = { id: 'o1', z: r.z, laneX: r.laneX, ownerId: 'rival', createdAt: 0 };
    const hitOilRes = stepRacer3D(
      r,
      { throttle: true, brake: false, left: false, right: false, useItem: false },
      SLAMET_RIYADI,
      [r],
      [],
      [oil],
      0.03,
      2000,
    );
    expect(hitOilRes.hitOil).toBe(true);
    expect(r.spinTimer).toBeGreaterThan(0);

    const rival = createRacer3D({ id: 'p2', name: 'Rival', bike: 'sport', color: '#2563eb', isBot: false, slot: 1 });
    rival.z = r.z + 100;
    rival.laneX = r.laneX + 0.2;
    expect(applyGeberImpulse3D(r.z, r.laneX, r.id, rival)).toBe(true);
    expect(rival.spinTimer).toBeGreaterThan(0);

    // Finish line check
    r.z = SLAMET_RIYADI.totalZ - 5;
    r.speed = 900;
    r.spinTimer = 0;
    const fin = stepRacer3D(
      r,
      { throttle: true, brake: false, left: false, right: false, useItem: false },
      SLAMET_RIYADI,
      [r],
      [],
      [],
      0.05,
      65000,
    );
    expect(fin.finishedNow).toBe(true);
    expect(r.finished).toBe(true);

    // Train collision credits Rail Takedown
    const victim = createRacer3D({ id: 'p3', name: 'Korban', bike: 'matic', color: '#14b8a6', isBot: false, slot: 2 });
    victim.laneX = 1.25;
    victim.z = 500 * UNITS_PER_METER;
    victim.lastAttackerId = r.id;
    victim.lastAttackedAtMs = 3000;
    const trainRes = stepRacer3D(
      victim,
      { throttle: true, brake: false, left: false, right: false, useItem: false },
      SLAMET_RIYADI,
      [r, victim],
      [],
      [],
      0.04,
      4000,
      victim.z + 10,
    );
    expect(trainRes.hitRailbus).toBe(true);
    expect(trainRes.takedownAttackerId).toBe(r.id);
  });

  it('computes safe bot steering away from traffic and smashes/bumps barricades', () => {
    const bot = createRacer3D({ id: 'bot-1', name: 'Bot', bike: 'bebek', color: '#22c55e', isBot: true, slot: 2 });
    bot.laneX = 0;
    const car = { id: 1, kind: 'bst' as const, z: bot.z + 250, laneX: 0, speed: 300, color: '#dc2626' };
    const input = computeBotInput3D(bot, [bot], [car], []);
    expect(input.throttle).toBe(true);
    expect(input.left).toBe(true);

    // Barricade bump without NOS slows down
    const normal = createRacer3D({ id: 'b1', name: 'Normal', bike: 'bebek', color: '#e62e2d', isBot: false, slot: 0 });
    normal.speed = 900;
    normal.laneX = 0;
    const bar1 = [{ id: 1, z: normal.z + 20, laneX: 0, smashed: false }];
    const bumpRes = stepRacer3D(
      normal,
      { throttle: true, brake: false, left: false, right: false, useItem: false },
      SLAMET_RIYADI,
      [normal],
      [],
      [],
      0.04,
      1000,
      undefined,
      bar1,
    );
    expect(bumpRes.hitBarricade).toBe('bump');
    expect(bar1[0]?.smashed).toBe(true);
    expect(normal.speed).toBeLessThan(700);

    // Barricade smash with NOS Lv.2+ grants +12% NOS without slowdown!
    const nosRider = createRacer3D({ id: 'b2', name: 'Turbo', bike: 'sport', color: '#06b6d4', isBot: false, slot: 1 });
    nosRider.speed = 1100;
    nosRider.laneX = 0;
    nosRider.nosTier = 2;
    nosRider.nosGauge = 50;
    const bar2 = [{ id: 2, z: nosRider.z + 20, laneX: 0, smashed: false }];
    const smashRes = stepRacer3D(
      nosRider,
      { throttle: true, brake: false, left: false, right: false, useItem: false, nos: true },
      SLAMET_RIYADI,
      [nosRider],
      [],
      [],
      0.04,
      1000,
      undefined,
      bar2,
    );
    expect(smashRes.hitBarricade).toBe('smashed');
    expect(bar2[0]?.smashed).toBe(true);
    expect(nosRider.nosGauge).toBeGreaterThan(55);
  });
});
