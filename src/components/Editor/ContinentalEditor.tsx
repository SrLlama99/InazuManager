import React, { useEffect, useMemo, useState } from 'react';
import { CheckSquare, Info, Plus, Save, Square, Star, Trash2, Trophy } from 'lucide-react';
import { useGame } from '../../store/GameContext';
import {
  ContinentalCompetitionTemplate,
  ContinentalFormat,
  ContinentalTier,
} from '../../types/game';
import { getContinentalTemplates } from '../../engine/continentalEngine';
import { generateId } from '../../engine/utils';

export const ContinentalEditor: React.FC = () => {
  const { career, upsertContinentalCompetition, deleteContinentalCompetition, openConfirmDialog } =
    useGame();

  const templates = useMemo(
    () => getContinentalTemplates(career.database),
    [career.database]
  );

  const [selectedId, setSelectedId] = useState<string>(templates[0]?.id || '');
  const [draft, setDraft] = useState<ContinentalCompetitionTemplate | null>(() =>
    templates[0] ? structuredClone(templates[0]) : null
  );

  useEffect(() => {
    const found = templates.find((t) => t.id === selectedId) || templates[0] || null;
    if (found) {
      setSelectedId(found.id);
      setDraft(structuredClone(found));
    } else {
      setDraft(null);
    }
  }, [selectedId, templates]);

  const handleCreate = () => {
    const created: ContinentalCompetitionTemplate = {
      id: generateId('cont_tpl'),
      name: 'Nueva Copa Continental',
      shortName: 'NCC',
      tier: 'champions',
      format: 'groups_knockout',
      groupCount: 2,
      prizeMoney: 150000,
      winBonus: 12000,
      qualifyFromPos: 1,
      qualifyToPos: 2,
      sourceLeagueIds: [],
    };
    upsertContinentalCompetition(created);
    setSelectedId(created.id);
  };

  const toggleSourceLeague = (leagueId: string) => {
    if (!draft) return;
    const current = draft.sourceLeagueIds || [];
    const exists = current.includes(leagueId);
    const nextIds = exists ? current.filter((id) => id !== leagueId) : [...current, leagueId];
    setDraft({ ...draft, sourceLeagueIds: nextIds });
  };

  // Compute live preview of how many teams would qualify from current DB leagues
  const previewQualifiedCount = useMemo(() => {
    if (!draft) return 0;
    const leagues =
      draft.sourceLeagueIds && draft.sourceLeagueIds.length > 0
        ? career.database.competitions.filter((c) => draft.sourceLeagueIds.includes(c.id))
        : career.database.competitions;
    const fromIdx = Math.max(0, draft.qualifyFromPos - 1);
    const toIdx = Math.max(fromIdx + 1, draft.qualifyToPos);
    const unique = new Set<string>();
    leagues.forEach((l) => {
      l.teamIds.slice(fromIdx, toIdx).forEach((tid) => unique.add(tid));
    });
    return unique.size;
  }, [draft, career.database.competitions]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left List */}
      <div className="lg:col-span-4 rounded-xl n3ds-panel p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-display font-black uppercase text-white flex items-center gap-1.5">
            <Star size={15} className="text-yellow-300" /> Continentales ({templates.length})
          </h3>
          <button
            onClick={handleCreate}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black cursor-pointer"
          >
            <Plus size={14} /> Nueva
          </button>
        </div>

        <div className="space-y-2">
          {templates.length > 0 ? (
            templates.map((c) => {
              const active = selectedId === c.id;
              return (
                <button
                  key={c.id}
                  onClick={() => setSelectedId(c.id)}
                  className={`w-full p-3 rounded-xl border text-left transition cursor-pointer ${
                    active
                      ? 'bg-amber-500/15 border-amber-400 text-white'
                      : 'bg-slate-950/60 border-slate-800 hover:bg-slate-800/60 text-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold truncate">{c.name}</span>
                    <span className="text-[9px] font-pixel uppercase px-1.5 py-0.5 rounded bg-slate-900 text-yellow-300 border border-slate-700 shrink-0">
                      {c.shortName}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400 mt-1">
                    Clasifican: {c.qualifyFromPos}º–{c.qualifyToPos}º ·{' '}
                    {c.format === 'groups_knockout' ? `${c.groupCount || 2} grupos · ` : ''}
                    {c.sourceLeagueIds.length === 0
                      ? 'Todas las ligas'
                      : `${c.sourceLeagueIds.length} ${c.sourceLeagueIds.length === 1 ? 'liga' : 'ligas'}`}
                  </div>
                </button>
              );
            })
          ) : (
            <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 text-xs text-slate-400 text-center">
              No hay competiciones continentales configuradas. Pulsa «Nueva» para crear una.
            </div>
          )}
        </div>
      </div>

      {/* Right Form */}
      {draft ? (
        <div className="lg:col-span-8 rounded-xl n3ds-panel p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-4">
            <div className="flex items-center gap-2">
              <Trophy size={18} className="text-yellow-300" />
              <h3 className="text-lg font-black text-white">{draft.name}</h3>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => {
                  openConfirmDialog({
                    title: 'Eliminar competición continental',
                    message: `¿Eliminar "${draft.name}" de la Base de Datos?`,
                    confirmLabel: 'Eliminar',
                    variant: 'danger',
                    onConfirm: () => deleteContinentalCompetition(draft.id),
                  });
                }}
                className="flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs font-bold text-rose-300 cursor-pointer"
              >
                <Trash2 size={14} /> Eliminar
              </button>
              <button
                onClick={() => {
                  const cleanFrom = Math.max(1, Math.round(draft.qualifyFromPos));
                  const cleanTo = Math.max(cleanFrom, Math.round(draft.qualifyToPos));
                  upsertContinentalCompetition({
                    ...draft,
                    qualifyFromPos: cleanFrom,
                    qualifyToPos: cleanTo,
                  });
                }}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer"
              >
                <Save size={14} /> Guardar en BD
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="md:col-span-2">
              <label className="block text-slate-400 mb-1">Nombre del Torneo Continental</label>
              <input
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Abreviatura</label>
              <input
                value={draft.shortName}
                maxLength={6}
                onChange={(e) => setDraft({ ...draft, shortName: e.target.value.toUpperCase() })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white uppercase"
              />
            </div>

            <div>
              <label className="block text-slate-400 mb-1">Categoría / Nivel</label>
              <select
                value={draft.tier}
                onChange={(e) => setDraft({ ...draft, tier: e.target.value as ContinentalTier })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
              >
                <option value="champions">★ Champions (1ª Continental)</option>
                <option value="europa">◆ Copa Continental (2ª)</option>
                <option value="conference">● Conference (3ª)</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-400 mb-1">Formato del Torneo</label>
              <select
                value={draft.format}
                onChange={(e) => setDraft({ ...draft, format: e.target.value as ContinentalFormat })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
              >
                <option value="groups_knockout">Fase de Grupos + Eliminatorias</option>
                <option value="league_final">Fase de Liga Única + Gran Final</option>
                <option value="knockout">Eliminatorias Directas (Octavos/Cuartos/Semis/Final)</option>
              </select>
            </div>

            {draft.format === 'groups_knockout' && (
              <div>
                <label className="block text-slate-400 mb-1">
                  Cantidad de Grupos ({draft.groupCount || 2})
                </label>
                <div className="grid grid-cols-8 gap-1">
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => {
                    const active = (draft.groupCount || 2) === n;
                    return (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setDraft({ ...draft, groupCount: n })}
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
            )}

            <div>
              <label className="block text-slate-400 mb-1">
                Premio Campeón ({career.database.rules.currencySymbol})
              </label>
              <input
                type="number"
                step={5000}
                min={0}
                value={draft.prizeMoney}
                onChange={(e) => setDraft({ ...draft, prizeMoney: Number(e.target.value) || 0 })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
              />
            </div>

            <div>
              <label className="block text-slate-400 mb-1">
                Prima por Victoria ({career.database.rules.currencySymbol})
              </label>
              <input
                type="number"
                step={1000}
                min={0}
                value={draft.winBonus}
                onChange={(e) => setDraft({ ...draft, winBonus: Number(e.target.value) || 0 })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
              />
            </div>

            <div>
              <label className="block text-slate-400 mb-1">Clasifica desde puesto en Liga</label>
              <input
                type="number"
                min={1}
                max={30}
                value={draft.qualifyFromPos}
                onChange={(e) => {
                  const val = Math.max(1, Number(e.target.value) || 1);
                  setDraft({
                    ...draft,
                    qualifyFromPos: val,
                    qualifyToPos: Math.max(val, draft.qualifyToPos),
                  });
                }}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
              />
            </div>

            <div>
              <label className="block text-slate-400 mb-1">Hasta puesto en Liga (incluido)</label>
              <input
                type="number"
                min={draft.qualifyFromPos}
                max={30}
                value={draft.qualifyToPos}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    qualifyToPos: Math.max(draft.qualifyFromPos, Number(e.target.value) || draft.qualifyFromPos),
                  })
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
              />
            </div>
          </div>

          {/* Source Leagues Selector */}
          <div className="space-y-2.5 pt-2 border-t border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-yellow-300 uppercase">
                  Ligas que clasifican a este torneo
                </div>
                <p className="text-[11px] text-slate-400">
                  Si no seleccionas ninguna liga concreta, clasificarán automáticamente los puestos {draft.qualifyFromPos}º–{draft.qualifyToPos}º de <strong>todas las ligas</strong> creadas en la BD.
                </p>
              </div>
              {draft.sourceLeagueIds.length > 0 && (
                <button
                  onClick={() => setDraft({ ...draft, sourceLeagueIds: [] })}
                  className="text-[11px] font-bold text-sky-300 hover:underline cursor-pointer"
                >
                  Usar todas las ligas
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {career.database.competitions.map((league) => {
                const selected = draft.sourceLeagueIds.includes(league.id);
                const allMode = draft.sourceLeagueIds.length === 0;
                return (
                  <button
                    key={league.id}
                    type="button"
                    onClick={() => toggleSourceLeague(league.id)}
                    className={`p-3 rounded-xl border text-left transition flex items-center justify-between gap-2 cursor-pointer ${
                      selected
                        ? 'bg-emerald-500/15 border-emerald-400 text-white'
                        : allMode
                        ? 'bg-blue-600/10 border-sky-500/50 text-sky-100'
                        : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-600'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{league.name}</div>
                      <div className="text-[10px] text-slate-400">
                        {league.shortName} · {league.teamIds.length} equipos
                      </div>
                    </div>
                    <span className="shrink-0">
                      {selected || allMode ? (
                        <CheckSquare size={16} className={selected ? 'text-emerald-400' : 'text-sky-400'} />
                      ) : (
                        <Square size={16} className="text-slate-600" />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Qualification Preview */}
          <div className="p-3.5 rounded-xl bg-[#040d22] border border-sky-500/50 flex items-start gap-2.5 text-xs text-sky-100">
            <Info size={16} className="text-yellow-300 shrink-0 mt-0.5" />
            <div>
              Con tu base de datos actual se clasificarán{' '}
              <strong className="text-yellow-300">{previewQualifiedCount} clubes</strong> reales (
              {previewQualifiedCount < 2
                ? 'se necesitan al menos 2 clubes para disputarse'
                : previewQualifiedCount === 2
                ? 'se jugará Gran Final directa'
                : draft.format === 'groups_knockout'
                ? (() => {
                    const effG = Math.max(1, Math.min(draft.groupCount || 2, Math.floor(previewQualifiedCount / 2)));
                    return effG === 1
                      ? 'se jugará en Fase de Liga única + Gran Final'
                      : `se repartirán en ${effG} grupos (${
                          effG < (draft.groupCount || 2)
                            ? `configurados ${draft.groupCount || 2}, necesita ≥${(draft.groupCount || 2) * 2} clubes`
                            : 'configuración completa'
                        }) + eliminatorias hasta la Final`;
                  })()
                : draft.format === 'knockout'
                ? 'se jugará en eliminatorias directas hasta la Final'
                : 'se jugará en Fase de Liga única + Gran Final'}
              ). Cuando añadas nuevas ligas en <strong>Ligas</strong>, se sumarán automáticamente aquí.
            </div>
          </div>
        </div>
      ) : (
        <div className="lg:col-span-8 rounded-xl n3ds-panel p-8 text-center text-xs text-sky-300">
          Crea una competición continental con el botón «Nueva» para configurarla.
        </div>
      )}
    </div>
  );
};
