import React, { useMemo, useState } from 'react';
import { Award, Calendar, Play, Shield, Sparkles, Trophy } from 'lucide-react';
import { useGame } from '../../store/GameContext';
import { resolveCupFixtureWinner } from '../../engine/domesticCupEngine';
import { CAREER_START_DATE, formatShortDate } from '../../engine/calendarEngine';
import { formatMoney } from '../../engine/utils';
import { TeamBadge } from '../Layout/TeamBadge';

export const DomesticCupsPanel: React.FC = () => {
  const { career, userTeam, isNationalOnly, setActiveFixtureId, setActiveTab } = useGame();

  const cupsState = career.domesticCups;
  const cups = cupsState?.cups || [];
  const [selectedCupId, setSelectedCupId] = useState<string>(cups[0]?.id || '');

  const activeCup = cups.find((c) => c.id === selectedCupId) || cups[0] || null;

  const cupFixtures = useMemo(
    () =>
      activeCup
        ? career.fixtures
            .filter((f) => f.isCup && f.cupId === activeCup.id)
            .sort((a, b) => a.round - b.round)
        : [],
    [career.fixtures, activeCup]
  );

  const roundsGrouped = useMemo(() => {
    const map = new Map<number, { stage: string; fixtures: typeof cupFixtures }>();
    for (const f of cupFixtures) {
      const existing = map.get(f.round);
      if (existing) {
        existing.fixtures.push(f);
      } else {
        map.set(f.round, { stage: f.cupStage || `Ronda ${f.round}`, fixtures: [f] });
      }
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [cupFixtures]);

  if (!activeCup) {
    return (
      <div className="rounded-xl n3ds-panel p-8 text-center space-y-2">
        <Award size={32} className="mx-auto text-yellow-300" />
        <h3 className="text-base font-display font-black uppercase text-white">
          Sin Copas configuradas
        </h3>
        <p className="text-xs text-sky-200 max-w-lg mx-auto">
          Crea y edita las copas de cada liga desde el <strong>Editor Total → Copas</strong>.
        </p>
      </div>
    );
  }

  const sym = career.database.rules.currencySymbol;
  const curDate = career.currentDate || CAREER_START_DATE;
  const linkedLeague = career.database.competitions.find((c) => c.id === activeCup.leagueId);
  const championTeam = activeCup.championTeamId
    ? career.database.teams.find((t) => t.id === activeCup.championTeamId)
    : null;

  return (
    <div className="space-y-5">
      {/* Header & Cup Selector */}
      <div className="rounded-2xl n3ds-panel-gold p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-pixel text-[9px] uppercase px-2 py-0.5 rounded bg-yellow-300 text-slate-950 border border-white">
              🏆 COPA DE LIGA · ELIMINATORIA
            </span>
            <span className="text-xs font-bold text-sky-200">
              {linkedLeague?.name || 'Liga'} · Temporada {activeCup.seasonLabel}
            </span>
          </div>
          <h3 className="text-xl font-display font-black uppercase text-white n3ds-text-shadow">
            {activeCup.name}
          </h3>
          <p className="text-xs text-sky-100/85">
            Premio Campeón: <strong className="text-yellow-300">{formatMoney(activeCup.prizeMoney, sym)}</strong> ·
            Prima por ronda superada:{' '}
            <strong className="text-emerald-300">{formatMoney(activeCup.roundWinBonus, sym)}</strong> · Partido único con tanda de penaltis.
          </p>
        </div>

        {cups.length > 1 && (
          <div className="flex flex-wrap items-center gap-2">
            {cups.map((c) => (
              <button
                key={c.id}
                onClick={() => setSelectedCupId(c.id)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs n3ds-btn cursor-pointer ${
                  c.id === activeCup.id ? 'n3ds-btn-gold' : 'n3ds-btn-steel'
                }`}
              >
                <Award size={14} /> {c.shortName}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Champion Banner */}
      {championTeam && (
        <div className="rounded-2xl bg-gradient-to-r from-[#0e2d6d] via-[#1d4ed8] to-[#b45309] border-2 border-yellow-300 p-5 flex flex-wrap items-center justify-between gap-4 shadow-[0_5px_0_#020817]">
          <div className="flex items-center gap-4">
            <TeamBadge team={championTeam} size="lg" />
            <div>
              <div className="font-pixel text-[9px] uppercase text-yellow-300">
                🏆 CAMPEÓN DE {activeCup.name.toUpperCase()} ({activeCup.seasonLabel})
              </div>
              <div className="text-xl font-display font-black uppercase text-white n3ds-text-shadow">
                {championTeam.name}
              </div>
            </div>
          </div>
          <Trophy size={36} className="text-yellow-300 shrink-0" />
        </div>
      )}

      {/* Knockout Bracket by Round */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8 space-y-4">
          {roundsGrouped.map(([roundNum, group]) => (
            <div key={roundNum} className="rounded-xl n3ds-panel overflow-hidden">
              <div className="px-4 py-2.5 n3ds-header-bar flex items-center justify-between">
                <span className="text-xs font-display font-black uppercase text-white flex items-center gap-1.5">
                  <Sparkles size={14} className="text-yellow-300" /> {group.stage}
                </span>
                <span className="text-[11px] font-bold text-sky-200 flex items-center gap-1">
                  <Calendar size={12} />{' '}
                  {group.fixtures[0]?.date ? formatShortDate(group.fixtures[0].date) : ''}
                </span>
              </div>

              <div className="p-3 bg-[#05122e] grid grid-cols-1 md:grid-cols-2 gap-3">
                {group.fixtures.map((fix) => {
                  const home = career.database.teams.find((t) => t.id === fix.homeTeamId);
                  const away = career.database.teams.find((t) => t.id === fix.awayTeamId);
                  const winnerId = fix.played ? resolveCupFixtureWinner(fix) : null;
                  const isUserTie =
                    !isNationalOnly && (fix.homeTeamId === userTeam.id || fix.awayTeamId === userTeam.id);
                  const playableToday = isUserTie && !fix.played && fix.date === curDate;

                  return (
                    <div
                      key={fix.id}
                      className={`p-3.5 rounded-xl border-2 space-y-2 ${
                        isUserTie
                          ? 'bg-blue-700/25 border-yellow-400'
                          : 'bg-[#07173b] border-[#1e40af]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <TeamBadge team={home} size="xs" />
                          <span
                            className={`text-xs font-display font-bold truncate ${
                              winnerId === fix.homeTeamId
                                ? 'text-emerald-300'
                                : fix.homeTeamId === userTeam.id
                                ? 'text-yellow-300'
                                : 'text-white'
                            }`}
                          >
                            {home?.name || fix.homeTeamId}
                          </span>
                        </div>
                        <span className="font-pixel text-sm text-yellow-300 shrink-0">
                          {fix.played ? fix.homeGoals : '-'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <TeamBadge team={away} size="xs" />
                          <span
                            className={`text-xs font-display font-bold truncate ${
                              winnerId === fix.awayTeamId
                                ? 'text-emerald-300'
                                : fix.awayTeamId === userTeam.id
                                ? 'text-yellow-300'
                                : 'text-white'
                            }`}
                          >
                            {away?.name || fix.awayTeamId}
                          </span>
                        </div>
                        <span className="font-pixel text-sm text-yellow-300 shrink-0">
                          {fix.played ? fix.awayGoals : '-'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between pt-1 border-t border-sky-900/70 text-[10px]">
                        {fix.played && typeof fix.homePenalties === 'number' ? (
                          <span className="font-bold text-amber-300">
                            🎯 Penaltis: {fix.homePenalties} - {fix.awayPenalties}
                          </span>
                        ) : (
                          <span className="text-sky-300/80">
                            {fix.played
                              ? `Clasifica: ${
                                  career.database.teams.find((t) => t.id === winnerId)?.shortName || ''
                                }`
                              : fix.date
                              ? formatShortDate(fix.date)
                              : 'Programado'}
                          </span>
                        )}

                        {playableToday && (
                          <button
                            onClick={() => {
                              setActiveFixtureId(fix.id);
                              setActiveTab('match');
                            }}
                            className="flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] n3ds-btn n3ds-btn-gold cursor-pointer"
                          >
                            <Play size={10} className="fill-slate-950" /> ¡Jugar Hoy!
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Cup Trophy History */}
        <div className="xl:col-span-4 rounded-xl n3ds-panel overflow-hidden h-fit">
          <div className="px-4 py-3 n3ds-header-bar flex items-center gap-2">
            <Trophy size={15} className="text-yellow-300" />
            <span className="text-xs font-display font-black uppercase text-white">
              Palmarés de Copas
            </span>
          </div>
          <div className="p-3 bg-[#05122e] space-y-2 max-h-[360px] overflow-y-auto">
            {(cupsState?.championsHistory || []).length > 0 ? (
              (cupsState?.championsHistory || []).map((entry, idx) => {
                const cTeam = career.database.teams.find((t) => t.id === entry.championTeamId);
                return (
                  <div
                    key={`${entry.seasonLabel}_${entry.cupId}_${idx}`}
                    className="p-3 rounded-xl bg-[#07173b] border border-[#1e40af] flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <TeamBadge team={cTeam} size="xs" />
                      <div className="min-w-0">
                        <div className="text-xs font-display font-black text-white truncate">
                          {entry.championName}
                        </div>
                        <div className="text-[10px] text-sky-300 truncate">{entry.cupName}</div>
                      </div>
                    </div>
                    <span className="font-pixel text-[9px] text-yellow-300 shrink-0">
                      {entry.seasonLabel}
                    </span>
                  </div>
                );
              })
            ) : (
              <div className="py-8 text-center text-xs text-sky-300/80 space-y-1.5">
                <Shield size={24} className="mx-auto text-sky-400 opacity-70" />
                <p>Todavía no hay campeones de Copa en esta carrera.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
