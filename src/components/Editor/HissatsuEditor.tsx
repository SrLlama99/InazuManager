import React, { useEffect, useState } from 'react';
import { Copy, Plus, Save, Sparkles, Trash2 } from 'lucide-react';
import { useGame } from '../../store/GameContext';
import { ElementType, Hissatsu, HissatsuCategory } from '../../types/game';
import { generateId } from '../../engine/utils';
import { ElementBadge } from '../Layout/ElementBadge';

export const HissatsuEditor: React.FC = () => {
  const { career, upsertHissatsu, deleteHissatsu } = useGame();
  const [catFilter, setCatFilter] = useState<HissatsuCategory | 'ALL'>('ALL');
  const [selectedId, setSelectedId] = useState<string>(career.database.hissatsus[0]?.id || '');
  const [draft, setDraft] = useState<Hissatsu | null>(() =>
    career.database.hissatsus[0] ? structuredClone(career.database.hissatsus[0]) : null
  );

  const filtered = career.database.hissatsus.filter(
    (h) => catFilter === 'ALL' || h.category === catFilter
  );

  useEffect(() => {
    const found = career.database.hissatsus.find((h) => h.id === selectedId) || career.database.hissatsus[0];
    if (found) {
      setSelectedId(found.id);
      setDraft(structuredClone(found));
    }
  }, [selectedId, career.database.hissatsus]);

  const handleCreate = () => {
    const h: Hissatsu = {
      id: generateId('h'),
      name: 'Nueva Supertécnica Relámpago',
      category: 'Tiro',
      element: 'Aire',
      power: 120,
      tpCost: 36,
      description: 'Supertécnica personalizada creada en el Editor Total.',
      color: '#facc15',
      isCoop: false,
    };
    upsertHissatsu(h);
    setSelectedId(h.id);
  };

  const handleClone = () => {
    if (!draft) return;
    const c: Hissatsu = {
      ...structuredClone(draft),
      id: generateId('h'),
      name: `${draft.name} II`,
    };
    upsertHissatsu(c);
    setSelectedId(c.id);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* List */}
      <div className="lg:col-span-5 rounded-xl n3ds-panel p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">Supertécnicas ({filtered.length})</h3>
          <button
            onClick={handleCreate}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black cursor-pointer"
          >
            <Plus size={14} /> Nueva
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(['ALL', 'Tiro', 'Regate', 'Bloqueo', 'Parada'] as const).map((cat) => (
            <button
              key={cat}
              onClick={() => setCatFilter(cat)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                catFilter === cat
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-slate-950 text-slate-400 border border-slate-800'
              }`}
            >
              {cat === 'ALL' ? 'Todas' : cat}
            </button>
          ))}
        </div>

        <div className="space-y-1.5 max-h-[58vh] overflow-y-auto pr-1">
          {filtered.map((h) => {
            const active = selectedId === h.id;
            return (
              <button
                key={h.id}
                onClick={() => setSelectedId(h.id)}
                className={`w-full flex items-center justify-between p-2.5 rounded-xl border text-left transition cursor-pointer ${
                  active
                    ? 'bg-amber-500/15 border-amber-400 text-white'
                    : 'bg-slate-950/60 border-slate-800 hover:bg-slate-800/60 text-slate-300'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-3.5 h-3.5 rounded-full shrink-0" style={{ backgroundColor: h.color }} />
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{h.name}</div>
                    <div className="text-[10px] text-slate-400">
                      {h.category} · {h.element} {h.isCoop ? '· Combinada' : ''}
                    </div>
                  </div>
                </div>
                <div className="text-right font-mono text-[11px] shrink-0">
                  <div className="text-amber-300 font-bold">POD {h.power}</div>
                  <div className="text-sky-400">{h.tpCost} PT</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Form */}
      {draft && (
        <div className="lg:col-span-7 rounded-xl n3ds-panel p-5 space-y-5">
          {/* Live Cut-In Preview */}
          <div
            className="rounded-2xl border-2 p-4 flex items-center justify-between"
            style={{
              background: `linear-gradient(110deg, #020617 0%, ${draft.color}33 65%, #020617 100%)`,
              borderColor: draft.color,
            }}
          >
            <div>
              <div className="flex items-center gap-2">
                <ElementBadge element={draft.element} />
                <span className="text-[11px] font-bold uppercase text-slate-300">{draft.category}</span>
              </div>
              <div className="text-xl font-black italic text-white mt-1 flex items-center gap-2">
                <Sparkles size={18} style={{ color: draft.color }} />
                {draft.name}
              </div>
            </div>
            <div className="text-right font-mono">
              <div className="text-lg font-black text-amber-300">POD {draft.power}</div>
              <div className="text-xs text-sky-400 font-bold">{draft.tpCost} PT</div>
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            <button
              onClick={handleClone}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
            >
              <Copy size={14} /> Clonar
            </button>
            <button
              onClick={() => deleteHissatsu(draft.id)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs font-bold text-rose-300 cursor-pointer"
            >
              <Trash2 size={14} /> Eliminar
            </button>
            <button
              onClick={() => upsertHissatsu(draft)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer"
            >
              <Save size={14} /> Guardar Supertécnica
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="md:col-span-2">
              <label className="block text-slate-400 mb-1">Nombre de la Supertécnica</label>
              <input
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
              />
            </div>

            <div>
              <label className="block text-slate-400 mb-1">Categoría</label>
              <select
                value={draft.category}
                onChange={(e) => setDraft({ ...draft, category: e.target.value as HissatsuCategory })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
              >
                {(['Tiro', 'Regate', 'Bloqueo', 'Parada'] as HissatsuCategory[]).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-400 mb-1">Afinidad Elemental</label>
              <select
                value={draft.element}
                onChange={(e) => setDraft({ ...draft, element: e.target.value as ElementType })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
              >
                {(['Fuego', 'Aire', 'Bosque', 'Montaña'] as ElementType[]).map((el) => (
                  <option key={el} value={el}>
                    {el}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-400 mb-1">Potencia (20 - 200): {draft.power}</label>
              <input
                type="range"
                min={20}
                max={200}
                value={draft.power}
                onChange={(e) => setDraft({ ...draft, power: Number(e.target.value) })}
                className="w-full accent-amber-400"
              />
            </div>

            <div>
              <label className="block text-slate-400 mb-1">Coste en PT (5 - 90): {draft.tpCost} PT</label>
              <input
                type="range"
                min={5}
                max={90}
                value={draft.tpCost}
                onChange={(e) => setDraft({ ...draft, tpCost: Number(e.target.value) })}
                className="w-full accent-sky-400"
              />
            </div>

            <div>
              <label className="block text-slate-400 mb-1">Color Visual del Destello</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={draft.color}
                  onChange={(e) => setDraft({ ...draft, color: e.target.value })}
                  className="w-10 h-9 rounded cursor-pointer bg-transparent"
                />
                <input
                  value={draft.color}
                  onChange={(e) => setDraft({ ...draft, color: e.target.value })}
                  className="flex-1 px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 font-mono text-white"
                />
              </div>
            </div>

            <div className="flex items-center pt-5">
              <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(draft.isCoop)}
                  onChange={(e) => setDraft({ ...draft, isCoop: e.target.checked })}
                  className="accent-amber-400"
                />
                Es una técnica combinada (Co-op)
              </label>
            </div>

            <div className="md:col-span-2">
              <label className="block text-slate-400 mb-1">Descripción</label>
              <textarea
                rows={3}
                value={draft.description}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
