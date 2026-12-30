import { GameDatabase, Player, SquadRole, Team } from '../types/game';
import { calculatePlayerOverall } from './utils';
import { checkPlayerTransferEligibility } from './calendarEngine';

export interface ClubOffer {
  fee: number;
  swapPlayerId: string | null;
  sellOnPercent: number; // 0, 5, 10, 15, 20
}

export interface ClubNegotiationResponse {
  status: 'accepted' | 'counter' | 'rejected';
  message: string;
  counterFee?: number;
  patienceDelta: number;
}

export interface ContractOffer {
  wage: number;
  contractYears: number; // 1..5
  squadRole: SquadRole;
  signingBonus: number;
  releaseClause: number;
}

export interface PlayerNegotiationResponse {
  status: 'accepted' | 'counter' | 'rejected';
  message: string;
  counterOffer?: Partial<ContractOffer>;
  patienceDelta: number;
}

export interface LoanOffer {
  loanFee: number;
  wageSharePercent: number; // 0..100
  optionToBuy: number | null;
}

export interface LoanNegotiationResponse {
  status: 'accepted' | 'counter' | 'rejected';
  message: string;
  counterLoanFee?: number;
  counterWageShare?: number;
  counterOptionToBuy?: number | null;
  patienceDelta: number;
}

const ROLE_WEIGHT: Record<SquadRole, number> = {
  Estrella: 4,
  Titular: 3,
  Rotación: 2,
  Promesa: 1,
};

export function getPlayerReleaseClause(player: Player): number {
  if (player.releaseClause && player.releaseClause > 0) return player.releaseClause;
  return Math.round(player.value * 1.65);
}

export function getDefaultSquadRole(player: Player): SquadRole {
  if (player.squadRole) return player.squadRole;
  const ovr = calculatePlayerOverall(player);
  if (ovr >= 84) return 'Estrella';
  if (ovr >= 76) return 'Titular';
  if (ovr >= 72) return 'Rotación';
  return 'Promesa';
}

export function estimateClubAskingPrice(player: Player, seller: Team): number {
  const ovr = calculatePlayerOverall(player);
  const isStarter = seller.lineup.includes(player.id);
  const yearsLeft = Math.max(1, player.contractYears || 2);
  const contractMult = yearsLeft >= 3 ? 1.18 : yearsLeft === 2 ? 1.05 : 0.85;
  const starterMult = isStarter ? 1.15 : 0.92;
  const starMult = ovr >= 85 ? 1.2 : 1.0;
  return Math.round((player.value * contractMult * starterMult * starMult) / 500) * 500;
}

export function evaluateClubOffer(
  player: Player,
  seller: Team,
  buyer: Team,
  offer: ClubOffer,
  db: GameDatabase,
  currentPatience: number,
  currentDate?: string
): ClubNegotiationResponse {
  if (currentDate) {
    const elig = checkPlayerTransferEligibility(player, currentDate);
    if (!elig.allowed) {
      return {
        status: 'rejected',
        message: `${seller.name} rechaza el traspaso de ${player.name}: ${elig.reason}`,
        patienceDelta: -100,
      };
    }
  }

  const sellerSquadCount = db.players.filter((p) => p.teamId === seller.id).length;
  if (sellerSquadCount <= 11 && !offer.swapPlayerId) {
    return {
      status: 'rejected',
      message: `${seller.name} solo tiene 11 jugadores en plantilla y no puede vender sin recibir un jugador a cambio.`,
      patienceDelta: -100,
    };
  }

  const asking = estimateClubAskingPrice(player, seller);
  const swapPlayer = offer.swapPlayerId ? db.players.find((p) => p.id === offer.swapPlayerId) : null;
  const swapCredit = swapPlayer ? Math.round(swapPlayer.value * 0.82) : 0;
  const sellOnCredit = Math.round(asking * (offer.sellOnPercent * 0.006));
  const totalValue = offer.fee + swapCredit + sellOnCredit;

  const ratio = totalValue / Math.max(1, asking);

  if (ratio >= 0.98) {
    return {
      status: 'accepted',
      message: `¡${seller.name} acepta tu propuesta por ${player.name}! Ya tienes permiso para negociar su contrato personal.`,
      patienceDelta: 0,
    };
  }

  if (ratio < 0.58) {
    const newPatience = currentPatience - 45;
    if (newPatience <= 0) {
      return {
        status: 'rejected',
        message: `${seller.name} considera la oferta totalmente insuficiente y da por rotas las negociaciones.`,
        patienceDelta: -45,
      };
    }
    const counter = Math.max(offer.fee + 5000, Math.round((asking - swapCredit - sellOnCredit) * 1.05 / 500) * 500);
    return {
      status: 'counter',
      message: `Esta oferta está muy lejos de nuestra valoración por ${player.name}. Si quieres seguir hablando, acércate a ${counter.toLocaleString('es-ES')} ${db.rules.currencySymbol}.`,
      counterFee: Math.max(0, counter),
      patienceDelta: -45,
    };
  }

  const newPatience = currentPatience - 28;
  if (newPatience <= 0) {
    return {
      status: 'rejected',
      message: `${seller.name} se ha cansado de regatear y retira a ${player.name} del mercado por ahora.`,
      patienceDelta: -28,
    };
  }

  const neededCash = Math.max(
    0,
    Math.round(((asking * 1.02 - swapCredit - sellOnCredit + offer.fee) / 2) / 500) * 500
  );
  const counterFee = Math.max(offer.fee + 2500, neededCash);

  return {
    status: 'counter',
    message: `Valoramos el interés de ${buyer.name}, pero pedimos ${counterFee.toLocaleString('es-ES')} ${db.rules.currencySymbol}${swapPlayer ? ` además de ${swapPlayer.name}` : ''} para cerrar el traspaso.`,
    counterFee,
    patienceDelta: -28,
  };
}

