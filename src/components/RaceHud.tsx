import { useState } from 'react';
import { isRaceMuted, toggleRaceMuted } from '../audio/raceAudio';
import type { ItemKind, QualityTier } from '../shared/types';

interface RaceHudProps {
  position: number;
  totalRacers: number;
  distanceKm: number;
  totalKm: number;
  zoneName: string;
  speedKmh: number;
  nosGauge: number;
  nosTier: 0 | 1 | 2 | 3;
  balance: number;
  takedowns: number;
  targetSide: -1 | 1 | null;
  item: ItemKind | null;
  roomCode: string | null;
  pingMs: number | null;
  countdownSec: number;
  qualityTier: QualityTier;
  showTouch: boolean;
  centerPopup: { text: string; color: string } | null;
  onToggleTouch: () => void;
  onCycleQuality: () => void;
  onLeave: () => void;
}

const ITEM_LABELS: Record<ItemKind, { label: string; bg: string }> = {
  nitro: { label: 'NITRO', bg: 'bg-[var(--race-blue)] text-[var(--race-white)]' },
  oli: { label: 'OLI TUMPAH', bg: 'bg-[var(--race-purple)] text-[var(--race-white)]' },
  geber: { label: 'GEBER BRONG', bg: 'bg-[var(--race-orange)] text-[var(--race-white)]' },
};

const QUALITY_LABELS: Record<QualityTier, string> = {
  lite: 'LITE',
  balanced: 'STD',
  ultra: 'ULTRA',
};

