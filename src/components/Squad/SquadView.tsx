import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Award,
  Crown,
  Flag,
  Hash,
  Search,
  Shield,
  Sparkles,
  Target,
  Users,
  Wand2,
} from 'lucide-react';
import { useGame } from '../../store/GameContext';
import { Player, Position, TeamRoles } from '../../types/game';
import {
  calculatePlayerOverall,
  computeSuggestedTeamRoles,
  formatMoney,
  getPositionColors,
  resolveEffectiveTeamRoles,
} from '../../engine/utils';
import { PlayerAvatar } from '../Layout/PlayerAvatar';
import { ElementBadge } from '../Layout/ElementBadge';
import { CountryFlag } from '../Layout/CountryFlag';

type SortField = 'number' | 'name' | 'position' | 'overall' | 'fitness' | 'morale' | 'goals' | 'value';
type SquadSubTab = 'roster' | 'numbers' | 'roles';

export const SquadView: React.FC = () => {
  const {
    career,
    userTeam,
    setSelectedPlayerModalId,
    updatePlayerNumber,
    autoAssignTeamNumbers,
    updateTeamRoles,
  } = useGame();

  const [subTab, setSubTab] = useState<SquadSubTab>('roster');
  const [search, setSearch] = useState('');
  const [posFilter, setPosFilter] = useState<Position | 'ALL'>('ALL');
  const [sortBy, setSortBy] = useState<SortField>('overall');
  const [sortAsc, setSortAsc] = useState(false);
  const [numberDrafts, setNumberDrafts] = useState<Record<string, string>>({});

  const allSquadPlayers = useMemo(
    () => career.database.players.filter((p) => p.teamId === userTeam.id),
    [career.database.players, userTeam.id]
  );

  const effectiveRoles = useMemo(
    () => resolveEffectiveTeamRoles(userTeam, career.database.players),
    [userTeam, career.database.players]
  );

  const players = useMemo(() => {
    const list = allSquadPlayers.filter((p) => {
      if (posFilter !== 'ALL' && p.position !== posFilter) return false;
      if (search && !p.name.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });

    list.sort((a, b) => {
      let diff = 0;
      switch (sortBy) {
        case 'number':
          diff = a.number - b.number;
          break;
        case 'name':
          diff = a.name.localeCompare(b.name);
          break;
        case 'position':
          diff = a.position.localeCompare(b.position);
          break;
        case 'overall':
          diff = calculatePlayerOverall(a) - calculatePlayerOverall(b);
          break;
        case 'fitness':
          diff = a.fitness - b.fitness;
          break;
        case 'morale':
          diff = a.morale - b.morale;
          break;
        case 'goals':
          diff = a.seasonStats.goals - b.seasonStats.goals;
          break;
        case 'value':
          diff = a.value - b.value;
          break;
      }
      return sortAsc ? diff : -diff;
    });
    return list;
  }, [allSquadPlayers, posFilter, search, sortBy, sortAsc]);

  const playersByNumber = useMemo(
    () => [...allSquadPlayers].sort((a, b) => a.number - b.number || a.name.localeCompare(b.name)),
    [allSquadPlayers]
  );

  const toggleSort = (field: SortField) => {
    if (sortBy === field) setSortAsc(!sortAsc);
    else {
      setSortBy(field);
      setSortAsc(field === 'name' || field === 'number');
    }
  };

  const commitNumberDraft = (p: Player) => {
    const raw = numberDrafts[p.id];
    if (raw === undefined) return;
    const parsed = parseInt(raw, 10);
    setNumberDrafts((prev) => {
      const copy = { ...prev };
      delete copy[p.id];
      return copy;
    });
    if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 99 && parsed !== p.number) {
      updatePlayerNumber(p.id, parsed);
    }
  };

  const getPlayerRoleBadges = (playerId: string) => {
    const badges: { label: string; title: string; cls: string }[] = [];
    if (effectiveRoles.captainId === playerId) {
      badges.push({
        label: 'C',
        title: 'Primer Capitán',
        cls: 'bg-yellow-400 text-slate-950 border-yellow-100',
      });
    } else if (effectiveRoles.viceCaptainId === playerId) {
      badges.push({
        label: '2C',
        title: 'Segundo Capitán (Subcapitán)',
        cls: 'bg-slate-200 text-slate-950 border-white',
      });
    }
    if (effectiveRoles.freeKickTakerId === playerId) {
      badges.push({
        label: 'FAL',
        title: 'Lanzador de Faltas',
        cls: 'bg-sky-500/25 text-sky-200 border-sky-400/70',
      });
    }
    if (effectiveRoles.penaltyTakerId === playerId) {
      badges.push({
        label: 'PEN',
        title: 'Lanzador de Penaltis',
        cls: 'bg-rose-500/25 text-rose-200 border-rose-400/70',
      });
    }
    if (effectiveRoles.cornerTakerId === playerId) {
      badges.push({
        label: 'COR',
        title: 'Lanzador de Córners',
        cls: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/70',
      });
    }
    return badges;
  };

  const roleConfigs: {
    key: keyof TeamRoles;
    title: string;
    subtitle: string;
    effect: string;
    icon: React.ReactNode;
    accentBorder: string;
    statHint: (p: Player) => string;
    sortScore: (p: Player) => number;
  }[] = [
    {
      key: 'captainId',
      title: 'Primer Capitán',
      subtitle: 'Líder principal sobre el césped',
      effect: 'Aporta +3% de empuje y estabilidad en duelos y disparos cuando está en el campo.',
      icon: <Crown size={18} className="text-yellow-300" />,
      accentBorder: 'border-yellow-400',
      statHint: (p) => `OVR ${calculatePlayerOverall(p)} · Moral ${p.morale}%`,
      sortScore: (p) => calculatePlayerOverall(p) + (userTeam.lineup.includes(p.id) ? 8 : 0) + p.morale * 0.15,
    },
    {
      key: 'viceCaptainId',
      title: 'Segundo Capitán (Subcapitán)',
      subtitle: 'Asume el brazalete si el capitán descansa o sale',
      effect: 'Mantiene el bono de liderazgo cuando el Primer Capitán no está sobre el césped.',
      icon: <Award size={18} className="text-slate-200" />,
      accentBorder: 'border-slate-300',
      statHint: (p) => `OVR ${calculatePlayerOverall(p)} · Moral ${p.morale}%`,
      sortScore: (p) => calculatePlayerOverall(p) + (userTeam.lineup.includes(p.id) ? 8 : 0) + p.morale * 0.15,
    },
    {
      key: 'freeKickTakerId',
      title: 'Lanzador de Faltas',
      subtitle: 'Especialista en libres directos y centros a balón parado',
      effect: 'Ejecuta las faltas peligrosas del equipo con bonificación de precisión y efecto.',
      icon: <Target size={18} className="text-sky-300" />,
      accentBorder: 'border-sky-400',
      statHint: (p) => `Tiro ${p.attributes.kick} · Téc ${p.attributes.technique} · Ctrl ${p.attributes.control}`,
      sortScore: (p) =>
        (p.position === 'PR' ? -30 : 0) +
        p.attributes.kick * 0.5 +
        p.attributes.technique * 0.35 +
        p.attributes.control * 0.15,
    },
    {
      key: 'penaltyTakerId',
      title: 'Lanzador de Penaltis',
      subtitle: 'Responsable desde los 11 metros',
      effect: 'Lanza los penaltis a favor aprovechando su Tiro, Técnica y temple (Suerte).',
      icon: <Shield size={18} className="text-rose-400" />,
      accentBorder: 'border-rose-400',
      statHint: (p) => `Tiro ${p.attributes.kick} · Téc ${p.attributes.technique} · Suerte ${p.attributes.luck}`,
      sortScore: (p) =>
        (p.position === 'PR' ? -30 : 0) +
        p.attributes.kick * 0.55 +
        p.attributes.technique * 0.25 +
        p.attributes.luck * 0.2,
    },
    {
      key: 'cornerTakerId',
      title: 'Lanzador de Córners',
      subtitle: 'Saque de esquina al área para remates aéreos',
      effect: 'Sirve los saques de esquina buscando rematadores en el área rival.',
      icon: <Flag size={18} className="text-emerald-400" />,
      accentBorder: 'border-emerald-400',
      statHint: (p) => `Ctrl ${p.attributes.control} · Téc ${p.attributes.technique} · Reg ${p.attributes.dribble}`,
      sortScore: (p) =>
        (p.position === 'PR' ? -30 : 0) +
        p.attributes.control * 0.45 +
        p.attributes.technique * 0.4 +
        p.attributes.dribble * 0.15,
    },
  ];

  const handleRoleChange = (roleKey: keyof TeamRoles, playerId: string) => {
    const nextRoles: TeamRoles = { ...effectiveRoles, [roleKey]: playerId };
    // Avoid same player being both 1st and 2nd captain when squad has >= 2 players
    if (roleKey === 'captainId' && nextRoles.viceCaptainId === playerId) {
      const alt = allSquadPlayers.find((p) => p.id !== playerId);
      if (alt) nextRoles.viceCaptainId = alt.id;
    } else if (roleKey === 'viceCaptainId' && nextRoles.captainId === playerId) {
      const alt = allSquadPlayers.find((p) => p.id !== playerId);
      if (alt) nextRoles.captainId = alt.id;
    }
    updateTeamRoles(userTeam.id, nextRoles);
  };

  return (
    <div className="p-6 max-w-[1600px] mx-auto space-y-5">
      {/* Header + Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-display font-black uppercase text-white n3ds-text-shadow">
            Plantilla · {userTeam.name}
          </h2>
          <p className="text-xs text-sky-200/80">
            Gestiona jugadores, edita dorsales (1–99) y asigna capitanes y lanzadores a balón parado.
          </p>
        </div>

        {/* Sub-navigation */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setSubTab('roster')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs n3ds-btn cursor-pointer ${
              subTab === 'roster' ? 'n3ds-btn-gold' : 'n3ds-btn-steel'
            }`}
          >
            <Users size={14} /> Plantilla ({allSquadPlayers.length})
          </button>
          <button
            onClick={() => setSubTab('numbers')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs n3ds-btn cursor-pointer ${
              subTab === 'numbers' ? 'n3ds-btn-gold' : 'n3ds-btn-steel'
            }`}
          >
            <Hash size={14} /> Dorsales
          </button>
          <button
            onClick={() => setSubTab('roles')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs n3ds-btn cursor-pointer ${
              subTab === 'roles' ? 'n3ds-btn-gold' : 'n3ds-btn-steel'
            }`}
          >
            <Crown size={14} /> Capitanes y Roles
          </button>
        </div>
      </div>

      {/* ================= SUBTAB 1: ROSTER ================= */}
      {subTab === 'roster' && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-sky-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar jugador..."
                  className="pl-9 pr-3 py-2 rounded-lg bg-[#05122e] border-2 border-[#2563eb] text-xs text-white focus:outline-none focus:border-yellow-400"
                />
              </div>
              {(['ALL', 'PR', 'DF', 'MC', 'DL'] as const).map((pos) => (
                <button
                  key={pos}
                  onClick={() => setPosFilter(pos)}
                  className={`px-3 py-2 rounded-lg text-xs n3ds-btn cursor-pointer ${
                    posFilter === pos ? 'n3ds-btn-gold' : 'n3ds-btn-steel'
                  }`}
                >
                  {pos === 'ALL' ? 'Todos' : pos}
                </button>
              ))}
            </div>

            <div className="text-[11px] text-sky-300/85">
              Leyenda: <span className="px-1.5 py-0.5 rounded bg-yellow-400 text-slate-950 font-black text-[9px] mx-0.5">C</span> Capitán ·{' '}
              <span className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-950 font-black text-[9px] mx-0.5">2C</span> Subcapitán ·{' '}
              <span className="px-1.5 py-0.5 rounded bg-sky-500/25 text-sky-200 border border-sky-400/60 font-bold text-[9px] mx-0.5">FAL</span> Faltas ·{' '}
              <span className="px-1.5 py-0.5 rounded bg-rose-500/25 text-rose-200 border border-rose-400/60 font-bold text-[9px] mx-0.5">PEN</span> Penaltis ·{' '}
              <span className="px-1.5 py-0.5 rounded bg-emerald-500/25 text-emerald-200 border border-emerald-400/60 font-bold text-[9px] mx-0.5">COR</span> Córners
            </div>
          </div>

          <div className="rounded-xl n3ds-panel overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#05112c] text-sky-300 font-display uppercase text-[10px] border-b-2 border-[#1e40af]">
                  <tr>
                    <th className="py-3 pl-4 text-left cursor-pointer" onClick={() => toggleSort('number')}>
                      <span className="inline-flex items-center gap-1"># <ArrowUpDown size={11} /></span>
                    </th>
                    <th className="py-3 text-left cursor-pointer" onClick={() => toggleSort('name')}>
                      Jugador
                    </th>
                    <th className="py-3 text-center">Estado</th>
                    <th className="py-3 text-center cursor-pointer" onClick={() => toggleSort('position')}>
                      Pos
                    </th>
                    <th className="py-3 text-center">Afinidad</th>
                    <th className="py-3 text-center cursor-pointer" onClick={() => toggleSort('overall')}>
                      <span className="inline-flex items-center gap-1">OVR <ArrowUpDown size={11} /></span>
                    </th>
                    <th className="py-3 text-center">PE / PT</th>
                    <th className="py-3 text-center cursor-pointer" onClick={() => toggleSort('fitness')}>
                      Forma
                    </th>
                    <th className="py-3 text-center cursor-pointer" onClick={() => toggleSort('morale')}>
                      Moral
                    </th>
                    <th className="py-3 text-left">Supertécnicas</th>
                    <th className="py-3 text-center cursor-pointer" onClick={() => toggleSort('goals')}>
                      G / A
                    </th>
                    <th className="py-3 text-center">Contrato</th>
                    <th className="py-3 pr-4 text-right cursor-pointer" onClick={() => toggleSort('value')}>
                      Valor
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {players.map((p) => {
                    const ovr = calculatePlayerOverall(p);
                    const isStarter = userTeam.lineup.includes(p.id);
                    const isBench = userTeam.bench.includes(p.id);
                    const hNames = p.hissatsuIds
                      .map((id) => career.database.hissatsus.find((h) => h.id === id)?.name)
                      .filter(Boolean);
                    const roleBadges = getPlayerRoleBadges(p.id);

                    return (
                      <tr
                        key={p.id}
                        onClick={() => setSelectedPlayerModalId(p.id)}
                        className="hover:bg-slate-800/55 transition cursor-pointer"
                      >
                        <td className="py-2.5 pl-4 font-pixel text-[10px] text-yellow-300">{p.number}</td>
                        <td className="py-2.5">
                          <div className="flex items-center gap-2.5">
                            <PlayerAvatar player={p} kitColor={userTeam.primaryColor} size="sm" />
                            <div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-bold text-white">{p.name}</span>
                                {roleBadges.map((b) => (
                                  <span
                                    key={b.label}
                                    title={b.title}
                                    className={`px-1.5 py-0.2 rounded border text-[9px] font-black leading-tight ${b.cls}`}
                                  >
                                    {b.label}
                                  </span>
                                ))}
                              </div>
                              <div className="text-[11px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                                <CountryFlag code={p.nationality || 'JP'} size="xs" />
                                <span>{p.age} años · Pot. {p.potential}</span>
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 text-center">
                          {isStarter ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                              Titular
                            </span>
                          ) : isBench ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/20 text-sky-300 border border-sky-500/30">
                              Suplente
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-800 text-slate-400">
                              Reserva
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 text-center">
                          <span className={`px-2 py-0.5 rounded font-bold border text-[11px] ${getPositionColors(p.position)}`}>
                            {p.position}
                          </span>
                        </td>
                        <td className="py-2.5 text-center">
                          <ElementBadge element={p.element} />
                        </td>
                        <td className="py-2.5 text-center">
                          <span className="text-sm font-black text-amber-400">{ovr}</span>
                        </td>
                        <td className="py-2.5 text-center font-mono text-[11px]">
                          <span className="text-emerald-300">{p.maxPe}</span> /{' '}
                          <span className="text-sky-300">{p.maxPt}</span>
                        </td>
                        <td className="py-2.5 text-center">
                          <div className="w-16 mx-auto bg-slate-800 h-2 rounded-full overflow-hidden">
                            <div
                              className={`h-full ${
                                p.fitness >= 75 ? 'bg-emerald-400' : p.fitness >= 50 ? 'bg-amber-400' : 'bg-rose-500'
                              }`}
                              style={{ width: `${p.fitness}%` }}
                            />
                          </div>
                          <span className="text-[10px] text-slate-400">{p.fitness}%</span>
                        </td>
                        <td className="py-2.5 text-center">
                          <span className={p.morale >= 75 ? 'text-emerald-400 font-bold' : 'text-amber-300 font-bold'}>
                            {p.morale}%
                          </span>
                        </td>
                        <td className="py-2.5 max-w-[230px]">
                          <div className="flex flex-wrap gap-1">
                            {hNames.slice(0, 2).map((hn, i) => (
                              <span
                                key={i}
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-indigo-500/15 border border-indigo-500/30 text-indigo-200 text-[10px]"
                              >
                                <Sparkles size={9} />
                                {hn}
                              </span>
                            ))}
                            {hNames.length > 2 && (
                              <span className="text-[10px] text-slate-400">+{hNames.length - 2}</span>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 text-center font-mono text-slate-200">
                          {p.seasonStats.goals} / {p.seasonStats.assists}
                        </td>
                        <td className="py-2.5 text-center">
                          {p.loan ? (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold border bg-cyan-500/20 text-cyan-200 border-cyan-400/60">
                              CEDIDO · 30 Jun
                            </span>
                          ) : (
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                                (p.contractYears || 0) <= 1
                                  ? 'bg-rose-500/20 text-rose-300 border-rose-400/50'
                                  : 'bg-sky-500/15 text-sky-200 border-sky-400/40'
                              }`}
                            >
                              {p.contractYears || 0}A · {formatMoney(p.wage, career.database.rules.currencySymbol)}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 pr-4 text-right font-semibold text-amber-300">
                          {formatMoney(p.value, career.database.rules.currencySymbol)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* ================= SUBTAB 2: DORSALES (1-99) ================= */}
      {subTab === 'numbers' && (
        <div className="space-y-4">
          <div className="rounded-xl n3ds-panel p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-display font-black uppercase text-yellow-300 flex items-center gap-2">
                <Hash size={16} /> Gestión de Dorsales del Primer Equipo (1 – 99)
              </h3>
              <p className="text-xs text-sky-200/85 mt-0.5">
                Cambia cualquier número directamente. Si el dorsal elegido ya pertenece a un compañero, se intercambiarán automáticamente para evitar duplicados.
              </p>
            </div>
            <button
              onClick={() => autoAssignTeamNumbers(userTeam.id)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-blue cursor-pointer"
            >
              <Wand2 size={14} /> Auto-asignar 1–{allSquadPlayers.length}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {playersByNumber.map((p) => {
              const isStarter = userTeam.lineup.includes(p.id);
              const draftVal = numberDrafts[p.id] ?? String(p.number);
              const parsedDraft = parseInt(draftVal, 10);
              const conflictPlayer =
                !Number.isNaN(parsedDraft) && parsedDraft !== p.number
                  ? allSquadPlayers.find((other) => other.id !== p.id && other.number === parsedDraft)
                  : null;

              return (
                <div
                  key={p.id}
                  className="p-3.5 rounded-xl n3ds-panel flex flex-col justify-between gap-3"
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <button
                      onClick={() => setSelectedPlayerModalId(p.id)}
                      className="flex items-center gap-2.5 text-left min-w-0 cursor-pointer"
                    >
                      <PlayerAvatar player={p} kitColor={userTeam.primaryColor} size="sm" />
                      <div className="min-w-0">
                        <div className="text-xs font-display font-black text-white truncate">{p.name}</div>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className={`px-1.5 py-0.2 rounded border text-[9px] font-bold ${getPositionColors(p.position)}`}>
                            {p.position}
                          </span>
                          <span className="text-[10px] text-yellow-300 font-bold">OVR {calculatePlayerOverall(p)}</span>
                          {isStarter && (
                            <span className="text-[9px] text-emerald-300 font-bold uppercase">· XI</span>
                          )}
                        </div>
                      </div>
                    </button>

                    {/* Jersey badge */}
                    <div
                      className="w-11 h-11 rounded-xl border-2 border-yellow-300/80 flex items-center justify-center font-pixel text-sm text-white shadow-[0_3px_0_#020817] shrink-0"
                      style={{ backgroundColor: userTeam.primaryColor }}
                    >
                      {p.number}
                    </div>
                  </div>

                  {/* Quick number controls */}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-sky-900/80">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updatePlayerNumber(p.id, Math.max(1, p.number - 1))}
                        disabled={p.number <= 1}
                        className="w-7 h-7 rounded-lg n3ds-btn n3ds-btn-steel text-xs flex items-center justify-center disabled:opacity-40 cursor-pointer"
                      >
                        -
                      </button>
                      <input
                        type="number"
                        min={1}
                        max={99}
                        value={draftVal}
                        onChange={(e) =>
                          setNumberDrafts((prev) => ({ ...prev, [p.id]: e.target.value }))
                        }
                        onBlur={() => commitNumberDraft(p)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.currentTarget.blur();
                          }
                        }}
                        className="w-14 py-1 text-center rounded-lg bg-[#040d22] border-2 border-[#2563eb] focus:border-yellow-400 font-pixel text-xs text-yellow-300 outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => updatePlayerNumber(p.id, Math.min(99, p.number + 1))}
                        disabled={p.number >= 99}
                        className="w-7 h-7 rounded-lg n3ds-btn n3ds-btn-steel text-xs flex items-center justify-center disabled:opacity-40 cursor-pointer"
                      >
                        +
                      </button>
                    </div>

                    {numberDrafts[p.id] !== undefined && parsedDraft !== p.number ? (
                      <button
                        type="button"
                        onClick={() => commitNumberDraft(p)}
                        className="px-2.5 py-1 rounded-lg text-[10px] n3ds-btn n3ds-btn-gold cursor-pointer"
                      >
                        {conflictPlayer ? 'Intercambiar' : 'Aplicar'}
                      </button>
                    ) : (
                      <span className="text-[10px] text-sky-400/80 font-semibold">Dorsal #{p.number}</span>
                    )}
                  </div>

                  {conflictPlayer && (
                    <div className="text-[10px] text-amber-300 bg-amber-500/10 border border-amber-400/40 rounded-lg px-2 py-1">
                      🔄 Intercambiará el #{parsedDraft} con <strong>{conflictPlayer.name}</strong> (pasará al #{p.number}).
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ================= SUBTAB 3: CAPITANES Y ROLES ================= */}
      {subTab === 'roles' && (
        <div className="space-y-4">
          <div className="rounded-xl n3ds-panel-gold p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-display font-black uppercase text-yellow-300 flex items-center gap-2">
                <Crown size={16} /> Capitanía y Lanzadores a Balón Parado
              </h3>
              <p className="text-xs text-sky-100/85 mt-0.5">
                Define quién lleva el brazalete y quién ejecuta faltas, penaltis y córners en los partidos oficiales.
              </p>
            </div>
            <button
              onClick={() => {
                const suggested = computeSuggestedTeamRoles(userTeam, career.database.players);
                updateTeamRoles(userTeam.id, suggested);
              }}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-gold cursor-pointer"
            >
              <Wand2 size={14} /> Recomendación del Cuerpo Técnico
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {roleConfigs.map((cfg) => {
              const assignedId = effectiveRoles[cfg.key] || '';
              const assignedPlayer = allSquadPlayers.find((p) => p.id === assignedId) || null;
              const sortedOptions = [...allSquadPlayers].sort((a, b) => cfg.sortScore(b) - cfg.sortScore(a));

              return (
                <div
                  key={cfg.key}
                  className={`rounded-2xl n3ds-panel p-5 flex flex-col justify-between gap-4 border-2 ${cfg.accentBorder}`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="p-2 rounded-xl bg-[#040d22] border border-sky-800">{cfg.icon}</div>
                        <div>
                          <h4 className="text-sm font-display font-black uppercase text-white">{cfg.title}</h4>
                          <p className="text-[11px] text-sky-300/85">{cfg.subtitle}</p>
                        </div>
                      </div>
                    </div>

                    {assignedPlayer ? (
                      <button
                        onClick={() => setSelectedPlayerModalId(assignedPlayer.id)}
                        className="w-full p-3 rounded-xl bg-[#040d22] hover:bg-[#0c214d] border border-sky-800 hover:border-yellow-400 flex items-center justify-between gap-3 text-left transition cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <PlayerAvatar player={assignedPlayer} kitColor={userTeam.primaryColor} size="md" />
                          <div className="min-w-0">
                            <div className="text-sm font-display font-black text-white truncate">
                              #{assignedPlayer.number} {assignedPlayer.name}
                            </div>
                            <div className="text-[11px] text-emerald-300 font-semibold mt-0.5">
                              {cfg.statHint(assignedPlayer)}
                            </div>
                            <div className="text-[10px] text-sky-300/80 mt-0.5">
                              {userTeam.lineup.includes(assignedPlayer.id)
                                ? 'Titular habitual'
                                : userTeam.bench.includes(assignedPlayer.id)
                                ? 'Suplente'
                                : 'Reserva'}
                            </div>
                          </div>
                        </div>
                        <span className={`px-2 py-0.5 rounded border text-[10px] font-bold shrink-0 ${getPositionColors(assignedPlayer.position)}`}>
                          {assignedPlayer.position}
                        </span>
                      </button>
                    ) : (
                      <div className="p-3 rounded-xl bg-[#040d22] border border-dashed border-sky-800 text-xs text-sky-400">
                        Sin asignar
                      </div>
                    )}

                    <div>
                      <label className="block text-[10px] font-display font-bold uppercase text-sky-300 mb-1">
                        Seleccionar jugador (ordenados por aptitud)
                      </label>
                      <select
                        value={assignedId}
                        onChange={(e) => handleRoleChange(cfg.key, e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-[#040d22] border-2 border-[#2563eb] focus:border-yellow-400 text-xs text-white outline-none cursor-pointer"
                      >
                        {sortedOptions.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            #{opt.number} {opt.name} ({opt.position}) — {cfg.statHint(opt)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="text-[11px] text-sky-200/80 bg-[#040d22]/80 border border-sky-900/70 rounded-xl px-3 py-2">
                    ⚡ {cfg.effect}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
