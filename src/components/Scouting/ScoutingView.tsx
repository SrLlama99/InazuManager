import React, { useMemo, useState } from 'react';
import {
  Binoculars,
  CheckCircle2,
  Clock,
  Eye,
  Search,
  Sparkles,
  UserMinus,
  UserPlus,
  X,
} from 'lucide-react';
import { useGame } from '../../store/GameContext';
import { Position, Scout } from '../../types/game';
import { INITIAL_SCOUTS } from '../../data/initialDatabase';
import { formatMoney, getPositionColors } from '../../engine/utils';
import { CAREER_START_DATE, diffDays, formatShortDate } from '../../engine/calendarEngine';
import { getMaskedPlayerIntel, getScoutDaysRequired } from '../../engine/scoutingEngine';
import { PlayerAvatar } from '../Layout/PlayerAvatar';
import { ElementBadge } from '../Layout/ElementBadge';

const SPECIALTY_COLORS: Record<Scout['specialty'], string> = {
  General: 'bg-sky-500/20 text-sky-200 border-sky-400/50',
  Promesas: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50',
  Supertécnicas: 'bg-purple-500/20 text-purple-200 border-purple-400/50',
  Portería: 'bg-amber-500/20 text-amber-200 border-amber-400/50',
  Ataque: 'bg-rose-500/20 text-rose-200 border-rose-400/50',
  Defensa: 'bg-blue-500/20 text-blue-200 border-blue-400/50',
};

const ScoutStatBar: React.FC<{ label: string; value: number; color: string }> = ({
  label,
  value,
  color,
}) => (
  <div className="flex items-center gap-2 text-[11px]">
    <span className="w-24 text-sky-200 font-display font-bold uppercase">{label}</span>
    <div className="flex-1 h-2.5 rounded-sm n3ds-stat-track">
      <div className={`h-full n3ds-stat-fill ${color}`} style={{ width: `${value}%` }} />
    </div>
    <span className="w-7 text-right font-pixel text-[9px] text-yellow-300">{value}</span>
  </div>
);

