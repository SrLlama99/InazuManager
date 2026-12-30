import React from 'react';
import { Flame, Leaf, Mountain, Wind } from 'lucide-react';
import { ElementType } from '../../types/game';

export const ElementBadge: React.FC<{ element: ElementType; compact?: boolean }> = ({
  element,
  compact = false,
}) => {
  const styles =
    element === 'Fuego'
      ? 'from-rose-500 to-red-700 border-rose-300 text-white'
      : element === 'Aire'
      ? 'from-sky-400 to-blue-600 border-sky-200 text-white'
      : element === 'Bosque'
      ? 'from-emerald-400 to-green-700 border-emerald-200 text-white'
      : 'from-amber-400 to-orange-700 border-amber-200 text-slate-950';

  const icon =
    element === 'Fuego' ? (
      <Flame size={11} />
    ) : element === 'Aire' ? (
      <Wind size={11} />
    ) : element === 'Bosque' ? (
      <Leaf size={11} />
    ) : (
      <Mountain size={11} />
    );

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-display font-bold uppercase tracking-wider border bg-gradient-to-b shadow-[0_2px_0_rgba(2,6,23,0.75)] ${styles}`}
      title={`Afinidad: ${element}`}
    >
      {icon}
      {!compact && <span>{element}</span>}
    </span>
  );
};
