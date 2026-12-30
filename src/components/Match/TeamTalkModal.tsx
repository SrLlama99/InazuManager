import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Layers,
  MessageSquare,
  Play,
  Sparkles,
  User,
  Users,
  X,
} from 'lucide-react';
import { GameDatabase, Position, Team } from '../../types/game';
import { LiveMatchState } from '../../engine/matchEngine';
import {
  applyTeamTalkToMatch,
  getTeamTalkOptions,
  MOOD_META,
  PlayerTalkReaction,
  POSITION_LABELS_ES,
  TeamTalkOption,
  TeamTalkPhase,
  TeamTalkScope,
  TeamTalkTone,
} from '../../engine/teamTalkEngine';
import { getPositionColors } from '../../engine/utils';
import { TeamBadge } from '../Layout/TeamBadge';
import { PlayerAvatar } from '../Layout/PlayerAvatar';
import { soundEngine } from '../../engine/soundEngine';

interface TeamTalkModalProps {
  open: boolean;
  phase: TeamTalkPhase;
  match: LiveMatchState;
  userTeam: Team;
  oppTeam: Team;
  db: GameDatabase;
  onUpdateMatch: (next: LiveMatchState) => void;
  onClose: () => void;
  onProceedToPitch: () => void;
}

const TONE_STYLE: Record<TeamTalkTone, string> = {
  Apasionado: 'bg-emerald-500/25 text-emerald-200 border-emerald-400',
  Elogio: 'bg-yellow-400/25 text-yellow-200 border-yellow-400',
  Táctico: 'bg-sky-500/25 text-sky-200 border-sky-400',
  Calmado: 'bg-indigo-500/25 text-indigo-200 border-indigo-400',
  Exigente: 'bg-amber-500/25 text-amber-200 border-amber-400',
  Bronca: 'bg-rose-500/25 text-rose-200 border-rose-400',
};

const POSITIONS: Position[] = ['PR', 'DF', 'MC', 'DL'];

