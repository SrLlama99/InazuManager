import React from 'react';
import { AlertTriangle, Coins, ShieldAlert, TrendingDown, UserMinus, X } from 'lucide-react';
import { Player } from '../../types/game';
import { useGame } from '../../store/GameContext';
import { calculatePlayerOverall, formatMoney } from '../../engine/utils';
import { calculateTerminationPenalty } from '../../engine/negotiationEngine';
import { PlayerAvatar } from '../Layout/PlayerAvatar';

interface TerminateContractModalProps {
  player: Player | null;
  onClose: () => void;
  onConfirmed?: () => void;
}

export const TerminateContractModal: React.FC<TerminateContractModalProps> = ({
  player,
  onClose,
  onConfirmed,
}) => {
  const { career, userTeam, terminatePlayerContract } = useGame();
  if (!player) return null;

  const sym = career.database.rules.currencySymbol;
  const penalty = calculateTerminationPenalty(player);
  const squadCount = career.database.players.filter((p) => p.teamId === userTeam.id).length;
  const tooFewPlayers = squadCount <= 11;
  const insufficientFunds =
    !career.database.rules.allowNegativeBudget && userTeam.budget < penalty.severanceFee;
  const canConfirm = !tooFewPlayers && !insufficientFunds && !player.loan;
  const remainingBudget = userTeam.budget - penalty.severanceFee;

  const handleConfirm = () => {
    if (!canConfirm) return;
    const ok = terminatePlayerContract(player.id);
    if (ok) {
      onClose();
      onConfirmed?.();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-[#020817]/85 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl n3ds-panel border-rose-400 overflow-hidden shadow-[0_12px_40px_rgba(0,0,0,0.8)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#7f1d1d] via-[#991b1b] to-[#450a0a] border-b-2 border-rose-300 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertTriangle size={20} className="text-yellow-300 shrink-0" />
            <div>
              <h3 className="text-base font-display font-black uppercase text-white n3ds-text-shadow">
                Rescindir Contrato
              </h3>
              <p className="text-[11px] text-rose-100/90">
                Despido unilateral con indemnización y penalización deportiva
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg n3ds-btn n3ds-btn-steel cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 bg-[#07173b] space-y-4 text-xs">
          {/* Player summary */}
          <div className="p-3.5 rounded-xl bg-[#040d22] border border-sky-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <PlayerAvatar player={player} kitColor={userTeam.primaryColor} size="md" />
              <div>
                <div className="text-sm font-display font-black text-white">{player.name}</div>
                <div className="text-[11px] text-sky-300">
                  {player.position} · Rol: <strong className="text-yellow-300">{penalty.role}</strong> ·{' '}
                  {penalty.yearsRemaining} {penalty.yearsRemaining === 1 ? 'año restante' : 'años restantes'}
                </div>
                <div className="text-[11px] text-emerald-300 mt-0.5">
                  Ahorro salarial: {formatMoney(player.wage, sym)}/semana
                </div>
              </div>
            </div>
            <div className="px-2.5 py-1.5 rounded-lg bg-[#081a42] border border-yellow-400/60 font-pixel text-[10px] text-yellow-300">
              OVR {calculatePlayerOverall(player)}
            </div>
          </div>

          {/* Penalties Breakdown */}
          <div className="space-y-2">
            <div className="text-[10px] font-pixel uppercase text-rose-300">
              PENALIZACIONES QUE SE APLICARÁN
            </div>

            <div className="p-3 rounded-xl bg-rose-950/45 border border-rose-500/50 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Coins size={16} className="text-yellow-300 shrink-0" />
                <div>
                  <div className="font-bold text-white">Indemnización económica</div>
                  <div className="text-[10px] text-rose-200/80">
                    Basada en salario, valor de mercado y {penalty.yearsRemaining}{' '}
                    {penalty.yearsRemaining === 1 ? 'año' : 'años'} de contrato
                  </div>
                </div>
              </div>
              <div className="text-right font-mono font-black text-sm text-rose-300 shrink-0">
                -{formatMoney(penalty.severanceFee, sym)}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-amber-950/40 border border-amber-500/40 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <TrendingDown size={16} className="text-amber-300 shrink-0" />
                <div>
                  <div className="font-bold text-white">Impacto en la moral del vestuario</div>
                  <div className="text-[10px] text-amber-200/80">
                    Afecta a todos los jugadores de tu plantilla (mayor si es Titular o Estrella)
                  </div>
                </div>
              </div>
              <div className="font-pixel text-xs text-amber-300 shrink-0">
                -{penalty.squadMoralePenalty}%
              </div>
            </div>

            {penalty.reputationPenalty > 0 && (
              <div className="p-3 rounded-xl bg-purple-950/40 border border-purple-500/40 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <ShieldAlert size={16} className="text-purple-300 shrink-0" />
                  <div>
                    <div className="font-bold text-white">Penalización de reputación del club</div>
                    <div className="text-[10px] text-purple-200/80">
                      Despedir a un jugador con rol {penalty.role} perjudica la imagen del club
                    </div>
                  </div>
                </div>
                <div className="font-pixel text-xs text-purple-300 shrink-0">
                  -{penalty.reputationPenalty} REP
                </div>
              </div>
            )}
          </div>

          {/* Resulting budget preview */}
          <div className="px-3.5 py-2.5 rounded-xl bg-[#040d22] border border-sky-900 flex items-center justify-between text-[11px]">
            <span className="text-sky-300">Presupuesto tras indemnización:</span>
            <span className={`font-mono font-black ${remainingBudget < 0 ? 'text-rose-400' : 'text-yellow-300'}`}>
              {formatMoney(userTeam.budget, sym)} → {formatMoney(remainingBudget, sym)}
            </span>
          </div>

          {/* Blocking warnings */}
          {tooFewPlayers && (
            <div className="p-3 rounded-xl bg-rose-500/20 border border-rose-400 text-rose-200 font-semibold">
              ⛔ No puedes rescindir a este jugador: el club necesita al menos 11 jugadores en plantilla (actualmente tienes {squadCount}).
            </div>
          )}
          {insufficientFunds && (
            <div className="p-3 rounded-xl bg-rose-500/20 border border-rose-400 text-rose-200 font-semibold">
              ⛔ Presupuesto insuficiente para abonar la indemnización de {formatMoney(penalty.severanceFee, sym)}.
            </div>
          )}

          {/* Footer Buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-sky-900">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-steel cursor-pointer"
            >
              Cancelar
            </button>
            <button
              onClick={handleConfirm}
              disabled={!canConfirm}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs n3ds-btn bg-gradient-to-b from-rose-500 to-red-700 border-rose-200 text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <UserMinus size={14} />
              Rescindir y Pagar ({formatMoney(penalty.severanceFee, sym)})
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
