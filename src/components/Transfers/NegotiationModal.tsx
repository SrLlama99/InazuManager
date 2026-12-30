import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  FileSignature,
  Handshake,
  ShieldAlert,
  Sparkles,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { useGame } from '../../store/GameContext';
import { Player, SquadRole, Team } from '../../types/game';
import {
  ContractOffer,
  estimateClubAskingPrice,
  estimateLoanTerms,
  estimatePlayerExpectations,
  evaluateClubLoanOffer,
  evaluateClubOffer,
  evaluatePlayerContractOffer,
  getDefaultSquadRole,
  getPlayerReleaseClause,
} from '../../engine/negotiationEngine';
import { calculatePlayerOverall, formatMoney, getPositionColors } from '../../engine/utils';
import { getMaskedPlayerIntel } from '../../engine/scoutingEngine';
import { TeamBadge } from '../Layout/TeamBadge';
import { PlayerAvatar } from '../Layout/PlayerAvatar';
import { ElementBadge } from '../Layout/ElementBadge';

export type NegotiationMode = 'buy' | 'renew' | 'sell' | 'loan_in';

interface NegotiationModalProps {
  mode: NegotiationMode;
  player: Player;
  sellBuyerTeam?: Team;
  initialSellOffer?: number;
  maxSellWilling?: number;
  onClose: () => void;
}

const ROLES: SquadRole[] = ['Estrella', 'Titular', 'Rotación', 'Promesa'];

