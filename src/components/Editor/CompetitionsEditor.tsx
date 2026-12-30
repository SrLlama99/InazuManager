import React, { useEffect, useState } from 'react';
import { Award, Plus, RefreshCw, Save, Star, Trash2, Trophy } from 'lucide-react';
import { useGame } from '../../store/GameContext';
import { Competition } from '../../types/game';
import { generateId } from '../../engine/utils';
import { TeamBadge } from '../Layout/TeamBadge';
import { DomesticCupsEditor } from './DomesticCupsEditor';
import { ContinentalEditor } from './ContinentalEditor';
import { getDomesticCupTemplates } from '../../engine/domesticCupEngine';
import { getContinentalTemplates } from '../../engine/continentalEngine';

type CompetitionSubTab = 'leagues' | 'cups' | 'continental';

export const CompetitionsEditor: React.FC = () => {
  const { career, upsertCompetition, deleteCompetition } = useGame();
  const [subTab, setSubTab] = useState<CompetitionSubTab>('leagues');
  const [selectedId, setSelectedId] = useState<string>(career.database.competitions[0]?.id || '');
  const [draft, setDraft] = useState<Competition | null>(() =>
    career.database.competitions[0] ? structuredClone(career.database.competitions[0]) : null
  );

  useEffect(() => {
    const found =
      career.database.competitions.find((c) => c.id === selectedId) || career.database.competitions[0];
    if (found) {
      setSelectedId(found.id);
      setDraft(structuredClone(found));
    }
  }, [selectedId, career.database.competitions]);

  const handleCreate = () => {
    const comp: Competition = {
      id: generateId('comp'),
      name: 'Torneo Frontier Internacional',
      shortName: 'TFI',
      type: 'Liga',
      teamIds: career.database.teams.map((t) => t.id),
      pointsForWin: 3,
      pointsForDraw: 1,
      pointsForLoss: 0,
      rounds: 2,
      prizeMoney: 500000,
    };
    upsertCompetition(comp, true);
    setSelectedId(comp.id);
  };

  const toggleTeam = (teamId: string) => {
    if (!draft) return;
    const exists = draft.teamIds.includes(teamId);
    const nextIds = exists ? draft.teamIds.filter((id) => id !== teamId) : [...draft.teamIds, teamId];
    setDraft({ ...draft, teamIds: nextIds });
  };

  const cupsCount = getDomesticCupTemplates(career.database).length;
  const continentalCount = getContinentalTemplates(career.database).length;

  return (
    <div className="space-y-4">
      {/* Grouped Sub-Tabs inside Competiciones */}
      <div className="flex flex-wrap items-center gap-2 bg-[#040e26] border-2 border-[#1e40af] rounded-xl p-2">
        {(
          [
            {
              id: 'leagues',
              label: 'Ligas',
              count: career.database.competitions.length,
              icon: <Trophy size={14} />,
            },
            {
              id: 'cups',
              label: 'Copas de Liga',
              count: cupsCount,
              icon: <Award size={14} />,
            },
            {
              id: 'continental',
              label: 'Continentales (Champions)',
              count: continentalCount,
              icon: <Star size={14} />,
            },
          ] as { id: CompetitionSubTab; label: string; count: number; icon: React.ReactNode }[]
        ).map((tab) => {
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setSubTab(tab.id)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs n3ds-btn cursor-pointer ${
                active ? 'n3ds-btn-gold' : 'n3ds-btn-steel opacity-85'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded text-[9px] font-pixel ${
                  active ? 'bg-slate-950/25 text-slate-950' : 'bg-[#040d22] text-yellow-300'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {subTab === 'cups' ? (
        <DomesticCupsEditor />
      ) : subTab === 'continental' ? (
        <ContinentalEditor />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-4 rounded-xl n3ds-panel p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">Competiciones ({career.database.competitions.length})</h3>
          <button
            onClick={handleCreate}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black cursor-pointer"
          >
            <Plus size={14} /> Nueva
          </button>
        </div>

        <div className="space-y-2">
          {career.database.competitions.map((c) => {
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
                <div className="text-xs font-bold">{c.name}</div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  {c.type} · {c.teamIds.length} equipos · {c.rounds === 2 ? 'Ida y vuelta' : 'Solo ida'}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {draft && (
        <div className="lg:col-span-8 rounded-xl n3ds-panel p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-4">
            <h3 className="text-lg font-black text-white">{draft.name}</h3>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => deleteCompetition(draft.id)}
                className="flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs font-bold text-rose-300 cursor-pointer"
              >
                <Trash2 size={14} /> Eliminar
              </button>
              <button
                onClick={() => upsertCompetition(draft, false)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white cursor-pointer"
              >
                <Save size={14} /> Guardar
              </button>
              <button
                onClick={() => upsertCompetition(draft, true)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer"
              >
                <RefreshCw size={14} /> Guardar y Regenerar Calendario
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="md:col-span-2">
              <label className="block text-slate-400 mb-1">Nombre de la Competición</label>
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
                onChange={(e) => setDraft({ ...draft, shortName: e.target.value.toUpperCase() })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-mono"
              />
            </div>

            <div>
              <label className="block text-slate-400 mb-1">Puntos Victoria / Empate / Derrota</label>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  value={draft.pointsForWin}
                  onChange={(e) => setDraft({ ...draft, pointsForWin: Number(e.target.value) })}
                  className="px-2 py-2 rounded-lg bg-slate-950 border border-slate-700 text-center text-emerald-400 font-bold"
                />
                <input
                  type="number"
                  value={draft.pointsForDraw}
                  onChange={(e) => setDraft({ ...draft, pointsForDraw: Number(e.target.value) })}
                  className="px-2 py-2 rounded-lg bg-slate-950 border border-slate-700 text-center text-slate-200 font-bold"
                />
                <input
                  type="number"
                  value={draft.pointsForLoss}
                  onChange={(e) => setDraft({ ...draft, pointsForLoss: Number(e.target.value) })}
                  className="px-2 py-2 rounded-lg bg-slate-950 border border-slate-700 text-center text-rose-400 font-bold"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-400 mb-1">Vueltas</label>
              <select
                value={draft.rounds}
                onChange={(e) => setDraft({ ...draft, rounds: Number(e.target.value) as 1 | 2 })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
              >
                <option value={1}>1 vuelta (solo ida)</option>
                <option value={2}>2 vueltas (ida y vuelta)</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-400 mb-1">
                Premio Campeón ({career.database.rules.currencySymbol})
              </label>
              <input
                type="number"
                step={25000}
                value={draft.prizeMoney}
                onChange={(e) => setDraft({ ...draft, prizeMoney: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-amber-300 font-bold"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-800">
            <h4 className="text-xs font-bold uppercase tracking-wider text-amber-400 mb-2">
              Equipos Participantes ({draft.teamIds.length})
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
              {career.database.teams.map((t) => {
                const included = draft.teamIds.includes(t.id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => toggleTeam(t.id)}
                    className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left text-xs transition cursor-pointer ${
                      included
                        ? 'bg-emerald-500/15 border-emerald-400 text-white font-bold'
                        : 'bg-slate-950/60 border-slate-800 text-slate-400'
                    }`}
                  >
                    <TeamBadge team={t} size="xs" />
                    <span className="truncate">{t.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
        </div>
      )}
    </div>
  );
};
