import { MONETIZATION_CONFIG } from '../config/monetization';

export type RewardPlacement = 'revive' | 'medkits' | 'fuel' | 'flares';

export interface AdResult {
  rewarded: boolean;
  provider: 'crazygames' | 'adsense' | 'unconfigured';
  message: string;
}

declare global {
  interface Window {
    CrazyGames?: {
      SDK?: {
        ad?: {
          requestAd?: (
            type: 'midgame' | 'rewarded',
            callbacks: {
              adStarted?: () => void;
              adFinished?: () => void;
              adError?: (err: unknown) => void;
            },
          ) => void;
        };
      };
    };
    adsbygoogle?: unknown[];
    adBreak?: (opts: {
      type: 'reward' | 'next' | 'start';
      name: string;
      beforeReward?: (showAdFn: () => void) => void;
      adDismissed?: () => void;
      adViewed?: () => void;
      adBreakDone?: (info: { breakStatus?: string }) => void;
    }) => void;
    adConfig?: (opts: { preloadAdBreaks?: 'on' | 'auto'; sound?: 'on' | 'off' }) => void;
  }
}

let adsenseBooted = false;

/** Dynamically injects Google AdSense H5 Games script ONLY if VITE_ADSENSE_CLIENT_ID is set. */
export function initAdProvider(): 'crazygames' | 'adsense' | 'none' {
  if (typeof window === 'undefined') return 'none';
  if (window.CrazyGames?.SDK?.ad?.requestAd) return 'crazygames';

  const pubId = MONETIZATION_CONFIG.adsenseClientId;
  if (pubId) {
    if (!adsenseBooted) {
      adsenseBooted = true;
      window.adsbygoogle = window.adsbygoogle || [];
      window.adBreak = function adBreak(opts) {
        window.adsbygoogle?.push(opts);
      };
      window.adConfig = function adConfig(opts) {
        window.adsbygoogle?.push(opts);
      };
      const script = document.createElement('script');
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(pubId)}`;
      script.setAttribute('data-ad-frequency-hint', '30s');
      document.head.appendChild(script);
      window.adConfig({ preloadAdBreaks: 'on' });
    }
    return 'adsense';
  }

  return 'none';
}

export function getActiveAdProviderName(): 'CrazyGames SDK' | 'Google AdSense' | 'Not Connected' {
  if (typeof window !== 'undefined' && window.CrazyGames?.SDK?.ad?.requestAd) {
    return 'CrazyGames SDK';
  }
  if (MONETIZATION_CONFIG.adsenseClientId) {
    return 'Google AdSense';
  }
  return 'Not Connected';
}

/**
 * Triggers a real rewarded video ad via CrazyGames SDK or Google AdSense H5 Games API.
 * Never simulates fake ad revenue or unverified ad completions.
 */
export async function requestRewardedAd(placement: RewardPlacement): Promise<AdResult> {
  const provider = initAdProvider();

  if (provider === 'crazygames' && window.CrazyGames?.SDK?.ad?.requestAd) {
    return new Promise<AdResult>((resolve) => {
      window.CrazyGames!.SDK!.ad!.requestAd!('rewarded', {
        adFinished: () =>
          resolve({
            rewarded: true,
            provider: 'crazygames',
            message: 'Ad complete — reward mil gaya!',
          }),
        adError: () =>
          resolve({
            rewarded: false,
            provider: 'crazygames',
            message: 'Ad abhi available nahi hai. Thodi der baad try karein.',
          }),
      });
    });
  }

  if (provider === 'adsense' && window.adBreak) {
    return new Promise<AdResult>((resolve) => {
      let settled = false;
      const done = (res: AdResult) => {
        if (!settled) {
          settled = true;
          resolve(res);
        }
      };

      window.adBreak!({
        type: 'reward',
        name: `nostrum15_${placement}`,
        beforeReward: (showAdFn) => showAdFn(),
        adViewed: () =>
          done({
            rewarded: true,
            provider: 'adsense',
            message: 'Ad complete — reward mil gaya!',
          }),
        adDismissed: () =>
          done({
            rewarded: false,
            provider: 'adsense',
            message: 'Ad poora dekhe bina reward nahi milega.',
          }),
        adBreakDone: () =>
          done({
            rewarded: false,
            provider: 'adsense',
            message: 'Is samay koi AdSense ad fill nahi mila.',
          }),
      });

      window.setTimeout(() => {
        done({
          rewarded: false,
          provider: 'adsense',
          message: 'Ad load timeout ho gaya.',
        });
      }, 6000);
    });
  }

  return {
    rewarded: false,
    provider: 'unconfigured',
    message:
      'Abhi live Ad account connected nahi hai. Apna Google AdSense ID (.env me VITE_ADSENSE_CLIENT_ID) daalein ya game ko CrazyGames par upload karein.',
  };
}
