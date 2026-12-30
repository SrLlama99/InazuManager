import React, { useState } from 'react';
import {
  Crown,
  Feather,
  Flame,
  Mountain,
  Shield,
  Skull,
  Sparkles,
  Star,
  Waves,
  Zap,
} from 'lucide-react';
import { Team } from '../../types/game';
import { TEAM_BADGE_ASSETS } from '../../data/assetManifest';

interface TeamBadgeProps {
  team?: Pick<
    Team,
    'id' | 'name' | 'shortName' | 'primaryColor' | 'secondaryColor' | 'badgeIcon' | 'customBadgeUrl'
  >;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_MAP = {
  xs: { box: 'w-7 h-7 p-0.5', icon: 13 },
  sm: { box: 'w-9 h-9 p-1', icon: 16 },
  md: { box: 'w-12 h-12 p-1', icon: 20 },
  lg: { box: 'w-16 h-16 p-1.5', icon: 28 },
  xl: { box: 'w-20 h-20 p-1.5', icon: 36 },
};

export const TeamBadge: React.FC<TeamBadgeProps> = ({ team, size = 'md', className = '' }) => {
  const [imgError, setImgError] = useState(false);
  const [isPixelArt, setIsPixelArt] = useState(false);
  const dim = SIZE_MAP[size];

  if (!team) {
    return (
      <div
        className={`${dim.box} rounded-lg bg-[#091b42] border-2 border-[#2b6cb0] flex items-center justify-center text-sky-400/60 shrink-0 ${className}`}
      >
        <Shield size={dim.icon} />
      </div>
    );
  }

  const resolvedImg = !imgError ? team.customBadgeUrl || TEAM_BADGE_ASSETS[team.id] : undefined;

  if (resolvedImg) {
    return (
      <div
        className={`${dim.box} rounded-lg flex items-center justify-center relative overflow-hidden shrink-0 shadow-[0_3px_0_#020817]`}
        style={{
          background: `radial-gradient(circle at 50% 30%, ${team.primaryColor}38 0%, #071637 78%)`,
          border: `2px solid ${team.primaryColor}`,
          boxShadow: `inset 0 1px 0 rgba(255,255,255,0.35), 0 3px 0 #020817`,
        }}
        title={team.name}
      >
        <img
          src={resolvedImg}
          alt={team.name}
          onLoad={(e) => {
            if (e.currentTarget.naturalWidth <= 96) setIsPixelArt(true);
          }}
          onError={() => setImgError(true)}
          style={isPixelArt ? { imageRendering: 'pixelated' } : undefined}
          className="w-full h-full object-contain drop-shadow-[0_2px_3px_rgba(0,0,0,0.85)]"
        />
      </div>
    );
  }

  const renderIcon = () => {
    const props = { size: dim.icon, strokeWidth: 2.3, style: { color: team.secondaryColor } };
    switch (team.badgeIcon) {
      case 'lightning':
        return <Zap {...props} />;
      case 'crown':
        return <Crown {...props} />;
      case 'flame':
        return <Flame {...props} />;
      case 'star':
        return <Star {...props} />;
      case 'wing':
        return <Feather {...props} />;
      case 'skull':
        return <Skull {...props} />;
      case 'bolt':
        return <Sparkles {...props} />;
      case 'mountain':
        return <Mountain {...props} />;
      case 'wave':
        return <Waves {...props} />;
      default:
        return <Shield {...props} />;
    }
  };

  return (
    <div
      className={`${dim.box} rounded-lg flex items-center justify-center relative overflow-hidden shrink-0 ${className}`}
      style={{
        background: `linear-gradient(145deg, ${team.primaryColor} 0%, ${team.primaryColor}cc 55%, ${team.secondaryColor}88 100%)`,
        border: `2px solid ${team.secondaryColor}`,
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.45), 0 3px 0 #020817',
      }}
      title={team.name}
    >
      <div className="relative z-10 drop-shadow-[0_2px_2px_rgba(0,0,0,0.75)]">{renderIcon()}</div>
    </div>
  );
};
