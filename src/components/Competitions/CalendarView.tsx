import React, { useMemo, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Flame, Handshake, List, Play, Plus, X } from 'lucide-react';
import { useGame } from '../../store/GameContext';
import { TeamBadge } from '../Layout/TeamBadge';
import { CountryFlag } from '../Layout/CountryFlag';
import {
  CAREER_START_DATE,
  formatMonthYear,
  formatShortDate,
  getDayOfWeek,
  getDaysInMonth,
  getSeasonLabel,
  isDeadlineDate,
  isSeasonEndDate,
  parseIsoDate,
  toIsoDate,
} from '../../engine/calendarEngine';

const DAY_HEADERS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export const CalendarView: React.FC = () => {
  const {
    career,
    isNationalOnly,
    managedNationalTeam,
    userTeam,
    setActiveFixtureId,
    setActiveTab,
    openProposeFriendlyModal,
    cancelFriendlyMatch,
    openConfirmDialog,
  } = useGame();
  const curDate = career.currentDate || CAREER_START_DATE;
  const curParsed = parseIsoDate(curDate);

  const [viewMode, setViewMode] = useState<'month' | 'rounds'>('month');
  const [viewYear, setViewYear] = useState(curParsed.year);
  const [viewMonth, setViewMonth] = useState(curParsed.month);

  const officialFixtures = useMemo(
    () => career.fixtures.filter((f) => !f.isFriendly && !f.isCup),
    [career.fixtures]
  );
  const maxRound = Math.max(1, ...officialFixtures.map((f) => f.round));
  const [viewRound, setViewRound] = useState(career.currentRound);
  const [expandedFixId, setExpandedFixId] = useState<string | null>(null);

  const roundFixtures = useMemo(
    () => officialFixtures.filter((f) => f.round === viewRound),
    [officialFixtures, viewRound]
  );

  const changeMonth = (delta: number) => {
    let m = viewMonth + delta;
    let y = viewYear;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    setViewMonth(m);
    setViewYear(y);
  };

  // Build monthly grid cells (Monday-first)
  const monthCells = useMemo(() => {
    const firstIso = toIsoDate(viewYear, viewMonth, 1);
    const firstDow = getDayOfWeek(firstIso); // 0=Sun..6=Sat
    const leadingBlanks = firstDow === 0 ? 6 : firstDow - 1;
    const totalDays = getDaysInMonth(viewYear, viewMonth);

    const cells: Array<{ iso: string | null; day: number | null }> = [];
    for (let i = 0; i < leadingBlanks; i++) cells.push({ iso: null, day: null });
    for (let d = 1; d <= totalDays; d++) {
      cells.push({ iso: toIsoDate(viewYear, viewMonth, d), day: d });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const userFixtureByDate = useMemo(() => {
    const map = new Map<string, (typeof career.fixtures)[number]>();
    if (isNationalOnly) return map;
    for (const f of career.fixtures) {
      if (f.date && (f.homeTeamId === userTeam.id || f.awayTeamId === userTeam.id)) {
        map.set(f.date, f);
      }
    }
    return map;
  }, [career.fixtures, userTeam.id, isNationalOnly]);

  const intlMatchByDate = useMemo(() => {
    const map = new Map<string, NonNullable<typeof career.international>['competitions'][number]['matches'][number]>();
    if (!managedNationalTeam || !career.international) return map;
    for (const c of career.international.competitions) {
      for (const m of c.matches) {
        if (m.homeTeamId === managedNationalTeam.id || m.awayTeamId === managedNationalTeam.id) {
          map.set(m.date, m);
        }
      }
    }
    return map;
  }, [career.international, managedNationalTeam]);

  const continentalMatchByDate = useMemo(() => {
    const map = new Map<
      string,
      {
        match: NonNullable<typeof career.continental>['competitions'][number]['matches'][number];
        tier: 'champions' | 'europa' | 'conference';
        shortComp: string;
      }
    >();
    if (isNationalOnly || !career.continental) return map;
    for (const c of career.continental.competitions) {
      for (const m of c.matches) {
        if (m.homeClubId === userTeam.id || m.awayClubId === userTeam.id) {
          map.set(m.date, { match: m, tier: c.tier, shortComp: c.shortName });
        }
      }
    }
    return map;
  }, [career.continental, userTeam.id, isNationalOnly]);

  return (
    <div className="p-6 max-w-[1450px] mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-display font-black uppercase text-white n3ds-text-shadow flex items-center gap-2">
            <Calendar size={22} className="text-yellow-300" />
            Calendario Temporada {getSeasonLabel(career.seasonStartYear || 2026)}
          </h2>
          <p className="text-xs text-sky-200">
            Temporada del <strong>1 de Julio</strong> al <strong>30 de Junio</strong> · Mercado Verano (1 Jul – 31 Ago) · Mercado Invierno (1 Ene – 31 Ene).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isNationalOnly && (
            <button
              onClick={() => openProposeFriendlyModal()}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-green cursor-pointer"
            >
              <Handshake size={14} /> Proponer Amistoso
            </button>
          )}
          <button
            onClick={() => setViewMode('month')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs n3ds-btn cursor-pointer ${
              viewMode === 'month' ? 'n3ds-btn-gold' : 'n3ds-btn-steel'
            }`}
          >
            <Calendar size={14} /> Vista Mensual
          </button>
          <button
            onClick={() => setViewMode('rounds')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs n3ds-btn cursor-pointer ${
              viewMode === 'rounds' ? 'n3ds-btn-gold' : 'n3ds-btn-steel'
            }`}
          >
            <List size={14} /> Por Jornadas
          </button>
        </div>
      </div>

      {/* MONTHLY REAL CALENDAR VIEW */}
      {viewMode === 'month' && (
        <div className="rounded-xl n3ds-panel overflow-hidden">
          <div className="px-5 py-3 n3ds-header-bar flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                onClick={() => changeMonth(-1)}
                className="p-2 rounded-lg n3ds-btn n3ds-btn-steel cursor-pointer"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="px-4 font-display font-black uppercase text-base text-yellow-300 min-w-[190px] text-center">
                {formatMonthYear(viewYear, viewMonth)}
              </span>
              <button
                onClick={() => changeMonth(1)}
                className="p-2 rounded-lg n3ds-btn n3ds-btn-steel cursor-pointer"
              >
                <ChevronRight size={16} />
              </button>
              <button
                onClick={() => {
                  setViewYear(curParsed.year);
                  setViewMonth(curParsed.month);
                }}
                className="ml-2 px-3 py-1.5 rounded-lg text-[11px] n3ds-btn n3ds-btn-blue cursor-pointer"
              >
                Hoy ({formatShortDate(curDate)})
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-sky-100">
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-emerald-500/35 border border-emerald-400" /> Mercado Abierto
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-rose-500/45 border border-yellow-300" /> Últimas 24h
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-yellow-400 border border-white" /> Hoy
              </span>
            </div>
          </div>

          <div className="p-4 bg-[#05122e]">
            <div className="grid grid-cols-7 gap-2 mb-2">
              {DAY_HEADERS.map((d) => (
                <div key={d} className="text-center font-pixel text-[9px] uppercase text-sky-300 py-1">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-2">
              {monthCells.map((cell, idx) => {
                if (!cell.iso || !cell.day) {
                  return <div key={idx} className="h-24 rounded-lg bg-[#040d22]/40 border border-[#102554]/50" />;
                }

                const isToday = cell.iso === curDate;
                const { month, day } = parseIsoDate(cell.iso);
                const isWindowDay = month === 7 || month === 8 || month === 1;
                const isDeadline = isDeadlineDate(cell.iso);
                const isSeasonEnd = isSeasonEndDate(cell.iso);
                const isWindowStart = (month === 7 || month === 1) && day === 1;
                const fix = userFixtureByDate.get(cell.iso);
                const intlMatch = intlMatchByDate.get(cell.iso);
                const contEntry = continentalMatchByDate.get(cell.iso);
                const contOpp = contEntry
                  ? career.database.teams.find(
                      (t) =>
                        t.id ===
                        (contEntry.match.homeClubId === userTeam.id
                          ? contEntry.match.awayClubId
                          : contEntry.match.homeClubId)
                    )
                  : null;
                const intlOpp =
                  intlMatch && managedNationalTeam
                    ? career.international?.teams.find(
                        (t) =>
                          t.id ===
                          (intlMatch.homeTeamId === managedNationalTeam.id
                            ? intlMatch.awayTeamId
                            : intlMatch.homeTeamId)
                      )
                    : null;
                const opp = fix
                  ? career.database.teams.find(
                      (t) => t.id === (fix.homeTeamId === userTeam.id ? fix.awayTeamId : fix.homeTeamId)
                    )
                  : null;
                const isHome = fix?.homeTeamId === userTeam.id;

                return (
                  <div
                    key={cell.iso}
                    className={`h-24 rounded-xl p-2 border-2 flex flex-col justify-between transition relative overflow-hidden ${
                      isToday
                        ? 'bg-blue-600/35 border-yellow-300 ring-2 ring-yellow-300/50 shadow-[0_0_16px_rgba(250,204,21,0.25)]'
                        : isDeadline
                        ? 'bg-rose-950/60 border-amber-400'
                        : isSeasonEnd
                        ? 'bg-purple-950/60 border-purple-400'
                        : isWindowDay
                        ? 'bg-emerald-950/35 border-emerald-500/40'
                        : 'bg-[#08193e] border-[#1b3a7a]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`font-pixel text-[10px] ${
                          isToday ? 'text-yellow-300' : 'text-sky-200'
                        }`}
                      >
                        {cell.day}
                      </span>
                      {isToday && (
                        <span className="text-[8px] font-pixel px-1 py-0.5 rounded bg-yellow-300 text-slate-950">
                          HOY
                        </span>
                      )}
                      {!isToday && isDeadline && (
                        <span className="text-[8px] font-pixel text-yellow-300 flex items-center gap-0.5">
                          <Flame size={10} /> 24H
                        </span>
                      )}
                      {!isToday && isSeasonEnd && (
                        <span className="text-[8px] font-pixel text-purple-200">FIN</span>
                      )}
                      {!isToday && isWindowStart && (
                        <span className="text-[8px] font-pixel text-emerald-300">
                          {month === 7 ? 'VERANO' : 'INV.'}
                        </span>
                      )}
                    </div>

                    {fix && opp ? (
                      <div
                        className={`flex items-center justify-between gap-1 bg-[#040d22]/85 rounded-lg p-1 border ${
                          fix.isFriendly
                            ? 'border-cyan-400/75'
                            : fix.isCup
                            ? 'border-yellow-400'
                            : 'border-sky-400/50'
                        }`}
                      >
                        <div className="flex items-center gap-1 min-w-0">
                          <TeamBadge team={opp} size="xs" />
                          <div className="min-w-0 leading-tight">
                            <div className="text-[9px] font-bold text-white truncate">
                              {isHome ? 'vs' : '@'} {opp.shortName}
                            </div>
                            <div
                              className={`text-[8px] font-bold ${
                                fix.isFriendly
                                  ? 'text-cyan-300'
                                  : fix.isCup
                                  ? 'text-yellow-300'
                                  : 'text-sky-300'
                              }`}
                            >
                              {fix.isFriendly ? 'AMIS' : fix.isCup ? `🏆 ${fix.cupStage || 'COPA'}` : `J${fix.round}`}
                            </div>
                          </div>
                        </div>
                        {fix.played ? (
                          <span className="font-pixel text-[9px] text-yellow-300 shrink-0">
                            {fix.homeGoals}-{fix.awayGoals}
                          </span>
                        ) : isToday ? (
                          <button
                            onClick={() => {
                              setActiveFixtureId(fix.id);
                              setActiveTab('match');
                            }}
                            className="p-1 rounded bg-yellow-400 text-slate-950 cursor-pointer"
                            title="Jugar Partido"
                          >
                            <Play size={10} className="fill-slate-950" />
                          </button>
                        ) : fix.isFriendly ? (
                          <button
                            onClick={() => {
                              openConfirmDialog({
                                title: 'Cancelar Amistoso',
                                message: `¿Cancelar el amistoso frente a ${opp.name} del ${formatShortDate(cell.iso!)}?`,
                                confirmLabel: 'Sí, Cancelar',
                                variant: 'warning',
                                onConfirm: () => cancelFriendlyMatch(fix.id),
                              });
                            }}
                            className="p-0.5 rounded text-rose-300 hover:bg-rose-500/30 cursor-pointer"
                            title="Cancelar amistoso"
                          >
                            <X size={10} />
                          </button>
                        ) : null}
                      </div>
                    ) : contEntry && contOpp ? (
                      <button
                        onClick={() => setActiveTab('competitions')}
                        className={`flex items-center justify-between gap-1 rounded-lg p-1 border text-left cursor-pointer ${
                          contEntry.tier === 'champions'
                            ? 'bg-indigo-950/90 border-sky-400'
                            : 'bg-amber-950/80 border-orange-400'
                        }`}
                        title={`${contEntry.shortComp} (${contEntry.match.stage}) vs ${contOpp.name}`}
                      >
                        <div className="flex items-center gap-1 min-w-0">
                          <TeamBadge team={contOpp} size="xs" />
                          <div className="min-w-0 leading-tight">
                            <div className="text-[9px] font-bold text-white truncate">
                              vs {contOpp.shortName}
                            </div>
                            <div
                              className={`text-[8px] font-bold ${
                                contEntry.tier === 'champions'
                                  ? 'text-sky-300'
                                  : contEntry.tier === 'europa'
                                  ? 'text-amber-300'
                                  : 'text-emerald-300'
                              }`}
                            >
                              {contEntry.tier === 'champions' ? '★' : contEntry.tier === 'europa' ? '◆' : '●'}{' '}
                              {contEntry.shortComp}
                            </div>
                          </div>
                        </div>
                        {contEntry.match.played && (
                          <span className="font-pixel text-[9px] text-yellow-300 shrink-0">
                            {contEntry.match.homeGoals}-{contEntry.match.awayGoals}
                          </span>
                        )}
                      </button>
                    ) : intlMatch && intlOpp ? (
                      <button
                        onClick={() => setActiveTab('competitions')}
                        className="flex items-center justify-between gap-1 bg-indigo-950/90 rounded-lg p-1 border border-yellow-400/70 text-left cursor-pointer"
                        title={`Partido de selección (${intlMatch.stage}) vs ${intlOpp.name}`}
                      >
                        <div className="flex items-center gap-1 min-w-0">
                          <CountryFlag
                            code={intlOpp.flag}
                            size="xs"
                            primaryColor={intlOpp.primaryColor}
                            secondaryColor={intlOpp.secondaryColor}
                          />
                          <div className="min-w-0 leading-tight">
                            <div className="text-[9px] font-bold text-white truncate">
                              vs {intlOpp.shortName}
                            </div>
                            <div className="text-[8px] font-bold text-yellow-300">FFI</div>
                          </div>
                        </div>
                        {intlMatch.played && (
                          <span className="font-pixel text-[9px] text-yellow-300 shrink-0">
                            {intlMatch.homeGoals}-{intlMatch.awayGoals}
                          </span>
                        )}
                      </button>
                    ) : isDeadline ? (
                      <div className="text-[9px] font-display font-bold text-yellow-200 leading-tight">
                        Cierre Mercado (hora a hora)
                      </div>
                    ) : isSeasonEnd ? (
                      <div className="text-[9px] font-display font-bold text-purple-200 leading-tight">
                        Fin Temporada y Contratos
                      </div>
                    ) : !isNationalOnly && cell.iso >= curDate ? (
                      <button
                        onClick={() => openProposeFriendlyModal({ dateIso: cell.iso! })}
                        className="mt-auto self-end opacity-35 hover:opacity-100 px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/50 text-cyan-200 text-[9px] font-bold flex items-center gap-0.5 transition cursor-pointer"
                        title={`Proponer amistoso el ${formatShortDate(cell.iso)}`}
                      >
                        <Plus size={9} /> Amistoso
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ROUNDS VIEW */}
      {viewMode === 'rounds' && (
        <div className="space-y-4">
          <div className="flex items-center justify-end">
            <div className="flex items-center gap-2 bg-[#05122e] border-2 border-[#2563eb] rounded-xl p-1">
              <button
                onClick={() => setViewRound((r) => Math.max(1, r - 1))}
                disabled={viewRound <= 1}
                className="p-2 rounded-lg hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="px-4 text-xs font-pixel text-yellow-300">
                JOR {viewRound} / {maxRound}
                {roundFixtures[0]?.date && (
                  <span className="ml-2 font-display text-sky-300">
                    ({formatShortDate(roundFixtures[0].date)})
                  </span>
                )}
              </span>
              <button
                onClick={() => setViewRound((r) => Math.min(maxRound, r + 1))}
                disabled={viewRound >= maxRound}
                className="p-2 rounded-lg hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {roundFixtures.map((fix) => {
              const home = career.database.teams.find((t) => t.id === fix.homeTeamId);
              const away = career.database.teams.find((t) => t.id === fix.awayTeamId);
              const isUserMatch = fix.homeTeamId === userTeam.id || fix.awayTeamId === userTeam.id;
              const isExpanded = expandedFixId === fix.id;
              const isToday = fix.date === curDate;

              return (
                <div
                  key={fix.id}
                  className={`rounded-xl overflow-hidden transition ${
                    isUserMatch ? 'n3ds-panel-gold' : 'n3ds-panel'
                  }`}
                >
                  <div className="p-4 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex-1 grid grid-cols-3 items-center gap-4">
                      <div className="flex items-center justify-end gap-3 text-right">
                        <span className={`text-sm font-display font-bold ${fix.homeTeamId === userTeam.id ? 'text-yellow-300' : 'text-white'}`}>
                          {home?.name}
                        </span>
                        <TeamBadge team={home} size="sm" />
                      </div>

                      <div className="flex flex-col items-center">
                        {fix.played ? (
                          <div className="px-4 py-1.5 rounded-xl bg-[#040d22] border-2 border-sky-400 font-pixel text-sm text-yellow-300">
                            {fix.homeGoals} - {fix.awayGoals}
                          </div>
                        ) : (
                          <span className="px-3 py-1 rounded-md bg-[#040d22] border border-[#1e40af] text-sky-300 text-xs font-bold">
                            {fix.date ? formatShortDate(fix.date) : 'Pendiente'}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3">
                        <TeamBadge team={away} size="sm" />
                        <span className={`text-sm font-display font-bold ${fix.awayTeamId === userTeam.id ? 'text-yellow-300' : 'text-white'}`}>
                          {away?.name}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {fix.played && fix.events.length > 0 && (
                        <button
                          onClick={() => setExpandedFixId(isExpanded ? null : fix.id)}
                          className="px-3 py-1.5 rounded-lg text-xs n3ds-btn n3ds-btn-steel cursor-pointer"
                        >
                          {isExpanded ? 'Ocultar' : `Crónica (${fix.events.length})`}
                        </button>
                      )}
                      {!fix.played && isUserMatch && isToday && (
                        <button
                          onClick={() => {
                            setActiveFixtureId(fix.id);
                            setActiveTab('match');
                          }}
                          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs n3ds-btn n3ds-btn-gold cursor-pointer"
                        >
                          <Play size={13} className="fill-slate-950" />
                          Jugar Hoy
                        </button>
                      )}
                    </div>
                  </div>

                  {isExpanded && fix.events.length > 0 && (
                    <div className="px-5 py-3 bg-[#040d22] border-t border-[#1e40af] space-y-1.5 max-h-56 overflow-y-auto">
                      {fix.events.map((ev) => (
                        <div key={ev.id} className="text-xs flex items-center gap-3">
                          <span className="font-pixel text-[9px] text-yellow-300 w-9">{ev.minute}&apos;</span>
                          <span className={ev.type === 'goal' ? 'text-emerald-300 font-bold' : 'text-sky-100'}>
                            {ev.text}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
