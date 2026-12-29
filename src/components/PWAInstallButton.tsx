import { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface Props {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: Props) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          compact
            ? 'flex h-9 cursor-pointer items-center gap-1.5 rounded-sm border border-emerald-400/55 px-2.5 text-xs font-semibold text-emerald-200 whitespace-nowrap hover:border-emerald-300'
            : 'flex cursor-pointer items-center gap-2 rounded-sm border border-emerald-400/60 bg-emerald-600/25 px-5 py-3.5 text-xs font-bold tracking-wider text-emerald-200 uppercase whitespace-nowrap hover:bg-emerald-500/35'
        }
        style={compact ? { backgroundColor: 'rgba(6, 28, 20, 0.9)' } : undefined}
        title="Install NOSTRUM-15 on Phone"
      >
        {isInstallable ? <Download size={compact ? 14 : 15} /> : <Smartphone size={compact ? 14 : 15} />}
        <span>{compact ? 'App' : isInstallable ? 'Install App' : 'Phone App'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-sm border border-emerald-400/50 p-5 text-left"
            style={{ backgroundColor: '#060b12' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-emerald-300">
                <Smartphone size={18} />
                <h3 className="font-display text-base font-bold tracking-wider uppercase">
                  Phone Pe App Install Karein
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-sm border border-white/15 text-slate-300"
              >
                <X size={15} />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2 text-xs leading-relaxed text-slate-200">
                <li>1. Safari me niche <strong>Share</strong> button tap karein.</li>
                <li>2. Scroll karke <strong>Add to Home Screen</strong> chunein.</li>
                <li>3. Upar <strong>Add</strong> dabate hi game app ki tarah Home Screen pe aa jayega!</li>
              </ol>
            ) : (
              <ol className="space-y-2 text-xs leading-relaxed text-slate-200">
                <li>1. Phone ke Chrome browser me game kholein (<strong>⋮ Menu</strong>).</li>
                <li>2. <strong>Install App</strong> ya <strong>Add to Home Screen</strong> tap karein.</li>
                <li>3. Game fullscreen Android app (APK jaisa) ban ke Home Screen pe save ho jayega — offline bhi chalega!</li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full cursor-pointer rounded-sm bg-emerald-500 py-2.5 text-xs font-bold tracking-widest text-slate-950 uppercase"
            >
              OK
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="pointer-events-none fixed top-2 left-1/2 z-50 flex -translate-x-1/2 items-center gap-1.5 rounded-sm border border-amber-400/60 bg-[#1a1306] px-3 py-1 font-mono-num text-[10px] font-semibold tracking-wider text-amber-200 uppercase">
      <WifiOff size={12} />
      Offline Mode · Ready
    </div>
  );
}
