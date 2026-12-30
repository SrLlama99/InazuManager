import React, { useEffect, useMemo, useState } from 'react';
import { Copy, Plus, Save, Search, Trash2, Upload, UserPlus } from 'lucide-react';
import { useGame } from '../../store/GameContext';
import { BadgeIcon, ElementType, Player, Position, Team } from '../../types/game';
import { generateId } from '../../engine/utils';
import { TeamBadge } from '../Layout/TeamBadge';

const BADGE_ICONS: { id: BadgeIcon; label: string }[] = [
  { id: 'lightning', label: 'Rayo' },
  { id: 'crown', label: 'Corona' },
  { id: 'shield', label: 'Escudo' },
  { id: 'flame', label: 'Llama' },
  { id: 'star', label: 'Estrella' },
  { id: 'wing', label: 'Alas' },
  { id: 'skull', label: 'Calavera' },
  { id: 'bolt', label: 'Destello' },
  { id: 'mountain', label: 'Montaña' },
  { id: 'wave', label: 'Ola' },
];

export const TeamsEditor: React.FC = () => {
  const { career, upsertTeam, deleteTeam, updateDatabase, notify } = useGame();
  const [selectedId, setSelectedId] = useState<string>(career.database.teams[0]?.id || '');
  const [teamSearch, setTeamSearch] = useState<string>('');
  const [draft, setDraft] = useState<Team | null>(() =>
    career.database.teams[0] ? structuredClone(career.database.teams[0]) : null
  );

  const playerCountByTeam = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of career.database.players) {
      if (p.teamId) map.set(p.teamId, (map.get(p.teamId) || 0) + 1);
    }
    return map;
  }, [career.database.players]);

  const filteredTeams = useMemo(() => {
    const q = teamSearch.trim().toLowerCase();
    if (!q) return career.database.teams;
    return career.database.teams.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.shortName.toLowerCase().includes(q) ||
        t.city.toLowerCase().includes(q)
    );
  }, [career.database.teams, teamSearch]);

  useEffect(() => {
    const found = career.database.teams.find((t) => t.id === selectedId) || career.database.teams[0];
    if (found) {
      setSelectedId(found.id);
      setDraft(structuredClone(found));
    }
  }, [selectedId, career.database.teams]);

  const handleCreateNew = () => {
    const newTeam: Team = {
      id: generateId('t'),
      name: 'Nuevo Instituto FC',
      shortName: 'NVO',
      city: 'Ciudad Inazuma',
      stadium: 'Estadio Nuevo',
      coachName: 'Nuevo Entrenador',
      founded: 2026,
      primaryColor: '#38bdf8',
      secondaryColor: '#facc15',
      badgeIcon: 'lightning',
      budget: 300000,
      reputation: 75,
      formationId: career.database.formations[0]?.id || 'f_442_rayo',
      lineup: [],
      bench: [],
      tactics: {
        mentality: 'Equilibrada',
        tempo: 'Normal',
        pressing: 'Medio',
        hissatsuPolicy: 'Equilibrado',
      },
    };
    upsertTeam(newTeam);
    setSelectedId(newTeam.id);
    setDraft(structuredClone(newTeam));
  };

  const handleClone = () => {
    if (!draft) return;
    const cloned: Team = {
      ...structuredClone(draft),
      id: generateId('t'),
      name: `${draft.name} (Copia)`,
      shortName: `${draft.shortName.slice(0, 2)}2`,
      lineup: [],
      bench: [],
    };
    upsertTeam(cloned);
    setSelectedId(cloned.id);
  };

  const handleGenerateSquad = () => {
    if (!draft) return;
    const roles: Position[] = ['PR', 'DF', 'DF', 'DF', 'DF', 'MC', 'MC', 'MC', 'MC', 'DL', 'DL', 'PR', 'MC', 'DL'];
    const elements: ElementType[] = ['Fuego', 'Aire', 'Bosque', 'Montaña'];
    const firstNames = ['Leo', 'Kai', 'Sora', 'Ren', 'Hugo', 'Alex', 'Taro', 'Ken', 'Niko', 'Dani', 'Lucas', 'Yuki', 'Marco', 'Raul'];

    updateDatabase((db) => {
      const target = db.teams.find((t) => t.id === draft.id);
      if (!target) return db;
      const createdIds: string[] = [];

      roles.forEach((pos, idx) => {
        const el = elements[idx % elements.length];
        const hissatsuMatch = db.hissatsus.find(
          (h) =>
            (pos === 'PR' && h.category === 'Parada') ||
            (pos === 'DF' && h.category === 'Bloqueo') ||
            (pos === 'MC' && h.category === 'Regate') ||
            (pos === 'DL' && h.category === 'Tiro')
        );
        const p: Player = {
          id: generateId('p'),
          name: `${firstNames[idx % firstNames.length]} ${target.shortName}`,
          teamId: target.id,
          position: pos,
          element: el,
          age: 14 + (idx % 3),
          number: idx + 1,
          hairColor: target.primaryColor,
          skinTone: '#f3c6a5',
          attributes: {
            kick: pos === 'DL' ? 80 : 62,
            dribble: pos === 'MC' || pos === 'DL' ? 76 : 60,
            defense: pos === 'DF' ? 80 : 58,
            technique: 74,
            speed: 74,
            stamina: 76,
            control: pos === 'PR' ? 82 : pos === 'MC' ? 78 : 66,
            luck: 70,
          },
          maxPe: 145,
          maxPt: 145,
          fitness: 96,
          morale: 80,
          potential: 88,
          value: 45000,
          wage: 1600,
          contractYears: 3,
          hissatsuIds: hissatsuMatch ? [hissatsuMatch.id] : [],
          seasonStats: { matches: 0, goals: 0, assists: 0, saves: 0, hissatsuUsed: 0, ratingSum: 0 },
        };
        db.players.push(p);
        createdIds.push(p.id);
      });

      target.lineup = createdIds.slice(0, 11);
      target.bench = createdIds.slice(11);
      return db;
    }, `14 jugadores generados automáticamente para ${draft.name}.`);
  };

  const handleBadgeUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !draft) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDraft({ ...draft, customBadgeUrl: reader.result });
        notify('Escudo personalizado cargado. Pulsa Guardar Equipo.', 'info');
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left List */}
      <div className="lg:col-span-4 rounded-xl n3ds-panel p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">
            Equipos ({filteredTeams.length}/{career.database.teams.length})
          </h3>
          <button
            onClick={handleCreateNew}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black cursor-pointer"
          >
            <Plus size={14} /> Nuevo
          </button>
        </div>

        <div className="relative">
          <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
          <input
            value={teamSearch}
            onChange={(e) => setTeamSearch(e.target.value)}
            placeholder="Buscar equipo o saga..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
          />
        </div>

        <div className="space-y-1.5 max-h-[58vh] overflow-y-auto pr-1">
          {filteredTeams.map((t) => {
            const count = playerCountByTeam.get(t.id) || 0;
            const active = selectedId === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setSelectedId(t.id)}
                className={`w-full flex items-center justify-between p-2.5 rounded-xl border text-left transition cursor-pointer ${
                  active
                    ? 'bg-amber-500/15 border-amber-400 text-white'
                    : 'bg-slate-950/60 border-slate-800 hover:bg-slate-800/60 text-slate-300'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <TeamBadge team={t} size="sm" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{t.name}</div>
                    <div className="text-[10px] text-slate-400">
                      {t.shortName} · {count} jugadores
                    </div>
                  </div>
                </div>
                <span className="text-[11px] font-bold text-amber-400">Rep {t.reputation}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right Form */}
      {draft && (
        <div className="lg:col-span-8 rounded-xl n3ds-panel p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div className="flex items-center gap-4">
              <TeamBadge team={draft} size="lg" />
              <div>
                <h3 className="text-lg font-black text-white">{draft.name}</h3>
                <p className="text-xs text-slate-400">
                  ID: <span className="font-mono">{draft.id}</span> ·{' '}
                  {playerCountByTeam.get(draft.id) || 0} jugadores en plantilla
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleGenerateSquad}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 text-xs font-bold cursor-pointer"
                title="Genera 14 jugadores para este club"
              >
                <UserPlus size={14} /> +14 Jugadores
              </button>
              <button
                onClick={handleClone}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
              >
                <Copy size={14} /> Clonar
              </button>
              <button
                onClick={() => deleteTeam(draft.id)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-xs font-bold cursor-pointer"
              >
                <Trash2 size={14} /> Eliminar
              </button>
              <button
                onClick={() => upsertTeam(draft)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer"
              >
                <Save size={14} /> Guardar Equipo
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block text-slate-400 mb-1">Nombre del Equipo</label>
              <input
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-400 mb-1">Abreviatura (3 letras)</label>
                <input
                  value={draft.shortName}
                  maxLength={4}
                  onChange={(e) => setDraft({ ...draft, shortName: e.target.value.toUpperCase() })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Año Fundación</label>
                <input
                  type="number"
                  value={draft.founded}
                  onChange={(e) => setDraft({ ...draft, founded: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-400 mb-1">Ciudad / Región</label>
              <input
                value={draft.city}
                onChange={(e) => setDraft({ ...draft, city: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Estadio</label>
              <input
                value={draft.stadium}
                onChange={(e) => setDraft({ ...draft, stadium: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
              />
            </div>

            <div>
              <label className="block text-slate-400 mb-1">Entrenador</label>
              <input
                value={draft.coachName}
                onChange={(e) => setDraft({ ...draft, coachName: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Formación Predeterminada</label>
              <select
                value={draft.formationId}
                onChange={(e) => setDraft({ ...draft, formationId: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
              >
                {career.database.formations.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-400 mb-1">
                Presupuesto ({career.database.rules.currencySymbol})
              </label>
              <input
                type="number"
                step={10000}
                value={draft.budget}
                onChange={(e) => setDraft({ ...draft, budget: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-amber-300 font-bold"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Reputación (1 - 100): {draft.reputation}</label>
              <input
                type="range"
                min={1}
                max={100}
                value={draft.reputation}
                onChange={(e) => setDraft({ ...draft, reputation: Number(e.target.value) })}
                className="w-full accent-amber-400 mt-2"
              />
            </div>

            {/* Colors & Crest */}
            <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-slate-800">
              <div>
                <label className="block text-slate-400 mb-1">Color Principal</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={draft.primaryColor}
                    onChange={(e) => setDraft({ ...draft, primaryColor: e.target.value })}
                    className="w-10 h-9 rounded cursor-pointer bg-transparent"
                  />
                  <input
                    value={draft.primaryColor}
                    onChange={(e) => setDraft({ ...draft, primaryColor: e.target.value })}
                    className="flex-1 px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 font-mono text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Color Secundario</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={draft.secondaryColor}
                    onChange={(e) => setDraft({ ...draft, secondaryColor: e.target.value })}
                    className="w-10 h-9 rounded cursor-pointer bg-transparent"
                  />
                  <input
                    value={draft.secondaryColor}
                    onChange={(e) => setDraft({ ...draft, secondaryColor: e.target.value })}
                    className="flex-1 px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 font-mono text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Icono del Escudo</label>
                <select
                  value={draft.badgeIcon}
                  onChange={(e) => setDraft({ ...draft, badgeIcon: e.target.value as BadgeIcon })}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
                >
                  {BADGE_ICONS.map((ic) => (
                    <option key={ic.id} value={ic.id}>
                      {ic.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Custom Badge Image Upload / URL */}
            <div className="md:col-span-2 flex flex-wrap items-center gap-3 pt-2 border-t border-slate-800">
              <div className="flex-1 min-w-[240px]">
                <label className="block text-slate-400 mb-1">Imagen de Escudo Personalizada (URL o subir archivo)</label>
                <input
                  value={draft.customBadgeUrl || ''}
                  onChange={(e) => setDraft({ ...draft, customBadgeUrl: e.target.value || undefined })}
                  placeholder="https://... o sube una imagen PNG/JPG"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                />
              </div>
              <label className="mt-5 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold cursor-pointer">
                <Upload size={14} /> Subir Escudo
                <input type="file" accept="image/*" onChange={handleBadgeUpload} className="hidden" />
              </label>
              {draft.customBadgeUrl && (
                <button
                  onClick={() => setDraft({ ...draft, customBadgeUrl: undefined })}
                  className="mt-5 px-3 py-2 rounded-xl bg-rose-500/20 text-rose-300 font-bold cursor-pointer"
                >
                  Quitar Imagen
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
