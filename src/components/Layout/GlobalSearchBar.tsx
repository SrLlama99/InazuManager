import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Binoculars,
  Handshake,
  LayoutGrid,
  Lock,
  MapPin,
  Search,
  Shield,
  Sparkles,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { useGame } from '../../store/GameContext';
import { Competition, Formation, Hissatsu, Player, Scout, Team } from '../../types/game';
import {
  calculatePlayerOverall,
  calculateTeamOverall,
  formatMoney,
  getCountryNameEs,
  getPositionColors,
} from '../../engine/utils';
import { getMaskedPlayerIntel } from '../../engine/scoutingEngine';
import { PlayerAvatar } from './PlayerAvatar';
import { TeamBadge } from './TeamBadge';
import { ElementBadge } from './ElementBadge';
import { CountryFlag } from './CountryFlag';

type SearchCategory =
  | 'all'
  | 'player'
  | 'team'
  | 'hissatsu'
  | 'scout'
  | 'competition'
  | 'formation';

type SearchResultItem =
  | { kind: 'player'; id: string; item: Player; subtitle: string; badge: string; score: number }
  | { kind: 'team'; id: string; item: Team; subtitle: string; badge: string; score: number }
  | { kind: 'hissatsu'; id: string; item: Hissatsu; subtitle: string; badge: string; score: number }
  | { kind: 'scout'; id: string; item: Scout; subtitle: string; badge: string; score: number }
  | { kind: 'competition'; id: string; item: Competition; subtitle: string; badge: string; score: number }
  | { kind: 'formation'; id: string; item: Formation; subtitle: string; badge: string; score: number };

type SelectedEntity =
  | { kind: 'team'; item: Team }
  | { kind: 'hissatsu'; item: Hissatsu }
  | { kind: 'scout'; item: Scout }
  | { kind: 'competition'; item: Competition }
  | { kind: 'formation'; item: Formation }
  | null;

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function scoreMatch(query: string, primary: string, secondary = ''): number {
  const p = normalizeText(primary);
  const s = normalizeText(secondary);
  if (p === query) return 100;
  if (p.startsWith(query)) return 80;
  if (p.includes(query)) return 60;
  if (s.includes(query)) return 35;
  return 0;
}

