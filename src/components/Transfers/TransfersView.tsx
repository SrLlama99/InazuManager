import React, { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Binoculars,
  CheckCircle2,
  Clock,
  FileSignature,
  Flame,
  Handshake,
  Inbox,
  Lock,
  Search,
  ShoppingBag,
  UserMinus,
  XCircle,
} from 'lucide-react';
import { useGame } from '../../store/GameContext';
import { Player, Position, Team } from '../../types/game';
import { calculatePlayerOverall, formatMoney, getPositionColors } from '../../engine/utils';
import { formatShortDate } from '../../engine/calendarEngine';
import { getMaskedPlayerIntel } from '../../engine/scoutingEngine';
import {
  estimateClubAskingPrice,
  generateAiSaleOffers,
  getDefaultSquadRole,
  getPlayerReleaseClause,
  isLoanProspect,
} from '../../engine/negotiationEngine';
import { PlayerAvatar } from '../Layout/PlayerAvatar';
import { TeamBadge } from '../Layout/TeamBadge';
import { ElementBadge } from '../Layout/ElementBadge';
import { NegotiationModal, NegotiationMode } from './NegotiationModal';
import { TerminateContractModal } from '../Modals/TerminateContractModal';

interface ActiveNegotiation {
  mode: NegotiationMode;
  player: Player;
  sellBuyerTeam?: Team;
  initialSellOffer?: number;
  maxSellWilling?: number;
}

