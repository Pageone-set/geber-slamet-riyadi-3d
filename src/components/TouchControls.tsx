import type { ItemKind } from '../shared/types';

export interface TouchInputState {
  left: boolean;
  right: boolean;
  throttle: boolean;
  brake: boolean;
  nos: boolean;
}

interface TouchControlsProps {
  autoGas: boolean;
  nosGauge: number;
  nosTier: 0 | 1 | 2 | 3;
  targetInRange: boolean;
  item: ItemKind | null;
  onToggleAutoGas: () => void;
  onSetInput: (key: keyof TouchInputState, active: boolean) => void;
  onPunch: () => void;
  onKick: () => void;
  onUseItem: () => void;
}

export function TouchControls({
  autoGas,
  nosGauge,
  nosTier,
  targetInRange,
  item,
  onToggleAutoGas,
  onSetInput,
  onPunch,
  onKick,
  onUseItem,
}: TouchControlsProps) {
  const bindHold = (key: keyof TouchInputState) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      onSetInput(key, true);
    },
    onPointerUp: () => onSetInput(key, false),
    onPointerCancel: () => onSetInput(key, false),
  });

  const nosReady = nosGauge >= 30 || nosTier > 0;
  const nosBg =
    nosGauge >= 95
      ? 'bg-[var(--hud-accent-nos-3)] text-[var(--race-ink)]'
      : nosGauge >= 65
        ? 'bg-[var(--hud-accent-nos-2)] text-[var(--race-white)]'
        : nosReady
          ? 'bg-[var(--hud-accent-nos-1)] text-[var(--race-ink)]'
          : 'bg-[var(--hud-surface-glass)] text-[var(--race-white)]';

  return (
    <div
      className="fixed bottom-0 left-0 right-0 px-2.5 pt-1 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex items-end justify-between gap-2 z-20 select-none pointer-events-none"
      style={{ touchAction: 'none' }}
    >
      {/* Left steering pads + Auto Gas chip */}
      <div className="flex flex-col gap-1.5 pointer-events-auto">
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={onToggleAutoGas}
            className={`px-2 py-1 rounded-[8px] border-2 border-[var(--race-ink)] text-[10px] font-bold cursor-pointer ${
              autoGas
                ? 'bg-[var(--race-green)] text-[var(--race-ink)]'
                : 'bg-[var(--hud-surface-glass)] text-[var(--race-white)]'
            }`}
          >
            AUTO-GAS: {autoGas ? 'ON' : 'OFF'}
          </button>
          {item && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                onUseItem();
              }}
              className="px-2.5 py-1 rounded-[8px] border-2 border-[var(--race-ink)] bg-[var(--race-yellow)] text-[var(--race-ink)] text-[10px] font-bold pulse-fast cursor-pointer"
            >
              {item.toUpperCase()} [X]
            </button>
          )}
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            {...bindHold('left')}
            aria-label="Belok Kiri"
            className="comic-btn w-16 h-14 sm:w-20 sm:h-16 bg-[var(--race-paper)]/90 text-[var(--race-ink)] text-3xl flex items-center justify-center"
          >
            ◀
          </button>
          <button
            type="button"
            {...bindHold('right')}
            aria-label="Belok Kanan"
            className="comic-btn w-16 h-14 sm:w-20 sm:h-16 bg-[var(--race-paper)]/90 text-[var(--race-ink)] text-3xl flex items-center justify-center"
          >
            ▶
          </button>
        </div>
      </div>

      {/* Right Road Rash Combat + Asphalt NOS + Brake/Drift */}
      <div className="flex flex-col items-end gap-1.5 pointer-events-auto">
        <div className="flex gap-1.5">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onPunch();
            }}
            className={`comic-btn px-3 h-11 sm:h-12 text-sm sm:text-base flex items-center gap-1 ${
              targetInRange
                ? 'bg-[var(--btn-strike-bg)] text-[var(--race-white)] pulse-fast'
                : 'bg-[var(--hud-surface-glass)] text-[var(--race-white)]'
            }`}
          >
            <span>PUKUL</span>
            <span className="font-sans text-[9px] opacity-80 hidden sm:inline">[Q/E]</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onKick();
            }}
            className={`comic-btn px-3 h-11 sm:h-12 text-sm sm:text-base flex items-center gap-1 ${
              targetInRange
                ? 'bg-[var(--race-orange)] text-[var(--race-white)] pulse-fast'
                : 'bg-[var(--hud-surface-glass)] text-[var(--race-white)]'
            }`}
          >
            <span>TENDANG</span>
            <span className="font-sans text-[9px] opacity-80 hidden sm:inline">[F]</span>
          </button>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            {...bindHold('brake')}
            className="comic-btn w-14 h-14 sm:w-16 sm:h-16 bg-[var(--race-red)]/90 text-[var(--race-white)] text-sm flex flex-col items-center justify-center leading-none"
          >
            <span>REM</span>
            <span className="font-sans text-[8px] opacity-85 mt-0.5">DRIFT</span>
          </button>

          <button
            type="button"
            {...bindHold('nos')}
            disabled={!nosReady}
            className={`comic-btn w-20 h-14 sm:w-24 sm:h-16 text-lg sm:text-xl flex flex-col items-center justify-center leading-none ${nosBg}`}
          >
            <span>NOS</span>
            <span className="font-sans text-[8px] opacity-85 mt-0.5">[SPASI]</span>
          </button>
        </div>
      </div>
    </div>
  );
}
