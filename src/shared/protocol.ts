import { z } from 'zod';
import type { BikeType } from './types';

export const MAX_WS_BYTES = 4096;
export const MAX_ROOM_PLAYERS = 6;

export const BIKE_TYPES = ['bebek', 'matic', 'sport', 'vespa'] as const;
export const THEME_IDS = ['pagi', 'senja', 'malam'] as const;
export const ITEM_KINDS = ['nitro', 'oli', 'geber'] as const;
export const MELEE_ACTIONS = ['none', 'punch_l', 'punch_r', 'kick_l', 'kick_r'] as const;
export const STRIKE_ACTIONS = ['punch_l', 'punch_r', 'kick_l', 'kick_r'] as const;

export const RIDER_COLORS: readonly string[] = [
  '#e62e2d',
  '#06b6d4',
  '#22c55e',
  '#fbbf24',
  '#ff6a00',
  '#e879f9',
] as const;

export const BOT_PROFILES: readonly { name: string; bike: BikeType }[] = [
  { name: 'Bot Mas Joko', bike: 'bebek' },
  { name: 'Bot Mbak Sri', bike: 'matic' },
  { name: 'Bot Roni', bike: 'sport' },
  { name: 'Bot Cak Slamet', bike: 'vespa' },
  { name: 'Bot Bagus', bike: 'sport' },
] as const;

export function sanitizeRoomCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4);
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 4; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)] ?? 'A';
  }
  return out;
}

export function sanitizeNickname(raw: string): string {
  const cleaned = raw
    .replace(/[<>&"'`]/g, '')
    .trim()
    .slice(0, 14);
  return cleaned.length > 0 ? cleaned : 'Pembalap';
}

const BikeEnum = z.enum(BIKE_TYPES);
const ThemeEnum = z.enum(THEME_IDS);
const ItemEnum = z.enum(ITEM_KINDS);
const MeleeEnum = z.enum(MELEE_ACTIONS);
const StrikeEnum = z.enum(STRIKE_ACTIONS);

export const PeerRacerWireSchema = z
  .object({
    id: z.string().min(1).max(32),
    name: z.string().min(1).max(16),
    bike: BikeEnum,
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    isBot: z.boolean(),
    z: z.number().finite().min(0).max(200_000),
    laneX: z.number().finite().min(-2).max(2.5),
    y: z.number().finite().min(0).max(20).optional().default(0),
    pitch: z.number().finite().min(-2).max(2).optional().default(0),
    rollSpin: z.number().finite().min(-20).max(20).optional().default(0),
    speed: z.number().finite().min(0).max(3500),
    steer: z.number().finite().min(-2).max(2),
    finished: z.boolean(),
    nitroTimer: z.number().finite().min(0).max(10),
    nosTier: z.number().int().min(0).max(3).optional().default(0),
    balance: z.number().finite().min(0).max(100).optional().default(100),
    meleeAction: MeleeEnum.optional().default('none'),
    takedownCount: z.number().int().min(0).max(99).optional().default(0),
    spinTimer: z.number().finite().min(0).max(10),
    geberVisualTimer: z.number().finite().min(0).max(10),
  })
  .strict();

export const ClientMessageSchema = z.discriminatedUnion('type', [
  z
    .object({
      type: z.literal('join'),
      name: z.string().min(1).max(24),
      bike: BikeEnum,
    })
    .strict(),
  z
    .object({
      type: z.literal('update_profile'),
      name: z.string().min(1).max(24),
      bike: BikeEnum,
    })
    .strict(),
  z
    .object({
      type: z.literal('update_settings'),
      themeId: ThemeEnum,
      fillBots: z.boolean(),
    })
    .strict(),
  z.object({ type: z.literal('start_race') }).strict(),
  z.object({ type: z.literal('rematch') }).strict(),
  z
    .object({
      type: z.literal('state_sync'),
      racers: z.array(PeerRacerWireSchema).min(1).max(MAX_ROOM_PLAYERS),
    })
    .strict(),
  z
    .object({
      type: z.literal('use_item'),
      item: ItemEnum,
      z: z.number().finite().min(0).max(200_000),
      laneX: z.number().finite().min(-2).max(2.5),
    })
    .strict(),
  z
    .object({
      type: z.literal('melee_strike'),
      targetId: z.string().min(1).max(32),
      action: StrikeEnum,
      attackerZ: z.number().finite().min(0).max(200_000),
      attackerLaneX: z.number().finite().min(-2).max(2.5),
    })
    .strict(),
  z
    .object({
      type: z.literal('lap_finish'),
      racerId: z.string().min(1).max(32),
      finishTimeMs: z.number().finite().min(500).max(3_600_000),
      takedowns: z.number().int().min(0).max(99).optional().default(0),
    })
    .strict(),
  z
    .object({
      type: z.literal('ping'),
      t: z.number().finite(),
    })
    .strict(),
]);

export type ClientMessage = z.infer<typeof ClientMessageSchema>;
export type PeerRacerWire = z.infer<typeof PeerRacerWireSchema>;

export function parseClientMessage(raw: string): ClientMessage | null {
  if (raw.length > MAX_WS_BYTES) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    const res = ClientMessageSchema.safeParse(parsed);
    return res.success ? res.data : null;
  } catch {
    return null;
  }
}
