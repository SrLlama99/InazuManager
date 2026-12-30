import React, { useEffect, useState } from 'react';
import { Binoculars, Copy, Plus, Save, Search, Trash2 } from 'lucide-react';
import { useGame } from '../../store/GameContext';
import { Scout, ScoutSpecialty, ScoutStats } from '../../types/game';
import { INITIAL_SCOUTS } from '../../data/initialDatabase';
import { generateId } from '../../engine/utils';
import { getScoutDaysRequired } from '../../engine/scoutingEngine';

const SPECIALTIES: ScoutSpecialty[] = [
  'General',
  'Promesas',
  'Supertécnicas',
  'Portería',
  'Ataque',
  'Defensa',
];

const STAT_META: { key: keyof ScoutStats; label: string; accent: string }[] = [
  { key: 'judgingAbility', label: 'Calidad Actual', accent: 'accent-amber-400' },
  { key: 'judgingPotential', label: 'Potencial', accent: 'accent-emerald-400' },
  { key: 'speed', label: 'Velocidad', accent: 'accent-sky-400' },
  { key: 'tactics', label: 'Supertécnicas', accent: 'accent-purple-400' },
];

export const ScoutsEditor: React.FC = () => {
  const { career, upsertScout, deleteScout } = useGame();
  const scouts =
    career.database.scouts && career.database.scouts.length > 0
      ? career.database.scouts
      : INITIAL_SCOUTS;

  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>(scouts[0]?.id || '');
  const [draft, setDraft] = useState<Scout | null>(() =>
    scouts[0] ? structuredClone(scouts[0]) : null
  );

  const filtered = scouts.filter(
    (s) => !search || s.name.toLowerCase().includes(search.toLowerCase())
  );

  useEffect(() => {
    const found = scouts.find((s) => s.id === selectedId) || scouts[0];
    if (found) {
      setSelectedId(found.id);
      setDraft(structuredClone(found));
    } else {
      setDraft(null);
    }
  }, [selectedId, scouts]);

  const handleCreate = () => {
    const s: Scout = {
      id: generateId('sc'),
      name: 'Nuevo Ojeador',
      age: 24,
      specialty: 'Promesas',
      teamId: null,
      stats: {
        judgingAbility: 80,
        judgingPotential: 85,
        speed: 82,
        tactics: 78,
      },
      signingFee: 15000,
      wage: 1000,
      hairColor: '#38bdf8',
      bio: 'Ojeador personalizado creado desde el Editor Total.',
    };
    upsertScout(s);
    setSelectedId(s.id);
  };

  const handleClone = () => {
    if (!draft) return;
    const cloned: Scout = {
      ...structuredClone(draft),
      id: generateId('sc'),
      name: `${draft.name} (Copia)`,
      teamId: null,
    };
    upsertScout(cloned);
    setSelectedId(cloned.id);
  };

  const avgRating = (s: Scout) =>
    Math.round(
      (s.stats.judgingAbility + s.stats.judgingPotential + s.stats.speed + s.stats.tactics) / 4
    );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left List */}
      <div className="lg:col-span-4 rounded-xl n3ds-panel p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
            <Binoculars size={15} className="text-yellow-300" />
            Ojeadores ({filtered.length})
          </h3>
          <button
            onClick={handleCreate}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black cursor-pointer"
          >
            <Plus size={14} /> Nuevo
          </button>
        </div>

        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar ojeador..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
          />
        </div>

        <div className="space-y-1.5 max-h-[58vh] overflow-y-auto pr-1">
          {filtered.map((s) => {
            const active = selectedId === s.id;
            const club = career.database.teams.find((t) => t.id === s.teamId);
            return (
              <button
                key={s.id}
                onClick={() => setSelectedId(s.id)}
                className={`w-full flex items-center justify-between p-2.5 rounded-xl border text-left transition cursor-pointer ${
                  active
                    ? 'bg-amber-500/15 border-amber-400 text-white'
                    : 'bg-slate-950/60 border-slate-800 hover:bg-slate-800/60 text-slate-300'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">{s.name}</div>
                  <div className="text-[10px] text-slate-400 truncate">
                    {s.specialty} · {club ? club.shortName : 'Disponible'}
                  </div>
                </div>
                <span className="text-xs font-black text-amber-400 ml-2">{avgRating(s)}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right Editor Form */}
      {draft && (
        <div className="lg:col-span-8 rounded-xl n3ds-panel p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-black text-white">{draft.name}</h3>
                <span className="px-2 py-0.5 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-300 text-xs font-black">
                  MEDIA {avgRating(draft)}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Tiempo estimado de informe: <strong className="text-sky-300">{getScoutDaysRequired(draft, 'rapido')} días</strong> (rápido) /{' '}
                <strong className="text-emerald-300">{getScoutDaysRequired(draft, 'completo')} días</strong> (completo)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleClone}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
              >
                <Copy size={14} /> Clonar
              </button>
              <button
                onClick={() => deleteScout(draft.id)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-xs font-bold cursor-pointer"
              >
                <Trash2 size={14} /> Eliminar
              </button>
              <button
                onClick={() => upsertScout(draft)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer"
              >
                <Save size={14} /> Guardar Ojeador
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="md:col-span-2">
              <label className="block text-slate-400 mb-1">Nombre del Ojeador</label>
              <input
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Edad</label>
              <input
                type="number"
                min={12}
                max={85}
                value={draft.age}
                onChange={(e) => setDraft({ ...draft, age: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
              />
            </div>

            <div>
              <label className="block text-slate-400 mb-1">Especialidad</label>
              <select
                value={draft.specialty}
                onChange={(e) => setDraft({ ...draft, specialty: e.target.value as ScoutSpecialty })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
              >
                {SPECIALTIES.map((sp) => (
                  <option key={sp} value={sp}>
                    {sp}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-slate-400 mb-1">Club Actual</label>
              <select
                value={draft.teamId || 'FREE'}
                onChange={(e) =>
                  setDraft({ ...draft, teamId: e.target.value === 'FREE' ? null : e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
              >
                <option value="FREE">Libre (Disponible para contratar)</option>
                {career.database.teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-400 mb-1">
                Coste de Firma ({career.database.rules.currencySymbol})
              </label>
              <input
                type="number"
                step={500}
                min={0}
                value={draft.signingFee}
                onChange={(e) => setDraft({ ...draft, signingFee: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-amber-300 font-bold"
              />
            </div>

            <div>
              <label className="block text-slate-400 mb-1">
                Salario Semanal ({career.database.rules.currencySymbol})
              </label>
              <input
                type="number"
                step={50}
                min={0}
                value={draft.wage}
                onChange={(e) => setDraft({ ...draft, wage: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sky-300 font-bold"
              />
            </div>

            <div>
              <label className="block text-slate-400 mb-1">Color de Pelo</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={draft.hairColor}
                  onChange={(e) => setDraft({ ...draft, hairColor: e.target.value })}
                  className="w-10 h-9 rounded cursor-pointer bg-transparent"
                />
                <input
                  value={draft.hairColor}
                  onChange={(e) => setDraft({ ...draft, hairColor: e.target.value })}
                  className="flex-1 px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 font-mono text-white"
                />
              </div>
            </div>
          </div>

          {/* 4 Scout Stats */}
          <div className="pt-3 border-t border-slate-800 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-amber-400">
              Estadísticas de Ojeo (1 - 99)
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              {STAT_META.map((m) => (
                <div key={m.key} className="flex items-center gap-3">
                  <span className="w-28 text-slate-200 font-semibold">{m.label}</span>
                  <input
                    type="range"
                    min={1}
                    max={99}
                    value={draft.stats[m.key]}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        stats: { ...draft.stats, [m.key]: Number(e.target.value) },
                      })
                    }
                    className={`flex-1 ${m.accent}`}
                  />
                  <input
                    type="number"
                    min={1}
                    max={99}
                    value={draft.stats[m.key]}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        stats: {
                          ...draft.stats,
                          [m.key]: Math.max(1, Math.min(99, Number(e.target.value))),
                        },
                      })
                    }
                    className="w-14 px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-center font-mono text-white"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-800 text-xs">
            <label className="block text-slate-400 mb-1">Biografía / Notas</label>
            <textarea
              rows={2}
              value={draft.bio}
              onChange={(e) => setDraft({ ...draft, bio: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
            />
          </div>
        </div>
      )}
    </div>
  );
};