export const ScoutingView: React.FC = () => {
  const {
    career,
    userTeam,
    hireScout,
    fireScout,
    assignScoutToPlayer,
    cancelScoutingAssignment,
    setSelectedPlayerModalId,
    openConfirmDialog,
  } = useGame();

  const allScouts =
    career.database.scouts && career.database.scouts.length > 0
      ? career.database.scouts
      : INITIAL_SCOUTS;
  const hiredScouts = allScouts.filter((s) => s.teamId === userTeam.id);
  const availableScouts = allScouts.filter((s) => s.teamId === null);
  const activeAssignments = career.activeScouting || [];
  const curDate = career.currentDate || CAREER_START_DATE;
  const sym = career.database.rules.currencySymbol;

  const [tab, setTab] = useState<'my_scouts' | 'hire' | 'players'>(
    hiredScouts.length === 0 ? 'hire' : 'players'
  );
  const [search, setSearch] = useState('');
  const [posFilter, setPosFilter] = useState<Position | 'ALL'>('ALL');
  const [knowledgeFilter, setKnowledgeFilter] = useState<'all' | 'unscouted' | 'scouted'>('all');
  const [selectedScoutId, setSelectedScoutId] = useState<string>('');
  const [scoutListLimit, setScoutListLimit] = useState<number>(60);

  const busyScoutIds = new Set(activeAssignments.map((a) => a.scoutId));
  const freeHiredScouts = hiredScouts.filter((s) => !busyScoutIds.has(s.id));
  const effectiveScoutId =
    freeHiredScouts.find((s) => s.id === selectedScoutId)?.id || freeHiredScouts[0]?.id || '';

  const externalPlayers = useMemo(() => {
    return career.database.players
      .filter((p) => {
        if (p.teamId === userTeam.id) return false;
        if (posFilter !== 'ALL' && p.position !== posFilter) return false;
        if (search && !p.name.toLowerCase().includes(search.toLowerCase())) return false;
        const k = career.scoutedPlayers?.[p.id]?.knowledge ?? 0;
        if (knowledgeFilter === 'unscouted' && k >= 90) return false;
        if (knowledgeFilter === 'scouted' && k < 40) return false;
        return true;
      })
      .sort((a, b) => {
        const ka = career.scoutedPlayers?.[a.id]?.knowledge ?? 0;
        const kb = career.scoutedPlayers?.[b.id]?.knowledge ?? 0;
        if (kb !== ka) return kb - ka;
        return a.name.localeCompare(b.name);
      });
  }, [career.database.players, career.scoutedPlayers, userTeam.id, posFilter, search, knowledgeFilter]);

  const scoutedCount = Object.values(career.scoutedPlayers || {}).filter((r) => r.knowledge >= 40).length;

  return (
    <div className="p-6 max-w-[1600px] mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-display font-black uppercase text-white n3ds-text-shadow flex items-center gap-2">
            <Binoculars size={22} className="text-yellow-300" />
            Red de Ojeadores e Informes
          </h2>
          <p className="text-xs text-sky-200">
            Ojeadores contratados: <strong className="text-yellow-300">{hiredScouts.length}</strong> · Misiones activas:{' '}
            <strong className="text-sky-300">{activeAssignments.length}</strong> · Jugadores con informe:{' '}
            <strong className="text-emerald-300">{scoutedCount}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'players', label: `Ojear Jugadores (${scoutedCount})` },
              { id: 'my_scouts', label: `Mis Ojeadores (${hiredScouts.length})` },
              { id: 'hire', label: `Contratar Ojeadores (${availableScouts.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2 rounded-lg text-xs n3ds-btn cursor-pointer ${
                tab === t.id ? 'n3ds-btn-gold' : 'n3ds-btn-steel'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Warning banner if 0 scouts hired */}
      {hiredScouts.length === 0 && (
        <div className="rounded-xl n3ds-panel-gold p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Sparkles size={24} className="text-yellow-300 shrink-0" />
            <div>
              <div className="text-sm font-display font-black uppercase text-white">
                ¡Aún no tienes ojeadores contratados!
              </div>
              <p className="text-xs text-sky-200">
                Los jugadores que no pertenecen a {userTeam.name} tienen sus atributos, potencial y Supertécnicas ocultos hasta que envíes un ojeador.
              </p>
            </div>
          </div>
          <button
            onClick={() => setTab('hire')}
            className="px-4 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-gold cursor-pointer"
          >
            Contratar Primer Ojeador ▶
          </button>
        </div>
      )}

      {/* TAB 1: HIRED SCOUTS & ACTIVE MISSIONS */}
      {tab === 'my_scouts' && (
        <div className="space-y-5">
          {hiredScouts.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {hiredScouts.map((s) => {
                const assign = activeAssignments.find((a) => a.scoutId === s.id);
                const targetPlayer = assign
                  ? career.database.players.find((p) => p.id === assign.playerId)
                  : null;
                const daysLeft = assign ? Math.max(1, diffDays(curDate, assign.finishDate)) : 0;

                return (
                  <div key={s.id} className="rounded-xl n3ds-panel p-4 flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-base font-display font-black text-white">{s.name}</h3>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold border ${SPECIALTY_COLORS[s.specialty]}`}
                            >
                              {s.specialty}
                            </span>
                          </div>
                          <div className="text-[11px] text-sky-300 mt-0.5">
                            {s.age} años · Salario: {formatMoney(s.wage, sym)}/sem
                          </div>
                        </div>
                        <button
                          onClick={() => {
                            openConfirmDialog({
                              title: 'Despedir Ojeador',
                              message: `¿Despedir al ojeador ${s.name}?`,
                              detail:
                                'Dejará de formar parte de tu red de ojeo y se cancelarán los informes que tenga en curso.',
                              confirmLabel: 'Sí, Despedir',
                              variant: 'danger',
                              onConfirm: () => fireScout(s.id),
                            });
                          }}
                          className="p-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/50 text-rose-300 cursor-pointer"
                          title="Despedir ojeador"
                        >
                          <UserMinus size={14} />
                        </button>
                      </div>

                      <p className="text-xs text-sky-100/80">{s.bio}</p>

                      <div className="space-y-1.5 bg-[#040e26] p-3 rounded-xl border border-[#1e40af]">
                        <ScoutStatBar label="Calidad Act." value={s.stats.judgingAbility} color="bg-yellow-400" />
                        <ScoutStatBar label="Potencial" value={s.stats.judgingPotential} color="bg-emerald-400" />
                        <ScoutStatBar label="Velocidad" value={s.stats.speed} color="bg-sky-400" />
                        <ScoutStatBar label="Técnicas" value={s.stats.tactics} color="bg-purple-400" />
                      </div>
                    </div>

                    {assign && targetPlayer ? (
                      <div className="p-3 rounded-xl bg-blue-600/20 border-2 border-sky-400 flex items-center justify-between gap-2 text-xs">
                        <div>
                          <div className="font-bold text-yellow-300 flex items-center gap-1.5">
                            <Clock size={13} /> Ojeando a {targetPlayer.name} ({assign.mode})
                          </div>
                          <div className="text-[10px] text-sky-200 mt-0.5">
                            Entrega: {formatShortDate(assign.finishDate)} ({daysLeft}d restantes)
                          </div>
                        </div>
                        <button
                          onClick={() => cancelScoutingAssignment(assign.id)}
                          className="p-1.5 rounded-lg bg-rose-500/25 text-rose-200 cursor-pointer"
                          title="Cancelar misión"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ) : (
                      <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/50 text-xs font-bold text-emerald-300 flex items-center justify-between">
                        <span className="flex items-center gap-1.5">
                          <CheckCircle2 size={14} /> Disponible ({getScoutDaysRequired(s, 'rapido')}d rápido /{' '}
                          {getScoutDaysRequired(s, 'completo')}d completo)
                        </span>
                        <button
                          onClick={() => {
                            setSelectedScoutId(s.id);
                            setTab('players');
                          }}
                          className="px-2.5 py-1 rounded bg-emerald-400 text-slate-950 font-black text-[10px] cursor-pointer"
                        >
                          Asignar
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl n3ds-panel p-10 text-center space-y-3">
              <Binoculars size={36} className="mx-auto text-sky-400" />
              <div className="text-base font-display font-black uppercase text-white">
                No tienes ojeadores en plantilla
              </div>
              <button
                onClick={() => setTab('hire')}
                className="px-5 py-2.5 rounded-xl text-xs n3ds-btn n3ds-btn-gold cursor-pointer"
              >
                Ir a Contratar Ojeadores
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: HIRE SCOUTS */}
      {tab === 'hire' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {availableScouts.map((s) => {
            const canAfford = career.database.rules.allowNegativeBudget || userTeam.budget >= s.signingFee;
            return (
              <div key={s.id} className="rounded-xl n3ds-panel p-4 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-display font-black text-white">{s.name}</h3>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold border ${SPECIALTY_COLORS[s.specialty]}`}
                        >
                          {s.specialty}
                        </span>
                      </div>
                      <div className="text-[11px] text-sky-300 mt-0.5">
                        {s.age} años · Informe: {getScoutDaysRequired(s, 'rapido')}–
                        {getScoutDaysRequired(s, 'completo')} días
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-sky-100/80">{s.bio}</p>

                  <div className="space-y-1.5 bg-[#040e26] p-3 rounded-xl border border-[#1e40af]">
                    <ScoutStatBar label="Calidad Act." value={s.stats.judgingAbility} color="bg-yellow-400" />
                    <ScoutStatBar label="Potencial" value={s.stats.judgingPotential} color="bg-emerald-400" />
                    <ScoutStatBar label="Velocidad" value={s.stats.speed} color="bg-sky-400" />
                    <ScoutStatBar label="Técnicas" value={s.stats.tactics} color="bg-purple-400" />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#1e40af]">
                  <div>
                    <div className="text-xs font-black text-yellow-300">
                      Firma: {formatMoney(s.signingFee, sym)}
                    </div>
                    <div className="text-[10px] text-sky-300">
                      Salario: {formatMoney(s.wage, sym)}/sem
                    </div>
                  </div>
                  <button
                    disabled={!canAfford}
                    onClick={() => hireScout(s.id)}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-gold disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <UserPlus size={14} /> Contratar
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 3: SCOUT PLAYERS & REPORTS */}
      {tab === 'players' && (
        <div className="space-y-4">
          <div className="rounded-xl n3ds-panel p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-sky-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar jugador..."
                  className="pl-8 pr-3 py-2 rounded-lg bg-[#040d22] border-2 border-[#2563eb] text-xs text-white"
                />
              </div>
              {(['ALL', 'PR', 'DF', 'MC', 'DL'] as const).map((pos) => (
                <button
                  key={pos}
                  onClick={() => setPosFilter(pos)}
                  className={`px-2.5 py-2 rounded-lg text-xs n3ds-btn cursor-pointer ${
                    posFilter === pos ? 'n3ds-btn-gold' : 'n3ds-btn-steel'
                  }`}
                >
                  {pos === 'ALL' ? 'Todos' : pos}
                </button>
              ))}
              <select
                value={knowledgeFilter}
                onChange={(e) => setKnowledgeFilter(e.target.value as typeof knowledgeFilter)}
                className="px-3 py-2 rounded-lg bg-[#040d22] border-2 border-[#2563eb] text-xs text-white"
              >
                <option value="all">Todos los informes</option>
                <option value="unscouted">Sin completar (&lt;90%)</option>
                <option value="scouted">Ya ojeados (&ge;40%)</option>
              </select>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-sky-300 font-bold">Ojeador activo:</span>
              {freeHiredScouts.length > 0 ? (
                <select
                  value={effectiveScoutId}
                  onChange={(e) => setSelectedScoutId(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-[#040d22] border-2 border-yellow-400 text-xs font-bold text-yellow-300"
                >
                  {freeHiredScouts.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.specialty} · {getScoutDaysRequired(s, 'rapido')}d / {getScoutDaysRequired(s, 'completo')}d)
                    </option>
                  ))}
                </select>
              ) : (
                <span className="px-3 py-1.5 rounded-lg bg-rose-500/20 border border-rose-400/50 text-rose-200 font-bold">
                  {hiredScouts.length === 0 ? 'Sin ojeadores contratados' : 'Todos ocupados'}
                </span>
              )}
            </div>
          </div>

          <div className="rounded-xl n3ds-panel overflow-hidden">
            <div className="overflow-x-auto max-h-[58vh]">
              <table className="w-full text-xs">
                <thead className="bg-[#05112c] text-sky-300 font-display uppercase text-[10px] border-b-2 border-[#1e40af] sticky top-0 z-10">
                  <tr>
                    <th className="py-3 pl-4 text-left">Jugador</th>
                    <th className="py-3 text-left">Club</th>
                    <th className="py-3 text-center">Pos</th>
                    <th className="py-3 text-center">Afinidad</th>
                    <th className="py-3 text-center">Conocimiento</th>
                    <th className="py-3 text-center">OVR / POT</th>
                    <th className="py-3 text-right">Valor Est.</th>
                    <th className="py-3 pr-4 text-right">Enviar Ojeador</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#173574]">
                  {externalPlayers.slice(0, scoutListLimit).map((p) => {
                    const club = career.database.teams.find((t) => t.id === p.teamId);
                    const intel = getMaskedPlayerIntel(p, userTeam.id, career.scoutedPlayers, sym);
                    const activeJob = activeAssignments.find((a) => a.playerId === p.id);

                    return (
                      <tr key={p.id} className="hover:bg-[#0e265c]/55">
                        <td className="py-2.5 pl-4">
                          <button
                            onClick={() => setSelectedPlayerModalId(p.id)}
                            className="flex items-center gap-2.5 text-left cursor-pointer"
                          >
                            <PlayerAvatar player={p} kitColor={club?.primaryColor || '#38bdf8'} size="sm" />
                            <div>
                              <div className="font-display font-bold text-white hover:text-yellow-300">
                                {p.name}
                              </div>
                              <div className="text-[10px] text-sky-300/80">{p.age} años</div>
                            </div>
                          </button>
                        </td>
                        <td className="py-2.5 text-sky-100 font-medium">
                          {club ? club.name : <span className="text-emerald-300 font-bold">Agente Libre</span>}
                        </td>
                        <td className="py-2.5 text-center">
                          <span className={`px-2 py-0.5 rounded font-bold border text-[10px] ${getPositionColors(p.position)}`}>
                            {p.position}
                          </span>
                        </td>
                        <td className="py-2.5 text-center">
                          <ElementBadge element={p.element} compact />
                        </td>
                        <td className="py-2.5 text-center">
                          <div className="w-20 mx-auto h-2.5 rounded-sm n3ds-stat-track">
                            <div
                              className={`h-full n3ds-stat-fill ${
                                intel.knowledge >= 90
                                  ? 'bg-emerald-400'
                                  : intel.knowledge >= 40
                                  ? 'bg-yellow-400'
                                  : 'bg-slate-600'
                              }`}
                              style={{ width: `${intel.knowledge}%` }}
                            />
                          </div>
                          <span className="text-[9px] font-pixel text-sky-300">{intel.knowledge}%</span>
                        </td>
                        <td className="py-2.5 text-center font-pixel text-[10px]">
                          <span className={intel.isFullyKnown ? 'text-yellow-300' : 'text-sky-300'}>
                            {intel.ovrLabel}
                          </span>
                          <span className="text-sky-500"> / </span>
                          <span className={intel.isFullyKnown ? 'text-emerald-300' : 'text-sky-400'}>
                            {intel.potLabel}
                          </span>
                        </td>
                        <td className="py-2.5 text-right font-semibold text-yellow-200">{intel.valueLabel}</td>
                        <td className="py-2.5 pr-4 text-right">
                          {activeJob ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-sky-500/20 border border-sky-400/60 text-sky-200 text-[10px] font-bold">
                              <Clock size={12} /> Ojeando ({formatShortDate(activeJob.finishDate)})
                            </span>
                          ) : intel.isFullyKnown ? (
                            <button
                              onClick={() => setSelectedPlayerModalId(p.id)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[10px] n3ds-btn n3ds-btn-green cursor-pointer"
                            >
                              <Eye size={12} /> Ver Informe
                            </button>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                disabled={!effectiveScoutId}
                                onClick={() => assignScoutToPlayer(effectiveScoutId, p.id, 'rapido')}
                                className="px-2.5 py-1.5 rounded-lg text-[10px] n3ds-btn n3ds-btn-steel disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                                title="Ojeo rápido (revela rangos)"
                              >
                                Rápido
                              </button>
                              <button
                                disabled={!effectiveScoutId}
                                onClick={() => assignScoutToPlayer(effectiveScoutId, p.id, 'completo')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] n3ds-btn n3ds-btn-blue disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                                title="Informe completo (revela atributos y Supertécnicas)"
                              >
                                <Binoculars size={12} /> Completo
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {externalPlayers.length > scoutListLimit && (
              <div className="p-3 bg-[#040e26] border-t border-[#1e40af] text-center">
                <button
                  onClick={() => setScoutListLimit((n) => n + 60)}
                  className="px-4 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-blue cursor-pointer"
                >
                  Mostrar más jugadores ({Math.min(scoutListLimit, externalPlayers.length)} / {externalPlayers.length})
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