export const TeamTalkModal: React.FC<TeamTalkModalProps> = ({
  open,
  phase,
  match,
  userTeam,
  oppTeam,
  db,
  onUpdateMatch,
  onClose,
  onProceedToPitch,
}) => {
  const isHome = match.homeTeamId === userTeam.id;
  const userLineup = isHome ? match.homeLineup : match.awayLineup;
  const userGoals = isHome ? match.homeGoals : match.awayGoals;
  const oppGoals = isHome ? match.awayGoals : match.homeGoals;
  const scoreDiff = userGoals - oppGoals;

  const [scope, setScope] = useState<TeamTalkScope>('all');
  const [selectedPos, setSelectedPos] = useState<Position>('DL');
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>(userLineup[0] || '');
  const [usedKeys, setUsedKeys] = useState<Record<string, boolean>>({});
  const [lastReactions, setLastReactions] = useState<PlayerTalkReaction[] | null>(null);
  const [lastSpeechLabel, setLastSpeechLabel] = useState<string | null>(null);

  const squadEntries = useMemo(
    () =>
      userLineup
        .map((pid) => ({
          player: db.players.find((p) => p.id === pid),
          lp: match.players[pid],
        }))
        .filter(
          (entry): entry is { player: NonNullable<typeof entry.player>; lp: NonNullable<typeof entry.lp> } =>
            Boolean(entry.player && entry.lp)
        ),
    [userLineup, db.players, match.players]
  );

  const activePlayerObj =
    squadEntries.find((e) => e.player.id === selectedPlayerId)?.player || squadEntries[0]?.player;

  const currentTargetKey =
    scope === 'all'
      ? `${phase}:all`
      : scope === 'position'
      ? `${phase}:pos:${selectedPos}`
      : `${phase}:ind:${activePlayerObj?.id || ''}`;

  const alreadyTalkedToTarget = Boolean(usedKeys[currentTargetKey]);

  const options = useMemo(
    () =>
      getTeamTalkOptions(
        phase,
        scope,
        scoreDiff,
        scope === 'position' ? selectedPos : undefined,
        scope === 'individual' ? activePlayerObj : undefined
      ),
    [phase, scope, scoreDiff, selectedPos, activePlayerObj]
  );

  if (!open) return null;

  const handleDeliverTalk = (opt: TeamTalkOption) => {
    if (alreadyTalkedToTarget) return;
    const { nextState, reactions } = applyTeamTalkToMatch(
      match,
      db,
      userTeam.id,
      phase,
      scope,
      opt,
      scope === 'position' ? selectedPos : undefined,
      scope === 'individual' ? activePlayerObj?.id : undefined
    );
    onUpdateMatch(nextState);
    setUsedKeys((prev) => ({ ...prev, [currentTargetKey]: true }));
    setLastReactions(reactions);
    setLastSpeechLabel(`${opt.tone}: "${opt.label}"`);
    soundEngine.playConfirm();
  };

  const scoreContextLabel =
    phase === 'prematch'
      ? 'Antes del saque inicial'
      : scoreDiff > 0
      ? `Ganando ${userGoals}-${oppGoals} al descanso`
      : scoreDiff < 0
      ? `Perdiendo ${userGoals}-${oppGoals} al descanso`
      : `Empatando ${userGoals}-${oppGoals} al descanso`;

  const talksCount = Object.keys(usedKeys).filter((k) => k.startsWith(`${phase}:`)).length;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-5xl rounded-2xl n3ds-panel-gold overflow-hidden flex flex-col max-h-[92vh] shadow-[0_14px_45px_rgba(0,0,0,0.8)]">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#0e2d6d] via-[#1d4ed8] to-[#0f295e] border-b-2 border-yellow-300 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <TeamBadge team={userTeam} size="md" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-pixel text-[9px] uppercase px-2 py-0.5 rounded bg-yellow-300 text-slate-950 border border-white">
                  🗣️ {phase === 'prematch' ? 'CHARLA PREPARTIDO' : 'CHARLA EN EL DESCANSO'}
                </span>
                <span className="text-xs font-bold text-sky-200">{scoreContextLabel}</span>
              </div>
              <h2 className="text-base sm:text-lg font-display font-black uppercase text-white n3ds-text-shadow truncate mt-0.5">
                Vestuario de {userTeam.name} vs {oppTeam.name}
              </h2>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-lg n3ds-btn n3ds-btn-steel cursor-pointer"
            title="Cerrar vestuario"
          >
            <X size={16} />
          </button>
        </div>

        {/* Scope Tabs */}
        <div className="px-5 py-3 bg-[#061434] border-b-2 border-[#1e40af] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', label: 'Todo el Vestuario', icon: <Users size={14} /> },
                { id: 'position', label: 'Por Posición', icon: <Layers size={14} /> },
                { id: 'individual', label: 'Individual (Jugador)', icon: <User size={14} /> },
              ] as { id: TeamTalkScope; label: string; icon: React.ReactNode }[]
            ).map((tab) => {
              const active = scope === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setScope(tab.id)}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-display font-black uppercase transition cursor-pointer ${
                    active ? 'n3ds-btn n3ds-btn-gold' : 'n3ds-btn n3ds-btn-steel opacity-85'
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="text-[11px] text-sky-200/85">
            Puedes combinar charla general + instrucciones por línea o individuales.
          </div>
        </div>

        {/* Main 2-Column Content */}
        <div className="flex-1 overflow-y-auto min-h-0 p-5 bg-[#05122e] grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left 7 cols: Target Selector & Speech Options */}
          <div className="lg:col-span-7 space-y-4">
            {/* Position selector when scope === 'position' */}
            {scope === 'position' && (
              <div className="space-y-2">
                <div className="text-[10px] font-pixel uppercase text-yellow-300">
                  ELIGE LA LÍNEA A LA QUE DIRIGIRTE:
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {POSITIONS.map((pos) => {
                    const count = squadEntries.filter((e) => e.player.position === pos).length;
                    const active = selectedPos === pos;
                    const done = Boolean(usedKeys[`${phase}:pos:${pos}`]);
                    return (
                      <button
                        key={pos}
                        onClick={() => setSelectedPos(pos)}
                        className={`p-2.5 rounded-xl border-2 text-left transition cursor-pointer ${
                          active
                            ? 'bg-blue-600/35 border-yellow-300 text-white'
                            : 'bg-[#081a42] border-[#1e40af] hover:border-sky-400 text-sky-200'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${getPositionColors(pos)}`}>
                            {pos}
                          </span>
                          {done && <CheckCircle2 size={14} className="text-emerald-400" />}
                        </div>
                        <div className="text-xs font-display font-black mt-1.5">
                          {POSITION_LABELS_ES[pos].split(' ')[0]}
                        </div>
                        <div className="text-[10px] text-sky-300/80">
                          {count} {count === 1 ? 'jugador' : 'jugadores'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Selected Individual banner when scope === 'individual' */}
            {scope === 'individual' && activePlayerObj && (
              <div className="p-3.5 rounded-xl bg-[#081a42] border-2 border-sky-400 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <PlayerAvatar player={activePlayerObj} kitColor={userTeam.primaryColor} size="sm" />
                  <div className="min-w-0">
                    <div className="text-[10px] font-pixel text-sky-300 uppercase">
                      CHARLA CARA A CARA
                    </div>
                    <div className="text-sm font-display font-black text-white truncate">
                      {activePlayerObj.name}{' '}
                      <span className="text-xs text-yellow-300">({activePlayerObj.position})</span>
                    </div>
                    <div className="text-[11px] text-sky-200/80">
                      Moral: {activePlayerObj.morale}% · Nota actual:{' '}
                      {(match.players[activePlayerObj.id]?.rating ?? 6.5).toFixed(1)}
                    </div>
                  </div>
                </div>
                <span className="text-[10px] font-bold text-sky-300 text-right">
                  Haz clic en cualquier jugador a la derecha →
                </span>
              </div>
            )}

            {/* Last Reaction Summary Banner */}
            {lastReactions && lastSpeechLabel && (
              <div className="rounded-xl bg-gradient-to-r from-emerald-950/80 to-[#081a42] border-2 border-emerald-400/80 p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-display font-black text-emerald-300 flex items-center gap-1.5">
                    <Sparkles size={14} /> Reacción tras {lastSpeechLabel}
                  </span>
                  <span className="text-[10px] font-bold text-sky-200">
                    {lastReactions.length} {lastReactions.length === 1 ? 'jugador' : 'jugadores'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {lastReactions.map((r) => {
                    const meta = MOOD_META[r.mood];
                    return (
                      <span
                        key={r.playerId}
                        className={`text-[10px] font-bold px-2 py-0.5 rounded border ${meta.badgeClass}`}
                      >
                        {meta.emoji} {r.playerName.split(' ')[0]}: {meta.label}
                        {r.ptBonus > 0 ? ` (+${r.ptBonus} PT)` : ''}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Speech Options */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-pixel uppercase text-sky-300 flex items-center gap-1.5">
                  <MessageSquare size={13} /> ELIGE TU MENSAJE:
                </span>
                {alreadyTalkedToTarget && (
                  <span className="text-[11px] font-bold text-emerald-300 flex items-center gap-1">
                    <CheckCircle2 size={13} /> Ya has hablado con este objetivo
                  </span>
                )}
              </div>

              {options.map((opt) => (
                <button
                  key={opt.id}
                  disabled={alreadyTalkedToTarget}
                  onClick={() => handleDeliverTalk(opt)}
                  className={`w-full text-left p-4 rounded-xl border-2 transition flex items-start justify-between gap-3 ${
                    alreadyTalkedToTarget
                      ? 'bg-[#06122c] border-sky-950 opacity-50 cursor-not-allowed'
                      : 'bg-[#081a42] hover:bg-[#113178] border-[#1e40af] hover:border-yellow-300 cursor-pointer shadow-[0_3px_0_#020817]'
                  }`}
                >
                  <div className="space-y-1.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-[9px] font-pixel uppercase px-2 py-0.5 rounded border ${TONE_STYLE[opt.tone]}`}
                      >
                        {opt.tone}
                      </span>
                      <span className="text-xs font-display font-black text-white uppercase">
                        {opt.label}
                      </span>
                    </div>
                    <p className="text-xs text-sky-100 leading-snug">“{opt.speech}”</p>
                    <p className="text-[10px] text-sky-300/80">{opt.hint}</p>
                  </div>
                  <ChevronRight size={18} className="text-sky-400 shrink-0 mt-1" />
                </button>
              ))}
            </div>
          </div>

          {/* Right 5 cols: Live Locker Room Squad State */}
          <div className="lg:col-span-5 rounded-xl bg-[#071638] border-2 border-[#1e40af] overflow-hidden flex flex-col">
            <div className="px-3.5 py-2.5 bg-[#0a2254] border-b border-[#1e40af] flex items-center justify-between">
              <span className="text-[10px] font-pixel uppercase text-yellow-300">
                ESTADO DEL VESTUARIO (11)
              </span>
              <span className="text-[10px] text-sky-300">
                {scope === 'individual' ? 'Clic para hablar' : 'Reacción en vivo'}
              </span>
            </div>

            <div className="p-2.5 space-y-1.5 overflow-y-auto max-h-[440px]">
              {squadEntries.map(({ player, lp }) => {
                const isSelectedInd = scope === 'individual' && activePlayerObj?.id === player.id;
                const isHighlighted =
                  scope === 'all' ||
                  (scope === 'position' && player.position === selectedPos) ||
                  isSelectedInd;
                const moodInfo = lp.talkMood ? MOOD_META[lp.talkMood] : null;
                const indDone = Boolean(usedKeys[`${phase}:ind:${player.id}`]);
                const boostPct = Math.round((lp.talkBoost || 0) * 100);

                return (
                  <button
                    key={player.id}
                    type="button"
                    onClick={() => {
                      setSelectedPlayerId(player.id);
                      if (scope !== 'individual') setScope('individual');
                    }}
                    className={`w-full text-left px-2.5 py-2 rounded-lg border-2 transition flex items-center justify-between gap-2 cursor-pointer ${
                      isSelectedInd
                        ? 'bg-blue-600/35 border-yellow-300'
                        : isHighlighted
                        ? 'bg-[#0b2254] border-sky-500/60 hover:border-yellow-300'
                        : 'bg-[#061331] border-[#173574] opacity-75 hover:opacity-100'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <PlayerAvatar player={player} kitColor={userTeam.primaryColor} size="sm" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-1 py-0.2 rounded text-[8px] font-bold border ${getPositionColors(
                              player.position
                            )}`}
                          >
                            {player.position}
                          </span>
                          <span className="text-xs font-display font-bold text-white truncate">
                            {player.name}
                          </span>
                          {indDone && <CheckCircle2 size={12} className="text-emerald-400 shrink-0" />}
                        </div>
                        <div className="text-[10px] text-sky-300/80 flex items-center gap-2 mt-0.5">
                          <span>PE {Math.round(lp.pe)}</span>
                          <span>PT {Math.round(lp.pt)}</span>
                          {phase === 'halftime' && (
                            <span className="text-yellow-300 font-bold">★ {lp.rating.toFixed(1)}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      {moodInfo ? (
                        <span
                          className={`inline-block text-[9px] font-bold px-1.5 py-0.5 rounded border ${moodInfo.badgeClass}`}
                        >
                          {moodInfo.emoji} {boostPct >= 0 ? `+${boostPct}%` : `${boostPct}%`}
                        </span>
                      ) : (
                        <span className="text-[10px] text-sky-400/70">Escuchando...</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="px-5 py-3.5 bg-[#040e26] border-t-2 border-[#1e40af] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-sky-200">
            {talksCount > 0 ? (
              <span className="text-emerald-300 font-bold">
                ✓ {talksCount} {talksCount === 1 ? 'charla dada' : 'charlas dadas'} en este vestuario.
              </span>
            ) : (
              <span>Elige una charla para motivar al equipo antes de salir al campo.</span>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs n3ds-btn n3ds-btn-steel cursor-pointer"
            >
              Volver a Tácticas
            </button>
            <button
              onClick={onProceedToPitch}
              className="flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs n3ds-btn n3ds-btn-gold cursor-pointer"
            >
              <Play size={14} className="fill-slate-950" />
              {phase === 'prematch' ? '¡Salir al Campo y Sacar!' : '¡Iniciar 2ª Parte!'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
