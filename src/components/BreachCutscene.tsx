import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import flyingCrashImg from '../assets/images/alien_flying_crash_1798654244112.jpg';
import breachHullImg from '../assets/images/alien_breach_hull_1798653702110.jpg';
import breachControlImg from '../assets/images/alien_breach_controlroom_1798653702421.jpg';
import heroTurnsImg from '../assets/images/hero_turns_shocked_1798654245273.jpg';
import heroPickupTorchImg from '../assets/images/hero_pickup_torch_1798654244368.jpg';

interface BreachCutsceneProps {
  onDone: () => void;
}

/**
 * Full 12.6s cinematic danger Web Audio sequence:
 * supersonic space fly-in -> massive hull crash explosion -> tearing airlock metal ->
 * ceiling vent smash & alien shriek -> loud red emergency siren alarm + panicked heartbeat ->
 * crisp heavy flashlight click-ON!
 */
function playBreachSound(): () => void {
  try {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return () => {};
    const ctx = new Ctor();
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.exponentialRampToValueAtTime(0.46, ctx.currentTime + 0.18);
    master.connect(ctx.destination);
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});

    const t0 = ctx.currentTime + 0.02;

    const tone = (
      f0: number,
      f1: number,
      type: OscillatorType,
      start: number,
      dur: number,
      vol: number,
    ) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, t0 + start);
      o.frequency.exponentialRampToValueAtTime(Math.max(18, f1), t0 + start + dur);
      g.gain.setValueAtTime(0.0001, t0 + start);
      g.gain.linearRampToValueAtTime(vol, t0 + start + Math.min(0.07, dur * 0.2));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + start + dur);
      o.connect(g);
      g.connect(master);
      o.start(t0 + start);
      o.stop(t0 + start + dur + 0.05);
    };

    const noise = (start: number, dur: number, f0: number, f1: number, vol: number, q = 1.4) => {
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const b = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = b;
      const flt = ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(f0, t0 + start);
      flt.frequency.exponentialRampToValueAtTime(Math.max(70, f1), t0 + start + dur);
      flt.Q.value = q;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0 + start);
      g.gain.linearRampToValueAtTime(vol, t0 + start + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + start + dur);
      src.connect(flt);
      flt.connect(g);
      g.connect(master);
      src.start(t0 + start);
      src.stop(t0 + start + dur + 0.05);
    };

    // Deep space dread sub-drone spanning the full cutscene
    tone(36, 30, 'sawtooth', 0, 12.4, 0.16);

    // ACT 0 (0.0s -> 2.65s): Flying alien shrieking whoosh & violent spaceship collision boom!
    noise(0.0, 0.92, 180, 3200, 0.24, 1.8);
    tone(220, 680, 'sawtooth', 0.15, 0.72, 0.09);
    // MASSIVE IMPACT at 0.88s
    tone(145, 16, 'sine', 0.86, 1.75, 0.72);
    noise(0.86, 1.45, 2900, 140, 0.44, 0.9);
    tone(620, 110, 'triangle', 0.88, 0.95, 0.2);

    // ACT 1 (2.65s -> 5.1s): Metal hull tearing & pressurized venting hiss
    noise(2.65, 2.3, 2600, 380, 0.26, 1.2);
    tone(195, 48, 'sawtooth', 2.75, 1.55, 0.18);
    tone(110, 22, 'sine', 3.55, 0.95, 0.44);
    noise(3.85, 0.55, 4200, 1400, 0.2, 2.4);

    // ACT 2 (5.1s -> 7.65s): Ceiling smash + monstrous Alien shriek + RED ALARM SIREN kicks in!
    noise(5.1, 1.35, 3600, 210, 0.4, 1.0);
    tone(132, 17, 'sine', 5.08, 1.55, 0.65);
    tone(1620, 390, 'sawtooth', 5.16, 1.05, 0.18);
    tone(1040, 220, 'triangle', 5.2, 0.9, 0.14);

    // Flashing dual-tone Red Emergency Alarm Siren across Acts 2, 3 & 4
    [5.35, 6.25, 7.15, 8.05, 8.95, 9.85, 10.75, 11.55].forEach((s) => {
      tone(660, 420, 'sawtooth', s, 0.56, 0.085);
      tone(520, 340, 'triangle', s + 0.04, 0.52, 0.055);
    });

    // ACT 3 (7.65s -> 10.15s): Hero whip-turns around — fast panicked heartbeat!
    [7.75, 8.2, 8.62, 9.0, 9.38, 9.75, 10.12, 10.52].forEach((hb, idx) => {
      const vol = 0.34 + idx * 0.025;
      tone(74, 34, 'sine', hb, 0.16, vol);
      tone(58, 28, 'sine', hb + 0.13, 0.14, vol * 0.65);
    });

    // ACT 4 (10.15s -> 12.25s): Heavy flashlight metal grab + sharp CLICK-ON!
    noise(10.45, 0.16, 1600, 750, 0.18, 2.2);
    // Crisp tactile switch click + bright beam power-up hum at 11.15s
    noise(11.14, 0.06, 4800, 2200, 0.32, 3.0);
    tone(1800, 880, 'square', 11.14, 0.05, 0.14);
    tone(180, 360, 'sine', 11.18, 0.85, 0.12);
    tone(95, 24, 'sine', 11.2, 0.9, 0.32);

    return () => {
      try {
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.25);
        window.setTimeout(() => void ctx.close().catch(() => {}), 300);
      } catch {
        void ctx.close().catch(() => {});
      }
    };
  } catch {
    return () => {};
  }
}

