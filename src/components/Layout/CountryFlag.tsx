import React from 'react';

export interface FlagCatalogEntry {
  code: string;
  label: string;
}

export const FLAG_CATALOG: FlagCatalogEntry[] = [
  { code: 'JP', label: 'Japón' },
  { code: 'ES', label: 'España' },
  { code: 'IT', label: 'Italia' },
  { code: 'BR', label: 'Brasil' },
  { code: 'AR', label: 'Argentina' },
  { code: 'US', label: 'EE. UU.' },
  { code: 'GB', label: 'Inglaterra' },
  { code: 'KR', label: 'Corea del Sur' },
  { code: 'CG', label: 'Costail' },
  { code: 'AU', label: 'Australia' },
  { code: 'QA', label: 'Catar' },
  { code: 'FR', label: 'Francia' },
  { code: 'DE', label: 'Alemania' },
  { code: 'PT', label: 'Portugal' },
  { code: 'NL', label: 'Países Bajos' },
  { code: 'MX', label: 'México' },
  { code: 'UY', label: 'Uruguay' },
  { code: 'MA', label: 'Marruecos' },
];

const EMOJI_TO_CODE: Record<string, string> = {
  '🇯🇵': 'JP',
  '🇪🇸': 'ES',
  '🇮🇹': 'IT',
  '🇧🇷': 'BR',
  '🇦🇷': 'AR',
  '🇺🇸': 'US',
  '🇬🇧': 'GB',
  '🏴󠁧󠁢󠁥󠁮󠁧󠁿': 'GB',
  '🇰🇷': 'KR',
  '🇨🇬': 'CG',
  '🇦🇺': 'AU',
  '🇶🇦': 'QA',
  '🇫🇷': 'FR',
  '🇩🇪': 'DE',
  '🇵🇹': 'PT',
  '🇳🇱': 'NL',
  '🇲🇽': 'MX',
  '🇺🇾': 'UY',
  '🇲🇦': 'MA',
};

export function normalizeFlagCode(raw?: string | null): string {
  if (!raw) return 'JP';
  const trimmed = raw.trim();
  if (EMOJI_TO_CODE[trimmed]) return EMOJI_TO_CODE[trimmed];
  return trimmed.toUpperCase();
}

