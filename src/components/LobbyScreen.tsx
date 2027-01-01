import { useState } from 'react';
import { GaragePreview3D } from './GaragePreview3D';
import { BIKE_SPECS } from '../shared/physics3d';
import { BIKE_TYPES, sanitizeRoomCode, THEME_IDS } from '../shared/protocol';
import type { BikeType, RoomSnapshot, TimeThemeId } from '../shared/types';

const THEME_META: Record<TimeThemeId, { label: string; desc: string }> = {
  malam: { label: 'Malam Volumetrik', desc: 'Aspal basah & neon' },
  senja: { label: 'Senja Jingga', desc: 'Golden hour Solo' },
  pagi: { label: 'Pagi Cerah', desc: 'Langit biru segar' },
};

interface LobbyScreenProps {
  name: string;
  bike: BikeType;
  onNameChange: (name: string) => void;
  onBikeChange: (bike: BikeType) => void;
  room: RoomSnapshot | null;
  selfId: string;
  connecting: boolean;
  errorMsg: string | null;
  initialJoinCode: string;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onStartSolo: (themeId: TimeThemeId) => void;
  onUpdateSettings: (themeId: TimeThemeId, fillBots: boolean) => void;
  onStartRace: () => void;
  onLeaveRoom: () => void;
}

export function LobbyScreen({
  name,
  bike,
  onNameChange,
  onBikeChange,
  room,
  selfId,
  connecting,
  errorMsg,
  initialJoinCode,
  onCreateRoom,
  onJoinRoom,
  onStartSolo,
  onUpdateSettings,
  onStartRace,
  onLeaveRoom,
}: LobbyScreenProps) {
  const [joinCode, setJoinCode] = useState(initialJoinCode);
  const [soloTheme, setSoloTheme] = useState<TimeThemeId>('malam');
  const [copied, setCopied] = useState(false);
  const [garageOpen, setGarageOpen] = useState(false);

  const isHost = room !== null && room.hostId === selfId;

  const handleCopyInvite = async () => {
    if (!room) return;
    const shareUrl = `${window.location.origin}/?room=${room.roomCode}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt('Salin link undangan:', shareUrl);
    }
  };

  return (
    <div className="min-h-[100dvh] w-full bg-[var(--race-bg)] overflow-y-auto flex items-center justify-center p-3 sm:p-5 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <div className="w-full max-w-2xl my-auto rounded-[18px] border-2 border-[var(--hud-border-glass)] bg-[var(--race-surface)]/95 backdrop-blur-md shadow-[var(--race-shadow-lg)] p-4 sm:p-6 flex flex-col gap-3.5 text-[var(--race-white)]">
        {/* Title Header */}
        <div className="text-center flex flex-col items-center gap-1">
          <span className="inline-block px-3 py-0.5 rounded-full text-[10px] font-bold tracking-widest bg-[var(--hud-accent-speed)]/20 border border-[var(--hud-accent-speed)] text-[var(--hud-accent-speed)]">
            3D WEBGL · ROAD RASH × ASPHALT · SOLO
          </span>
          <h1 className="font-display text-4xl sm:text-5xl leading-none tracking-wide text-[var(--race-white)] drop-shadow-[3px_3px_0_var(--race-ink)]">
            GEBER <span className="text-[var(--hud-heritage-warm)]">SLAMET RIYADI 3D</span>
          </h1>
          <p className="text-[11px] sm:text-xs text-[var(--race-white)]/75">
            Purwosari → Solo Grand Mall → Loji Gandrung → Sriwedari → Ngarsopuro → Bundaran Gladag
          </p>
        </div>

        {errorMsg && (
          <div className="px-3 py-2 rounded-[10px] border border-[var(--race-red)] bg-[var(--race-red)]/25 text-xs font-bold text-center">
            {errorMsg}
          </div>
        )}

        {room ? (
          <div className="flex flex-col gap-3.5">
            <div className="px-4 py-3 rounded-[12px] border border-[var(--hud-heritage-warm)] bg-[var(--race-bg)]/70 flex flex-col sm:flex-row items-center justify-between gap-2">
              <div className="text-center sm:text-left">
                <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--race-white)]/65">
                  KODE ROOM ONLINE
                </span>
                <p className="font-display text-4xl leading-none text-[var(--hud-heritage-warm)] tracking-widest">
                  {room.roomCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyInvite()}
                className="comic-btn px-4 py-2 text-sm bg-[var(--hud-accent-speed)] text-[var(--race-ink)] w-full sm:w-auto"
              >
                {copied ? '✓ LINK DISALIN!' : 'SALIN LINK UNDANG'}
              </button>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-xs font-bold text-[var(--race-white)]/80">
                <span>PEMBALAP ({room.players.length}/6)</span>
                {room.settings.fillBots && (
                  <span className="text-[var(--hud-accent-speed)]">+ Bot AI otomatis</span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {room.players.map((p) => (
                  <div
                    key={p.id}
                    className="px-3 py-2 rounded-[10px] border border-[var(--hud-border-glass)] bg-[var(--race-bg)]/60 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-[var(--race-white)] shrink-0"
                        style={{ backgroundColor: p.color }}
                      />
                      <span className="font-bold text-xs truncate">
                        {p.name} {p.id === selfId ? '(Kamu)' : ''}
                      </span>
                    </div>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--race-surface)] text-[var(--race-white)]/85 shrink-0">
                      {p.isHost ? 'HOST · ' : ''}
                      {BIKE_SPECS[p.bike].label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {THEME_IDS.map((tid) => {
                const meta = THEME_META[tid];
                const active = room.settings.themeId === tid;
                return (
                  <button
                    key={tid}
                    type="button"
                    disabled={!isHost}
                    onClick={() => onUpdateSettings(tid, room.settings.fillBots)}
                    className={`rounded-[10px] border p-2 text-left cursor-pointer transition-colors ${
                      active
                        ? 'border-[var(--hud-accent-speed)] bg-[var(--hud-accent-speed)]/20 text-[var(--race-white)]'
                        : 'border-[var(--hud-border-glass)] bg-[var(--race-bg)]/45 text-[var(--race-white)]/75'
                    }`}
                  >
                    <div className="font-display text-sm leading-none">{meta.label}</div>
                    <div className="text-[9px] opacity-75 mt-0.5">{meta.desc}</div>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={!isHost}
                onClick={() => onUpdateSettings(room.settings.themeId, !room.settings.fillBots)}
                className={`px-3 py-1 rounded-[8px] border text-[11px] font-bold cursor-pointer ${
                  room.settings.fillBots
                    ? 'border-[var(--race-green)] bg-[var(--race-green)]/20 text-[var(--race-green)]'
                    : 'border-[var(--hud-border-glass)] bg-[var(--race-bg)]/50 text-[var(--race-white)]/70'
                }`}
              >
                BOT PENGISI: {room.settings.fillBots ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => setGarageOpen(true)}
                className="px-3 py-1 rounded-[8px] border border-[var(--hud-accent-speed)] bg-[var(--hud-accent-speed)]/18 text-[11px] font-bold text-[var(--hud-accent-speed)] cursor-pointer hover:bg-[var(--hud-accent-speed)]/30"
              >
                INSPEKSI GARASI 3D 360°
              </button>
            </div>
            <div className="text-right text-[11px] text-[var(--race-white)]/70">
              {isHost ? 'Kamu adalah Host!' : 'Menunggu Host memulai…'}
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                disabled={!isHost}
                onClick={onStartRace}
                className="comic-btn flex-1 py-2.5 text-2xl bg-[var(--hud-heritage-warm)] text-[var(--race-ink)]"
              >
                {isHost ? 'GAS PURWOSARI → GLADAG!' : 'TUNGGU HOST…'}
              </button>
              <button
                type="button"
                onClick={onLeaveRoom}
                className="comic-btn px-5 py-2.5 text-base bg-[var(--race-red)] text-[var(--race-white)]"
              >
                KELUAR
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {/* Name + Theme row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="flex flex-col gap-1">
                <label htmlFor="rider-name" className="text-[10px] font-bold uppercase tracking-wider text-[var(--race-white)]/70">
                  Nama Pembalap
                </label>
                <input
                  id="rider-name"
                  type="text"
                  maxLength={14}
                  value={name}
                  onChange={(e) => onNameChange(e.target.value)}
                  placeholder="Misal: Gamblis"
                  className="px-3 py-2 rounded-[10px] border border-[var(--hud-border-glass)] bg-[var(--race-bg)]/80 text-sm font-bold text-[var(--race-white)] w-full"
                />
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--race-white)]/70">
                  Waktu Balap
                </span>
                <div className="grid grid-cols-3 gap-1">
                  {THEME_IDS.map((tid) => (
                    <button
                      key={tid}
                      type="button"
                      onClick={() => setSoloTheme(tid)}
                      className={`px-1.5 py-2 rounded-[10px] border text-[10px] font-bold cursor-pointer ${
                        soloTheme === tid
                          ? 'border-[var(--hud-accent-speed)] bg-[var(--hud-accent-speed)]/25 text-[var(--hud-accent-speed)]'
                          : 'border-[var(--hud-border-glass)] bg-[var(--race-bg)]/60 text-[var(--race-white)]/75'
                      }`}
                    >
                      {THEME_META[tid].label.split(' ')[0]}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 4 Motorcycle Garage Cards with Visual Stat Bars */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--race-white)]/70">
                  Pilih Motor Andalan
                </span>
                <button
                  type="button"
                  onClick={() => setGarageOpen(true)}
                  className="px-2.5 py-1 rounded-[8px] border border-[var(--hud-accent-speed)] bg-[var(--hud-accent-speed)]/18 text-[10px] font-bold text-[var(--hud-accent-speed)] cursor-pointer hover:bg-[var(--hud-accent-speed)]/30"
                >
                  INSPEKSI GARASI 3D 360°
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {BIKE_TYPES.map((bid) => {
                  const spec = BIKE_SPECS[bid];
                  const selected = bike === bid;
                  const spdPct = Math.round(((spec.maxSpeed - 1050) / 300) * 100);
                  return (
                    <button
                      key={bid}
                      type="button"
                      onClick={() => onBikeChange(bid)}
                      className={`rounded-[12px] border-2 p-2.5 text-left flex flex-col gap-1 cursor-pointer transition-transform ${
                        selected
                          ? 'border-[var(--hud-accent-speed)] bg-[var(--hud-accent-speed)]/18 scale-[1.02]'
                          : 'border-[var(--hud-border-glass)] bg-[var(--race-bg)]/60 opacity-85 hover:opacity-100'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className="w-3 h-3 rounded-full border border-[var(--race-white)]/60 shrink-0"
                          style={{ backgroundColor: spec.color }}
                        />
                        <span className="text-[9px] font-bold text-[var(--hud-heritage-warm)]">
                          {selected ? 'DIPILIH' : ''}
                        </span>
                      </div>
                      <span className="font-display text-sm leading-tight text-[var(--race-white)]">
                        {spec.label}
                      </span>
                      <div className="flex flex-col gap-0.5 text-[8px] font-bold text-[var(--race-white)]/70">
                        <div className="flex items-center gap-1">
                          <span className="w-6">SPD</span>
                          <div className="flex-1 h-1 rounded-full bg-[var(--race-white)]/15 overflow-hidden">
                            <div className="h-full bg-[var(--hud-accent-speed)]" style={{ width: `${spdPct}%` }} />
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="w-6">KO</span>
                          <div className="flex-1 h-1 rounded-full bg-[var(--race-white)]/15 overflow-hidden">
                            <div className="h-full bg-[var(--race-red)]" style={{ width: `${spec.meleePower}%` }} />
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="w-6">BAL</span>
                          <div className="flex-1 h-1 rounded-full bg-[var(--race-white)]/15 overflow-hidden">
                            <div className="h-full bg-[var(--hud-heritage-warm)]" style={{ width: `${spec.maxBalance}%` }} />
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Primary CTAs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => onStartSolo(soloTheme)}
                className="comic-btn py-3 px-4 text-2xl bg-[var(--hud-heritage-warm)] text-[var(--race-ink)]"
              >
                GAS SOLO (VS BOT)
              </button>
              <button
                type="button"
                disabled={connecting}
                onClick={onCreateRoom}
                className="comic-btn py-3 px-4 text-2xl bg-[var(--hud-accent-speed)] text-[var(--race-ink)]"
              >
                {connecting ? 'MENGHUBUNGKAN…' : 'BUAT ROOM ONLINE'}
              </button>
            </div>

            {/* Join Room Row */}
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const clean = sanitizeRoomCode(joinCode);
                if (clean.length === 4) onJoinRoom(clean);
              }}
            >
              <input
                type="text"
                maxLength={4}
                value={joinCode}
                onChange={(e) => setJoinCode(sanitizeRoomCode(e.target.value))}
                placeholder="KODE ROOM (4 HURUF)"
                aria-label="Kode Room 4 Huruf"
                className="flex-1 px-3 py-2 rounded-[10px] border border-[var(--hud-border-glass)] bg-[var(--race-bg)]/80 font-display text-lg text-center tracking-widest text-[var(--race-white)] uppercase"
              />
              <button
                type="submit"
                disabled={connecting || sanitizeRoomCode(joinCode).length !== 4}
                className="comic-btn px-5 py-2 text-lg bg-[var(--race-purple)] text-[var(--race-white)]"
              >
                GABUNG
              </button>
            </form>

            {/* Quick Controls Guide */}
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10px] text-[var(--race-white)]/65 pt-1 border-t border-[var(--hud-border-glass)]">
              <span><strong>A/D</strong> Belok</span>
              <span><strong>Spasi</strong> NOS</span>
              <span><strong>Q/E</strong> Pukul Kiri/Kanan</span>
              <span><strong>F</strong> Tendang</span>
              <span><strong>S</strong> Drift</span>
            </div>
          </div>
        )}
      </div>

      {garageOpen && (
        <GaragePreview3D
          selectedBike={bike}
          initialTheme={room ? room.settings.themeId : soloTheme}
          onSelectBike={onBikeChange}
          onClose={() => setGarageOpen(false)}
        />
      )}
    </div>
  );
}
