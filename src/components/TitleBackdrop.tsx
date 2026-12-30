import titleAlienImg from '../assets/images/title_alien_redeyes_1798626934985.jpg';

const TITLE_EMBERS = Array.from({ length: 14 }, (_, i) => ({
  id: i,
  left: `${(i * 7.1 + 4) % 94}%`,
  bottom: `${(i * 13) % 45}%`,
  delay: `${(i * 0.31) % 3.2}s`,
  dur: `${2.8 + (i % 4) * 0.7}s`,
  size: i % 3 === 0 ? 3.5 : 2,
  color: i % 2 === 0 ? '#ef4444' : '#f97316',
}));

/**
 * Pure pitch-black horror Start Screen backdrop featuring ONLY the Alien photo:
 * a broken flickering overhead emergency light flashes the monster dimly in and out
 * of darkness — and when the light dies, ONLY its piercing glowing RED EYES remain!
 */
export function TitleBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden bg-black">
      {/* Centered exact-16:9 locked stage (shifted right on desktop so left horror menu sits in dark void!) */}
      <div className="absolute inset-0 flex items-center justify-center overflow-hidden bg-black sm:translate-x-[12%]">
        <div
          className="relative shrink-0"
          style={{
            width: 'max(100vw, 177.78vh)',
            height: 'max(56.25vw, 100vh)',
            animation: 'mg-title-breathe 9s ease-in-out infinite',
          }}
        >
          {/* Alien photo revealed & hidden by broken flickering emergency light */}
          <img
            src={titleAlienImg}
            alt="Terrifying alien lurking in broken emergency light"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
            style={{
              animation: 'mg-broken-light 7.2s linear infinite',
            }}
          />

          {/* Faint always-present red eye ambient socket halo during total darkness */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 32% 24% at 50% 36%, rgba(127, 29, 29, 0.24) 0%, transparent 72%)',
            }}
          />

          {/* Broken overhead tube light electric flare synced to flicker */}
          <div
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              left: '48.8%',
              top: '6.6%',
              width: '28%',
              height: '9%',
              background:
                'radial-gradient(ellipse at center, rgba(255, 240, 230, 0.85) 0%, rgba(239, 68, 68, 0.45) 45%, transparent 78%)',
              animation: 'mg-tube-spark 7.2s linear infinite',
            }}
          />

          {/* Left glowing piercing RED EYE — NEVER turns off when the light dies! */}
          <div
            className="pointer-events-none absolute rounded-full"
            style={{
              left: '47.35%',
              top: '36.1%',
              width: '4.6%',
              height: '7.6%',
              background:
                'radial-gradient(circle at center, #ffffff 0%, #ff2a2a 24%, rgba(220, 38, 38, 0.88) 44%, rgba(153, 27, 27, 0.35) 68%, transparent 82%)',
              boxShadow: '0 0 26px 8px rgba(239, 68, 68, 0.85), 0 0 60px 18px rgba(185, 28, 28, 0.55)',
              animation: 'mg-redeye-pulse 2.4s ease-in-out infinite',
            }}
          />

          {/* Right glowing piercing RED EYE — NEVER turns off when the light dies! */}
          <div
            className="pointer-events-none absolute rounded-full"
            style={{
              left: '52.75%',
              top: '35.5%',
              width: '4.6%',
              height: '7.6%',
              background:
                'radial-gradient(circle at center, #ffffff 0%, #ff2a2a 24%, rgba(220, 38, 38, 0.88) 44%, rgba(153, 27, 27, 0.35) 68%, transparent 82%)',
              boxShadow: '0 0 26px 8px rgba(239, 68, 68, 0.85), 0 0 60px 18px rgba(185, 28, 28, 0.55)',
              animation: 'mg-redeye-pulse 2.4s ease-in-out 0.12s infinite',
            }}
          />

          {/* Subtle horizontal crimson glare connecting the staring eyes in total dark */}
          <div
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
            style={{
              left: '50.05%',
              top: '35.8%',
              width: '18%',
              height: '1.2%',
              background:
                'linear-gradient(90deg, transparent 0%, rgba(239, 68, 68, 0.42) 38%, rgba(255, 110, 110, 0.55) 50%, rgba(239, 68, 68, 0.42) 62%, transparent 100%)',
            }}
          />
        </div>
      </div>

      {/* Subtle rising red ember sparks from broken overhead wiring */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {TITLE_EMBERS.map((e) => (
          <span
            key={e.id}
            className="absolute rounded-full"
            style={{
              left: e.left,
              bottom: e.bottom,
              width: e.size,
              height: e.size,
              backgroundColor: e.color,
              boxShadow: `0 0 8px ${e.color}`,
              opacity: 0,
              animation: `mg-ember-rise ${e.dur} ease-out ${e.delay} infinite`,
            }}
          />
        ))}
      </div>

      {/* Deep obsidian edge vignette so Title & Start button read crisply over the dark */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 68% 66% at 50% 38%, transparent 18%, rgba(0, 0, 0, 0.72) 72%, rgba(0, 0, 0, 0.96) 100%), linear-gradient(to top, rgba(0, 0, 0, 0.95) 0%, rgba(0, 0, 0, 0.55) 26%, transparent 54%)',
        }}
      />
    </div>
  );
}