export function RaceHud({
  position,
  totalRacers,
  distanceKm,
  totalKm,
  zoneName,
  speedKmh,
  nosGauge,
  nosTier,
  balance,
  takedowns,
  targetSide,
  item,
  roomCode,
  pingMs,
  countdownSec,
  qualityTier,
  showTouch,
  centerPopup,
  onToggleTouch,
  onCycleQuality,
  onLeave,
}: RaceHudProps) {
  const [muted, setMuted] = useState(() => isRaceMuted());
  const progressPct = Math.max(0, Math.min(100, (distanceKm / Math.max(0.1, totalKm)) * 100));

  const radius = 38;
  const circumference = 2 * Math.PI * radius * 0.75;
  const speedRatio = Math.max(0, Math.min(1, speedKmh / 245));
  const strokeDashoffset = circumference * (1 - speedRatio);

  const ringColor =
    nosTier === 3
      ? 'var(--hud-accent-nos-3)'
      : nosTier === 2
        ? 'var(--hud-accent-nos-2)'
        : 'var(--speedo-ring-active)';

  const nosBarColor =
    nosGauge >= 95
      ? 'var(--hud-accent-nos-3)'
      : nosGauge >= 65
        ? 'var(--hud-accent-nos-2)'
        : 'var(--hud-accent-nos-1)';

  return (
    <>
      {/* Top Floating Glass HUD */}
      <header className="fixed top-0 left-0 right-0 z-20 px-2.5 pt-2 flex items-start justify-between gap-2 pointer-events-none">
        <div className="flex items-center gap-1.5 flex-wrap pointer-events-auto">
          <div className="px-2.5 py-1 rounded-[10px] border-2 border-[var(--hud-border-glass)] bg-[var(--hud-surface-glass)] backdrop-blur-md text-[var(--race-white)] font-display text-xl leading-none tabular-nums">
            <span className="text-[var(--hud-heritage-warm)]">#{position}</span>
            <span className="text-xs font-sans font-bold opacity-75">/{totalRacers}</span>
          </div>

          {takedowns > 0 && (
            <div className="px-2 py-1 rounded-[10px] border-2 border-[var(--hud-accent-combat)] bg-[var(--hud-surface-glass)] text-[var(--race-white)] text-xs font-bold tabular-nums">
              KO {takedowns}
            </div>
          )}

          {item && (
            <div
              className={`px-2 py-1 rounded-[8px] border-2 border-[var(--race-ink)] font-display text-xs leading-none pulse-fast ${ITEM_LABELS[item].bg}`}
            >
              {ITEM_LABELS[item].label} [X]
            </div>
          )}
        </div>

        {/* Center Purwosari -> Gladag Progress Strip */}
        <div className="hidden sm:flex flex-col items-center gap-0.5 min-w-[200px] max-w-[320px] flex-1 px-3 py-1.5 rounded-[12px] border-2 border-[var(--hud-border-glass)] bg-[var(--hud-surface-glass)] backdrop-blur-md">
          <div className="w-full flex items-center justify-between text-[10px] font-bold tracking-wider text-[var(--race-white)]">
            <span className="truncate">{zoneName}</span>
            <span className="tabular-nums opacity-85 ml-2">
              {distanceKm.toFixed(1)}/{totalKm.toFixed(1)} KM
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-[var(--race-white)]/20 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-100"
              style={{
                width: `${progressPct}%`,
                backgroundColor: 'var(--hud-accent-speed)',
              }}
            />
          </div>
        </div>

        {/* Right Compact Controls */}
        <div className="flex items-center gap-1 pointer-events-auto">
          {roomCode && (
            <span className="hidden md:inline-flex px-2 py-1 rounded-[8px] border border-[var(--hud-border-glass)] bg-[var(--hud-surface-glass)] text-[11px] font-bold text-[var(--race-white)] tabular-nums">
              {roomCode}
              {pingMs !== null ? ` · ${pingMs}ms` : ''}
            </span>
          )}
          <button
            type="button"
            onClick={onToggleTouch}
            className={`px-2 py-1 rounded-[8px] border border-[var(--hud-border-glass)] text-[10px] font-bold cursor-pointer ${
              showTouch
                ? 'bg-[var(--race-teal)] text-[var(--race-white)]'
                : 'bg-[var(--hud-surface-glass)] text-[var(--race-white)] opacity-80'
            }`}
          >
            {showTouch ? 'TOUCH ON' : 'KEYS'}
          </button>
          <button
            type="button"
            onClick={onCycleQuality}
            className="px-2 py-1 rounded-[8px] border border-[var(--hud-border-glass)] bg-[var(--hud-surface-glass)] text-[var(--hud-accent-speed)] text-[10px] font-bold cursor-pointer"
          >
            {QUALITY_LABELS[qualityTier]}
          </button>
          <button
            type="button"
            onClick={() => setMuted(toggleRaceMuted())}
            className="px-2 py-1 rounded-[8px] border border-[var(--hud-border-glass)] bg-[var(--hud-surface-glass)] text-[var(--race-white)] text-[10px] font-bold cursor-pointer"
          >
            {muted ? 'MUTE' : 'SFX'}
          </button>
          <button
            type="button"
            onClick={onLeave}
            className="px-2.5 py-1 rounded-[8px] border border-[var(--race-ink)] bg-[var(--race-red)] text-[var(--race-white)] text-[10px] font-bold cursor-pointer"
          >
            KELUAR
          </button>
        </div>
      </header>

      {/* Mobile Zone Progress Line */}
      <div className="sm:hidden fixed top-11 left-2.5 right-2.5 z-20 pointer-events-none flex flex-col gap-0.5">
        <div className="flex justify-between text-[10px] font-bold text-[var(--race-white)] drop-shadow-[1px_1px_0_var(--race-ink)]">
          <span>{zoneName}</span>
          <span className="tabular-nums">{distanceKm.toFixed(1)}/{totalKm.toFixed(1)} KM</span>
        </div>
        <div className="w-full h-1 rounded-full bg-[var(--hud-surface-glass)] overflow-hidden">
          <div
            className="h-full rounded-full"
            style={{ width: `${progressPct}%`, backgroundColor: 'var(--hud-accent-speed)' }}
          />
        </div>
      </div>

      {/* Zero-Overlap Speedometer: cleanly positioned ABOVE touch pads on mobile! */}
      <div
        className={`fixed left-2.5 z-20 pointer-events-none flex items-end gap-2 ${
          showTouch ? 'bottom-[138px]' : 'bottom-5 left-5'
        }`}
      >
        <div
          className={`relative flex items-center justify-center rounded-full bg-[var(--hud-surface-glass)] border-2 border-[var(--hud-border-glass)] backdrop-blur-md ${
            showTouch ? 'w-20 h-20' : 'w-28 h-28'
          }`}
        >
          <svg className="w-full h-full -rotate-225" viewBox="0 0 100 100">
            <circle
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              stroke="var(--race-white)"
              strokeOpacity="0.18"
              strokeWidth="8"
              strokeDasharray={`${circumference} ${2 * Math.PI * radius}`}
              strokeLinecap="round"
            />
            <circle
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              stroke={ringColor}
              strokeWidth="8"
              strokeDasharray={`${circumference} ${2 * Math.PI * radius}`}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center pt-0.5">
            <span
              className={`font-display leading-none tabular-nums ${showTouch ? 'text-2xl' : 'text-4xl'}`}
              style={{ color: nosTier > 0 ? ringColor : 'var(--race-white)' }}
            >
              {speedKmh}
            </span>
            <span className="text-[8px] font-bold tracking-widest text-[var(--race-white)] opacity-80">
              KM/J
            </span>
          </div>
        </div>

        <div className={`flex flex-col gap-1 pb-1 ${showTouch ? 'w-20' : 'w-28'}`}>
          <div className="flex flex-col gap-0.5">
            <div className="flex justify-between text-[9px] font-bold text-[var(--race-white)] drop-shadow-[1px_1px_0_var(--race-ink)]">
              <span>NOS</span>
              <span className="tabular-nums">
                {nosTier > 0 ? `LV.${nosTier}` : `${Math.round(nosGauge)}%`}
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-[var(--hud-surface-glass)] border border-[var(--hud-border-glass)] overflow-hidden">
              <div
                className="h-full transition-all duration-75"
                style={{ width: `${nosGauge}%`, backgroundColor: nosBarColor }}
              />
            </div>
          </div>

          {balance < 99 && (
            <div className="flex flex-col gap-0.5">
              <span className="text-[9px] font-bold text-[var(--race-yellow)] drop-shadow-[1px_1px_0_var(--race-ink)]">
                STABILITAS
              </span>
              <div className="w-full h-2 rounded-full bg-[var(--hud-surface-glass)] border border-[var(--race-red)] overflow-hidden">
                <div
                  className="h-full transition-all duration-75"
                  style={{
                    width: `${balance}%`,
                    backgroundColor:
                      balance <= 35 ? 'var(--race-red)' : 'var(--hud-heritage-warm)',
                  }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Desktop 1-line Minimal Key Hint (hidden when Touch UI active) */}
      {!showTouch && (
        <div className="fixed bottom-5 right-5 z-20 pointer-events-none px-3 py-1.5 rounded-[10px] border border-[var(--hud-border-glass)] bg-[var(--hud-surface-glass)] backdrop-blur-md text-[11px] font-semibold text-[var(--race-white)]/90 flex items-center gap-2.5">
          <span><strong className="text-[var(--hud-accent-speed)]">A/D</strong> Belok</span>
          <span><strong className="text-[var(--hud-accent-nos-2)]">Spasi</strong> NOS</span>
          <span><strong className="text-[var(--race-red)]">Q/E</strong> Pukul</span>
          <span><strong className="text-[var(--hud-heritage-warm)]">F</strong> Tendang</span>
          <span><strong className="text-[var(--race-white)]">S</strong> Drift</span>
        </div>
      )}

      {/* Directional Melee Proximity Cue */}
      {targetSide !== null && countdownSec === 0 && (
        <div className="fixed bottom-[210px] sm:bottom-24 inset-x-0 z-20 flex justify-center pointer-events-none px-4">
          <div className="px-3 py-1 rounded-full bg-[var(--btn-strike-bg)]/95 border-2 border-[var(--race-ink)] text-[var(--race-white)] font-display text-sm tracking-wider pulse-fast">
            {targetSide < 0 ? '◀ LAWAN KIRI! PUKUL [Q] / TENDANG [F]' : 'LAWAN KANAN! PUKUL [E] / TENDANG [F] ▶'}
          </div>
        </div>
      )}

      {/* Center Action Popup */}
      {centerPopup && (
        <div className="fixed top-20 sm:top-24 inset-x-0 z-20 flex justify-center pointer-events-none px-4">
          <div
            className="font-display text-3xl sm:text-5xl tracking-wide drop-shadow-[4px_4px_0_var(--race-ink)] text-center pulse-fast"
            style={{ color: centerPopup.color }}
          >
            {centerPopup.text}
          </div>
        </div>
      )}

      {/* Countdown */}
      {countdownSec > 0 && (
        <div className="fixed inset-0 z-30 flex items-center justify-center pointer-events-none">
          <div className="font-display text-8xl sm:text-9xl text-[var(--race-yellow)] drop-shadow-[6px_6px_0_var(--race-ink)] pulse-fast">
            {countdownSec}
          </div>
        </div>
      )}
    </>
  );
}
