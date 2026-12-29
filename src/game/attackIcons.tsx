import type { AttackVfxKind } from './heroCatalog';

export function AttackMoveIcon({
  vfx,
  color,
  size = 18,
}: {
  vfx: AttackVfxKind;
  color: string;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      {vfx === 'beam' && (
        <>
          <rect x="2" y="9" width="20" height="6" rx="3" fill={color} opacity="0.35" />
          <line x1="2" y1="12" x2="22" y2="12" stroke={color} strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="5" cy="12" r="3" fill="#ffffff" />
        </>
      )}
      {vfx === 'missile' && (
        <>
          <path d="M4 20 L14 10" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
          <polygon points="19,5 12,8 16,12" fill={color} />
          <circle cx="5" cy="19" r="2.2" fill="#fef08a" />
        </>
      )}
      {vfx === 'lightning' && (
        <polygon points="13,2 4,13 11,13 9,22 20,10 13,10" fill={color} stroke="#ffffff" strokeWidth="0.8" />
      )}
      {vfx === 'nova' && (
        <>
          <circle cx="12" cy="12" r="9" stroke={color} strokeWidth="2" strokeDasharray="3 2" />
          <circle cx="12" cy="12" r="4.5" fill={color} />
        </>
      )}
      {vfx === 'slash' && (
        <>
          <path d="M4 19 Q12 4 20 5" stroke={color} strokeWidth="3.2" strokeLinecap="round" />
          <path d="M7 20 Q14 9 21 9" stroke="#ffffff" strokeWidth="1.2" strokeLinecap="round" />
        </>
      )}
      {vfx === 'meteor' && (
        <>
          <line x1="4" y1="4" x2="14" y2="14" stroke={color} strokeWidth="2.4" strokeLinecap="round" opacity="0.7" />
          <circle cx="15" cy="15" r="5.5" fill={color} />
          <circle cx="16.5" cy="16.5" r="2.2" fill="#fef08a" />
        </>
      )}
      {vfx === 'vortex' && (
        <>
          <circle cx="12" cy="12" r="9" stroke={color} strokeWidth="1.8" opacity="0.45" />
          <path d="M12 4 A8 8 0 0 1 20 12 A6 6 0 0 1 12 18 A4 4 0 0 1 8 12" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
        </>
      )}
      {vfx === 'smash' && (
        <>
          <rect x="7" y="5" width="10" height="8" rx="2" fill={color} />
          <path d="M3 19 L8 15 L12 18 L16 15 L21 19" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
        </>
      )}
      {vfx === 'siphon' && (
        <>
          <circle cx="12" cy="12" r="4" fill={color} />
          <path d="M3 4 L10 10 M21 4 L14 10 M3 20 L10 14 M21 20 L14 14" stroke={color} strokeWidth="2" strokeLinecap="round" />
        </>
      )}
      {vfx === 'orbital' && (
        <>
          <ellipse cx="12" cy="19" rx="8" ry="2.6" stroke={color} strokeWidth="1.8" />
          <rect x="9.5" y="2" width="5" height="17" fill={color} opacity="0.78" />
          <line x1="12" y1="2" x2="12" y2="19" stroke="#ffffff" strokeWidth="1.8" />
        </>
      )}
      {vfx === 'frost' && (
        <path d="M12 2 V22 M2 12 H22 M5 5 L19 19 M19 5 L5 19" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
      )}
      {vfx === 'fire' && (
        <path d="M12 2 C16 7 20 10 18 16 C17 20 14.5 22 12 22 C9.5 22 7 20 6 16 C4.5 11 8 8 12 2 Z" fill={color} />
      )}
      {vfx === 'shield' && (
        <path d="M12 2 L20 6 V12 C20 17 16.5 20.5 12 22 C7.5 20.5 4 17 4 12 V6 Z" fill={color} opacity="0.4" stroke={color} strokeWidth="2" />
      )}
    </svg>
  );
}
