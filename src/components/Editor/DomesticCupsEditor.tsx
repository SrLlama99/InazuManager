import React, { useEffect, useMemo, useState } from 'react';
import { Award, Info, Plus, Save, Sparkles, Trash2 } from 'lucide-react';
import { useGame } from '../../store/GameContext';
import { DomesticCupTemplate } from '../../types/game';
import { getDomesticCupTemplates } from '../../engine/domesticCupEngine';
import { generateId } from '../../engine/utils';

export const DomesticCupsEditor: React.FC = () => {
  const { career, upsertDomesticCup, deleteDomesticCup, openConfirmDialog } = useGame();

  const cups = useMemo(() => getDomesticCupTemplates(career.database), [career.database]);
  const [selectedId, setSelectedId] = useState<string>(cups[0]?.id || '');
  const [draft, setDraft] = useState<DomesticCupTemplate | null>(() =>
    cups[0] ? structuredClone(cups[0]) : null
  );

  useEffect(() => {
    const found = cups.find((c) => c.id === selectedId) || cups[0] || null;
    if (found) {
      setSelectedId(found.id);
      setDraft(structuredClone(found));
    } else {
      setDraft(null);
    }
  }, [selectedId, cups]);

  const handleCreate = (leagueId?: string) => {
    const targetLeague =
      (leagueId ? career.database.competitions.find((c) => c.id === leagueId) : null) ||
      career.database.competitions.find((c) => !cups.some((cup) => cup.leagueId === c.id)) ||
      career.database.competitions[0];

    const created: DomesticCupTemplate = {
      id: generateId('cup_tpl'),
      name: targetLeague ? `Copa ${targetLeague.name.replace(/^Liga\s+/i, '')}` : 'Nueva Copa de Liga',
      shortName: targetLeague ? `C${targetLeague.shortName.slice(0, 3).toUpperCase()}` : 'COP',
      leagueId: targetLeague?.id || '',
      prizeMoney: 150000,
      roundWinBonus: 12000,
    };
    upsertDomesticCup(created);
    setSelectedId(created.id);
  };

  const leaguesWithoutCup = career.database.competitions.filter(
    (league) => !cups.some((cup) => cup.leagueId === league.id)
  );

  const linkedLeague = draft
    ? career.database.competitions.find((c) => c.id === draft.leagueId)
    : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left List */}
      <div className="lg:col-span-4 rounded-xl n3ds-panel p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-display font-black uppercase text-white flex items-center gap-1.5">
            <Award size={15} className="text-yellow-300" /> Copas de Liga ({cups.length})
          </h3>
          <button
            onClick={() => handleCreate()}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black cursor-pointer"
          >
            <Plus size={14} /> Nueva
          </button>
        </div>

        <p className="text-[11px] text-sky-200/80 leading-snug">
          Asocia una Copa eliminatoria a cada liga de tu BD. Participarán automáticamente todos los clubes de la liga elegida.
        </p>

        {leaguesWithoutCup.length > 0 && (
          <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-400/50 space-y-1.5">
            <div className="text-[10px] font-bold text-yellow-300 flex items-center gap-1">
              <Sparkles size={12} /> Ligas sin Copa ({leaguesWithoutCup.length})
            </div>
            <div className="flex flex-wrap gap-1.5">
              {leaguesWithoutCup.map((l) => (
                <button
                  key={l.id}
                  onClick={() => handleCreate(l.id)}
                  className="px-2 py-1 rounded bg-amber-400/20 hover:bg-amber-400/35 border border-amber-400/60 text-[10px] font-bold text-yellow-200 cursor-pointer"
                >
                  + Crear Copa de {l.shortName}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-2">
          {cups.length > 0 ? (
            cups.map((cup) => {
              const active = selectedId === cup.id;
              const league = career.database.competitions.find((c) => c.id === cup.leagueId);
              return (
                <button
                  key={cup.id}
                  onClick={() => setSelectedId(cup.id)}
                  className={`w-full p-3 rounded-xl border text-left transition cursor-pointer ${
                    active
                      ? 'bg-amber-500/15 border-amber-400 text-white'
                      : 'bg-slate-950/60 border-slate-800 hover:bg-slate-800/60 text-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold truncate">{cup.name}</span>
                    <span className="text-[9px] font-pixel uppercase px-1.5 py-0.5 rounded bg-slate-900 text-yellow-300 border border-slate-700 shrink-0">
                      {cup.shortName}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400 mt-1 truncate">
                    Liga: {league?.name || 'Sin asignar'} ({league?.teamIds.length || 0} clubes)
                  </div>
                </button>
              );
            })
          ) : (
            <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 text-xs text-slate-400 text-center">
              No hay copas configuradas. Pulsa «Nueva» para añadir una copa a cualquier liga.
            </div>
          )}
        </div>
      </div>

      {/* Right Form */}
      {draft ? (
        <div className="lg:col-span-8 rounded-xl n3ds-panel p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-4">
            <div className="flex items-center gap-2">
              <Award size={18} className="text-yellow-300" />
              <h3 className="text-lg font-black text-white">{draft.name}</h3>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => {
                  openConfirmDialog({
                    title: 'Eliminar Copa',
                    message: `¿Eliminar "${draft.name}" de la Base de Datos?`,
                    confirmLabel: 'Eliminar',
                    variant: 'danger',
                    onConfirm: () => deleteDomesticCup(draft.id),
                  });
                }}
                className="flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs font-bold text-rose-300 cursor-pointer"
              >
                <Trash2 size={14} /> Eliminar
              </button>
              <button
                onClick={() => upsertDomesticCup(draft)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer"
              >
                <Save size={14} /> Guardar en BD
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="md:col-span-2">
              <label className="block text-slate-400 mb-1">Nombre de la Copa</label>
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

            <div className="md:col-span-3">
              <label className="block text-slate-400 mb-1">Liga Asociada (Clubes participantes)</label>
              <select
                value={draft.leagueId}
                onChange={(e) => setDraft({ ...draft, leagueId: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
              >
                {career.database.competitions.map((league) => (
                  <option key={league.id} value={league.id}>
                    {league.name} ({league.shortName} · {league.teamIds.length} clubes)
                  </option>
                ))}
              </select>
            </div>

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
                Prima por Pasar de Ronda ({career.database.rules.currencySymbol})
              </label>
              <input
                type="number"
                step={1000}
                min={0}
                value={draft.roundWinBonus}
                onChange={(e) => setDraft({ ...draft, roundWinBonus: Number(e.target.value) || 0 })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
              />
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#040d22] border border-sky-500/50 flex items-start gap-2.5 text-xs text-sky-100">
            <Info size={16} className="text-yellow-300 shrink-0 mt-0.5" />
            <div>
              Formato eliminatorio a partido único con tanda de penaltis en caso de empate. Con{' '}
              <strong className="text-yellow-300">
                {linkedLeague?.name || 'la liga seleccionada'} ({linkedLeague?.teamIds.length || 0} clubes)
              </strong>
              , el cuadro de rondas se sorteará automáticamente cada temporada y los partidos de tu club se jugarán en directo en el motor 2D.
            </div>
          </div>
        </div>
      ) : (
        <div className="lg:col-span-8 rounded-xl n3ds-panel p-8 text-center text-xs text-sky-300">
          Pulsa «Nueva» para crear una Copa asociada a una liga.
        </div>
      )}
    </div>
  );
};
