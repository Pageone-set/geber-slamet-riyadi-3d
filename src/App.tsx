import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LobbyScreen } from './components/LobbyScreen';
import { RaceArena, type ExternalMeleeEvent } from './components/RaceArena';
import { RaceClient, type ServerMessage } from './net/raceClient';
import {
  generateRoomCode,
  RIDER_COLORS,
  sanitizeNickname,
  sanitizeRoomCode,
  type PeerRacerWire,
} from './shared/protocol';
import type { BikeType, OilSlick, PlayerInfo, RoomSnapshot, TimeThemeId } from './shared/types';

export function App() {
  const initialJoinCode = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return sanitizeRoomCode(params.get('room') ?? '');
  }, []);

  const [name, setName] = useState('Gamblis');
  const [bike, setBike] = useState<BikeType>('bebek');
  const [selfId, setSelfId] = useState('solo-me');
  const [room, setRoom] = useState<RoomSnapshot | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pingMs, setPingMs] = useState<number | null>(null);
  const [countdownSec, setCountdownSec] = useState(0);

  const [soloConfig, setSoloConfig] = useState<{ themeId: TimeThemeId; key: number } | null>(null);

  const clientRef = useRef<RaceClient | null>(null);
  const externalPeersRef = useRef<Map<string, PeerRacerWire[]>>(new Map());
  const externalOilQueueRef = useRef<OilSlick[]>([]);
  const externalGeberQueueRef = useRef<{ fromId: string; z: number; laneX: number }[]>([]);
  const externalMeleeQueueRef = useRef<ExternalMeleeEvent[]>([]);

  useEffect(() => {
    return () => {
      clientRef.current?.disconnect();
    };
  }, []);

  const connectToRoom = useCallback(
    (code: string) => {
      setErrorMsg(null);
      setConnecting(true);
      externalPeersRef.current.clear();
      externalOilQueueRef.current = [];
      externalGeberQueueRef.current = [];
      externalMeleeQueueRef.current = [];

      clientRef.current?.disconnect();
      const client = new RaceClient({
        onOpen: () => {
          setConnecting(false);
          window.history.replaceState(null, '', `/?room=${code}`);
        },
        onClose: () => {
          setConnecting(false);
        },
        onPing: (rtt) => setPingMs(rtt),
        onMessage: (msg: ServerMessage) => {
          switch (msg.type) {
            case 'welcome':
              setSelfId(msg.playerId);
              setRoom(msg.room);
              setCountdownSec(msg.room.countdownSec);
              break;
            case 'room_state':
              setRoom(msg.room);
              setCountdownSec(msg.room.countdownSec);
              break;
            case 'countdown':
              setCountdownSec(msg.sec);
              break;
            case 'race_start':
              externalPeersRef.current.clear();
              externalOilQueueRef.current = [];
              externalGeberQueueRef.current = [];
              externalMeleeQueueRef.current = [];
              setCountdownSec(0);
              setRoom(msg.room);
              break;
            case 'peer_state':
              externalPeersRef.current.set(msg.fromId, msg.racers);
              break;
            case 'oil_spawn':
              externalOilQueueRef.current.push(msg.oil);
              break;
            case 'melee_hit':
              externalMeleeQueueRef.current.push({
                fromId: msg.fromId,
                targetId: msg.targetId,
                action: msg.action,
                attackerZ: msg.attackerZ,
                attackerLaneX: msg.attackerLaneX,
              });
              break;
            case 'item_effect':
              if (msg.item === 'geber') {
                externalGeberQueueRef.current.push({
                  fromId: msg.fromId,
                  z: msg.z,
                  laneX: msg.laneX,
                });
              }
              break;
            case 'race_finished':
              setRoom(msg.room);
              break;
            case 'error':
              setErrorMsg(msg.message);
              break;
          }
        },
      });
      clientRef.current = client;
      client.connect(code, sanitizeNickname(name), bike);
    },
    [bike, name],
  );

  const handleLeave = useCallback(() => {
    clientRef.current?.disconnect();
    clientRef.current = null;
    setRoom(null);
    setSoloConfig(null);
    setCountdownSec(0);
    setPingMs(null);
    window.history.replaceState(null, '', '/');
  }, []);

  if (soloConfig) {
    const soloPlayers: PlayerInfo[] = [
      {
        id: 'solo-me',
        name: sanitizeNickname(name),
        bike,
        color: RIDER_COLORS[0] ?? '#e62e2d',
        isBot: false,
        isHost: true,
        slot: 0,
      },
    ];
    return (
      <RaceArena
        key={`solo-${soloConfig.key}`}
        isOnline={false}
        themeId={soloConfig.themeId}
        fillBots
        players={soloPlayers}
        selfId="solo-me"
        room={null}
        client={null}
        pingMs={null}
        countdownSec={0}
        externalPeersRef={externalPeersRef}
        externalOilQueueRef={externalOilQueueRef}
        externalGeberQueueRef={externalGeberQueueRef}
        externalMeleeQueueRef={externalMeleeQueueRef}
        onLeave={handleLeave}
        onRematch={() =>
          setSoloConfig((prev) =>
            prev ? { themeId: prev.themeId, key: prev.key + 1 } : null,
          )
        }
      />
    );
  }

  if (room && (room.phase === 'countdown' || room.phase === 'racing' || room.phase === 'finished')) {
    return (
      <RaceArena
        key={`room-${room.roomCode}-${room.raceStartAtMs}`}
        isOnline
        themeId={room.settings.themeId}
        fillBots={room.settings.fillBots}
        players={room.players}
        selfId={selfId}
        room={room}
        client={clientRef.current}
        pingMs={pingMs}
        countdownSec={countdownSec}
        externalPeersRef={externalPeersRef}
        externalOilQueueRef={externalOilQueueRef}
        externalGeberQueueRef={externalGeberQueueRef}
        externalMeleeQueueRef={externalMeleeQueueRef}
        onLeave={handleLeave}
        onRematch={() => clientRef.current?.rematch()}
      />
    );
  }

  return (
    <LobbyScreen
      name={name}
      bike={bike}
      onNameChange={setName}
      onBikeChange={(b) => {
        setBike(b);
        clientRef.current?.updateProfile(sanitizeNickname(name), b);
      }}
      room={room}
      selfId={selfId}
      connecting={connecting}
      errorMsg={errorMsg}
      initialJoinCode={initialJoinCode}
      onCreateRoom={() => connectToRoom(generateRoomCode())}
      onJoinRoom={(code) => connectToRoom(code)}
      onStartSolo={(themeId) => setSoloConfig({ themeId, key: Date.now() })}
      onUpdateSettings={(themeId, fillBots) =>
        clientRef.current?.updateSettings(themeId, fillBots)
      }
      onStartRace={() => clientRef.current?.startRace()}
      onLeaveRoom={handleLeave}
    />
  );
}

export default App;