/**
 * 5-Act Cinematic Danger Opening playing when Start Game is clicked:
 * 0. Alien flies through space and violently crashes into the spaceship
 * 1. Alien rips open the hull airlock and breaks inside
 * 2. Alien smashes into the Control Room — Red Alarm Siren & flashing crimson lights!
 * 3. Our character turns around in shock ("Kya ho gaya?!")
 * 4. Our character grabs & clicks ON the Torch — seamlessly launching gameplay!
 */
export function BreachCutscene({ onDone }: BreachCutsceneProps) {
  const [act, setAct] = useState<0 | 1 | 2 | 3 | 4 | 5>(0);
  const [muted, setMuted] = useState(false);
  const stopAudioRef = useRef<(() => void) | null>(null);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    stopAudioRef.current = playBreachSound();
    const timers = [
      window.setTimeout(() => setAct(1), 2650),
      window.setTimeout(() => setAct(2), 5100),
      window.setTimeout(() => setAct(3), 7650),
      window.setTimeout(() => setAct(4), 10150),
      window.setTimeout(() => setAct(5), 12150),
      window.setTimeout(() => {
        stopAudioRef.current?.();
        onDoneRef.current();
      }, 12650),
    ];
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      stopAudioRef.current?.();
    };
  }, []);

  const finish = () => {
    stopAudioRef.current?.();
    onDoneRef.current();
  };

  const redAlarmActive = act >= 2 && act <= 4;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-black text-slate-100"
      style={{
        opacity: act === 5 ? 0 : 1,
        transition: 'opacity 480ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
    >
      {/* Preload all 5 cinematic frames so every cut is razor-sharp */}
      <div className="pointer-events-none absolute h-0 w-0 overflow-hidden opacity-0" aria-hidden="true">
        <img src={flyingCrashImg} alt="" referrerPolicy="no-referrer" />
        <img src={breachHullImg} alt="" referrerPolicy="no-referrer" />
        <img src={breachControlImg} alt="" referrerPolicy="no-referrer" />
        <img src={heroTurnsImg} alt="" referrerPolicy="no-referrer" />
        <img src={heroPickupTorchImg} alt="" referrerPolicy="no-referrer" />
      </div>

      {/* ACT 0: Flying Alien crashes straight into the spaceship hull! */}
      {act === 0 && (
        <div
          key="breach-act-0"
          className="absolute inset-0 overflow-hidden bg-black"
          style={{ animation: 'mg-shake-hit 0.52s linear 0.86s 2' }}
        >
          <img
            src={flyingCrashImg}
            alt="Flying alien monster violently crashing into the NOSTRUM-15 spaceship"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
            style={{ animation: 'mg-crash-zoom 2.7s cubic-bezier(0.16, 1, 0.3, 1) forwards' }}
          />
          <div
            className="pointer-events-none absolute inset-0 bg-orange-500/80"
            style={{
              opacity: 0,
              animation: 'mg-cut-flash 0.38s ease-out 0.86s forwards',
            }}
          />
          <div
            className="pointer-events-none absolute inset-0 bg-red-600/30"
            style={{ animation: 'mg-strobe-red 0.72s linear 1.1s 2' }}
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 52% 48%, transparent 24%, rgba(0,0,0,0.84) 94%), linear-gradient(to top, rgba(0,0,0,0.92), transparent 36%, rgba(0,0,0,0.5))',
            }}
          />
          <div
            className="pointer-events-none absolute bottom-14 left-6 z-10 sm:bottom-20 sm:left-12"
            style={{ animation: 'mg-caption-in 0.55s cubic-bezier(0.22, 1, 0.36, 1) 0.12s both' }}
          >
            <div className="font-mono-num text-[10px] font-bold tracking-[0.38em] text-orange-400 uppercase sm:text-xs">
              Deep Space · Outer Hull
            </div>
            <div className="mt-1 font-display text-2xl font-bold tracking-[0.14em] text-slate-50 uppercase sm:text-5xl">
              Monster Impact!
            </div>
          </div>
        </div>
      )}

      {/* ACT 1: Tears open the airlock hatch and forces its way inside */}
      {act === 1 && (
        <div
          key="breach-act-1"
          className="absolute inset-0 overflow-hidden bg-black"
          style={{ animation: 'mg-shake-hit 0.42s linear 0.6s 1' }}
        >
          <img
            src={breachHullImg}
            alt="Alien ripping open the exterior airlock hatch"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
            style={{ animation: 'mg-ken-burns 2.5s ease-out forwards' }}
          />
          <div
            className="pointer-events-none absolute inset-0 bg-amber-400/55"
            style={{ animation: 'mg-cut-flash 0.24s ease-out forwards' }}
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 45%, transparent 25%, rgba(0,0,0,0.86) 92%), linear-gradient(to top, rgba(0,0,0,0.92), transparent 36%, rgba(0,0,0,0.55))',
            }}
          />
          <div
            className="pointer-events-none absolute bottom-14 left-6 z-10 sm:bottom-20 sm:left-12"
            style={{ animation: 'mg-caption-in 0.55s cubic-bezier(0.22, 1, 0.36, 1) 0.12s both' }}
          >
            <div className="font-mono-num text-[10px] font-bold tracking-[0.38em] text-amber-400 uppercase sm:text-xs">
              Deck 01 · Exterior Airlock
            </div>
            <div className="mt-1 font-display text-2xl font-bold tracking-[0.14em] text-slate-50 uppercase sm:text-5xl">
              Hull Breached — Breaking In!
            </div>
          </div>
        </div>
      )}

      {/* ACT 2: Smashes down into Control Room + Red Alarm Lights screaming! */}
      {act === 2 && (
        <div
          key="breach-act-2"
          className="absolute inset-0 overflow-hidden bg-black"
          style={{ animation: 'mg-shake-hit 0.5s linear 2' }}
        >
          <img
            src={breachControlImg}
            alt="Alien smashing into the blood-red emergency-lit Control Room"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
            style={{ animation: 'mg-alien-lunge 2.6s cubic-bezier(0.16, 1, 0.3, 1) forwards' }}
          />
          <div
            className="pointer-events-none absolute inset-0 bg-red-600/80"
            style={{ animation: 'mg-cut-flash 0.28s ease-out forwards' }}
          />
          <div
            className="pointer-events-none absolute inset-0 bg-red-700/42"
            style={{ animation: 'mg-strobe-red 0.65s linear 4' }}
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 45%, transparent 18%, rgba(0,0,0,0.88) 92%), linear-gradient(to top, rgba(0,0,0,0.94), transparent 38%, rgba(0,0,0,0.5))',
            }}
          />
          <div
            className="pointer-events-none absolute bottom-14 left-6 z-10 sm:bottom-20 sm:left-12"
            style={{ animation: 'mg-caption-in 0.55s cubic-bezier(0.22, 1, 0.36, 1) 0.12s both' }}
          >
            <div className="font-mono-num text-[10px] font-bold tracking-[0.38em] text-red-400 uppercase sm:text-xs">
              Control Room · Red Alarm Triggered
            </div>
            <div className="mt-1 font-display text-2xl font-bold tracking-[0.14em] text-red-100 uppercase sm:text-5xl">
              Emergency! All Crew Lost
            </div>
          </div>
        </div>
      )}

      {/* ACT 3: Our character whips around shocked in the flashing red room */}
      {act === 3 && (
        <div
          key="breach-act-3"
          className="absolute inset-0 overflow-hidden bg-black"
          style={{ animation: 'mg-shake-hit 0.35s linear 0.1s 1' }}
        >
          <img
            src={heroTurnsImg}
            alt="Astronaut turning around in shock under red emergency alarm lights"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
            style={{ animation: 'mg-whip-turn 2.55s cubic-bezier(0.18, 0.9, 0.28, 1) forwards' }}
          />
          <div
            className="pointer-events-none absolute inset-0 bg-red-600/38"
            style={{ animation: 'mg-strobe-red 0.68s linear 4' }}
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 38% 42%, transparent 22%, rgba(0,0,0,0.88) 92%), linear-gradient(to top, rgba(0,0,0,0.92), transparent 36%, rgba(0,0,0,0.48))',
            }}
          />
          <div
            className="pointer-events-none absolute bottom-14 left-6 z-10 sm:bottom-20 sm:left-12"
            style={{ animation: 'mg-caption-in 0.55s cubic-bezier(0.22, 1, 0.36, 1) 0.16s both' }}
          >
            <div className="font-mono-num text-[10px] font-bold tracking-[0.38em] text-red-300 uppercase sm:text-xs">
              Survivor Awake · No Weapon
            </div>
            <div className="mt-1 font-display text-2xl font-bold tracking-[0.12em] text-slate-50 uppercase sm:text-5xl">
              &ldquo;What Just Happened?!&rdquo;
            </div>
          </div>
        </div>
      )}

      {/* ACT 4 & 5: Picks up the industrial Torch — golden beam snaps ON into gameplay! */}
      {(act === 4 || act === 5) && (
        <div key="breach-act-4" className="absolute inset-0 overflow-hidden bg-black">
          <img
            src={heroPickupTorchImg}
            alt="Gloved astronaut hand picking up a flashlight torch in the dark red Control Room"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
            style={{ animation: 'mg-ken-burns 2.2s ease-out forwards' }}
          />
          {/* Subtle pulsing red emergency ambience */}
          <div
            className="pointer-events-none absolute inset-0 bg-red-700/30"
            style={{ animation: 'mg-strobe-red 0.72s linear 3' }}
          />
          {/* Bright golden-white flashlight snap-ON flash at 1.0s! */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 46% 58%, rgba(254, 243, 199, 0.96) 0%, rgba(251, 191, 36, 0.48) 38%, rgba(0, 0, 0, 0.1) 82%)',
              animation: 'mg-torch-flash 2.1s ease-out forwards',
            }}
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 54%, transparent 22%, rgba(0,0,0,0.84) 94%), linear-gradient(to top, rgba(0,0,0,0.9), transparent 36%, rgba(0,0,0,0.48))',
            }}
          />
          <div
            className="pointer-events-none absolute bottom-14 left-6 z-10 sm:bottom-20 sm:left-12"
            style={{ animation: 'mg-caption-in 0.55s cubic-bezier(0.22, 1, 0.36, 1) 0.12s both' }}
          >
            <div className="font-mono-num text-[10px] font-bold tracking-[0.38em] text-amber-300 uppercase sm:text-xs">
              Torch Equipped · Find Pistol Ahead
            </div>
            <div className="mt-1 font-display text-2xl font-bold tracking-[0.14em] text-amber-50 uppercase sm:text-5xl">
              Entering Control Room...
            </div>
          </div>
        </div>
      )}

      {/* Persistent flashing Red Alarm bar when the siren kicks in */}
      {redAlarmActive && (
        <div
          className="pointer-events-none absolute inset-x-0 top-10 z-10 h-1 bg-red-500 sm:top-12"
          style={{
            boxShadow: '0 0 24px rgba(239, 68, 68, 0.95)',
            animation: 'mg-strobe-red 0.62s linear infinite',
          }}
        />
      )}

      {/* Cinema letterbox bars */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex h-10 items-center justify-between bg-black px-4 sm:h-12 sm:px-6">
        <div className="flex items-center gap-2 font-mono-num text-[10px] font-bold tracking-[0.26em] uppercase">
          <span
            className="inline-block h-2 w-2 rounded-full"
            style={{
              backgroundColor: redAlarmActive ? '#ef4444' : '#f59e0b',
              boxShadow: redAlarmActive ? '0 0 10px #ef4444' : '0 0 8px #f59e0b',
            }}
          />
          <span className={redAlarmActive ? 'text-red-400' : 'text-amber-300/90'}>
            {redAlarmActive ? 'RED ALERT · HULL BREACH' : 'NOSTRUM-15 · INCOMING THREAT'}
          </span>
        </div>

        {/* Top-right controls */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (!muted) {
                setMuted(true);
                stopAudioRef.current?.();
                stopAudioRef.current = null;
              } else {
                setMuted(false);
                stopAudioRef.current = playBreachSound();
              }
            }}
            className="flex cursor-pointer items-center gap-1 rounded-sm border border-red-400/40 bg-black/80 px-2.5 py-1 font-mono-num text-[10px] font-semibold tracking-wider text-red-200 uppercase hover:border-red-300"
          >
            {muted ? <VolumeX size={12} /> : <Volume2 size={12} />}
            <span>{muted ? 'Muted' : 'Alarm SFX'}</span>
          </button>
          <button
            type="button"
            onClick={finish}
            className="cursor-pointer rounded-sm border border-white/25 bg-black/80 px-3 py-1 font-mono-num text-[10px] font-semibold tracking-[0.2em] text-slate-200 uppercase hover:border-amber-300 hover:text-amber-300"
          >
            Skip
          </button>
        </div>
      </div>

      {/* Bottom letterbox bar with live 5-act progress strip */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex h-10 flex-col justify-center bg-black px-6 sm:h-12">
        <div className="flex items-center gap-1.5">
          {[0, 1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-0.5 flex-1 transition-colors duration-300"
              style={{
                backgroundColor:
                  i < act
                    ? '#ef4444'
                    : i === act
                      ? i === 4
                        ? '#fbbf24'
                        : '#f87171'
                      : 'rgba(255,255,255,0.18)',
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