interface CountryFlagProps {
  code?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  primaryColor?: string;
  secondaryColor?: string;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<CountryFlagProps['size']>, string> = {
  xs: 'w-5 h-3.5',
  sm: 'w-6 h-4',
  md: 'w-8 h-5.5',
  lg: 'w-11 h-7.5',
};

export const CountryFlag: React.FC<CountryFlagProps> = ({
  code,
  size = 'sm',
  primaryColor = '#1d4ed8',
  secondaryColor = '#facc15',
  className = '',
}) => {
  const iso = normalizeFlagCode(code);

  const renderFlagSvg = () => {
    switch (iso) {
      case 'JP':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full block">
            <rect width="36" height="24" fill="#ffffff" />
            <circle cx="18" cy="12" r="6.8" fill="#bc002d" />
          </svg>
        );
      case 'ES':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full block">
            <rect width="36" height="24" fill="#aa151b" />
            <rect y="6" width="36" height="12" fill="#f1bf00" />
            <rect x="8.5" y="9" width="4" height="6" rx="1" fill="#aa151b" stroke="#78350f" strokeWidth="0.6" />
          </svg>
        );
      case 'IT':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full block">
            <rect width="12" height="24" fill="#009246" />
            <rect x="12" width="12" height="24" fill="#ffffff" />
            <rect x="24" width="12" height="24" fill="#ce2b37" />
          </svg>
        );
      case 'BR':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full block">
            <rect width="36" height="24" fill="#009c3b" />
            <polygon points="18,2.5 33,12 18,21.5 3,12" fill="#ffdf00" />
            <circle cx="18" cy="12" r="5" fill="#002776" />
            <path d="M13.3 11.2 Q18 9.6 22.8 12.6" stroke="#ffffff" strokeWidth="1.2" fill="none" />
          </svg>
        );
      case 'AR':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full block">
            <rect width="36" height="8" fill="#74acdf" />
            <rect y="8" width="36" height="8" fill="#ffffff" />
            <rect y="16" width="36" height="8" fill="#74acdf" />
            <circle cx="18" cy="12" r="2.6" fill="#f6b40e" stroke="#b45309" strokeWidth="0.5" />
          </svg>
        );
      case 'US':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full block">
            <rect width="36" height="24" fill="#ffffff" />
            {[0, 2, 4, 6, 8, 10, 12].map((i) => (
              <rect key={i} y={(i * 24) / 13} width="36" height={24 / 13} fill="#b22234" />
            ))}
            <rect width="15.5" height="12.9" fill="#3c3b6e" />
            {[3, 7.5, 12].map((cx) =>
              [3, 6.5, 10].map((cy) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="0.85" fill="#ffffff" />)
            )}
          </svg>
        );
      case 'GB':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full block">
            <rect width="36" height="24" fill="#012169" />
            <path d="M0 0 L36 24 M36 0 L0 24" stroke="#ffffff" strokeWidth="4.6" />
            <path d="M0 0 L36 24 M36 0 L0 24" stroke="#c8102e" strokeWidth="2.2" />
            <path d="M18 0 V24 M0 12 H36" stroke="#ffffff" strokeWidth="6.4" />
            <path d="M18 0 V24 M0 12 H36" stroke="#c8102e" strokeWidth="3.6" />
          </svg>
        );
      case 'KR':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full block">
            <rect width="36" height="24" fill="#ffffff" />
            <circle cx="18" cy="12" r="5.6" fill="#0047a0" />
            <path d="M12.4 12 A5.6 5.6 0 0 1 23.6 12 A2.8 2.8 0 0 1 18 12 A2.8 2.8 0 0 0 12.4 12 Z" fill="#cd2e3a" />
            <g stroke="#111827" strokeWidth="1.1">
              <line x1="6" y1="5.5" x2="10" y2="3" />
              <line x1="7" y1="7" x2="11" y2="4.5" />
              <line x1="26" y1="3" x2="30" y2="5.5" />
              <line x1="25" y1="4.5" x2="29" y2="7" />
              <line x1="6" y1="18.5" x2="10" y2="21" />
              <line x1="26" y1="21" x2="30" y2="18.5" />
            </g>
          </svg>
        );
      case 'CG':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full block">
            <rect width="36" height="24" fill="#dc241f" />
            <polygon points="0,0 26,0 0,24" fill="#009543" />
            <polygon points="24,0 36,0 12,24 0,24" fill="#fbde4a" />
          </svg>
        );
      case 'AU':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full block">
            <rect width="36" height="24" fill="#00008b" />
            <rect width="16" height="11" fill="#012169" />
            <path d="M0 0 L16 11 M16 0 L0 11" stroke="#ffffff" strokeWidth="2" />
            <path d="M0 0 L16 11 M16 0 L0 11" stroke="#c8102e" strokeWidth="1" />
            <path d="M8 0 V11 M0 5.5 H16" stroke="#ffffff" strokeWidth="3" />
            <path d="M8 0 V11 M0 5.5 H16" stroke="#c8102e" strokeWidth="1.6" />
            <circle cx="8" cy="17.5" r="2" fill="#ffffff" />
            <circle cx="26" cy="6" r="1.2" fill="#ffffff" />
            <circle cx="30" cy="10.5" r="1.2" fill="#ffffff" />
            <circle cx="25.5" cy="13" r="1.1" fill="#ffffff" />
            <circle cx="28" cy="18.5" r="1.4" fill="#ffffff" />
          </svg>
        );
      case 'QA':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full block">
            <rect width="36" height="24" fill="#8a1538" />
            <polygon
              points="0,0 10,0 13,2 10,4 13,6 10,8 13,10 10,12 13,14 10,16 13,18 10,20 13,22 10,24 0,24"
              fill="#ffffff"
            />
          </svg>
        );
      case 'FR':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full block">
            <rect width="12" height="24" fill="#002395" />
            <rect x="12" width="12" height="24" fill="#ffffff" />
            <rect x="24" width="12" height="24" fill="#ed2939" />
          </svg>
        );
      case 'DE':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full block">
            <rect width="36" height="8" fill="#111827" />
            <rect y="8" width="36" height="8" fill="#dd0000" />
            <rect y="16" width="36" height="8" fill="#ffce00" />
          </svg>
        );
      case 'PT':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full block">
            <rect width="14" height="24" fill="#006600" />
            <rect x="14" width="22" height="24" fill="#ff0000" />
            <circle cx="14" cy="12" r="4.5" fill="#ffcc00" stroke="#92400e" strokeWidth="0.6" />
          </svg>
        );
      case 'NL':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full block">
            <rect width="36" height="8" fill="#ae1c28" />
            <rect y="8" width="36" height="8" fill="#ffffff" />
            <rect y="16" width="36" height="8" fill="#21468b" />
          </svg>
        );
      case 'MX':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full block">
            <rect width="12" height="24" fill="#006847" />
            <rect x="12" width="12" height="24" fill="#ffffff" />
            <rect x="24" width="12" height="24" fill="#ce1126" />
            <circle cx="18" cy="12" r="2.6" fill="#854d0e" />
          </svg>
        );
      case 'UY':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full block">
            <rect width="36" height="24" fill="#ffffff" />
            {[1, 3, 5, 7].map((i) => (
              <rect key={i} y={(i * 24) / 9} width="36" height={24 / 9} fill="#0038a8" />
            ))}
            <rect width="13" height="13" fill="#ffffff" />
            <circle cx="6.5" cy="6.5" r="3.4" fill="#fcd116" stroke="#b45309" strokeWidth="0.6" />
          </svg>
        );
      case 'MA':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full block">
            <rect width="36" height="24" fill="#c1272d" />
            <polygon
              points="18,6 19.8,11.2 25.2,11.2 20.8,14.3 22.4,19.4 18,16.3 13.6,19.4 15.2,14.3 10.8,11.2 16.2,11.2"
              fill="none"
              stroke="#006233"
              strokeWidth="1.5"
            />
          </svg>
        );
      default:
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full block">
            <rect width="36" height="24" fill={primaryColor} />
            <rect y="8" width="36" height="8" fill={secondaryColor} />
          </svg>
        );
    }
  };

  return (
    <span
      className={`inline-block rounded-[4px] overflow-hidden border border-white/60 shadow-[0_2px_0_rgba(2,8,23,0.75)] shrink-0 align-middle ${SIZE_CLASSES[size]} ${className}`}
    >
      {renderFlagSvg()}
    </span>
  );
};