export function estimatePlayerExpectations(
  player: Player,
  targetTeam: Team,
  isRenewal: boolean
): {
  desiredWage: number;
  desiredRole: SquadRole;
  desiredYears: number;
  desiredBonus: number;
  desiredClause: number;
} {
  const ovr = calculatePlayerOverall(player);
  const baseWage = Math.max(500, player.wage || Math.round(player.value * 0.035));
  const repDiff = (targetTeam.reputation - 78) * 0.008;
  const growthFactor = isRenewal ? 1.12 : 1.18 - repDiff;
  const desiredWage = Math.max(500, Math.round((baseWage * growthFactor) / 50) * 50);

  const desiredRole: SquadRole =
    ovr >= 84 ? 'Estrella' : ovr >= 77 ? 'Titular' : ovr >= 72 ? 'Rotación' : 'Promesa';

  const desiredYears = player.age <= 15 ? 3 : 2;
  const desiredBonus = Math.round((desiredWage * (isRenewal ? 2.5 : 3.5)) / 500) * 500;
  const desiredClause = Math.round((player.value * 1.6) / 1000) * 1000;

  return { desiredWage, desiredRole, desiredYears, desiredBonus, desiredClause };
}

export function evaluatePlayerContractOffer(
  player: Player,
  targetTeam: Team,
  offer: ContractOffer,
  isRenewal: boolean,
  currencySymbol: string,
  currentPatience: number
): PlayerNegotiationResponse {
  const exp = estimatePlayerExpectations(player, targetTeam, isRenewal);

  // Score wage (main factor)
  const wageRatio = offer.wage / Math.max(1, exp.desiredWage);
  // Bonus credit (high signing bonus can offset slightly lower wage)
  const bonusBoost = (offer.signingBonus - exp.desiredBonus) / Math.max(1, exp.desiredWage * 18);
  // Role satisfaction
  const roleDiff = ROLE_WEIGHT[offer.squadRole] - ROLE_WEIGHT[exp.desiredRole];
  const rolePenalty = roleDiff < 0 ? roleDiff * 0.14 : roleDiff * 0.04;
  // Clause penalty if absurdly high compared to value
  const clausePenalty = offer.releaseClause > player.value * 2.8 ? -0.08 : 0;

  const totalScore = wageRatio + bonusBoost + rolePenalty + clausePenalty;

  if (totalScore >= 0.96 && roleDiff >= -1) {
    return {
      status: 'accepted',
      message: isRenewal
        ? `¡${player.name} está encantado de seguir en ${targetTeam.name} y firma su renovación por ${offer.contractYears} temporadas!`
        : `¡${player.name} acepta las condiciones de ${targetTeam.name} y estampa su firma como nuevo jugador del club!`,
      patienceDelta: 0,
    };
  }

  const drop = totalScore < 0.72 ? 42 : 28;
  if (currentPatience - drop <= 0) {
    return {
      status: 'rejected',
      message: `El representante de ${player.name} rechaza la propuesta final y rompe las negociaciones.`,
      patienceDelta: -drop,
    };
  }

  const counterWage = Math.max(offer.wage + 150, Math.round(((exp.desiredWage + offer.wage) / 2 + exp.desiredWage * 0.08) / 50) * 50);
  const counterRole: SquadRole = roleDiff < 0 ? exp.desiredRole : offer.squadRole;
  const counterBonus = Math.max(offer.signingBonus, exp.desiredBonus);

  const reasons: string[] = [];
  if (wageRatio < 0.95) reasons.push(`un salario de al menos ${counterWage.toLocaleString('es-ES')} ${currencySymbol}`);
  if (roleDiff < 0) reasons.push(`rol de ${counterRole}`);
  if (offer.signingBonus < exp.desiredBonus * 0.6) reasons.push(`una prima de ${counterBonus.toLocaleString('es-ES')} ${currencySymbol}`);

  return {
    status: 'counter',
    message: `El agente de ${player.name} pide mejoras: necesita ${reasons.length > 0 ? reasons.join(' y ') : `subir el salario a ${counterWage.toLocaleString('es-ES')} ${currencySymbol}`} para firmar.`,
    counterOffer: {
      wage: counterWage,
      squadRole: counterRole,
      signingBonus: counterBonus,
    },
    patienceDelta: -drop,
  };
}

