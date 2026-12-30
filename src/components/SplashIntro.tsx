import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { HorrorIntroMusic } from '../space/horrorIntroMusic';
import corridorImg from '../assets/images/nostrum_corridor_horror_1798626709717.jpg';
import heroImg from '../assets/images/hero_survivor_portrait_1798626711156.jpg';
import alienScareImg from '../assets/images/alien_stalker_scare_1798626711341.jpg';
import alienPackImg from '../assets/images/alien_pack_inferno_1798626710719.jpg';

interface SplashIntroProps {
  onDone: () => void;
}

const EMBERS = Array.from({ length: 20 }, (_, i) => ({
  id: i,
  left: `${(i * 5.3 + 2) % 96}%`,
  bottom: `${(i * 11) % 40}%`,
  delay: `${(i * 0.22) % 2.4}s`,
  dur: `${2.1 + (i % 4) * 0.55}s`,
  size: i % 3 === 0 ? 4 : 2.5,
  color: i % 2 === 0 ? '#f97316' : '#ef4444',
}));

const BLAST_SHARDS = Array.from({ length: 26 }, (_, i) => ({
  id: i,
  ang: `${(i * (360 / 26)).toFixed(1)}deg`,
  dist: `${210 + (i % 4) * 85}px`,
  len: 18 + (i % 3) * 18,
  delay: `${(i % 3) * 0.025}s`,
  color: i % 3 === 0 ? '#fef08a' : i % 2 === 0 ? '#f97316' : '#ef4444',
}));

type Act = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** Compact reusable hexagon gaming studio emblem for MAHI GAMES */
export function MahiBrandMark({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id="mgRim" x1="0" y1="0" x2="80" y2="80" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="48%" stopColor="#f97316" />
          <stop offset="100%" stopColor="#dc2626" />
        </linearGradient>
        <linearGradient id="mgCore" x1="40" y1="12" x2="40" y2="68" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#261714" />
          <stop offset="100%" stopColor="#050609" />
        </linearGradient>
      </defs>
      <polygon
        points="40,4 72,22 72,58 40,76 8,58 8,22"
        fill="url(#mgCore)"
        stroke="url(#mgRim)"
        strokeWidth="4.2"
      />
      <polygon
        points="40,12 64,26 64,54 40,68 16,54 16,26"
        fill="none"
        stroke="rgba(251,191,36,0.34)"
        strokeWidth="1.5"
      />
      <path
        d="M22 52V28L32 42L40 31L48 42L58 28V52"
        stroke="url(#mgRim)"
        strokeWidth="5.2"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
      <circle cx="40" cy="56" r="3" fill="#ef4444" />
    </svg>
  );
}

/**
 * Epic 16-second horror movie trailer intro:
 * Corridor Dread -> Hero Survivor -> Alien Jump-Scare -> Inferno Horde
 * -> Spinning MAHI GAMES Badge -> MASSIVE BLAST -> Brand Reveal -> NOSTRUM-15!
 */
