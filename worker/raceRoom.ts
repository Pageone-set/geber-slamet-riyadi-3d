import { DurableObject } from 'cloudflare:workers';
import {
  MAX_ROOM_PLAYERS,
  parseClientMessage,
  RIDER_COLORS,
  sanitizeNickname,
  type ClientMessage,
} from '../src/shared/protocol';
import type {
  FinishEntry,
  PlayerInfo,
  RoomPhase,
  RoomSettings,
  RoomSnapshot,
  TimeThemeId,
} from '../src/shared/types';

export interface Env {
  ASSETS: Fetcher;
  RACE_ROOM: DurableObjectNamespace<RaceRoom>;
}

interface WsAttachment {
  playerId: string;
}

interface PersistedRoom {
  roomCode: string;
  phase: RoomPhase;
  hostId: string;
  settings: RoomSettings;
  players: PlayerInfo[];
  countdownSec: number;
  raceStartAtMs: number;
  finishOrder: FinishEntry[];
}

const VALID_THEMES = new Set<TimeThemeId>(['pagi', 'senja', 'malam']);

function normalizeRoom(raw: Partial<PersistedRoom>): PersistedRoom {
  const rawTheme = (raw.settings as Partial<RoomSettings> | undefined)?.themeId;
  const themeId: TimeThemeId =
    rawTheme && VALID_THEMES.has(rawTheme) ? rawTheme : 'malam';
  return {
    roomCode: raw.roomCode ?? 'XXXX',
    phase: raw.phase ?? 'lobby',
    hostId: raw.hostId ?? '',
    settings: {
      themeId,
      fillBots: raw.settings?.fillBots ?? true,
    },
    players: Array.isArray(raw.players) ? raw.players : [],
    countdownSec: raw.countdownSec ?? 0,
    raceStartAtMs: raw.raceStartAtMs ?? 0,
    finishOrder: Array.isArray(raw.finishOrder) ? raw.finishOrder : [],
  };
}

