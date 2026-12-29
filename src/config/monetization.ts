export const MONETIZATION_CONFIG = {
  adsenseClientId: (import.meta.env.VITE_ADSENSE_CLIENT_ID as string | undefined)?.trim() || '',
  donationUrl: (import.meta.env.VITE_DONATION_URL as string | undefined)?.trim() || '',
  shopCheckoutUrl: (import.meta.env.VITE_SHOP_CHECKOUT_URL as string | undefined)?.trim() || '',
};

export function hasExternalShop(): boolean {
  return Boolean(MONETIZATION_CONFIG.shopCheckoutUrl || MONETIZATION_CONFIG.donationUrl);
}
