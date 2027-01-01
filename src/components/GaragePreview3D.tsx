import { useEffect, useRef, useState } from 'react';
import {
  createGarageTurntable,
  type GarageCameraPreset,
  type GaragePose,
  type GarageRenderMode,
  type GarageTurntableController,
} from '../renderer3d/garageScene';
import { BIKE_SPECS } from '../shared/physics3d';
import { BIKE_TYPES, THEME_IDS } from '../shared/protocol';
import type { BikeType, TimeThemeId } from '../shared/types';

const RIDER_PERSONA: Record<BikeType, { title: string; detail: string }> = {
  sport: {
    title: 'Streetfighter Cakil',
    detail: 'Helm Cakil matte · Goggles oranye · Rompi denim',
  },
  matic: {
    title: 'Sunmori Techwear',
    detail: 'Helm cyan · Pita berkibar · Tas selempang',
  },
  bebek: {
    title: 'Joki Road Race',
    detail: 'Helm aero · Wearpack punuk · Twin shock kuning',
  },
  vespa: {
    title: 'Scooterist Bogo Solo',
    detail: 'Helm Bogo · Goggles krom · Syal Batik Solo',
  },
};

const POSE_OPTIONS: { id: GaragePose; label: string }[] = [
  { id: 'idle', label: 'IDLE' },
  { id: 'nos', label: 'NOS' },
  { id: 'punch', label: 'PUKUL' },
  { id: 'kick', label: 'TENDANG' },
  { id: 'finish', label: 'FINISH' },
];

const CAMERA_PRESETS: { id: GarageCameraPreset; label: string }[] = [
  { id: 'hero34', label: '3/4 Depan' },
  { id: 'chaseBack', label: 'Kamera Balap' },
  { id: 'sideProfile', label: 'Samping' },
];

const RENDER_MODES: { id: GarageRenderMode; label: string }[] = [
  { id: 'pbr', label: 'PBR' },
  { id: 'clay', label: 'CLAY' },
  { id: 'wire', label: 'WIRE' },
];

const THEME_LABEL: Record<TimeThemeId, string> = {
  malam: 'Malam',
  senja: 'Senja',
  pagi: 'Pagi',
};

interface GaragePreview3DProps {
  selectedBike: BikeType;
  initialTheme: TimeThemeId;
  onSelectBike: (bike: BikeType) => void;
  onClose: () => void;
}

