import React, { useState } from 'react';
import { Award, Flame, Globe, Shield, Sparkles, Star, Trophy } from 'lucide-react';
import { useGame } from '../../store/GameContext';
import { computeStandings } from '../../engine/careerEngine';
import {
  getContinentalCompetitionsForLeague,
  getLeagueQualificationZone,
} from '../../engine/continentalEngine';
import { TeamBadge } from '../Layout/TeamBadge';
import { formatMoney } from '../../engine/utils';
import { InternationalCompetitionsPanel } from './InternationalCompetitionsPanel';
import { ContinentalCompetitionsPanel } from './ContinentalCompetitionsPanel';
import { DomesticCupsPanel } from './DomesticCupsPanel';

export const CompetitionsView: React.FC = () => {
  const { career, isNationalOnly, userTeam, setSelectedPlayerModalId, advanceToNextSeason } = useGame();
  const [compMode, setCompMode] = useState<'clubs' | 'cups' | 'continental' | 'international'>(
    isNationalOnly ? 'international' : 'clubs'
  );
  const [selectedCompId, setSelectedCompId] = useState(career.database.competitions[0]?.id || '');

  const comp =
    career.database.competitions.find((c) => c.id === selectedCompId) || career.database.competitions[0];
  const standings = comp ? computeStandings(comp, career.fixtures) : [];

  const topScorers = [...career.database.players]
    .filter((p) => p.seasonStats.goals > 0)
    .sort((a, b) => b.seasonStats.goals - a.seasonStats.goals)
    .slice(0, 8);

  const topAssists = [...career.database.players]
    .filter((p) => p.seasonStats.assists > 0)
    .sort((a, b) => b.seasonStats.assists - a.seasonStats.assists)
    .slice(0, 8);

  const topHissatsu = [...career.database.players]
    .filter((p) => p.seasonStats.hissatsuUsed > 0)
    .sort((a, b) => b.seasonStats.hissatsuUsed - a.seasonStats.hissatsuUsed)
    .slice(0, 8);

  const seasonDone =
    career.fixtures.filter((f) => !f.isFriendly).length > 0 &&
    career.fixtures.filter((f) => !f.isFriendly).every((f) => f.played);

  return (
    <div className="p-6 max-w-[1600px] mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-display font-black uppercase text-white n3ds-text-shadow flex items-center gap-2">
            {compMode === 'international' ? (
              <Globe size={22} className="text-sky-400" />
            ) : compMode === 'continental' ? (
              <Star size={22} className="text-yellow-300 fill-yellow-300" />
            ) : compMode === 'cups' ? (
              <Award size={22} className="text-yellow-300" />
            ) : (
              <Trophy size={22} className="text-amber-400" />
            )}
            {compMode === 'international'
              ? 'Selecciones Nacionales (FFI)'
              : compMode === 'continental'
              ? 'Competiciones Continentales de Clubes'
              : compMode === 'cups'
              ? 'Copas Nacionales de Liga'
              : comp?.name || 'Competiciones'}
          </h2>
          <p className="text-xs text-slate-400">
            {compMode === 'international'
              ? `Temporada ${career.season} · Mundial Fútbol Frontier Internacional y Copa Asiática FFI`
              : compMode === 'continental'
              ? `Temporada ${career.season} · Competiciones continentales configuradas en la BD con acceso mediante Liga`
              : compMode === 'cups'
              ? `Temporada ${career.season} · Torneos eliminatorios de cada liga con partidos en directo y tanda de penaltis`
              : `Temporada ${career.season} · Premio campeón: ${
                  comp ? formatMoney(comp.prizeMoney, career.database.rules.currencySymbol) : '-'
                }`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setCompMode('clubs')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs n3ds-btn cursor-pointer ${
              compMode === 'clubs' ? 'n3ds-btn-gold' : 'n3ds-btn-steel'
            }`}
          >
            <Trophy size={14} /> Liga
          </button>
          <button
            onClick={() => setCompMode('cups')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs n3ds-btn cursor-pointer ${
              compMode === 'cups' ? 'n3ds-btn-gold' : 'n3ds-btn-steel'
            }`}
          >
            <Award size={14} /> Copas
          </button>
          <button
            onClick={() => setCompMode('continental')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs n3ds-btn cursor-pointer ${
              compMode === 'continental' ? 'n3ds-btn-gold' : 'n3ds-btn-steel'
            }`}
          >
            <Star size={14} /> Champions / Continental
          </button>
          <button
            onClick={() => setCompMode('international')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs n3ds-btn cursor-pointer ${
              compMode === 'international' ? 'n3ds-btn-gold' : 'n3ds-btn-steel'
            }`}
          >
            <Globe size={14} /> Selecciones (FFI)
          </button>

          {compMode === 'clubs' && career.database.competitions.length > 1 && (
            <select
              value={comp?.id}
              onChange={(e) => setSelectedCompId(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-semibold text-white"
            >
              {career.database.competitions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
          {compMode === 'clubs' && seasonDone && (
            <button
              onClick={advanceToNextSeason}
              className="px-4 py-2 rounded-xl text-xs font-black bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer"
            >
              Siguiente Temporada ({career.season + 1})
            </button>
          )}
        </div>
      </div>

      {compMode === 'international' ? (
        <InternationalCompetitionsPanel />
      ) : compMode === 'continental' ? (
        <ContinentalCompetitionsPanel />
      ) : compMode === 'cups' ? (
        <DomesticCupsPanel />
      ) : (
        <>

      {/* Full Standings Table */}
      <div className="rounded-xl n3ds-panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#05112c] text-sky-300 font-display uppercase text-[10px] border-b-2 border-[#1e40af]">
              <tr>
                <th className="py-3 pl-5 text-left">Pos</th>
                <th className="py-3 text-left">Equipo</th>
                <th className="py-3 text-center">PJ</th>
                <th className="py-3 text-center">G</th>
                <th className="py-3 text-center">E</th>
                <th className="py-3 text-center">P</th>
                <th className="py-3 text-center">GF</th>
                <th className="py-3 text-center">GC</th>
                <th className="py-3 text-center">DG</th>
                <th className="py-3 text-center">Forma</th>
                <th className="py-3 pr-5 text-right">PTS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {standings.map((row, idx) => {
                const t = career.database.teams.find((tm) => tm.id === row.teamId);
                const isUser = !isNationalOnly && row.teamId === userTeam.id;
                const posNum = idx + 1;
                const zone = comp
                  ? getLeagueQualificationZone(career.database, comp.id, posNum)
                  : null;
                const zoneBorder = isUser
                  ? 'border-l-4 border-l-amber-400'
                  : zone?.tier === 'champions'
                  ? 'border-l-4 border-l-sky-400'
                  : zone?.tier === 'europa'
                  ? 'border-l-4 border-l-orange-400'
                  : zone?.tier === 'conference'
                  ? 'border-l-4 border-l-emerald-400'
                  : 'border-l-4 border-l-transparent';

                return (
                  <tr
                    key={row.teamId}
                    className={`${zoneBorder} ${
                      isUser
                        ? 'bg-blue-600/20'
                        : idx === 0
                        ? 'bg-amber-500/8'
                        : 'hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="py-3 pl-4 font-black text-slate-300">
                      <div className="flex items-center gap-1.5">
                        {idx === 0 ? (
                          <span className="text-amber-400">🏆 1</span>
                        ) : (
                          <span>{posNum}</span>
                        )}
                        {zone && (
                          <span
                            title={`Clasifica a ${zone.name}`}
                            className={`text-[9px] font-pixel px-1 py-0.2 rounded border ${
                              zone.tier === 'champions'
                                ? 'bg-sky-500/25 border-sky-400/70 text-sky-200'
                                : zone.tier === 'europa'
                                ? 'bg-orange-500/25 border-orange-400/70 text-orange-200'
                                : 'bg-emerald-500/25 border-emerald-400/70 text-emerald-200'
                            }`}
                          >
                            {zone.tier === 'champions' ? '★' : zone.tier === 'europa' ? '◆' : '●'}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3">
                      <div className="flex items-center gap-2.5">
                        <TeamBadge team={t} size="sm" />
                        <div>
                          <div className={`font-bold ${isUser ? 'text-amber-300' : 'text-white'}`}>{t?.name}</div>
                          <div className="text-[10px] text-slate-500">{t?.city}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 text-center font-mono text-slate-300">{row.played}</td>
                    <td className="py-3 text-center font-mono text-emerald-400">{row.won}</td>
                    <td className="py-3 text-center font-mono text-slate-400">{row.drawn}</td>
                    <td className="py-3 text-center font-mono text-rose-400">{row.lost}</td>
                    <td className="py-3 text-center font-mono text-slate-300">{row.goalsFor}</td>
                    <td className="py-3 text-center font-mono text-slate-400">{row.goalsAgainst}</td>
                    <td className="py-3 text-center font-mono font-bold text-slate-200">
                      {row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}
                    </td>
                    <td className="py-3">
                      <div className="flex items-center justify-center gap-1">
                        {row.form.length > 0 ? (
                          row.form.map((f, i) => (
                            <span
                              key={i}
                              className={`w-5 h-5 rounded text-[10px] font-black flex items-center justify-center ${
                                f === 'W'
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                  : f === 'D'
                                  ? 'bg-slate-700 text-slate-300'
                                  : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                              }`}
                            >
                              {f === 'W' ? 'G' : f === 'D' ? 'E' : 'P'}
                            </span>
                          ))
                        ) : (
                          <span className="text-slate-600">-</span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 pr-5 text-right text-base font-black text-white">{row.points}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {/* Dynamic Continental Qualification Zones Legend */}
        {comp && getContinentalCompetitionsForLeague(career.database, comp.id).length > 0 && (
          <div className="px-5 py-3 bg-[#040e26] border-t border-[#1e40af] flex flex-wrap items-center justify-between gap-3 text-[11px]">
            <div className="flex flex-wrap items-center gap-4">
              {getContinentalCompetitionsForLeague(career.database, comp.id).map((tpl) => (
                <span key={tpl.id} className="inline-flex items-center gap-1.5 text-sky-200 font-semibold">
                  <span
                    className={`w-3 h-3 rounded-sm inline-block ${
                      tpl.tier === 'champions'
                        ? 'bg-sky-400'
                        : tpl.tier === 'europa'
                        ? 'bg-orange-400'
                        : 'bg-emerald-400'
                    }`}
                  />
                  {tpl.tier === 'champions' ? '★' : tpl.tier === 'europa' ? '◆' : '●'}{' '}
                  {tpl.qualifyFromPos}º–{tpl.qualifyToPos}º: <strong className="text-white">{tpl.name}</strong>
                </span>
              ))}
            </div>
            <button
              onClick={() => setCompMode('continental')}
              className="text-xs font-display font-bold text-yellow-300 hover:underline cursor-pointer"
            >
              Ver Competiciones Continentales →
            </button>
          </div>
        )}
      </div>

      {/* Individual Leaderboards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2 mb-3">
            <Flame size={16} className="text-rose-400" /> Máximos Goleadores
          </h3>
          <div className="space-y-2">
            {topScorers.length > 0 ? (
              topScorers.map((p, idx) => {
                const t = career.database.teams.find((tm) => tm.id === p.teamId);
                return (
                  <button
                    key={p.id}
                    onClick={() => setSelectedPlayerModalId(p.id)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-slate-950/60 hover:bg-slate-800/70 text-xs cursor-pointer"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <span className="text-slate-500 font-bold w-4">{idx + 1}.</span>
                      <span className="font-bold text-white truncate">{p.name}</span>
                      <span className="text-[10px] text-slate-400">{t?.shortName}</span>
                    </span>
                    <span className="font-black text-amber-400">{p.seasonStats.goals}</span>
                  </button>
                );
              })
            ) : (
              <p className="text-xs text-slate-500">Aún no se han marcado goles esta temporada.</p>
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2 mb-3">
            <Award size={16} className="text-sky-400" /> Máximos Asistentes
          </h3>
          <div className="space-y-2">
            {topAssists.length > 0 ? (
              topAssists.map((p, idx) => {
                const t = career.database.teams.find((tm) => tm.id === p.teamId);
                return (
                  <button
                    key={p.id}
                    onClick={() => setSelectedPlayerModalId(p.id)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-slate-950/60 hover:bg-slate-800/70 text-xs cursor-pointer"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <span className="text-slate-500 font-bold w-4">{idx + 1}.</span>
                      <span className="font-bold text-white truncate">{p.name}</span>
                      <span className="text-[10px] text-slate-400">{t?.shortName}</span>
                    </span>
                    <span className="font-black text-sky-400">{p.seasonStats.assists}</span>
                  </button>
                );
              })
            ) : (
              <p className="text-xs text-slate-500">Sin asistencias registradas aún.</p>
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2 mb-3">
            <Sparkles size={16} className="text-amber-400" /> Reyes de las Supertécnicas
          </h3>
          <div className="space-y-2">
            {topHissatsu.length > 0 ? (
              topHissatsu.map((p, idx) => {
                const t = career.database.teams.find((tm) => tm.id === p.teamId);
                return (
                  <button
                    key={p.id}
                    onClick={() => setSelectedPlayerModalId(p.id)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-slate-950/60 hover:bg-slate-800/70 text-xs cursor-pointer"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <span className="text-slate-500 font-bold w-4">{idx + 1}.</span>
                      <span className="font-bold text-white truncate">{p.name}</span>
                      <span className="text-[10px] text-slate-400">{t?.shortName}</span>
                    </span>
                    <span className="font-black text-purple-400 flex items-center gap-1">
                      <Shield size={11} /> {p.seasonStats.hissatsuUsed}
                    </span>
                  </button>
                );
              })
            ) : (
              <p className="text-xs text-slate-500">Sin supertécnicas usadas aún.</p>
            )}
          </div>
        </div>
      </div>
        </>
      )}
    </div>
  );
};
