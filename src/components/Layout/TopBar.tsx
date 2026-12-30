import React from 'react';
import {
  Briefcase,
  Calendar,
  Clock,
  FastForward,
  Flame,
  FolderPlus,
  Home,
  Mic,
  Monitor,
  Play,
  Save,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useGame } from '../../store/GameContext';
import { exportJsonFile } from '../../engine/storage';
import {
  CAREER_START_DATE,
  formatSpanishDate,
  getSeasonLabel,
  isSeasonEndDate,
} from '../../engine/calendarEngine';
import { GlobalSearchBar } from './GlobalSearchBar';

interface TopBarProps {
  lcdFilter: boolean;
  onToggleLcd: () => void;
  sfxEnabled: boolean;
  onToggleSfx: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  lcdFilter,
  onToggleLcd,
  sfxEnabled,
  onToggleSfx,
}) => {
  const {
    career,
    todaysUserFixture,
    transferWindowStatus,
    pendingPressConferences,
    openPressConferenceModal,
    pendingJobOffers,
    setShowJobOffersModal,
    setActiveTab,
    setActiveFixtureId,
    setShowNewCareerModal,
    advanceOneStep,
    advanceToNextEvent,
    quickSimulateCurrentRound,
    returnToTitle,
    notify,
  } = useGame();

  const curDate = career.currentDate || CAREER_START_DATE;
  const seasonLabel = getSeasonLabel(career.seasonStartYear || 2026);
  const isDeadline = transferWindowStatus.isDeadlineDay;
  const isJune30 = isSeasonEndDate(curDate);
  const hourStr =
    career.deadlineHour !== null && career.deadlineHour !== undefined
      ? `${String(career.deadlineHour).padStart(2, '0')}:00`
      : null;

  const handleExportSave = async () => {
    const res = await exportJsonFile(
      `partida_${career.saveName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.json`,
      career
    );
    notify(res.message, res.ok ? 'success' : 'info');
  };

  return (
    <header
      className={`h-16 px-4 lg:px-5 flex items-center justify-between shrink-0 relative z-20 ${
        isDeadline
          ? 'bg-gradient-to-r from-[#7f1d1d] via-[#b45309] to-[#7f1d1d] border-b-2 border-yellow-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.4)]'
          : 'n3ds-header-bar'
      }`}
    >
      {/* Left: Real Date + Season + Transfer Window Pill */}
      <div className="flex items-center gap-2.5 min-w-0 shrink">
        <div className="hidden 2xl:flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#040e26]/90 border border-sky-400/50 shadow-inner">
          <span className="font-pixel text-[8px] text-yellow-300">{seasonLabel}</span>
        </div>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1.5 text-xs lg:text-sm font-display font-black uppercase tracking-wide text-white n3ds-text-shadow truncate">
              {isDeadline ? (
                <Flame size={16} className="text-yellow-300 animate-pulse shrink-0" />
              ) : (
                <Calendar size={15} className="text-yellow-300 shrink-0" />
              )}
              {formatSpanishDate(curDate, true)}
              {hourStr && (
                <span className="ml-1 px-2 py-0.5 rounded bg-[#040d22] border border-yellow-300 font-pixel text-[10px] text-yellow-300">
                  {hourStr} · QUEDAN {transferWindowStatus.hoursRemaining}H
                </span>
              )}
            </span>

            <span
              className={`hidden xl:inline-block text-[10px] font-display font-bold uppercase px-2 py-0.5 rounded border ${
                isDeadline
                  ? 'bg-yellow-300 text-slate-950 border-white animate-pulse font-black'
                  : transferWindowStatus.isOpen
                  ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/60'
                  : 'bg-[#040d22]/80 text-sky-300 border-sky-500/40'
              }`}
            >
              {isDeadline
                ? '🔥 ÚLTIMAS 24H MERCADO'
                : transferWindowStatus.isOpen
                ? `${transferWindowStatus.windowType === 'summer' ? '☀️ Verano' : '❄️ Invierno'} (${transferWindowStatus.daysUntilClose}d)`
                : '🔒 Mercado Cerrado'}
            </span>
          </div>

          <p className="text-[11px] text-sky-100/85 font-medium truncate">
            {career.saveName} · Temp. {seasonLabel} · Jornada {career.currentRound}
            {todaysUserFixture && (
              <span className="ml-2 text-yellow-300 font-bold">
                {todaysUserFixture.isFriendly
                  ? '🤝 ¡HOY HAY AMISTOSO!'
                  : todaysUserFixture.isCup
                  ? `🏆 ¡HOY HAY COPA (${todaysUserFixture.cupStage || 'ELIMINATORIA'})!`
                  : '⚡ ¡HOY HAY PARTIDO OFICIAL!'}
              </span>
            )}
          </p>
        </div>
      </div>

      {/* Center: Global Omni-Search across entire Database */}
      <GlobalSearchBar />

      {/* Right: Controls & Time Progression */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={returnToTitle}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] n3ds-btn n3ds-btn-steel cursor-pointer"
          title="Guardar y volver a la Pantalla Inicial"
        >
          <Home size={14} />
          <span className="hidden xl:inline">Inicio</span>
        </button>

        <button
          onClick={() => openPressConferenceModal()}
          className={`relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] n3ds-btn cursor-pointer ${
            pendingPressConferences.length > 0 ? 'n3ds-btn-gold' : 'n3ds-btn-steel'
          }`}
          title="Sala de Prensa (Ruedas de prensa pendientes e historial)"
        >
          <Mic size={14} />
          <span className="hidden 2xl:inline">Prensa</span>
          {pendingPressConferences.length > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-rose-600 text-white font-pixel text-[8px] border border-white animate-pulse">
              {pendingPressConferences.length}
            </span>
          )}
        </button>

        {pendingJobOffers.length > 0 && (
          <button
            onClick={() => setShowJobOffersModal(true)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] n3ds-btn n3ds-btn-green cursor-pointer animate-pulse"
            title="Ofertas de banquillo de clubes y selecciones"
          >
            <Briefcase size={14} />
            <span className="hidden 2xl:inline">Ofertas</span>
            <span className="px-1.5 py-0.2 rounded-full bg-yellow-300 text-slate-950 font-pixel text-[8px] border border-slate-900">
              {pendingJobOffers.length}
            </span>
          </button>
        )}

        <button
          onClick={onToggleSfx}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] n3ds-btn cursor-pointer ${
            sfxEnabled ? 'n3ds-btn-blue' : 'n3ds-btn-steel opacity-75'
          }`}
          title="Activar / Silenciar sonidos 3DS"
        >
          {sfxEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
        </button>

        <button
          onClick={onToggleLcd}
          className={`hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] n3ds-btn cursor-pointer ${
            lcdFilter ? 'n3ds-btn-blue' : 'n3ds-btn-steel opacity-80'
          }`}
          title="Activar / Desactivar efecto pantalla retro 3DS LCD"
        >
          <Monitor size={14} />
        </button>

        <button
          onClick={() => setShowNewCareerModal(true)}
          className="hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] n3ds-btn n3ds-btn-steel cursor-pointer"
          title="Nueva Carrera"
        >
          <FolderPlus size={14} />
        </button>

        <button
          onClick={handleExportSave}
          className="hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] n3ds-btn n3ds-btn-steel cursor-pointer"
          title="Exportar partida a JSON"
        >
          <Save size={14} />
        </button>

        {/* PRIMARY PROGRESSION BUTTONS */}
        {todaysUserFixture ? (
          <>
            <button
              onClick={quickSimulateCurrentRound}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] n3ds-btn n3ds-btn-blue cursor-pointer"
              title="Simulación rápida del partido de hoy"
            >
              <FastForward size={14} />
              <span>Simular</span>
            </button>

            <button
              onClick={() => {
                setActiveFixtureId(todaysUserFixture.id);
                setActiveTab('match');
              }}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs n3ds-btn n3ds-btn-gold cursor-pointer"
            >
              <Play size={14} className="fill-slate-950" />
              ¡Jugar Partido!
            </button>
          </>
        ) : isDeadline ? (
          <button
            onClick={advanceOneStep}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-gold cursor-pointer"
            title="En las últimas 24 horas del mercado el tiempo pasa de 1 hora en 1 hora"
          >
            <Clock size={15} />
            Avanzar +1 Hora ({transferWindowStatus.hoursRemaining}h rest.)
          </button>
        ) : isJune30 ? (
          <button
            onClick={advanceOneStep}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-green cursor-pointer"
          >
            <Sparkles size={15} />
            Cerrar Temp. → 1 Jul
          </button>
        ) : (
          <>
            <button
              onClick={advanceOneStep}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs n3ds-btn n3ds-btn-blue cursor-pointer"
              title="Avanzar 1 día en el calendario"
            >
              <SkipForward size={14} />
              <span>+1 Día</span>
            </button>
            <button
              onClick={advanceToNextEvent}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs n3ds-btn n3ds-btn-gold cursor-pointer"
              title="Avanzar automáticamente hasta el próximo partido, apertura/cierre de mercado o fin de temporada"
            >
              <Play size={14} className="fill-slate-950" />
              Continuar
            </button>
          </>
        )}
      </div>
    </header>
  );
};