export function SplashIntro({ onDone }: SplashIntroProps) {
  const [act, setAct] = useState<Act>(0);
  const [audioLive, setAudioLive] = useState(false);
  const [muted, setMuted] = useState(false);
  const musicRef = useRef<HorrorIntroMusic | null>(null);

  useEffect(() => {
    const music = new HorrorIntroMusic();
    musicRef.current = music;
    const playing = music.start();
    setAudioLive(playing);

    const timers = [
      window.setTimeout(() => setAct(1), 2400), // Hero Survivor
      window.setTimeout(() => setAct(2), 5100), // Alien Jump-Scare!
      window.setTimeout(() => setAct(3), 7400), // Inferno Alien Pack
      window.setTimeout(() => setAct(4), 9600), // Badge turbo spin vortex
      window.setTimeout(() => setAct(5), 11950), // MASSIVE BLAST + MAHI GAMES reveal!
      window.setTimeout(() => setAct(6), 13750), // NOSTRUM-15 finale slam
      window.setTimeout(() => setAct(7), 15300), // Smooth fade out
      window.setTimeout(() => {
        music.stop();
        onDone();
      }, 15950),
    ];

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      music.stop();
    };
  }, [onDone]);

  const finishNow = () => {
    musicRef.current?.stop();
    onDone();
  };

  const handleStageTap = () => {
    if (!muted && !audioLive) {
      musicRef.current?.unlockAndResume();
      setAudioLive(true);
    } else {
      finishNow();
    }
  };

  const toggleSound = () => {
    if (muted) {
      setMuted(false);
      musicRef.current?.unlockAndResume();
      setAudioLive(true);
    } else {
      setMuted(true);
      musicRef.current?.stop();
      setAudioLive(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center overflow-hidden bg-[#020306] text-slate-100"
      style={{
        opacity: act === 7 ? 0 : 1,
        transition: 'opacity 620ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
      onClick={handleStageTap}
    >
      {/* Eager preload so every photo slams in instantaneously on mobile too */}
      <div className="pointer-events-none absolute h-0 w-0 overflow-hidden opacity-0" aria-hidden="true">
        <img src={corridorImg} alt="" referrerPolicy="no-referrer" />
        <img src={heroImg} alt="" referrerPolicy="no-referrer" />
        <img src={alienScareImg} alt="" referrerPolicy="no-referrer" />
        <img src={alienPackImg} alt="" referrerPolicy="no-referrer" />
      </div>

      {/* ACT 0: Corridor Dread Photo */}
      {act === 0 && (
        <div key="act-0" className="absolute inset-0 overflow-hidden bg-black">
          <img
            src={corridorImg}
            alt="Abandoned Nostrum-15 corridor"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
            style={{ animation: 'mg-ken-burns 2.55s ease-out forwards' }}
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 48%, transparent 25%, rgba(2, 3, 6, 0.88) 90%), linear-gradient(to top, rgba(2,3,6,0.92), transparent 36%, rgba(2,3,6,0.62))',
            }}
          />
          <div
            className="pointer-events-none absolute inset-0 bg-red-600/20"
            style={{ animation: 'mg-strobe-red 2.4s linear forwards' }}
          />
          <div
            className="pointer-events-none absolute bottom-16 left-6 z-10 sm:bottom-20 sm:left-12"
            style={{ animation: 'mg-caption-in 0.7s cubic-bezier(0.22, 1, 0.36, 1) 0.2s both' }}
          >
            <div className="font-mono-num text-[10px] font-semibold tracking-[0.38em] text-red-400 uppercase sm:text-xs">
              Signal Lost · Sector 15
            </div>
            <div className="mt-1 font-display text-3xl font-bold tracking-[0.14em] text-slate-50 uppercase sm:text-5xl">
              Something Is Here
            </div>
          </div>
        </div>
      )}

      {/* ACT 1: Hero Survivor Portrait */}
      {act === 1 && (
        <div key="act-1" className="absolute inset-0 overflow-hidden bg-black">
          <img
            src={heroImg}
            alt="Nostrum-15 survivor hero armed with RPG-7"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover object-top"
            style={{ animation: 'mg-hero-zoom 2.8s cubic-bezier(0.22, 1, 0.36, 1) forwards' }}
          />
          <div
            className="pointer-events-none absolute inset-0 bg-amber-100/75"
            style={{ animation: 'mg-cut-flash 0.28s ease-out forwards' }}
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 52% 40%, transparent 28%, rgba(2, 3, 6, 0.85) 88%), linear-gradient(to top, rgba(2,3,6,0.92), transparent 40%, rgba(2,3,6,0.45))',
            }}
          />
          <div
            className="pointer-events-none absolute bottom-16 left-6 z-10 sm:bottom-20 sm:left-12"
            style={{ animation: 'mg-caption-in 0.6s cubic-bezier(0.22, 1, 0.36, 1) 0.16s both' }}
          >
            <div className="font-mono-num text-[10px] font-semibold tracking-[0.38em] text-amber-300 uppercase sm:text-xs">
              The Survivor · Last Chance
            </div>
            <div
              className="mt-1 font-display text-3xl font-bold tracking-[0.14em] text-amber-100 uppercase sm:text-5xl"
              style={{ textShadow: '0 0 24px rgba(249, 115, 22, 0.7)' }}
            >
              Armed With RPG-7
            </div>
          </div>
        </div>
      )}

      {/* ACT 2: TERRIFYING ALIEN JUMP-SCARE!! */}
      {act === 2 && (
        <div
          key="act-2"
          className="absolute inset-0 overflow-hidden bg-black"
          style={{ animation: 'mg-shake-hit 0.52s linear 2' }}
        >
          <img
            src={alienScareImg}
            alt="Terrifying alien stalker"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
            style={{ animation: 'mg-alien-lunge 2.35s cubic-bezier(0.16, 1, 0.3, 1) forwards' }}
          />
          <div
            className="pointer-events-none absolute inset-0 bg-red-600/80"
            style={{ animation: 'mg-cut-flash 0.24s ease-out forwards' }}
          />
          <div
            className="pointer-events-none absolute inset-0 bg-red-700/35"
            style={{ animation: 'mg-strobe-red 0.72s linear 3' }}
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 52% 45%, transparent 22%, rgba(2, 3, 6, 0.88) 88%), linear-gradient(to top, rgba(2,3,6,0.92), transparent 38%, rgba(2,3,6,0.52))',
            }}
          />
          <div className="pointer-events-none absolute inset-x-0 bottom-16 z-10 flex flex-col items-center text-center sm:bottom-20">
            <div className="font-mono-num text-[11px] font-bold tracking-[0.42em] text-red-400 uppercase">
              Run. Do Not Breathe.
            </div>
            <div
              className="mt-1 font-display text-4xl font-bold tracking-[0.18em] text-red-100 uppercase sm:text-6xl"
              style={{
                textShadow: '0 0 32px rgba(220, 38, 38, 0.95)',
                animation: 'mg-horror-flicker 0.65s linear infinite',
              }}
            >
              Apex Stalker
            </div>
          </div>
        </div>
      )}

      {/* ACT 3: Inferno Alien Pack */}
      {act === 3 && (
        <div
          key="act-3"
          className="absolute inset-0 overflow-hidden bg-black"
          style={{ animation: 'mg-shake-hit 0.45s ease-out forwards' }}
        >
          <img
            src={alienPackImg}
            alt="Alien pack emerging through flames"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
            style={{ animation: 'mg-ken-burns 2.3s ease-out forwards' }}
          />
          <div
            className="pointer-events-none absolute inset-0 bg-orange-400/55"
            style={{ animation: 'mg-cut-flash 0.28s ease-out forwards' }}
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 50%, transparent 25%, rgba(2, 3, 6, 0.88) 92%), linear-gradient(to top, rgba(2,3,6,0.92), transparent 36%, rgba(2,3,6,0.5))',
            }}
          />
          <div
            className="pointer-events-none absolute bottom-16 left-6 z-10 sm:bottom-20 sm:left-12"
            style={{ animation: 'mg-caption-in 0.55s cubic-bezier(0.22, 1, 0.36, 1) 0.14s both' }}
          >
            <div className="font-mono-num text-[10px] font-semibold tracking-[0.38em] text-orange-300 uppercase sm:text-xs">
              60 Stages · No Mercy
            </div>
            <div
              className="mt-1 font-display text-3xl font-bold tracking-[0.14em] text-orange-100 uppercase sm:text-5xl"
              style={{ textShadow: '0 0 28px rgba(234, 88, 12, 0.85)' }}
            >
              The Horde Awakens
            </div>
          </div>
        </div>
      )}

      {/* Dramatic ember ash & scanline overlay across entire intro */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 z-10 h-20 bg-gradient-to-b from-transparent via-amber-500/12 to-transparent"
        style={{ animation: 'mg-scan-beam 3.6s linear infinite' }}
      />
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {EMBERS.map((e) => (
          <span
            key={e.id}
            className="absolute rounded-full"
            style={{
              left: e.left,
              bottom: e.bottom,
              width: e.size,
              height: e.size,
              backgroundColor: e.color,
              boxShadow: `0 0 9px ${e.color}`,
              opacity: 0,
              animation: `mg-ember-rise ${e.dur} ease-out ${e.delay} infinite`,
            }}
          />
        ))}
      </div>

      {/* ACT 4: MAHI GAMES Badge Spinning Insanely Fast (Vortex Charge!) */}
      {act === 4 && (
        <div
          key="act-4"
          className="relative z-10 flex h-full w-full flex-col items-center justify-center"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, rgba(234, 88, 12, 0.34) 0%, rgba(153, 27, 27, 0.28) 32%, rgba(2, 3, 6, 1) 70%)',
          }}
        >
          {/* Inward-sucking energy vortex rings */}
          <div className="relative flex h-64 w-64 items-center justify-center sm:h-80 sm:w-80">
            <div
              className="pointer-events-none absolute inset-0 rounded-full border-2 border-dashed border-amber-400/75"
              style={{ animation: 'mg-vortex-ring 1.15s ease-in infinite' }}
            />
            <div
              className="pointer-events-none absolute inset-4 rounded-full border-2 border-red-500/80"
              style={{ animation: 'mg-vortex-ring 1.15s ease-in 0.38s infinite' }}
            />
            <div
              className="pointer-events-none absolute inset-8 rounded-full border-2 border-yellow-200/70"
              style={{ animation: 'mg-vortex-ring 1.15s ease-in 0.72s infinite' }}
            />
            {/* Glowing energy core behind spinning badge */}
            <div
              className="pointer-events-none absolute h-32 w-32 rounded-full"
              style={{
                background:
                  'radial-gradient(circle, rgba(254, 240, 138, 0.95) 0%, rgba(249, 115, 22, 0.65) 45%, transparent 75%)',
                animation: 'mg-load-fill 2.3s ease-in forwards',
              }}
            />
            {/* The MAHI GAMES hexagon badge spinning turbo fast! */}
            <div
              className="relative"
              style={{
                animation: 'mg-badge-turbo-spin 2.38s cubic-bezier(0.55, 0.02, 0.88, 0.35) forwards',
              }}
            >
              <MahiBrandMark size={136} />
            </div>
          </div>
          <div className="mt-4 font-mono-num text-[10px] font-bold tracking-[0.42em] text-amber-300 uppercase">
            Charging Core...
          </div>
        </div>
      )}

      {/* ACT 5: MASSIVE BLAST EXPLOSION -> MAHI GAMES Brand Name Reveal! */}
      {act === 5 && (
        <div
          key="act-5"
          className="relative z-10 flex h-full w-full flex-col items-center justify-center px-6 text-center"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, rgba(234, 88, 12, 0.42) 0%, rgba(153, 27, 27, 0.3) 38%, rgba(2, 3, 6, 1) 76%)',
            animation: 'mg-shake-hit 0.55s ease-out forwards',
          }}
        >
          {/* Blinding explosion fireball flash */}
          <div
            className="pointer-events-none absolute top-1/2 left-1/2 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              background:
                'radial-gradient(circle, rgba(255, 255, 240, 1) 0%, rgba(251, 146, 60, 0.92) 28%, rgba(220, 38, 38, 0.65) 56%, transparent 78%)',
              animation: 'mg-blast-flash 0.9s cubic-bezier(0.16, 1, 0.3, 1) forwards',
            }}
          />

          {/* Triple expanding shockwave rings */}
          <div
            className="pointer-events-none absolute top-1/2 left-1/2 h-44 w-44 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-amber-200"
            style={{ animation: 'mg-blast-ring 0.95s cubic-bezier(0.16, 1, 0.3, 1) forwards' }}
          />
          <div
            className="pointer-events-none absolute top-1/2 left-1/2 h-44 w-44 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-orange-500"
            style={{ animation: 'mg-blast-ring 1.1s cubic-bezier(0.16, 1, 0.3, 1) 0.08s forwards' }}
          />
          <div
            className="pointer-events-none absolute top-1/2 left-1/2 h-44 w-44 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-red-600"
            style={{ animation: 'mg-blast-ring 1.25s cubic-bezier(0.16, 1, 0.3, 1) 0.16s forwards' }}
          />

          {/* 26 radial flying blast spark shards */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            {BLAST_SHARDS.map((s) => (
              <span
                key={s.id}
                className="absolute top-1/2 left-1/2 h-[3px] rounded-full"
                style={
                  {
                    width: s.len,
                    backgroundColor: s.color,
                    boxShadow: `0 0 12px ${s.color}`,
                    '--ang': s.ang,
                    '--dist': s.dist,
                    animation: `mg-shard-fly 0.9s cubic-bezier(0.16, 1, 0.3, 1) ${s.delay} forwards`,
                  } as CSSProperties
                }
              />
            ))}
          </div>

          {/* Rising MAHI GAMES Brand Emblem & Title out of the blast! */}
          <div className="relative z-10 flex flex-col items-center">
            <div style={{ animation: 'mg-emblem-epic 0.9s cubic-bezier(0.22, 1, 0.36, 1) 0.1s both' }}>
              <MahiBrandMark size={86} />
            </div>
            <div className="relative mt-3 overflow-hidden px-2">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 font-display text-4xl font-bold text-red-500 uppercase sm:text-7xl"
                style={{
                  letterSpacing: '0.26em',
                  animation: 'mg-glitch-r 1.9s steps(2, end) infinite',
                }}
              >
                MAHI GAMES
              </span>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 font-display text-4xl font-bold text-cyan-400 uppercase sm:text-7xl"
                style={{
                  letterSpacing: '0.26em',
                  animation: 'mg-glitch-c 1.9s steps(2, end) infinite',
                }}
              >
                MAHI GAMES
              </span>
              <h1
                className="relative font-display text-4xl font-bold text-amber-300 uppercase sm:text-7xl"
                style={{
                  textShadow:
                    '0 0 36px rgba(249, 115, 22, 0.95), 0 0 76px rgba(220, 38, 38, 0.72)',
                  animation:
                    'mg-word-slam 1.65s cubic-bezier(0.22, 1, 0.36, 1) 0.08s both, mg-horror-flicker 2.1s linear infinite',
                }}
              >
                MAHI GAMES
              </h1>
              <div
                className="pointer-events-none absolute inset-y-0 left-0 w-20 bg-gradient-to-r from-transparent via-amber-100/80 to-transparent"
                style={{ animation: 'mg-text-sheen 1.2s ease-out 0.25s forwards' }}
              />
            </div>

            <div
              className="mt-3 h-[2px] w-60 origin-center bg-gradient-to-r from-transparent via-amber-400 to-transparent sm:w-80"
              style={{ animation: 'mg-divider-expand 0.9s cubic-bezier(0.22, 1, 0.36, 1) 0.2s both' }}
            />
            <div
              className="mt-2.5 font-mono-num text-[11px] font-semibold text-red-200 uppercase sm:text-xs"
              style={{ animation: 'mg-sub-rise 0.75s cubic-bezier(0.22, 1, 0.36, 1) 0.3s both' }}
            >
              Danger Studios · Presents
            </div>
            <div
              className="mt-1 font-mono-num text-[9px] tracking-[0.36em] text-amber-200/75 uppercase"
              style={{ animation: 'mg-sub-rise 0.75s cubic-bezier(0.22, 1, 0.36, 1) 0.45s both' }}
            >
              Est. 2026 · Survival Horror
            </div>
          </div>
        </div>
      )}

      {/* ACT 6 & 7: NOSTRUM-15 Finale Title Slam */}
      {(act === 6 || act === 7) && (
        <div
          key="act-6"
          className="relative z-10 flex h-full w-full flex-col items-center justify-center px-6 text-center"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, rgba(220, 38, 38, 0.42) 0%, rgba(127, 29, 29, 0.28) 38%, rgba(2, 3, 6, 1) 75%)',
            animation: 'mg-shake-hit 0.48s cubic-bezier(0.22, 1, 0.36, 1) forwards',
          }}
        >
          <div
            className="pointer-events-none absolute top-1/2 left-1/2 h-44 w-44 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-red-500/90"
            style={{ animation: 'mg-shockwave 1.15s cubic-bezier(0.16, 1, 0.3, 1) forwards' }}
          />
          <div className="mb-2 flex items-center gap-2 font-mono-num text-[10px] tracking-[0.36em] text-amber-300 uppercase">
            <MahiBrandMark size={24} />
            <span>A Mahi Games Original</span>
          </div>
          <div className="relative">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 font-display text-5xl font-bold text-red-600 uppercase sm:text-7xl"
              style={{
                letterSpacing: '0.2em',
                animation: 'mg-glitch-r 1.8s steps(2, end) infinite',
              }}
            >
              NOSTRUM-15
            </span>
            <h1
              className="relative font-display text-5xl font-bold text-slate-50 uppercase sm:text-7xl"
              style={{
                textShadow:
                  '0 0 36px rgba(220, 38, 38, 0.92), 0 0 74px rgba(249, 115, 22, 0.5)',
                animation:
                  'mg-title-slam 1.1s cubic-bezier(0.22, 1, 0.36, 1) forwards, mg-horror-flicker 1.6s linear infinite',
              }}
            >
              NOSTRUM-15
            </h1>
            <div
              className="pointer-events-none absolute inset-x-[-60px] top-1/2 h-[2px] -translate-y-1/2 bg-gradient-to-r from-transparent via-red-400 to-transparent"
              style={{ animation: 'mg-flare-line 1.0s ease-out 0.06s forwards' }}
            />
          </div>
          <div className="mt-2 font-mono-num text-[11px] font-semibold tracking-[0.36em] text-red-400 uppercase">
            Enter The Darkness
          </div>
          <div className="mt-7 h-1.5 w-64 overflow-hidden rounded-full bg-white/15 sm:w-80">
            <div
              className="h-full w-full origin-left bg-gradient-to-r from-amber-400 via-orange-500 to-red-600"
              style={{ animation: 'mg-load-fill 1.5s cubic-bezier(0.22, 1, 0.36, 1) forwards' }}
            />
          </div>
        </div>
      )}

      {/* Cinema letterbox bars */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 h-11 bg-black sm:h-14" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-11 bg-black sm:h-14" />

      {/* Top controls: Horror Sound toggle & Skip */}
      <div className="absolute top-2.5 right-4 z-30 flex items-center gap-2 sm:top-4 sm:right-6">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleSound();
          }}
          className="flex cursor-pointer items-center gap-1 rounded-sm border border-amber-400/40 bg-black/75 px-2.5 py-1 font-mono-num text-[10px] font-semibold tracking-wider text-amber-200 uppercase hover:border-amber-300"
        >
          {muted ? <VolumeX size={12} /> : <Volume2 size={12} />}
          <span>{muted ? 'Muted' : audioLive ? 'Horror SFX' : 'Tap Sound'}</span>
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            finishNow();
          }}
          className="cursor-pointer rounded-sm border border-white/25 bg-black/70 px-3 py-1 font-mono-num text-[10px] font-semibold tracking-[0.2em] text-slate-200 uppercase hover:border-amber-300 hover:text-amber-300"
        >
          Skip
        </button>
      </div>

      {/* Tap-to-enable audio prompt during photo sequence if autoplay was blocked */}
      {!audioLive && !muted && act < 5 && (
        <div className="pointer-events-none absolute bottom-2.5 left-4 z-30 rounded-sm border border-red-400/50 bg-red-950/75 px-3 py-1 font-mono-num text-[9px] font-semibold tracking-[0.18em] text-red-100 uppercase sm:bottom-4 sm:left-6">
          Tap anywhere for Horror Sound
        </div>
      )}
    </div>
  );
}
