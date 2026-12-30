import React, { useEffect, useMemo, useState } from 'react';
import { Copy, Plus, Save, Search, Sparkles, Trash2, Upload } from 'lucide-react';
import { useGame } from '../../store/GameContext';
import { ElementType, Player, PlayerAttributes, Position, SquadRole } from '../../types/game';
import { calculatePlayerOverall, generateId, getPositionColors } from '../../engine/utils';
import { PlayerAvatar } from '../Layout/PlayerAvatar';
import { CountryFlag, FLAG_CATALOG } from '../Layout/CountryFlag';

const ATTR_META: { key: keyof PlayerAttributes; label: string }[] = [
  { key: 'kick', label: 'Tiro' },
  { key: 'dribble', label: 'Regate' },
  { key: 'defense', label: 'Defensa' },
  { key: 'technique', label: 'Técnica' },
  { key: 'speed', label: 'Rapidez' },
  { key: 'stamina', label: 'Aguante' },
  { key: 'control', label: 'Control' },
  { key: 'luck', label: 'Suerte' },
];

export const PlayersEditor: React.FC = () => {
  const { career, upsertPlayer, deletePlayer, notify } = useGame();
  const [search, setSearch] = useState('');
  const [teamFilter, setTeamFilter] = useState<string>('ALL');
  const [listLimit, setListLimit] = useState<number>(80);
  const [selectedId, setSelectedId] = useState<string>(career.database.players[0]?.id || '');
  const [draft, setDraft] = useState<Player | null>(() =>
    career.database.players[0] ? structuredClone(career.database.players[0]) : null
  );

  const filtered = useMemo(() => {
    return career.database.players
      .filter((p) => {
        if (teamFilter === 'FREE' && p.teamId !== null) return false;
        if (teamFilter !== 'ALL' && teamFilter !== 'FREE' && p.teamId !== teamFilter) return false;
        if (search && !p.name.toLowerCase().includes(search.toLowerCase())) return false;
        return true;
      })
      .sort((a, b) => calculatePlayerOverall(b) - calculatePlayerOverall(a));
  }, [career.database.players, teamFilter, search]);

  useEffect(() => {
    setListLimit(80);
  }, [search, teamFilter]);

  const visiblePlayers = useMemo(() => filtered.slice(0, listLimit), [filtered, listLimit]);

  useEffect(() => {
    const found = career.database.players.find((p) => p.id === selectedId);
    if (found) {
      setDraft(structuredClone(found));
    } else if (career.database.players[0]) {
      setSelectedId(career.database.players[0].id);
      setDraft(structuredClone(career.database.players[0]));
    }
  }, [selectedId, career.database.players]);

  const handleCreatePlayer = () => {
    const newPlayer: Player = {
      id: generateId('p'),
      name: 'Nuevo Jugador Estrella',
      teamId: teamFilter !== 'ALL' && teamFilter !== 'FREE' ? teamFilter : career.userTeamId,
      nationality: 'JP',
      position: 'DL',
      element: 'Fuego',
      age: 14,
      number: 99,
      hairColor: '#facc15',
      skinTone: '#f3c6a5',
      attributes: {
        kick: 82,
        dribble: 78,
        defense: 55,
        technique: 78,
        speed: 82,
        stamina: 75,
        control: 72,
        luck: 76,
      },
      maxPe: 150,
      maxPt: 155,
      fitness: 100,
      morale: 85,
      potential: 92,
      value: 120000,
      wage: 3500,
      contractYears: 3,
      hissatsuIds: career.database.hissatsus[0] ? [career.database.hissatsus[0].id] : [],
      seasonStats: { matches: 0, goals: 0, assists: 0, saves: 0, hissatsuUsed: 0, ratingSum: 0 },
    };
    upsertPlayer(newPlayer);
    setSelectedId(newPlayer.id);
    setDraft(structuredClone(newPlayer));
  };

  const handleClone = () => {
    if (!draft) return;
    const cloned: Player = {
      ...structuredClone(draft),
      id: generateId('p'),
      name: `${draft.name} (Clon)`,
    };
    upsertPlayer(cloned);
    setSelectedId(cloned.id);
  };

  const toggleHissatsu = (hid: string) => {
    if (!draft) return;
    const exists = draft.hissatsuIds.includes(hid);
    const nextIds = exists
      ? draft.hissatsuIds.filter((id) => id !== hid)
      : [...draft.hissatsuIds, hid].slice(0, 6);
    setDraft({ ...draft, hissatsuIds: nextIds });
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !draft) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDraft({ ...draft, customAvatarUrl: reader.result });
        notify('Retrato personalizado cargado. Pulsa Guardar Jugador.', 'info');
      }
    };
    reader.readAsDataURL(file);
  };

  const kitColor = draft?.teamId
    ? career.database.teams.find((t) => t.id === draft.teamId)?.primaryColor || '#38bdf8'
    : '#64748b';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left Player List */}
      <div className="lg:col-span-4 rounded-xl n3ds-panel p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-white">Jugadores ({filtered.length})</h3>
          <button
            onClick={handleCreatePlayer}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black cursor-pointer"
          >
            <Plus size={14} /> Nuevo
          </button>
        </div>

        <div className="space-y-2">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrar por nombre..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
            />
          </div>
          <select
            value={teamFilter}
            onChange={(e) => setTeamFilter(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
          >
            <option value="ALL">Todos los equipos</option>
            <option value="FREE">Solo Agentes Libres</option>
            {career.database.teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5 max-h-[55vh] overflow-y-auto pr-1">
          {visiblePlayers.map((p) => {
            const active = selectedId === p.id;
            const team = career.database.teams.find((t) => t.id === p.teamId);
            return (
              <button
                key={p.id}
                onClick={() => setSelectedId(p.id)}
                className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl border text-left transition cursor-pointer ${
                  active
                    ? 'bg-amber-500/15 border-amber-400 text-white'
                    : 'bg-slate-950/60 border-slate-800 hover:bg-slate-800/60 text-slate-300'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <PlayerAvatar player={p} kitColor={team?.primaryColor} size="sm" />
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${getPositionColors(p.position)}`}>
                    {p.position}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{p.name}</div>
                    <div className="text-[10px] text-slate-400 truncate">
                      {team ? team.shortName : 'Libre'} · {p.element}
                    </div>
                  </div>
                </div>
                <span className="text-xs font-black text-amber-400">{calculatePlayerOverall(p)}</span>
              </button>
            );
          })}
          {filtered.length > visiblePlayers.length && (
            <button
              onClick={() => setListLimit((n) => n + 80)}
              className="w-full py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-sky-500/50 text-xs font-bold text-sky-200 cursor-pointer"
            >
              Mostrar más ({visiblePlayers.length} / {filtered.length})
            </button>
          )}
        </div>
      </div>

      {/* Right Full Player Form */}
      {draft && (
        <div className="lg:col-span-8 rounded-xl n3ds-panel p-5 space-y-5 max-h-[76vh] overflow-y-auto">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div className="flex items-center gap-3.5">
              <PlayerAvatar player={draft} kitColor={kitColor} size="lg" />
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-black text-white">{draft.name}</h3>
                  <span className="px-2 py-0.5 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-300 text-xs font-black">
                    OVR {calculatePlayerOverall(draft)}
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  Edita cualquier atributo, supertécnicas, equipo, apariencia y valor.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleClone}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
              >
                <Copy size={14} /> Clonar
              </button>
              <button
                onClick={() => deletePlayer(draft.id)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-xs font-bold cursor-pointer"
              >
                <Trash2 size={14} /> Eliminar
              </button>
              <button
                onClick={() => upsertPlayer(draft)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer"
              >
                <Save size={14} /> Guardar Jugador
              </button>
            </div>
          </div>

          {/* Identity & Team */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
            <div className="col-span-2">
              <label className="block text-slate-400 mb-1">Nombre</label>
              <input
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
              />
            </div>
            <div className="col-span-2">
              <label className="block text-slate-400 mb-1">Club</label>
              <select
                value={draft.teamId || 'FREE'}
                onChange={(e) => setDraft({ ...draft, teamId: e.target.value === 'FREE' ? null : e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
              >
                <option value="FREE">Agente Libre</option>
                {career.database.teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-400 mb-1">Nacionalidad</label>
              <div className="flex items-center gap-2">
                <CountryFlag code={draft.nationality || 'JP'} size="sm" />
                <select
                  value={draft.nationality || 'JP'}
                  onChange={(e) => setDraft({ ...draft, nationality: e.target.value })}
                  className="w-full px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                >
                  {FLAG_CATALOG.map((fl) => (
                    <option key={fl.code} value={fl.code}>
                      {fl.label} ({fl.code})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-slate-400 mb-1">Posición</label>
              <select
                value={draft.position}
                onChange={(e) => setDraft({ ...draft, position: e.target.value as Position })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
              >
                {(['PR', 'DF', 'MC', 'DL'] as Position[]).map((pos) => (
                  <option key={pos} value={pos}>
                    {pos}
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
              <label className="block text-slate-400 mb-1">Dorsal</label>
              <input
                type="number"
                min={1}
                max={99}
                value={draft.number}
                onChange={(e) => setDraft({ ...draft, number: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
              />
            </div>

            <div>
              <label className="block text-slate-400 mb-1">Edad</label>
              <input
                type="number"
                min={10}
                max={45}
                value={draft.age}
                onChange={(e) => setDraft({ ...draft, age: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
              />
            </div>
          </div>

          {/* Attributes Sliders */}
          <div className="pt-3 border-t border-slate-800">
            <h4 className="text-xs font-bold uppercase tracking-wider text-amber-400 mb-3">Atributos (1 - 99)</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2.5 text-xs">
              {ATTR_META.map((a) => (
                <div key={a.key} className="flex items-center gap-3">
                  <span className="w-24 text-slate-300 font-semibold">{a.label}</span>
                  <input
                    type="range"
                    min={1}
                    max={99}
                    value={draft.attributes[a.key]}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        attributes: { ...draft.attributes, [a.key]: Number(e.target.value) },
                      })
                    }
                    className="flex-1 accent-amber-400"
                  />
                  <input
                    type="number"
                    min={1}
                    max={99}
                    value={draft.attributes[a.key]}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        attributes: { ...draft.attributes, [a.key]: Math.max(1, Math.min(99, Number(e.target.value))) },
                      })
                    }
                    className="w-14 px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-center font-mono text-white"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* PE / PT / Potential / Value / Morale / Appearance */}
          <div className="grid grid-cols-2 md:grid-cols-6 gap-3 pt-3 border-t border-slate-800 text-xs">
            <div>
              <label className="block text-slate-400 mb-1">Potencial</label>
              <input
                type="number"
                min={1}
                max={99}
                value={draft.potential}
                onChange={(e) => setDraft({ ...draft, potential: Number(e.target.value) })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">PE Máx</label>
              <input
                type="number"
                value={draft.maxPe}
                onChange={(e) => setDraft({ ...draft, maxPe: Number(e.target.value) })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-emerald-300"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">PT Máx</label>
              <input
                type="number"
                value={draft.maxPt}
                onChange={(e) => setDraft({ ...draft, maxPt: Number(e.target.value) })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-sky-300"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Forma %</label>
              <input
                type="number"
                min={0}
                max={100}
                value={draft.fitness}
                onChange={(e) => setDraft({ ...draft, fitness: Number(e.target.value) })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Moral %</label>
              <input
                type="number"
                min={0}
                max={100}
                value={draft.morale}
                onChange={(e) => setDraft({ ...draft, morale: Number(e.target.value) })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Valor</label>
              <input
                type="number"
                step={5000}
                value={draft.value}
                onChange={(e) => setDraft({ ...draft, value: Number(e.target.value) })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-amber-300"
              />
            </div>
          </div>

          {/* Contract Fields in Editor Total */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-3 border-t border-slate-800 text-xs">
            <div>
              <label className="block text-slate-400 mb-1">Salario / Sem</label>
              <input
                type="number"
                step={100}
                value={draft.wage}
                onChange={(e) => setDraft({ ...draft, wage: Number(e.target.value) })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-amber-300"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Años Contrato</label>
              <input
                type="number"
                min={0}
                max={10}
                value={draft.contractYears}
                onChange={(e) => setDraft({ ...draft, contractYears: Number(e.target.value) })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-emerald-300"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Cláusula Rescisión</label>
              <input
                type="number"
                step={5000}
                value={draft.releaseClause ?? Math.round(draft.value * 1.65)}
                onChange={(e) => setDraft({ ...draft, releaseClause: Number(e.target.value) })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-purple-300"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Rol Plantilla</label>
              <select
                value={draft.squadRole || 'Titular'}
                onChange={(e) => setDraft({ ...draft, squadRole: e.target.value as SquadRole })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white"
              >
                {(['Estrella', 'Titular', 'Rotación', 'Promesa'] as SquadRole[]).map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Appearance & Custom Avatar */}
          <div className="flex flex-wrap items-center gap-4 pt-3 border-t border-slate-800 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-slate-400">Pelo:</span>
              <input
                type="color"
                value={draft.hairColor}
                onChange={(e) => setDraft({ ...draft, hairColor: e.target.value })}
                className="w-8 h-8 rounded cursor-pointer bg-transparent"
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-slate-400">Piel:</span>
              <input
                type="color"
                value={draft.skinTone}
                onChange={(e) => setDraft({ ...draft, skinTone: e.target.value })}
                className="w-8 h-8 rounded cursor-pointer bg-transparent"
              />
            </div>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold cursor-pointer">
              <Upload size={13} /> Subir Foto Personalizada
              <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
            </label>
            {draft.customAvatarUrl && (
              <button
                onClick={() => setDraft({ ...draft, customAvatarUrl: undefined })}
                className="px-2.5 py-1.5 rounded-lg bg-rose-500/20 text-rose-300 font-bold cursor-pointer"
              >
                Usar Avatar Anime
              </button>
            )}
          </div>

          {/* Assign Hissatsus */}
          <div className="pt-3 border-t border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                <Sparkles size={13} /> Supertécnicas Asignadas ({draft.hissatsuIds.length} / 6)
              </h4>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-48 overflow-y-auto pr-1">
              {career.database.hissatsus.map((h) => {
                const checked = draft.hissatsuIds.includes(h.id);
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => toggleHissatsu(h.id)}
                    className={`flex items-center justify-between px-2.5 py-2 rounded-xl border text-left text-[11px] transition cursor-pointer ${
                      checked
                        ? 'bg-indigo-500/20 border-indigo-400 text-white font-bold'
                        : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    <span className="truncate flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: h.color }} />
                      {h.name}
                    </span>
                    <span className="text-[10px] opacity-75 ml-1">{h.category.slice(0, 3)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
