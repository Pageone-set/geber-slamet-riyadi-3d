import type { PeerRacerWire } from '../shared/protocol';
import type {
  BikeType,
  ItemKind,
  MeleeAction,
  OilSlick,
  RoomSnapshot,
  TimeThemeId,
} from '../shared/types';

export type ServerMessage =
  | { type: 'welcome'; playerId: string; room: RoomSnapshot }
  | { type: 'room_state'; room: RoomSnapshot }
  | { type: 'countdown'; sec: number }
  | { type: 'race_start'; room: RoomSnapshot }
  | { type: 'peer_state'; fromId: string; racers: PeerRacerWire[] }
  | {
      type: 'item_effect';
      fromId: string;
      item: ItemKind;
      z: number;
      laneX: number;
    }
  | {
      type: 'melee_hit';
      fromId: string;
      targetId: string;
      action: Exclude<MeleeAction, 'none'>;
      attackerZ: number;
      attackerLaneX: number;
    }
  | { type: 'oil_spawn'; oil: OilSlick }
  | { type: 'race_finished'; room: RoomSnapshot }
  | { type: 'error'; message: string }
  | { type: 'pong'; t: number };

export interface RaceClientCallbacks {
  onOpen?: () => void;
  onClose?: () => void;
  onMessage: (msg: ServerMessage) => void;
  onPing?: (rttMs: number) => void;
}

export class RaceClient {
  private ws: WebSocket | null = null;
  private pingTimer: number | null = null;
  private callbacks: RaceClientCallbacks;

  constructor(callbacks: RaceClientCallbacks) {
    this.callbacks = callbacks;
  }

  connect(roomCode: string, name: string, bike: BikeType): void {
    this.disconnect();
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws/room/${roomCode.toUpperCase()}`;
    const socket = new WebSocket(url);
    this.ws = socket;

    socket.onopen = () => {
      this.send({ type: 'join', name, bike });
      this.callbacks.onOpen?.();
      this.pingTimer = window.setInterval(() => {
        this.send({ type: 'ping', t: Date.now() });
      }, 3000);
    };

    socket.onmessage = (event) => {
      if (typeof event.data !== 'string') return;
      try {
        const msg = JSON.parse(event.data) as ServerMessage;
        if (msg.type === 'pong') {
          this.callbacks.onPing?.(Math.max(1, Date.now() - msg.t));
          return;
        }
        this.callbacks.onMessage(msg);
      } catch {
        // Ignore malformed server packet
      }
    };

    socket.onclose = () => {
      this.stopPing();
      this.callbacks.onClose?.();
    };

    socket.onerror = () => {};
  }

  private stopPing(): void {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  send(payload: unknown): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify(payload));
      } catch {
        // Ignore
      }
    }
  }

  updateProfile(name: string, bike: BikeType): void {
    this.send({ type: 'update_profile', name, bike });
  }

  updateSettings(themeId: TimeThemeId, fillBots: boolean): void {
    this.send({ type: 'update_settings', themeId, fillBots });
  }

  startRace(): void {
    this.send({ type: 'start_race' });
  }

  rematch(): void {
    this.send({ type: 'rematch' });
  }

  syncRacers(racers: PeerRacerWire[]): void {
    this.send({ type: 'state_sync', racers });
  }

  useItem(item: ItemKind, z: number, laneX: number): void {
    this.send({ type: 'use_item', item, z, laneX });
  }

  sendMeleeStrike(
    targetId: string,
    action: Exclude<MeleeAction, 'none'>,
    attackerZ: number,
    attackerLaneX: number,
  ): void {
    this.send({ type: 'melee_strike', targetId, action, attackerZ, attackerLaneX });
  }

  reportFinish(racerId: string, finishTimeMs: number, takedowns = 0): void {
    this.send({ type: 'lap_finish', racerId, finishTimeMs, takedowns });
  }

  disconnect(): void {
    this.stopPing();
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // Ignore
      }
      this.ws = null;
    }
  }
}
