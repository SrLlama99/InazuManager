import { CareerState, IncomingOffer, Player, Position, Team } from '../types/game';
import { autoPickLineup, calculatePlayerOverall, clamp, generateId } from './utils';
import { isLoanProspect } from './negotiationEngine';
import {
  addDays,
  CAREER_START_DATE,
  checkPlayerTransferEligibility,
  formatShortDate,
  getSeasonStartYearFromDate,
  getTransferWindowKey,
  getTransferWindowStatus,
  toIsoDate,
} from './calendarEngine';

interface PositionalNeed {
  position: Position;
  priority: number; // higher = more urgent
  currentBestOvr: number;
  count: number;
}

const MIN_POSITION_COUNTS: Record<Position, number> = {
  PR: 2,
  DF: 4,
  MC: 4,
  DL: 3,
};

const POSITION_NAMES_ES: Record<Position, string> = {
  PR: 'la portería (PR)',
  DF: 'la defensa (DF)',
  MC: 'el centro del campo (MC)',
  DL: 'la delantera (DL)',
};

export function analyzeTeamNeeds(team: Team, players: Player[]): PositionalNeed[] {
  const squad = players.filter((p) => p.teamId === team.id);
  const avgTeamOvr = squad.length
    ? squad.reduce((s, p) => s + calculatePlayerOverall(p), 0) / squad.length
    : 74;

  const positions: Position[] = ['PR', 'DF', 'MC', 'DL'];
  const needs: PositionalNeed[] = positions.map((pos) => {
    const posPlayers = squad
      .filter((p) => p.position === pos)
      .sort((a, b) => calculatePlayerOverall(b) - calculatePlayerOverall(a));
    const count = posPlayers.length;
    const starterSample = pos === 'PR' ? 1 : pos === 'DL' ? 2 : 3;
    const topSlice = posPlayers.slice(0, starterSample);
    const currentBestOvr = topSlice.length
      ? Math.round(topSlice.reduce((s, p) => s + calculatePlayerOverall(p), 0) / topSlice.length)
      : 55;

    let priority = 0;
    // Shortage penalty
    if (count < MIN_POSITION_COUNTS[pos]) {
      priority += (MIN_POSITION_COUNTS[pos] - count) * 18;
    }
    // Quality gap vs rest of squad
    const gap = avgTeamOvr - currentBestOvr;
    if (gap > -1) {
      priority += (gap + 4) * 2.5;
    }
    // Add slight randomness so different clubs pursue varied profiles
    priority += Math.random() * 6;

    return { position: pos, priority, currentBestOvr, count };
  });

  return needs.sort((a, b) => b.priority - a.priority);
}

export interface MarketTickSummary {
  aiTransfersCount: number;
  newUserOffer?: IncomingOffer;
  headline?: string;
}

/**
 * Runs living transfer market AI during open Summer / Winter windows (and intensely on Deadline Day):
 * 1) Expires outdated pending offers (or closes all pending offers when window closes)
 * 2) AI clubs sign free agents or negotiate transfers between each other based on positional needs
 * 3) AI clubs send targeted transfer offers for USER players in positions they need to upgrade
 */