export const TransfersView: React.FC = () => {
  const {
    career,
    userTeam,
    transferWindowStatus,
    pendingIncomingOffers,
    advanceOneStep,
    completeNegotiatedSale,
    completeLoanOut,
    exerciseLoanBuyOption,
    terminateLoan,
    rejectIncomingOffer,
    quickScoutPlayer,
    setSelectedPlayerModalId,
    notify,
  } = useGame();
  const [subTab, setSubTab] = useState<'market' | 'offers' | 'contracts' | 'sell' | 'history'>(
    pendingIncomingOffers.length > 0 ? 'offers' : 'market'
  );
  const [historyFilter, setHistoryFilter] = useState<'all' | 'user' | 'ai'>('all');
  const [search, setSearch] = useState('');
  const [posFilter, setPosFilter] = useState<Position | 'ALL'>('ALL');
  const [onlyFreeAgents, setOnlyFreeAgents] = useState(false);
  const [onlyLoanProspects, setOnlyLoanProspects] = useState(false);
  const [marketLimit, setMarketLimit] = useState(60);
  const [negotiation, setNegotiation] = useState<ActiveNegotiation | null>(null);
  const [sellTargetId, setSellTargetId] = useState<string | null>(null);
  const [terminateTarget, setTerminateTarget] = useState<Player | null>(null);

  const marketPlayers = useMemo(() => {
    return career.database.players
      .filter((p) => {
        if (p.teamId === userTeam.id) return false;
        if (onlyFreeAgents && p.teamId !== null) return false;
        if (onlyLoanProspects) {
          if (!p.teamId || p.loan) return false;
          const club = career.database.teams.find((t) => t.id === p.teamId);
          if (!isLoanProspect(p, club)) return false;
        }
        if (posFilter !== 'ALL' && p.position !== posFilter) return false;
        if (search && !p.name.toLowerCase().includes(search.toLowerCase())) return false;
        return true;
      })
      .sort((a, b) => {
        const ka = career.scoutedPlayers?.[a.id]?.knowledge ?? 0;
        const kb = career.scoutedPlayers?.[b.id]?.knowledge ?? 0;
        if (kb >= 40 && ka < 40) return 1;
        if (ka >= 40 && kb < 40) return -1;
        if (ka >= 40 && kb >= 40) {
          return onlyLoanProspects
            ? b.potential - calculatePlayerOverall(b) - (a.potential - calculatePlayerOverall(a))
            : calculatePlayerOverall(b) - calculatePlayerOverall(a);
        }
        return a.name.localeCompare(b.name);
      });
  }, [career.database.players, career.database.teams, career.scoutedPlayers, userTeam.id, onlyFreeAgents, onlyLoanProspects, posFilter, search]);

  const ownPlayers = useMemo(
    () =>
      career.database.players
        .filter((p) => p.teamId === userTeam.id)
        .sort((a, b) => (a.contractYears || 0) - (b.contractYears || 0) || calculatePlayerOverall(b) - calculatePlayerOverall(a)),
    [career.database.players, userTeam.id]
  );

  const totalWeeklyWages = ownPlayers.reduce((sum, p) => {
    const share = p.loan && p.loan.toTeamId === userTeam.id ? p.loan.wageSharePercent / 100 : 1;
    return sum + Math.round((p.wage || 0) * share);
  }, 0);
  const loanedInPlayers = ownPlayers.filter((p) => p.loan && p.loan.toTeamId === userTeam.id);
  const loanedOutPlayers = career.database.players.filter(
    (p) => p.loan && p.loan.fromTeamId === userTeam.id
  );
  const expiringCount = ownPlayers.filter((p) => !p.loan && (p.contractYears || 0) <= 1).length;
  const sym = career.database.rules.currencySymbol;

  const sellTargetPlayer = sellTargetId ? ownPlayers.find((p) => p.id === sellTargetId) : null;
  const aiOffersForTarget = useMemo(() => {
    if (!sellTargetPlayer) return [];
    return generateAiSaleOffers(sellTargetPlayer, userTeam, career.database);
  }, [sellTargetPlayer, userTeam, career.database]);

  return (
    <div className="p-6 max-w-[1600px] mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-display font-black uppercase text-white n3ds-text-shadow flex items-center gap-2">
            <ShoppingBag size={22} className="text-yellow-300" />
            Fichajes, Negociaciones y Contratos
          </h2>
          <p className="text-xs text-sky-200">
            Presupuesto: <strong className="text-yellow-300">{formatMoney(userTeam.budget, sym)}</strong> · Masa salarial:{' '}
            <strong className="text-sky-300">{formatMoney(totalWeeklyWages, sym)}/sem</strong> · Estado:{' '}
            <strong className={transferWindowStatus.isOpen ? 'text-emerald-300' : 'text-rose-400'}>
              {transferWindowStatus.label}
            </strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'market', label: 'Negociar Fichajes' },
              {
                id: 'offers',
                label: `Ofertas Recibidas${pendingIncomingOffers.length > 0 ? ` (${pendingIncomingOffers.length})` : ''}`,
              },
              { id: 'contracts', label: `Contratos${expiringCount > 0 ? ` (${expiringCount} !)` : ''}` },
              { id: 'sell', label: 'Vender / Ofertas' },
              { id: 'history', label: `Mercado Vivo (${career.transferHistory.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id)}
              className={`px-3.5 py-2 rounded-lg text-xs n3ds-btn cursor-pointer ${
                subTab === t.id
                  ? 'n3ds-btn-gold'
                  : t.id === 'offers' && pendingIncomingOffers.length > 0
                  ? 'bg-gradient-to-b from-emerald-500 to-green-700 border-emerald-200 text-slate-950'
                  : 'n3ds-btn-steel'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Live Transfer Window Status Banner (Deadline Day 24h vs Open vs Closed) */}
      {transferWindowStatus.isDeadlineDay ? (
        <div className="rounded-xl bg-gradient-to-r from-[#7f1d1d] via-[#b45309] to-[#7f1d1d] border-2 border-yellow-300 p-4 flex flex-wrap items-center justify-between gap-4 shadow-[0_4px_0_#450a0a]">
          <div className="flex items-center gap-3">
            <Flame size={28} className="text-yellow-300 animate-pulse shrink-0" />
            <div>
              <div className="font-pixel text-[10px] text-yellow-300 uppercase">
                🔥 {transferWindowStatus.label} · HORA ACTUAL {String(career.deadlineHour ?? 0).padStart(2, '0')}:00
              </div>
              <div className="text-xs text-white font-semibold mt-1">
                Quedan <strong className="text-yellow-300">{transferWindowStatus.hoursRemaining} horas</strong> para el cierre oficial del mercado. El reloj avanza de 1 en 1 hora.
              </div>
            </div>
          </div>
          <button
            onClick={advanceOneStep}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-gold cursor-pointer"
          >
            <Clock size={15} /> Avanzar +1 Hora
          </button>
        </div>
      ) : !transferWindowStatus.isOpen ? (
        <div className="rounded-xl bg-[#05112c] border-2 border-rose-500/60 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 text-rose-200 font-semibold">
            <Lock size={16} className="text-rose-400 shrink-0" />
            <span>
              <strong>Mercado de transferencias CERRADO.</strong> Las ventanas oficiales son Verano (1 Jul – 31 Ago) e Invierno (1 Ene – 31 Ene). Próxima apertura:{' '}
              <strong className="text-yellow-300">{transferWindowStatus.nextOpenLabel}</strong>.
            </span>
          </div>
          <span className="text-[11px] text-sky-300 font-bold">
            ✓ Puedes renovar contratos de tu plantilla en cualquier fecha
          </span>
        </div>
      ) : null}

      {/* TAB 1: MARKET WITH 2-PHASE NEGOTIATION */}
      {subTab === 'market' && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-sky-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar estrella..."
                className="pl-9 pr-3 py-2 rounded-lg bg-[#05122e] border-2 border-[#2563eb] text-xs text-white"
              />
            </div>
            {(['ALL', 'PR', 'DF', 'MC', 'DL'] as const).map((pos) => (
              <button
                key={pos}
                onClick={() => setPosFilter(pos)}
                className={`px-3 py-2 rounded-lg text-xs n3ds-btn cursor-pointer ${
                  posFilter === pos ? 'n3ds-btn-gold' : 'n3ds-btn-steel'
                }`}
              >
                {pos === 'ALL' ? 'Todas' : pos}
              </button>
            ))}
            <label className="flex items-center gap-2 text-xs text-sky-100 cursor-pointer ml-2 font-semibold">
              <input
                type="checkbox"
                checked={onlyFreeAgents}
                onChange={(e) => {
                  setOnlyFreeAgents(e.target.checked);
                  if (e.target.checked) setOnlyLoanProspects(false);
                }}
                className="accent-yellow-400"
              />
              Solo Agentes Libres
            </label>
            <label className="flex items-center gap-2 text-xs text-cyan-200 cursor-pointer ml-2 font-semibold">
              <input
                type="checkbox"
                checked={onlyLoanProspects}
                onChange={(e) => {
                  setOnlyLoanProspects(e.target.checked);
                  if (e.target.checked) setOnlyFreeAgents(false);
                }}
                className="accent-cyan-400"
              />
              Solo Promesas Cedibles (baja media · alto potencial)
            </label>
          </div>

          <div className="rounded-xl n3ds-panel overflow-hidden">
            <div className="overflow-x-auto max-h-[60vh]">
              <table className="w-full text-xs">
                <thead className="bg-[#05112c] text-sky-300 font-display uppercase text-[10px] border-b-2 border-[#1e40af] sticky top-0 z-10">
                  <tr>
                    <th className="py-3 pl-4 text-left">Jugador</th>
                    <th className="py-3 text-left">Club / Contrato</th>
                    <th className="py-3 text-center">Pos</th>
                    <th className="py-3 text-center">Afinidad</th>
                    <th className="py-3 text-center">OVR / POT</th>
                    <th className="py-3 text-right">Precio Est. / Cláusula</th>
                    <th className="py-3 pr-4 text-right">Negociación</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#173574]">
                  {marketPlayers.slice(0, marketLimit).map((p) => {
                    const club = career.database.teams.find((t) => t.id === p.teamId);
                    const estPrice = club ? estimateClubAskingPrice(p, club) : 0;
                    const clause = club ? getPlayerReleaseClause(p) : 0;
                    const ovr = calculatePlayerOverall(p);
                    const intel = getMaskedPlayerIntel(p, userTeam.id, career.scoutedPlayers, sym);
                    const prospect = Boolean(club && !p.loan && intel.isFullyKnown && isLoanProspect(p, club));
                    const activeScoutJob = (career.activeScouting || []).find((a) => a.playerId === p.id);

                    return (
                      <tr key={p.id} className="hover:bg-[#0e265c]/60">
                        <td className="py-2.5 pl-4">
                          <button
                            onClick={() => setSelectedPlayerModalId(p.id)}
                            className="flex items-center gap-2.5 text-left cursor-pointer"
                          >
                            <PlayerAvatar player={p} kitColor={club?.primaryColor || '#38bdf8'} size="sm" />
                            <div>
                              <div className="font-display font-bold text-white hover:text-yellow-300 flex items-center gap-1.5">
                                <span>{p.name}</span>
                                {prospect && (
                                  <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/60 text-cyan-200 text-[9px] font-bold uppercase">
                                    Promesa +{p.potential - ovr}
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-sky-300/80">
                                {p.age} años · Ojeo: {intel.knowledge}% ·{' '}
                                {intel.knowledge >= 40 ? `Sal. ${formatMoney(p.wage, sym)}` : 'Sal. ??'}
                              </div>
                            </div>
                          </button>
                        </td>
                        <td className="py-2.5">
                          {club ? (
                            <div>
                              <div className="text-white font-semibold">{club.name}</div>
                              <div className="text-[10px] text-sky-300">
                                Contrato: {p.contractYears || 2} {p.contractYears === 1 ? 'año' : 'años'}
                              </div>
                            </div>
                          ) : (
                            <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/50 text-[10px] font-bold">
                              Agente Libre
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 text-center">
                          <span className={`px-2 py-0.5 rounded font-bold border text-[10px] ${getPositionColors(p.position)}`}>
                            {p.position}
                          </span>
                        </td>
                        <td className="py-2.5 text-center">
                          <ElementBadge element={p.element} />
                        </td>
                        <td className="py-2.5 text-center">
                          <span className={`font-pixel text-[10px] ${intel.isFullyKnown ? 'text-yellow-300' : 'text-sky-300'}`}>
                            {intel.ovrLabel}
                          </span>
                          <span className="text-sky-500"> / </span>
                          <span className={`font-pixel text-[10px] ${intel.isFullyKnown ? 'text-emerald-300' : 'text-sky-400'}`}>
                            {intel.potLabel}
                          </span>
                        </td>
                        <td className="py-2.5 text-right">
                          {club ? (
                            intel.isFullyKnown ? (
                              <div>
                                <div className="font-bold text-yellow-300">~{formatMoney(estPrice, sym)}</div>
                                <div className="text-[10px] text-purple-300">Cláusula: {formatMoney(clause, sym)}</div>
                              </div>
                            ) : (
                              <div>
                                <div className="font-bold text-sky-200">{intel.valueLabel}</div>
                                <div className="text-[10px] text-sky-400/75">Ojea para datos exactos</div>
                              </div>
                            )
                          ) : (
                            <span className="font-bold text-emerald-300">0 {sym} (Solo contrato)</span>
                          )}
                        </td>
                        <td className="py-2.5 pr-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {!intel.isFullyKnown && (
                              activeScoutJob ? (
                                <span className="px-2 py-1 rounded bg-sky-500/20 border border-sky-400/60 text-sky-200 text-[10px] font-bold">
                                  Ojeando...
                                </span>
                              ) : (
                                <button
                                  onClick={() => quickScoutPlayer(p.id, 'completo')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] n3ds-btn n3ds-btn-steel cursor-pointer"
                                  title="Enviar un ojeador disponible para descubrir sus atributos y potencial"
                                >
                                  <Binoculars size={12} />
                                  Ojear
                                </button>
                              )
                            )}
                            {club && !p.loan && (
                              <button
                                onClick={() => {
                                  if (!transferWindowStatus.isOpen) {
                                    notify(
                                      `Mercado cerrado. Próxima apertura: ${transferWindowStatus.nextOpenLabel}.`,
                                      'error'
                                    );
                                    return;
                                  }
                                  setNegotiation({ mode: 'loan_in', player: p });
                                }}
                                disabled={!transferWindowStatus.isOpen}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] n3ds-btn n3ds-btn-blue disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                                title={
                                  prospect
                                    ? 'Promesa de alto potencial disponible para cesión'
                                    : 'Solicitar cesión hasta el 30 de Junio'
                                }
                              >
                                <ArrowRightLeft size={12} />
                                Cesión
                              </button>
                            )}
                            <button
                              onClick={() => {
                                if (!transferWindowStatus.isOpen) {
                                  notify(
                                    `Mercado cerrado. Próxima apertura: ${transferWindowStatus.nextOpenLabel}.`,
                                    'error'
                                  );
                                  return;
                                }
                                setNegotiation({ mode: 'buy', player: p });
                              }}
                              disabled={!transferWindowStatus.isOpen || Boolean(p.loan)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] n3ds-btn n3ds-btn-gold disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                            >
                              <Handshake size={14} />
                              {p.loan
                                ? 'Cedido'
                                : !transferWindowStatus.isOpen
                                ? 'Cerrado'
                                : club
                                ? 'Fichar'
                                : 'Contrato'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {marketPlayers.length > marketLimit && (
              <div className="p-3 bg-[#040e26] border-t border-[#1e40af] text-center">
                <button
                  onClick={() => setMarketLimit((n) => n + 60)}
                  className="px-4 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-blue cursor-pointer"
                >
                  Mostrar más jugadores ({Math.min(marketLimit, marketPlayers.length)} / {marketPlayers.length})
                </button>
              </div>
            )}
          </div>
        </>
      )}

      {/* TAB 2: SQUAD CONTRACTS, RENEWALS & ACTIVE LOANS */}
      {subTab === 'contracts' && (
        <div className="space-y-5">
          {/* Active Loans Panel (Loaned In + Loaned Out) */}
          {(loanedInPlayers.length > 0 || loanedOutPlayers.length > 0) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-xl n3ds-panel p-4 space-y-3">
                <h3 className="text-xs font-pixel uppercase text-cyan-300">
                  🔄 CEDIDOS EN TU CLUB ({loanedInPlayers.length})
                </h3>
                {loanedInPlayers.length > 0 ? (
                  loanedInPlayers.map((p) => {
                    const parent = career.database.teams.find((t) => t.id === p.loan?.fromTeamId);
                    return (
                      <div
                        key={p.id}
                        className="p-3 rounded-xl bg-[#05112c] border-2 border-cyan-500/50 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <div className="font-display font-bold text-white">
                            {p.name} <span className="text-yellow-300">OVR {calculatePlayerOverall(p)}</span>
                          </div>
                          <div className="text-[11px] text-cyan-200">
                            Desde {parent?.name} · {p.loan?.wageSharePercent}% salario · Fin: 30 Jun
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {p.loan?.optionToBuy && (
                            <button
                              onClick={() => exerciseLoanBuyOption(p.id)}
                              className="px-2.5 py-1.5 rounded-lg text-[10px] n3ds-btn n3ds-btn-gold cursor-pointer"
                            >
                              Comprar ({formatMoney(p.loan.optionToBuy, sym)})
                            </button>
                          )}
                          <button
                            onClick={() => terminateLoan(p.id)}
                            className="px-2.5 py-1.5 rounded-lg text-[10px] n3ds-btn n3ds-btn-steel cursor-pointer"
                          >
                            Devolver
                          </button>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <p className="text-xs text-sky-300/70">No tienes jugadores cedidos en plantilla.</p>
                )}
              </div>

              <div className="rounded-xl n3ds-panel p-4 space-y-3">
                <h3 className="text-xs font-pixel uppercase text-yellow-300">
                  ✈️ TUS JUGADORES CEDIDOS FUERA ({loanedOutPlayers.length})
                </h3>
                {loanedOutPlayers.length > 0 ? (
                  loanedOutPlayers.map((p) => {
                    const dest = career.database.teams.find((t) => t.id === p.loan?.toTeamId);
                    const curOvr = calculatePlayerOverall(p);
                    const growth = p.loan?.startOvr ? curOvr - p.loan.startOvr : 0;
                    return (
                      <div
                        key={p.id}
                        className="p-3 rounded-xl bg-[#05112c] border-2 border-yellow-400/50 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <div className="font-display font-bold text-white flex items-center gap-1.5">
                            <span>{p.name}</span>
                            <span className="text-yellow-300">
                              OVR {curOvr} / POT {p.potential}
                            </span>
                            {growth > 0 && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/60 text-emerald-300 text-[10px] font-black">
                                +{growth} OVR
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-sky-200">
                            En {dest?.name} · {p.seasonStats.matches} PJ / {p.seasonStats.goals} G / {p.seasonStats.assists} A · Vuelve 30 Jun
                          </div>
                        </div>
                        <button
                          onClick={() => terminateLoan(p.id)}
                          className="px-3 py-1.5 rounded-lg text-[10px] n3ds-btn n3ds-btn-blue cursor-pointer"
                        >
                          Repescar
                        </button>
                      </div>
                    );
                  })
                ) : (
                  <p className="text-xs text-sky-300/70">No has cedido jugadores a otros clubes.</p>
                )}
              </div>
            </div>
          )}

          <div className="rounded-xl n3ds-panel overflow-hidden">
          <div className="px-5 py-3 n3ds-header-bar flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-display font-black uppercase text-white">
              Contratos de la Plantilla ({ownPlayers.length} jugadores)
            </span>
            <span className="text-xs font-bold text-yellow-300">
              Masa Salarial Total: {formatMoney(totalWeeklyWages, sym)} / semana
            </span>
          </div>
          <div className="overflow-x-auto max-h-[62vh]">
            <table className="w-full text-xs">
              <thead className="bg-[#05112c] text-sky-300 font-display uppercase text-[10px] border-b border-[#1e40af] sticky top-0">
                <tr>
                  <th className="py-3 pl-4 text-left">Jugador</th>
                  <th className="py-3 text-center">OVR</th>
                  <th className="py-3 text-center">Rol Contratado</th>
                  <th className="py-3 text-right">Salario / Sem</th>
                  <th className="py-3 text-right">Cláusula</th>
                  <th className="py-3 text-center">Años Restantes</th>
                  <th className="py-3 pr-4 text-right">Renovación</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#173574]">
                {ownPlayers.map((p) => {
                  const years = p.contractYears || 0;
                  const expiring = years <= 1;
                  return (
                    <tr key={p.id} className={expiring ? 'bg-amber-500/10' : 'hover:bg-[#0e265c]/50'}>
                      <td className="py-2.5 pl-4">
                        <button
                          onClick={() => setSelectedPlayerModalId(p.id)}
                          className="flex items-center gap-2.5 text-left cursor-pointer"
                        >
                          <PlayerAvatar player={p} kitColor={userTeam.primaryColor} size="sm" />
                          <div>
                            <div className="font-display font-bold text-white">{p.name}</div>
                            <div className="text-[10px] text-sky-300">
                              {p.position} · Moral {p.morale}%
                            </div>
                          </div>
                        </button>
                      </td>
                      <td className="py-2.5 text-center font-pixel text-xs text-yellow-300">
                        {calculatePlayerOverall(p)}
                      </td>
                      <td className="py-2.5 text-center">
                        <span className="px-2 py-0.5 rounded bg-[#040d22] border border-sky-400/50 text-sky-200 font-bold text-[10px]">
                          {getDefaultSquadRole(p)}
                        </span>
                      </td>
                      <td className="py-2.5 text-right font-mono font-bold text-yellow-200">
                        {formatMoney(p.wage, sym)}
                      </td>
                      <td className="py-2.5 text-right font-mono text-purple-300">
                        {formatMoney(getPlayerReleaseClause(p), sym)}
                      </td>
                      <td className="py-2.5 text-center">
                        <span
                          className={`px-2.5 py-0.5 rounded font-pixel text-[9px] border ${
                            expiring
                              ? 'bg-rose-500/25 text-rose-200 border-rose-400'
                              : 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50'
                          }`}
                        >
                          {years} {years === 1 ? 'AÑO' : 'AÑOS'}
                        </span>
                      </td>
                      <td className="py-2.5 pr-4 text-right">
                        {p.loan ? (
                          <span className="px-2.5 py-1 rounded bg-cyan-500/20 border border-cyan-400/60 text-cyan-200 font-bold text-[10px]">
                            Cedido hasta 30 Jun
                          </span>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              onClick={() => setNegotiation({ mode: 'renew', player: p })}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] n3ds-btn n3ds-btn-blue cursor-pointer"
                            >
                              <FileSignature size={13} />
                              Renovar
                            </button>
                            <button
                              onClick={() => setTerminateTarget(p)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] n3ds-btn bg-gradient-to-b from-rose-500 to-red-700 border-rose-200 text-white cursor-pointer"
                              title="Rescindir contrato pagando indemnización"
                            >
                              <UserMinus size={12} />
                              Rescindir
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </div>
        </div>
      )}

      {/* TAB 3: SELL WITH RIVAL OFFERS & NEGOTIATION */}
      {subTab === 'sell' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 rounded-xl n3ds-panel overflow-hidden">
            <table className="w-full text-xs">
              <thead className="bg-[#05112c] text-sky-300 font-display uppercase text-[10px] border-b border-[#1e40af]">
                <tr>
                  <th className="py-3 pl-4 text-left">Jugador</th>
                  <th className="py-3 text-center">Pos</th>
                  <th className="py-3 text-center">OVR</th>
                  <th className="py-3 text-right">Valor</th>
                  <th className="py-3 pr-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#173574]">
                {ownPlayers.map((p) => (
                  <tr
                    key={p.id}
                    className={sellTargetId === p.id ? 'bg-blue-600/25' : 'hover:bg-[#0e265c]/50'}
                  >
                    <td className="py-2.5 pl-4 font-display font-bold text-white">{p.name}</td>
                    <td className="py-2.5 text-center">
                      <span className={`px-2 py-0.5 rounded font-bold border text-[10px] ${getPositionColors(p.position)}`}>
                        {p.position}
                      </span>
                    </td>
                    <td className="py-2.5 text-center font-pixel text-xs text-yellow-300">
                      {calculatePlayerOverall(p)}
                    </td>
                    <td className="py-2.5 text-right font-bold text-emerald-300">{formatMoney(p.value, sym)}</td>
                    <td className="py-2.5 pr-4 text-right space-x-1.5">
                      <button
                        onClick={() => setSellTargetId(p.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] n3ds-btn n3ds-btn-gold cursor-pointer"
                      >
                        <Handshake size={12} /> Ofertas
                      </button>
                      {!p.loan && (
                        <button
                          onClick={() => setTerminateTarget(p)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] n3ds-btn bg-gradient-to-b from-rose-500 to-red-700 border-rose-200 text-white cursor-pointer"
                          title="Rescindir contrato (con indemnización y penalización)"
                        >
                          <UserMinus size={12} /> Rescindir
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="lg:col-span-5 rounded-xl n3ds-panel p-5 space-y-4">
            <h3 className="text-sm font-display font-black uppercase text-yellow-300">
              Ofertas de Clubes Rivales
            </h3>
            {sellTargetPlayer ? (
              <div className="space-y-3">
                <p className="text-xs text-sky-200">
                  Clubes interesados en <strong className="text-white">{sellTargetPlayer.name}</strong>:
                </p>
                {aiOffersForTarget.length > 0 ? (
                  aiOffersForTarget.map((o) => (
                    <div
                      key={o.buyerTeam.id}
                      className="p-3.5 rounded-xl bg-[#05112c] border-2 border-[#2563eb] flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-sm font-display font-bold text-white">{o.buyerTeam.name}</div>
                        <div className="text-xs font-bold text-emerald-300">
                          Oferta inicial: {formatMoney(o.initialOffer, sym)}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          disabled={!transferWindowStatus.isOpen || Boolean(sellTargetPlayer.loan)}
                          onClick={() => {
                            if (!transferWindowStatus.isOpen) {
                              notify(
                                `Mercado cerrado. Próxima apertura: ${transferWindowStatus.nextOpenLabel}.`,
                                'error'
                              );
                              return;
                            }
                            const loanFee = Math.max(1500, Math.round((sellTargetPlayer.value * 0.12) / 500) * 500);
                            completeLoanOut(
                              sellTargetPlayer.id,
                              o.buyerTeam.id,
                              loanFee,
                              75,
                              Math.round((sellTargetPlayer.value * 1.15) / 1000) * 1000
                            );
                            setSellTargetId(null);
                          }}
                          className="px-3 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-blue disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                          title="Ceder hasta el 30 de Junio"
                        >
                          Ceder
                        </button>
                        <button
                          disabled={!transferWindowStatus.isOpen || Boolean(sellTargetPlayer.loan)}
                          onClick={() => {
                            if (!transferWindowStatus.isOpen) {
                              notify(
                                `Mercado cerrado. Próxima apertura: ${transferWindowStatus.nextOpenLabel}.`,
                                'error'
                              );
                              return;
                            }
                            setNegotiation({
                              mode: 'sell',
                              player: sellTargetPlayer,
                              sellBuyerTeam: o.buyerTeam,
                              initialSellOffer: o.initialOffer,
                              maxSellWilling: o.maxWilling,
                            });
                          }}
                          className="px-3.5 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-gold disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                        >
                          {transferWindowStatus.isOpen ? 'Negociar Venta' : 'Cerrado'}
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-sky-300/70">Ningún club tiene presupuesto ahora mismo para ficharlo.</p>
                )}
              </div>
            ) : (
              <p className="text-xs text-sky-300/80">
                Pulsa <strong>Ofertas</strong> en cualquier jugador de tu plantilla para recibir propuestas de equipos rivales y negociar el precio de traspaso.
              </p>
            )}
          </div>
        </div>
      )}

      {/* TAB: INCOMING OFFERS FROM AI CLUBS */}
      {subTab === 'offers' && (
        <div className="space-y-4">
          {pendingIncomingOffers.length > 0 ? (
            pendingIncomingOffers.map((off) => {
              const buyer = career.database.teams.find((t) => t.id === off.buyerTeamId);
              const player = career.database.players.find((p) => p.id === off.playerId);
              if (!buyer || !player) return null;

              return (
                <div
                  key={off.id}
                  className="rounded-xl n3ds-panel-gold p-5 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-4 flex-1 min-w-[260px]">
                    <div className="flex items-center gap-2">
                      <TeamBadge team={buyer} size="md" />
                      <PlayerAvatar player={player} kitColor={userTeam.primaryColor} size="md" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`font-pixel text-[9px] px-2 py-0.5 rounded uppercase ${
                            off.offerType === 'loan'
                              ? 'bg-cyan-400 text-slate-950'
                              : 'bg-yellow-300 text-slate-950'
                          }`}
                        >
                          {off.offerType === 'loan' ? `SOLICITUD CESIÓN · ${off.neededPosition}` : `OFERTA TRASPASO · ${off.neededPosition}`}
                        </span>
                        <span className="text-[11px] font-bold text-sky-300">
                          Expira: {formatShortDate(off.expiresDate)}
                        </span>
                      </div>
                      <h3 className="text-base font-display font-black uppercase text-white mt-1">
                        {off.offerType === 'loan' ? (
                          <>
                            {buyer.name} pide cedido a {player.name} (Cuota{' '}
                            <span className="text-cyan-300">{formatMoney(off.offeredFee, sym)}</span> ·{' '}
                            {off.wageSharePercent ?? 70}% salario)
                          </>
                        ) : (
                          <>
                            {buyer.name} ofrece{' '}
                            <span className="text-yellow-300">{formatMoney(off.offeredFee, sym)}</span> por{' '}
                            {player.name}
                          </>
                        )}
                      </h3>
                      <p className="text-xs text-sky-100/85 mt-1">{off.reason}</p>
                      <p className="text-[11px] text-sky-300 mt-1">
                        Valor de mercado: {formatMoney(player.value, sym)} · Contrato restante:{' '}
                        {player.contractYears || 0} años
                        {off.offerType === 'loan' && off.optionToBuy && (
                          <span className="ml-2 text-purple-300">
                            · Opción compra: {formatMoney(off.optionToBuy, sym)}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {off.offerType === 'loan' ? (
                      <button
                        onClick={() =>
                          completeLoanOut(
                            player.id,
                            buyer.id,
                            off.offeredFee,
                            off.wageSharePercent ?? 70,
                            off.optionToBuy
                          )
                        }
                        className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-green cursor-pointer"
                      >
                        <CheckCircle2 size={14} /> Aceptar Cesión
                      </button>
                    ) : (
                      <>
                        <button
                          onClick={() =>
                            setNegotiation({
                              mode: 'sell',
                              player,
                              sellBuyerTeam: buyer,
                              initialSellOffer: off.offeredFee,
                              maxSellWilling: off.maxWillingFee,
                            })
                          }
                          className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-gold cursor-pointer"
                        >
                          <Handshake size={14} /> Negociar / Subir Precio
                        </button>
                        <button
                          onClick={() => completeNegotiatedSale(player.id, buyer.id, off.offeredFee)}
                          className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-green cursor-pointer"
                        >
                          <CheckCircle2 size={14} /> Aceptar
                        </button>
                      </>
                    )}
                    <button
                      onClick={() => rejectIncomingOffer(off.id)}
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs n3ds-btn bg-gradient-to-b from-rose-500 to-red-700 border-rose-200 text-white cursor-pointer"
                    >
                      <XCircle size={14} /> Rechazar
                    </button>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="rounded-xl n3ds-panel p-10 text-center space-y-3">
              <Inbox size={36} className="mx-auto text-sky-400" />
              <div className="text-base font-display font-black uppercase text-white">
                No tienes ofertas entrantes pendientes
              </div>
              <p className="text-xs text-sky-200/80 max-w-lg mx-auto">
                Durante las ventanas de mercado (<strong>1 Jul – 31 Ago</strong> y <strong>1 Ene – 31 Ene</strong>), los clubes rivales analizarán las posiciones que necesitan mejorar y te enviarán ofertas reales por tus jugadores conforme avance el calendario.
              </p>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: TRANSFER HISTORY / LIVE MARKET FEED */}
      {subTab === 'history' && (
        <div className="rounded-xl n3ds-panel p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-display font-black uppercase text-yellow-300">
              Actividad del Mercado Vivo
            </h3>
            <div className="flex gap-1.5">
              {(
                [
                  { id: 'all', label: 'Todos los Traspasos' },
                  { id: 'user', label: 'Mi Club' },
                  { id: 'ai', label: 'Entre Otros Clubes (IA)' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  onClick={() => setHistoryFilter(f.id)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] n3ds-btn cursor-pointer ${
                    historyFilter === f.id ? 'n3ds-btn-gold' : 'n3ds-btn-steel'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            {career.transferHistory
              .filter((tr) => {
                if (historyFilter === 'user') return !tr.isAiTransfer;
                if (historyFilter === 'ai') return Boolean(tr.isAiTransfer);
                return true;
              })
              .map((tr) => {
                const fromT = career.database.teams.find((t) => t.id === tr.fromTeamId);
                const toT = career.database.teams.find((t) => t.id === tr.toTeamId);
                return (
                  <div
                    key={tr.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-xl bg-[#05112c] border border-[#1e40af] text-xs"
                  >
                    <div className="flex items-center gap-3">
                      <ArrowRightLeft
                        size={15}
                        className={tr.isAiTransfer ? 'text-purple-400' : 'text-yellow-300'}
                      />
                      <div>
                        <span className="font-display font-bold text-white">{tr.playerName}</span>
                        <span className="text-sky-300 ml-2">
                          {fromT ? fromT.name : 'Agente Libre'} → {toT ? toT.name : 'Agente Libre'}
                        </span>
                        {tr.isLoan && (
                          <span className="ml-2 px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/50 text-cyan-200 text-[9px] font-bold uppercase">
                            Cesión
                          </span>
                        )}
                        {tr.isAiTransfer && (
                          <span className="ml-2 px-1.5 py-0.5 rounded bg-purple-500/20 border border-purple-400/40 text-purple-200 text-[9px] font-bold uppercase">
                            Mercado
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-yellow-300">
                        {tr.fee > 0 ? formatMoney(tr.fee, sym) : 'Libre / Intercambio'}
                      </div>
                      <div className="text-[10px] text-sky-400/70">{tr.dateLabel}</div>
                    </div>
                  </div>
                );
              })}
            {career.transferHistory.length === 0 && (
              <p className="text-xs text-sky-300/80">
                Todavía no se han producido traspasos. Avanza días durante el mercado para ver a los clubes moverse.
              </p>
            )}
          </div>
        </div>
      )}

      {/* ACTIVE NEGOTIATION MODAL */}
      {negotiation && (
        <NegotiationModal
          mode={negotiation.mode}
          player={negotiation.player}
          sellBuyerTeam={negotiation.sellBuyerTeam}
          initialSellOffer={negotiation.initialSellOffer}
          maxSellWilling={negotiation.maxSellWilling}
          onClose={() => {
            setNegotiation(null);
            setSellTargetId(null);
          }}
        />
      )}

      {/* CONTRACT TERMINATION MODAL */}
      <TerminateContractModal
        player={terminateTarget}
        onClose={() => setTerminateTarget(null)}
        onConfirmed={() => setSellTargetId(null)}
      />
    </div>
  );
};