export const NegotiationModal: React.FC<NegotiationModalProps> = ({
  mode,
  player,
  sellBuyerTeam,
  initialSellOffer,
  maxSellWilling,
  onClose,
}) => {
  const {
    career,
    userTeam,
    completeNegotiatedTransfer,
    renewPlayerContract,
    completeNegotiatedSale,
    completeLoanIn,
    notify,
  } = useGame();

  const sym = career.database.rules.currencySymbol;
  const sellerTeam = player.teamId
    ? career.database.teams.find((t) => t.id === player.teamId) || null
    : null;
  const isFreeAgent = mode === 'buy' && !sellerTeam;

  // Phase: 'club' -> 'player' -> 'done' / 'broken'
  const [phase, setPhase] = useState<'club' | 'player' | 'sell' | 'loan_in' | 'broken'>(
    mode === 'renew'
      ? 'player'
      : mode === 'sell'
      ? 'sell'
      : mode === 'loan_in'
      ? 'loan_in'
      : isFreeAgent
      ? 'player'
      : 'club'
  );

  // LOAN IN STATE
  const loanSuggestions = useMemo(
    () =>
      sellerTeam
        ? estimateLoanTerms(player, sellerTeam)
        : { suggestedLoanFee: 1500, suggestedWageShare: 50, suggestedOptionToBuy: player.value, isProspect: true },
    [player, sellerTeam]
  );
  const [loanFee, setLoanFee] = useState<number>(loanSuggestions.suggestedLoanFee);
  const [wageSharePercent, setWageSharePercent] = useState<number>(loanSuggestions.suggestedWageShare);
  const [includeBuyOption, setIncludeBuyOption] = useState<boolean>(!loanSuggestions.isProspect);
  const [optionToBuy, setOptionToBuy] = useState<number>(loanSuggestions.suggestedOptionToBuy);
  const [loanPatience, setLoanPatience] = useState<number>(100);
  const [loanDialogue, setLoanDialogue] = useState<string>(() =>
    sellerTeam
      ? loanSuggestions.isProspect
        ? `${sellerTeam.name}: "${player.name} (OVR ${calculatePlayerOverall(player)} / POT ${player.potential}) es una joven promesa que necesita minutos. Aceptaremos una cesión económica sin opción de compra barata."`
        : `${sellerTeam.name}: "Estudiamos la cesión de ${player.name} hasta el 30 de junio, aunque al ser un jugador consolidado exigiremos buena cuota y cobertura salarial."`
      : ''
  );
  const [loanCounter, setLoanCounter] = useState<{
    fee: number;
    wageShare: number;
    optionToBuy: number | null;
  } | null>(null);

  // CLUB PHASE STATE
  const askingPrice = useMemo(
    () => (sellerTeam ? estimateClubAskingPrice(player, sellerTeam) : 0),
    [player, sellerTeam]
  );
  const releaseClause = useMemo(() => getPlayerReleaseClause(player), [player]);

  const [clubFee, setClubFee] = useState<number>(() =>
    sellerTeam ? Math.round((askingPrice * 0.9) / 500) * 500 : 0
  );
  const [swapPlayerId, setSwapPlayerId] = useState<string>('');
  const [sellOnPercent, setSellOnPercent] = useState<number>(0);
  const [clubPatience, setClubPatience] = useState<number>(100);
  const [clubDialogue, setClubDialogue] = useState<string>(() =>
    sellerTeam
      ? `Representante de ${sellerTeam.name}: "Escuchamos ofertas por ${player.name}. Su valoración estimada ronda los ${formatMoney(askingPrice, sym)} (Cláusula: ${formatMoney(releaseClause, sym)})."`
      : ''
  );
  const [clubCounterFee, setClubCounterFee] = useState<number | null>(null);
  const [agreedFee, setAgreedFee] = useState<number>(0);
  const [agreedSwapId, setAgreedSwapId] = useState<string | null>(null);

  // PLAYER CONTRACT PHASE STATE
  const expectations = useMemo(
    () => estimatePlayerExpectations(player, userTeam, mode === 'renew'),
    [player, userTeam, mode]
  );
  const [wage, setWage] = useState<number>(expectations.desiredWage);
  const [contractYears, setContractYears] = useState<number>(expectations.desiredYears);
  const [squadRole, setSquadRole] = useState<SquadRole>(expectations.desiredRole);
  const [signingBonus, setSigningBonus] = useState<number>(expectations.desiredBonus);
  const [offeredClause, setOfferedClause] = useState<number>(expectations.desiredClause);
  const [playerPatience, setPlayerPatience] = useState<number>(100);
  const [playerDialogue, setPlayerDialogue] = useState<string>(() =>
    mode === 'renew'
      ? `${player.name}: "Me gustaría seguir en ${userTeam.name}, míster. Busco un salario cercano a ${formatMoney(expectations.desiredWage, sym)}/sem y rol de ${expectations.desiredRole}."`
      : `${player.name}: "Me ilusiona el proyecto de ${userTeam.name}. ¿Qué contrato me ofrecéis? Espero un rol de ${expectations.desiredRole}."`
  );
  const [playerCounter, setPlayerCounter] = useState<Partial<ContractOffer> | null>(null);

  // SELL NEGOTIATION STATE
  const [sellCurrentOffer, setSellCurrentOffer] = useState<number>(initialSellOffer || Math.round(player.value * 0.85));
  const [sellAskedFee, setSellAskedFee] = useState<number>(
    Math.round(((initialSellOffer || player.value) * 1.15) / 500) * 500
  );
  const [sellPatience, setSellPatience] = useState<number>(100);
  const [sellDialogue, setSellDialogue] = useState<string>(() =>
    sellBuyerTeam
      ? `${sellBuyerTeam.name}: "Estamos interesados en fichar a ${player.name}. Te ofrecemos ${formatMoney(initialSellOffer || Math.round(player.value * 0.85), sym)} ahora mismo."`
      : ''
  );

  const ownSwapCandidates = useMemo(
    () =>
      career.database.players
        .filter((p) => p.teamId === userTeam.id)
        .sort((a, b) => calculatePlayerOverall(a) - calculatePlayerOverall(b)),
    [career.database.players, userTeam.id]
  );

  // Handlers: CLUB PHASE
  const handleSendClubOffer = () => {
    if (!sellerTeam) return;
    if (!career.database.rules.allowNegativeBudget && clubFee > userTeam.budget) {
      notify('Tu oferta supera tu presupuesto actual.', 'error');
      return;
    }
    const res = evaluateClubOffer(
      player,
      sellerTeam,
      userTeam,
      { fee: clubFee, swapPlayerId: swapPlayerId || null, sellOnPercent },
      career.database,
      clubPatience,
      career.currentDate
    );
    setClubDialogue(`${sellerTeam.name}: "${res.message}"`);
    setClubPatience((p) => Math.max(0, p + res.patienceDelta));

    if (res.status === 'accepted') {
      setAgreedFee(clubFee);
      setAgreedSwapId(swapPlayerId || null);
      setClubCounterFee(null);
      setPhase('player');
    } else if (res.status === 'counter') {
      setClubCounterFee(res.counterFee ?? null);
    } else {
      setPhase('broken');
    }
  };

  const handlePayReleaseClause = () => {
    if (!career.database.rules.allowNegativeBudget && releaseClause > userTeam.budget) {
      notify('No tienes suficiente presupuesto para pagar la cláusula de rescisión.', 'error');
      return;
    }
    setAgreedFee(releaseClause);
    setAgreedSwapId(null);
    setPhase('player');
    setPlayerDialogue(
      `${player.name}: "¡Habéis abonado mi cláusula de ${formatMoney(releaseClause, sym)}! Negociemos mi nuevo contrato con ${userTeam.name}."`
    );
  };

  // Handlers: PLAYER CONTRACT PHASE
  const handleSendContractOffer = () => {
    const totalUpfront = (mode === 'buy' ? agreedFee : 0) + signingBonus;
    if (!career.database.rules.allowNegativeBudget && totalUpfront > userTeam.budget) {
      notify(
        `No te alcanza el presupuesto para traspaso + prima (${formatMoney(totalUpfront, sym)}).`,
        'error'
      );
      return;
    }

    const offer: ContractOffer = {
      wage,
      contractYears,
      squadRole,
      signingBonus,
      releaseClause: offeredClause,
    };

    const res = evaluatePlayerContractOffer(
      player,
      userTeam,
      offer,
      mode === 'renew',
      sym,
      playerPatience
    );
    setPlayerDialogue(`${player.name}: "${res.message}"`);
    setPlayerPatience((p) => Math.max(0, p + res.patienceDelta));

    if (res.status === 'accepted') {
      if (mode === 'renew') {
        renewPlayerContract(player.id, offer);
      } else {
        completeNegotiatedTransfer(player.id, agreedFee, agreedSwapId, offer);
      }
      onClose();
    } else if (res.status === 'counter') {
      setPlayerCounter(res.counterOffer || null);
    } else {
      setPhase('broken');
    }
  };

  // Handlers: LOAN IN PHASE
  const handleSendLoanOffer = () => {
    if (!sellerTeam) return;
    if (!career.database.rules.allowNegativeBudget && loanFee > userTeam.budget) {
      notify('Presupuesto insuficiente para cubrir la cuota de cesión.', 'error');
      return;
    }
    const offer = {
      loanFee,
      wageSharePercent,
      optionToBuy: includeBuyOption ? optionToBuy : null,
    };
    const res = evaluateClubLoanOffer(
      player,
      sellerTeam,
      userTeam,
      offer,
      career.database,
      loanPatience,
      career.currentDate
    );
    setLoanDialogue(`${sellerTeam.name}: "${res.message}"`);
    setLoanPatience((p) => Math.max(0, p + res.patienceDelta));

    if (res.status === 'accepted') {
      completeLoanIn(player.id, offer);
      onClose();
    } else if (res.status === 'counter') {
      setLoanCounter({
        fee: res.counterLoanFee ?? loanFee,
        wageShare: res.counterWageShare ?? wageSharePercent,
        optionToBuy: res.counterOptionToBuy ?? null,
      });
    } else {
      setPhase('broken');
    }
  };

  // Handlers: SELL PHASE
  const handleCounterSell = () => {
    if (!sellBuyerTeam) return;
    const cap = maxSellWilling || Math.round(player.value * 1.15);
    if (sellAskedFee <= cap) {
      setSellCurrentOffer(sellAskedFee);
      setSellDialogue(
        `${sellBuyerTeam.name}: "¡De acuerdo! Subimos nuestra oferta a ${formatMoney(sellAskedFee, sym)}. ¿Cerramos el traspaso?"`
      );
    } else if (sellAskedFee <= cap * 1.25 && sellPatience > 35) {
      const mid = Math.round(((sellCurrentOffer + cap) / 2) / 500) * 500;
      setSellCurrentOffer(mid);
      setSellPatience((p) => Math.max(0, p - 35));
      setSellDialogue(
        `${sellBuyerTeam.name}: "Eso se nos va de presupuesto. Nuestra contraoferta máxima es ${formatMoney(mid, sym)}."`
      );
    } else {
      setSellPatience(0);
      setSellDialogue(
        `${sellBuyerTeam.name}: "Demasiado caro. Nos retiramos de la puja por ${player.name}."`
      );
      setPhase('broken');
    }
  };

  const intel = getMaskedPlayerIntel(player, userTeam.id, career.scoutedPlayers, sym);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#020817]/88 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl rounded-2xl n3ds-panel-gold overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top 3DS Negotiation Header */}
        <div className="px-5 py-4 n3ds-header-bar flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <PlayerAvatar
              player={player}
              kitColor={sellerTeam?.primaryColor || userTeam.primaryColor}
              size="md"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-pixel text-[9px] px-2 py-0.5 rounded bg-yellow-300 text-slate-950 uppercase">
                  {mode === 'renew'
                    ? 'RENOVACIÓN'
                    : mode === 'sell'
                    ? 'NEGOCIAR VENTA'
                    : mode === 'loan_in'
                    ? 'SOLICITAR CESIÓN'
                    : phase === 'club'
                    ? 'FASE 1/2 · CLUB'
                    : 'FASE 2/2 · CONTRATO'}
                </span>
                <span className={`px-1.5 py-0.5 rounded font-bold border text-[10px] ${getPositionColors(player.position)}`}>
                  {player.position}
                </span>
                <ElementBadge element={player.element} compact />
              </div>
              <h3 className="text-lg font-display font-black uppercase text-white n3ds-text-shadow mt-1">
                {player.name} <span className="text-yellow-300">OVR {intel.ovrLabel}</span>
                <span className="text-xs text-sky-200 ml-2 font-semibold">
                  · Presupuesto: {formatMoney(userTeam.budget, sym)}
                </span>
              </h3>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-lg n3ds-btn n3ds-btn-steel cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Step Indicator for Buy mode */}
        {mode === 'buy' && !isFreeAgent && phase !== 'broken' && (
          <div className="px-5 py-2.5 bg-[#05112c] border-b-2 border-[#1e40af] flex items-center justify-center gap-4 text-xs font-display font-bold uppercase">
            <span className={phase === 'club' ? 'text-yellow-300' : 'text-emerald-300'}>
              {phase === 'player' ? '✓ ' : '1. '}Acuerdo con {sellerTeam?.name}
            </span>
            <ArrowRight size={14} className="text-sky-500" />
            <span className={phase === 'player' ? 'text-yellow-300' : 'text-sky-400/60'}>
              2. Contrato con {player.name}
            </span>
          </div>
        )}

        {/* BODY */}
        <div className="p-5 bg-[#07173b] space-y-5 max-h-[75vh] overflow-y-auto">
          {/* PHASE 1: CLUB NEGOTIATION */}
          {phase === 'club' && sellerTeam && (
            <>
              <div className="rounded-xl bg-[#040e26] border-2 border-[#2563eb] p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <TeamBadge team={sellerTeam} size="md" />
                  <div>
                    <div className="text-xs font-display font-black uppercase text-sky-300">
                      {sellerTeam.name} · Contrato: {player.contractYears || 2} años
                    </div>
                    <p className="text-sm text-white font-medium mt-0.5">{clubDialogue}</p>
                  </div>
                </div>
                <div className="w-full sm:w-44">
                  <div className="flex justify-between text-[10px] font-pixel text-sky-300 mb-1">
                    <span>PACIENCIA</span>
                    <span>{clubPatience}%</span>
                  </div>
                  <div className="h-3 rounded-sm n3ds-stat-track">
                    <div
                      className={`h-full n3ds-stat-fill ${
                        clubPatience >= 60 ? 'bg-emerald-400' : clubPatience >= 30 ? 'bg-yellow-400' : 'bg-rose-500'
                      }`}
                      style={{ width: `${clubPatience}%` }}
                    />
                  </div>
                </div>
              </div>

              {clubCounterFee !== null && (
                <div className="rounded-xl bg-amber-500/15 border-2 border-yellow-400 p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs font-bold text-yellow-200">
                    ⚡ Contraoferta de {sellerTeam.name}:{' '}
                    <span className="text-white font-black">{formatMoney(clubCounterFee, sym)}</span>
                  </div>
                  <button
                    onClick={() => {
                      if (!career.database.rules.allowNegativeBudget && clubCounterFee > userTeam.budget) {
                        notify('Presupuesto insuficiente para aceptar la contraoferta.', 'error');
                        return;
                      }
                      setAgreedFee(clubCounterFee);
                      setAgreedSwapId(swapPlayerId || null);
                      setPhase('player');
                    }}
                    className="px-4 py-1.5 rounded-lg text-xs n3ds-btn n3ds-btn-green cursor-pointer"
                  >
                    Aceptar Contraoferta
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-xl bg-[#05112c] border border-[#1e40af] space-y-2">
                  <label className="block font-display font-bold uppercase text-sky-300">
                    Oferta de Traspaso ({sym})
                  </label>
                  <input
                    type="number"
                    step={2500}
                    min={0}
                    value={clubFee}
                    onChange={(e) => setClubFee(Math.max(0, Number(e.target.value)))}
                    className="w-full px-3 py-2 rounded-lg bg-[#040d22] border-2 border-yellow-400/70 text-base font-display font-black text-yellow-300"
                  />
                  <input
                    type="range"
                    min={0}
                    max={Math.max(releaseClause, Math.round(askingPrice * 1.5))}
                    step={1000}
                    value={clubFee}
                    onChange={(e) => setClubFee(Number(e.target.value))}
                    className="w-full accent-yellow-400"
                  />
                  <div className="flex justify-between text-[10px] text-sky-300/70">
                    <span>Valor mercado: {formatMoney(player.value, sym)}</span>
                    <span>Cláusula: {formatMoney(releaseClause, sym)}</span>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#05112c] border border-[#1e40af] space-y-3">
                  <div>
                    <label className="block font-display font-bold uppercase text-sky-300 mb-1">
                      Incluir Jugador en Intercambio (Opcional)
                    </label>
                    <select
                      value={swapPlayerId}
                      onChange={(e) => setSwapPlayerId(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#040d22] border border-[#2563eb] text-white"
                    >
                      <option value="">Sin intercambio (solo dinero)</option>
                      {ownSwapCandidates.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.position} · OVR {calculatePlayerOverall(p)} · Val. {formatMoney(p.value, sym)})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-display font-bold uppercase text-sky-300 mb-1">
                      % Futura Venta para {sellerTeam.shortName}: <strong className="text-yellow-300">{sellOnPercent}%</strong>
                    </label>
                    <div className="flex gap-1.5">
                      {[0, 5, 10, 15, 20].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => setSellOnPercent(pct)}
                          className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                            sellOnPercent === pct
                              ? 'bg-sky-400 text-slate-950 border-white'
                              : 'bg-[#040d22] text-sky-300 border-[#1e40af]'
                          }`}
                        >
                          {pct}%
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t-2 border-[#1e40af]">
                <button
                  onClick={handlePayReleaseClause}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs n3ds-btn bg-gradient-to-b from-purple-500 to-indigo-700 border-purple-200 text-white cursor-pointer"
                >
                  <Zap size={14} /> Pagar Cláusula ({formatMoney(releaseClause, sym)})
                </button>
                <button
                  onClick={handleSendClubOffer}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs n3ds-btn n3ds-btn-gold cursor-pointer"
                >
                  <Handshake size={16} /> Enviar Oferta a {sellerTeam.shortName}
                </button>
              </div>
            </>
          )}

          {/* PHASE 2: PLAYER CONTRACT NEGOTIATION */}
          {phase === 'player' && (
            <>
              {mode === 'buy' && (
                <div className="px-4 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/60 text-xs font-bold text-emerald-200 flex items-center justify-between">
                  <span>
                    {isFreeAgent
                      ? '✨ Agente Libre: sin coste de traspaso (negocias directamente el contrato).'
                      : `✓ Acuerdo cerrado con ${sellerTeam?.name} por ${formatMoney(agreedFee, sym)}${agreedSwapId ? ' + intercambio' : ''}.`}
                  </span>
                  <span className="text-yellow-300">
                    Desembolso inicial: {formatMoney(agreedFee + signingBonus, sym)}
                  </span>
                </div>
              )}

              <div className="rounded-xl bg-[#040e26] border-2 border-sky-400 p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 flex-1 min-w-[220px]">
                  <PlayerAvatar player={player} kitColor={userTeam.primaryColor} size="md" />
                  <div>
                    <div className="text-xs font-display font-black uppercase text-yellow-300">
                      {player.name} y su Representante
                    </div>
                    <p className="text-sm text-white font-medium mt-0.5">{playerDialogue}</p>
                  </div>
                </div>
                <div className="w-full sm:w-44">
                  <div className="flex justify-between text-[10px] font-pixel text-sky-300 mb-1">
                    <span>INTERÉS</span>
                    <span>{playerPatience}%</span>
                  </div>
                  <div className="h-3 rounded-sm n3ds-stat-track">
                    <div
                      className={`h-full n3ds-stat-fill ${
                        playerPatience >= 60 ? 'bg-emerald-400' : playerPatience >= 30 ? 'bg-yellow-400' : 'bg-rose-500'
                      }`}
                      style={{ width: `${playerPatience}%` }}
                    />
                  </div>
                </div>
              </div>

              {playerCounter && (
                <div className="rounded-xl bg-amber-500/15 border-2 border-yellow-400 p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs font-bold text-yellow-200">
                    ⚡ Exigencia del jugador:{' '}
                    {playerCounter.wage && (
                      <span className="text-white mr-2">Salario {formatMoney(playerCounter.wage, sym)}/sem</span>
                    )}
                    {playerCounter.squadRole && (
                      <span className="text-sky-200 mr-2">Rol: {playerCounter.squadRole}</span>
                    )}
                    {playerCounter.signingBonus !== undefined && (
                      <span className="text-emerald-200">Prima: {formatMoney(playerCounter.signingBonus, sym)}</span>
                    )}
                  </div>
                  <button
                    onClick={() => {
                      if (playerCounter.wage) setWage(playerCounter.wage);
                      if (playerCounter.squadRole) setSquadRole(playerCounter.squadRole);
                      if (playerCounter.signingBonus !== undefined) setSigningBonus(playerCounter.signingBonus);
                      setPlayerCounter(null);
                    }}
                    className="px-3.5 py-1.5 rounded-lg text-xs n3ds-btn n3ds-btn-blue cursor-pointer"
                  >
                    Aplicar Condiciones
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-xl bg-[#05112c] border border-[#1e40af] space-y-3">
                  <div>
                    <label className="block font-display font-bold uppercase text-sky-300 mb-1">
                      Salario por Semana ({sym})
                    </label>
                    <input
                      type="number"
                      step={100}
                      min={200}
                      value={wage}
                      onChange={(e) => setWage(Math.max(200, Number(e.target.value)))}
                      className="w-full px-3 py-2 rounded-lg bg-[#040d22] border-2 border-yellow-400/70 text-base font-display font-black text-yellow-300"
                    />
                    <div className="text-[10px] text-sky-300/70 mt-1">
                      Salario actual: {formatMoney(player.wage, sym)}/sem · Estimado: {formatMoney(expectations.desiredWage, sym)}/sem
                    </div>
                  </div>

                  <div>
                    <label className="block font-display font-bold uppercase text-sky-300 mb-1">
                      Duración del Contrato: <strong className="text-yellow-300">{contractYears} {contractYears === 1 ? 'temporada' : 'temporadas'}</strong>
                    </label>
                    <div className="grid grid-cols-5 gap-1.5">
                      {[1, 2, 3, 4, 5].map((yrs) => (
                        <button
                          key={yrs}
                          type="button"
                          onClick={() => setContractYears(yrs)}
                          className={`py-2 rounded-lg font-pixel text-[10px] border cursor-pointer ${
                            contractYears === yrs
                              ? 'bg-yellow-400 text-slate-950 border-white'
                              : 'bg-[#040d22] text-sky-300 border-[#1e40af]'
                          }`}
                        >
                          {yrs}A
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#05112c] border border-[#1e40af] space-y-3">
                  <div>
                    <label className="block font-display font-bold uppercase text-sky-300 mb-1">
                      Rol Prometido en Plantilla
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {ROLES.map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setSquadRole(r)}
                          className={`py-1.5 rounded-lg text-xs font-display font-bold border cursor-pointer ${
                            squadRole === r
                              ? 'bg-sky-400 text-slate-950 border-white'
                              : 'bg-[#040d22] text-sky-200 border-[#1e40af]'
                          }`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-display font-bold uppercase text-sky-300 mb-1">
                        Prima Firma ({sym})
                      </label>
                      <input
                        type="number"
                        step={500}
                        min={0}
                        value={signingBonus}
                        onChange={(e) => setSigningBonus(Math.max(0, Number(e.target.value)))}
                        className="w-full px-2.5 py-2 rounded-lg bg-[#040d22] border border-[#2563eb] text-emerald-300 font-bold"
                      />
                    </div>
                    <div>
                      <label className="block font-display font-bold uppercase text-sky-300 mb-1">
                        Cláusula ({sym})
                      </label>
                      <input
                        type="number"
                        step={5000}
                        min={player.value}
                        value={offeredClause}
                        onChange={(e) => setOfferedClause(Math.max(0, Number(e.target.value)))}
                        className="w-full px-2.5 py-2 rounded-lg bg-[#040d22] border border-[#2563eb] text-purple-300 font-bold"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2 border-t-2 border-[#1e40af]">
                <button
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl text-xs n3ds-btn n3ds-btn-steel cursor-pointer"
                >
                  Retirarse
                </button>
                <button
                  onClick={handleSendContractOffer}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs n3ds-btn n3ds-btn-gold cursor-pointer"
                >
                  <FileSignature size={16} />
                  {mode === 'renew' ? 'Presentar Oferta de Renovación' : 'Presentar Contrato al Jugador'}
                </button>
              </div>
            </>
          )}

          {/* MODE: SELL NEGOTIATION WITH RIVAL CLUB */}
          {phase === 'sell' && sellBuyerTeam && (
            <>
              <div className="rounded-xl bg-[#040e26] border-2 border-[#2563eb] p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <TeamBadge team={sellBuyerTeam} size="md" />
                  <div>
                    <div className="text-xs font-display font-black uppercase text-yellow-300">
                      Oferta de {sellBuyerTeam.name} · Oferta actual: {formatMoney(sellCurrentOffer, sym)}
                    </div>
                    <p className="text-sm text-white font-medium mt-0.5">{sellDialogue}</p>
                  </div>
                </div>
                <div className="w-full sm:w-40">
                  <div className="flex justify-between text-[10px] font-pixel text-sky-300 mb-1">
                    <span>PACIENCIA</span>
                    <span>{sellPatience}%</span>
                  </div>
                  <div className="h-3 rounded-sm n3ds-stat-track">
                    <div className="h-full n3ds-stat-fill bg-sky-400" style={{ width: `${sellPatience}%` }} />
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#05112c] border border-[#1e40af] flex flex-wrap items-end gap-4 text-xs">
                <div className="flex-1 min-w-[200px]">
                  <label className="block font-display font-bold uppercase text-sky-300 mb-1">
                    Exigir una cantidad mayor ({sym})
                  </label>
                  <input
                    type="number"
                    step={2500}
                    min={sellCurrentOffer}
                    value={sellAskedFee}
                    onChange={(e) => setSellAskedFee(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-[#040d22] border-2 border-yellow-400/70 text-base font-display font-black text-yellow-300"
                  />
                </div>
                <button
                  onClick={handleCounterSell}
                  className="px-4 py-2.5 rounded-xl text-xs n3ds-btn n3ds-btn-blue cursor-pointer"
                >
                  Contraofertar
                </button>
                <button
                  onClick={() => {
                    completeNegotiatedSale(player.id, sellBuyerTeam.id, sellCurrentOffer);
                    onClose();
                  }}
                  className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs n3ds-btn n3ds-btn-green cursor-pointer"
                >
                  <CheckCircle2 size={15} /> Aceptar {formatMoney(sellCurrentOffer, sym)}
                </button>
              </div>
            </>
          )}

          {/* MODE: LOAN IN NEGOTIATION */}
          {phase === 'loan_in' && sellerTeam && (
            <>
              <div className="rounded-xl bg-[#040e26] border-2 border-cyan-400 p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3 flex-1 min-w-[220px]">
                  <TeamBadge team={sellerTeam} size="md" />
                  <div>
                    <div className="text-xs font-display font-black uppercase text-cyan-300">
                      Cesión hasta el 30 de Junio · Club Propietario: {sellerTeam.name}
                    </div>
                    <p className="text-sm text-white font-medium mt-0.5">{loanDialogue}</p>
                  </div>
                </div>
                <div className="w-full sm:w-40">
                  <div className="flex justify-between text-[10px] font-pixel text-sky-300 mb-1">
                    <span>PACIENCIA</span>
                    <span>{loanPatience}%</span>
                  </div>
                  <div className="h-3 rounded-sm n3ds-stat-track">
                    <div
                      className={`h-full n3ds-stat-fill ${
                        loanPatience >= 60 ? 'bg-emerald-400' : loanPatience >= 30 ? 'bg-yellow-400' : 'bg-rose-500'
                      }`}
                      style={{ width: `${loanPatience}%` }}
                    />
                  </div>
                </div>
              </div>

              {loanCounter && (
                <div className="rounded-xl bg-amber-500/15 border-2 border-yellow-400 p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs font-bold text-yellow-200">
                    ⚡ Contraoferta de cesión:{' '}
                    <span className="text-white">{formatMoney(loanCounter.fee, sym)}</span> ·{' '}
                    <span className="text-cyan-200">{loanCounter.wageShare}% salario</span>
                    {loanCounter.optionToBuy && (
                      <span className="text-purple-200 ml-2">
                        · Opción compra: {formatMoney(loanCounter.optionToBuy, sym)}
                      </span>
                    )}
                  </div>
                  <button
                    onClick={() => {
                      setLoanFee(loanCounter.fee);
                      setWageSharePercent(loanCounter.wageShare);
                      if (loanCounter.optionToBuy !== null) {
                        setIncludeBuyOption(true);
                        setOptionToBuy(loanCounter.optionToBuy);
                      }
                      setLoanCounter(null);
                    }}
                    className="px-3.5 py-1.5 rounded-lg text-xs n3ds-btn n3ds-btn-blue cursor-pointer"
                  >
                    Aplicar Condiciones
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-xl bg-[#05112c] border border-[#1e40af] space-y-3">
                  <div>
                    <label className="block font-display font-bold uppercase text-sky-300 mb-1">
                      Cuota de Cesión ({sym})
                    </label>
                    <input
                      type="number"
                      step={500}
                      min={0}
                      value={loanFee}
                      onChange={(e) => setLoanFee(Math.max(0, Number(e.target.value)))}
                      className="w-full px-3 py-2 rounded-lg bg-[#040d22] border-2 border-cyan-400/70 text-base font-display font-black text-cyan-300"
                    />
                  </div>
                  <div>
                    <label className="block font-display font-bold uppercase text-sky-300 mb-1">
                      % de Salario que Cubres: <strong className="text-yellow-300">{wageSharePercent}%</strong> ({formatMoney(Math.round((player.wage * wageSharePercent) / 100), sym)}/sem)
                    </label>
                    <input
                      type="range"
                      min={20}
                      max={100}
                      step={10}
                      value={wageSharePercent}
                      onChange={(e) => setWageSharePercent(Number(e.target.value))}
                      className="w-full accent-cyan-400"
                    />
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#05112c] border border-[#1e40af] space-y-3">
                  <label className="flex items-center gap-2 text-sky-100 font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeBuyOption}
                      onChange={(e) => setIncludeBuyOption(e.target.checked)}
                      className="accent-yellow-400"
                    />
                    Incluir Opción de Compra (ejecutable hasta el 30 de Junio)
                  </label>
                  {includeBuyOption && (
                    <div>
                      <label className="block font-display font-bold uppercase text-purple-300 mb-1">
                        Precio Opción de Compra ({sym})
                      </label>
                      <input
                        type="number"
                        step={2500}
                        min={1000}
                        value={optionToBuy}
                        onChange={(e) => setOptionToBuy(Math.max(1000, Number(e.target.value)))}
                        className="w-full px-3 py-2 rounded-lg bg-[#040d22] border border-purple-400/70 text-purple-200 font-bold"
                      />
                      <div className="text-[10px] text-sky-300/70 mt-1">
                        Valor de mercado: {formatMoney(player.value, sym)}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2 border-t-2 border-[#1e40af]">
                <button
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl text-xs n3ds-btn n3ds-btn-steel cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleSendLoanOffer}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs n3ds-btn n3ds-btn-blue cursor-pointer"
                >
                  <Handshake size={16} /> Enviar Oferta de Cesión
                </button>
              </div>
            </>
          )}

          {/* BROKEN NEGOTIATIONS */}
          {phase === 'broken' && (
            <div className="text-center py-8 space-y-4">
              <XCircle size={48} className="mx-auto text-rose-400" />
              <div className="text-xl font-display font-black uppercase text-rose-300">
                Negociaciones Rotas
              </div>
              <p className="text-sm text-sky-100 max-w-lg mx-auto">
                {mode === 'sell'
                  ? sellDialogue
                  : mode === 'loan_in'
                  ? loanDialogue
                  : clubPatience <= 0
                  ? clubDialogue
                  : playerDialogue}
              </p>
              <div className="flex justify-center gap-3 pt-2">
                <button
                  onClick={onClose}
                  className="px-6 py-2.5 rounded-xl text-xs n3ds-btn n3ds-btn-steel cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            </div>
          )}

          {/* Quick Contract Reference Footer */}
          {phase !== 'broken' && (
            <div className="flex items-center justify-between text-[11px] text-sky-300/75 pt-1">
              <span className="flex items-center gap-1.5">
                <ShieldAlert size={13} className="text-yellow-300" />
                Rol actual: {getDefaultSquadRole(player)} · Contrato actual: {player.contractYears || 0} años
              </span>
              <span className="flex items-center gap-1">
                <Sparkles size={12} className="text-sky-400" />
                Las primas se abonan al firmar el contrato
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
