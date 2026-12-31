import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Crosshair,
  Download,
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
  Save,
  ShoppingBag,
  Sparkles,
  TrainFront,
  Upload,
  Volume2,
  VolumeX,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import { BreachCutscene } from './components/BreachCutscene';
import { MonetizationModal } from './components/MonetizationModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { MahiBrandMark, SplashIntro } from './components/SplashIntro';
import { TitleBackdrop } from './components/TitleBackdrop';
import { initAdProvider, requestRewardedAd } from './services/adProvider';
import { NostrumSpaceEngine } from './space/engine';
import { importSaveFromFile } from './space/saveSystem';
import { TitleHorrorAmbience } from './space/titleHorrorAudio';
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
  flashlightOn: false,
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
  objectiveText: 'Torch uthao (Control Room)',
  objectiveDistM: 4,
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
  weapon: 'none',
  rpgAmmo: 10,
  pistolAmmo: 24,
  hasTorch: false,
  hasPistol: false,
  monstersActive: false,
  hasSave: false,
  savedStage: 1,
  savedRoom: 'Control Room',
  savedHp: 100,
  savedAt: null,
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
  const [showSplash, setShowSplash] = useState(true);
  const [showBreach, setShowBreach] = useState(false);
  const titleAudioRef = useRef<TitleHorrorAmbience | null>(null);
  const [titleAudioLive, setTitleAudioLive] = useState(false);
  const [titleMuted, setTitleMuted] = useState(false);
  const [titleSettingsOpen, setTitleSettingsOpen] = useState(false);
  const [titleActiveItem, setTitleActiveItem] = useState<'continue' | 'start' | 'settings'>('start');
  const saveFileInputRef = useRef<HTMLInputElement | null>(null);
  const [saveToast, setSaveToast] = useState<string | null>(null);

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

  // Reset virtual Run lock cleanly when leaving gameplay (pause/death/stage clear)
  useEffect(() => {
    if (hud.phase !== 'PLAYING' && runLocked) {
      setRunLocked(false);
      engineRef.current?.setVirtualSprint(false);
    }
  }, [hud.phase, runLocked]);

  // Crisp radar sweep angle for the CRT motion tracker
  useEffect(() => {
    if (hud.phase !== 'PLAYING' || !hud.trackerOpen) return;
    const id = window.setInterval(() => {
      setSweepDeg((d) => (d + 9) % 360);
    }, 45);
    return () => window.clearInterval(id);
  }, [hud.phase, hud.trackerOpen]);

  // Ultra-dangerous looping horror audio on the Start / Title screen after Splash finishes
  useEffect(() => {
    if (showSplash || showBreach || hud.phase !== 'TITLE' || titleMuted) {
      titleAudioRef.current?.stop();
      setTitleAudioLive(false);
      return;
    }
    const amb = new TitleHorrorAmbience();
    titleAudioRef.current = amb;
    const live = amb.start();
    setTitleAudioLive(live);
    return () => {
      amb.stop();
      if (titleAudioRef.current === amb) titleAudioRef.current = null;
      setTitleAudioLive(false);
    };
  }, [showSplash, showBreach, hud.phase, titleMuted]);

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

      {/* Dark Blood-Red Control Room Emergency Vignette while unarmed/torchless */}
      {hud.phase === 'PLAYING' && !hud.hasTorch && !hud.alertActive && (
        <div
          className="pointer-events-none absolute inset-0 z-10"
          style={{
            boxShadow: 'inset 0 0 155px rgba(153, 27, 27, 0.58), inset 0 0 48px rgba(69, 10, 10, 0.78)',
          }}
        />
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

      {/* ================= TITLE SCREEN (CONSOLE HORROR LEFT-RAIL MENU + FLICKERING RED-EYED ALIEN!) ================= */}
      {hud.phase === 'TITLE' && (
        <div
          className="absolute inset-0 z-20 overflow-hidden bg-black"
          onClick={() => {
            if (!titleMuted && !titleAudioLive) {
              titleAudioRef.current?.unlockAndResume();
              setTitleAudioLive(true);
            }
          }}
        >
          <TitleBackdrop />

          {/* Left-side soft dark gradient veil so chalk menu reads crisply while Alien owns the frame */}
          <div
            className="pointer-events-none absolute inset-y-0 left-0 z-10 w-full sm:w-[46%]"
            style={{
              background:
                'linear-gradient(90deg, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.68) 46%, rgba(0,0,0,0) 100%)',
            }}
          />

          {/* Distressed vertical white scratched film-reel line on the left edge */}
          <div
            className="pointer-events-none absolute inset-y-0 left-5 z-10 flex flex-col items-center sm:left-12"
            aria-hidden="true"
          >
            <svg width="8" height="100%" viewBox="0 0 8 800" preserveAspectRatio="none" className="h-full opacity-75">
              <line x1="4" y1="0" x2="4" y2="800" stroke="#e2e8f0" strokeWidth="1.6" strokeDasharray="18 5 6 3 44 8 12 4 30 6" />
              <line x1="2.4" y1="20" x2="2.4" y2="780" stroke="#94a3b8" strokeWidth="0.7" strokeDasharray="4 14 22 9" opacity="0.6" />
              <line x1="5.7" y1="60" x2="5.7" y2="760" stroke="#cbd5e1" strokeWidth="0.6" strokeDasharray="8 26 3 19" opacity="0.55" />
            </svg>
          </div>

          {/* Minimal Top-Right Danger Audio toggle */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (titleMuted) {
                setTitleMuted(false);
              } else if (!titleAudioLive) {
                titleAudioRef.current?.unlockAndResume();
                setTitleAudioLive(true);
              } else {
                setTitleMuted(true);
              }
            }}
            className="absolute top-4 right-4 z-20 flex cursor-pointer items-center gap-1.5 border border-white/15 bg-black/70 px-2.5 py-1.5 font-mono-num text-[10px] tracking-[0.2em] text-slate-300 uppercase transition-colors hover:border-red-400/60 hover:text-red-200 sm:top-6 sm:right-6"
          >
            {titleMuted ? <VolumeX size={13} /> : <Volume2 size={13} />}
            <span className="hidden sm:inline">
              {titleMuted ? 'Sound Off' : titleAudioLive ? 'Danger Audio' : 'Tap Sound'}
            </span>
          </button>

          {/* Left Console-Horror Menu Column */}
          <div className="relative z-10 flex h-full flex-col justify-center pl-11 pr-6 sm:pl-24">
            {/* Minimal distressed white brand emblem + NOSTRUM-15 mark */}
            <div className="mb-10 flex flex-col items-start sm:mb-12">
              <div className="flex items-center gap-2.5 opacity-90">
                <MahiBrandMark size={30} />
                <div className="flex flex-col leading-none">
                  <span className="font-mono-num text-[10px] font-semibold tracking-[0.34em] text-slate-200 uppercase">
                    Mahi Games
                  </span>
                  <span className="mt-1 font-mono-num text-[8px] tracking-[0.28em] text-red-400/85 uppercase">
                    Survival Horror
                  </span>
                </div>
              </div>
              <h1
                className="mt-3 font-display text-3xl font-bold tracking-[0.18em] text-slate-100 uppercase sm:text-5xl"
                style={{
                  textShadow: '0 0 24px rgba(220, 38, 38, 0.55)',
                }}
              >
                NOSTRUM-15
              </h1>
              <div className="mt-2 h-[1px] w-40 bg-gradient-to-r from-slate-200/70 via-red-500/50 to-transparent" />
            </div>

            {/* Clean Console Horror Vertical Menu: Continue (when saved) + Start/Levels + Settings */}
            <nav className="flex flex-col items-start gap-2.5" aria-label="Main Menu">
              {/* 0. Continue Saved Game (shown automatically when a save exists!) */}
              {hud.hasSave && (
                <button
                  type="button"
                  onMouseEnter={() => setTitleActiveItem('continue')}
                  onFocus={() => setTitleActiveItem('continue')}
                  onClick={(e) => {
                    e.stopPropagation();
                    titleAudioRef.current?.stop();
                    engineRef.current?.continueGame();
                  }}
                  className="group relative flex min-w-[235px] cursor-pointer items-center gap-2.5 px-4 py-2 text-left font-mono-num text-sm tracking-[0.14em] uppercase transition-colors sm:min-w-[270px] sm:text-base"
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 -z-10 transition-opacity duration-150"
                    style={{
                      backgroundColor: 'rgba(6, 7, 10, 0.94)',
                      borderLeft: '2px solid rgba(52, 211, 153, 0.85)',
                      boxShadow: '0 0 18px rgba(0, 0, 0, 0.88)',
                      clipPath: 'polygon(0% 4%, 96% 0%, 100% 24%, 94% 58%, 99% 88%, 88% 100%, 0% 96%)',
                      opacity: titleActiveItem === 'continue' ? 1 : 0.72,
                    }}
                  />
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{
                      backgroundColor: '#34d399',
                      boxShadow: '0 0 8px rgba(52, 211, 153, 0.95)',
                    }}
                  />
                  <div className="flex flex-col leading-tight">
                    <span className="font-bold text-emerald-200 group-hover:text-emerald-100">
                      Continue
                    </span>
                    <span className="mt-0.5 text-[9px] tracking-[0.18em] text-slate-300/85">
                      LV {hud.savedStage} · {hud.savedRoom} · {hud.savedHp}% HP
                    </span>
                  </div>
                </button>
              )}

              {/* 1. Start Game / Levels (opens Level Showcase!) */}
              <button
                type="button"
                onMouseEnter={() => setTitleActiveItem('start')}
                onFocus={() => setTitleActiveItem('start')}
                onClick={(e) => {
                  e.stopPropagation();
                  setTitleActiveItem('start');
                  engineRef.current?.toggleStagesMenu();
                }}
                className="group relative flex min-w-[235px] cursor-pointer items-center gap-2.5 px-4 py-2 text-left font-mono-num text-sm tracking-[0.14em] uppercase transition-colors sm:min-w-[270px] sm:text-base"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 -z-10 transition-opacity duration-150"
                  style={{
                    backgroundColor: 'rgba(6, 7, 10, 0.92)',
                    borderLeft: '2px solid rgba(248, 113, 113, 0.65)',
                    boxShadow: '0 0 18px rgba(0, 0, 0, 0.85)',
                    clipPath: 'polygon(0% 4%, 96% 0%, 100% 24%, 94% 58%, 99% 88%, 88% 100%, 0% 96%)',
                    opacity: titleActiveItem === 'start' ? 1 : 0,
                  }}
                />
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full transition-opacity"
                  style={{
                    backgroundColor: titleActiveItem === 'start' ? '#ef4444' : '#d9f99d',
                    boxShadow:
                      titleActiveItem === 'start'
                        ? '0 0 8px rgba(239, 68, 68, 0.95)'
                        : '0 0 6px rgba(217, 249, 157, 0.7)',
                    opacity: titleActiveItem === 'start' ? 1 : 0.75,
                  }}
                />
                <span
                  className={
                    titleActiveItem === 'start'
                      ? 'font-bold text-slate-50'
                      : 'font-normal text-slate-300 group-hover:text-slate-100'
                  }
                >
                  {hud.hasSave ? 'New Game / Levels' : 'Start Game'}
                </span>
              </button>

              {/* 2. Settings */}
              <button
                type="button"
                onMouseEnter={() => setTitleActiveItem('settings')}
                onFocus={() => setTitleActiveItem('settings')}
                onClick={(e) => {
                  e.stopPropagation();
                  setTitleActiveItem('settings');
                  setTitleSettingsOpen(true);
                }}
                className="group relative flex min-w-[235px] cursor-pointer items-center gap-2.5 px-4 py-2 text-left font-mono-num text-sm tracking-[0.14em] uppercase transition-colors sm:min-w-[270px] sm:text-base"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 -z-10 transition-opacity duration-150"
                  style={{
                    backgroundColor: 'rgba(6, 7, 10, 0.92)',
                    borderLeft: '2px solid rgba(251, 191, 36, 0.65)',
                    boxShadow: '0 0 18px rgba(0, 0, 0, 0.85)',
                    clipPath: 'polygon(0% 5%, 94% 0%, 100% 28%, 95% 64%, 98% 92%, 86% 100%, 0% 95%)',
                    opacity: titleActiveItem === 'settings' ? 1 : 0,
                  }}
                />
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full transition-opacity"
                  style={{
                    backgroundColor: titleActiveItem === 'settings' ? '#fbbf24' : '#d9f99d',
                    boxShadow: '0 0 6px rgba(217, 249, 157, 0.7)',
                    opacity: titleActiveItem === 'settings' ? 1 : 0.75,
                  }}
                />
                <span
                  className={
                    titleActiveItem === 'settings'
                      ? 'font-bold text-slate-50'
                      : 'font-normal text-slate-400 group-hover:text-slate-100'
                  }
                >
                  Settings
                </span>
              </button>
            </nav>
          </div>

          {/* Sleek Dark Settings Modal (all controls neatly organized here!) */}
          {titleSettingsOpen && (
            <div
              className="absolute inset-0 z-30 flex items-center justify-center bg-black/82 p-4"
              onClick={(e) => {
                e.stopPropagation();
                setTitleSettingsOpen(false);
              }}
            >
              <div
                className="w-full max-w-md border border-white/15 bg-[#070a10] p-6 text-slate-100 shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <div>
                    <div className="font-mono-num text-[10px] tracking-[0.28em] text-red-400 uppercase">
                      Mahi Games · Nostrum-15
                    </div>
                    <h2 className="mt-0.5 font-display text-xl font-bold tracking-wider text-slate-50 uppercase">
                      Settings
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTitleSettingsOpen(false)}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center border border-white/15 text-slate-300 hover:border-amber-300 hover:text-amber-300"
                    aria-label="Close Settings"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div className="mt-4 space-y-4">
                  {/* Audio */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between font-mono-num text-[11px] text-slate-300 uppercase">
                      <span>Horror Audio</span>
                      <button
                        type="button"
                        onClick={() => setTitleMuted((m) => !m)}
                        className="cursor-pointer border border-white/15 px-2.5 py-0.5 text-[10px] text-amber-300 hover:border-amber-300"
                      >
                        {titleMuted ? 'Muted' : 'ON'}
                      </button>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(hud.volume * 100)}
                      onChange={(e) => engineRef.current?.setVolume(Number(e.target.value) / 100)}
                      className="w-full accent-red-500"
                    />
                  </div>

                  {/* Graphics Quality */}
                  <div>
                    <div className="mb-1.5 font-mono-num text-[11px] text-slate-300 uppercase">
                      Graphics Quality
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {(['smooth', 'balanced', 'hdr'] as GraphicsQuality[]).map((q) => {
                        const active = hud.graphicsQuality === q;
                        return (
                          <button
                            key={q}
                            type="button"
                            onClick={() => engineRef.current?.setGraphicsQuality(q)}
                            className={`cursor-pointer border py-2 font-mono-num text-[11px] uppercase transition-colors ${
                              active
                                ? 'border-amber-400 bg-amber-500/20 font-bold text-amber-200'
                                : 'border-white/15 bg-black/50 text-slate-300 hover:border-white/35'
                            }`}
                          >
                            {q}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Camera View */}
                  <div className="flex items-center justify-between">
                    <span className="font-mono-num text-[11px] text-slate-300 uppercase">Camera View</span>
                    <button
                      type="button"
                      onClick={() => engineRef.current?.toggleCamera()}
                      className="flex cursor-pointer items-center gap-1.5 border border-white/20 bg-black/60 px-3 py-1.5 font-mono-num text-[11px] text-slate-100 uppercase hover:border-amber-300"
                    >
                      <Camera size={13} />
                      {hud.cameraMode.toUpperCase()}
                    </button>
                  </div>

                  {/* Touch Sensitivity */}
                  <div>
                    <div className="mb-1 flex items-center justify-between font-mono-num text-[11px] text-slate-300 uppercase">
                      <span>Touch Sensitivity</span>
                      <span className="text-amber-300">{hud.touchSensitivity.toFixed(2)}×</span>
                    </div>
                    <input
                      type="range"
                      min={50}
                      max={250}
                      value={Math.round(hud.touchSensitivity * 100)}
                      onChange={(e) => engineRef.current?.setTouchSensitivity(Number(e.target.value) / 100)}
                      className="w-full accent-amber-400"
                    />
                  </div>

                  {/* Quick Extras: 60 Stages, Store, Fullscreen, Install App */}
                  <div className="grid grid-cols-2 gap-2 border-t border-white/10 pt-4">
                    <button
                      type="button"
                      onClick={() => {
                        setTitleSettingsOpen(false);
                        engineRef.current?.toggleStagesMenu();
                      }}
                      className="flex cursor-pointer items-center justify-center gap-1.5 border border-red-400/45 bg-red-950/35 py-2 font-mono-num text-[11px] text-red-200 uppercase hover:border-red-300"
                    >
                      <Layers size={14} />
                      60 Stages
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTitleSettingsOpen(false);
                        setShopOpen(true);
                      }}
                      className="flex cursor-pointer items-center justify-center gap-1.5 border border-amber-400/45 bg-amber-950/30 py-2 font-mono-num text-[11px] text-amber-200 uppercase hover:border-amber-300"
                    >
                      <ShoppingBag size={14} />
                      Store
                    </button>
                    <button
                      type="button"
                      onClick={toggleFullscreen}
                      className="flex cursor-pointer items-center justify-center gap-1.5 border border-white/20 bg-black/60 py-2 font-mono-num text-[11px] text-slate-200 uppercase hover:border-amber-300"
                    >
                      {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                      {isFullscreen ? 'Exit Full' : 'Fullscreen'}
                    </button>
                    <div className="flex items-center justify-center">
                      <PWAInstallButton />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const ok = engineRef.current?.exportSaveFile();
                        setSaveToast(ok ? 'Save file downloaded!' : 'No save yet — play first!');
                        window.setTimeout(() => setSaveToast(null), 2400);
                      }}
                      className="flex cursor-pointer items-center justify-center gap-1.5 border border-emerald-400/45 bg-emerald-950/35 py-2 font-mono-num text-[11px] text-emerald-200 uppercase hover:border-emerald-300"
                    >
                      <Download size={14} />
                      Save File
                    </button>
                    <button
                      type="button"
                      onClick={() => saveFileInputRef.current?.click()}
                      className="flex cursor-pointer items-center justify-center gap-1.5 border border-sky-400/45 bg-sky-950/35 py-2 font-mono-num text-[11px] text-sky-200 uppercase hover:border-sky-300"
                    >
                      <Upload size={14} />
                      Load File
                    </button>
                  </div>
                  {saveToast && (
                    <div className="text-center font-mono-num text-[11px] text-emerald-300">
                      {saveToast}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= ACTIVE GAMEPLAY HUD ================= */}
      {hud.phase === 'PLAYING' && (
        <>
          {/* Smooth 360° Pointer-Captured Virtual Joystick (cleanly above bottom dock on portrait phones!) */}
          <div
            className={`pointer-events-auto absolute bottom-28 left-3 z-20 flex h-32 w-32 touch-none select-none items-center justify-center sm:bottom-6 sm:left-5 sm:h-36 sm:w-36 ${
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
                title={hud.hasTorch ? 'Flashlight (L)' : 'Pehle Control Room se Torch uthao'}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-sm border transition-colors hover:border-amber-300/60"
                style={{
                  borderColor: !hud.hasTorch ? 'rgba(248, 113, 113, 0.45)' : 'rgba(255, 255, 255, 0.15)',
                  backgroundColor: hud.flashlightOn
                    ? 'rgba(217, 138, 22, 0.3)'
                    : 'rgba(10, 16, 26, 0.86)',
                  color: !hud.hasTorch ? '#94a3b8' : '#e2e8f0',
                  opacity: hud.hasTorch ? 1 : 0.72,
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
                  {!hud.monstersActive
                    ? 'NO CONTACT'
                    : hud.alienState === 'HUNTING'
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
              <svg viewBox="-40 -224 80 232" className="h-[190px] w-full">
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

            {/* Action Buttons (big thumb-friendly RUN + RPG + FLAMER + CROUCH + FLARE + MED on phone!) */}
            <div
              className="pointer-events-auto flex max-w-full flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5"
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
              {!hud.hasPistol || hud.weapon === 'none' ? (
                <div
                  className="flex h-11 items-center gap-1.5 rounded-sm border border-red-500/35 px-3 text-[11px] font-mono-num font-semibold tracking-wider text-red-200/85 uppercase whitespace-nowrap"
                  style={{ backgroundColor: 'rgba(28, 10, 14, 0.78)' }}
                  title="Aage chalkar Pistol dhoondho"
                >
                  <Crosshair size={13} className="opacity-65" />
                  No Gun
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.toggleWeapon()}
                    title="Switch Weapon: Pistol / RPG-7 / Flamer (R / Tab / 1 / 2 / 3)"
                    className="flex h-11 cursor-pointer items-center gap-1 rounded-sm border px-2.5 text-[11px] font-mono-num font-bold uppercase whitespace-nowrap"
                    style={{
                      borderColor:
                        hud.weapon === 'pistol'
                          ? '#94a3b8'
                          : hud.weapon === 'rpg'
                            ? '#f87171'
                            : '#f59e0b',
                      backgroundColor:
                        hud.weapon === 'pistol'
                          ? 'rgba(30, 41, 59, 0.85)'
                          : hud.weapon === 'rpg'
                            ? 'rgba(127, 29, 29, 0.72)'
                            : 'rgba(120, 53, 15, 0.65)',
                      color:
                        hud.weapon === 'pistol'
                          ? '#e2e8f0'
                          : hud.weapon === 'rpg'
                            ? '#fecaca'
                            : '#fde68a',
                    }}
                  >
                    {hud.weapon === 'pistol' ? (
                      <Crosshair size={14} />
                    ) : hud.weapon === 'rpg' ? (
                      <Rocket size={14} />
                    ) : (
                      <Flame size={14} />
                    )}
                    {hud.weapon === 'pistol'
                      ? `PST ${hud.pistolAmmo}`
                      : hud.weapon === 'rpg'
                        ? `RPG ${hud.rpgAmmo}`
                        : 'FLM'}
                  </button>
                  <button
                    type="button"
                    onPointerDown={() => engineRef.current?.triggerFlamer(true)}
                    onPointerUp={() => engineRef.current?.triggerFlamer(false)}
                    onPointerLeave={() => engineRef.current?.triggerFlamer(false)}
                    onPointerCancel={() => engineRef.current?.triggerFlamer(false)}
                    className="flex h-11 cursor-pointer items-center gap-1.5 rounded-sm border px-4 text-xs font-bold tracking-wider uppercase whitespace-nowrap"
                    style={{
                      borderColor:
                        hud.weapon === 'pistol'
                          ? '#fca5a5'
                          : hud.weapon === 'rpg'
                            ? '#fca5a5'
                            : '#fbbf24',
                      backgroundColor:
                        hud.weapon === 'pistol'
                          ? '#b91c1c'
                          : hud.weapon === 'rpg'
                            ? '#dc2626'
                            : '#d97706',
                      color: hud.weapon === 'flamer' ? '#0f172a' : '#fef2f2',
                    }}
                  >
                    {hud.weapon === 'pistol' ? (
                      <Crosshair size={15} />
                    ) : hud.weapon === 'rpg' ? (
                      <Rocket size={15} />
                    ) : (
                      <Flame size={15} />
                    )}
                    {hud.weapon === 'pistol'
                      ? 'FIRE'
                      : hud.weapon === 'rpg'
                        ? 'FIRE RPG'
                        : 'Flamer'}
                  </button>
                </>
              )}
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
            <div className="mb-1 flex items-center justify-center gap-1.5 text-[10px] font-mono-num tracking-[0.24em] text-amber-300/85 uppercase">
              <MahiBrandMark size={16} />
              <span>Mahi Games Studio</span>
            </div>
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
                onClick={() => {
                  const s = engineRef.current?.saveGame(false);
                  setSaveToast(s ? `Saved LV ${s.stage}!` : 'Save failed');
                  window.setTimeout(() => setSaveToast(null), 2200);
                }}
                className="flex h-9 cursor-pointer items-center gap-1.5 rounded-sm border border-emerald-400/55 px-3 text-xs font-bold text-emerald-200 uppercase"
                style={{ backgroundColor: 'rgba(6, 36, 24, 0.9)' }}
              >
                <Save size={14} />
                Save
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.exportSaveFile()}
                className="flex h-9 cursor-pointer items-center gap-1.5 rounded-sm border border-sky-400/45 px-3 text-xs font-semibold text-sky-200 uppercase"
              >
                <Download size={14} />
                Export
              </button>
              <button
                type="button"
                onClick={() => saveFileInputRef.current?.click()}
                className="flex h-9 cursor-pointer items-center gap-1.5 rounded-sm border border-white/20 px-3 text-xs font-semibold text-slate-200 uppercase"
              >
                <Upload size={14} />
                Load
              </button>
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
            {saveToast && (
              <div className="mt-2 font-mono-num text-[11px] text-emerald-300">{saveToast}</div>
            )}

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
                Restart LV {hud.stage}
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
            {/* Featured Level Showcase Banner (shown right when Start is pressed!) */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-sm border border-amber-400/45 bg-gradient-to-r from-red-950/55 via-black/80 to-slate-950/90 p-3.5">
              <div>
                <div className="font-mono-num text-[10px] font-bold tracking-[0.28em] text-amber-300 uppercase">
                  {hud.hasSave ? `Saved Progress · LV ${hud.savedStage}` : 'First Mission · Level 1'}
                </div>
                <div className="mt-0.5 font-display text-xl font-bold tracking-wider text-slate-50 uppercase">
                  Level 1 · {getSpeciesForStage(1).name}
                </div>
                <div className="text-[11px] text-slate-300">
                  Alien breach cutscene + deep nested rooms ({hud.roomCount > 0 ? hud.roomCount : '20+'} rooms inside rooms!)
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {hud.hasSave && (
                  <button
                    type="button"
                    onClick={() => {
                      titleAudioRef.current?.stop();
                      engineRef.current?.continueGame();
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-emerald-500 px-4 py-2 font-display text-xs font-bold tracking-widest text-slate-950 uppercase hover:bg-emerald-400"
                  >
                    <Play size={14} fill="currentColor" />
                    Continue LV {hud.savedStage}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    titleAudioRef.current?.stop();
                    engineRef.current?.toggleStagesMenu();
                    setShowBreach(true);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-red-600 px-4 py-2 font-display text-xs font-bold tracking-widest text-white uppercase hover:bg-red-500"
                >
                  <Play size={14} fill="currentColor" />
                  Play Level 1
                </button>
              </div>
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
                          onClick={() => {
                            titleAudioRef.current?.stop();
                            if (lv === 1 && hud.phase === 'TITLE') {
                              engineRef.current?.toggleStagesMenu();
                              setShowBreach(true);
                            } else {
                              engineRef.current?.startStage(lv);
                            }
                          }}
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

      {showBreach && (
        <BreachCutscene
          onDone={() => {
            setShowBreach(false);
            engineRef.current?.startGame(true);
          }}
        />
      )}

      {/* Hidden Save File Import input (.json) */}
      <input
        ref={saveFileInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          const loaded = await importSaveFromFile(file);
          if (!loaded) {
            setSaveToast('Invalid save file!');
            window.setTimeout(() => setSaveToast(null), 2600);
            return;
          }
          titleAudioRef.current?.stop();
          setTitleSettingsOpen(false);
          engineRef.current?.continueGame(loaded);
        }}
      />

      {showSplash && <SplashIntro onDone={() => setShowSplash(false)} />}
    </div>
  );
}

export default App;
