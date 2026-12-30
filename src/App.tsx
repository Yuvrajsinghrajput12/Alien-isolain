import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Flame,
  Flashlight,
  Hand,
  Heart,
  KeyRound,
  Layers,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Radar,
  Rocket,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  TrainFront,
  Volume2,
  VolumeX,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import { MonetizationModal } from './components/MonetizationModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { initAdProvider, requestRewardedAd } from './services/adProvider';
import { NostrumSpaceEngine } from './space/engine';
import { ALIEN_SPECIES, getSpeciesForStage, TOTAL_STAGES } from './space/stages';
import { SHIP_LENGTH_KM, type GraphicsQuality, type HudSnapshot } from './space/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'TITLE',
  cameraMode: 'tpp',
  sectorName: 'Cryo & Docking Bay',
  sectorSubtitle: 'Airlock Sector · Hull Breach Watch',
  shipKm: 0.0,
  shipLengthKm: SHIP_LENGTH_KM,
  hullDeckLabel: 'Deck 1 · Cryo & Docking Bay',
  hp: 100,
  maxHp: 100,
  oxygen: 100,
  battery: 100,
  fuel: 100,
  flares: 3,
  medkits: 2,
  codesCollected: 0,
  codesTotal: 5,
  crouching: false,
  sprinting: false,
  hiding: false,
  flashlightOn: true,
  trackerOpen: true,
  alienState: 'STALKING',
  alienDistM: 60,
  trackerBlip: null,
  interactPrompt: null,
  transitOpen: false,
  transitStations: [],
  noiseLevel: 0,
  heartRateBpm: 72,
  damageFlash: 0,
  muted: false,
  noticeText: null,
  noticeTone: 'info',
  elapsedSec: 0,
  objectiveText: 'Access Code लो (CRT Terminal)',
  objectiveDistM: 120,
  alertActive: false,
  currentRoom: 'Main Corridor',
  roomCount: 8,
  minimapRooms: [],
  playerMapX: 0,
  playerMapZ: -6,
  playerYaw: 0,
  sectorLengthM: 216,
  inSafeRoom: true,
  volume: 0.36,
  stage: 1,
  totalStages: TOTAL_STAGES,
  unlockedStage: 1,
  alienCount: 2,
  alienSpeciesName: 'Stalker Xeno',
  alienSpeciesTag: 'T1 · LV 1-15',
  alienTier: 1,
  alienAccentHex: '#ef4444',
  stagesOpen: false,
  trackerBlips: [],
  graphicsQuality: 'balanced',
  touchSensitivity: 1.25,
  weapon: 'rpg',
  rpgAmmo: 10,
};

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<NostrumSpaceEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [sweepDeg, setSweepDeg] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [runLocked, setRunLocked] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [reviveMsg, setReviveMsg] = useState<string | null>(null);

  // Multi-touch / Pointer-captured 360° joystick & look state (works simultaneously with ZERO interference!)
  const joyPointerId = useRef<number | null>(null);
  const joyCenter = useRef<{ x: number; y: number } | null>(null);
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [joyActive, setJoyActive] = useState(false);
  const lookPointerId = useRef<number | null>(null);
  const lookLast = useRef<{ x: number; y: number } | null>(null);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
        try {
          await (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.('landscape');
        } catch {
          // orientation lock optional on iOS
        }
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      // fullscreen blocked in iframe
    }
  };

  const updateJoystick = (clientX: number, clientY: number) => {
    if (!joyCenter.current) return;
    const maxR = 42;
    const dx = clientX - joyCenter.current.x;
    const dy = clientY - joyCenter.current.y;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, maxR);
    const angle = dist > 0.001 ? Math.atan2(dy, dx) : 0;
    const kx = Math.cos(angle) * clampedDist;
    const ky = Math.sin(angle) * clampedDist;
    setJoyKnob({ x: kx, y: ky });

    // Subtle dead-zone + smooth response curve for delicate sneaking & crisp walking
    const norm = clampedDist / maxR;
    if (norm < 0.1) {
      engineRef.current?.setVirtualMove(0, 0);
    } else {
      const scaled = (norm - 0.1) / 0.9;
      engineRef.current?.setVirtualMove(Math.cos(angle) * scaled, -Math.sin(angle) * scaled);
    }
  };

  const resetJoystick = () => {
    joyPointerId.current = null;
    joyCenter.current = null;
    setJoyActive(false);
    setJoyKnob({ x: 0, y: 0 });
    engineRef.current?.setVirtualMove(0, 0);
  };

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const engine = new NostrumSpaceEngine(el, (snap) => setHud(snap));
    engineRef.current = engine;
    initAdProvider();
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Safe window-level pointer tracking fallback so joystick & look NEVER stall or throw if pointer capture is unavailable
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (e.pointerId === joyPointerId.current) {
        updateJoystick(e.clientX, e.clientY);
      } else if (e.pointerId === lookPointerId.current && lookLast.current) {
        engineRef.current?.addLookDelta(e.clientX - lookLast.current.x, e.clientY - lookLast.current.y);
        lookLast.current = { x: e.clientX, y: e.clientY };
      }
    };
    const onUp = (e: PointerEvent) => {
      if (e.pointerId === joyPointerId.current) {
        resetJoystick();
      } else if (e.pointerId === lookPointerId.current) {
        lookPointerId.current = null;
        lookLast.current = null;
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, []);

  // Detect touch/phone device & fullscreen state so mobile controls show in BOTH portrait AND landscape!
  useEffect(() => {
    const touch =
      typeof window !== 'undefined' &&
      (window.matchMedia('(pointer: coarse)').matches ||
        navigator.maxTouchPoints > 0 ||
        /android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent));
    setIsTouchDevice(touch);

    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Crisp radar sweep angle for the CRT motion tracker
  useEffect(() => {
    if (hud.phase !== 'PLAYING' || !hud.trackerOpen) return;
    const id = window.setInterval(() => {
      setSweepDeg((d) => (d + 9) % 360);
    }, 45);
    return () => window.clearInterval(id);
  }, [hud.phase, hud.trackerOpen]);

  return (
    <div
      className="relative h-dvh w-screen overflow-hidden bg-[#04070c] text-slate-100"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Isolated Full-Viewport WebGL Mount */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />
      <OfflineIndicator />

      {/* Subtle Space Suit Helmet Visor Vignette (FPP) */}
      {hud.phase === 'PLAYING' && hud.cameraMode === 'fpp' && !hud.hiding && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            boxShadow: 'inset 0 0 110px rgba(0, 0, 0, 0.72), inset 0 0 24px rgba(15, 23, 42, 0.85)',
          }}
        />
      )}

      {/* Louvered Locker Slats Overlay when hiding inside a locker! */}
      {hud.phase === 'PLAYING' && hud.hiding && (
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between bg-black/45">
          <div className="h-[24%] w-full bg-[#070a0f]" />
          <div className="flex flex-col gap-3 px-4">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="h-5 w-full bg-[#070a0f]/95 shadow-md" />
            ))}
          </div>
          <div className="h-[26%] w-full bg-[#070a0f]" />
        </div>
      )}

      {/* Red Emergency Alert Tension Vignette when the Monster is near or hunting */}
      {hud.phase === 'PLAYING' && hud.alertActive && (
        <div
          className="pointer-events-none absolute inset-0 z-10"
          style={{
            boxShadow: 'inset 0 0 130px rgba(220, 38, 38, 0.52), inset 0 0 42px rgba(127, 29, 29, 0.72)',
          }}
        />
      )}

      {/* Damage Flash */}
      {hud.damageFlash > 0.02 && (
        <div
          className="pointer-events-none absolute inset-0 z-10"
          style={{
            backgroundColor: `rgba(185, 28, 28, ${hud.damageFlash * 0.52})`,
          }}
        />
      )}

      {/* ================= TITLE SCREEN ================= */}
      {hud.phase === 'TITLE' && (
        <div
          className="absolute inset-0 z-20 flex flex-col items-start justify-between p-6 sm:p-12"
          style={{
            background:
              'linear-gradient(90deg, rgba(4, 7, 12, 0.9) 0%, rgba(4, 7, 12, 0.52) 48%, rgba(4, 7, 12, 0.14) 100%)',
          }}
        >
          <div className="flex items-center gap-3 text-xs tracking-wider text-amber-300/90 uppercase font-mono-num">
            <span>Deep-Space Survival</span>
            <span aria-hidden="true">·</span>
            <span>15.0 KM Starship</span>
          </div>

          <div className="max-w-xl">
            <h1 className="font-display text-5xl font-bold tracking-[0.14em] text-slate-50 sm:text-7xl">
              NOSTRUM-15
            </h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-300 sm:text-base">
              15 किलोमीटर लंबे सुनसान स्पेसशिप में आप अकेले हैं — फर-कॉलर ब्लैक लेदर जैकेट और
              टैक्टिकल गियर में। Motion Tracker से Alien की आहट सुनें, सेफ रूम में रहें, 5 Access
              Codes जमा करें और Escape Shuttle तक पहुँचें।
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono-num text-slate-400">
              <span>HDR 3D Engine</span>
              <span aria-hidden="true">·</span>
              <span>Enclosed Safe Room</span>
              <span aria-hidden="true">·</span>
              <span>5 Decks · Multi-Room</span>
              <span aria-hidden="true">·</span>
              <span>Xenomorph AI</span>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => engineRef.current?.startGame()}
                className="flex cursor-pointer items-center gap-2.5 rounded-sm border border-amber-400/70 bg-amber-500/90 px-8 py-3.5 font-display text-base font-bold tracking-widest text-slate-950 uppercase transition-colors hover:bg-amber-400 whitespace-nowrap"
              >
                <Play size={18} fill="currentColor" />
                Play
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.toggleCamera()}
                className="flex cursor-pointer items-center gap-2 rounded-sm border border-white/25 px-5 py-3.5 text-xs font-semibold tracking-wider text-slate-100 uppercase transition-colors hover:border-amber-300/60 whitespace-nowrap"
                style={{ backgroundColor: 'rgba(10, 16, 26, 0.84)' }}
              >
                <Camera size={15} />
                View: {hud.cameraMode.toUpperCase()}
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.toggleStagesMenu()}
                className="flex cursor-pointer items-center gap-2 rounded-sm border border-red-400/45 px-5 py-3.5 text-xs font-semibold tracking-wider text-red-200 uppercase transition-colors hover:border-red-300 whitespace-nowrap"
                style={{ backgroundColor: 'rgba(28, 10, 14, 0.88)' }}
              >
                <Layers size={15} />
                60 Stages
              </button>
              <PWAInstallButton />
              <button
                type="button"
                onClick={toggleFullscreen}
                className="flex cursor-pointer items-center gap-2 rounded-sm border border-white/25 px-4 py-3.5 text-xs font-semibold tracking-wider text-slate-100 uppercase transition-colors hover:border-amber-300/60 whitespace-nowrap"
                style={{ backgroundColor: 'rgba(10, 16, 26, 0.84)' }}
                title="Fullscreen Landscape Mode"
              >
                {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
                <span className="hidden sm:inline">{isFullscreen ? 'Exit Full' : 'Fullscreen'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShopOpen(true)}
                className="flex cursor-pointer items-center gap-2 rounded-sm border border-amber-400/55 px-4 py-3.5 text-xs font-bold tracking-wider text-amber-200 uppercase transition-colors hover:border-amber-300 whitespace-nowrap"
                style={{ backgroundColor: 'rgba(28, 18, 6, 0.88)' }}
              >
                <ShoppingBag size={15} />
                Store
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono-num text-slate-400">
            <span>WASD Move</span>
            <span>·</span>
            <span>Drag / Arrows Look</span>
            <span>·</span>
            <span>Shift Run</span>
            <span>·</span>
            <span>C Crouch</span>
            <span>·</span>
            <span>E Door / Locker</span>
            <span>·</span>
            <span>Space / Right-Click Flamer</span>
            <span>·</span>
            <span>G Flare</span>
            <span>·</span>
            <span>M Tracker</span>
            <span>·</span>
            <span>L Torch</span>
            <span>·</span>
            <span>T Rail</span>
            <span>·</span>
            <span>V TPP / FPP</span>
          </div>
        </div>
      )}

      {/* ================= ACTIVE GAMEPLAY HUD ================= */}
      {hud.phase === 'PLAYING' && (
        <>
          {/* Smooth 360° Pointer-Captured Virtual Joystick (shows on ALL phones — Portrait & Landscape!) */}
          <div
            className={`pointer-events-auto absolute bottom-5 left-4 z-20 flex h-36 w-36 touch-none select-none items-center justify-center ${
              isTouchDevice ? 'flex' : 'sm:hidden'
            }`}
            style={{ paddingLeft: 'env(safe-area-inset-left)', paddingBottom: 'env(safe-area-inset-bottom)' }}
            onPointerDown={(e) => {
              if (joyPointerId.current !== null) return;
              e.stopPropagation();
              try {
                e.currentTarget.setPointerCapture?.(e.pointerId);
              } catch {
                // Safe fallback: window pointermove/pointerup listeners handle tracking seamlessly
              }
              joyPointerId.current = e.pointerId;
              const rect = e.currentTarget.getBoundingClientRect();
              joyCenter.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
              setJoyActive(true);
              updateJoystick(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (e.pointerId !== joyPointerId.current) return;
              e.stopPropagation();
              updateJoystick(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              if (e.pointerId !== joyPointerId.current) return;
              resetJoystick();
            }}
            onPointerCancel={(e) => {
              if (e.pointerId !== joyPointerId.current) return;
              resetJoystick();
            }}
          >
            <div
              className="pointer-events-none relative flex h-28 w-28 items-center justify-center rounded-full border-2"
              style={{
                borderColor: joyActive ? 'rgba(251, 191, 36, 0.7)' : 'rgba(255, 255, 255, 0.25)',
                backgroundColor: 'rgba(6, 10, 18, 0.42)',
                boxShadow: 'inset 0 0 18px rgba(0, 0, 0, 0.55)',
              }}
            >
              {/* Directional axis ticks */}
              <div className="absolute top-2 h-1.5 w-1.5 rounded-full bg-white/35" />
              <div className="absolute bottom-2 h-1.5 w-1.5 rounded-full bg-white/35" />
              <div className="absolute left-2 h-1.5 w-1.5 rounded-full bg-white/35" />
              <div className="absolute right-2 h-1.5 w-1.5 rounded-full bg-white/35" />
              {/* Tactile 360° Thumb Knob */}
              <div
                className="h-12 w-12 rounded-full border-2 border-amber-300/85 shadow-lg"
                style={{
                  backgroundColor: joyActive ? 'rgba(245, 158, 11, 0.62)' : 'rgba(245, 158, 11, 0.4)',
                  transform: `translate3d(${joyKnob.x}px, ${joyKnob.y}px, 0)`,
                  transition: joyActive ? 'none' : 'transform 120ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              />
            </div>
          </div>
          {/* Multi-touch Right-Side Camera Look Zone (works on Portrait & Landscape phones!) */}
          <div
            className={`absolute inset-y-14 right-0 z-10 w-[56%] touch-none select-none ${
              isTouchDevice ? 'block' : 'sm:hidden'
            }`}
            onPointerDown={(e) => {
              if (lookPointerId.current !== null) return;
              try {
                e.currentTarget.setPointerCapture?.(e.pointerId);
              } catch {
                // Safe fallback: window pointermove/pointerup listeners handle tracking seamlessly
              }
              lookPointerId.current = e.pointerId;
              lookLast.current = { x: e.clientX, y: e.clientY };
            }}
            onPointerMove={(e) => {
              if (e.pointerId !== lookPointerId.current || !lookLast.current) return;
              engineRef.current?.addLookDelta(e.clientX - lookLast.current.x, e.clientY - lookLast.current.y);
              lookLast.current = { x: e.clientX, y: e.clientY };
            }}
            onPointerUp={(e) => {
              if (e.pointerId !== lookPointerId.current) return;
              lookPointerId.current = null;
              lookLast.current = null;
            }}
            onPointerCancel={(e) => {
              if (e.pointerId !== lookPointerId.current) return;
              lookPointerId.current = null;
              lookLast.current = null;
            }}
          />

          {/* Subtle Center Reticle */}
          {!hud.hiding && !hud.transitOpen && (
            <div className="pointer-events-none absolute top-1/2 left-1/2 z-10 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-300/75" />
          )}

          {/* Top Bar: Sector & 15.00 KM Spine Readout + Quick Actions */}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-4 p-3 sm:p-5">
            <div
              className="flex items-center gap-3 rounded-sm border border-white/12 px-3 py-2"
              style={{ backgroundColor: 'rgba(5, 9, 15, 0.84)' }}
            >
              <img
                src="/assets/aistudio/IMG_514e588e-646c-47a8-b7f2-80e33055ae42_dbab1eab.jpg"
                alt="Commander Portrait"
                className="h-11 w-11 shrink-0 rounded-sm border border-amber-400/55 object-cover object-top"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-display text-xs font-bold tracking-wider text-amber-300 uppercase sm:text-sm">
                    {hud.sectorName}
                  </span>
                  <span className="rounded-sm border border-emerald-500/35 bg-emerald-950/60 px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-emerald-300 uppercase">
                    {hud.inSafeRoom ? 'SAFE ROOM · SEALED' : hud.currentRoom}
                  </span>
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] font-mono-num text-slate-300">
                  <span className="text-emerald-300">
                    {hud.shipKm.toFixed(2)} / {hud.shipLengthKm.toFixed(1)} km
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{hud.roomCount} Rooms</span>
                  <span aria-hidden="true">·</span>
                  <span className="flex items-center gap-1 text-amber-200">
                    <KeyRound size={11} />
                    {hud.codesCollected}/{hud.codesTotal} Codes
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{formatTime(hud.elapsedSec)}</span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2 border-t border-white/10 pt-1 text-[11px] font-medium text-emerald-300">
                  <span
                    className="rounded-sm border px-1.5 py-0.5 text-[10px] font-mono-num font-bold uppercase"
                    style={{
                      borderColor: `${hud.alienAccentHex}88`,
                      color: hud.alienAccentHex,
                      backgroundColor: 'rgba(6, 8, 14, 0.9)',
                    }}
                  >
                    LV {hud.stage}/{hud.totalStages} · {hud.alienSpeciesName} ({hud.alienCount})
                  </span>
                  <span>{hud.objectiveText}</span>
                  <span className="font-mono-num text-amber-300">{hud.objectiveDistM}m</span>
                </div>
              </div>
            </div>

            <div className="pointer-events-auto flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => engineRef.current?.toggleStagesMenu()}
                title="60 Stages & Alien Species"
                className="flex h-9 cursor-pointer items-center gap-1.5 rounded-sm border border-red-400/45 px-2.5 text-xs font-medium text-red-200 transition-colors hover:border-red-300 whitespace-nowrap"
                style={{ backgroundColor: 'rgba(28, 10, 14, 0.88)' }}
              >
                <Layers size={14} />
                <span className="hidden sm:inline">LV {hud.stage}</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.toggleTransitMenu()}
                title="15 km Transit Rail (T)"
                className="flex h-9 cursor-pointer items-center gap-1.5 rounded-sm border border-amber-400/35 px-2.5 text-xs font-medium text-amber-200 transition-colors hover:border-amber-300 whitespace-nowrap"
                style={{ backgroundColor: 'rgba(10, 16, 26, 0.86)' }}
              >
                <TrainFront size={14} />
                <span className="hidden sm:inline">Rail</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.toggleCamera()}
                title="Toggle FPP / TPP Space Suit (V)"
                className="flex h-9 cursor-pointer items-center gap-1.5 rounded-sm border border-white/15 px-2.5 text-xs font-medium text-slate-200 transition-colors hover:border-amber-300/60 whitespace-nowrap"
                style={{ backgroundColor: 'rgba(10, 16, 26, 0.86)' }}
              >
                <Camera size={14} />
                <span className="hidden sm:inline">{hud.cameraMode.toUpperCase()}</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.toggleFlashlight()}
                title="Flashlight (L)"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-sm border border-white/15 text-slate-200 transition-colors hover:border-amber-300/60"
                style={{
                  backgroundColor: hud.flashlightOn
                    ? 'rgba(217, 138, 22, 0.3)'
                    : 'rgba(10, 16, 26, 0.86)',
                }}
              >
                <Flashlight size={15} />
              </button>
              <div
                className="flex h-9 items-center gap-1.5 rounded-sm border border-white/15 px-2"
                style={{ backgroundColor: 'rgba(10, 16, 26, 0.86)' }}
              >
                <button
                  type="button"
                  onClick={() => engineRef.current?.toggleMute()}
                  title="Mute / Unmute Audio"
                  className="flex cursor-pointer items-center justify-center text-slate-200 hover:text-amber-300"
                >
                  {hud.muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={hud.muted ? 0 : Math.round(hud.volume * 100)}
                  onChange={(e) => engineRef.current?.setVolume(Number(e.target.value) / 100)}
                  title="Soft Volume Control"
                  className="hidden h-1 w-14 cursor-pointer accent-amber-400 sm:block"
                />
              </div>
              <button
                type="button"
                onClick={() => engineRef.current?.togglePause()}
                title="Pause (P)"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-sm border border-white/15 text-slate-200 transition-colors hover:border-white/40"
                style={{ backgroundColor: 'rgba(10, 16, 26, 0.86)' }}
              >
                <Pause size={15} />
              </button>
            </div>
          </div>

          {/* Diegetic Event Toast */}
          {hud.noticeText && (
            <div className="pointer-events-none absolute top-20 left-1/2 z-20 -translate-x-1/2">
              <div
                className={`rounded-sm border px-4 py-1.5 text-xs font-medium tracking-wide sm:text-sm ${
                  hud.noticeTone === 'danger'
                    ? 'border-red-500/60 text-red-200'
                    : hud.noticeTone === 'warn'
                      ? 'border-amber-400/50 text-amber-200'
                      : hud.noticeTone === 'good'
                        ? 'border-emerald-400/50 text-emerald-200'
                        : 'border-white/20 text-slate-100'
                }`}
                style={{ backgroundColor: 'rgba(5, 9, 15, 0.9)' }}
              >
                {hud.noticeText}
              </div>
            </div>
          )}

          {/* Contextual Interact Prompt */}
          {hud.interactPrompt && (
            <div className="pointer-events-auto absolute bottom-28 left-1/2 z-20 -translate-x-1/2 sm:bottom-24">
              <button
                type="button"
                onClick={() => engineRef.current?.interact()}
                className="flex cursor-pointer items-center gap-2 rounded-sm border border-amber-400/60 px-4 py-2 text-xs font-semibold tracking-wider text-amber-200 uppercase hover:border-amber-300"
                style={{ backgroundColor: 'rgba(8, 12, 20, 0.92)' }}
              >
                <Hand size={14} />
                {hud.interactPrompt}
              </button>
            </div>
          )}

          {/* AUTHENTIC PHOSPHOR-GREEN CRT MOTION TRACKER (Bottom-Left on Desktop, Top-Right on Mobile!) */}
          {hud.trackerOpen && (
            <div
              className="pointer-events-none absolute top-24 right-3 z-20 w-[116px] rounded-sm border border-emerald-500/45 p-1.5 sm:top-auto sm:right-auto sm:bottom-5 sm:left-5 sm:w-[162px] sm:p-2"
              style={{ backgroundColor: 'rgba(3, 14, 9, 0.92)' }}
            >
              <div className="mb-1 flex items-center justify-between text-[10px] font-mono-num text-emerald-400">
                <span>M-TRACKER</span>
                <span>{hud.trackerBlip ? `${hud.trackerBlip.distanceM}m` : 'CLEAR'}</span>
              </div>
              <svg viewBox="-100 -100 200 120" className="h-auto w-full">
                {/* Range Arcs */}
                <path d="M -92 0 A 92 92 0 0 1 92 0" fill="none" stroke="rgba(34,197,94,0.28)" strokeWidth="1.5" />
                <path d="M -62 0 A 62 62 0 0 1 62 0" fill="none" stroke="rgba(34,197,94,0.22)" strokeWidth="1.2" />
                <path d="M -32 0 A 32 32 0 0 1 32 0" fill="none" stroke="rgba(34,197,94,0.2)" strokeWidth="1.2" />
                <line x1="-95" y1="0" x2="95" y2="0" stroke="rgba(34,197,94,0.2)" strokeWidth="1" />
                <line x1="0" y1="0" x2="0" y2="-95" stroke="rgba(34,197,94,0.24)" strokeWidth="1" />

                {/* Sweeping Scan Beam */}
                <line
                  x1="0"
                  y1="0"
                  x2={Math.sin(((sweepDeg % 160) - 80) * (Math.PI / 180)) * 90}
                  y2={-Math.cos(((sweepDeg % 160) - 80) * (Math.PI / 180)) * 90}
                  stroke="rgba(74, 222, 128, 0.55)"
                  strokeWidth="2"
                />

                {/* Player Center Marker */}
                <polygon points="0,-6 5,4 -5,4" fill="#4ade80" />

                {/* Live Multi-Alien Motion Blips (shows ALL nearby hunters simultaneously!) */}
                {hud.trackerBlips.map((b, idx) => (
                  <g key={`${idx}-${b.distanceM}`}>
                    <circle
                      cx={b.x * 88}
                      cy={Math.min(-6, b.y * 88)}
                      r={b.inVent ? 5.2 : 6.8}
                      fill={b.inVent ? 'rgba(250, 204, 21, 0.85)' : b.speciesColor || 'rgba(74, 222, 128, 0.96)'}
                    />
                    <circle
                      cx={b.x * 88}
                      cy={Math.min(-6, b.y * 88)}
                      r="11.5"
                      fill="none"
                      stroke={b.inVent ? 'rgba(250, 204, 21, 0.4)' : b.speciesColor || 'rgba(74, 222, 128, 0.45)'}
                      strokeWidth="1.4"
                    />
                  </g>
                ))}
              </svg>
              <div className="mt-0.5 flex items-center justify-between text-[9px] font-mono-num uppercase text-emerald-300/85">
                <span>
                  {hud.alienState === 'HUNTING'
                    ? 'ALERT: CHASE'
                    : hud.alienState === 'VENT_PATROL'
                      ? 'VENT NOISE'
                      : hud.alienState === 'INVESTIGATING'
                        ? 'SEARCHING'
                        : 'SCANNING'}
                </span>
                <span>{hud.heartRateBpm} BPM</span>
              </div>
            </div>
          )}

          {/* Compact Architectural Deck Floorplan Map (Desktop top-right below buttons) */}
          {hud.minimapRooms.length > 0 && (
            <div
              className="pointer-events-none absolute top-16 right-5 z-20 hidden w-[142px] rounded-sm border border-white/15 p-2 sm:block"
              style={{ backgroundColor: 'rgba(5, 9, 15, 0.86)' }}
            >
              <div className="mb-1 flex items-center justify-between text-[9px] font-mono-num tracking-wider text-slate-300 uppercase">
                <span>DECK MAP</span>
                <span className="text-amber-300">{hud.roomCount} RM</span>
              </div>
              <svg viewBox="-30 -224 60 232" className="h-[190px] w-full">
                {/* Main Central Corridor Spine */}
                <rect x="-5.4" y={-hud.sectorLengthM} width="10.8" height={hud.sectorLengthM} fill="rgba(51,65,85,0.65)" stroke="rgba(148,163,184,0.35)" strokeWidth="0.6" />
                {/* Every Walkable Furnished Room */}
                {hud.minimapRooms.map((rm) => {
                  const isHere = hud.currentRoom === rm.name;
                  return (
                    <g key={rm.name}>
                      <rect
                        x={rm.minX}
                        y={rm.minZ}
                        width={rm.maxX - rm.minX}
                        height={rm.maxZ - rm.minZ}
                        fill={isHere ? 'rgba(245,158,11,0.32)' : 'rgba(15,23,42,0.88)'}
                        stroke={rm.accent}
                        strokeWidth={isHere ? '1.3' : '0.75'}
                      />
                    </g>
                  );
                })}
                {/* Live Player Position & Facing Arrow */}
                <g transform={`translate(${hud.playerMapX}, ${hud.playerMapZ}) rotate(${(-hud.playerYaw * 180) / Math.PI})`}>
                  <polygon points="0,-4.8 3.2,3.2 -3.2,3.2" fill="#34d399" />
                </g>
              </svg>
              <div className="mt-1 truncate text-center text-[9px] font-mono-num text-emerald-300 uppercase">
                {hud.currentRoom}
              </div>
            </div>
          )}

          {/* Bottom Unified Dock: Vitals + Action Controls */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-wrap items-end justify-center gap-2 p-3 sm:justify-end sm:p-5">
            {/* Compact Suit Telemetry */}
            <div
              className="flex items-center gap-3 rounded-sm border border-white/12 px-3 py-2 text-[11px] font-mono-num"
              style={{ backgroundColor: 'rgba(5, 9, 15, 0.86)' }}
            >
              <span className="flex items-center gap-1 text-red-300">
                <Heart size={13} />
                {hud.hp}
              </span>
              <span className="flex items-center gap-1 text-sky-300">
                <Wind size={13} />
                {hud.oxygen}%
              </span>
              <span className="flex items-center gap-1 text-amber-300">
                <Flame size={13} />
                {hud.fuel}%
              </span>
              <span className="text-slate-400">
                BATT {hud.battery}%
              </span>
            </div>

            {/* Action Buttons (big thumb-friendly RUN + FLAMER + CROUCH + FLARE + MED on phone!) */}
            <div
              className="pointer-events-auto flex items-center gap-1.5"
              style={{ paddingRight: 'env(safe-area-inset-right)', paddingBottom: 'env(safe-area-inset-bottom)' }}
            >
              <button
                type="button"
                onClick={() => {
                  const next = !runLocked;
                  setRunLocked(next);
                  engineRef.current?.setVirtualSprint(next);
                }}
                className="flex h-11 cursor-pointer items-center gap-1 rounded-sm border border-emerald-400/45 px-2.5 text-[11px] font-bold tracking-wider uppercase whitespace-nowrap"
                style={{
                  backgroundColor: runLocked ? 'rgba(16, 185, 129, 0.42)' : 'rgba(10, 16, 26, 0.88)',
                  color: runLocked ? '#ecfdf5' : '#a7f3d0',
                }}
                title="Run / Sprint"
              >
                <Zap size={14} />
                Run
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.toggleCrouch()}
                className="h-11 cursor-pointer rounded-sm border border-white/15 px-3 text-[11px] font-semibold tracking-wider uppercase whitespace-nowrap"
                style={{
                  backgroundColor: hud.crouching ? 'rgba(16, 185, 129, 0.34)' : 'rgba(10, 16, 26, 0.88)',
                }}
              >
                {hud.crouching ? 'Stand' : 'Crouch'}
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.toggleTracker()}
                title="Motion Tracker (M)"
                className="flex h-11 w-10 cursor-pointer items-center justify-center rounded-sm border border-emerald-500/35 text-emerald-300"
                style={{
                  backgroundColor: hud.trackerOpen ? 'rgba(16, 185, 129, 0.24)' : 'rgba(10, 16, 26, 0.88)',
                }}
              >
                <Radar size={16} />
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.throwFlare()}
                title="Throw Flare (G)"
                className="flex h-11 cursor-pointer items-center gap-1 rounded-sm border border-red-400/35 px-2.5 text-[11px] font-mono-num text-red-200 whitespace-nowrap"
                style={{ backgroundColor: 'rgba(10, 16, 26, 0.88)' }}
              >
                <Sparkles size={14} />
                {hud.flares}
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.useMedkit()}
                title="Use Medkit (H)"
                className="flex h-11 cursor-pointer items-center gap-1 rounded-sm border border-sky-400/35 px-2.5 text-[11px] font-mono-num text-sky-200 whitespace-nowrap"
                style={{ backgroundColor: 'rgba(10, 16, 26, 0.88)' }}
              >
                <Heart size={14} />
                {hud.medkits}
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.toggleWeapon()}
                title="Switch Weapon: RPG-7 / Flamer (R / Tab / 1 / 2)"
                className="flex h-11 cursor-pointer items-center gap-1 rounded-sm border px-2.5 text-[11px] font-mono-num font-bold uppercase whitespace-nowrap"
                style={{
                  borderColor: hud.weapon === 'rpg' ? '#f87171' : '#f59e0b',
                  backgroundColor: hud.weapon === 'rpg' ? 'rgba(127, 29, 29, 0.72)' : 'rgba(120, 53, 15, 0.65)',
                  color: hud.weapon === 'rpg' ? '#fecaca' : '#fde68a',
                }}
              >
                {hud.weapon === 'rpg' ? <Rocket size={14} /> : <Flame size={14} />}
                {hud.weapon === 'rpg' ? `RPG ${hud.rpgAmmo}` : 'FLM'}
              </button>
              <button
                type="button"
                onPointerDown={() => engineRef.current?.triggerFlamer(true)}
                onPointerUp={() => engineRef.current?.triggerFlamer(false)}
                onPointerLeave={() => engineRef.current?.triggerFlamer(false)}
                onPointerCancel={() => engineRef.current?.triggerFlamer(false)}
                className="flex h-11 cursor-pointer items-center gap-1.5 rounded-sm border px-4 text-xs font-bold tracking-wider uppercase whitespace-nowrap"
                style={{
                  borderColor: hud.weapon === 'rpg' ? '#fca5a5' : '#fbbf24',
                  backgroundColor: hud.weapon === 'rpg' ? '#dc2626' : '#d97706',
                  color: hud.weapon === 'rpg' ? '#fef2f2' : '#0f172a',
                }}
              >
                {hud.weapon === 'rpg' ? <Rocket size={15} /> : <Flame size={15} />}
                {hud.weapon === 'rpg' ? 'FIRE RPG' : 'Flamer'}
              </button>
            </div>
          </div>

          {/* 15 KM High-Speed Transit Rail Deck Selector Modal */}
          {hud.transitOpen && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/75 p-4">
              <div
                className="w-full max-w-md rounded-sm border border-amber-400/45 p-5"
                style={{ backgroundColor: '#070c14' }}
              >
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-lg font-bold tracking-wider text-amber-300 uppercase">
                      15.0 KM Transit Rail
                    </h2>
                    <p className="text-xs text-slate-400">
                      Choose destination deck along the main ship spine.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.toggleTransitMenu()}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-sm border border-white/15 text-slate-300 hover:border-white/40"
                  >
                    <X size={16} />
                  </button>
                </div>
                <div className="flex flex-col gap-2">
                  {hud.transitStations.map((st, idx) => (
                    <button
                      key={st.label}
                      type="button"
                      onClick={() => engineRef.current?.travelToSector(idx)}
                      className="flex cursor-pointer items-center justify-between rounded-sm border border-white/12 px-4 py-3 text-left transition-colors hover:border-amber-400/60 hover:bg-amber-500/10"
                      style={{ backgroundColor: 'rgba(13, 20, 31, 0.92)' }}
                    >
                      <span className="text-sm font-semibold text-slate-100">
                        Deck {idx + 1} · {st.label}
                      </span>
                      <span className="font-mono-num text-xs text-amber-300">
                        {st.km.toFixed(1)} km
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* ================= CINEMATIC DOOR INTRO OVERLAY ================= */}
      {hud.phase === 'INTRO' && (
        <div
          className="absolute inset-0 z-30 flex flex-col justify-between"
          onClick={() => engineRef.current?.skipIntro(false)}
        >
          {/* Top Letterbox Bar */}
          <div className="flex h-14 items-center justify-between bg-black px-5 sm:h-16 sm:px-8">
            <div className="font-mono-num text-[11px] tracking-[0.22em] text-amber-300/90 uppercase">
              NOSTRUM-15 · {hud.hullDeckLabel}
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                engineRef.current?.skipIntro(false);
              }}
              className="cursor-pointer rounded-sm border border-white/25 bg-white/5 px-3.5 py-1.5 font-mono-num text-[11px] font-semibold tracking-widest text-slate-100 uppercase hover:border-amber-300 hover:text-amber-300"
            >
              Skip
            </button>
          </div>

          {/* Bottom Letterbox Bar */}
          <div className="flex h-16 flex-col items-center justify-center bg-black px-4 text-center sm:h-20">
            <div className="font-display text-sm font-bold tracking-[0.2em] text-slate-100 uppercase sm:text-base">
              LV {hud.stage} · {hud.alienSpeciesName}
            </div>
            <div className="mt-0.5 font-mono-num text-[10px] tracking-[0.22em] text-emerald-300/90 uppercase">
              Safe Room Blast Door · Opening
            </div>
          </div>
        </div>
      )}

      {/* ================= PAUSED & PHONE SETTINGS OVERLAY ================= */}
      {hud.phase === 'PAUSED' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/78 p-4">
          <div className="w-full max-w-sm rounded-sm border border-white/20 bg-[#070c14] p-5 text-center">
            <h2 className="font-display text-2xl font-bold tracking-widest uppercase">Paused · Settings</h2>
            <p className="mt-1 font-mono-num text-xs text-slate-400">
              LV {hud.stage}/{hud.totalStages} · {hud.shipKm.toFixed(2)} km · {hud.codesCollected}/{hud.codesTotal} Codes
            </p>

            {/* Phone Graphics Quality Preset */}
            <div className="mt-4 text-left">
              <div className="mb-1.5 font-mono-num text-[10px] tracking-wider text-slate-400 uppercase">
                Graphics Quality (Phone Smoothness)
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['smooth', 'balanced', 'hdr'] as GraphicsQuality[]).map((q) => {
                  const active = hud.graphicsQuality === q;
                  return (
                    <button
                      key={q}
                      type="button"
                      onClick={() => engineRef.current?.setGraphicsQuality(q)}
                      className="cursor-pointer rounded-sm border py-2 text-[11px] font-bold uppercase"
                      style={{
                        borderColor: active ? '#f59e0b' : 'rgba(255,255,255,0.18)',
                        backgroundColor: active ? 'rgba(245, 158, 11, 0.25)' : 'rgba(12, 18, 28, 0.9)',
                        color: active ? '#fde68a' : '#cbd5e1',
                      }}
                    >
                      {q === 'smooth' ? 'Smooth' : q === 'balanced' ? 'Balanced' : 'Ultra'}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Touch Look Sensitivity Slider */}
            <div className="mt-3 text-left">
              <div className="mb-1 flex justify-between font-mono-num text-[10px] text-slate-400 uppercase">
                <span>Touch Sensitivity</span>
                <span className="text-amber-300">{hud.touchSensitivity.toFixed(2)}×</span>
              </div>
              <input
                type="range"
                min={50}
                max={220}
                value={Math.round(hud.touchSensitivity * 100)}
                onChange={(e) => engineRef.current?.setTouchSensitivity(Number(e.target.value) / 100)}
                className="h-2 w-full cursor-pointer accent-amber-400"
              />
            </div>

            {/* Audio Volume Slider */}
            <div className="mt-3 text-left">
              <div className="mb-1 flex justify-between font-mono-num text-[10px] text-slate-400 uppercase">
                <span>Audio Volume</span>
                <span className="text-emerald-300">{hud.muted ? 'MUTE' : `${Math.round(hud.volume * 100)}%`}</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={hud.muted ? 0 : Math.round(hud.volume * 100)}
                onChange={(e) => engineRef.current?.setVolume(Number(e.target.value) / 100)}
                className="h-2 w-full cursor-pointer accent-emerald-400"
              />
            </div>

            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={toggleFullscreen}
                className="flex h-9 cursor-pointer items-center gap-1.5 rounded-sm border border-white/20 px-3 text-xs font-semibold text-slate-200 uppercase"
              >
                {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                {isFullscreen ? 'Exit Full' : 'Fullscreen'}
              </button>
              <PWAInstallButton compact />
              <button
                type="button"
                onClick={() => setShopOpen(true)}
                className="flex h-9 cursor-pointer items-center gap-1.5 rounded-sm border border-amber-400/50 px-3 text-xs font-bold text-amber-200 uppercase"
                style={{ backgroundColor: 'rgba(28, 18, 6, 0.9)' }}
              >
                <ShoppingBag size={14} />
                Store
              </button>
            </div>

            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => engineRef.current?.togglePause()}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-sm bg-amber-500 py-2.5 text-sm font-bold text-slate-950 uppercase hover:bg-amber-400"
              >
                <Play size={16} fill="currentColor" />
                Resume
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.startGame()}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-sm border border-white/20 py-2.5 text-sm font-semibold text-slate-100 uppercase hover:border-amber-300/60"
              >
                <RotateCcw size={15} />
                Restart
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= 60-STAGE SELECTOR MODAL (4 ALIEN SPECIES, CHANGES EVERY 15 LEVELS!) ================= */}
      {hud.stagesOpen && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/85 p-4">
          <div
            className="flex max-h-[86dvh] w-full max-w-2xl flex-col rounded-sm border border-red-500/45 p-5"
            style={{ backgroundColor: '#06090f' }}
          >
            <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h2 className="font-display text-lg font-bold tracking-wider text-red-300 uppercase">
                  60 Horror Stages · 4 Alien Species
                </h2>
                <p className="text-xs text-slate-400">
                  हर 15 लेवल पर नया और ज़्यादा खतरनाक Alien आता है — किसी भी लेवल से खेलें!
                </p>
              </div>
              <button
                type="button"
                onClick={() => engineRef.current?.toggleStagesMenu()}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-sm border border-white/15 text-slate-300 hover:border-white/40"
              >
                <X size={16} />
              </button>
            </div>
            <div className="overflow-y-auto pr-1 space-y-4">
              {ALIEN_SPECIES.map((sp) => (
                <div key={sp.id} className="rounded-sm border border-white/10 p-3" style={{ backgroundColor: 'rgba(10, 14, 22, 0.8)' }}>
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: sp.accentHex }}
                      />
                      <span className="font-display text-sm font-bold uppercase" style={{ color: sp.accentHex }}>
                        Tier {sp.tier} · {sp.name}
                      </span>
                      <span className="text-[11px] text-slate-400">{sp.subtitle}</span>
                    </div>
                    <span className="font-mono-num text-[11px] text-slate-300">
                      LV {sp.minStage}–{sp.maxStage}
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-[repeat(15,minmax(0,1fr))]">
                    {Array.from({ length: 15 }, (_, idx) => sp.minStage + idx).map((lv) => {
                      const active = hud.stage === lv;
                      return (
                        <button
                          key={lv}
                          type="button"
                          onClick={() => engineRef.current?.startStage(lv)}
                          className="cursor-pointer rounded-sm border py-1.5 text-center font-mono-num text-xs font-bold transition-colors hover:brightness-125"
                          style={{
                            borderColor: active ? sp.accentHex : 'rgba(255,255,255,0.16)',
                            backgroundColor: active ? `${sp.accentHex}33` : 'rgba(6, 10, 16, 0.9)',
                            color: active ? '#fff' : '#cbd5e1',
                          }}
                        >
                          {lv}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ================= STAGE CLEAR / NEXT LEVEL ================= */}
      {hud.phase === 'STAGE_CLEAR' && (() => {
        const nextStageNum = Math.min(TOTAL_STAGES, hud.stage + 1);
        const nextSp = getSpeciesForStage(nextStageNum);
        const isNewAlien = nextSp.tier > hud.alienTier;
        return (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/84 p-4">
            <div className="w-full max-w-md rounded-sm border border-emerald-400/50 bg-[#060a10] p-8 text-center">
              <div className="font-mono-num text-xs tracking-widest text-emerald-300 uppercase">
                Stage {hud.stage} / {hud.totalStages} Cleared
              </div>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-widest text-slate-50 uppercase">
                Level Complete!
              </h2>
              {isNewAlien ? (
                <div
                  className="mt-4 rounded-sm border p-3 text-left"
                  style={{ borderColor: nextSp.accentHex, backgroundColor: 'rgba(18, 10, 22, 0.9)' }}
                >
                  <div className="text-[10px] font-mono-num font-bold tracking-wider uppercase" style={{ color: nextSp.accentHex }}>
                    NEW ALIEN UNLOCKED · TIER {nextSp.tier}
                  </div>
                  <div className="mt-0.5 font-display text-lg font-bold text-white uppercase">
                    {nextSp.name}
                  </div>
                  <div className="text-xs text-slate-300">{nextSp.subtitle}</div>
                </div>
              ) : (
                <p className="mt-3 text-sm text-slate-300">
                  अगला लेवल तैयार है: <span className="font-bold text-amber-300">LV {nextStageNum}</span> ({nextSp.name})
                </p>
              )}
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => engineRef.current?.nextStage()}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-sm bg-emerald-500 px-7 py-3 font-display text-sm font-bold tracking-widest text-slate-950 uppercase hover:bg-emerald-400"
                >
                  <Play size={16} fill="currentColor" />
                  Next Stage ({nextStageNum})
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.toggleStagesMenu()}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-sm border border-white/25 px-5 py-3 text-xs font-semibold tracking-wider text-slate-100 uppercase hover:border-amber-300"
                >
                  <Layers size={14} />
                  All Stages
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ================= DEAD / ESCAPED ENDINGS ================= */}
      {(hud.phase === 'DEAD' || hud.phase === 'ESCAPED') && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/82 p-4">
          <div className="w-full max-w-md rounded-sm border border-white/20 bg-[#070c14] p-8 text-center">
            <h2
              className={`font-display text-3xl font-bold tracking-widest uppercase ${
                hud.phase === 'ESCAPED' ? 'text-emerald-400' : 'text-red-500'
              }`}
            >
              {hud.phase === 'ESCAPED' ? 'Escaped NOSTRUM-15' : 'Lost In Deep Space'}
            </h2>
            <p className="mt-3 text-sm text-slate-300">
              {hud.phase === 'ESCAPED'
                ? 'आप 60 Stages पार करके मौत के इस स्पेसशिप से Escape Shuttle लेकर सुरक्षित निकल गए।'
                : `${hud.alienSpeciesName} (LV ${hud.stage}) ने हमला कर दिया। टॉर्च, Flamer और Safe Room का इस्तेमाल करें!`}
            </p>
            <div className="mt-5 flex justify-center gap-4 text-xs font-mono-num text-slate-400">
              <span>LV {hud.stage}/{hud.totalStages}</span>
              <span>·</span>
              <span>{hud.alienCount} Aliens</span>
              <span>·</span>
              <span>Time {formatTime(hud.elapsedSec)}</span>
            </div>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => engineRef.current?.startGame()}
                className="inline-flex cursor-pointer items-center gap-2 rounded-sm bg-amber-500 px-7 py-3 font-display text-sm font-bold tracking-widest text-slate-950 uppercase hover:bg-amber-400"
              >
                <RotateCcw size={16} />
                Retry LV {hud.stage}
              </button>
              {hud.phase === 'DEAD' && (
                <button
                  type="button"
                  onClick={async () => {
                    setReviveMsg(null);
                    const res = await requestRewardedAd('revive');
                    if (res.rewarded) {
                      engineRef.current?.grantReward('revive');
                    } else {
                      setReviveMsg(res.message);
                    }
                  }}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-sm border border-emerald-400/60 bg-emerald-600/25 px-5 py-3 text-xs font-bold tracking-wider text-emerald-200 uppercase hover:bg-emerald-500/35"
                >
                  <Heart size={14} />
                  Ad Revive
                </button>
              )}
              <button
                type="button"
                onClick={() => engineRef.current?.toggleStagesMenu()}
                className="inline-flex cursor-pointer items-center gap-2 rounded-sm border border-white/25 px-5 py-3 text-xs font-semibold tracking-wider text-slate-100 uppercase hover:border-red-300"
              >
                <Layers size={14} />
                Stages
              </button>
            </div>
            {reviveMsg && hud.phase === 'DEAD' && (
              <p className="mt-3 rounded-sm border border-amber-400/40 bg-amber-950/40 px-3 py-2 text-xs text-amber-200">
                {reviveMsg}
              </p>
            )}
          </div>
        </div>
      )}

      <MonetizationModal
        open={shopOpen}
        onClose={() => setShopOpen(false)}
        onGrantReward={(placement) => engineRef.current?.grantReward(placement)}
      />
    </div>
  );
}

export default App;