export const GlobalSearchBar: React.FC = () => {
  const {
    screen,
    career,
    userTeam,
    setSelectedPlayerModalId,
    setActiveTab,
    hireScout,
    openProposeFriendlyModal,
  } = useGame();

  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<SearchCategory>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const [selectedEntity, setSelectedEntity] = useState<SelectedEntity>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const db = career.database;
  const isCareerMode = screen === 'career';
  const sym = db.rules.currencySymbol;

  // Ctrl+K / Cmd+K global shortcut to focus search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      } else if (e.key === 'Escape') {
        setOpen(false);
        setSelectedEntity(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Click outside to close dropdown
  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const teamById = useMemo(() => {
    const map = new Map<string, Team>();
    db.teams.forEach((t) => map.set(t.id, t));
    return map;
  }, [db.teams]);

  const hissatsuById = useMemo(() => {
    const map = new Map<string, Hissatsu>();
    db.hissatsus.forEach((h) => map.set(h.id, h));
    return map;
  }, [db.hissatsus]);

  const getVisibleHissatsuIdsForPlayer = (p: Player): string[] => {
    if (!isCareerMode) return p.hissatsuIds;
    const intel = getMaskedPlayerIntel(p, userTeam.id, career.scoutedPlayers, sym);
    return p.hissatsuIds.slice(0, intel.visibleHissatsuCount);
  };

  const results = useMemo<SearchResultItem[]>(() => {
    const q = normalizeText(query.trim());
    if (!q) return [];

    const out: SearchResultItem[] = [];

    // 1) Players
    if (category === 'all' || category === 'player') {
      for (const p of db.players) {
        const club = p.teamId ? teamById.get(p.teamId) : null;
        const intel = isCareerMode
          ? getMaskedPlayerIntel(p, userTeam.id, career.scoutedPlayers, sym)
          : null;
        const visibleIds = intel ? p.hissatsuIds.slice(0, intel.visibleHissatsuCount) : p.hissatsuIds;
        const hNames = visibleIds.map((id) => hissatsuById.get(id)?.name || '').join(' ');
        const natName = getCountryNameEs(p.nationality);
        const secondary = `${p.position} ${p.element} ${natName} ${p.nationality || 'JP'} ${club?.name || 'agente libre'} #${p.number} ${hNames}`;
        const score = scoreMatch(q, p.name, secondary);
        if (score > 0) {
          const badge = intel
            ? `OVR ${intel.ovrLabel}`
            : `OVR ${calculatePlayerOverall(p)}`;
          out.push({
            kind: 'player',
            id: `player_${p.id}`,
            item: p,
            subtitle: `${p.position} · ${natName} · ${club ? club.name : 'Agente Libre'}`,
            badge,
            score: score + 6,
          });
        }
      }
    }

    // 2) Teams
    if (category === 'all' || category === 'team') {
      for (const t of db.teams) {
        const secondary = `${t.shortName} ${t.city} ${t.stadium} ${t.coachName}`;
        const score = scoreMatch(q, t.name, secondary);
        if (score > 0) {
          const rating = calculateTeamOverall(t, db.players);
          out.push({
            kind: 'team',
            id: `team_${t.id}`,
            item: t,
            subtitle: `${t.city} · ${t.stadium} · Entr. ${t.coachName}`,
            badge: `OVR ${rating.overall}`,
            score: score + 8,
          });
        }
      }
    }

    // 3) Hissatsus
    if (category === 'all' || category === 'hissatsu') {
      for (const h of db.hissatsus) {
        const secondary = `${h.category} ${h.element} ${h.description}`;
        const score = scoreMatch(q, h.name, secondary);
        if (score > 0) {
          out.push({
            kind: 'hissatsu',
            id: `hissatsu_${h.id}`,
            item: h,
            subtitle: `${h.category} · ${h.element} · ${h.tpCost} PT`,
            badge: `POD ${h.power}`,
            score: score + 4,
          });
        }
      }
    }

    // 4) Scouts
    if (category === 'all' || category === 'scout') {
      for (const sc of db.scouts || []) {
        const scoutClub = sc.teamId ? teamById.get(sc.teamId) : null;
        const secondary = `${sc.specialty} ${sc.bio} ${scoutClub?.name || 'disponible'}`;
        const score = scoreMatch(q, sc.name, secondary);
        if (score > 0) {
          const avg = Math.round(
            (sc.stats.judgingAbility + sc.stats.judgingPotential + sc.stats.speed + sc.stats.tactics) / 4
          );
          const hiredByUser = sc.teamId === userTeam.id;
          out.push({
            kind: 'scout',
            id: `scout_${sc.id}`,
            item: sc,
            subtitle: `${sc.specialty} · ${sc.age} años · ${
              hiredByUser ? 'En tu club' : scoutClub ? scoutClub.name : 'Disponible'
            }`,
            badge: `NIV ${avg}`,
            score: score + 2,
          });
        }
      }
    }

    // 5) Competitions
    if (category === 'all' || category === 'competition') {
      for (const c of db.competitions) {
        const secondary = `${c.shortName} ${c.type}`;
        const score = scoreMatch(q, c.name, secondary);
        if (score > 0) {
          out.push({
            kind: 'competition',
            id: `comp_${c.id}`,
            item: c,
            subtitle: `${c.type} · ${c.teamIds.length} equipos · Premio ${formatMoney(c.prizeMoney, sym)}`,
            badge: c.type.toUpperCase(),
            score: score + 3,
          });
        }
      }
    }

    // 6) Formations
    if (category === 'all' || category === 'formation') {
      for (const f of db.formations) {
        const score = scoreMatch(q, f.name, f.description);
        if (score > 0) {
          out.push({
            kind: 'formation',
            id: `form_${f.id}`,
            item: f,
            subtitle: f.description,
            badge: 'TÁCTICA',
            score: score + 1,
          });
        }
      }
    }

    out.sort((a, b) => b.score - a.score);
    return out.slice(0, 32);
  }, [query, category, db, teamById, hissatsuById, isCareerMode, userTeam.id, career.scoutedPlayers, sym]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, category]);

  const handleSelectResult = (res: SearchResultItem) => {
    setOpen(false);
    if (res.kind === 'player') {
      setSelectedPlayerModalId(res.item.id);
    } else {
      setSelectedEntity({ kind: res.kind, item: res.item } as SelectedEntity);
    }
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open || results.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = results[activeIndex];
      if (target) handleSelectResult(target);
    }
  };

  const categoryChips: { id: SearchCategory; label: string }[] = [
    { id: 'all', label: 'Todo' },
    { id: 'player', label: 'Jugadores' },
    { id: 'team', label: 'Equipos' },
    { id: 'hissatsu', label: 'Supertécnicas' },
    { id: 'scout', label: 'Ojeadores' },
    { id: 'competition', label: 'Ligas' },
    { id: 'formation', label: 'Formaciones' },
  ];

  const getKindTag = (kind: SearchResultItem['kind']) => {
    switch (kind) {
      case 'player':
        return { label: 'JUGADOR', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50' };
      case 'team':
        return { label: 'CLUB', cls: 'bg-yellow-400/20 text-yellow-300 border-yellow-400/50' };
      case 'hissatsu':
        return { label: 'TÉCNICA', cls: 'bg-purple-500/20 text-purple-300 border-purple-400/50' };
      case 'scout':
        return { label: 'OJEADOR', cls: 'bg-sky-500/20 text-sky-300 border-sky-400/50' };
      case 'competition':
        return { label: 'TORNEO', cls: 'bg-amber-500/20 text-amber-300 border-amber-400/50' };
      case 'formation':
        return { label: 'FORMACIÓN', cls: 'bg-indigo-500/20 text-indigo-300 border-indigo-400/50' };
    }
  };

  return (
    <>
      <div ref={containerRef} className="relative flex-1 max-w-md mx-2 min-w-[180px]">
        <div className="relative flex items-center">
          <Search size={14} className="absolute left-3 text-sky-300 pointer-events-none" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            onKeyDown={handleInputKeyDown}
            placeholder="Buscar jugadores, clubes, técnicas, ojeadores... (Ctrl+K)"
            className="w-full pl-8 pr-8 py-1.5 rounded-lg bg-[#040d22]/95 border-2 border-[#2b6cb0] focus:border-yellow-400 text-xs text-white placeholder:text-sky-300/60 outline-none shadow-inner transition"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              className="absolute right-2 p-0.5 rounded text-sky-300 hover:text-white cursor-pointer"
              title="Limpiar búsqueda"
            >
              <X size={13} />
            </button>
          )}
        </div>

        {/* Live Omni-Search Dropdown */}
        {open && (
          <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 rounded-xl n3ds-panel-gold overflow-hidden shadow-[0_14px_38px_rgba(0,0,0,0.75)] min-w-[340px]">
            {/* Category filter strip */}
            <div className="px-2.5 py-2 bg-[#040d22] border-b border-sky-800/80 flex flex-wrap items-center gap-1">
              {categoryChips.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setCategory(chip.id)}
                  className={`px-2 py-0.5 rounded text-[10px] font-display font-bold uppercase cursor-pointer transition ${
                    category === chip.id
                      ? 'bg-yellow-400 text-slate-950'
                      : 'bg-[#0a1d47] text-sky-200 hover:bg-[#143273]'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            {/* Results list */}
            <div className="max-h-[400px] overflow-y-auto divide-y divide-sky-900/60 bg-[#07173b]">
              {!query.trim() ? (
                <div className="p-4 text-xs text-sky-200/80 space-y-2">
                  <div className="font-display font-bold uppercase text-yellow-300 text-[11px]">
                    Buscador Global de Base de Datos
                  </div>
                  <p>
                    Escribe cualquier nombre, club, ciudad, estadio, elemento, posición o supertécnica para buscar en{' '}
                    <strong>{db.players.length}</strong> jugadores, <strong>{db.teams.length}</strong> equipos,{' '}
                    <strong>{db.hissatsus.length}</strong> técnicas, <strong>{(db.scouts || []).length}</strong>{' '}
                    ojeadores, <strong>{db.competitions.length}</strong> competiciones y{' '}
                    <strong>{db.formations.length}</strong> formaciones.
                  </p>
                </div>
              ) : results.length === 0 ? (
                <div className="p-5 text-center text-xs text-sky-300/80">
                  No se encontraron resultados para <strong className="text-white">"{query}"</strong>.
                </div>
              ) : (
                results.map((res, idx) => {
                  const tag = getKindTag(res.kind);
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={res.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => handleSelectResult(res)}
                      className={`w-full px-3 py-2.5 flex items-center justify-between gap-2.5 text-left transition cursor-pointer ${
                        isActive ? 'bg-blue-600/35' : 'hover:bg-blue-900/35'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {res.kind === 'player' && (
                          <PlayerAvatar
                            player={res.item}
                            kitColor={teamById.get(res.item.teamId || '')?.primaryColor || '#38bdf8'}
                            size="sm"
                          />
                        )}
                        {res.kind === 'team' && <TeamBadge team={res.item} size="sm" />}
                        {res.kind === 'hissatsu' && (
                          <div
                            className="w-8 h-8 rounded-lg border-2 flex items-center justify-center shrink-0 bg-[#040d22]"
                            style={{ borderColor: res.item.color }}
                          >
                            <Sparkles size={15} style={{ color: res.item.color }} />
                          </div>
                        )}
                        {res.kind === 'scout' && (
                          <div className="w-8 h-8 rounded-lg border border-sky-400/60 bg-[#040d22] flex items-center justify-center shrink-0 text-sky-300">
                            <Binoculars size={15} />
                          </div>
                        )}
                        {res.kind === 'competition' && (
                          <div className="w-8 h-8 rounded-lg border border-yellow-400/60 bg-[#040d22] flex items-center justify-center shrink-0 text-yellow-300">
                            <Trophy size={15} />
                          </div>
                        )}
                        {res.kind === 'formation' && (
                          <div className="w-8 h-8 rounded-lg border border-indigo-400/60 bg-[#040d22] flex items-center justify-center shrink-0 text-indigo-300">
                            <LayoutGrid size={15} />
                          </div>
                        )}

                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            {res.kind === 'player' && (
                              <CountryFlag code={res.item.nationality || 'JP'} size="xs" />
                            )}
                            <span className="text-xs font-display font-black text-white truncate">
                              {res.item.name}
                            </span>
                            <span className={`px-1.5 py-0.2 rounded border text-[9px] font-bold shrink-0 ${tag.cls}`}>
                              {tag.label}
                            </span>
                          </div>
                          <div className="text-[11px] text-sky-200/80 truncate">{res.subtitle}</div>
                        </div>
                      </div>

                      <span className="px-2 py-0.5 rounded bg-[#040d22] border border-sky-700 font-pixel text-[8px] text-yellow-300 shrink-0">
                        {res.badge}
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            {results.length > 0 && (
              <div className="px-3 py-1.5 bg-[#040d22] border-t border-sky-900 flex items-center justify-between text-[10px] text-sky-300/80">
                <span>{results.length} resultados mostrados</span>
                <span>↑↓ navegar · Enter abrir · Esc cerrar</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Rich Entity Detail Modal for Teams, Hissatsus, Scouts, Competitions & Formations */}
      {selectedEntity && (
        <div
          className="fixed inset-0 z-50 bg-[#020817]/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedEntity(null)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl n3ds-panel-gold overflow-hidden max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* TEAM DETAIL */}
            {selectedEntity.kind === 'team' && (() => {
              const t = selectedEntity.item;
              const posRank: Record<Player['position'], number> = { PR: 0, DF: 1, MC: 2, DL: 3 };
              const squad = db.players
                .filter((p) => p.teamId === t.id)
                .sort((a, b) =>
                  !isCareerMode || t.id === userTeam.id
                    ? calculatePlayerOverall(b) - calculatePlayerOverall(a)
                    : posRank[a.position] - posRank[b.position] || a.number - b.number
                );
              const rating = calculateTeamOverall(t, db.players);
              const form = db.formations.find((f) => f.id === t.formationId);
              return (
                <>
                  <div className="p-5 n3ds-header-bar flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      <TeamBadge team={t} size="lg" />
                      <div>
                        <h3 className="text-xl font-display font-black uppercase text-white n3ds-text-shadow">
                          {t.name}
                        </h3>
                        <p className="text-xs text-sky-200 flex flex-wrap items-center gap-2 mt-1">
                          <span className="inline-flex items-center gap-1">
                            <MapPin size={12} /> {t.city}
                          </span>
                          <span>· {t.stadium}</span>
                          <span>· Entr. {t.coachName}</span>
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="px-3 py-1.5 rounded-xl bg-[#040d22] border-2 border-yellow-400 text-center">
                        <div className="text-[8px] font-pixel text-sky-300">OVR CLUB</div>
                        <div className="text-base font-pixel text-yellow-300 mt-0.5">{rating.overall}</div>
                      </div>
                      <button
                        onClick={() => setSelectedEntity(null)}
                        className="p-2 rounded-lg n3ds-btn n3ds-btn-steel cursor-pointer"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  </div>

                  <div className="p-5 bg-[#07173b] overflow-y-auto space-y-4">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center text-xs">
                      <div className="p-2.5 rounded-xl bg-[#040d22] border border-sky-800">
                        <div className="text-[10px] text-sky-300 uppercase">Presupuesto</div>
                        <div className="font-bold text-yellow-300 mt-0.5">{formatMoney(t.budget, sym)}</div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[#040d22] border border-sky-800">
                        <div className="text-[10px] text-sky-300 uppercase">Reputación</div>
                        <div className="font-bold text-white mt-0.5">{t.reputation}/100</div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[#040d22] border border-sky-800">
                        <div className="text-[10px] text-sky-300 uppercase">Formación</div>
                        <div className="font-bold text-emerald-300 mt-0.5">{form?.name || '-'}</div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[#040d22] border border-sky-800">
                        <div className="text-[10px] text-sky-300 uppercase">Plantilla</div>
                        <div className="font-bold text-sky-200 mt-0.5">{squad.length} jugadores</div>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="text-[10px] font-pixel uppercase text-yellow-300 flex items-center gap-1.5">
                          <Users size={13} /> PLANTILLA DEL CLUB (Clic para ver ficha)
                        </h4>
                        {isCareerMode && (
                          <div className="flex items-center gap-3">
                            {t.id !== userTeam.id && (
                              <button
                                onClick={() => {
                                  setSelectedEntity(null);
                                  openProposeFriendlyModal({ opponentTeamId: t.id });
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] n3ds-btn n3ds-btn-green cursor-pointer"
                              >
                                <Handshake size={12} /> Proponer Amistoso
                              </button>
                            )}
                            <button
                              onClick={() => {
                                setSelectedEntity(null);
                                setActiveTab(t.id === userTeam.id ? 'squad' : 'competitions');
                              }}
                              className="text-[11px] font-bold text-sky-300 hover:text-yellow-300 cursor-pointer"
                            >
                              {t.id === userTeam.id ? 'Ir a Mi Plantilla →' : 'Ver Clasificación →'}
                            </button>
                          </div>
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[300px] overflow-y-auto pr-1">
                        {squad.map((p) => {
                          const ovrDisplay = isCareerMode
                            ? getMaskedPlayerIntel(p, userTeam.id, career.scoutedPlayers, sym).ovrLabel
                            : String(calculatePlayerOverall(p));
                          return (
                            <button
                              key={p.id}
                              onClick={() => {
                                setSelectedEntity(null);
                                setSelectedPlayerModalId(p.id);
                              }}
                              className="p-2 rounded-xl bg-[#040d22] hover:bg-[#0e2559] border border-sky-900 hover:border-yellow-400 flex items-center justify-between gap-2 text-left transition cursor-pointer"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <PlayerAvatar player={p} kitColor={t.primaryColor} size="sm" />
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-white truncate">{p.name}</div>
                                  <div className="flex items-center gap-1.5 mt-0.5">
                                    <span
                                      className={`px-1.5 py-0.2 rounded border text-[9px] font-bold ${getPositionColors(
                                        p.position
                                      )}`}
                                    >
                                      {p.position}
                                    </span>
                                    <span className="text-[10px] text-sky-300">{p.element}</span>
                                  </div>
                                </div>
                              </div>
                              <span className="font-pixel text-[9px] text-yellow-300 shrink-0">{ovrDisplay}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </>
              );
            })()}

            {/* HISSATSU DETAIL */}
            {selectedEntity.kind === 'hissatsu' && (() => {
              const h = selectedEntity.item;
              const users = db.players.filter((p) => getVisibleHissatsuIdsForPlayer(p).includes(h.id));
              return (
                <>
                  <div className="p-5 n3ds-header-bar flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      <div
                        className="w-12 h-12 rounded-xl border-2 bg-[#040d22] flex items-center justify-center shrink-0"
                        style={{ borderColor: h.color }}
                      >
                        <Sparkles size={24} style={{ color: h.color }} />
                      </div>
                      <div>
                        <h3 className="text-xl font-display font-black uppercase text-white n3ds-text-shadow">
                          {h.name}
                        </h3>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-xs font-bold text-sky-200">{h.category}</span>
                          <ElementBadge element={h.element} />
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => setSelectedEntity(null)}
                      className="p-2 rounded-lg n3ds-btn n3ds-btn-steel cursor-pointer"
                    >
                      <X size={16} />
                    </button>
                  </div>

                  <div className="p-5 bg-[#07173b] overflow-y-auto space-y-4">
                    <div className="grid grid-cols-2 gap-3 text-center">
                      <div className="p-3 rounded-xl bg-[#040d22] border border-yellow-400/50">
                        <div className="text-[9px] font-pixel text-yellow-300">POTENCIA</div>
                        <div className="text-lg font-pixel text-white mt-1">{h.power}</div>
                      </div>
                      <div className="p-3 rounded-xl bg-[#040d22] border border-sky-400/50">
                        <div className="text-[9px] font-pixel text-sky-300">COSTE PT</div>
                        <div className="text-lg font-pixel text-white mt-1">{h.tpCost} PT</div>
                      </div>
                    </div>

                    <p className="text-xs text-sky-100 bg-[#040d22] border border-sky-900 rounded-xl p-3.5">
                      {h.description || 'Supertécnica oficial del torneo Fútbol Frontier.'}
                    </p>

                    <div className="space-y-2.5">
                      <h4 className="text-[10px] font-pixel uppercase text-yellow-300">
                        {isCareerMode
                          ? `JUGADORES CONOCIDOS QUE LA DOMINAN (${users.length})`
                          : `JUGADORES QUE LA DOMINAN (${users.length})`}
                      </h4>
                      {users.length === 0 ? (
                        <p className="text-xs text-sky-300/75">
                          {isCareerMode
                            ? 'No conoces a ningún jugador que domine esta supertécnica todavía.'
                            : 'Ningún jugador tiene asignada esta técnica todavía.'}
                        </p>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[240px] overflow-y-auto">
                          {users.map((p) => {
                            const club = p.teamId ? teamById.get(p.teamId) : null;
                            return (
                              <button
                                key={p.id}
                                onClick={() => {
                                  setSelectedEntity(null);
                                  setSelectedPlayerModalId(p.id);
                                }}
                                className="p-2 rounded-xl bg-[#040d22] hover:bg-[#0e2559] border border-sky-900 hover:border-yellow-400 flex items-center gap-2 text-left cursor-pointer"
                              >
                                <PlayerAvatar player={p} kitColor={club?.primaryColor || '#38bdf8'} size="sm" />
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-white truncate">{p.name}</div>
                                  <div className="text-[10px] text-sky-300 truncate">
                                    {p.position} · {club ? club.name : 'Agente Libre'}
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                      {isCareerMode && (
                        <div className="p-2.5 rounded-xl bg-[#040d22] border border-dashed border-sky-500/50 text-[11px] text-sky-300/85 flex items-center gap-2">
                          <Lock size={13} className="text-yellow-300 shrink-0" />
                          <span>
                            Niebla de ojeo activa: los jugadores rivales que posean esta técnica permanecerán ocultos
                            hasta que tus ojeadores la descubran.
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </>
              );
            })()}

            {/* SCOUT DETAIL */}
            {selectedEntity.kind === 'scout' && (() => {
              const sc = selectedEntity.item;
              const stats: { label: string; value: number; bar: string }[] = [
                { label: 'Calidad Actual', value: sc.stats.judgingAbility, bar: 'bg-gradient-to-r from-yellow-300 to-orange-400' },
                { label: 'Potencial', value: sc.stats.judgingPotential, bar: 'bg-gradient-to-r from-emerald-400 to-green-500' },
                { label: 'Rapidez', value: sc.stats.speed, bar: 'bg-gradient-to-r from-sky-400 to-blue-500' },
                { label: 'Técnica / ST', value: sc.stats.tactics, bar: 'bg-gradient-to-r from-purple-400 to-indigo-500' },
              ];
              return (
                <>
                  <div className="p-5 n3ds-header-bar flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      <div className="w-12 h-12 rounded-xl bg-[#040d22] border-2 border-sky-400 flex items-center justify-center text-sky-300">
                        <Binoculars size={24} />
                      </div>
                      <div>
                        <h3 className="text-xl font-display font-black uppercase text-white n3ds-text-shadow">
                          {sc.name}
                        </h3>
                        <p className="text-xs text-sky-200 mt-0.5">
                          Especialidad: <strong className="text-yellow-300">{sc.specialty}</strong> · {sc.age} años ·{' '}
                          {sc.teamId === userTeam.id ? 'En tu cuerpo de ojeo' : 'Disponible'}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => setSelectedEntity(null)}
                      className="p-2 rounded-lg n3ds-btn n3ds-btn-steel cursor-pointer"
                    >
                      <X size={16} />
                    </button>
                  </div>

                  <div className="p-5 bg-[#07173b] space-y-4">
                    <p className="text-xs text-sky-100 bg-[#040d22] border border-sky-900 rounded-xl p-3">
                      {sc.bio}
                    </p>

                    <div className="space-y-2.5">
                      {stats.map((st) => (
                        <div key={st.label} className="flex items-center gap-3 text-xs">
                          <span className="w-32 font-display font-bold text-sky-100 uppercase">{st.label}</span>
                          <div className="flex-1 h-3 rounded-sm n3ds-stat-track">
                            <div className={`h-full n3ds-stat-fill ${st.bar}`} style={{ width: `${st.value}%` }} />
                          </div>
                          <span className="w-8 text-right font-pixel text-[9px] text-yellow-300">{st.value}</span>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-sky-900 text-xs">
                      <div className="text-sky-200">
                        Fichaje: <strong className="text-yellow-300">{formatMoney(sc.signingFee, sym)}</strong> · Salario:{' '}
                        <strong className="text-white">{formatMoney(sc.wage, sym)}/sem</strong>
                      </div>
                      {isCareerMode && (
                        <div className="flex items-center gap-2">
                          {sc.teamId !== userTeam.id && (
                            <button
                              onClick={() => {
                                hireScout(sc.id);
                                setSelectedEntity(null);
                              }}
                              className="px-3.5 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-green cursor-pointer"
                            >
                              Contratar Ojeador
                            </button>
                          )}
                          <button
                            onClick={() => {
                              setSelectedEntity(null);
                              setActiveTab('scouting');
                            }}
                            className="px-3.5 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-blue cursor-pointer"
                          >
                            Ir a Ojeo →
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </>
              );
            })()}

            {/* COMPETITION DETAIL */}
            {selectedEntity.kind === 'competition' && (() => {
              const c = selectedEntity.item;
              const clubs = c.teamIds
                .map((tid) => teamById.get(tid))
                .filter((t): t is Team => Boolean(t));
              return (
                <>
                  <div className="p-5 n3ds-header-bar flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      <div className="w-12 h-12 rounded-xl bg-gradient-to-b from-yellow-300 to-orange-500 border-2 border-yellow-100 flex items-center justify-center text-slate-950">
                        <Trophy size={24} />
                      </div>
                      <div>
                        <h3 className="text-xl font-display font-black uppercase text-white n3ds-text-shadow">
                          {c.name}
                        </h3>
                        <p className="text-xs text-sky-200 mt-0.5">
                          {c.type} · {c.rounds === 2 ? 'Ida y vuelta' : 'Vuelta única'} · Premio:{' '}
                          <strong className="text-yellow-300">{formatMoney(c.prizeMoney, sym)}</strong>
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => setSelectedEntity(null)}
                      className="p-2 rounded-lg n3ds-btn n3ds-btn-steel cursor-pointer"
                    >
                      <X size={16} />
                    </button>
                  </div>

                  <div className="p-5 bg-[#07173b] space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="text-[10px] font-pixel uppercase text-yellow-300">
                        EQUIPOS PARTICIPANTES ({clubs.length})
                      </h4>
                      {isCareerMode && (
                        <button
                          onClick={() => {
                            setSelectedEntity(null);
                            setActiveTab('competitions');
                          }}
                          className="text-xs font-bold text-sky-300 hover:text-yellow-300 cursor-pointer"
                        >
                          Ver Clasificación Completa →
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[300px] overflow-y-auto">
                      {clubs.map((t) => (
                        <button
                          key={t.id}
                          onClick={() => setSelectedEntity({ kind: 'team', item: t })}
                          className="p-2.5 rounded-xl bg-[#040d22] hover:bg-[#0e2559] border border-sky-900 hover:border-yellow-400 flex items-center gap-2.5 text-left cursor-pointer"
                        >
                          <TeamBadge team={t} size="sm" />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">{t.name}</div>
                            <div className="text-[10px] text-sky-300 truncate">{t.city}</div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              );
            })()}

            {/* FORMATION DETAIL */}
            {selectedEntity.kind === 'formation' && (() => {
              const f = selectedEntity.item;
              const usingTeams = db.teams.filter((t) => t.formationId === f.id);
              return (
                <>
                  <div className="p-5 n3ds-header-bar flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      <div className="w-12 h-12 rounded-xl bg-[#040d22] border-2 border-indigo-400 flex items-center justify-center text-indigo-300">
                        <LayoutGrid size={24} />
                      </div>
                      <div>
                        <h3 className="text-xl font-display font-black uppercase text-white n3ds-text-shadow">
                          Formación {f.name}
                        </h3>
                        <p className="text-xs text-sky-200 mt-0.5">{f.description}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => setSelectedEntity(null)}
                      className="p-2 rounded-lg n3ds-btn n3ds-btn-steel cursor-pointer"
                    >
                      <X size={16} />
                    </button>
                  </div>

                  <div className="p-5 bg-[#07173b] space-y-4">
                    {/* Mini Tactical Pitch Preview */}
                    <div className="relative h-56 rounded-xl bg-gradient-to-r from-emerald-800 via-emerald-700 to-emerald-800 border-2 border-emerald-300/70 overflow-hidden shadow-inner">
                      <div className="absolute inset-y-0 left-1/2 w-[2px] bg-white/30" />
                      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-20 h-20 rounded-full border-2 border-white/30" />
                      {f.slots.map((slot) => (
                        <div
                          key={slot.index}
                          className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
                          style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
                        >
                          <div className="w-7 h-7 rounded-full bg-[#040d22] border-2 border-yellow-300 flex items-center justify-center font-pixel text-[7px] text-yellow-300 shadow">
                            {slot.role}
                          </div>
                          <span className="text-[9px] font-bold text-white bg-black/55 px-1 rounded mt-0.5">
                            {slot.label}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="text-sky-200 flex items-center gap-1.5 flex-wrap">
                        <Shield size={14} className="text-sky-300" />
                        <span>Equipos que la usan:</span>
                        {usingTeams.length > 0 ? (
                          usingTeams.map((t) => (
                            <button
                              key={t.id}
                              onClick={() => setSelectedEntity({ kind: 'team', item: t })}
                              className="px-2 py-0.5 rounded bg-[#040d22] border border-sky-700 hover:border-yellow-400 text-white font-bold cursor-pointer"
                            >
                              {t.shortName}
                            </button>
                          ))
                        ) : (
                          <span className="text-sky-400">Ninguno actualmente</span>
                        )}
                      </div>
                      {isCareerMode && (
                        <button
                          onClick={() => {
                            setSelectedEntity(null);
                            setActiveTab('tactics');
                          }}
                          className="px-3 py-1.5 rounded-lg text-xs n3ds-btn n3ds-btn-blue cursor-pointer"
                        >
                          Ir a Táctica →
                        </button>
                      )}
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </>
  );
};