export function isLoanProspect(player: Player, owner?: Team | null): boolean {
  const ovr = calculatePlayerOverall(player);
  const headroom = player.potential - ovr;
  const isStarter = owner ? owner.lineup.includes(player.id) : false;
  // Classic FM loan profile: lower OVR + high potential headroom, or young non-star player needing minutes
  if (ovr >= 83 && isStarter) return false;
  return (ovr <= 80 && headroom >= 7) || (!isStarter && headroom >= 5 && ovr <= 81);
}

export function estimateLoanTerms(player: Player, owner: Team): {
  suggestedLoanFee: number;
  suggestedWageShare: number;
  suggestedOptionToBuy: number;
  isProspect: boolean;
} {
  const isStarter = owner.lineup.includes(player.id);
  const ovr = calculatePlayerOverall(player);
  const headroom = player.potential - ovr;
  const isProspect = isLoanProspect(player, owner);

  // Clubs ask much less loan fee for low-OVR / high-potential prospects because they WANT them to get minutes!
  const feeMult = isProspect ? 0.05 : isStarter ? 0.24 : 0.12;
  const suggestedLoanFee = Math.max(500, Math.round((player.value * feeMult) / 500) * 500);
  const suggestedWageShare = isProspect ? 50 : isStarter ? 90 : 70;
  // High-potential wonderkids have a higher option-to-buy price reflecting their ceiling!
  const potentialPremium = headroom >= 10 ? 1.45 : headroom >= 7 ? 1.28 : 1.15;
  const suggestedOptionToBuy = Math.round((player.value * potentialPremium) / 1000) * 1000;
  return { suggestedLoanFee, suggestedWageShare, suggestedOptionToBuy, isProspect };
}

