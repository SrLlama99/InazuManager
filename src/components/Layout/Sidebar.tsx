import React from 'react';
import {
  Binoculars,
  Building2,
  Calendar,
  ChevronRight,
  Dumbbell,
  Globe,
  Landmark,
  LayoutDashboard,
  PlayCircle,
  ShoppingBag,
  Sliders,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { ActiveTab } from '../../types/game';
import { useGame } from '../../store/GameContext';
import { TeamBadge } from './TeamBadge';
import { CountryFlag } from './CountryFlag';
import { formatMoney } from '../../engine/utils';
import { CAREER_START_DATE, formatShortDate } from '../../engine/calendarEngine';

interface NavItem {
  id: ActiveTab;
  label: string;
  icon: React.ReactNode;
  badge?: string | number;
  highlight?: boolean;
}

export const Sidebar: React.FC = () => {
  const {
    career,
    isNationalOnly,
    managedNationalTeam,
    activeTab,
    setActiveTab,
    userTeam,
    nextUserFixture,
    pendingIncomingOffers,
  } = useGame();

  const unreadCount = career.inbox.filter((m) => !m.read).length;

  const navItems: NavItem[] = isNationalOnly
    ? [
        {
          id: 'dashboard',
          label: 'Panel Seleccionador',
          icon: <LayoutDashboard size={17} />,
          badge: unreadCount > 0 ? unreadCount : undefined,
        },
        {
          id: 'competitions',
          label: 'Selecciones y FFI',
          icon: <Globe size={17} />,
          badge: 'FFI',
          highlight: true,
        },
        { id: 'calendar', label: 'Calendario', icon: <Calendar size={17} /> },
      ]
    : [
        {
          id: 'dashboard',
          label: 'Panel Principal',
          icon: <LayoutDashboard size={17} />,
          badge: unreadCount > 0 ? unreadCount : undefined,
        },
        { id: 'squad', label: 'Plantilla', icon: <Users size={17} /> },
        { id: 'tactics', label: 'Táctica y 11', icon: <Sliders size={17} /> },
        {
          id: 'match',
          label: 'Día de Partido',
          icon: <PlayCircle size={17} />,
          badge: nextUserFixture
            ? nextUserFixture.isFriendly
              ? 'AMIS'
              : `J${nextUserFixture.round}`
            : undefined,
          highlight: Boolean(nextUserFixture),
        },
        { id: 'competitions', label: 'Clasificación', icon: <Trophy size={17} /> },
        { id: 'calendar', label: 'Calendario', icon: <Calendar size={17} /> },
        {
          id: 'training',
          label: 'Entrenamiento',
          icon: <Dumbbell size={17} />,
          badge:
            career.autoTraining !== false
              ? 'AUTO'
              : career.lastTrainedDate !== (career.currentDate || '2026-07-01')
              ? 'HOY'
              : undefined,
        },
        {
          id: 'scouting',
          label: 'Ojeo y Ojeadores',
          icon: <Binoculars size={17} />,
          badge: (career.activeScouting || []).length > 0 ? (career.activeScouting || []).length : undefined,
        },
        {
          id: 'transfers',
          label: 'Fichajes',
          icon: <ShoppingBag size={17} />,
          badge: pendingIncomingOffers.length > 0 ? `${pendingIncomingOffers.length}!` : undefined,
          highlight: pendingIncomingOffers.length > 0,
        },
        {
          id: 'facilities',
          label: 'Instalaciones',
          icon: <Building2 size={17} />,
          badge: career.facilities ? `Nv.${career.facilities.stadium.level}` : undefined,
        },
        {
          id: 'board',
          label: 'Directiva',
          icon: <Landmark size={17} />,
          badge: `${career.board?.confidence ?? 72}%`,
        },
      ];

  return (
    <aside className="w-66 bg-gradient-to-b from-[#0b2254] via-[#07173b] to-[#040e26] border-r-2 border-[#2b6cb0] flex flex-col shrink-0 select-none shadow-[4px_0_24px_rgba(0,0,0,0.5)] relative z-20">
      {/* 3DS Cartridge Brand Header */}
      <div className="px-4 py-3.5 bg-gradient-to-r from-[#10327a] via-[#1d4ed8] to-[#0c2761] border-b-2 border-[#38bdf8] flex items-center gap-3 relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-3 n3ds-stripe-gold opacity-90" />
        <div className="w-10 h-10 rounded-lg bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 border-2 border-yellow-100 flex items-center justify-center shadow-[0_3px_0_#451a03]">
          <Zap size={22} className="text-slate-950 fill-slate-950" />
        </div>
        <div>
          <div className="text-base font-display font-black italic tracking-wider text-yellow-300 n3ds-text-shadow leading-none">
            INAZUMANAGER
          </div>
          <div className="text-[9px] font-pixel text-sky-200 mt-1 tracking-tight">
            FÚTBOL FRONTIER
          </div>
        </div>
      </div>

      {/* Active Club / National Team Cartridge Card */}
      {isNationalOnly && managedNationalTeam ? (
        <div className="p-3 m-3 rounded-xl n3ds-panel-gold flex items-center gap-3">
          <CountryFlag
            code={managedNationalTeam.flag}
            size="lg"
            primaryColor={managedNationalTeam.primaryColor}
            secondaryColor={managedNationalTeam.secondaryColor}
          />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-display font-bold text-white truncate n3ds-text-shadow">
              {managedNationalTeam.name}
            </div>
            <div className="text-[11px] text-sky-200/80 truncate">
              {career.managerName} · {managedNationalTeam.country}
            </div>
            <div className="inline-block mt-1 px-2 py-0.5 rounded bg-[#040d22] border border-sky-400/60 text-[10px] font-display font-bold text-sky-300 uppercase">
              SELECCIONADOR · OVR {managedNationalTeam.rating}
            </div>
          </div>
        </div>
      ) : (
        <div className="m-3 space-y-2">
          <div className="p-3 rounded-xl n3ds-panel-gold flex items-center gap-3">
            <TeamBadge team={userTeam} size="md" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-display font-bold text-white truncate n3ds-text-shadow">
                {userTeam.name}
              </div>
              <div className="text-[11px] text-sky-200/80 truncate">{career.managerName}</div>
              <div className="inline-block mt-1 px-2 py-0.5 rounded bg-[#040d22] border border-amber-400/60 text-[11px] font-display font-bold text-yellow-300">
                ⚡ {formatMoney(userTeam.budget, career.database.rules.currencySymbol)}
              </div>
            </div>
          </div>

          {managedNationalTeam && (
            <button
              onClick={() => setActiveTab('competitions')}
              className="w-full px-3 py-2 rounded-xl bg-[#04102b] hover:bg-[#0d2459] border border-sky-400/60 flex items-center justify-between gap-2 text-left transition cursor-pointer"
              title="Ir a Competiciones de Selecciones (FFI)"
            >
              <div className="flex items-center gap-2 min-w-0">
                <CountryFlag
                  code={managedNationalTeam.flag}
                  size="xs"
                  primaryColor={managedNationalTeam.primaryColor}
                  secondaryColor={managedNationalTeam.secondaryColor}
                />
                <div className="min-w-0">
                  <div className="text-[9px] font-pixel text-sky-300 uppercase">SELECCIÓN</div>
                  <div className="text-xs font-display font-black text-white truncate">
                    {managedNationalTeam.name}
                  </div>
                </div>
              </div>
              <Globe size={14} className="text-yellow-300 shrink-0" />
            </button>
          )}
        </div>
      )}

      {/* Touch-Screen Style Command Menu */}
      <nav className="flex-1 px-3 py-1 space-y-1.5 overflow-y-auto">
        <div className="px-2 py-0.5 text-[9px] font-pixel uppercase text-sky-400/80">
          {isNationalOnly ? 'MENU SELECCIONADOR' : 'MENU CLUB'}
        </div>
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-display font-bold uppercase tracking-wide border-2 transition-all cursor-pointer ${
                active
                  ? 'bg-gradient-to-r from-sky-400 via-blue-500 to-blue-700 text-white border-yellow-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.5),0_3px_0_#020817]'
                  : item.highlight
                  ? 'bg-gradient-to-r from-amber-500/20 to-orange-600/20 text-yellow-200 border-amber-400/60 hover:border-yellow-300 shadow-[0_2px_0_#020817]'
                  : 'bg-[#0b1f4c]/90 text-sky-100/85 border-[#1e40af] hover:border-sky-400 hover:bg-[#123070] shadow-[0_2px_0_#020817]'
              }`}
            >
              <span className="flex items-center gap-2">
                {active && <ChevronRight size={14} className="text-yellow-300 -ml-1 animate-pulse" />}
                {item.icon}
                <span>{item.label}</span>
              </span>
              {item.badge !== undefined && (
                <span
                  className={`text-[9px] font-pixel px-1.5 py-0.5 rounded border ${
                    active
                      ? 'bg-yellow-300 text-slate-950 border-white'
                      : item.highlight
                      ? 'bg-amber-400 text-slate-950 border-yellow-100'
                      : 'bg-sky-500/30 text-sky-100 border-sky-300/60'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Console Bottom Status Strip */}
      <div className="px-3 py-2.5 bg-[#040d22] border-t-2 border-[#1e40af] text-[10px] font-display font-bold text-sky-300 flex items-center justify-between">
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#4ade80] animate-led" />
          {formatShortDate(career.currentDate || CAREER_START_DATE, career.deadlineHour)}
        </span>
      </div>
    </aside>
  );
};
