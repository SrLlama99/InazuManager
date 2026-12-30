import React, { useMemo, useState } from 'react';
import { Globe, Play, Search, Shield, X } from 'lucide-react';
import { useGame } from '../../store/GameContext';
import { CareerMode } from '../../types/game';
import { TeamBadge } from '../Layout/TeamBadge';
import { CountryFlag } from '../Layout/CountryFlag';
import { calculateTeamOverall, formatMoney } from '../../engine/utils';
import { createInitialDatabase } from '../../data/initialDatabase';
import { FFI_NATIONAL_TEAMS } from '../../engine/internationalEngine';

export const NewCareerModal: React.FC = () => {
  const { career, masterDatabase, showNewCareerModal, setShowNewCareerModal, startCareer } = useGame();
  const [managerName, setManagerName] = useState(career.managerName || 'Míster Inazuma');
  const [saveName, setSaveName] = useState('Mi Nueva Carrera');
  const [useMasterDb, setUseMasterDb] = useState(true);
  const [careerMode, setCareerMode] = useState<CareerMode>('club');
  const officialDb = useMemo(() => createInitialDatabase(), []);
  const previewDb = useMasterDb ? masterDatabase : officialDb;
  const previewNationalTeams =
    previewDb.nationalTeams && previewDb.nationalTeams.length > 0
      ? previewDb.nationalTeams
      : FFI_NATIONAL_TEAMS;
  const [selectedTeamId, setSelectedTeamId] = useState(masterDatabase.teams[0]?.id || 't_raimon');
  const [clubSearch, setClubSearch] = useState('');
  const [selectedNationalTeamId, setSelectedNationalTeamId] = useState(
    previewNationalTeams[0]?.id || 'nt_japan'
  );

  const teamOverallMap = useMemo(() => {
    const map = new Map<string, number>();
    const playersByTeam = new Map<string, typeof previewDb.players>();
    for (const p of previewDb.players) {
      if (!p.teamId) continue;
      let list = playersByTeam.get(p.teamId);
      if (!list) {
        list = [];
        playersByTeam.set(p.teamId, list);
      }
      list.push(p);
    }
    for (const t of previewDb.teams) {
      map.set(t.id, calculateTeamOverall(t, playersByTeam.get(t.id) || []).overall);
    }
    return map;
  }, [previewDb.teams, previewDb.players]);

  const filteredTeams = useMemo(() => {
    const q = clubSearch.trim().toLowerCase();
    if (!q) return previewDb.teams;
    return previewDb.teams.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.shortName.toLowerCase().includes(q) ||
        t.city.toLowerCase().includes(q)
    );
  }, [previewDb.teams, clubSearch]);

  if (!showNewCareerModal) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={() => setShowNewCareerModal(false)}
    >
      <div
        className="w-full max-w-3xl rounded-2xl n3ds-panel-gold overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div>
            <h3 className="text-lg font-black text-white">Iniciar Nueva Carrera</h3>
            <p className="text-xs text-slate-400">
              Elige si dirigirás un club, un club y una selección, o únicamente una selección nacional.
            </p>
          </div>
          <button
            onClick={() => setShowNewCareerModal(false)}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 space-y-5 flex-1 overflow-y-auto min-h-0">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Nombre del Entrenador</label>
              <input
                value={managerName}
                onChange={(e) => setManagerName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Nombre de la Partida</label>
              <input
                value={saveName}
                onChange={(e) => setSaveName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={useMasterDb}
              onChange={(e) => {
                const nextUse = e.target.checked;
                setUseMasterDb(nextUse);
                const nextDb = nextUse ? masterDatabase : officialDb;
                if (!nextDb.teams.some((t) => t.id === selectedTeamId)) {
                  setSelectedTeamId(nextDb.teams[0]?.id || 't_raimon');
                }
              }}
              className="rounded accent-amber-400"
            />
            Usar mi Base de Datos Maestra ({masterDatabase.name}) — cada partida guarda su propia BD aislada
          </label>

          {/* 3 Career Mode Cards */}
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-2">Modo de Carrera</label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(
                [
                  { id: 'club', title: 'Solo Club', desc: 'Dirige un equipo de liga', icon: <Shield size={15} className="text-yellow-300" /> },
                  { id: 'both', title: 'Club + Selección', desc: 'Club y selección FFI a la vez', icon: <Globe size={15} className="text-emerald-300" /> },
                  { id: 'national', title: 'Solo Selección', desc: 'Solo seleccionador nacional', icon: <Globe size={15} className="text-sky-300" /> },
                ] as { id: CareerMode; title: string; desc: string; icon: React.ReactNode }[]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setCareerMode(m.id)}
                  className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                    careerMode === m.id
                      ? 'bg-blue-600/25 border-amber-400 text-white'
                      : 'bg-slate-950/70 border-slate-800 hover:border-slate-600 text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-black uppercase">
                    {m.icon}
                    <span>{m.title}</span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{m.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {careerMode !== 'national' && (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <label className="block text-xs font-semibold text-slate-400">
                  Selecciona tu Club ({filteredTeams.length} de {previewDb.teams.length})
                </label>
                <div className="relative w-full sm:w-56">
                  <Search size={13} className="absolute left-2.5 top-2 text-slate-400" />
                  <input
                    value={clubSearch}
                    onChange={(e) => setClubSearch(e.target.value)}
                    placeholder="Buscar club..."
                    className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[240px] overflow-y-auto pr-1">
                {filteredTeams.map((t) => {
                  const active = selectedTeamId === t.id;
                  const ovr = teamOverallMap.get(t.id) ?? 60;
                  return (
                    <button
                      key={t.id}
                      onClick={() => setSelectedTeamId(t.id)}
                      className={`flex items-center justify-between p-3 rounded-xl border text-left transition cursor-pointer ${
                        active
                          ? 'bg-blue-600/20 border-amber-400 ring-1 ring-amber-400/50'
                          : 'bg-slate-950/70 border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <TeamBadge team={t} size="sm" />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{t.name}</div>
                          <div className="text-[11px] text-slate-400">
                            {formatMoney(t.budget, previewDb.rules.currencySymbol)}
                          </div>
                        </div>
                      </div>
                      <span className="text-sm font-black text-amber-400 ml-2">OVR {ovr}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {careerMode !== 'club' && (
            <div>
              <label className="block text-xs font-semibold text-sky-300 mb-2">Selecciona tu Selección Nacional</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {previewNationalTeams.map((nt) => {
                  const active = selectedNationalTeamId === nt.id;
                  return (
                    <button
                      key={nt.id}
                      type="button"
                      onClick={() => setSelectedNationalTeamId(nt.id)}
                      className={`flex items-center justify-between p-3 rounded-xl border text-left transition cursor-pointer ${
                        active
                          ? 'bg-emerald-600/20 border-amber-400 ring-1 ring-amber-400/50'
                          : 'bg-slate-950/70 border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <CountryFlag
                          code={nt.flag}
                          size="sm"
                          primaryColor={nt.primaryColor}
                          secondaryColor={nt.secondaryColor}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{nt.name}</div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {nt.country} · {nt.confederation}
                          </div>
                        </div>
                      </div>
                      <span className="text-sm font-black text-amber-400 ml-2">OVR {nt.rating}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 bg-slate-950/90 border-t border-slate-800 flex justify-end gap-3 shrink-0">
          <button
            onClick={() => setShowNewCareerModal(false)}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-800 text-slate-300 hover:bg-slate-700 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            onClick={() =>
              startCareer(
                selectedTeamId,
                managerName || 'Entrenador',
                saveName || 'Mi Carrera',
                useMasterDb,
                {
                  careerMode,
                  managedNationalTeamId: careerMode === 'club' ? null : selectedNationalTeamId,
                }
              )
            }
            className="flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-black uppercase bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer"
          >
            <Play size={14} className="fill-slate-950" />
            Comenzar Carrera
          </button>
        </div>
      </div>
    </div>
  );
};