export function runLivingTransferMarketTick(career: CareerState): MarketTickSummary {
  const curDate = career.currentDate || CAREER_START_DATE;
  const winStatus = getTransferWindowStatus(curDate, career.deadlineHour, career.database.rules);
  const sym = career.database.rules.currencySymbol;
  const dateLabel = formatShortDate(curDate, career.deadlineHour);

  if (!career.incomingOffers) {
    career.incomingOffers = [];
  }

  // 1) Expire pending offers if past expiresDate OR if window is closed
  for (const offer of career.incomingOffers) {
    if (offer.status === 'pending') {
      if (!winStatus.isOpen || curDate > offer.expiresDate) {
        offer.status = 'expired';
      }
    }
  }

  if (!winStatus.isOpen) {
    return { aiTransfersCount: 0 };
  }

  // Activity probabilities: higher on Deadline Day (hourly) and moderate per normal open day
  const isDeadline = winStatus.isDeadlineDay;
  const aiTransferChance = isDeadline ? 0.24 : 0.28;
  const userOfferChance = isDeadline ? 0.14 : 0.13;

  let aiTransfersCount = 0;
  let newUserOffer: IncomingOffer | undefined;
  let headline: string | undefined;

  const aiTeams = career.database.teams.filter((t) => t.id !== career.userTeamId);
  if (aiTeams.length === 0) return { aiTransfersCount: 0 };

  // 2) AI <-> AI (or AI <- Free Agent) transfer
  if (Math.random() < aiTransferChance) {
    // Pick a random AI buyer with decent budget
    const solventBuyers = aiTeams.filter((t) => t.budget >= 25000);
    if (solventBuyers.length > 0) {
      const buyer = solventBuyers[Math.floor(Math.random() * solventBuyers.length)];
      const needs = analyzeTeamNeeds(buyer, career.database.players);
      const topNeed = needs[0];

      // Find candidates in that exact position that improve the club (free agents or from AI clubs with >12 players)
      const candidates = career.database.players
        .filter((p) => {
          if (p.position !== topNeed.position) return false;
          if (p.teamId === buyer.id || p.teamId === career.userTeamId) return false;
          if (p.loan) return false; // already on loan
          if (!checkPlayerTransferEligibility(p, curDate).allowed) return false;
          const ovr = calculatePlayerOverall(p);
          if (ovr < topNeed.currentBestOvr - 1) return false;
          if (p.teamId) {
            const sellerSquadCount = career.database.players.filter((pl) => pl.teamId === p.teamId).length;
            if (sellerSquadCount <= 12) return false;
          }
          const estLoanCost = Math.round(p.value * 0.14);
          return buyer.budget >= estLoanCost;
        })
        .sort((a, b) => {
          const aScore = calculatePlayerOverall(a) + (a.teamId === null ? 4 : 0);
          const bScore = calculatePlayerOverall(b) + (b.teamId === null ? 4 : 0);
          return bScore - aScore;
        });

      const target = candidates[Math.floor(Math.random() * Math.min(3, candidates.length))];
      if (target) {
        const sellerId = target.teamId;
        const seller = sellerId ? career.database.teams.find((t) => t.id === sellerId) : null;
        // Loans are specifically targeted at low-OVR, high-potential prospects!
        const prospectForLoan = Boolean(seller && !target.loan && isLoanProspect(target, seller));
        const preferLoan = prospectForLoan && (buyer.budget < target.value * 1.1 || Math.random() < 0.65);

        if (preferLoan && seller) {
          const loanFee = Math.max(1000, Math.round((target.value * 0.06) / 500) * 500);
          if (buyer.budget >= loanFee) {
            const seasonEndYear = getSeasonStartYearFromDate(curDate) + 1;
            const endDate = toIsoDate(seasonEndYear, 6, 30);

            buyer.budget -= loanFee;
            seller.budget += loanFee;
            seller.lineup = seller.lineup.filter((id) => id !== target.id);
            seller.bench = seller.bench.filter((id) => id !== target.id);
            const refilledSeller = autoPickLineup(seller, career.database);
            seller.lineup = refilledSeller.lineup;
            seller.bench = refilledSeller.bench;

            const startOvr = calculatePlayerOverall(target);
            target.teamId = buyer.id;
            target.lastTransferWindowKey = getTransferWindowKey(curDate);
            target.lastTransferSeasonYear = getSeasonStartYearFromDate(curDate);
            target.loan = {
              fromTeamId: seller.id,
              toTeamId: buyer.id,
              endDate,
              wageSharePercent: 60,
              loanFee,
              startOvr,
            };

            const refilledBuyer = autoPickLineup(buyer, career.database);
            buyer.lineup = refilledBuyer.lineup;
            buyer.bench = refilledBuyer.bench;

            career.transferHistory.unshift({
              id: generateId('tr'),
              dateLabel,
              playerId: target.id,
              playerName: target.name,
              fromTeamId: seller.id,
              toTeamId: buyer.id,
              fee: loanFee,
              isAiTransfer: true,
              isLoan: true,
            });

            aiTransfersCount += 1;
            // Recorded in transferHistory (shown in Noticias Fútbol Frontier), NOT in InaLink inbox.
          }
        } else {
          const fee = seller
            ? Math.round((target.value * (0.95 + Math.random() * 0.3)) / 1000) * 1000
            : 0;
          const signingBonus = seller ? 0 : Math.round((target.value * 0.12) / 500) * 500;
          const totalCost = fee + signingBonus;

          if (buyer.budget >= totalCost) {
            buyer.budget -= totalCost;
            if (seller) {
              seller.budget += fee;
              seller.lineup = seller.lineup.filter((id) => id !== target.id);
              seller.bench = seller.bench.filter((id) => id !== target.id);
              const refilledSeller = autoPickLineup(seller, career.database);
              seller.lineup = refilledSeller.lineup;
              seller.bench = refilledSeller.bench;
            }

            target.teamId = buyer.id;
            target.loan = null;
            target.lastTransferWindowKey = getTransferWindowKey(curDate);
            target.lastTransferSeasonYear = getSeasonStartYearFromDate(curDate);
            target.contractYears = 2 + Math.floor(Math.random() * 3);
            target.wage = Math.max(500, Math.round((target.value * 0.038) / 50) * 50);
            target.releaseClause = Math.round(target.value * 1.65);
            target.squadRole = calculatePlayerOverall(target) >= 83 ? 'Estrella' : 'Titular';
            target.morale = clamp(target.morale + 8, 60, 100);

            const refilledBuyer = autoPickLineup(buyer, career.database);
            buyer.lineup = refilledBuyer.lineup;
            buyer.bench = refilledBuyer.bench;

            career.transferHistory.unshift({
              id: generateId('tr'),
              dateLabel,
              playerId: target.id,
              playerName: target.name,
              fromTeamId: sellerId,
              toTeamId: buyer.id,
              fee,
              isAiTransfer: true,
            });

            aiTransfersCount += 1;
            // Recorded in transferHistory (shown in Noticias Fútbol Frontier), NOT in InaLink inbox.
          }
        }
      }
    }
  }

  // 3) AI Club sends a targeted offer for a USER player in a position they need to improve!
  const activePendingCount = career.incomingOffers.filter((o) => o.status === 'pending').length;
  const userSquad = career.database.players.filter((p) => p.teamId === career.userTeamId);

  if (activePendingCount < 3 && userSquad.length > 11 && Math.random() < userOfferChance) {
    const richBuyers = aiTeams.filter((t) => t.budget >= 40000);
    if (richBuyers.length > 0) {
      const buyer = richBuyers[Math.floor(Math.random() * richBuyers.length)];
      const needs = analyzeTeamNeeds(buyer, career.database.players);
      const topTwoNeeds = needs.slice(0, 2);

      // Find a user player matching one of the AI club's top 2 positional needs!
      const userTeamObj = career.database.teams.find((t) => t.id === career.userTeamId);
      const targets = userSquad
        .filter((p) => {
          if (p.loan) return false;
          if (!checkPlayerTransferEligibility(p, curDate).allowed) return false;
          const matchingNeed = topTwoNeeds.find((n) => n.position === p.position);
          if (!matchingNeed) return false;
          const dup = career.incomingOffers?.some(
            (o) => o.status === 'pending' && o.playerId === p.id && o.buyerTeamId === buyer.id
          );
          if (dup) return false;
          const ovr = calculatePlayerOverall(p);
          const prospect = isLoanProspect(p, userTeamObj);
          const canBuy = buyer.budget >= p.value * 0.85 && ovr >= matchingNeed.currentBestOvr - 2;
          const canLoan = prospect && buyer.budget >= p.value * 0.08;
          return canBuy || canLoan;
        })
        .sort((a, b) => {
          const aProsp = isLoanProspect(a, userTeamObj) ? 6 : 0;
          const bProsp = isLoanProspect(b, userTeamObj) ? 6 : 0;
          return calculatePlayerOverall(b) + bProsp - (calculatePlayerOverall(a) + aProsp);
        });

      const chosen = targets[Math.floor(Math.random() * Math.min(4, targets.length))];
      if (chosen) {
        const chosenOvr = calculatePlayerOverall(chosen);
        const chosenIsProspect = isLoanProspect(chosen, userTeamObj);
        const canAffordBuy = buyer.budget >= chosen.value * 0.85;
        // Only send loan offers for genuine low-OVR / high-potential prospects! Established stars get transfer bids.
        const sendLoanOffer = chosenIsProspect && (!canAffordBuy || Math.random() < 0.72);

        const expiresDate = isDeadline ? curDate : addDays(curDate, 5);

        if (sendLoanOffer) {
          const loanFee = Math.min(
            buyer.budget,
            Math.max(1000, Math.round((chosen.value * (0.05 + Math.random() * 0.05)) / 500) * 500)
          );
          const wageSharePercent = 50 + Math.floor(Math.random() * 6) * 10; // 50..100%
          const reason = `${buyer.name} quiere dar minutos en ${POSITION_NAMES_ES[chosen.position]} a tu promesa ${chosen.name} (OVR ${chosenOvr} / POT ${chosen.potential}) para acelerar su desarrollo esta temporada.`;

          const offer: IncomingOffer = {
            id: generateId('off'),
            offerType: 'loan',
            createdDate: curDate,
            expiresDate,
            buyerTeamId: buyer.id,
            playerId: chosen.id,
            offeredFee: loanFee,
            maxWillingFee: Math.round(loanFee * 1.4),
            wageSharePercent,
            neededPosition: chosen.position,
            reason,
            status: 'pending',
          };

          career.incomingOffers.unshift(offer);
          newUserOffer = offer;

          career.inbox.unshift({
            id: generateId('msg'),
            dateLabel,
            sender: `Directiva de ${buyer.name}`,
            subject: `🔄 Cesión para promesa · ${chosen.name} (OVR ${chosenOvr} → POT ${chosen.potential})`,
            body: `${reason} Ofrecen ${loanFee.toLocaleString('es-ES')} ${sym} de cuota y cubrir el ${wageSharePercent}% de su salario (sin opción de compra, regresa el 30 de junio). Responde en Fichajes → Ofertas Recibidas antes del ${formatShortDate(expiresDate)}.`,
            category: 'Fichajes',
            read: false,
          });

          headline = `🔄 ¡${buyer.name} pide cedida a tu promesa ${chosen.name}!`;
        } else if (canAffordBuy) {
          const offerMult = isDeadline ? 0.96 + Math.random() * 0.22 : 0.85 + Math.random() * 0.22;
          const offeredFee = Math.min(
            buyer.budget,
            Math.max(5000, Math.round((chosen.value * offerMult) / 1000) * 1000)
          );
          const maxWillingFee = Math.min(
            buyer.budget,
            Math.max(offeredFee, Math.round((chosen.value * (1.14 + Math.random() * 0.16)) / 1000) * 1000)
          );
          const reason = `${buyer.name} busca reforzar ${POSITION_NAMES_ES[chosen.position]} y considera a ${chosen.name} (OVR ${calculatePlayerOverall(chosen)}) su objetivo prioritario.`;

          const offer: IncomingOffer = {
            id: generateId('off'),
            offerType: 'transfer',
            createdDate: curDate,
            expiresDate,
            buyerTeamId: buyer.id,
            playerId: chosen.id,
            offeredFee,
            maxWillingFee,
            neededPosition: chosen.position,
            reason,
            status: 'pending',
          };

          career.incomingOffers.unshift(offer);
          newUserOffer = offer;

          career.inbox.unshift({
            id: generateId('msg'),
            dateLabel,
            sender: `Directiva de ${buyer.name}`,
            subject: `📩 Oferta formal por ${chosen.name}: ${offeredFee.toLocaleString('es-ES')} ${sym}`,
            body: `${reason} Nos presentan una propuesta oficial de ${offeredFee.toLocaleString('es-ES')} ${sym}. Ve a Fichajes → Ofertas Recibidas para aceptar, contraofertar o rechazar antes del ${formatShortDate(expiresDate)}.`,
            category: 'Fichajes',
            read: false,
          });

          headline = `📩 ¡Oferta de ${buyer.name} por ${chosen.name} (${offeredFee.toLocaleString('es-ES')} ${sym})!`;
        }
      }
    }
  }

  return { aiTransfersCount, newUserOffer, headline };
}
