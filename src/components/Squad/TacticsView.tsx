import React, { useState } from 'react';
import { RefreshCw, Shield, Sparkles, Zap } from 'lucide-react';
import { useGame } from '../../store/GameContext';
import { HissatsuPolicy, Mentality, Pressing, Tempo } from '../../types/game';
import { calculatePlayerOverall, getPositionColors } from '../../engine/utils';
import { ElementBadge } from '../Layout/ElementBadge';
import { PlayerAvatar } from '../Layout/PlayerAvatar';

export const TacticsView: React.FC = () => {
  const {
    career,
    userTeam,
    updateTeamFormation,
    updateTeamTactics,
    updateTeamLineup,
    autoSelectTeamLineup,
    notify,
  } = useGame();

  const [selectedId, setSelectedId] = useState<string | null>(null);

  const formation =
    career.database.formations.find((f) => f.id === userTeam.formationId) || career.database.formations[0];

  const teamPlayers = career.database.players.filter((p) => p.teamId === userTeam.id);
  const benchPlayers = userTeam.bench
    .map((id) => teamPlayers.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));
  const reservePlayers = teamPlayers.filter(
    (p) => !userTeam.lineup.includes(p.id) && !userTeam.bench.includes(p.id)
  );

  const handleSelectPlayer = (playerId: string) => {
    if (!selectedId) {
      setSelectedId(playerId);
      return;
    }
    if (selectedId === playerId) {
      setSelectedId(null);
      return;
    }

    const lineup = [...userTeam.lineup];
    const bench = [...userTeam.bench];

    const aInLineup = lineup.indexOf(selectedId);
    const bInLineup = lineup.indexOf(playerId);
    const aInBench = bench.indexOf(selectedId);
    const bInBench = bench.indexOf(playerId);

    if (aInLineup >= 0 && bInLineup >= 0) {
      [lineup[aInLineup], lineup[bInLineup]] = [lineup[bInLineup], lineup[aInLineup]];
    } else if (aInLineup >= 0 && bInBench >= 0) {
      lineup[aInLineup] = playerId;
      bench[bInBench] = selectedId;
    } else if (bInLineup >= 0 && aInBench >= 0) {
      lineup[bInLineup] = selectedId;
      bench[aInBench] = playerId;
    } else if (aInLineup >= 0 && bInLineup === -1 && bInBench === -1) {
      lineup[aInLineup] = playerId;
    } else if (bInLineup >= 0 && aInLineup === -1 && aInBench === -1) {
      lineup[bInLineup] = selectedId;
    } else if (aInBench >= 0 && bInBench === -1 && bInLineup === -1) {
      bench[aInBench] = playerId;
    } else if (bInBench >= 0 && aInBench === -1 && aInLineup === -1) {
      bench[bInBench] = selectedId;
    }

    updateTeamLineup(userTeam.id, lineup, bench);
    setSelectedId(null);
    notify('Posiciones intercambiadas.', 'info');
  };

  return (
    <div className="p-6 max-w-[1600px] mx-auto grid grid-cols-1 xl:grid-cols-12 gap-6">
      {/* Left: Interactive Pitch */}
      <div className="xl:col-span-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-black text-white">Pizarra Táctica · {formation.name}</h2>
            <p className="text-xs text-slate-400">
              Haz clic en dos jugadores (titulares, banquillo o reservas) para intercambiarlos.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={userTeam.formationId}
              onChange={(e) => updateTeamFormation(userTeam.id, e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-semibold text-white"
            >
              {career.database.formations.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
            <button
              onClick={() => autoSelectTeamLineup(userTeam.id)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-bold text-white transition cursor-pointer"
            >
              <RefreshCw size={14} />
              Mejor 11
            </button>
          </div>
        </div>

        {/* Visual Pitch */}
        <div
          className="relative w-full aspect-[16/10] rounded-xl overflow-hidden border-[3px] border-[#38bdf8] shadow-[0_6px_0_#020817] select-none"
          style={{
            background:
              'repeating-linear-gradient(90deg, #126b3a 0%, #126b3a 10%, #167c44 10%, #167c44 20%)',
          }}
        >
          {/* Pitch Markings */}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none opacity-65">
            <rect x="2" y="3" width="96" height="94" fill="none" stroke="white" strokeWidth="0.6" />
            <line x1="50" y1="3" x2="50" y2="97" stroke="white" strokeWidth="0.6" />
            <circle cx="50" cy="50" r="11" fill="none" stroke="white" strokeWidth="0.6" />
            <rect x="2" y="24" width="14" height="52" fill="none" stroke="white" strokeWidth="0.6" />
            <rect x="84" y="24" width="14" height="52" fill="none" stroke="white" strokeWidth="0.6" />
          </svg>

          {/* 11 Player Nodes with Real 3DS Anime Portraits */}
          {formation.slots.map((slot, idx) => {
            const pid = userTeam.lineup[idx];
            const player = teamPlayers.find((p) => p.id === pid);
            const isSelected = Boolean(pid && selectedId === pid);
            const roleMismatch = player && player.position !== slot.role;

            return (
              <button
                key={slot.index}
                onClick={() => pid && handleSelectPlayer(pid)}
                style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center group cursor-pointer transition-transform ${
                  isSelected ? 'scale-115 z-20' : 'hover:scale-105 z-10'
                }`}
              >
                <div
                  className={`relative rounded-xl p-0.5 shadow-[0_3px_0_#020817] ${
                    isSelected
                      ? 'ring-4 ring-yellow-300 bg-yellow-400'
                      : roleMismatch
                      ? 'bg-orange-400'
                      : 'bg-sky-400'
                  }`}
                >
                  {player ? (
                    <PlayerAvatar player={player} kitColor={userTeam.primaryColor} size="sm" />
                  ) : (
                    <div className="w-9 h-9 rounded-lg bg-[#05122e] flex items-center justify-center text-xs font-bold text-slate-400">
                      ?
                    </div>
                  )}
                  <span className="absolute -top-2 -right-2 px-1 py-0.5 rounded bg-[#040d22] border border-yellow-400 font-pixel text-[7px] text-yellow-300">
                    {slot.label}
                  </span>
                </div>
                <div className="mt-1 px-2 py-0.5 rounded bg-[#040d22]/95 border border-sky-400/70 text-[10px] font-display font-bold text-white whitespace-nowrap shadow">
                  {player ? player.name.split(' ')[0] : 'Vacío'}{' '}
                  {player && <span className="text-yellow-300">{calculatePlayerOverall(player)}</span>}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right: Tactical Instructions + Bench */}
      <div className="xl:col-span-5 space-y-5">
        {/* Tactical Orders */}
        <div className="rounded-xl n3ds-panel p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Shield size={18} className="text-amber-400" />
            <h3 className="text-sm font-bold text-white">Instrucciones Tácticas</h3>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1.5">Mentalidad</label>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                {(['Ultra Defensiva', 'Defensiva', 'Equilibrada', 'Ofensiva', 'Fútbol Total'] as Mentality[]).map((m) => (
                  <button
                    key={m}
                    onClick={() => updateTeamTactics(userTeam.id, { ...userTeam.tactics, mentality: m })}
                    className={`px-2 py-1.5 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                      userTeam.tactics.mentality === m
                        ? 'bg-blue-600 text-white border-blue-400'
                        : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1.5">Ritmo de Pase</label>
                <div className="grid grid-cols-3 gap-1">
                  {(['Lento', 'Normal', 'Rápido'] as Tempo[]).map((t) => (
                    <button
                      key={t}
                      onClick={() => updateTeamTactics(userTeam.id, { ...userTeam.tactics, tempo: t })}
                      className={`py-1.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                        userTeam.tactics.tempo === t
                          ? 'bg-sky-600 text-white border-sky-400'
                          : 'bg-slate-950 text-slate-400 border-slate-800'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1.5">Presión</label>
                <div className="grid grid-cols-3 gap-1">
                  {(['Bajo', 'Medio', 'Alto'] as Pressing[]).map((pr) => (
                    <button
                      key={pr}
                      onClick={() => updateTeamTactics(userTeam.id, { ...userTeam.tactics, pressing: pr })}
                      className={`py-1.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                        userTeam.tactics.pressing === pr
                          ? 'bg-emerald-600 text-white border-emerald-400'
                          : 'bg-slate-950 text-slate-400 border-slate-800'
                      }`}
                    >
                      {pr}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-300 mb-1.5">
                <Zap size={12} /> Política de Supertécnicas (Uso de PT)
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['Ahorro PT', 'Equilibrado', 'Sin Límites'] as HissatsuPolicy[]).map((hp) => (
                  <button
                    key={hp}
                    onClick={() => updateTeamTactics(userTeam.id, { ...userTeam.tactics, hissatsuPolicy: hp })}
                    className={`py-2 rounded-lg text-xs font-bold border transition cursor-pointer ${
                      userTeam.tactics.hissatsuPolicy === hp
                        ? 'bg-amber-500 text-slate-950 border-amber-300'
                        : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                    }`}
                  >
                    {hp}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Bench & Reserves */}
        <div className="rounded-xl n3ds-panel p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Sparkles size={16} className="text-sky-400" />
              Banquillo y Reservas
            </h3>
            {selectedId && (
              <span className="text-[11px] font-bold text-amber-400 animate-pulse">
                Selecciona otro jugador para cambiar
              </span>
            )}
          </div>

          <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-1">
            {[...benchPlayers, ...reservePlayers].map((p) => {
              const isBench = userTeam.bench.includes(p.id);
              const active = selectedId === p.id;
              return (
                <button
                  key={p.id}
                  onClick={() => handleSelectPlayer(p.id)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl border text-xs transition cursor-pointer ${
                    active
                      ? 'bg-amber-500/20 border-amber-400 text-white'
                      : 'bg-slate-950/70 border-slate-800 hover:bg-slate-800/70 text-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className={`px-1.5 py-0.5 rounded font-bold border text-[10px] ${getPositionColors(p.position)}`}>
                      {p.position}
                    </span>
                    <span className="font-bold">{p.name}</span>
                    <span className="text-[10px] text-slate-500">{isBench ? 'SUP' : 'RES'}</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <ElementBadge element={p.element} compact />
                    <span className="text-[11px] text-emerald-400">{p.fitness}%</span>
                    <span className="font-black text-amber-400 w-6 text-right">{calculatePlayerOverall(p)}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
