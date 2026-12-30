import React, { useEffect, useState } from 'react';
import { Player } from '../../types/game';
import { PLAYER_AVATAR_ASSETS } from '../../data/assetManifest';

interface PlayerAvatarProps {
  player: Pick<Player, 'id' | 'name' | 'hairColor' | 'skinTone' | 'customAvatarUrl' | 'number'>;
  kitColor?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const PlayerAvatar: React.FC<PlayerAvatarProps> = ({
  player,
  kitColor = '#2563eb',
  size = 'md',
}) => {
  // 0 = primary url (.webp), 1 = fallback .png, 2 = SVG fallback
  const [fallbackStep, setFallbackStep] = useState(0);
  const cls =
    size === 'sm'
      ? 'w-9 h-9 rounded-lg'
      : size === 'lg'
      ? 'w-20 h-20 rounded-xl'
      : 'w-11 h-11 rounded-lg';

  useEffect(() => {
    setFallbackStep(0);
  }, [player.id, player.customAvatarUrl]);

  const primaryUrl = player.customAvatarUrl || PLAYER_AVATAR_ASSETS[player.id];
  const pngFallback =
    primaryUrl && primaryUrl.endsWith('.webp')
      ? primaryUrl.replace(/\.webp$/, '.png')
      : undefined;

  const resolvedImg =
    fallbackStep === 0
      ? primaryUrl
      : fallbackStep === 1 && pngFallback
      ? pngFallback
      : undefined;

  if (resolvedImg) {
    return (
      <div
        className={`${cls} n3ds-portrait-frame overflow-hidden shrink-0 relative flex items-center justify-center bg-[#081a42]`}
        title={player.name}
      >
        <img
          src={resolvedImg}
          alt={player.name}
          loading="lazy"
          onError={() => {
            if (fallbackStep === 0 && pngFallback) setFallbackStep(1);
            else setFallbackStep(2);
          }}
          className="w-full h-full object-cover object-top scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-white/10 via-transparent to-black/25 pointer-events-none" />
      </div>
    );
  }

  return (
    <div
      className={`${cls} n3ds-portrait-frame overflow-hidden shrink-0 relative flex items-center justify-center`}
      title={player.name}
    >
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <rect width="64" height="64" fill="#0b204d" />
        <path d="M8 64 C10 46 20 42 32 42 C44 42 54 46 56 64 Z" fill={kitColor} />
        <rect x="27" y="34" width="10" height="10" rx="3" fill={player.skinTone || '#f3c6a5'} />
        <circle cx="32" cy="26" r="13" fill={player.skinTone || '#f3c6a5'} />
        <path
          d="M17 26 C16 14 23 8 32 8 C41 8 48 14 47 26 C44 19 40 16 36 18 C33 14 29 14 26 18 C22 16 19 20 17 26 Z"
          fill={player.hairColor || '#475569'}
        />
        <polygon points="20,14 26,6 29,14" fill={player.hairColor || '#475569'} />
        <polygon points="33,12 39,5 43,14" fill={player.hairColor || '#475569'} />
        <circle cx="27" cy="27" r="1.8" fill="#0f172a" />
        <circle cx="37" cy="27" r="1.8" fill="#0f172a" />
        <path d="M28 33 Q32 36 36 33" stroke="#7c2d12" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      </svg>
    </div>
  );
};
