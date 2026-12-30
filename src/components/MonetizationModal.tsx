import { useState } from 'react';
import {
  ExternalLink,
  Flame,
  Heart,
  PlayCircle,
  ShoppingBag,
  Sparkles,
  Tv,
  X,
} from 'lucide-react';
import { MONETIZATION_CONFIG } from '../config/monetization';
import {
  getActiveAdProviderName,
  requestRewardedAd,
  type RewardPlacement,
} from '../services/adProvider';

interface Props {
  open: boolean;
  onClose: () => void;
  onGrantReward: (placement: RewardPlacement) => void;
}

export function MonetizationModal({ open, onClose, onGrantReward }: Props) {
  const [tab, setTab] = useState<'shop' | 'setup'>('shop');
  const [busy, setBusy] = useState<RewardPlacement | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ text: string; ok: boolean } | null>(null);

  if (!open) return null;

  const providerName = getActiveAdProviderName();
  const hasCheckout = Boolean(MONETIZATION_CONFIG.shopCheckoutUrl);
  const hasDonation = Boolean(MONETIZATION_CONFIG.donationUrl);

  const handleWatchAd = async (placement: RewardPlacement) => {
    setBusy(placement);
    setStatusMsg(null);
    const res = await requestRewardedAd(placement);
    setBusy(null);
    setStatusMsg({ text: res.message, ok: res.rewarded });
    if (res.rewarded) {
      onGrantReward(placement);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/84 p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88dvh] w-full max-w-lg flex-col rounded-sm border border-amber-400/50 p-5 text-left"
        style={{ backgroundColor: '#060a11' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <ShoppingBag size={18} className="text-amber-300" />
            <div>
              <h2 className="font-display text-base font-bold tracking-wider text-amber-200 uppercase">
                Store & Rewarded Ads
              </h2>
              <p className="font-mono-num text-[10px] text-slate-400 uppercase">
                Ad Provider: {providerName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-sm border border-white/15 text-slate-300 hover:border-white/40"
          >
            <X size={16} />
          </button>
        </div>

        {/* Tabs */}
        <div className="mb-4 grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setTab('shop')}
            className="cursor-pointer rounded-sm border py-2 text-xs font-bold tracking-wider uppercase"
            style={{
              borderColor: tab === 'shop' ? '#f59e0b' : 'rgba(255,255,255,0.14)',
              backgroundColor: tab === 'shop' ? 'rgba(245,158,11,0.2)' : 'rgba(10,16,26,0.9)',
              color: tab === 'shop' ? '#fde68a' : '#cbd5e1',
            }}
          >
            Perks & Packs
          </button>
          <button
            type="button"
            onClick={() => setTab('setup')}
            className="cursor-pointer rounded-sm border py-2 text-xs font-bold tracking-wider uppercase"
            style={{
              borderColor: tab === 'setup' ? '#10b981' : 'rgba(255,255,255,0.14)',
              backgroundColor: tab === 'setup' ? 'rgba(16,185,129,0.2)' : 'rgba(10,16,26,0.9)',
              color: tab === 'setup' ? '#a7f3d0' : '#cbd5e1',
            }}
          >
            Earning Setup Guide
          </button>
        </div>

        {tab === 'shop' ? (
          <div className="space-y-3 overflow-y-auto pr-1">
            <div className="font-mono-num text-[10px] tracking-wider text-slate-400 uppercase">
              Rewarded Video Ad Slots (Real Ad SDK Hooks)
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => handleWatchAd('medkits')}
                className="flex cursor-pointer flex-col items-center gap-1 rounded-sm border border-sky-400/40 bg-sky-950/35 p-3 text-center hover:border-sky-300 disabled:opacity-60"
              >
                <Heart size={18} className="text-sky-300" />
                <span className="text-xs font-bold text-slate-100">+2 Medkits</span>
                <span className="flex items-center gap-1 font-mono-num text-[10px] text-sky-300">
                  <PlayCircle size={11} />
                  {busy === 'medkits' ? 'Loading...' : 'Watch Ad'}
                </span>
              </button>

              <button
                type="button"
                disabled={busy !== null}
                onClick={() => handleWatchAd('fuel')}
                className="flex cursor-pointer flex-col items-center gap-1 rounded-sm border border-amber-400/40 bg-amber-950/35 p-3 text-center hover:border-amber-300 disabled:opacity-60"
              >
                <Flame size={18} className="text-amber-300" />
                <span className="text-xs font-bold text-slate-100">Fuel + 4 RPG</span>
                <span className="flex items-center gap-1 font-mono-num text-[10px] text-amber-300">
                  <PlayCircle size={11} />
                  {busy === 'fuel' ? 'Loading...' : 'Watch Ad'}
                </span>
              </button>

              <button
                type="button"
                disabled={busy !== null}
                onClick={() => handleWatchAd('flares')}
                className="flex cursor-pointer flex-col items-center gap-1 rounded-sm border border-red-400/40 bg-red-950/35 p-3 text-center hover:border-red-300 disabled:opacity-60"
              >
                <Sparkles size={18} className="text-red-300" />
                <span className="text-xs font-bold text-slate-100">+4 Flares</span>
                <span className="flex items-center gap-1 font-mono-num text-[10px] text-red-300">
                  <PlayCircle size={11} />
                  {busy === 'flares' ? 'Loading...' : 'Watch Ad'}
                </span>
              </button>
            </div>

            {statusMsg && (
              <div
                className={`rounded-sm border p-2.5 text-xs ${
                  statusMsg.ok
                    ? 'border-emerald-400/50 bg-emerald-950/40 text-emerald-200'
                    : 'border-amber-400/50 bg-amber-950/40 text-amber-200'
                }`}
              >
                {statusMsg.text}
              </div>
            )}

            <div className="border-t border-white/10 pt-3">
              <div className="mb-2 font-mono-num text-[10px] tracking-wider text-slate-400 uppercase">
                Direct Store & Support Links
              </div>
              {hasCheckout || hasDonation ? (
                <div className="flex flex-col gap-2">
                  {hasCheckout && (
                    <a
                      href={MONETIZATION_CONFIG.shopCheckoutUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between rounded-sm border border-amber-400/55 bg-amber-500/20 px-4 py-2.5 text-xs font-bold text-amber-200 uppercase hover:bg-amber-500/30"
                    >
                      <span>Unlock Supporter Pack</span>
                      <ExternalLink size={14} />
                    </a>
                  )}
                  {hasDonation && (
                    <a
                      href={MONETIZATION_CONFIG.donationUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between rounded-sm border border-emerald-400/45 bg-emerald-500/15 px-4 py-2.5 text-xs font-bold text-emerald-200 uppercase hover:bg-emerald-500/25"
                    >
                      <span>Support Developer / Tip Jar</span>
                      <ExternalLink size={14} />
                    </a>
                  )}
                </div>
              ) : (
                <p className="rounded-sm border border-white/10 bg-slate-900/60 p-3 text-xs leading-relaxed text-slate-300">
                  Apna payment/tip link active karne ke liye <code className="text-amber-300">VITE_SHOP_CHECKOUT_URL</code> aur <code className="text-amber-300">VITE_DONATION_URL</code> (Razorpay / Buy Me a Coffee / itch.io link) <code className="text-emerald-300">.env</code> file me daalein.
                </p>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-3 overflow-y-auto pr-1 text-xs leading-relaxed text-slate-200">
            <div className="rounded-sm border border-emerald-500/30 bg-emerald-950/20 p-3">
              <div className="mb-1 flex items-center gap-1.5 font-bold text-emerald-300 uppercase">
                <Tv size={14} />
                1. CrazyGames (Sabse Fast Real Earning)
              </div>
              <p>
                Game ko GitHub par push karke <code className="text-amber-300">npm run build</code> ka <strong>dist/</strong> zip bana kar <strong>CrazyGames Developer Portal</strong> par upload karein. Wahan rewarded ad buttons automatic live ho jayenge aur ad revenue share seedha aapke account me aayega!
              </p>
            </div>
            <div className="rounded-sm border border-amber-500/30 bg-amber-950/20 p-3">
              <div className="mb-1 font-bold text-amber-300 uppercase">
                2. Apna Google AdSense Account
              </div>
              <p>
                Apna AdSense Publisher ID (<code className="text-emerald-300">ca-pub-...</code>) <code className="text-emerald-300">VITE_ADSENSE_CLIENT_ID</code> me set karke Vercel/Netlify par host karein. Game automatically real Google Rewarded Ads load karega.
              </p>
            </div>
            <div className="rounded-sm border border-sky-500/30 bg-sky-950/20 p-3">
              <div className="mb-1 font-bold text-sky-300 uppercase">
                3. Google Play Store (.APK / .AAB)
              </div>
              <p>
                Project me <strong>capacitor.config.json</strong> ready hai. GitHub clone karke chalayein:<br />
                <code className="text-sky-200">npm run build &amp;&amp; npx cap add android &amp;&amp; npx cap open android</code><br />
                Phir Android Studio se signed <strong>.AAB</strong> banakar Google Play Console par publish karein!
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
