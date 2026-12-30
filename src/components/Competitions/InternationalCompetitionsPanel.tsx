import React, { useMemo, useState } from 'react';
import {
  Award,
  Check,
  Crown,
  FastForward,
  Flag,
  Globe,
  Plus,
  Search,
  Sparkles,
  Trophy,
  UserCheck,
  Users,
  Wand2,
} from 'lucide-react';
import { useGame } from '../../store/GameContext';
import {
  computeInternationalGroupTable,
  createInitialInternationalState,
  isPlayerEligibleForNationalTeam,
  resolveInternationalGroups,
} from '../../engine/internationalEngine';
import { calculatePlayerOverall, getCountryNameEs, getPositionColors } from '../../engine/utils';
import { formatShortDate } from '../../engine/calendarEngine';
import { PlayerAvatar } from '../Layout/PlayerAvatar';
import { CountryFlag } from '../Layout/CountryFlag';

export const InternationalCompetitionsPanel: React.FC = () => {
  const {
    career,
    isNationalOnly,
    managedNationalTeam,
    userTeam,
    setSelectedPlayerModalId,
    setManagedNationalTeam,
    toggleNationalCallupPlayer,
    autoPickNationalSquad,
    simulateNextInternationalRound,
  } = useGame();

  const intl = useMemo(
    () =>
      career.international ||
      createInitialInternationalState(career.database.players, career.seasonStartYear || 2026),
    [career.international, career.database.players, career.seasonStartYear]
  );

  const [selectedCompId, setSelectedCompId] = useState<string>(intl.competitions[0]?.id || '');
  const [innerTab, setInnerTab] = useState<'tournament' | 'japan' | 'nations'>('tournament');
  const [callupSearch, setCallupSearch] = useState('');

  const comp =
    intl.competitions.find((c) => c.id === selectedCompId) || intl.competitions[0];

  const teamById = useMemo(() => {
    const map = new Map(intl.teams.map((t) => [t.id, t]));
    return map;
  }, [intl.teams]);

  const intlGroups = useMemo(() => (comp ? resolveInternationalGroups(comp) : []), [comp]);

  const groupTables = useMemo(
    () =>
      comp
        ? intlGroups.map((g) => ({
            name: g.name,
            rows: computeInternationalGroupTable(g.teamIds, comp.matches, g.name),
          }))
        : [],
    [comp, intlGroups]
  );

  const knockoutRounds = useMemo(
    () =>
      comp
        ? (['Octavos', 'Cuartos', 'Semifinal', 'Final'] as const)
            .map((stage) => ({
              stage,
              matches: comp.matches.filter((m) => m.stage === stage),
            }))
            .filter((r) => r.matches.length > 0)
        : [],
    [comp]
  );
  const hasUnplayed = Boolean(comp && comp.matches.some((m) => !m.played));
  const champion = comp?.championTeamId ? teamById.get(comp.championTeamId) : null;

  const activeCallupTeam = useMemo(
    () => managedNationalTeam || intl.teams.find((t) => t.isJapan) || intl.teams[0],
    [managedNationalTeam, intl.teams]
  );

  const canEditActiveCallup = Boolean(managedNationalTeam && managedNationalTeam.id === activeCallupTeam?.id);

  const activeCallupIds = useMemo(() => {
    if (!activeCallupTeam) return [];
    const stored =
      intl.callupsByTeamId?.[activeCallupTeam.id] ??
      (activeCallupTeam.isJapan ? intl.japanCallupPlayerIds : []);
    return stored.filter((id) => {
      const p = career.database.players.find((pl) => pl.id === id);
      return Boolean(p && isPlayerEligibleForNationalTeam(p, activeCallupTeam));
    });
  }, [activeCallupTeam, intl.callupsByTeamId, intl.japanCallupPlayerIds, career.database.players]);

  const calledUpPlayers = useMemo(
    () =>
      activeCallupIds
        .map((id) => career.database.players.find((p) => p.id === id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p))
        .sort((a, b) => calculatePlayerOverall(b) - calculatePlayerOverall(a)),
    [activeCallupIds, career.database.players]
  );

  const userCalledCount = calledUpPlayers.filter((p) => p.teamId === userTeam.id).length;

  const eligiblePlayersForActiveTeam = useMemo(() => {
    if (!activeCallupTeam) return [];
    return career.database.players.filter((p) =>
      isPlayerEligibleForNationalTeam(p, activeCallupTeam)
    );
  }, [career.database.players, activeCallupTeam]);

  const callupPool = useMemo(() => {
    return eligiblePlayersForActiveTeam
      .filter((p) => {
        if (callupSearch && !p.name.toLowerCase().includes(callupSearch.toLowerCase())) return false;
        return true;
      })
      .sort((a, b) => {
        const aIn = activeCallupIds.includes(a.id) ? 1 : 0;
        const bIn = activeCallupIds.includes(b.id) ? 1 : 0;
        if (aIn !== bIn) return bIn - aIn;
        return calculatePlayerOverall(b) - calculatePlayerOverall(a);
      })
      .slice(0, 60);
  }, [eligiblePlayersForActiveTeam, callupSearch, activeCallupIds]);

  const renderGroupTable = (title: string, rows: ReturnType<typeof computeInternationalGroupTable>, qualifyTop: number) => (
    <div className="rounded-xl n3ds-panel overflow-hidden">
      <div className="px-4 py-2.5 n3ds-header-bar flex items-center justify-between">
        <span className="text-xs font-pixel uppercase text-yellow-300">{title}</span>
        <span className="text-[10px] font-bold text-sky-200">
          {qualifyTop === 1 ? '1º Campeón' : `Top ${qualifyTop} → Semifinales`}
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-[#05112c] text-sky-300 font-display uppercase text-[10px] border-b border-[#1e40af]">
            <tr>
              <th className="py-2.5 pl-3 text-left">Pos</th>
              <th className="py-2.5 text-left">Selección</th>
              <th className="py-2.5 text-center">PJ</th>
              <th className="py-2.5 text-center">G</th>
              <th className="py-2.5 text-center">E</th>
              <th className="py-2.5 text-center">P</th>
              <th className="py-2.5 text-center">DG</th>
              <th className="py-2.5 pr-3 text-right">PTS</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sky-900/60">
            {rows.map((row, idx) => {
              const nt = teamById.get(row.teamId);
              const qualifies = idx < qualifyTop;
              const isManaged = managedNationalTeam?.id === row.teamId;
              return (
                <tr
                  key={row.teamId}
                  className={
                    isManaged || nt?.isJapan
                      ? 'bg-blue-600/20 border-l-2 border-l-yellow-400'
                      : qualifies
                      ? 'bg-emerald-500/10'
                      : 'hover:bg-slate-800/40'
                  }
                >
                  <td className="py-2.5 pl-3 font-pixel text-[10px] text-yellow-300">{idx + 1}</td>
                  <td className="py-2.5">
                    <div className="flex items-center gap-2">
                      <CountryFlag
                        code={nt?.flag}
                        size="sm"
                        primaryColor={nt?.primaryColor}
                        secondaryColor={nt?.secondaryColor}
                      />
                      <div>
                        <div className={`font-display font-black flex items-center gap-1.5 ${isManaged || nt?.isJapan ? 'text-yellow-300' : 'text-white'}`}>
                          <span>{nt?.name}</span>
                          {isManaged && (
                            <span className="px-1.5 py-0.2 rounded bg-yellow-400 text-slate-950 font-pixel text-[7px]">
                              TUYA
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-sky-300/80">{nt?.country}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-2.5 text-center font-mono text-sky-200">{row.played}</td>
                  <td className="py-2.5 text-center font-mono text-emerald-400">{row.won}</td>
                  <td className="py-2.5 text-center font-mono text-slate-300">{row.drawn}</td>
                  <td className="py-2.5 text-center font-mono text-rose-400">{row.lost}</td>
                  <td className="py-2.5 text-center font-mono text-sky-100">
                    {row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-pixel text-xs text-white">{row.points}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Top International Header Bar */}
      <div className="rounded-2xl n3ds-panel-gold p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-b from-sky-400 to-blue-700 border-2 border-yellow-300 flex items-center justify-center text-white shadow-[0_3px_0_#020817]">
            <Globe size={26} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-display font-black uppercase text-white n3ds-text-shadow">
                Competiciones de Selecciones · FFI
              </h3>
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#040d22] border border-yellow-400/60 font-pixel text-[8px] text-yellow-300">
                <CountryFlag code="JP" size="xs" /> {userCalledCount} DE TU CLUB EN JAPÓN
              </span>
            </div>
            <p className="text-xs text-sky-100/85 mt-0.5">
              Los torneos internacionales avanzan automáticamente en sus fechas reales (Oct/Mar Copa Asiática · Junio Mundial FFI). También puedes dirigir la convocatoria de Inazuma Japón.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 bg-[#040d22] border border-sky-500/60 rounded-lg px-2.5 py-1.5 text-xs">
            <UserCheck size={14} className="text-yellow-300 shrink-0" />
            <select
              value={managedNationalTeam?.id || ''}
              onChange={(e) => setManagedNationalTeam(e.target.value || null)}
              className="bg-transparent text-white font-bold text-xs outline-none cursor-pointer"
              title="Elige qué selección dirigir"
            >
              {!isNationalOnly && <option value="" className="bg-[#040d22]">Sin Selección (Solo espectador)</option>}
              {intl.teams.map((nt) => (
                <option key={nt.id} value={nt.id} className="bg-[#040d22]">
                  Dirigir: {nt.name} ({nt.country})
                </option>
              ))}
            </select>
          </div>

          {comp && hasUnplayed && (
            <button
              onClick={() => simulateNextInternationalRound(comp.id)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-gold cursor-pointer"
              title="Adelanta y simula la siguiente jornada de este torneo internacional"
            >
              <FastForward size={14} /> Simular Próxima Fecha FFI
            </button>
          )}
        </div>
      </div>

      {/* Sub-navigation + Tournament Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setInnerTab('tournament')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs n3ds-btn cursor-pointer ${
              innerTab === 'tournament' ? 'n3ds-btn-gold' : 'n3ds-btn-steel'
            }`}
          >
            <Trophy size={14} /> Torneos y Clasificación
          </button>
          <button
            onClick={() => setInnerTab('japan')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs n3ds-btn cursor-pointer ${
              innerTab === 'japan' ? 'n3ds-btn-gold' : 'n3ds-btn-steel'
            }`}
          >
            <Users size={14} /> Convocatoria {activeCallupTeam?.shortName || 'SEL'} ({calledUpPlayers.length}/16)
          </button>
          <button
            onClick={() => setInnerTab('nations')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs n3ds-btn cursor-pointer ${
              innerTab === 'nations' ? 'n3ds-btn-gold' : 'n3ds-btn-steel'
            }`}
          >
            <Flag size={14} /> Selecciones Mundiales ({intl.teams.length})
          </button>
        </div>

        {innerTab === 'tournament' && (
          <div className="flex items-center gap-2">
            {intl.competitions.map((c) => (
              <button
                key={c.id}
                onClick={() => setSelectedCompId(c.id)}
                className={`px-3.5 py-2 rounded-lg text-xs n3ds-btn cursor-pointer ${
                  comp?.id === c.id ? 'n3ds-btn-blue' : 'n3ds-btn-steel'
                }`}
              >
                {c.type === 'world_cup' ? '🌍 ' : '🌏 '}
                {c.shortName}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ================= TAB 1: TOURNAMENT TABLES, KNOCKOUTS & MATCHES ================= */}
      {innerTab === 'tournament' && comp && (
        <div className="space-y-5">
          {/* Champion Celebration Banner */}
          {champion && (
            <div className="rounded-xl bg-gradient-to-r from-[#78350f] via-[#b45309] to-[#78350f] border-2 border-yellow-300 p-4 flex items-center justify-between gap-4 shadow-[0_4px_0_#422006]">
              <div className="flex items-center gap-3">
                <Crown size={28} className="text-yellow-300 shrink-0" />
                <div>
                  <div className="font-pixel text-[9px] text-yellow-200 uppercase">CAMPEÓN {comp.seasonLabel}</div>
                  <div className="text-lg font-display font-black uppercase text-white flex items-center gap-2">
                    <CountryFlag
                      code={champion.flag}
                      size="md"
                      primaryColor={champion.primaryColor}
                      secondaryColor={champion.secondaryColor}
                    />
                    <span>
                      {champion.name} ({champion.country}) — {comp.name}
                    </span>
                  </div>
                </div>
              </div>
              <Trophy size={30} className="text-yellow-300 shrink-0" />
            </div>
          )}

          {/* Dynamic N-Group Tables */}
          <div className={`grid grid-cols-1 ${groupTables.length > 1 ? 'xl:grid-cols-2' : ''} gap-5`}>
            {groupTables.map((gt) => (
              <React.Fragment key={gt.name}>
                {renderGroupTable(
                  `${comp.type === 'world_cup' ? '🌍 ' : '🌏 '}${gt.name}`,
                  gt.rows,
                  comp.type === 'continental' && groupTables.length === 1 ? 1 : 2
                )}
              </React.Fragment>
            ))}
          </div>

          {/* Dynamic Knockout Bracket (Octavos / Cuartos / Semifinales / Final) */}
          {(comp.type === 'world_cup' || groupTables.length > 1) && (
            <div className="rounded-xl n3ds-panel p-5 space-y-4">
              <h4 className="text-xs font-pixel uppercase text-yellow-300 flex items-center gap-2">
                <Award size={15} /> FASE FINAL · ELIMINATORIAS ({comp.shortName})
              </h4>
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
                        {round.matches.map((m, idx) => {
                          const h = teamById.get(m.homeTeamId);
                          const a = teamById.get(m.awayTeamId);
                          return (
                            <div
                              key={m.id}
                              className={`p-3.5 rounded-xl border-2 space-y-2 text-xs ${
                                round.stage === 'Final'
                                  ? 'bg-gradient-to-b from-[#1e3a8a]/50 to-[#040d22] border-yellow-400'
                                  : 'bg-[#040d22] border-sky-500/50'
                              }`}
                            >
                              <div className="flex items-center justify-between text-[10px] font-pixel text-sky-300">
                                <span>
                                  {round.stage === 'Final' ? '🏆 FINAL' : `${round.stage.toUpperCase()} ${idx + 1}`}
                                </span>
                                <span>{formatShortDate(m.date)}</span>
                              </div>
                              <div className="space-y-1.5">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-bold text-white inline-flex items-center gap-1.5 truncate">
                                    <CountryFlag
                                      code={h?.flag}
                                      size="xs"
                                      primaryColor={h?.primaryColor}
                                      secondaryColor={h?.secondaryColor}
                                    />
                                    <span className="truncate">{h?.name}</span>
                                  </span>
                                  <span className="font-pixel text-yellow-300 shrink-0">
                                    {m.played ? m.homeGoals : '-'}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-bold text-white inline-flex items-center gap-1.5 truncate">
                                    <CountryFlag
                                      code={a?.flag}
                                      size="xs"
                                      primaryColor={a?.primaryColor}
                                      secondaryColor={a?.secondaryColor}
                                    />
                                    <span className="truncate">{a?.name}</span>
                                  </span>
                                  <span className="font-pixel text-yellow-300 shrink-0">
                                    {m.played ? m.awayGoals : '-'}
                                  </span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-sky-300/80">
                  Los cruces eliminatorios se generarán automáticamente al finalizar los {groupTables.length} grupos.
                </p>
              )}
            </div>
          )}

          {/* International Schedule & Results + Palmarés */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 rounded-xl n3ds-panel p-4 space-y-3">
              <h4 className="text-xs font-pixel uppercase text-yellow-300">
                CALENDARIO Y RESULTADOS · {comp.shortName}
              </h4>
              <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
                {comp.matches.map((m) => {
                  const h = teamById.get(m.homeTeamId);
                  const a = teamById.get(m.awayTeamId);
                  const isJapanMatch = h?.isJapan || a?.isJapan;
                  return (
                    <div
                      key={m.id}
                      className={`p-3 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-2 ${
                        isJapanMatch
                          ? 'bg-blue-950/60 border-yellow-400/60'
                          : 'bg-[#040d22] border-sky-900/70'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-[#081a42] text-[9px] font-bold uppercase text-sky-300">
                          {m.stage}
                        </span>
                        <span className="text-[10px] text-sky-300/80">{formatShortDate(m.date)}</span>
                      </div>
                      <div className="flex items-center gap-2.5 font-display font-black text-white">
                        <span className="inline-flex items-center gap-1.5">
                          <CountryFlag code={h?.flag} size="xs" primaryColor={h?.primaryColor} secondaryColor={h?.secondaryColor} />
                          {h?.name}
                        </span>
                        <span className="px-2.5 py-0.5 rounded bg-[#081a42] border border-sky-700 font-pixel text-[10px] text-yellow-300">
                          {m.played ? `${m.homeGoals} - ${m.awayGoals}` : 'VS'}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          {a?.name}
                          <CountryFlag code={a?.flag} size="xs" primaryColor={a?.primaryColor} secondaryColor={a?.secondaryColor} />
                        </span>
                      </div>
                      {m.played && m.scorers.length > 0 && (
                        <div className="w-full text-[10px] text-sky-300/85 pt-1 border-t border-white/5">
                          ⚽ Goles: {m.scorers.join(', ')}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-4 rounded-xl n3ds-panel p-4 space-y-3">
              <h4 className="text-xs font-pixel uppercase text-yellow-300 flex items-center gap-1.5">
                <Trophy size={14} /> PALMARÉS INTERNACIONAL
              </h4>
              {intl.championsHistory.length === 0 ? (
                <div className="p-4 rounded-xl bg-[#040d22] border border-sky-900 text-xs text-sky-300/80">
                  Aún no se ha coronado ningún campeón internacional en esta partida. Los campeones de Copa Asiática y Mundial FFI quedarán registrados aquí.
                </div>
              ) : (
                <div className="space-y-2 max-h-[340px] overflow-y-auto">
                  {intl.championsHistory.map((c, idx) => (
                    <div
                      key={`${c.seasonLabel}-${c.competitionName}-${idx}`}
                      className="p-3 rounded-xl bg-[#040d22] border border-yellow-400/40 text-xs"
                    >
                      <div className="text-[10px] font-bold text-sky-300">{c.seasonLabel} · {c.competitionName}</div>
                      <div className="text-sm font-display font-black text-yellow-300 mt-0.5 flex items-center gap-2">
                        <CountryFlag code={c.championFlag} size="sm" />
                        <span>{c.championName}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================= TAB 2: NATIONAL CALL-UP (STRICT NATIONALITY FILTER) ================= */}
      {innerTab === 'japan' && activeCallupTeam && (
        <div className="space-y-4">
          <div className="rounded-xl n3ds-panel p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-display font-black uppercase text-yellow-300 flex items-center gap-2">
                <CountryFlag
                  code={activeCallupTeam.flag}
                  size="sm"
                  primaryColor={activeCallupTeam.primaryColor}
                  secondaryColor={activeCallupTeam.secondaryColor}
                />
                <span>
                  Convocatoria de {activeCallupTeam.name} ({calledUpPlayers.length}/16 · {eligiblePlayersForActiveTeam.length} elegibles con nacionalidad {activeCallupTeam.country})
                </span>
              </h4>
              <p className="text-xs text-sky-200/85 mt-0.5">
                {canEditActiveCallup
                  ? `Solo se pueden convocar jugadores con nacionalidad ${activeCallupTeam.country}. Haz clic abajo para convocar o descartar.`
                  : `Selecciona "Dirigir: ${activeCallupTeam.name}" arriba si quieres gestionar tú mismo su convocatoria.`}
              </p>
            </div>
            {canEditActiveCallup && (
              <button
                onClick={() => autoPickNationalSquad(activeCallupTeam.id)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-blue cursor-pointer"
              >
                <Wand2 size={14} /> Convocatoria Óptima Automática
              </button>
            )}
          </div>

          {/* Current called-up DB players */}
          {calledUpPlayers.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {calledUpPlayers.map((p) => {
                const club = career.database.teams.find((t) => t.id === p.teamId);
                const isUserClub = !isNationalOnly && p.teamId === userTeam.id;
                return (
                  <div
                    key={p.id}
                    className={`p-3 rounded-xl border-2 flex items-center justify-between gap-2 ${
                      isUserClub ? 'n3ds-panel-gold' : 'n3ds-panel'
                    }`}
                  >
                    <button
                      onClick={() => setSelectedPlayerModalId(p.id)}
                      className="flex items-center gap-2.5 text-left min-w-0 cursor-pointer"
                    >
                      <PlayerAvatar player={p} kitColor={club?.primaryColor || activeCallupTeam.primaryColor} size="sm" />
                      <div className="min-w-0">
                        <div className="text-xs font-display font-black text-white truncate flex items-center gap-1">
                          <CountryFlag code={p.nationality || 'JP'} size="xs" />
                          <span className="truncate">{p.name}</span>
                        </div>
                        <div className="flex items-center gap-1 mt-0.5">
                          <span className={`px-1.5 py-0.2 rounded border text-[9px] font-bold ${getPositionColors(p.position)}`}>
                            {p.position}
                          </span>
                          <span className="text-[10px] text-sky-300 truncate">{club?.shortName || 'Libre'}</span>
                        </div>
                      </div>
                    </button>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isUserClub && (
                        <span className="px-1.5 py-0.5 rounded bg-yellow-400 text-slate-950 font-pixel text-[7px]">
                          TUYO
                        </span>
                      )}
                      {canEditActiveCallup && (
                        <button
                          onClick={() => toggleNationalCallupPlayer(activeCallupTeam.id, p.id)}
                          className="px-2 py-1 rounded bg-rose-500/25 border border-rose-400 text-rose-200 text-[10px] font-bold cursor-pointer"
                          title="Desconvocar"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-[#040d22] border border-sky-800 text-xs text-sky-200">
              No hay jugadores de la base de datos con nacionalidad <strong>{activeCallupTeam.country}</strong> convocados todavía (la selección competirá apoyándose en sus estrellas internacionales). Puedes crear o asignar nacionalidades en el Editor Total.
            </div>
          )}

          {/* Manager Call-up Selector Pool (STRICTLY filtered by matching nationality!) */}
          {canEditActiveCallup && (
            <div className="rounded-xl n3ds-panel p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h4 className="text-xs font-pixel uppercase text-sky-300">
                  JUGADORES ELEGIBLES ({activeCallupTeam.country.toUpperCase()} · {eligiblePlayersForActiveTeam.length})
                </h4>
                <div className="relative">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-sky-400" />
                  <input
                    value={callupSearch}
                    onChange={(e) => setCallupSearch(e.target.value)}
                    placeholder="Filtrar jugador elegible..."
                    className="pl-8 pr-3 py-1.5 rounded-lg bg-[#040d22] border border-[#2563eb] text-xs text-white outline-none"
                  />
                </div>
              </div>

              {callupPool.length === 0 ? (
                <p className="text-xs text-sky-300/80">
                  No hay jugadores disponibles con nacionalidad {activeCallupTeam.country} que coincidan con el filtro.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[300px] overflow-y-auto pr-1">
                  {callupPool.map((p) => {
                    const isCalled = activeCallupIds.includes(p.id);
                    const club = career.database.teams.find((t) => t.id === p.teamId);
                    return (
                      <button
                        key={p.id}
                        onClick={() => toggleNationalCallupPlayer(activeCallupTeam.id, p.id)}
                        className={`p-2 rounded-xl border text-left flex items-center justify-between gap-2 text-xs cursor-pointer transition ${
                          isCalled
                            ? 'bg-emerald-500/15 border-emerald-400 text-white'
                            : 'bg-[#040d22] border-sky-900 hover:border-sky-400 text-sky-100'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <CountryFlag code={p.nationality || 'JP'} size="xs" />
                          <span className={`px-1.5 py-0.5 rounded border text-[9px] font-bold ${getPositionColors(p.position)}`}>
                            {p.position}
                          </span>
                          <div className="min-w-0">
                            <div className="font-bold truncate">{p.name}</div>
                            <div className="text-[10px] text-sky-300/80 truncate">
                              {club?.name || 'Agente Libre'} · {getCountryNameEs(p.nationality)}
                            </div>
                          </div>
                        </div>
                        <span className="shrink-0">
                          {isCalled ? (
                            <Check size={14} className="text-emerald-400" />
                          ) : (
                            <Plus size={14} className="text-sky-300" />
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 3: NATIONAL TEAMS ROSTER DIRECTORY ================= */}
      {innerTab === 'nations' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {intl.teams.map((nt) => (
            <div
              key={nt.id}
              className={`rounded-2xl p-4 space-y-3 border-2 ${
                nt.isJapan ? 'n3ds-panel-gold' : 'n3ds-panel'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <CountryFlag
                    code={nt.flag}
                    size="lg"
                    primaryColor={nt.primaryColor}
                    secondaryColor={nt.secondaryColor}
                  />
                  <div>
                    <div className="text-sm font-display font-black uppercase text-white">{nt.name}</div>
                    <div className="text-[11px] text-sky-300">
                      {nt.country} · {nt.confederation} · Entr. {nt.coachName}
                    </div>
                  </div>
                </div>
                <div className="px-2.5 py-1 rounded-lg bg-[#040d22] border border-yellow-400/60 font-pixel text-[9px] text-yellow-300">
                  OVR {nt.rating}
                </div>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-sky-900/70">
                <div className="text-[9px] font-pixel uppercase text-sky-300 flex items-center gap-1">
                  <Sparkles size={11} className="text-yellow-300" /> ESTRELLAS Y SUPERTÉCNICAS
                </div>
                {nt.stars.map((st) => (
                  <div
                    key={st.name}
                    className="px-2.5 py-1.5 rounded-lg bg-[#040d22] border border-sky-900/80 flex items-center justify-between gap-2 text-[11px]"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-white">{st.name}</span>{' '}
                      <span className="text-sky-400 text-[10px]">({st.position})</span>
                      <div className="text-[10px] text-purple-300 truncate">⚡ {st.signatureHissatsu}</div>
                    </div>
                    <span className="font-pixel text-[9px] text-yellow-300 shrink-0">{st.ovr}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
