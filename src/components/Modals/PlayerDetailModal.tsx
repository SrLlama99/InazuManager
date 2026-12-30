import React, { useState } from 'react';
import { Binoculars, Clock, Lock, Sparkles, UserMinus, X, Zap } from 'lucide-react';
import { useGame } from '../../store/GameContext';
import { formatMoney, getCountryNameEs, getPositionColors } from '../../engine/utils';
import {
  calculateTerminationPenalty,
  getDefaultSquadRole,
  getPlayerReleaseClause,
} from '../../engine/negotiationEngine';
import { getMaskedPlayerIntel } from '../../engine/scoutingEngine';
import { formatShortDate } from '../../engine/calendarEngine';
import { PlayerAvatar } from '../Layout/PlayerAvatar';
import { ElementBadge } from '../Layout/ElementBadge';
import { CountryFlag } from '../Layout/CountryFlag';
import { TerminateContractModal } from './TerminateContractModal';

export const PlayerDetailModal: React.FC = () => {
  const {
    screen,
    career,
    userTeam,
    selectedPlayerModalId,
    setSelectedPlayerModalId,
    quickScoutPlayer,
  } = useGame();
  const [showTerminateModal, setShowTerminateModal] = useState(false);
  if (!selectedPlayerModalId) return null;

  const player = career.database.players.find((p) => p.id === selectedPlayerModalId);
  if (!player) return null;

  const team = career.database.teams.find((t) => t.id === player.teamId);
  const isOwnPlayer = screen === 'editor_standalone' || player.teamId === userTeam.id;
  const sym = career.database.rules.currencySymbol;
  const intel = getMaskedPlayerIntel(
    player,
    isOwnPlayer ? (player.teamId as string) : userTeam.id,
    career.scoutedPlayers,
    sym
  );
  const activeJob = (career.activeScouting || []).find((a) => a.playerId === player.id);

  const hissatsus = player.hissatsuIds
    .map((id) => career.database.hissatsus.find((h) => h.id === id))
    .filter((h): h is NonNullable<typeof h> => Boolean(h));

  const visibleHissatsus = hissatsus.slice(0, intel.visibleHissatsuCount);
  const hiddenHissatsuCount = Math.max(0, hissatsus.length - visibleHissatsus.length);

  const attrList: { key: keyof typeof player.attributes; label: string; tip: string }[] = [
    { key: 'kick', label: 'Tiro', tip: 'Fuerza de los disparos y probabilidad de marcar goles.' },
    { key: 'dribble', label: 'Regate', tip: 'Velocidad y probabilidad de sortear rivales sin perder el balón.' },
    { key: 'defense', label: 'Defensa', tip: 'Probabilidad de robar el balón directamente y acciones defensivas.' },
    { key: 'technique', label: 'Técnica', tip: 'Potencia general, éxito al ejecutar supertécnicas y reduce el aturdimiento en porteros.' },
    { key: 'speed', label: 'Rapidez', tip: 'Velocidad de desplazamiento en el campo.' },
    { key: 'stamina', label: 'Aguante', tip: 'Ritmo de consumo de PE.' },
    { key: 'control', label: 'Control', tip: 'Recepción de pases y habilidad bajo palos (atajar).' },
    { key: 'luck', label: 'Suerte', tip: 'Probabilidad de golpes críticos y potenciar temporalmente supertécnicas.' },
  ];

  const avgRating =
    player.seasonStats.matches > 0
      ? (player.seasonStats.ratingSum / player.seasonStats.matches).toFixed(2)
      : '-';

  return (
    <div
      className="fixed inset-0 z-50 bg-[#020817]/85 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={() => setSelectedPlayerModalId(null)}
    >
      <div
        className="w-full max-w-2xl rounded-2xl n3ds-panel-gold overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 3DS Character Card Header */}
        <div className="p-5 n3ds-header-bar flex items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <PlayerAvatar player={player} kitColor={team?.primaryColor || '#38bdf8'} size="lg" />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-pixel text-xs text-yellow-300">#{player.number}</span>
                <h3 className="text-xl font-display font-black uppercase text-white n3ds-text-shadow">
                  {player.name}
                </h3>
              </div>
              <div className="flex flex-wrap items-center gap-2 mt-2">
                <span className={`px-2 py-0.5 rounded font-bold border text-xs ${getPositionColors(player.position)}`}>
                  {player.position}
                </span>
                <ElementBadge element={player.element} />
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-200">
                  <CountryFlag code={player.nationality || 'JP'} size="xs" />
                  <span>{getCountryNameEs(player.nationality)}</span>
                  <span>· {team ? team.name : 'Agente Libre'} · {player.age} años</span>
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="px-3.5 py-2 rounded-xl bg-[#040d22] border-2 border-yellow-400 text-center shadow-[0_3px_0_#020817]">
              <div className="text-[8px] font-pixel text-sky-300">OVR / POT</div>
              <div className="text-lg font-pixel text-yellow-300 mt-1">
                {intel.ovrLabel}
                <span className="text-xs text-sky-400">/{intel.potLabel}</span>
              </div>
            </div>
            <button
              onClick={() => setSelectedPlayerModalId(null)}
              className="p-2 rounded-lg n3ds-btn n3ds-btn-steel cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Fog-of-War / Scouting Status Bar for External Players */}
        {!isOwnPlayer && (
          <div className="px-5 py-2.5 bg-[#05112c] border-b-2 border-[#1e40af] flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-3">
              <span className="font-display font-bold uppercase text-sky-300">
                Conocimiento de Ojeo: <strong className="text-yellow-300">{intel.knowledge}%</strong>
              </span>
              <div className="w-28 h-2.5 rounded-sm n3ds-stat-track">
                <div
                  className={`h-full n3ds-stat-fill ${
                    intel.knowledge >= 90
                      ? 'bg-emerald-400'
                      : intel.knowledge >= 40
                      ? 'bg-yellow-400'
                      : 'bg-slate-600'
                  }`}
                  style={{ width: `${intel.knowledge}%` }}
                />
              </div>
              {intel.scoutName && (
                <span className="text-[10px] text-sky-300/75">Informe por {intel.scoutName}</span>
              )}
            </div>

            {activeJob ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-sky-500/20 border border-sky-400/60 text-sky-200 text-[11px] font-bold">
                <Clock size={12} /> Ojeo en curso (hasta {formatShortDate(activeJob.finishDate)})
              </span>
            ) : !intel.isFullyKnown ? (
              <button
                onClick={() => quickScoutPlayer(player.id, 'completo')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] n3ds-btn n3ds-btn-blue cursor-pointer"
              >
                <Binoculars size={13} /> Enviar Ojeador (Informe Completo)
              </button>
            ) : null}
          </div>
        )}

        {/* Body with 3DS Segmented Stat Bars (Masked if unscouted!) */}
        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-5 bg-[#07173b]">
          <div className="space-y-3">
            <h4 className="text-[10px] font-pixel uppercase text-yellow-300">
              ATRIBUTOS {intel.isFullyKnown ? '3DS' : '(OCULTOS / ESTIMADOS)'}
            </h4>
            <div className="space-y-2">
              {attrList.map((a) => {
                const info = intel.attributes[a.key];
                const numVal = info.known ? player.attributes[a.key] : info.barPct;
                return (
                  <div key={a.label} className="flex items-center gap-3 text-xs" title={a.tip}>
                    <span className="w-24 text-sky-100 font-display font-bold uppercase cursor-help">{a.label}</span>
                    <div className="flex-1 h-3.5 rounded-sm n3ds-stat-track">
                      {info.barPct > 0 ? (
                        <div
                          className={`h-full n3ds-stat-fill ${
                            !info.known
                              ? 'bg-gradient-to-r from-sky-500/75 to-indigo-400/75'
                              : numVal >= 85
                              ? 'bg-gradient-to-r from-yellow-300 via-amber-400 to-orange-500'
                              : numVal >= 72
                              ? 'bg-gradient-to-r from-emerald-400 to-green-500'
                              : numVal >= 58
                              ? 'bg-gradient-to-r from-sky-400 to-blue-500'
                              : 'bg-gradient-to-r from-rose-500 to-orange-400'
                          }`}
                          style={{ width: `${Math.min(100, Math.max(0, info.barPct))}%` }}
                        />
                      ) : null}
                    </div>
                    <span className="w-12 text-right font-pixel text-[9px] text-yellow-200">
                      {info.label}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2">
              <div className="p-2.5 rounded-xl bg-[#040d22] border-2 border-emerald-500/60 text-center">
                <div className="text-[8px] font-pixel text-emerald-300">PE MAX</div>
                <div className="text-xs font-pixel text-white mt-1">{intel.peLabel}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#040d22] border-2 border-sky-400/60 text-center">
                <div className="text-[8px] font-pixel text-sky-300">PT MAX</div>
                <div className="text-xs font-pixel text-white mt-1">{intel.ptLabel}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#040d22] border-2 border-yellow-400/60 text-center">
                <div className="text-[8px] font-pixel text-yellow-300">VALOR</div>
                <div className="text-[10px] font-display font-black text-yellow-200 mt-1">
                  {intel.valueLabel}
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <h4 className="text-[10px] font-pixel uppercase text-yellow-300 flex items-center gap-1.5 mb-2.5">
                <Sparkles size={13} /> SUPERTÉCNICAS ({visibleHissatsus.length}/{hissatsus.length})
              </h4>
              <div className="space-y-2">
                {visibleHissatsus.map((h) => (
                  <div
                    key={h.id}
                    className="p-2.5 rounded-xl bg-[#040e26] border-2 flex items-center justify-between shadow-[0_2px_0_#020817]"
                    style={{ borderColor: `${h.color}99` }}
                  >
                    <div>
                      <div className="text-xs font-display font-black uppercase text-white flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: h.color }} />
                        {h.name}
                      </div>
                      <div className="text-[10px] text-sky-300 font-semibold mt-0.5">
                        {h.category} · {h.element}
                      </div>
                    </div>
                    <div className="text-right font-mono text-[11px]">
                      <div className="text-yellow-300 font-black">POD {h.power}</div>
                      <div className="text-sky-300 font-bold">{h.tpCost} PT</div>
                    </div>
                  </div>
                ))}

                {hiddenHissatsuCount > 0 && (
                  <div className="p-3 rounded-xl bg-[#040d22] border border-dashed border-sky-500/50 text-xs text-sky-300/80 flex items-center gap-2">
                    <Lock size={14} className="text-yellow-300 shrink-0" />
                    <span>
                      {hiddenHissatsuCount}{' '}
                      {hiddenHissatsuCount === 1 ? 'supertécnica oculta' : 'supertécnicas ocultas'}. Envía un ojeador para descubrirlas.
                    </span>
                  </div>
                )}

                {hissatsus.length === 0 && (
                  <p className="text-xs text-sky-400">Sin supertécnicas asignadas.</p>
                )}
              </div>
            </div>

            <div>
              <h4 className="text-[10px] font-pixel uppercase text-sky-300 flex items-center gap-1.5 mb-2.5">
                <Zap size={13} /> TEMPORADA {career.season}
              </h4>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2.5 rounded-xl bg-[#040d22] border border-[#1e40af]">
                  <div className="text-[9px] text-sky-300 font-bold uppercase">Partidos</div>
                  <div className="text-sm font-pixel text-white mt-1">{player.seasonStats.matches}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#040d22] border border-[#1e40af]">
                  <div className="text-[9px] text-sky-300 font-bold uppercase">G / A</div>
                  <div className="text-sm font-pixel text-emerald-300 mt-1">
                    {player.seasonStats.goals}/{player.seasonStats.assists}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#040d22] border border-[#1e40af]">
                  <div className="text-[9px] text-sky-300 font-bold uppercase">Nota</div>
                  <div className="text-sm font-pixel text-yellow-300 mt-1">{avgRating}</div>
                </div>
              </div>
            </div>

            {/* Contract Summary Card */}
            <div className="p-3 rounded-xl bg-[#040d22] border-2 border-[#2563eb] space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[9px] font-pixel uppercase text-yellow-300">CONTRATO ACTUAL</div>
                {screen === 'career' && player.teamId === userTeam.id && !player.loan && (
                  <button
                    onClick={() => setShowTerminateModal(true)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] n3ds-btn bg-gradient-to-b from-rose-500 to-red-700 border-rose-200 text-white cursor-pointer"
                    title={`Indemnización estimada: ${formatMoney(calculateTerminationPenalty(player).severanceFee, sym)}`}
                  >
                    <UserMinus size={11} /> Rescindir
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <div>
                  <span className="text-sky-300/80 text-[10px]">Salario:</span>
                  <div className="font-bold text-white">
                    {intel.knowledge >= 40 ? `${formatMoney(player.wage, sym)}/sem` : '??'}
                  </div>
                </div>
                <div>
                  <span className="text-sky-300/80 text-[10px]">Duración:</span>
                  <div className="font-bold text-emerald-300">
                    {player.loan
                      ? `Cedido (hasta 30 Jun)`
                      : player.teamId
                      ? `${player.contractYears || 0} años`
                      : 'Agente Libre'}
                  </div>
                </div>
                <div>
                  <span className="text-sky-300/80 text-[10px]">Rol:</span>
                  <div className="font-bold text-sky-200">
                    {intel.knowledge >= 40 ? getDefaultSquadRole(player) : '??'}
                  </div>
                </div>
                <div>
                  <span className="text-sky-300/80 text-[10px]">Cláusula:</span>
                  <div className="font-bold text-purple-300">
                    {player.teamId
                      ? intel.isFullyKnown
                        ? formatMoney(getPlayerReleaseClause(player), sym)
                        : '?? (Ojeo requerido)'
                      : '-'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {showTerminateModal && (
        <TerminateContractModal
          player={player}
          onClose={() => setShowTerminateModal(false)}
          onConfirmed={() => setSelectedPlayerModalId(null)}
        />
      )}
    </div>
  );
};