export function GaragePreview3D({
  selectedBike,
  initialTheme,
  onSelectBike,
  onClose,
}: GaragePreview3DProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<GarageTurntableController | null>(null);

  const [bike, setBike] = useState<BikeType>(selectedBike);
  const [theme, setTheme] = useState<TimeThemeId>(initialTheme);
  const [pose, setPose] = useState<GaragePose>('idle');
  const [preset, setPreset] = useState<GarageCameraPreset>('hero34');
  const [autoRotate, setAutoRotate] = useState(true);
  const [riderVisible, setRiderVisible] = useState(true);
  const [renderMode, setRenderMode] = useState<GarageRenderMode>('pbr');
  const [tris, setTris] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctrl = createGarageTurntable(canvas, selectedBike, initialTheme, (count) => {
      setTris(count);
    });
    controllerRef.current = ctrl;
    setTris(ctrl.getTriangleCount());

    const handleResize = () => ctrl.resize();
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      ctrl.dispose();
      controllerRef.current = null;
    };
    // Mount WebGL turntable once for clean lifecycle; state changes push via controller methods
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    controllerRef.current?.setBike(bike);
    onSelectBike(bike);
  }, [bike, onSelectBike]);

  useEffect(() => {
    controllerRef.current?.setTheme(theme);
  }, [theme]);

  useEffect(() => {
    controllerRef.current?.setPose(pose);
  }, [pose]);

  useEffect(() => {
    controllerRef.current?.setAutoRotate(autoRotate);
  }, [autoRotate]);

  useEffect(() => {
    controllerRef.current?.setRiderVisible(riderVisible);
  }, [riderVisible]);

  useEffect(() => {
    controllerRef.current?.setRenderMode(renderMode);
  }, [renderMode]);

  const handlePreset = (next: GarageCameraPreset) => {
    setPreset(next);
    controllerRef.current?.setCameraPreset(next);
  };

  const activeSpec = BIKE_SPECS[bike];
  const activePersona = RIDER_PERSONA[bike];

  return (
    <div className="fixed inset-0 z-40 min-h-[100dvh] w-full bg-[var(--race-bg)]/96 backdrop-blur-md flex flex-col text-[var(--race-white)] overflow-hidden">
      {/* Top Control Bar */}
      <div className="px-3 py-2 sm:px-4 sm:py-2.5 border-b border-[var(--hud-border-glass)] bg-[var(--hud-surface-glass)] flex flex-wrap items-center justify-between gap-2 z-10">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex flex-col leading-tight">
            <span className="font-display text-lg sm:text-xl tracking-wide text-[var(--hud-heritage-warm)]">
              GARASI 3D · INSPEKSI 360° TAHAP 1
            </span>
            <span className="text-[10px] font-bold text-[var(--race-white)]/70 truncate">
              {activeSpec.label} — {activePersona.title}
            </span>
          </div>
          <span className="hidden sm:inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border border-[var(--hud-accent-speed)]/60 bg-[var(--hud-accent-speed)]/15 text-[var(--hud-accent-speed)] shrink-0">
            {tris.toLocaleString('id-ID')} tris · 0 BoxGeometry
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Camera Presets */}
          <div className="flex rounded-[8px] border border-[var(--hud-border-glass)] overflow-hidden bg-[var(--race-bg)]/60">
            {CAMERA_PRESETS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => handlePreset(c.id)}
                className={`px-2 py-1 text-[10px] font-bold cursor-pointer ${
                  preset === c.id
                    ? 'bg-[var(--hud-accent-speed)] text-[var(--race-ink)]'
                    : 'text-[var(--race-white)]/80 hover:bg-[var(--race-white)]/10'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          {/* Auto Rotate */}
          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            className={`px-2.5 py-1 rounded-[8px] border text-[10px] font-bold cursor-pointer ${
              autoRotate
                ? 'border-[var(--race-green)] bg-[var(--race-green)]/20 text-[var(--race-green)]'
                : 'border-[var(--hud-border-glass)] bg-[var(--race-bg)]/60 text-[var(--race-white)]/75'
            }`}
          >
            PUTAR: {autoRotate ? 'ON' : 'OFF'}
          </button>

          {/* PBR / CLAY / WIRE Inspector Mode (TikTok Workflow!) */}
          <div className="flex rounded-[8px] border border-[var(--hud-border-glass)] overflow-hidden bg-[var(--race-bg)]/60">
            {RENDER_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setRenderMode(m.id)}
                className={`px-2 py-1 text-[10px] font-bold cursor-pointer ${
                  renderMode === m.id
                    ? 'bg-[var(--hud-accent-nos-3)] text-[var(--race-ink)]'
                    : 'text-[var(--race-white)]/80 hover:bg-[var(--race-white)]/10'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Rider Visibility Toggle */}
          <button
            type="button"
            onClick={() => setRiderVisible((v) => !v)}
            className={`px-2.5 py-1 rounded-[8px] border text-[10px] font-bold cursor-pointer ${
              riderVisible
                ? 'border-[var(--hud-accent-speed)] bg-[var(--hud-accent-speed)]/20 text-[var(--hud-accent-speed)]'
                : 'border-[var(--hud-border-glass)] bg-[var(--race-bg)]/60 text-[var(--race-white)]/75'
            }`}
          >
            RIDER: {riderVisible ? 'ON' : 'OFF'}
          </button>

          {/* Theme Switcher */}
          <div className="flex rounded-[8px] border border-[var(--hud-border-glass)] overflow-hidden bg-[var(--race-bg)]/60">
            {THEME_IDS.map((tid) => (
              <button
                key={tid}
                type="button"
                onClick={() => setTheme(tid)}
                className={`px-2 py-1 text-[10px] font-bold cursor-pointer ${
                  theme === tid
                    ? 'bg-[var(--hud-heritage-warm)] text-[var(--race-ink)]'
                    : 'text-[var(--race-white)]/80 hover:bg-[var(--race-white)]/10'
                }`}
              >
                {THEME_LABEL[tid]}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="comic-btn px-3 py-1 text-xs bg-[var(--race-red)] text-[var(--race-white)]"
          >
            TUTUP
          </button>
        </div>
      </div>

      {/* Interactive 3D Viewport */}
      <div className="relative flex-1 min-h-0 w-full overflow-hidden">
        <canvas ref={canvasRef} className="w-full h-full block touch-none cursor-grab active:cursor-grabbing" />

        {/* Subtle drag hint & mobile triangle badge */}
        <div className="pointer-events-none absolute left-3 bottom-2.5 flex flex-col gap-1">
          <span className="sm:hidden inline-block w-fit px-2 py-0.5 rounded-full text-[9px] font-bold bg-[var(--hud-surface-glass)] border border-[var(--hud-accent-speed)]/60 text-[var(--hud-accent-speed)]">
            {tris.toLocaleString('id-ID')} tris · 0 BoxGeometry
          </span>
          <span className="inline-block px-2.5 py-1 rounded-[8px] text-[10px] font-bold bg-[var(--hud-surface-glass)] border border-[var(--hud-border-glass)] text-[var(--race-white)]/85">
            Geser untuk putar 360° · Scroll/Cubit untuk zoom
          </span>
        </div>

        {/* Active Rider Persona Badge (top-right inside viewport) */}
        <div className="pointer-events-none absolute right-3 top-2.5 px-3 py-1.5 rounded-[10px] bg-[var(--hud-surface-glass)] border border-[var(--hud-border-glass)] text-right max-w-[240px]">
          <div className="font-display text-sm text-[var(--hud-heritage-warm)] leading-none">
            {activePersona.title}
          </div>
          <div className="text-[10px] text-[var(--race-white)]/75 mt-0.5 leading-snug">
            {activePersona.detail}
          </div>
        </div>
      </div>

      {/* Bottom Inspection Dock */}
      <div className="px-3 py-2.5 sm:px-4 sm:py-3 border-t border-[var(--hud-border-glass)] bg-[var(--hud-surface-glass)] pb-[max(0.75rem,env(safe-area-inset-bottom))] flex flex-col gap-2 z-10">
        {/* Pose Strip + Primary Apply CTA */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--race-white)]/65 mr-1">
              Pose:
            </span>
            {POSE_OPTIONS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPose(p.id)}
                className={`px-2.5 py-1 rounded-[8px] border text-[10px] font-bold cursor-pointer ${
                  pose === p.id
                    ? 'border-[var(--hud-accent-nos-3)] bg-[var(--hud-accent-nos-3)]/25 text-[var(--race-white)]'
                    : 'border-[var(--hud-border-glass)] bg-[var(--race-bg)]/60 text-[var(--race-white)]/75 hover:text-[var(--race-white)]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              onSelectBike(bike);
              onClose();
            }}
            className="comic-btn px-4 py-1.5 text-sm sm:text-base bg-[var(--hud-heritage-warm)] text-[var(--race-ink)]"
          >
            PAKAI MOTOR INI
          </button>
        </div>

        {/* 4 Bike + Rider Selector Cards with Stat Bars */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {BIKE_TYPES.map((bid) => {
            const spec = BIKE_SPECS[bid];
            const persona = RIDER_PERSONA[bid];
            const active = bike === bid;
            const spdPct = Math.max(20, Math.min(100, Math.round(((spec.maxSpeed - 1050) / 300) * 100)));
            const accPct = Math.max(20, Math.min(100, Math.round(((spec.accel - 560) / 320) * 100)));
            const hdlPct = Math.max(20, Math.min(100, Math.round(((spec.steerSpeed - 1.45) / 0.85) * 100)));
            return (
              <button
                key={bid}
                type="button"
                onClick={() => setBike(bid)}
                className={`rounded-[10px] border-2 p-2 text-left flex flex-col gap-1 cursor-pointer transition-colors ${
                  active
                    ? 'border-[var(--hud-accent-speed)] bg-[var(--hud-accent-speed)]/18'
                    : 'border-[var(--hud-border-glass)] bg-[var(--race-bg)]/60 opacity-85 hover:opacity-100'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-[var(--race-white)]/70 shrink-0"
                      style={{ backgroundColor: spec.color }}
                    />
                    <span className="font-display text-sm leading-none truncate">
                      {spec.label}
                    </span>
                  </div>
                  {active && (
                    <span className="text-[8px] font-bold text-[var(--hud-heritage-warm)] shrink-0">
                      AKTIF
                    </span>
                  )}
                </div>
                <span className="text-[9px] text-[var(--race-white)]/70 truncate">
                  {persona.title}
                </span>
                <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[8px] font-bold text-[var(--race-white)]/70">
                  <StatBar label="SPD" pct={spdPct} barClass="bg-[var(--hud-accent-speed)]" />
                  <StatBar label="ACC" pct={accPct} barClass="bg-[var(--race-green)]" />
                  <StatBar label="HDL" pct={hdlPct} barClass="bg-[var(--hud-accent-nos-2)]" />
                  <StatBar label="KO" pct={spec.meleePower} barClass="bg-[var(--race-red)]" />
                  <div className="col-span-2">
                    <StatBar label="BAL" pct={spec.maxBalance} barClass="bg-[var(--hud-heritage-warm)]" />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function StatBar({ label, pct, barClass }: { label: string; pct: number; barClass: string }) {
  return (
    <div className="flex items-center gap-1">
      <span className="w-5 shrink-0">{label}</span>
      <div className="flex-1 h-1 rounded-full bg-[var(--race-white)]/15 overflow-hidden">
        <div className={`h-full ${barClass}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