export class RaceRoom extends DurableObject<Env> {
  private room: PersistedRoom = normalizeRoom({});
  private strikeTimestamps: Map<string, number> = new Map();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      const saved = await this.ctx.storage.get<Partial<PersistedRoom>>('room');
      if (saved) {
        this.room = normalizeRoom(saved);
      }
    });
  }

  private async saveRoom(): Promise<void> {
    await this.ctx.storage.put('room', this.room);
  }

  private getSnapshot(): RoomSnapshot {
    return {
      roomCode: this.room.roomCode,
      phase: this.room.phase,
      hostId: this.room.hostId,
      settings: this.room.settings,
      players: this.room.players,
      countdownSec: this.room.countdownSec,
      raceStartAtMs: this.room.raceStartAtMs,
      finishOrder: this.room.finishOrder,
    };
  }

  private broadcast(payload: unknown, excludeId?: string): void {
    const encoded = JSON.stringify(payload);
    for (const ws of this.ctx.getWebSockets()) {
      const meta = ws.deserializeAttachment() as WsAttachment | null;
      if (excludeId && meta?.playerId === excludeId) continue;
      try {
        ws.send(encoded);
      } catch {
        // Ignore broken socket
      }
    }
  }

  private sendTo(ws: WebSocket, payload: unknown): void {
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      // Ignore closed socket
    }
  }

  private broadcastRoomState(): void {
    this.broadcast({
      type: 'room_state',
      room: this.getSnapshot(),
    });
  }

  private assignFreeSlot(): number {
    const used = new Set(this.room.players.map((p) => p.slot));
    for (let s = 0; s < MAX_ROOM_PLAYERS; s += 1) {
      if (!used.has(s)) return s;
    }
    return this.room.players.length;
  }

  override async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const code = url.pathname.split('/').pop() ?? 'XXXX';
    if (this.room.roomCode === 'XXXX' && code.length === 4) {
      this.room.roomCode = code.toUpperCase();
      await this.saveRoom();
    }

    if (request.headers.get('Upgrade') !== 'websocket') {
      return Response.json(this.getSnapshot());
    }

    if (this.room.players.length >= MAX_ROOM_PLAYERS) {
      return new Response('Room penuh (maks 6 pemain)', { status: 409 });
    }

    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    const playerId = crypto.randomUUID().slice(0, 12);

    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ playerId } satisfies WsAttachment);

    this.sendTo(server, {
      type: 'welcome',
      playerId,
      room: this.getSnapshot(),
    });

    return new Response(null, { status: 101, webSocket: client });
  }

  override async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (typeof message !== 'string') return;
    const msg = parseClientMessage(message);
    if (!msg) {
      this.sendTo(ws, { type: 'error', message: 'Pesan tidak valid.' });
      return;
    }

    const meta = ws.deserializeAttachment() as WsAttachment | null;
    if (!meta?.playerId) return;

    await this.handleMessage(ws, meta.playerId, msg);
  }

  private async handleMessage(
    ws: WebSocket,
    playerId: string,
    msg: ClientMessage,
  ): Promise<void> {
    switch (msg.type) {
      case 'ping': {
        this.sendTo(ws, { type: 'pong', t: msg.t });
        return;
      }

      case 'join': {
        const existing = this.room.players.find((p) => p.id === playerId);
        if (!existing) {
          if (this.room.players.length >= MAX_ROOM_PLAYERS) {
            this.sendTo(ws, { type: 'error', message: 'Room sudah penuh!' });
            return;
          }
          const slot = this.assignFreeSlot();
          const isHost = this.room.players.length === 0 || !this.room.hostId;
          const info: PlayerInfo = {
            id: playerId,
            name: sanitizeNickname(msg.name),
            bike: msg.bike,
            color: RIDER_COLORS[slot % RIDER_COLORS.length] ?? '#e62e2d',
            isBot: false,
            isHost,
            slot,
          };
          this.room.players.push(info);
          if (isHost) this.room.hostId = playerId;
          await this.saveRoom();
        }
        this.broadcastRoomState();
        return;
      }

      case 'update_profile': {
        const player = this.room.players.find((p) => p.id === playerId);
        if (!player) return;
        player.name = sanitizeNickname(msg.name);
        player.bike = msg.bike;
        await this.saveRoom();
        this.broadcastRoomState();
        return;
      }

      case 'update_settings': {
        if (playerId !== this.room.hostId || this.room.phase !== 'lobby') return;
        this.room.settings = {
          themeId: msg.themeId,
          fillBots: msg.fillBots,
        };
        await this.saveRoom();
        this.broadcastRoomState();
        return;
      }

      case 'start_race': {
        if (playerId !== this.room.hostId) return;
        if (this.room.phase !== 'lobby' && this.room.phase !== 'finished') return;
        this.room.phase = 'countdown';
        this.room.countdownSec = 3;
        this.room.finishOrder = [];
        this.room.raceStartAtMs = 0;
        await this.saveRoom();
        this.broadcastRoomState();
        this.broadcast({ type: 'countdown', sec: 3 });
        await this.ctx.storage.setAlarm(Date.now() + 1000);
        return;
      }

      case 'rematch': {
        if (playerId !== this.room.hostId) return;
        this.room.phase = 'lobby';
        this.room.finishOrder = [];
        this.room.countdownSec = 0;
        this.room.raceStartAtMs = 0;
        await this.saveRoom();
        this.broadcastRoomState();
        return;
      }

      case 'state_sync': {
        if (this.room.phase !== 'racing') return;
        this.broadcast(
          {
            type: 'peer_state',
            fromId: playerId,
            racers: msg.racers,
          },
          playerId,
        );
        return;
      }

      case 'use_item': {
        if (this.room.phase !== 'racing') return;
        if (msg.item === 'oli') {
          this.broadcast({
            type: 'oil_spawn',
            oil: {
              id: `oil-${playerId}-${Date.now()}`,
              z: msg.z,
              laneX: msg.laneX,
              ownerId: playerId,
              createdAt: Math.max(0, Date.now() - this.room.raceStartAtMs),
            },
          });
        } else {
          this.broadcast({
            type: 'item_effect',
            fromId: playerId,
            item: msg.item,
            z: msg.z,
            laneX: msg.laneX,
          });
        }
        return;
      }

      case 'melee_strike': {
        if (this.room.phase !== 'racing') return;
        const now = Date.now();
        const last = this.strikeTimestamps.get(playerId) ?? 0;
        if (now - last < 450) return; // Anti-spam cooldown gate
        this.strikeTimestamps.set(playerId, now);

        this.broadcast(
          {
            type: 'melee_hit',
            fromId: playerId,
            targetId: msg.targetId,
            action: msg.action,
            attackerZ: msg.attackerZ,
            attackerLaneX: msg.attackerLaneX,
          },
          playerId,
        );
        return;
      }

      case 'lap_finish': {
        if (this.room.phase !== 'racing') return;
        const already = this.room.finishOrder.some((f) => f.playerId === msg.racerId);
        if (already) return;

        const player = this.room.players.find((p) => p.id === msg.racerId);
        const isBot = msg.racerId.startsWith('bot-');
        if (!player && !isBot) return;

        const entry: FinishEntry = {
          playerId: msg.racerId,
          name: player?.name ?? msg.racerId.replace('bot-', 'Bot '),
          bike: player?.bike ?? 'bebek',
          color: player?.color ?? '#ffd000',
          isBot,
          finishTimeMs: Math.round(msg.finishTimeMs),
          takedowns: msg.takedowns ?? 0,
        };
        this.room.finishOrder.push(entry);
        this.room.finishOrder.sort((a, b) => a.finishTimeMs - b.finishTimeMs);

        const humanFinishedCount = this.room.finishOrder.filter((f) => !f.isBot).length;
        if (humanFinishedCount >= this.room.players.length && this.room.players.length > 0) {
          this.room.phase = 'finished';
          await this.saveRoom();
          this.broadcast({
            type: 'race_finished',
            room: this.getSnapshot(),
          });
        } else {
          await this.saveRoom();
          this.broadcastRoomState();
        }
        return;
      }
    }
  }

  override async alarm(): Promise<void> {
    if (this.room.phase !== 'countdown') return;
    if (this.room.countdownSec > 1) {
      this.room.countdownSec -= 1;
      await this.saveRoom();
      this.broadcast({ type: 'countdown', sec: this.room.countdownSec });
      await this.ctx.storage.setAlarm(Date.now() + 1000);
      return;
    }

    this.room.countdownSec = 0;
    this.room.phase = 'racing';
    this.room.raceStartAtMs = Date.now();
    await this.saveRoom();
    this.broadcast({
      type: 'race_start',
      room: this.getSnapshot(),
    });
  }

  private async removePlayer(playerId: string): Promise<void> {
    const before = this.room.players.length;
    this.room.players = this.room.players.filter((p) => p.id !== playerId);
    if (this.room.players.length === before) return;

    if (this.room.hostId === playerId) {
      const nextHost = this.room.players[0];
      this.room.hostId = nextHost?.id ?? '';
      for (const p of this.room.players) {
        p.isHost = p.id === this.room.hostId;
      }
    }

    if (this.room.players.length === 0) {
      this.room.phase = 'lobby';
      this.room.finishOrder = [];
      this.room.countdownSec = 0;
      await this.ctx.storage.deleteAlarm();
    }

    await this.saveRoom();
    this.broadcastRoomState();
  }

  override async webSocketClose(ws: WebSocket): Promise<void> {
    const meta = ws.deserializeAttachment() as WsAttachment | null;
    if (meta?.playerId) {
      await this.removePlayer(meta.playerId);
    }
    try {
      ws.close();
    } catch {
      // Ignore already closed
    }
  }

  override async webSocketError(ws: WebSocket): Promise<void> {
    const meta = ws.deserializeAttachment() as WsAttachment | null;
    if (meta?.playerId) {
      await this.removePlayer(meta.playerId);
    }
  }
}
