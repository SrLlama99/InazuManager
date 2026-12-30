import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Handshake, Home, Plane, X } from 'lucide-react';
import { useGame } from '../../store/GameContext';
import {
  addDays,
  CAREER_START_DATE,
  diffDays,
  formatShortDate,
  formatSpanishDate,
  isDeadlineDate,
  isSeasonEndDate,
  parseIsoDate,
  toIsoDate,
} from '../../engine/calendarEngine';
import { calculateTeamOverall, clamp } from '../../engine/utils';
import { TeamBadge } from '../Layout/TeamBadge';

export const ProposeFriendlyModal: React.FC = () => {
  const {
    career,
    userTeam,
    friendlyModalDraft,
    closeProposeFriendlyModal,
    proposeFriendlyMatch,
  } = useGame();

  const curDate = career.currentDate || CAREER_START_DATE;
  const seasonEndYear = (career.seasonStartYear || 2026) + 1;
  const maxDateIso = toIsoDate(seasonEndYear, 6, 29);

  const rivals = useMemo(
    () =>
      career.database.teams
        .filter((t) => t.id !== userTeam.id)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [career.database.teams, userTeam.id]
  );

  // Compute next 6 valid free dates for the user's club
  const suggestedFreeDates = useMemo(() => {
    const dates: string[] = [];
    let probe = curDate;
    for (let i = 0; i < 60 && dates.length < 6; i++) {
      if (probe > maxDateIso) break;
      if (!isDeadlineDate(probe) && !isSeasonEndDate(probe)) {
        const busy = career.fixtures.some(
          (f) =>
            f.date &&
            (f.homeTeamId === userTeam.id || f.awayTeamId === userTeam.id) &&
            Math.abs(diffDays(f.date, probe)) <= 1
        );
        if (!busy) dates.push(probe);
      }
      probe = addDays(probe, 1);
    }
    return dates;
  }, [curDate, maxDateIso, career.fixtures, userTeam.id]);

  const [selectedOpponentId, setSelectedOpponentId] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>(curDate);
  const [atHome, setAtHome] = useState<boolean>(true);

  useEffect(() => {
    if (!friendlyModalDraft) return;
    setSelectedOpponentId(friendlyModalDraft.opponentTeamId || rivals[0]?.id || '');
    setSelectedDate(friendlyModalDraft.dateIso || suggestedFreeDates[0] || curDate);
    setAtHome(true);
  }, [friendlyModalDraft, rivals, suggestedFreeDates, curDate]);

  if (!friendlyModalDraft) return null;

  const isTeamBusyOnDate = (teamId: string, dateIso: string): boolean => {
    return career.fixtures.some(
      (f) =>
        f.date &&
        (f.homeTeamId === teamId || f.awayTeamId === teamId) &&
        Math.abs(diffDays(f.date, dateIso)) <= 1
    );
  };

  const userBusy = isTeamBusyOnDate(userTeam.id, selectedDate);
  const selectedOpp = rivals.find((t) => t.id === selectedOpponentId) || null;
  const oppBusy = selectedOpp ? isTeamBusyOnDate(selectedOpp.id, selectedDate) : false;
  const reservedDay = isDeadlineDate(selectedDate) || isSeasonEndDate(selectedDate);

  const estimatedAcceptPct = (() => {
    if (!selectedOpp || oppBusy || userBusy || reservedDay) return 0;
    const { month } = parseIsoDate(selectedDate);
    const isPreseason = month === 7 || month === 8;
    const repGap = selectedOpp.reputation - userTeam.reputation;
    return Math.round(
      clamp(
        0.84 + (isPreseason ? 0.12 : 0) + (!atHome ? 0.08 : -0.04) - Math.max(0, repGap) * 0.006,
        0.48,
        0.97
      ) * 100
    );
  })();

  const handlePropose = () => {
    if (!selectedOpp) return;
    const ok = proposeFriendlyMatch(selectedOpp.id, selectedDate, atHome);
    if (ok) closeProposeFriendlyModal();
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-[#020817]/85 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={closeProposeFriendlyModal}
    >
      <div
        className="w-full max-w-3xl rounded-2xl n3ds-panel-gold overflow-hidden max-h-[88vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 n3ds-header-bar flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Handshake size={20} className="text-yellow-300" />
            <div>
              <h3 className="text-base font-display font-black uppercase text-white n3ds-text-shadow">
                Proponer Partido Amistoso
              </h3>
              <p className="text-[11px] text-sky-200">
                Elige rival, fecha libre y sede. Los amistosos permiten probar tácticas sin afectar a la liga ni a la directiva.
              </p>
            </div>
          </div>
          <button
            onClick={closeProposeFriendlyModal}
            className="p-1.5 rounded-lg n3ds-btn n3ds-btn-steel cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 bg-[#07173b] overflow-y-auto space-y-5 text-xs">
          {/* 1. Date Selection */}
          <div className="space-y-2">
            <label className="block text-[10px] font-pixel uppercase text-yellow-300">
              1. FECHA DEL AMISTOSO
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-2 bg-[#040d22] border-2 border-[#2563eb] rounded-xl px-3 py-1.5">
                <Calendar size={14} className="text-sky-300" />
                <input
                  type="date"
                  min={curDate}
                  max={maxDateIso}
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="bg-transparent text-white text-xs font-bold outline-none cursor-pointer"
                />
              </div>
              <span className="text-sky-200 font-semibold">
                {formatSpanishDate(selectedDate, true)}
              </span>
            </div>

            {suggestedFreeDates.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[10px] text-sky-300 font-bold uppercase mr-1">Fechas libres cercanas:</span>
                {suggestedFreeDates.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setSelectedDate(d)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition ${
                      selectedDate === d
                        ? 'bg-yellow-400 text-slate-950 border-white'
                        : 'bg-[#040d22] text-sky-200 border-sky-800 hover:border-sky-400'
                    }`}
                  >
                    {formatShortDate(d)}
                  </button>
                ))}
              </div>
            )}

            {(userBusy || reservedDay) && (
              <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-400/50 text-amber-200 text-[11px]">
                {reservedDay
                  ? '⚠️ Esta fecha está reservada (cierre de mercado o fin de temporada). Elige otro día.'
                  : '⚠️ Tu equipo ya tiene un partido ese día o a menos de 1 día de distancia. Elige otra fecha libre.'}
              </div>
            )}
          </div>

          {/* 2. Venue Selection */}
          <div className="space-y-2">
            <label className="block text-[10px] font-pixel uppercase text-yellow-300">
              2. SEDE DEL ENCUENTRO
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setAtHome(true)}
                className={`p-3 rounded-xl border-2 text-left transition cursor-pointer flex items-center gap-3 ${
                  atHome ? 'n3ds-panel-gold' : 'bg-[#040d22] border-sky-900 hover:border-sky-400'
                }`}
              >
                <div className="p-2 rounded-lg bg-[#05122f] border border-sky-800 text-yellow-300">
                  <Home size={16} />
                </div>
                <div>
                  <div className="font-display font-black uppercase text-white">En Casa ({userTeam.stadium})</div>
                  <div className="text-[10px] text-emerald-300">
                    Genera ingresos por taquilla de tu estadio
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setAtHome(false)}
                className={`p-3 rounded-xl border-2 text-left transition cursor-pointer flex items-center gap-3 ${
                  !atHome ? 'n3ds-panel-gold' : 'bg-[#040d22] border-sky-900 hover:border-sky-400'
                }`}
              >
                <div className="p-2 rounded-lg bg-[#05122f] border border-sky-800 text-sky-300">
                  <Plane size={16} />
                </div>
                <div>
                  <div className="font-display font-black uppercase text-white">
                    Visitante ({selectedOpp?.stadium || 'Estadio rival'})
                  </div>
                  <div className="text-[10px] text-sky-300">
                    Mayor probabilidad de que el rival acepte (+8%)
                  </div>
                </div>
              </button>
            </div>
          </div>

          {/* 3. Rival Club Selection */}
          <div className="space-y-2">
            <label className="block text-[10px] font-pixel uppercase text-yellow-300">
              3. ELIGE EL EQUIPO RIVAL ({rivals.length} clubes)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[250px] overflow-y-auto pr-1">
              {rivals.map((t) => {
                const active = selectedOpponentId === t.id;
                const busy = isTeamBusyOnDate(t.id, selectedDate);
                const ovr = calculateTeamOverall(t, career.database.players).overall;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedOpponentId(t.id)}
                    className={`p-2.5 rounded-xl border-2 text-left transition cursor-pointer flex items-center justify-between gap-2.5 ${
                      active
                        ? 'bg-blue-600/30 border-yellow-400'
                        : 'bg-[#040d22] border-sky-900 hover:border-sky-400'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <TeamBadge team={t} size="sm" />
                      <div className="min-w-0">
                        <div className="font-display font-black text-white truncate">{t.name}</div>
                        <div className="text-[10px] text-sky-300 truncate">
                          {t.city} · OVR {ovr}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase shrink-0 border ${
                        busy
                          ? 'bg-rose-500/20 border-rose-400/60 text-rose-200'
                          : 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                      }`}
                    >
                      {busy ? 'Ocupado' : 'Libre'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Footer Summary & Action */}
          <div className="pt-3 border-t border-sky-900 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-sky-200">
              {selectedOpp && !userBusy && !oppBusy && !reservedDay ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-300 font-semibold">
                  <CheckCircle2 size={14} /> Probabilidad estimada de aceptación:{' '}
                  <strong className="text-yellow-300">{estimatedAcceptPct}%</strong>
                </span>
              ) : (
                <span className="text-amber-300">Selecciona una fecha y rival disponibles.</span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={closeProposeFriendlyModal}
                className="px-4 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-steel cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handlePropose}
                disabled={!selectedOpp || userBusy || oppBusy || reservedDay}
                className="flex items-center gap-1.5 px-5 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-gold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <Handshake size={14} />
                Enviar Invitación
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
