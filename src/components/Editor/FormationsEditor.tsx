import React, { useEffect, useState } from 'react';
import { Copy, Plus, Save, Trash2 } from 'lucide-react';
import { useGame } from '../../store/GameContext';
import { Formation, Position } from '../../types/game';
import { clamp, generateId } from '../../engine/utils';

export const FormationsEditor: React.FC = () => {
  const { career, upsertFormation, deleteFormation } = useGame();
  const [selectedId, setSelectedId] = useState<string>(career.database.formations[0]?.id || '');
  const [draft, setDraft] = useState<Formation | null>(() =>
    career.database.formations[0] ? structuredClone(career.database.formations[0]) : null
  );
  const [selectedSlotIdx, setSelectedSlotIdx] = useState<number>(10);

  useEffect(() => {
    const found = career.database.formations.find((f) => f.id === selectedId) || career.database.formations[0];
    if (found) {
      setSelectedId(found.id);
      setDraft(structuredClone(found));
    }
  }, [selectedId, career.database.formations]);

  const handleCreate = () => {
    const base = career.database.formations[0];
    const next: Formation = {
      ...structuredClone(base),
      id: generateId('f'),
      name: 'Nueva Formación Custom',
      description: 'Creada en el Editor Total.',
    };
    upsertFormation(next);
    setSelectedId(next.id);
  };

  const handlePitchClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!draft) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = clamp(Math.round(((e.clientX - rect.left) / rect.width) * 100), 5, 92);
    const y = clamp(Math.round(((e.clientY - rect.top) / rect.height) * 100), 8, 92);

    const slots = draft.slots.map((s) =>
      s.index === selectedSlotIdx ? { ...s, x, y } : s
    );
    setDraft({ ...draft, slots });
  };

  const activeSlot = draft?.slots.find((s) => s.index === selectedSlotIdx);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Formation List */}
      <div className="lg:col-span-4 rounded-xl n3ds-panel p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">Formaciones ({career.database.formations.length})</h3>
          <button
            onClick={handleCreate}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black cursor-pointer"
          >
            <Plus size={14} /> Nueva
          </button>
        </div>

        <div className="space-y-1.5">
          {career.database.formations.map((f) => {
            const active = selectedId === f.id;
            return (
              <button
                key={f.id}
                onClick={() => setSelectedId(f.id)}
                className={`w-full p-3 rounded-xl border text-left transition cursor-pointer ${
                  active
                    ? 'bg-amber-500/15 border-amber-400 text-white'
                    : 'bg-slate-950/60 border-slate-800 hover:bg-slate-800/60 text-slate-300'
                }`}
              >
                <div className="text-xs font-bold">{f.name}</div>
                <div className="text-[10px] text-slate-400 mt-0.5 line-clamp-1">{f.description}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Pitch Visual Editor */}
      {draft && (
        <div className="lg:col-span-8 rounded-xl n3ds-panel p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex-1 min-w-[200px]">
              <input
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm font-bold text-white"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  const cloned: Formation = {
                    ...structuredClone(draft),
                    id: generateId('f'),
                    name: `${draft.name} (Copia)`,
                  };
                  upsertFormation(cloned);
                  setSelectedId(cloned.id);
                }}
                className="flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-800 text-xs font-bold text-slate-200 cursor-pointer"
              >
                <Copy size={14} /> Clonar
              </button>
              <button
                onClick={() => deleteFormation(draft.id)}
                className="flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs font-bold text-rose-300 cursor-pointer"
              >
                <Trash2 size={14} /> Eliminar
              </button>
              <button
                onClick={() => upsertFormation(draft)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer"
              >
                <Save size={14} /> Guardar Formación
              </button>
            </div>
          </div>

          <p className="text-xs text-slate-400">
            Selecciona una posición en el campo y luego <strong className="text-amber-300">haz clic en cualquier punto del césped</strong> para moverla.
          </p>

          {/* Interactive Click-to-Place Pitch */}
          <div
            onClick={handlePitchClick}
            className="relative w-full aspect-[16/9] rounded-2xl overflow-hidden border-2 border-emerald-700/60 cursor-crosshair select-none"
            style={{
              background:
                'repeating-linear-gradient(90deg, #0b4a2b 0%, #0b4a2b 10%, #0e5934 10%, #0e5934 20%)',
            }}
          >
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none opacity-45">
              <rect x="2" y="3" width="96" height="94" fill="none" stroke="white" strokeWidth="0.5" />
              <line x1="50" y1="3" x2="50" y2="97" stroke="white" strokeWidth="0.5" />
              <circle cx="50" cy="50" r="11" fill="none" stroke="white" strokeWidth="0.5" />
            </svg>

            {draft.slots.map((slot) => {
              const selected = slot.index === selectedSlotIdx;
              return (
                <button
                  key={slot.index}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedSlotIdx(slot.index);
                  }}
                  style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 w-11 h-11 rounded-full font-black text-xs flex flex-col items-center justify-center border-2 transition cursor-pointer ${
                    selected
                      ? 'bg-amber-400 text-slate-950 border-white scale-115 ring-4 ring-amber-400/50 z-20'
                      : 'bg-blue-600 text-white border-white/80 hover:scale-105 z-10'
                  }`}
                >
                  <span>{slot.label}</span>
                  <span className="text-[8px] opacity-80">{slot.role}</span>
                </button>
              );
            })}
          </div>

          {/* Selected Slot Fine Tuning */}
          {activeSlot && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-slate-950/70 border border-slate-800 rounded-xl p-3.5 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Etiqueta (ej. MCO, DC)</label>
                <input
                  value={activeSlot.label}
                  maxLength={4}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      slots: draft.slots.map((s) =>
                        s.index === activeSlot.index ? { ...s, label: e.target.value.toUpperCase() } : s
                      ),
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Rol</label>
                <select
                  value={activeSlot.role}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      slots: draft.slots.map((s) =>
                        s.index === activeSlot.index ? { ...s, role: e.target.value as Position } : s
                      ),
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white"
                >
                  {(['PR', 'DF', 'MC', 'DL'] as Position[]).map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Posición X ({activeSlot.x}%)</label>
                <input
                  type="range"
                  min={5}
                  max={92}
                  value={activeSlot.x}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      slots: draft.slots.map((s) =>
                        s.index === activeSlot.index ? { ...s, x: Number(e.target.value) } : s
                      ),
                    })
                  }
                  className="w-full accent-amber-400 mt-1.5"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Posición Y ({activeSlot.y}%)</label>
                <input
                  type="range"
                  min={8}
                  max={92}
                  value={activeSlot.y}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      slots: draft.slots.map((s) =>
                        s.index === activeSlot.index ? { ...s, y: Number(e.target.value) } : s
                      ),
                    })
                  }
                  className="w-full accent-amber-400 mt-1.5"
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
