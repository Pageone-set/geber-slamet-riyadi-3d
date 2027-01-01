import { useCallback, useEffect, useRef, useState } from 'react';
import {
  playCountdownBeep,
  playFinishFanfare,
  playGeberBrong,
  playHardLanding,
  playMeleeImpact,
  playMeleeSwing,
  playNitroWhoosh,
  playOilSpin,
  playPickupItem,
  playRampJump,
  playTrainHorn,
  stopEngineHum,
  updateEngineHum,
} from '../audio/raceAudio';
import type { RaceClient } from '../net/raceClient';
import { SlametRiyadi3DEngine } from '../renderer3d/scene3d';
import {
  applyGeberImpulse3D,
  computeBotInput3D,
  createRacer3D,
  findNearestMeleeTarget,
  NITRO_DURATION,
  performMeleeAttack,
  rollRandomItem,
  stepRacer3D,
} from '../shared/physics3d';
import { BOT_PROFILES, MAX_ROOM_PLAYERS, RIDER_COLORS, type PeerRacerWire } from '../shared/protocol';
import {
  createInitialBarricades,
  createInitialTraffic,
  getCurrentZoneName,
  SLAMET_RIYADI,
  UNITS_PER_METER,
} from '../shared/slametRiyadi';
import type {
  FinishEntry,
  ItemCrateState,
  ItemKind,
  MeleeAction,
  OilSlick,
  PlayerInfo,
  QualityTier,
  RacerState,
  RoadBarricade,
  RoomSnapshot,
  TimeThemeId,
  TrafficVehicle,
} from '../shared/types';
import { PodiumOverlay } from './PodiumOverlay';
import { RaceHud } from './RaceHud';
import { TouchControls, type TouchInputState } from './TouchControls';

export interface ExternalMeleeEvent {
  fromId: string;
  targetId: string;
  action: Exclude<MeleeAction, 'none'>;
  attackerZ: number;
  attackerLaneX: number;
}

const POPUP_COLORS = {
  nitro: 'var(--hud-accent-nos-1)',
  shock: 'var(--hud-accent-nos-3)',
  geber: 'var(--hud-heritage-warm)',
  oli: 'var(--race-purple)',
  warn: 'var(--race-red)',
  go: 'var(--race-green)',
} as const;

interface RaceArenaProps {
  isOnline: boolean;
  themeId: TimeThemeId;
  fillBots: boolean;
  players: PlayerInfo[];
  selfId: string;
  room: RoomSnapshot | null;
  client: RaceClient | null;
  pingMs: number | null;
  countdownSec: number;
  externalPeersRef: React.MutableRefObject<Map<string, PeerRacerWire[]>>;
  externalOilQueueRef: React.MutableRefObject<OilSlick[]>;
  externalGeberQueueRef: React.MutableRefObject<{ fromId: string; z: number; laneX: number }[]>;
  externalMeleeQueueRef: React.MutableRefObject<ExternalMeleeEvent[]>;
  onLeave: () => void;
  onRematch: () => void;
}

function detectTouchDefault(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(window.matchMedia?.('(pointer: coarse)').matches) || window.innerWidth < 860;
}

