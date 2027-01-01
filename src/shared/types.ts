export type BikeType = 'bebek' | 'matic' | 'sport' | 'vespa';
export type TimeThemeId = 'pagi' | 'senja' | 'malam';
export type ItemKind = 'nitro' | 'oli' | 'geber';
export type RoomPhase = 'lobby' | 'countdown' | 'racing' | 'finished';
export type MeleeAction = 'none' | 'punch_l' | 'punch_r' | 'kick_l' | 'kick_r';
export type QualityTier = 'lite' | 'balanced' | 'ultra';

export type RoadPropKind =
  | 'hotel'
  | 'mall'
  | 'ruko'
  | 'joglo'
  | 'tree'
  | 'lamp'
  | 'lampion'
  | 'angkringan'
  | 'gate_start'
  | 'gate_landmark'
  | 'gate_finish';

export type TrafficKind = 'becak' | 'angkot' | 'ojol' | 'bst';

export interface BikeSpec {
  id: BikeType;
  label: string;
  tagline: string;
  maxSpeed: number;
  accel: number;
  steerSpeed: number;
  meleePower: number;
  maxBalance: number;
  nosGain: number;
  color: string;
  accentColor: string;
}

export interface RoadProp {
  kind: RoadPropKind;
  offset: number;
  scale: number;
  color: string;
  label?: string;
}

export interface RoadSegment {
  index: number;
  z: number;
  curve: number;
  hillY: number;
  landmarkLabel?: string;
  props: RoadProp[];
}

export interface RoadRamp {
  id: number;
  z: number;
  laneX: number;
  width: number; // in meters
  length: number; // in meters
  barrelRoll: boolean;
}

export interface BoostPad {
  id: number;
  z: number;
  laneX: number;
}

export interface RoadBarricade {
  id: number;
  z: number;
  laneX: number;
  smashed: boolean;
}

export interface SlametRiyadiZone {
  id: string;
  name: string;
  startM: number;
  endM: number;
}

export interface SlametRiyadiRoute {
  name: string;
  segmentLength: number;
  totalSegments: number;
  totalZ: number;
  totalMeters: number;
  roadHalfWidth: number;
  segments: RoadSegment[];
  zones: SlametRiyadiZone[];
  itemSpots: { id: number; z: number; laneX: number }[];
  ramps: RoadRamp[];
  boostPads: BoostPad[];
  barricades: RoadBarricade[];
}

export interface TrafficVehicle {
  id: number;
  kind: TrafficKind;
  z: number;
  laneX: number;
  speed: number;
  color: string;
}

export interface PlayerInfo {
  id: string;
  name: string;
  bike: BikeType;
  color: string;
  isBot: boolean;
  isHost: boolean;
  slot: number;
}

export interface RacerState {
  id: string;
  name: string;
  bike: BikeType;
  color: string;
  isBot: boolean;
  z: number;
  laneX: number; // -1..+1 asphalt (-8m..+8m), >1.02 Rel Batara Kresna, <-1.04 Citywalk Utara
  y: number; // vertical jump height in meters (0 = ground)
  vy: number; // vertical velocity in m/s
  pitch: number; // radians
  rollSpin: number; // radians (barrel roll)
  airborne: boolean;
  stuntSpinning: boolean;
  speed: number;
  steer: number; // -1..+1 lean visual
  finished: boolean;
  finishTimeMs: number | null;
  item: ItemKind | null;
  nitroTimer: number;
  nosGauge: number; // 0..100
  nosTier: 0 | 1 | 2 | 3;
  spinTimer: number;
  geberVisualTimer: number;
  slipstreamActive: boolean;
  onRailTrack: boolean;
  offRoadLeft: boolean;
  invulnTimer: number;
  balance: number; // 0..100 stability
  wobbleTimer: number;
  wipeoutTimer: number;
  meleeAction: MeleeAction;
  meleeTimer: number;
  meleeCooldown: number;
  takedownCount: number;
  lastAttackerId: string | null;
  lastAttackedAtMs: number;
}

export interface RaceInput {
  throttle: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
  useItem: boolean;
  nos?: boolean;
  punchLeft?: boolean;
  punchRight?: boolean;
  kick?: boolean;
}

export interface OilSlick {
  id: string;
  z: number;
  laneX: number;
  ownerId: string;
  createdAt: number;
}

export interface ItemCrateState {
  id: number;
  z: number;
  laneX: number;
  respawnTimer: number;
}

export interface FinishEntry {
  playerId: string;
  name: string;
  bike: BikeType;
  color: string;
  isBot: boolean;
  finishTimeMs: number;
  takedowns?: number;
}

export interface RoomSettings {
  themeId: TimeThemeId;
  fillBots: boolean;
}

export interface RoomSnapshot {
  roomCode: string;
  phase: RoomPhase;
  hostId: string;
  settings: RoomSettings;
  players: PlayerInfo[];
  countdownSec: number;
  raceStartAtMs: number;
  finishOrder: FinishEntry[];
}
