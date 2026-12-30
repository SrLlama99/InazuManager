import React, { useMemo, useState } from 'react';
import {
  Award,
  Calendar,
  FastForward,
  Info,
  Shield,
  Sparkles,
  Star,
  Trophy,
} from 'lucide-react';
import { useGame } from '../../store/GameContext';
import {
  computeContinentalGroupTable,
  createInitialContinentalState,
  resolveContinentalGroups,
} from '../../engine/continentalEngine';
import { formatShortDate } from '../../engine/calendarEngine';
import { calculateTeamOverall, formatMoney } from '../../engine/utils';
import { TeamBadge } from '../Layout/TeamBadge';

export const ContinentalCompetitionsPanel: React.FC = () => {
  const { career, userTeam, isNationalOnly, simulateNextContinentalRound } = useGame();

  const continental = useMemo(
    () =>
      career.continental ||
      createInitialContinentalState(career.database, career.seasonStartYear || 2026),
    [career.continental, career.database, career.seasonStartYear]
  );

  const [selectedId, setSelectedId] = useState<string>(continental.competitions[0]?.id || '');
  const activeComp =
    continental.competitions.find((c) => c.id === selectedId) || continental.competitions[0];

  if (!activeComp) {
    return (
      <div className="rounded-xl n3ds-panel p-8 text-center space-y-2">
        <Star size={32} className="mx-auto text-yellow-300" />
        <h3 className="text-base font-display font-black uppercase text-white">
          Sin competiciones continentales activas
        </h3>
        <p className="text-xs text-sky-200 max-w-lg mx-auto">
          Configura tus competiciones continentales (Champions, Copa Continental, etc.) y sus plazas de clasificación por liga desde el <strong>Editor Total → Continentales</strong>.
        </p>
      </div>
    );
  }

  const sym = career.database.rules.currencySymbol;
  const groups = resolveContinentalGroups(activeComp);
  const groupStageNames = new Set(groups.map((g) => g.name));
  const userInComp = !isNationalOnly && activeComp.qualifiedTeamIds.includes(userTeam.id);

  const groupTables = groups.map((g) => ({
    name: g.name,
    rows: computeContinentalGroupTable(g.teamIds, activeComp.matches, g.name),
  }));

  const knockoutRounds = (['Octavos', 'Cuartos', 'Semifinal', 'Final'] as const)
    .map((stage) => ({
      stage,
      matches: activeComp.matches.filter((m) => m.stage === stage),
    }))
    .filter((r) => r.matches.length > 0);
  const groupMatches = activeComp.matches.filter((m) => groupStageNames.has(m.stage));
  const hasUnplayed = activeComp.matches.some((m) => !m.played);
  const championTeam = activeComp.championClubId
    ? career.database.teams.find((t) => t.id === activeComp.championClubId)
    : null;

  const tierStyle =
    activeComp.tier === 'champions'
      ? { badge: 'bg-sky-400 text-slate-950 border-white', label: '★ CHAMPIONS CONTINENTAL' }
      : activeComp.tier === 'europa'
      ? { badge: 'bg-amber-400 text-slate-950 border-white', label: '◆ COPA CONTINENTAL' }
      : { badge: 'bg-emerald-400 text-slate-950 border-white', label: '● TORNEO CONTINENTAL' };

  const renderClubIdentity = (clubId: string, compact = false) => {
    const team = career.database.teams.find((t) => t.id === clubId);
    const ovr = team ? calculateTeamOverall(team, career.database.players).overall : 75;
    const isUser = !isNationalOnly && clubId === userTeam.id;

    return (
      <div className="flex items-center gap-2 min-w-0">
        <TeamBadge team={team} size={compact ? 'xs' : 'sm'} />
        <div className="min-w-0">
          <div
            className={`font-display font-bold truncate ${
              compact ? 'text-[11px]' : 'text-xs'
            } ${isUser ? 'text-yellow-300' : 'text-white'}`}
          >
            {team?.name || clubId}
          </div>
          {!compact && (
            <div className="text-[10px] text-sky-300/75 truncate">
              {team?.city || 'Club'} · OVR {ovr}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderGroupCard = (title: string, rows: ReturnType<typeof computeContinentalGroupTable>) => (
    <div className="rounded-xl n3ds-panel overflow-hidden">
      <div className="px-4 py-2.5 n3ds-header-bar flex items-center justify-between">
        <span className="text-xs font-display font-black uppercase text-white flex items-center gap-1.5">
          <Star size={14} className="text-yellow-300 fill-yellow-300" /> {title}
        </span>
        <span className="text-[10px] font-bold text-emerald-300">
          Top 2 → {groups.length > 1 ? 'Eliminatorias' : 'Gran Final'}
        </span>
      </div>
      <div className="overflow-x-auto bg-[#05122e]">
        <table className="w-full text-xs">
          <thead className="bg-[#040d22] text-sky-300 text-[10px] font-display uppercase border-b border-[#1e40af]">
            <tr>
              <th className="py-2 pl-3 text-left">#</th>
              <th className="py-2 text-left">Club</th>
              <th className="py-2 text-center">PJ</th>
              <th className="py-2 text-center">G</th>
              <th className="py-2 text-center">E</th>
              <th className="py-2 text-center">P</th>
              <th className="py-2 text-center">DG</th>
              <th className="py-2 pr-3 text-right">PTS</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#173574]">
            {rows.map((row, idx) => {
              const isUser = !isNationalOnly && row.clubId === userTeam.id;
              const advances = idx < 2;
              return (
                <tr
                  key={row.clubId}
                  className={`${isUser ? 'bg-blue-600/25' : ''} ${
                    advances
                      ? 'border-l-[3px] border-l-emerald-400'
                      : 'border-l-[3px] border-l-transparent'
                  }`}
                >
                  <td className="py-2.5 pl-3 font-black text-sky-200">{idx + 1}</td>
                  <td className="py-2.5">{renderClubIdentity(row.clubId)}</td>
                  <td className="py-2.5 text-center font-mono text-sky-200">{row.played}</td>
                  <td className="py-2.5 text-center font-mono text-emerald-300">{row.won}</td>
                  <td className="py-2.5 text-center font-mono text-sky-300">{row.drawn}</td>
                  <td className="py-2.5 text-center font-mono text-rose-300">{row.lost}</td>
                  <td className="py-2.5 text-center font-mono text-sky-100">
                    {row.gd > 0 ? `+${row.gd}` : row.gd}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-pixel text-xs text-yellow-300">
                    {row.pts}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );

  const sourceLeaguesLabel =
    activeComp.sourceLeagueIds.length === 0
      ? 'todas las ligas de la BD'
      : activeComp.sourceLeagueIds
          .map((lid) => career.database.competitions.find((c) => c.id === lid)?.name)
          .filter(Boolean)
          .join(', ');

  return (
    <div className="space-y-5">
      {/* Competition Selector & Qualification Info */}
      <div className="rounded-2xl n3ds-panel-gold p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`font-pixel text-[9px] uppercase px-2 py-0.5 rounded border ${tierStyle.badge}`}>
              {tierStyle.label}
            </span>
            <span className="text-xs font-bold text-yellow-300">
              Temporada {activeComp.seasonLabel} · Premio Campeón: {formatMoney(activeComp.prizeMoney, sym)}
            </span>
            {userInComp && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-400 text-emerald-200">
                ✓ {userTeam.shortName} CLASIFICADO
              </span>
            )}
          </div>
          <h3 className="text-xl font-display font-black uppercase text-white n3ds-text-shadow">
            {activeComp.name}
          </h3>
          <p className="text-xs text-sky-100/85 flex items-start gap-1.5">
            <Info size={14} className="text-sky-300 shrink-0 mt-0.5" />
            <span>
              <strong>Acceso por Liga:</strong> Puestos{' '}
              <strong className="text-yellow-300">
                {activeComp.qualifyFromPos}º–{activeComp.qualifyToPos}º
              </strong>{' '}
              de {sourceLeaguesLabel} ({activeComp.qualifiedTeamIds.length} clubes participantes).{' '}
              {continental.qualificationNote}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {continental.competitions.map((c) => (
            <button
              key={c.id}
              onClick={() => setSelectedId(c.id)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs n3ds-btn cursor-pointer ${
                c.id === activeComp.id ? 'n3ds-btn-gold' : 'n3ds-btn-steel'
              }`}
            >
              {c.tier === 'champions' ? <Star size={14} /> : <Trophy size={14} />}
              {c.shortName}
            </button>
          ))}
          {hasUnplayed && (
            <button
              onClick={() => simulateNextContinentalRound(activeComp.id)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-blue cursor-pointer"
              title="Simular la próxima jornada continental (también avanzan automáticamente con el calendario)"
            >
              <FastForward size={14} /> Simular Jornada
            </button>
          )}
        </div>
      </div>

      {/* Champion Banner */}
      {championTeam && (
        <div className="rounded-2xl bg-gradient-to-r from-[#1e1b4b] via-[#1d4ed8] to-[#b45309] border-2 border-yellow-300 p-5 flex flex-wrap items-center justify-between gap-4 shadow-[0_5px_0_#020817]">
          <div className="flex items-center gap-4">
            <TeamBadge team={championTeam} size="lg" />
            <div>
              <div className="font-pixel text-[9px] uppercase text-yellow-300">
                🏆 CAMPEÓN CONTINENTAL {activeComp.seasonLabel}
              </div>
              <div className="text-xl font-display font-black uppercase text-white n3ds-text-shadow">
                {championTeam.name}
              </div>
            </div>
          </div>
          <span className="font-pixel text-xs px-3 py-1.5 rounded-lg bg-[#040d22] border border-yellow-300 text-yellow-300">
            {activeComp.name}
          </span>
        </div>
      )}

      {/* Dynamic N-Group Tables */}
      {groupTables.length > 0 && (
        <div className={`grid grid-cols-1 ${groupTables.length > 1 ? 'xl:grid-cols-2' : ''} gap-5`}>
          {groupTables.map((gt) => (
            <React.Fragment key={gt.name}>{renderGroupCard(gt.name, gt.rows)}</React.Fragment>
          ))}
        </div>
      )}

      {/* Dynamic Knockout Bracket (Octavos / Cuartos / Semifinales / Final) */}
      <div className="rounded-xl n3ds-panel p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-pixel uppercase text-yellow-300 flex items-center gap-1.5">
            <Sparkles size={14} /> FASE ELIMINATORIA Y GRAN FINAL
          </h4>
          <span className="text-xs text-sky-300">
            {groups.length > 1 ? `${groups.length} grupos → Eliminatorias` : 'Gran Final en Mayo'}
          </span>
        </div>

        {knockoutRounds.length > 0 ? (
          <div className="space-y-4">
            {knockoutRounds.map((round) => (
              <div key={round.stage} className="space-y-2">
                <div className="text-[10px] font-pixel uppercase text-sky-300">
                  {round.stage === 'Final' ? '🏆 GRAN FINAL' : round.stage.toUpperCase()}
                </div>
                <div
                  className={`grid grid-cols-1 ${
                    round.stage === 'Final' ? 'max-w-md' : 'sm:grid-cols-2 lg:grid-cols-4'
                  } gap-3`}
                >
                  {round.matches.map((m, i) => (
                    <div
                      key={m.id}
                      className={`p-3.5 rounded-xl border-2 space-y-2 ${
                        round.stage === 'Final'
                          ? 'bg-gradient-to-b from-[#1e3a8a] to-[#040d22] border-yellow-300'
                          : 'bg-[#040d22] border-[#2563eb]'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] font-bold text-sky-300">
                        <span>
                          {round.stage === 'Final' ? '🏆 FINAL' : `${round.stage} ${i + 1}`}
                        </span>
                        <span>{formatShortDate(m.date)}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        {renderClubIdentity(m.homeClubId, true)}
                        <span className="font-pixel text-sm text-yellow-300">
                          {m.played ? m.homeGoals : '-'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        {renderClubIdentity(m.awayClubId, true)}
                        <span className="font-pixel text-sm text-yellow-300">
                          {m.played ? m.awayGoals : '-'}
                        </span>
                      </div>
                      {m.played && m.scorers.length > 0 && round.stage === 'Final' && (
                        <div className="text-[10px] text-sky-200/85 border-t border-sky-800 pt-1.5">
                          ⚽ {m.scorers.join(', ')}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-[#040d22] border border-sky-900 text-xs text-sky-300/85 text-center">
            Los cruces eliminatorios se generarán automáticamente al terminar la fase de grupos.
          </div>
        )}
      </div>

      {/* Matchdays & Trophy History */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {groupMatches.length > 0 && (
          <div className="xl:col-span-8 rounded-xl n3ds-panel overflow-hidden">
            <div className="px-4 py-3 n3ds-header-bar flex items-center justify-between">
              <span className="text-xs font-display font-black uppercase text-white flex items-center gap-1.5">
                <Calendar size={14} className="text-yellow-300" /> Partidos de Fase Previa
              </span>
              <span className="text-[10px] text-sky-200">
                {groupMatches.filter((m) => m.played).length}/{groupMatches.length} jugados
              </span>
            </div>
            <div className="p-3 bg-[#05122e] grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[320px] overflow-y-auto">
              {groupMatches.map((m) => {
                const involvesUser =
                  !isNationalOnly && (m.homeClubId === userTeam.id || m.awayClubId === userTeam.id);
                return (
                  <div
                    key={m.id}
                    className={`p-3 rounded-xl border-2 space-y-1.5 ${
                      involvesUser
                        ? 'bg-blue-700/25 border-yellow-400/80'
                        : 'bg-[#07173b] border-[#1e40af]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-bold text-sky-300">
                      <span>
                        {m.stage} · Jor. {m.matchday}
                      </span>
                      <span>{formatShortDate(m.date)}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex-1 min-w-0">{renderClubIdentity(m.homeClubId, true)}</div>
                      <span className="font-pixel text-xs px-2 py-0.5 rounded bg-[#040d22] text-yellow-300 shrink-0">
                        {m.played ? `${m.homeGoals} - ${m.awayGoals}` : 'VS'}
                      </span>
                      <div className="flex-1 min-w-0 flex justify-end">
                        {renderClubIdentity(m.awayClubId, true)}
                      </div>
                    </div>
                    {m.played && m.scorers.length > 0 && (
                      <div className="text-[10px] text-sky-200/75 truncate">
                        ⚽ {m.scorers.join(', ')}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div
          className={`${
            groupMatches.length > 0 ? 'xl:col-span-4' : 'xl:col-span-12'
          } rounded-xl n3ds-panel overflow-hidden`}
        >
          <div className="px-4 py-3 n3ds-header-bar flex items-center gap-2">
            <Award size={15} className="text-yellow-300" />
            <span className="text-xs font-display font-black uppercase text-white">
              Palmarés Continental
            </span>
          </div>
          <div className="p-3 bg-[#05122e] space-y-2 max-h-[320px] overflow-y-auto">
            {continental.championsHistory.length > 0 ? (
              continental.championsHistory.map((entry, idx) => {
                const cTeam = career.database.teams.find((t) => t.id === entry.championClubId);
                return (
                  <div
                    key={`${entry.seasonLabel}_${entry.competitionName}_${idx}`}
                    className="p-3 rounded-xl bg-[#07173b] border border-[#1e40af] flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <TeamBadge team={cTeam} size="xs" />
                      <div className="min-w-0">
                        <div className="text-xs font-display font-black text-white truncate">
                          {entry.championName}
                        </div>
                        <div className="text-[10px] text-sky-300 truncate">
                          {entry.competitionName}
                        </div>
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
                <p>Todavía no hay campeones continentales en esta carrera.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
