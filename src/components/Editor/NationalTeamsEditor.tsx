import React, { useEffect, useMemo, useState } from 'react';
import { Copy, Flag, Globe, Plus, Save, Sparkles, Trash2, Trophy } from 'lucide-react';
import { useGame } from '../../store/GameContext';
import {
  InternationalCompetitionTemplate,
  NationalTeam,
  NationalTeamStar,
  Position,
} from '../../types/game';
import {
  DEFAULT_INTERNATIONAL_COMPETITIONS,
  FFI_NATIONAL_TEAMS,
  resolveInternationalGroups,
} from '../../engine/internationalEngine';
import { TournamentGroup } from '../../types/game';
import { generateId } from '../../engine/utils';
import { CountryFlag, FLAG_CATALOG, normalizeFlagCode } from '../Layout/CountryFlag';

const CONFEDERATIONS: NationalTeam['confederation'][] = ['Asia', 'Europa', 'América', 'África'];
const POSITIONS: Position[] = ['PR', 'DF', 'MC', 'DL'];

export const NationalTeamsEditor: React.FC = () => {
  const {
    career,
    upsertNationalTeam,
    deleteNationalTeam,
    upsertInternationalCompetition,
    deleteInternationalCompetition,
    openConfirmDialog,
  } = useGame();

  const nationalTeams = useMemo(
    () =>
      career.database.nationalTeams && career.database.nationalTeams.length > 0
        ? career.database.nationalTeams
        : FFI_NATIONAL_TEAMS,
    [career.database.nationalTeams]
  );

  const intlComps = useMemo(
    () =>
      career.database.internationalCompetitions && career.database.internationalCompetitions.length > 0
        ? career.database.internationalCompetitions
        : DEFAULT_INTERNATIONAL_COMPETITIONS,
    [career.database.internationalCompetitions]
  );

  const [mode, setMode] = useState<'teams' | 'tournaments'>('teams');

  // --- National Team Editor State ---
  const [selectedTeamId, setSelectedTeamId] = useState<string>(nationalTeams[0]?.id || '');
  const [teamDraft, setTeamDraft] = useState<NationalTeam | null>(() =>
    nationalTeams[0] ? structuredClone(nationalTeams[0]) : null
  );

  useEffect(() => {
    const found = nationalTeams.find((t) => t.id === selectedTeamId);
    if (found) setTeamDraft(structuredClone(found));
    else if (nationalTeams[0]) {
      setSelectedTeamId(nationalTeams[0].id);
      setTeamDraft(structuredClone(nationalTeams[0]));
    }
  }, [selectedTeamId, nationalTeams]);

  // --- International Competition Editor State ---
  const [selectedCompId, setSelectedCompId] = useState<string>(intlComps[0]?.id || '');
  const [compDraft, setCompDraft] = useState<InternationalCompetitionTemplate | null>(() =>
    intlComps[0] ? structuredClone(intlComps[0]) : null
  );
  const [activeGroupIdx, setActiveGroupIdx] = useState<number>(0);

  useEffect(() => {
    const found = intlComps.find((c) => c.id === selectedCompId);
    if (found) {
      const normalized = structuredClone(found);
      normalized.groups = resolveInternationalGroups(normalized);
      normalized.groupCount = normalized.groups.length;
      setCompDraft(normalized);
      setActiveGroupIdx(0);
    } else if (intlComps[0]) {
      setSelectedCompId(intlComps[0].id);
      const normalized = structuredClone(intlComps[0]);
      normalized.groups = resolveInternationalGroups(normalized);
      normalized.groupCount = normalized.groups.length;
      setCompDraft(normalized);
      setActiveGroupIdx(0);
    }
  }, [selectedCompId, intlComps]);

  const handleCreateTeam = () => {
    const created: NationalTeam = {
      id: generateId('nt'),
      name: 'Selección Nueva',
      country: 'España',
      flag: 'ES',
      shortName: 'ESP',
      primaryColor: '#dc2626',
      secondaryColor: '#facc15',
      rating: 84,
      confederation: 'Europa',
      coachName: 'Seleccionador Nacional',
      stars: [
        { name: 'Estrella Nacional', position: 'DL', ovr: 86, signatureHissatsu: 'Disparo Relámpago' },
      ],
    };
    upsertNationalTeam(created);
    setSelectedTeamId(created.id);
    setTeamDraft(structuredClone(created));
  };

  const handleCloneTeam = () => {
    if (!teamDraft) return;
    const cloned: NationalTeam = {
      ...structuredClone(teamDraft),
      id: generateId('nt'),
      name: `${teamDraft.name} (Copia)`,
      isJapan: false,
    };
    upsertNationalTeam(cloned);
    setSelectedTeamId(cloned.id);
  };

  const updateStar = (idx: number, patch: Partial<NationalTeamStar>) => {
    if (!teamDraft) return;
    const nextStars = teamDraft.stars.map((s, i) => (i === idx ? { ...s, ...patch } : s));
    setTeamDraft({ ...teamDraft, stars: nextStars });
  };

  const addStar = () => {
    if (!teamDraft) return;
    setTeamDraft({
      ...teamDraft,
      stars: [
        ...teamDraft.stars,
        { name: 'Nuevo Internacional', position: 'MC', ovr: 82, signatureHissatsu: 'Supertécnica Especial' },
      ],
    });
  };

  const removeStar = (idx: number) => {
    if (!teamDraft) return;
    setTeamDraft({ ...teamDraft, stars: teamDraft.stars.filter((_, i) => i !== idx) });
  };

  const GROUP_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

  const syncGroupsOnDraft = (
    draft: InternationalCompetitionTemplate,
    groups: TournamentGroup[]
  ): InternationalCompetitionTemplate => ({
    ...draft,
    groupCount: groups.length,
    groups,
    groupAIds: [...(groups[0]?.teamIds || [])],
    groupBIds: [...(groups[1]?.teamIds || [])],
  });

  const handleCreateComp = () => {
    const first4 = nationalTeams.slice(0, 4).map((t) => t.id);
    const next4 = nationalTeams.slice(4, 8).map((t) => t.id);
    const groups: TournamentGroup[] =
      next4.length >= 2
        ? [
            { name: 'Grupo A', teamIds: first4 },
            { name: 'Grupo B', teamIds: next4 },
          ]
        : [{ name: 'Grupo A', teamIds: first4 }];
    const created: InternationalCompetitionTemplate = {
      id: generateId('intl_tpl'),
      name: 'Copa Internacional FFI',
      shortName: 'Copa FFI',
      type: groups.length >= 2 ? 'world_cup' : 'continental',
      groupCount: groups.length,
      groups,
      groupAIds: [...(groups[0]?.teamIds || [])],
      groupBIds: [...(groups[1]?.teamIds || [])],
    };
    upsertInternationalCompetition(created);
    setSelectedCompId(created.id);
    setCompDraft(structuredClone(created));
    setActiveGroupIdx(0);
  };

  const handleSetGroupCount = (count: number) => {
    if (!compDraft) return;
    const currentGroups = resolveInternationalGroups(compDraft);
    const nextGroups: TournamentGroup[] = Array.from({ length: count }, (_, idx) => ({
      name: `Grupo ${GROUP_LETTERS[idx] || idx + 1}`,
      teamIds: currentGroups[idx] ? [...currentGroups[idx].teamIds] : [],
    }));
    setCompDraft(syncGroupsOnDraft(compDraft, nextGroups));
    if (activeGroupIdx >= count) setActiveGroupIdx(count - 1);
  };

  const handleAutoDistributeGroups = () => {
    if (!compDraft) return;
    const currentGroups = resolveInternationalGroups(compDraft);
    const gCount = Math.max(1, currentGroups.length);
    const allIds = nationalTeams.map((nt) => nt.id);
    const nextGroups: TournamentGroup[] = Array.from({ length: gCount }, (_, idx) => ({
      name: `Grupo ${GROUP_LETTERS[idx] || idx + 1}`,
      teamIds: [],
    }));
    allIds.forEach((tid, idx) => {
      nextGroups[idx % gCount].teamIds.push(tid);
    });
    setCompDraft(syncGroupsOnDraft(compDraft, nextGroups));
  };

  const toggleTeamInGroupIndex = (groupIdx: number, teamId: string) => {
    if (!compDraft) return;
    const currentGroups = resolveInternationalGroups(compDraft).map((g) => ({
      ...g,
      teamIds: [...g.teamIds],
    }));
    const target = currentGroups[groupIdx];
    if (!target) return;
    if (target.teamIds.includes(teamId)) {
      target.teamIds = target.teamIds.filter((id) => id !== teamId);
    } else {
      // Remove from any other group first so each nation belongs to at most 1 group
      currentGroups.forEach((g) => {
        g.teamIds = g.teamIds.filter((id) => id !== teamId);
      });
      target.teamIds.push(teamId);
    }
    setCompDraft(syncGroupsOnDraft(compDraft, currentGroups));
  };

  return (
    <div className="space-y-4">
      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setMode('teams')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs n3ds-btn cursor-pointer ${
              mode === 'teams' ? 'n3ds-btn-gold' : 'n3ds-btn-steel'
            }`}
          >
            <Flag size={14} /> Selecciones Nacionales ({nationalTeams.length})
          </button>
          <button
            onClick={() => setMode('tournaments')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs n3ds-btn cursor-pointer ${
              mode === 'tournaments' ? 'n3ds-btn-gold' : 'n3ds-btn-steel'
            }`}
          >
            <Trophy size={14} /> Torneos de Selecciones ({intlComps.length})
          </button>
        </div>
        <span className="text-xs text-sky-300/85">
          Los cambios aquí se guardan en tu BD Maestra y se aplican a todas las partidas nuevas.
        </span>
      </div>

      {/* ================= MODE 1: NATIONAL TEAMS ================= */}
      {mode === 'teams' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left List */}
          <div className="lg:col-span-4 rounded-xl n3ds-panel p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                <Globe size={15} className="text-sky-300" /> Selecciones ({nationalTeams.length})
              </h3>
              <button
                onClick={handleCreateTeam}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black cursor-pointer"
              >
                <Plus size={14} /> Nueva
              </button>
            </div>

            <div className="space-y-1.5 max-h-[62vh] overflow-y-auto pr-1">
              {nationalTeams.map((nt) => {
                const active = selectedTeamId === nt.id;
                return (
                  <button
                    key={nt.id}
                    onClick={() => setSelectedTeamId(nt.id)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl border text-left transition cursor-pointer ${
                      active
                        ? 'bg-amber-500/15 border-amber-400 text-white'
                        : 'bg-slate-950/60 border-slate-800 hover:bg-slate-800/60 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CountryFlag
                        code={nt.flag}
                        size="sm"
                        primaryColor={nt.primaryColor}
                        secondaryColor={nt.secondaryColor}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate flex items-center gap-1.5">
                          <span>{nt.name}</span>
                          {nt.isJapan && (
                            <span className="px-1 py-0.2 rounded bg-yellow-400 text-slate-950 text-[8px] font-black">
                              LOCAL
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {nt.country} · {nt.confederation}
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-black text-amber-400 shrink-0">OVR {nt.rating}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Form */}
          {teamDraft && (
            <div className="lg:col-span-8 rounded-xl n3ds-panel p-5 space-y-5 max-h-[75vh] overflow-y-auto">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                <div className="flex items-center gap-3">
                  <CountryFlag
                    code={teamDraft.flag}
                    size="lg"
                    primaryColor={teamDraft.primaryColor}
                    secondaryColor={teamDraft.secondaryColor}
                  />
                  <div>
                    <h3 className="text-lg font-black text-white">{teamDraft.name}</h3>
                    <p className="text-xs text-slate-400">
                      {teamDraft.country} · {teamDraft.confederation} · OVR {teamDraft.rating}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={handleCloneTeam}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                  >
                    <Copy size={14} /> Clonar
                  </button>
                  <button
                    onClick={() => {
                      openConfirmDialog({
                        title: 'Eliminar Selección',
                        message: `¿Eliminar la selección "${teamDraft.name}" de la base de datos?`,
                        confirmLabel: 'Eliminar',
                        variant: 'danger',
                        onConfirm: () => deleteNationalTeam(teamDraft.id),
                      });
                    }}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-xs font-bold cursor-pointer"
                  >
                    <Trash2 size={14} /> Eliminar
                  </button>
                  <button
                    onClick={() => upsertNationalTeam(teamDraft)}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer"
                  >
                    <Save size={14} /> Guardar Selección
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                <div className="col-span-2">
                  <label className="block text-slate-400 mb-1">Nombre de la Selección</label>
                  <input
                    value={teamDraft.name}
                    onChange={(e) => setTeamDraft({ ...teamDraft, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">País</label>
                  <input
                    value={teamDraft.country}
                    onChange={(e) => setTeamDraft({ ...teamDraft, country: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Siglas (3 letras)</label>
                  <input
                    value={teamDraft.shortName}
                    maxLength={4}
                    onChange={(e) => setTeamDraft({ ...teamDraft, shortName: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white uppercase"
                  />
                </div>

                <div>
                  <label className="block text-slate-400 mb-1">Confederación</label>
                  <select
                    value={teamDraft.confederation}
                    onChange={(e) =>
                      setTeamDraft({
                        ...teamDraft,
                        confederation: e.target.value as NationalTeam['confederation'],
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                  >
                    {CONFEDERATIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-400 mb-1">Seleccionador</label>
                  <input
                    value={teamDraft.coachName}
                    onChange={(e) => setTeamDraft({ ...teamDraft, coachName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                  />
                </div>

                <div>
                  <label className="block text-slate-400 mb-1">Media OVR ({teamDraft.rating})</label>
                  <input
                    type="range"
                    min={55}
                    max={99}
                    value={teamDraft.rating}
                    onChange={(e) => setTeamDraft({ ...teamDraft, rating: Number(e.target.value) })}
                    className="w-full accent-amber-400 mt-2"
                  />
                </div>

                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <label className="block text-slate-400 mb-1">Color 1</label>
                    <input
                      type="color"
                      value={teamDraft.primaryColor}
                      onChange={(e) => setTeamDraft({ ...teamDraft, primaryColor: e.target.value })}
                      className="w-full h-9 rounded-lg bg-slate-950 border border-slate-700 cursor-pointer"
                    />
                  </div>
                  <div className="flex-1">
                    <label className="block text-slate-400 mb-1">Color 2</label>
                    <input
                      type="color"
                      value={teamDraft.secondaryColor}
                      onChange={(e) => setTeamDraft({ ...teamDraft, secondaryColor: e.target.value })}
                      className="w-full h-9 rounded-lg bg-slate-950 border border-slate-700 cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              {/* Visual SVG Flag Picker */}
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <label className="text-slate-400">Bandera (SVG vectorial)</label>
                  <span className="text-[11px] font-mono text-sky-300">
                    Código: {normalizeFlagCode(teamDraft.flag)}
                  </span>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {FLAG_CATALOG.map((fl) => {
                    const active = normalizeFlagCode(teamDraft.flag) === fl.code;
                    return (
                      <button
                        key={fl.code}
                        type="button"
                        onClick={() => setTeamDraft({ ...teamDraft, flag: fl.code })}
                        className={`px-2 py-1.5 rounded-lg border flex items-center gap-2 text-left cursor-pointer transition ${
                          active
                            ? 'bg-amber-400/20 border-amber-400 text-white'
                            : 'bg-slate-950 border-slate-800 hover:border-sky-500 text-slate-300'
                        }`}
                      >
                        <CountryFlag code={fl.code} size="xs" />
                        <span className="text-[10px] font-bold truncate">{fl.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-sky-200 cursor-pointer bg-slate-950/70 border border-slate-800 rounded-xl px-3.5 py-2.5">
                <input
                  type="checkbox"
                  checked={Boolean(teamDraft.isJapan)}
                  onChange={(e) => setTeamDraft({ ...teamDraft, isJapan: e.target.checked })}
                  className="accent-amber-400"
                />
                <span>
                  Selección local principal (convoca a los mejores jugadores reales de los clubes de la liga y es dirigible como Seleccionador)
                </span>
              </label>

              {/* Star Players Editor */}
              <div className="space-y-2.5 pt-2 border-t border-slate-800">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase text-yellow-300 flex items-center gap-1.5">
                    <Sparkles size={14} /> Estrellas y Supertécnicas ({teamDraft.stars.length})
                  </h4>
                  <button
                    type="button"
                    onClick={addStar}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/60 text-sky-200 text-xs font-bold cursor-pointer"
                  >
                    <Plus size={12} /> Añadir Estrella
                  </button>
                </div>

                <div className="space-y-2">
                  {teamDraft.stars.map((st, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-12 gap-2 items-center bg-slate-950/80 border border-slate-800 rounded-xl p-2.5 text-xs"
                    >
                      <input
                        value={st.name}
                        onChange={(e) => updateStar(idx, { name: e.target.value })}
                        placeholder="Nombre"
                        className="col-span-4 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white"
                      />
                      <select
                        value={st.position}
                        onChange={(e) => updateStar(idx, { position: e.target.value as Position })}
                        className="col-span-2 px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white"
                      >
                        {POSITIONS.map((pos) => (
                          <option key={pos} value={pos}>
                            {pos}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={50}
                        max={99}
                        value={st.ovr}
                        onChange={(e) => updateStar(idx, { ovr: Number(e.target.value) })}
                        className="col-span-2 px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-amber-300 font-bold text-center"
                      />
                      <input
                        value={st.signatureHissatsu}
                        onChange={(e) => updateStar(idx, { signatureHissatsu: e.target.value })}
                        placeholder="Supertécnica estrella"
                        className="col-span-3 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-purple-200"
                      />
                      <button
                        type="button"
                        onClick={() => removeStar(idx)}
                        className="col-span-1 p-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-300 flex items-center justify-center cursor-pointer"
                        title="Quitar estrella"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= MODE 2: INTERNATIONAL TOURNAMENTS ================= */}
      {mode === 'tournaments' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Tournament List */}
          <div className="lg:col-span-4 rounded-xl n3ds-panel p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                <Trophy size={15} className="text-yellow-300" /> Torneos ({intlComps.length})
              </h3>
              <button
                onClick={handleCreateComp}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black cursor-pointer"
              >
                <Plus size={14} /> Nuevo
              </button>
            </div>

            <div className="space-y-2">
              {intlComps.map((c) => {
                const active = selectedCompId === c.id;
                return (
                  <button
                    key={c.id}
                    onClick={() => setSelectedCompId(c.id)}
                    className={`w-full p-3 rounded-xl border text-left transition cursor-pointer ${
                      active
                        ? 'bg-amber-500/15 border-amber-400 text-white'
                        : 'bg-slate-950/60 border-slate-800 hover:bg-slate-800/60 text-slate-300'
                    }`}
                  >
                    <div className="text-xs font-bold">
                      {c.type === 'world_cup' ? '🌍 ' : '🌏 '}
                      {c.name}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      {(() => {
                        const gs = resolveInternationalGroups(c);
                        const total = gs.reduce((s, g) => s + g.teamIds.length, 0);
                        return `${c.type === 'world_cup' ? 'Mundial' : 'Copa Continental'} · ${gs.length} ${
                          gs.length === 1 ? 'grupo' : 'grupos'
                        } (${total} selecciones)`;
                      })()}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Tournament Form */}
          {compDraft && (
            <div className="lg:col-span-8 rounded-xl n3ds-panel p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                <div>
                  <h3 className="text-lg font-black text-white">{compDraft.name}</h3>
                  <p className="text-xs text-slate-400">
                    Configura el formato y las selecciones participantes en cada grupo.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      openConfirmDialog({
                        title: 'Eliminar Torneo de Selecciones',
                        message: `¿Eliminar el torneo "${compDraft.name}"?`,
                        confirmLabel: 'Eliminar',
                        variant: 'danger',
                        onConfirm: () => deleteInternationalCompetition(compDraft.id),
                      });
                    }}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-xs font-bold cursor-pointer"
                  >
                    <Trash2 size={14} /> Eliminar
                  </button>
                  <button
                    onClick={() => upsertInternationalCompetition(compDraft)}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer"
                  >
                    <Save size={14} /> Guardar Torneo
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="md:col-span-2">
                  <label className="block text-slate-400 mb-1">Nombre del Torneo</label>
                  <input
                    value={compDraft.name}
                    onChange={(e) => setCompDraft({ ...compDraft, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Nombre Corto</label>
                  <input
                    value={compDraft.shortName}
                    onChange={(e) => setCompDraft({ ...compDraft, shortName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-slate-400 mb-1">Formato / Calendario</label>
                  <select
                    value={compDraft.type}
                    onChange={(e) => {
                      const nextType = e.target.value as 'world_cup' | 'continental';
                      setCompDraft({ ...compDraft, type: nextType });
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                  >
                    <option value="world_cup">
                      🌍 Mundial (Fase de Grupos + Eliminatorias en Junio)
                    </option>
                    <option value="continental">
                      🌏 Copa Continental (Octubre y Marzo; eliminatorias si tiene ≥2 grupos)
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-400 mb-1">
                    Cantidad de Grupos ({resolveInternationalGroups(compDraft).length})
                  </label>
                  <div className="grid grid-cols-8 gap-1">
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => {
                      const active = resolveInternationalGroups(compDraft).length === n;
                      return (
                        <button
                          key={n}
                          type="button"
                          onClick={() => handleSetGroupCount(n)}
                          className={`py-2 rounded-lg text-xs font-black border transition cursor-pointer ${
                            active
                              ? 'bg-amber-400 text-slate-950 border-white'
                              : 'bg-slate-950 text-slate-300 border-slate-700 hover:border-sky-400'
                          }`}
                        >
                          {n}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Dynamic N-Group Editor */}
              {(() => {
                const groups = resolveInternationalGroups(compDraft);
                const safeIdx = Math.min(activeGroupIdx, Math.max(0, groups.length - 1));
                const currentGroup = groups[safeIdx];
                return (
                  <div className="space-y-3 pt-2 border-t border-slate-800">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {groups.map((g, gi) => (
                          <button
                            key={g.name}
                            type="button"
                            onClick={() => setActiveGroupIdx(gi)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                              safeIdx === gi
                                ? 'bg-amber-400 text-slate-950 border-white'
                                : 'bg-slate-950 text-sky-200 border-slate-700 hover:border-sky-400'
                            }`}
                          >
                            {g.name} ({g.teamIds.length})
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={handleAutoDistributeGroups}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600/25 hover:bg-sky-600/40 border border-sky-400/60 text-[11px] font-bold text-sky-200 cursor-pointer"
                      >
                        <Sparkles size={12} /> Repartir todas automáticamente
                      </button>
                    </div>

                    {currentGroup && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold uppercase text-yellow-300">
                            {currentGroup.name} · {currentGroup.teamIds.length} selecciones asignadas
                          </span>
                          <span className="text-[11px] text-sky-300">
                            Haz clic para añadir o quitar selecciones de {currentGroup.name}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                          {nationalTeams.map((nt) => {
                            const inThis = currentGroup.teamIds.includes(nt.id);
                            const otherGroup = groups.find(
                              (g, gi) => gi !== safeIdx && g.teamIds.includes(nt.id)
                            );
                            return (
                              <button
                                key={nt.id}
                                type="button"
                                onClick={() => toggleTeamInGroupIndex(safeIdx, nt.id)}
                                className={`p-2 rounded-xl border text-left text-xs flex items-center justify-between gap-2 cursor-pointer transition ${
                                  inThis
                                    ? 'bg-emerald-500/20 border-emerald-400 text-white'
                                    : otherGroup
                                    ? 'bg-slate-900/40 border-slate-800 text-slate-500 hover:border-sky-500'
                                    : 'bg-slate-950 border-slate-800 hover:border-sky-400 text-slate-300'
                                }`}
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <CountryFlag
                                    code={nt.flag}
                                    size="xs"
                                    primaryColor={nt.primaryColor}
                                    secondaryColor={nt.secondaryColor}
                                  />
                                  <span className="font-bold truncate">{nt.name}</span>
                                </div>
                                {otherGroup && (
                                  <span className="text-[9px] font-mono text-sky-400 shrink-0">
                                    {otherGroup.name.replace('Grupo ', 'G')}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