export function evaluateClubLoanOffer(
  player: Player,
  owner: Team,
  borrower: Team,
  offer: LoanOffer,
  db: GameDatabase,
  currentPatience: number,
  currentDate?: string
): LoanNegotiationResponse {
  if (currentDate) {
    const elig = checkPlayerTransferEligibility(player, currentDate);
    if (!elig.allowed) {
      return {
        status: 'rejected',
        message: `${owner.name} rechaza la cesión de ${player.name}: ${elig.reason}`,
        patienceDelta: -100,
      };
    }
  }

  if (player.loan) {
    return {
      status: 'rejected',
      message: `${player.name} ya se encuentra cedido actualmente y no puede ser subcedido.`,
      patienceDelta: -100,
    };
  }

  const ownerSquadCount = db.players.filter((p) => p.teamId === owner.id).length;
  if (ownerSquadCount <= 11) {
    return {
      status: 'rejected',
      message: `${owner.name} solo dispone de 11 jugadores y no puede ceder a ${player.name}.`,
      patienceDelta: -100,
    };
  }

  const isStarter = owner.lineup.includes(player.id);
  const ovr = calculatePlayerOverall(player);
  const headroom = player.potential - ovr;

  // Automatic club rejection if the player does not meet the loan prospect criteria
  if (!isLoanProspect(player, owner)) {
    const reason =
      ovr >= 83 && isStarter
        ? `${player.name} (OVR ${ovr}) es una estrella consolidada de ${owner.name}. No contemplamos una cesión; solo escuchamos ofertas de traspaso definitivo.`
        : `${owner.name} rechaza automáticamente la cesión de ${player.name} (OVR ${ovr} / POT ${player.potential}): solo cedemos jugadores jóvenes con media baja-media y alto potencial que necesiten minutos.`;
    return {
      status: 'rejected',
      message: reason,
      patienceDelta: -100,
    };
  }

  const { suggestedLoanFee, suggestedWageShare, suggestedOptionToBuy, isProspect } = estimateLoanTerms(
    player,
    owner
  );

  // Prospects (low OVR + high potential) are eagerly loaned out if no bargain buy option is forced
  const requiredScore = isProspect ? 0.8 : isStarter ? 1.15 : 0.95;

  const feeRatio = suggestedLoanFee > 0 ? offer.loanFee / suggestedLoanFee : 1;
  const wageRatio = offer.wageSharePercent / Math.max(1, suggestedWageShare);
  // Clubs protect high-potential wonderkids from cheap buy options
  const minAcceptableOption = Math.round(suggestedOptionToBuy * 0.9);
  const optionPenalty =
    offer.optionToBuy !== null && offer.optionToBuy < minAcceptableOption ? -0.35 : 0;

  // Bonus if borrower asks for a pure development loan (no option to buy!) for a high-potential kid
  const pureDevBonus = isProspect && offer.optionToBuy === null ? 0.18 : 0;

  const score = feeRatio * 0.45 + wageRatio * 0.55 + optionPenalty + pureDevBonus;

  if (score >= requiredScore && offer.wageSharePercent >= (isProspect ? 30 : 50)) {
    return {
      status: 'accepted',
      message: isProspect
        ? `¡Acuerdo cerrado! ${owner.name} cede a su promesa ${player.name} (OVR ${ovr} / POT ${player.potential}) a ${borrower.name} hasta el 30 de junio para que sume minutos y crezca.`
        : `¡${owner.name} acepta ceder a ${player.name} a ${borrower.name} hasta el 30 de junio!`,
      patienceDelta: 0,
    };
  }

  const drop = score < 0.55 ? 45 : 30;
  if (currentPatience - drop <= 0) {
    return {
      status: 'rejected',
      message: `${owner.name} rechaza ceder a ${player.name} en esas condiciones y cierra la negociación.`,
      patienceDelta: -drop,
    };
  }

  const counterLoanFee = Math.max(
    offer.loanFee + 500,
    Math.round(((suggestedLoanFee * requiredScore + offer.loanFee) / 2) / 500) * 500
  );
  const counterWageShare = Math.min(100, Math.max(offer.wageSharePercent, suggestedWageShare));
  const counterOptionToBuy =
    offer.optionToBuy !== null && offer.optionToBuy < minAcceptableOption
      ? suggestedOptionToBuy
      : offer.optionToBuy;

  const sym = db.rules.currencySymbol;
  return {
    status: 'counter',
    message:
      headroom >= 8 && offer.optionToBuy !== null && offer.optionToBuy < minAcceptableOption
        ? `${player.name} tiene un gran potencial (${player.potential}). Para incluir opción de compra exigimos ${suggestedOptionToBuy.toLocaleString('es-ES')} ${sym}, o bien una cesión sin opción de compra.`
        : `Podemos aceptar la cesión de ${player.name} si pagáis ${counterLoanFee.toLocaleString('es-ES')} ${sym} de cuota y cubrís el ${counterWageShare}% de su salario${
            counterOptionToBuy ? ` (opción de compra: ${counterOptionToBuy.toLocaleString('es-ES')} ${sym})` : ''
          }.`,
    counterLoanFee,
    counterWageShare,
    counterOptionToBuy,
    patienceDelta: -drop,
  };
}

export function generateAiSaleOffers(
  player: Player,
  sellerTeam: Team,
  db: GameDatabase
): Array<{ buyerTeam: Team; initialOffer: number; maxWilling: number }> {
  const candidates = db.teams
    .filter((t) => t.id !== sellerTeam.id && t.budget >= player.value * 0.5)
    .sort((a, b) => b.budget - a.budget)
    .slice(0, 3);

  return candidates.map((buyer, idx) => {
    const base = Math.round((player.value * (0.82 + idx * 0.06)) / 500) * 500;
    const maxWilling = Math.min(buyer.budget, Math.round((player.value * 1.18) / 500) * 500);
    return {
      buyerTeam: buyer,
      initialOffer: Math.min(buyer.budget, Math.max(1000, base)),
      maxWilling: Math.max(base, maxWilling),
    };
  });
}

export interface TerminationPenalty {
  severanceFee: number;
  squadMoralePenalty: number;
  reputationPenalty: number;
  yearsRemaining: number;
  role: SquadRole;
}

/**
 * Calculates the economic, locker-room morale, and club reputation penalties
 * for unilaterally terminating a player's contract early.
 */
export function calculateTerminationPenalty(player: Player): TerminationPenalty {
  const yearsRemaining = Math.max(1, player.contractYears || 1);
  const role = getDefaultSquadRole(player);
  const roleMult =
    role === 'Estrella' ? 1.25 : role === 'Titular' ? 1.1 : role === 'Rotación' ? 1.0 : 0.9;

  const rawSeverance = (player.wage * 10 + player.value * 0.15) * yearsRemaining * roleMult;
  const severanceFee = Math.max(2500, Math.round(rawSeverance / 500) * 500);

  const squadMoralePenalty =
    role === 'Estrella' ? 8 : role === 'Titular' ? 5 : role === 'Rotación' ? 2 : 1;

  const reputationPenalty = role === 'Estrella' ? 3 : role === 'Titular' ? 1 : 0;

  return {
    severanceFee,
    squadMoralePenalty,
    reputationPenalty,
    yearsRemaining,
    role,
  };
}