export function RaceArena({
  isOnline,
  themeId,
  fillBots,
  players,
  selfId,
  room,
  client,
  pingMs,
  countdownSec,
  externalPeersRef,
  externalOilQueueRef,
  externalGeberQueueRef,
  externalMeleeQueueRef,
  onLeave,
  onRematch,
}: RaceArenaProps) {
  const isHost = !isOnline || room?.hostId === selfId;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<SlametRiyadi3DEngine | null>(null);
  const roomPhaseRef = useRef(room?.phase);
  const racersRef = useRef<RacerState[]>([]);
  const trafficRef = useRef<TrafficVehicle[]>([]);
  const cratesRef = useRef<ItemCrateState[]>([]);
  const oilsRef = useRef<OilSlick[]>([]);
  const barricadesRef = useRef<RoadBarricade[]>([]);
  const railbusZRef = useRef(12000);
  const trainWarnedRef = useRef(false);
  const shakeRef = useRef(0);
  const hitstopTimerRef = useRef(0);
  const raceElapsedMsRef = useRef(0);
  const soloFinishRef = useRef<FinishEntry[]>([]);
  const soloCountdownRef = useRef(isOnline ? 0 : 3);
  const lastBeepSecRef = useRef(-1);
  const lastZoneRef = useRef('');
  const popupTimerRef = useRef<number | null>(null);

  const keyInputRef = useRef({
    left: false,
    right: false,
    throttle: false,
    brake: false,
    nos: false,
  });
  const touchInputRef = useRef<TouchInputState>({
    left: false,
    right: false,
    throttle: false,
    brake: false,
    nos: false,
  });
  const pendingItemUseRef = useRef(false);
  const pendingMeleeRef = useRef<Exclude<MeleeAction, 'none'> | 'auto_punch' | 'auto_kick' | null>(null);
  const autoGasRef = useRef(true);

  const [qualityTier, setQualityTier] = useState<QualityTier>('ultra');
  const [showTouch, setShowTouch] = useState<boolean>(() => detectTouchDefault());
  const [autoGas, setAutoGas] = useState(true);
  const [localCountdown, setLocalCountdown] = useState(isOnline ? countdownSec : 3);
  const [localFinishOrder, setLocalFinishOrder] = useState<FinishEntry[]>([]);
  const [centerPopup, setCenterPopup] = useState<{ text: string; color: string } | null>(null);
  const [hud, setHud] = useState<{
    position: number;
    total: number;
    distanceKm: number;
    zoneName: string;
    speedKmh: number;
    nosGauge: number;
    nosTier: 0 | 1 | 2 | 3;
    balance: number;
    takedowns: number;
    targetSide: -1 | 1 | null;
    item: ItemKind | null;
  }>({
    position: 1,
    total: 6,
    distanceKm: 0,
    zoneName: 'STASIUN PURWOSARI',
    speedKmh: 0,
    nosGauge: 48,
    nosTier: 0,
    balance: 100,
    takedowns: 0,
    targetSide: null,
    item: null,
  });

  // Sync live phase ref WITHOUT re-mounting the Three.js WebGL Engine!
  useEffect(() => {
    roomPhaseRef.current = room?.phase;
  }, [room?.phase]);

  useEffect(() => {
    autoGasRef.current = autoGas;
  }, [autoGas]);

  useEffect(() => {
    engineRef.current?.setQualityTier(qualityTier);
  }, [qualityTier]);

  const showPopup = useCallback((text: string, color: string, durMs = 1150) => {
    setCenterPopup({ text, color });
    if (popupTimerRef.current !== null) window.clearTimeout(popupTimerRef.current);
    popupTimerRef.current = window.setTimeout(() => setCenterPopup(null), durMs);
  }, []);

  useEffect(() => {
    if (isOnline) {
      setLocalCountdown(countdownSec);
      if (countdownSec > 0 && countdownSec !== lastBeepSecRef.current) {
        lastBeepSecRef.current = countdownSec;
        playCountdownBeep(false);
      } else if (countdownSec === 0 && lastBeepSecRef.current > 0) {
        lastBeepSecRef.current = 0;
        playCountdownBeep(true);
        showPopup('GAS POLL!!', POPUP_COLORS.go, 950);
      }
    }
  }, [countdownSec, isOnline, showPopup]);

  useEffect(() => {
    const initial: RacerState[] = players.map((p) =>
      createRacer3D({
        id: p.id,
        name: p.name,
        bike: p.bike,
        color: p.color,
        isBot: p.isBot,
        slot: p.slot,
      }),
    );

    if (fillBots) {
      const botCount = Math.max(0, MAX_ROOM_PLAYERS - initial.length);
      for (let i = 0; i < botCount; i += 1) {
        const bp = BOT_PROFILES[i % BOT_PROFILES.length]!;
        const slot = initial.length;
        initial.push(
          createRacer3D({
            id: `bot-${i + 1}`,
            name: bp.name,
            bike: bp.bike,
            color: RIDER_COLORS[slot % RIDER_COLORS.length] ?? RIDER_COLORS[0]!,
            isBot: true,
            slot,
          }),
        );
      }
    }

    racersRef.current = initial;
    trafficRef.current = createInitialTraffic();
    cratesRef.current = SLAMET_RIYADI.itemSpots.map((s) => ({
      id: s.id,
      z: s.z,
      laneX: s.laneX,
      respawnTimer: 0,
    }));
    oilsRef.current = [];
    barricadesRef.current = createInitialBarricades();
    soloFinishRef.current = [];
    setLocalFinishOrder([]);
    railbusZRef.current = 12000;
    trainWarnedRef.current = false;
    raceElapsedMsRef.current = 0;
    lastZoneRef.current = '';

    return () => {
      stopEngineHum();
      if (popupTimerRef.current !== null) window.clearTimeout(popupTimerRef.current);
    };
  }, [fillBots, players]);

  useEffect(() => {
    if (isOnline) return;
    soloCountdownRef.current = 3;
    setLocalCountdown(3);
    playCountdownBeep(false);
    const id = window.setInterval(() => {
      soloCountdownRef.current -= 1;
      setLocalCountdown(Math.max(0, soloCountdownRef.current));
      if (soloCountdownRef.current > 0) {
        playCountdownBeep(false);
      } else {
        playCountdownBeep(true);
        showPopup('GAS POLL!!', POPUP_COLORS.go, 950);
        window.clearInterval(id);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [isOnline, showPopup]);

  const triggerItem = useCallback(
    (racer: RacerState) => {
      if (!racer.item) return;
      const item = racer.item;
      racer.item = null;

      if (item === 'nitro') {
        racer.nitroTimer = NITRO_DURATION;
        racer.nosGauge = Math.min(100, racer.nosGauge + 35);
        if (racer.id === selfId) {
          playNitroWhoosh();
          shakeRef.current = Math.max(shakeRef.current, 6);
          showPopup('NGEBUUUT!!', POPUP_COLORS.nitro);
        }
      } else if (item === 'geber') {
        racer.geberVisualTimer = 0.45;
        if (racer.id === selfId) {
          playGeberBrong();
          shakeRef.current = Math.max(shakeRef.current, 10);
          showPopup('BRONG!!', POPUP_COLORS.geber);
        }
        for (const target of racersRef.current) {
          applyGeberImpulse3D(racer.z, racer.laneX, racer.id, target);
        }
      } else if (item === 'oli') {
        const dropZ = Math.max(0, racer.z - 160);
        if (!isOnline) {
          oilsRef.current.push({
            id: `oil-${racer.id}-${Date.now()}`,
            z: dropZ,
            laneX: racer.laneX,
            ownerId: racer.id,
            createdAt: raceElapsedMsRef.current,
          });
        }
        if (racer.id === selfId) showPopup('OLI TUMPAH!', POPUP_COLORS.oli);
        if (isOnline && racer.id === selfId && client) {
          client.useItem('oli', dropZ, racer.laneX);
          return;
        }
      }

      if (isOnline && (racer.id === selfId || (isHost && racer.isBot)) && client) {
        client.useItem(item, racer.z, racer.laneX);
      }
    },
    [client, isHost, isOnline, selfId, showPopup],
  );

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') keyInputRef.current.left = true;
      if (k === 'arrowright' || k === 'd') keyInputRef.current.right = true;
      if (k === 'arrowup' || k === 'w') keyInputRef.current.throttle = true;
      if (k === 'arrowdown' || k === 's') keyInputRef.current.brake = true;
      if (e.code === 'Space') {
        e.preventDefault();
        keyInputRef.current.nos = true;
      }
      if (k === 'q') pendingMeleeRef.current = 'punch_l';
      if (k === 'e') pendingMeleeRef.current = 'punch_r';
      if (k === 'f') pendingMeleeRef.current = 'auto_kick';
      if (k === 'x' || k === 'j') pendingItemUseRef.current = true;
    };
    const onUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') keyInputRef.current.left = false;
      if (k === 'arrowright' || k === 'd') keyInputRef.current.right = false;
      if (k === 'arrowup' || k === 'w') keyInputRef.current.throttle = false;
      if (k === 'arrowdown' || k === 's') keyInputRef.current.brake = false;
      if (e.code === 'Space') keyInputRef.current.nos = false;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, []);

  // Main Three.js Engine mounts ONCE per room/race — ZERO teardown on phase transitions!
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new SlametRiyadi3DEngine(canvas, SLAMET_RIYADI, themeId, qualityTier);
    engineRef.current = engine;

    const onResize = () => engine.resize();
    window.addEventListener('resize', onResize);

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let lastTime = performance.now();
    let totalTime = 0;
    let syncTimer = 0;
    let hudTimer = 0;

    const loop = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      totalTime += rawDt;

      if (hitstopTimerRef.current > 0) {
        hitstopTimerRef.current = Math.max(0, hitstopTimerRef.current - rawDt);
        engine.renderFrame({
          racers: racersRef.current,
          selfId,
          traffic: trafficRef.current,
          crates: cratesRef.current,
          oilSlicks: oilsRef.current,
          barricades: barricadesRef.current,
          railbusZ: railbusZRef.current,
          dt: 0,
          time: totalTime,
          shakeIntensity: shakeRef.current,
          prefersReducedMotion: prefersReduced,
        });
        rafId = window.requestAnimationFrame(loop);
        return;
      }

      const dt = rawDt;

      if (externalOilQueueRef.current.length > 0) {
        oilsRef.current.push(...externalOilQueueRef.current.splice(0));
        if (oilsRef.current.length > 20) oilsRef.current.splice(0, oilsRef.current.length - 20);
      }
      if (externalGeberQueueRef.current.length > 0) {
        for (const b of externalGeberQueueRef.current.splice(0)) {
          const me = racersRef.current.find((r) => r.id === selfId);
          if (me && b.fromId !== selfId) {
            if (applyGeberImpulse3D(b.z, b.laneX, b.fromId, me)) {
              playGeberBrong();
              shakeRef.current = Math.max(shakeRef.current, 10);
              showPopup('DI-GEBER!', POPUP_COLORS.warn);
            }
          }
          const src = racersRef.current.find((r) => r.id === b.fromId);
          if (src) src.geberVisualTimer = 0.45;
        }
      }
      if (externalMeleeQueueRef.current.length > 0) {
        for (const ev of externalMeleeQueueRef.current.splice(0)) {
          const attacker = racersRef.current.find((r) => r.id === ev.fromId);
          if (attacker) {
            const res = performMeleeAttack(attacker, ev.action, racersRef.current, raceElapsedMsRef.current);
            if (res.hitTarget) {
              engine.emitMeleeSparks(res.impactLaneX, res.impactZ, res.takedown ? 0xe879f9 : 0xffa500, res.takedown ? 30 : 16);
              if (res.hitTarget.id === selfId) {
                playMeleeImpact(res.takedown);
                shakeRef.current = Math.max(shakeRef.current, res.takedown ? 14 : 7);
                showPopup(res.takedown ? 'TERJATUH!' : 'DISENGGOL!', POPUP_COLORS.warn);
              }
            }
          }
        }
      }

      if (isOnline) {
        for (const [fromId, list] of externalPeersRef.current.entries()) {
          if (fromId === selfId) continue;
          for (const wire of list) {
            if (wire.id === selfId) continue;
            const target = racersRef.current.find((r) => r.id === wire.id);
            if (!target) continue;
            target.z += (wire.z - target.z) * 0.34;
            target.laneX += (wire.laneX - target.laneX) * 0.34;
            target.y += ((wire.y ?? 0) - target.y) * 0.4;
            target.pitch = wire.pitch ?? 0;
            target.rollSpin = wire.rollSpin ?? 0;
            target.speed = wire.speed;
            target.steer = wire.steer;
            target.finished = wire.finished;
            target.nitroTimer = wire.nitroTimer;
            target.nosTier = (wire.nosTier ?? 0) as 0 | 1 | 2 | 3;
            target.balance = wire.balance ?? 100;
            target.takedownCount = wire.takedownCount ?? 0;
            target.spinTimer = wire.spinTimer;
            target.geberVisualTimer = Math.max(target.geberVisualTimer, wire.geberVisualTimer);
          }
        }
      }

      const racing = isOnline ? roomPhaseRef.current === 'racing' : soloCountdownRef.current <= 0;

      if (racing) {
        raceElapsedMsRef.current += dt * 1000;

        for (const car of trafficRef.current) {
          car.z += car.speed * dt;
          if (car.z > SLAMET_RIYADI.totalZ - 3000) car.z = 2200;
        }

        railbusZRef.current += 660 * dt;
        const myBike = racersRef.current.find((r) => r.id === selfId);
        if (myBike) {
          const distToTrain = railbusZRef.current - myBike.z;
          if (distToTrain > 1400 && distToTrain < 3800 && !trainWarnedRef.current) {
            trainWarnedRef.current = true;
            playTrainHorn();
            showPopup('AWAS KERETA BATARA KRESNA!', POPUP_COLORS.warn, 1600);
          }
          if (railbusZRef.current < myBike.z - 2500) {
            railbusZRef.current = Math.min(SLAMET_RIYADI.totalZ - 2000, myBike.z + 12500);
            trainWarnedRef.current = false;
          }
        }

        for (const crate of cratesRef.current) {
          if (crate.respawnTimer > 0) crate.respawnTimer = Math.max(0, crate.respawnTimer - dt);
        }

        const racers = racersRef.current;
        for (const r of racers) {
          const locallyControlled = r.id === selfId || (isHost && r.isBot);
          if (!locallyControlled) continue;

          const input = r.isBot
            ? computeBotInput3D(r, racers, trafficRef.current, oilsRef.current, barricadesRef.current)
            : {
                left: keyInputRef.current.left || touchInputRef.current.left,
                right: keyInputRef.current.right || touchInputRef.current.right,
                throttle:
                  autoGasRef.current ||
                  keyInputRef.current.throttle ||
                  touchInputRef.current.throttle,
                brake: keyInputRef.current.brake || touchInputRef.current.brake,
                nos: keyInputRef.current.nos || touchInputRef.current.nos,
                useItem: pendingItemUseRef.current,
              };

          if (!r.isBot && pendingItemUseRef.current) pendingItemUseRef.current = false;
          if (input.useItem && r.item && !r.finished) triggerItem(r);

          if (!r.isBot && pendingMeleeRef.current) {
            const req = pendingMeleeRef.current;
            pendingMeleeRef.current = null;
            let action: Exclude<MeleeAction, 'none'> = 'punch_r';
            if (req === 'auto_punch' || req === 'auto_kick') {
              const near = findNearestMeleeTarget(r, racers);
              const side = near?.side ?? (input.left ? -1 : 1);
              action =
                req === 'auto_kick'
                  ? side < 0
                    ? 'kick_l'
                    : 'kick_r'
                  : side < 0
                    ? 'punch_l'
                    : 'punch_r';
            } else {
              action = req;
            }
            const isKick = action === 'kick_l' || action === 'kick_r';
            playMeleeSwing(isKick);
            const res = performMeleeAttack(r, action, racers, raceElapsedMsRef.current);
            if (res.hitTarget) {
              playMeleeImpact(res.takedown);
              engine.emitMeleeSparks(
                res.impactLaneX,
                res.impactZ,
                res.takedown ? 0xe879f9 : 0xffa500,
                res.takedown ? 34 : 18,
              );
              shakeRef.current = Math.max(shakeRef.current, res.takedown ? 12 : 6);
              if (res.takedown) {
                hitstopTimerRef.current = 0.085;
                engine.emitLandingVfx(res.hitTarget.laneX, res.hitTarget.z, true);
                showPopup('TAKEDOWN!! +40% NOS', POPUP_COLORS.shock);
              } else {
                showPopup(isKick ? 'TENDANG!! +25% NOS' : 'PUKUL! +15% NOS', POPUP_COLORS.geber);
              }
              if (isOnline && client) {
                client.sendMeleeStrike(res.hitTarget.id, action, r.z, r.laneX);
              }
            }
          } else if (r.isBot && (input.punchLeft || input.punchRight)) {
            const botAct = input.punchLeft ? 'punch_l' : 'punch_r';
            const res = performMeleeAttack(r, botAct, racers, raceElapsedMsRef.current);
            if (res.hitTarget) {
              engine.emitMeleeSparks(res.impactLaneX, res.impactZ, 0xffa500, 12);
              if (res.hitTarget.id === selfId) {
                playMeleeImpact(res.takedown);
                shakeRef.current = Math.max(shakeRef.current, res.takedown ? 12 : 7);
                showPopup(res.takedown ? 'TERJATUH!' : 'DISENGGOL!', POPUP_COLORS.warn);
              }
            }
          }

          const res = stepRacer3D(
            r,
            input,
            SLAMET_RIYADI,
            racers,
            trafficRef.current,
            oilsRef.current,
            dt,
            raceElapsedMsRef.current,
            railbusZRef.current,
            barricadesRef.current,
          );

          if (res.hitBarricade === 'smashed' && r.id === selfId) {
            playMeleeImpact(true);
            engine.emitBarricadeSmashVfx(r.laneX, r.z);
            shakeRef.current = Math.max(shakeRef.current, 8);
            showPopup('BARIER HANCUR! +12% NOS', POPUP_COLORS.shock);
          } else if (res.hitBarricade === 'bump' && r.id === selfId) {
            playOilSpin();
            engine.emitMeleeSparks(r.laneX, r.z, 0xff6a00, 18);
            shakeRef.current = Math.max(shakeRef.current, 10);
            showPopup('AWAS BARIER!', POPUP_COLORS.warn);
          }

          if (res.rampLaunched && r.id === selfId) {
            playRampJump();
            engine.emitLandingVfx(r.laneX, r.z, false);
            showPopup(res.barrelRollLaunched ? 'BARREL ROLL!' : 'AIR TIME!', POPUP_COLORS.shock);
          }
          if (res.landedHard && r.id === selfId) {
            playHardLanding();
            shakeRef.current = Math.max(shakeRef.current, res.barrelRollLanded ? 9 : 6);
            engine.emitLandingVfx(r.laneX, r.z, true);
            if (res.barrelRollLanded) showPopup('STUNT +45% NOS!', POPUP_COLORS.shock);
          }
          if (res.boostPadHit && r.id === selfId) {
            playNitroWhoosh();
            showPopup('BOOST PAD!!', POPUP_COLORS.nitro);
          }
          if (res.takedownAttackerId === selfId) {
            playMeleeImpact(true);
            hitstopTimerRef.current = 0.085;
            shakeRef.current = Math.max(shakeRef.current, 12);
            showPopup(res.hitRailbus ? 'RAIL TAKEDOWN!!' : 'TAKEDOWN!!', POPUP_COLORS.shock);
          } else if (res.hitRailbus && r.id === selfId) {
            playMeleeImpact(true);
            shakeRef.current = Math.max(shakeRef.current, 16);
            showPopup('TERTABRAK KERETA!', POPUP_COLORS.warn);
          }

          if (!r.item) {
            for (const crate of cratesRef.current) {
              if (crate.respawnTimer > 0) continue;
              if (Math.abs(r.z - crate.z) < 160 && Math.abs(r.laneX - crate.laneX) < 0.34) {
                crate.respawnTimer = 4.5;
                r.item = rollRandomItem();
                if (r.id === selfId) {
                  playPickupItem();
                  showPopup(
                    r.item === 'nitro' ? 'ITEM: NITRO!' : r.item === 'geber' ? 'ITEM: GEBER!' : 'ITEM: OLI!',
                    POPUP_COLORS.geber,
                  );
                }
                break;
              }
            }
          }

          if (res.hitOil && r.id === selfId) {
            playOilSpin();
            shakeRef.current = Math.max(shakeRef.current, 9);
            showPopup('KEPLESET OLI!', POPUP_COLORS.oli);
          }
          if (res.hitTrafficKind && r.id === selfId) {
            playOilSpin();
            shakeRef.current = Math.max(shakeRef.current, 10);
            showPopup(
              res.hitTrafficKind === 'becak'
                ? 'AWAS BECAK!'
                : res.hitTrafficKind === 'bst'
                  ? 'AWAS BUS BST!'
                  : res.hitTrafficKind === 'angkot'
                    ? 'AWAS ANGKOT!'
                    : 'AWAS OJOL!',
              POPUP_COLORS.warn,
            );
          }

          if (res.finishedNow) {
            const ft = r.finishTimeMs ?? Math.round(raceElapsedMsRef.current);
            if (r.id === selfId) playFinishFanfare();
            if (isOnline && client) {
              client.reportFinish(r.id, ft, r.takedownCount);
            } else {
              soloFinishRef.current.push({
                playerId: r.id,
                name: r.name,
                bike: r.bike,
                color: r.color,
                isBot: r.isBot,
                finishTimeMs: ft,
                takedowns: r.takedownCount,
              });
              // When the solo player finishes, project trailing bots so podium is always a full 1st-6th table!
              if (r.id === selfId) {
                for (const other of racers) {
                  if (other.id === selfId || other.finished) continue;
                  const already = soloFinishRef.current.some((e) => e.playerId === other.id);
                  if (already) continue;
                  const remZ = Math.max(0, SLAMET_RIYADI.totalZ - other.z);
                  const projMs = ft + Math.round((remZ / Math.max(550, other.speed)) * 1000);
                  soloFinishRef.current.push({
                    playerId: other.id,
                    name: other.name,
                    bike: other.bike,
                    color: other.color,
                    isBot: other.isBot,
                    finishTimeMs: projMs,
                    takedowns: other.takedownCount,
                  });
                }
                soloFinishRef.current.sort((a, b) => a.finishTimeMs - b.finishTimeMs);
                setLocalFinishOrder([...soloFinishRef.current]);
              }
            }
          }
        }

        const me = racersRef.current.find((r) => r.id === selfId);
        if (me) {
          const zName = getCurrentZoneName(me.z);
          if (zName !== lastZoneRef.current && lastZoneRef.current !== '') {
            showPopup(zName, POPUP_COLORS.geber);
          }
          lastZoneRef.current = zName;
        }

        if (isOnline && client) {
          syncTimer += dt;
          if (syncTimer >= 0.05) {
            syncTimer = 0;
            const payload: PeerRacerWire[] = racersRef.current
              .filter((r) => r.id === selfId || (isHost && r.isBot))
              .map((r) => ({
                id: r.id,
                name: r.name,
                bike: r.bike,
                color: r.color,
                isBot: r.isBot,
                z: Math.round(r.z),
                laneX: Math.round(r.laneX * 1000) / 1000,
                y: Math.round(r.y * 100) / 100,
                pitch: Math.round(r.pitch * 100) / 100,
                rollSpin: Math.round(r.rollSpin * 100) / 100,
                speed: Math.round(r.speed),
                steer: Math.round(r.steer * 100) / 100,
                finished: r.finished,
                nitroTimer: Math.round(r.nitroTimer * 100) / 100,
                nosTier: r.nosTier,
                balance: Math.round(r.balance),
                meleeAction: r.meleeAction,
                takedownCount: r.takedownCount,
                spinTimer: Math.round(r.spinTimer * 100) / 100,
                geberVisualTimer: Math.round(r.geberVisualTimer * 100) / 100,
              }));
            if (payload.length > 0) client.syncRacers(payload);
          }
        }
      }

      shakeRef.current = Math.max(0, shakeRef.current - dt * 24);

      const me = racersRef.current.find((r) => r.id === selfId);
      if (me && racing) updateEngineHum(me.speed * 0.34, Math.max(me.nosTier, me.nitroTimer > 0 ? 2 : 0));
      else stopEngineHum();

      engine.renderFrame({
        racers: racersRef.current,
        selfId,
        traffic: trafficRef.current,
        crates: cratesRef.current,
        oilSlicks: oilsRef.current,
        barricades: barricadesRef.current,
        railbusZ: railbusZRef.current,
        dt,
        time: totalTime,
        shakeIntensity: shakeRef.current,
        prefersReducedMotion: prefersReduced,
      });

      hudTimer += dt;
      if (hudTimer >= 0.08 && me) {
        hudTimer = 0;
        const standings = [...racersRef.current].sort((a, b) => {
          if (a.finished && b.finished) return (a.finishTimeMs ?? 0) - (b.finishTimeMs ?? 0);
          if (a.finished) return -1;
          if (b.finished) return 1;
          return b.z - a.z;
        });
        const pos = standings.findIndex((r) => r.id === selfId) + 1;
        const near = findNearestMeleeTarget(me, racersRef.current);
        setHud({
          position: pos > 0 ? pos : 1,
          total: racersRef.current.length,
          distanceKm: me.z / (UNITS_PER_METER * 1000),
          zoneName: getCurrentZoneName(me.z),
          speedKmh: Math.round(me.speed * 0.145),
          nosGauge: me.nosGauge,
          nosTier: me.nosTier,
          balance: me.balance,
          takedowns: me.takedownCount,
          targetSide: near ? near.side : null,
          item: me.item,
        });
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      stopEngineHum();
      engine.dispose();
      engineRef.current = null;
    };
    // qualityTier updated live via setQualityTier; room phase read via roomPhaseRef!
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    client,
    externalGeberQueueRef,
    externalMeleeQueueRef,
    externalOilQueueRef,
    externalPeersRef,
    isHost,
    isOnline,
    selfId,
    showPopup,
    themeId,
    triggerItem,
  ]);

  const finishOrder = isOnline ? room?.finishOrder ?? [] : localFinishOrder;
  const showPodium =
    (isOnline && room?.phase === 'finished') || (!isOnline && localFinishOrder.length > 0);

  const cycleQuality = () => {
    setQualityTier((prev) => (prev === 'lite' ? 'balanced' : prev === 'balanced' ? 'ultra' : 'lite'));
  };

  return (
    <div className="fixed inset-0 w-full h-[100dvh] bg-[var(--race-bg)] overflow-hidden">
      <canvas
        ref={canvasRef}
        className="w-full h-full block"
        aria-label="Arena balapan 3D Jalan Slamet Riyadi Solo"
      />

      <RaceHud
        position={hud.position}
        totalRacers={hud.total}
        distanceKm={hud.distanceKm}
        totalKm={SLAMET_RIYADI.totalMeters / 1000}
        zoneName={hud.zoneName}
        speedKmh={hud.speedKmh}
        nosGauge={hud.nosGauge}
        nosTier={hud.nosTier}
        balance={hud.balance}
        takedowns={hud.takedowns}
        targetSide={hud.targetSide}
        item={hud.item}
        roomCode={isOnline ? room?.roomCode ?? null : null}
        pingMs={pingMs}
        countdownSec={localCountdown}
        qualityTier={qualityTier}
        showTouch={showTouch}
        centerPopup={centerPopup}
        onToggleTouch={() => setShowTouch((v) => !v)}
        onCycleQuality={cycleQuality}
        onLeave={onLeave}
      />

      {showTouch && (
        <TouchControls
          autoGas={autoGas}
          nosGauge={hud.nosGauge}
          nosTier={hud.nosTier}
          targetInRange={hud.targetSide !== null}
          item={hud.item}
          onToggleAutoGas={() => setAutoGas((v) => !v)}
          onSetInput={(key, active) => {
            touchInputRef.current[key] = active;
          }}
          onPunch={() => {
            pendingMeleeRef.current = 'auto_punch';
          }}
          onKick={() => {
            pendingMeleeRef.current = 'auto_kick';
          }}
          onUseItem={() => {
            pendingItemUseRef.current = true;
          }}
        />
      )}

      {showPodium && (
        <PodiumOverlay
          finishOrder={finishOrder}
          selfId={selfId}
          isOnline={isOnline}
          isHost={isHost}
          onRematch={onRematch}
          onLeave={onLeave}
        />
      )}
    </div>
  );
}
