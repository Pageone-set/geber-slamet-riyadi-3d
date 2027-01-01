import { BIKE_SPECS } from '../shared/physics3d';
import type { FinishEntry } from '../shared/types';

interface PodiumOverlayProps {
  finishOrder: readonly FinishEntry[];
  selfId: string;
  isOnline: boolean;
  isHost: boolean;
  onRematch: () => void;
  onLeave: () => void;
}

function formatTime(ms: number): string {
  const sec = ms / 1000;
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${mins}:${rem.toFixed(2).padStart(5, '0')}`;
}

export function PodiumOverlay({
  finishOrder,
  selfId,
  isOnline,
  isHost,
  onRematch,
  onLeave,
}: PodiumOverlayProps) {
  const myRank = finishOrder.findIndex((f) => f.playerId === selfId) + 1;

  return (
    <div className="fixed inset-0 z-30 overflow-y-auto flex items-center justify-center p-3 sm:p-4 bg-[var(--race-bg)]/82 backdrop-blur-sm">
      <div className="my-auto w-full max-w-md rounded-[18px] border-2 border-[var(--hud-border-glass)] bg-[var(--race-surface)] p-4 sm:p-6 shadow-[var(--race-shadow-lg)] flex flex-col gap-3.5 text-center text-[var(--race-white)]">
        <span className="self-center px-3 py-0.5 rounded-full border border-[var(--hud-accent-speed)] bg-[var(--hud-accent-speed)]/20 font-display text-xs tracking-wider text-[var(--hud-accent-speed)]">
          FINISH · BUNDARAN GLADAG
        </span>

        <h2 className="font-display text-4xl sm:text-5xl text-[var(--hud-heritage-warm)] leading-none drop-shadow-[3px_3px_0_var(--race-ink)]">
          {myRank === 1 ? 'JUARA SOLO!!' : myRank > 0 ? `POSISI #${myRank}!` : 'BALAPAN SELESAI!'}
        </h2>

        <div className="flex flex-col gap-1.5 text-left">
          {finishOrder.map((entry, idx) => (
            <div
              key={entry.playerId}
              className={`px-3 py-2 rounded-[10px] border flex items-center justify-between gap-2 ${
                entry.playerId === selfId
                  ? 'border-[var(--hud-heritage-warm)] bg-[var(--hud-heritage-warm)]/20'
                  : 'border-[var(--hud-border-glass)] bg-[var(--race-bg)]/60'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-display text-lg w-7 shrink-0">
                  {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                </span>
                <span
                  className="w-3 h-3 rounded-full border border-[var(--race-white)]/70 shrink-0"
                  style={{ backgroundColor: entry.color }}
                />
                <span className="font-bold text-xs sm:text-sm truncate">{entry.name}</span>
                <span className="text-[10px] opacity-65 shrink-0 hidden sm:inline">
                  {BIKE_SPECS[entry.bike].label}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {(entry.takedowns ?? 0) > 0 && (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--race-red)] text-[var(--race-white)]">
                    KO {entry.takedowns}
                  </span>
                )}
                <span className="font-mono text-xs font-bold tabular-nums">
                  {formatTime(entry.finishTimeMs)}
                </span>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-2 pt-1">
          {(!isOnline || isHost) && (
            <button
              type="button"
              onClick={onRematch}
              className="comic-btn flex-1 py-2.5 text-2xl bg-[var(--hud-heritage-warm)] text-[var(--race-ink)]"
            >
              BALAPAN LAGI!
            </button>
          )}
          <button
            type="button"
            onClick={onLeave}
            className="comic-btn px-5 py-2.5 text-lg bg-[var(--race-red)] text-[var(--race-white)]"
          >
            {isOnline ? 'KELUAR ROOM' : 'KE LOBI'}
          </button>
        </div>
      </div>
    </div>
  );
}
