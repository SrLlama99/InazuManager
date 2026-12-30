import {
  CareerState,
  FacilitiesState,
  NewStadiumTierId,
  StadiumState,
  Team,
} from '../types/game';
import { clamp, generateId } from './utils';
import { CAREER_START_DATE, formatShortDate } from './calendarEngine';

export const MAX_FACILITY_LEVEL = 5;
export const MIN_TICKET_PRICE = 5;
export const MAX_TICKET_PRICE = 60;
export const MIN_SEASON_TICKET_PRICE = 25;
export const MAX_SEASON_TICKET_PRICE = 300;
export const STADIUM_NET_MARGIN = 0.3; // 30% beneficio neto tras gastos operativos y mantenimiento

export interface FacilityTierMeta {
  level: number;
  name: string;
  cost: number; // Cost to upgrade TO this level (0 for level 1)
  summary: string;
  bonuses: string[];
}

export const STADIUM_LEVEL_META: Record<
  number,
  { name: string; badge: string; appealBonus: number }
> = {
  1: { name: 'Campo Escolar', badge: 'Nv. 1', appealBonus: 0 },
  2: { name: 'Estadio Regional', badge: 'Nv. 2', appealBonus: 0.06 },
  3: { name: 'Estadio Nacional', badge: 'Nv. 3', appealBonus: 0.13 },
  4: { name: 'Estadio Élite Frontier', badge: 'Nv. 4', appealBonus: 0.21 },
  5: { name: 'Megacoliseo Inazuma', badge: 'Nv. 5', appealBonus: 0.3 },
};

export const TRAINING_GROUND_TIERS: FacilityTierMeta[] = [
  {
    level: 1,
    name: 'Campo Escolar Básico',
    cost: 0,
    summary: 'Césped estándar con porterías y conos básicos del instituto.',
    bonuses: ['Crecimiento diario base (x1.00)', 'Fatiga estándar en sesiones'],
  },
  {
    level: 2,
    name: 'Centro de Entrenamiento Juvenil',
    cost: 40000,
    summary: 'Pistas de velocidad, máquinas lanzabalones y zona de tiro reforzada.',
    bonuses: ['+8% velocidad de crecimiento diario', '+5% extra en mejoras de PE y PT'],
  },
  {
    level: 3,
    name: 'Ciudad Deportiva Frontier',
    cost: 75000,
    summary: 'Campos auxiliares de césped híbrido y gimnasio táctico completo.',
    bonuses: ['+16% velocidad de crecimiento diario', '-1% menos fatiga en sesiones intensas'],
  },
  {
    level: 4,
    name: 'Complejo de Alto Rendimiento',
    cost: 120000,
    summary: 'Simuladores de supertécnicas y análisis biomecánico de élite.',
    bonuses: ['+24% velocidad de crecimiento diario', '+1 moral extra en sesiones productivas'],
  },
  {
    level: 5,
    name: 'Centro Inazuma Legendario',
    cost: 180000,
    summary: 'Instalación definitiva estilo Centro de Entrenamiento Secreto Inazuma.',
    bonuses: [
      '+32% velocidad de crecimiento diario',
      '-2% menos fatiga en sesiones intensas y máximo progreso de PT',
    ],
  },
];

export const INFIRMARY_TIERS: FacilityTierMeta[] = [
  {
    level: 1,
    name: 'Botiquín del Instituto',
    cost: 0,
    summary: 'Atención básica de primeros auxilios y vendajes deportivos.',
    bonuses: ['Recuperación diaria: +2% forma/día', 'Desgaste físico normal en partidos'],
  },
  {
    level: 2,
    name: 'Clínica Deportiva',
    cost: 35000,
    summary: 'Camillas de masaje, crioterapia básica y control nutricional.',
    bonuses: ['Recuperación diaria: +3% forma/día', '-10% desgaste físico post-partido'],
  },
  {
    level: 3,
    name: 'Centro de Fisioterapia',
    cost: 65000,
    summary: 'Hidroterapia y fisioterapeutas dedicados al primer equipo.',
    bonuses: [
      'Recuperación diaria: +4% forma/día',
      '-20% desgaste físico post-partido',
      'Día de descanso: +8% forma (vs +6%)',
    ],
  },
  {
    level: 4,
    name: 'Unidad de Medicina Deportiva',
    cost: 105000,
    summary: 'Cámaras de recuperación rápida y monitorización biométrica continua.',
    bonuses: [
      'Recuperación diaria: +5% forma/día',
      '-30% desgaste físico post-partido',
      '+2% extra a jugadores fatigados (<75% forma)',
    ],
  },
  {
    level: 5,
    name: 'Laboratorio Médico Inazuma',
    cost: 160000,
    summary: 'Tecnología médica punta que mantiene a la plantilla siempre al límite óptimo.',
    bonuses: [
      'Recuperación diaria: +6% forma/día',
      '-40% desgaste físico post-partido',
      'Día de descanso: +10% forma y +1 moral semanal',
    ],
  },
];

export interface NewStadiumProject {
  id: NewStadiumTierId;
  title: string;
  subtitle: string;
  level: number;
  capacity: number;
  cost: number;
  reputationBoost: number;
  fanSupportBoost: number;
  defaultSuffix: string;
}

export const NEW_STADIUM_PROJECTS: NewStadiumProject[] = [
  {
    id: 'moderno',
    title: 'Estadio Moderno',
    subtitle: 'Gradas cubiertas, iluminación LED y zonas VIP para multiplicar la taquilla.',
    level: 3,
    capacity: 15000,
    cost: 135000,
    reputationBoost: 3,
    fanSupportBoost: 8,
    defaultSuffix: 'Arena',
  },
  {
    id: 'elite',
    title: 'Estadio Élite Frontier',
    subtitle: 'Recinto profesional de gran aforo digno de finales del Fútbol Frontier.',
    level: 4,
    capacity: 25000,
    cost: 230000,
    reputationBoost: 5,
    fanSupportBoost: 12,
    defaultSuffix: 'Frontier Stadium',
  },
  {
    id: 'coliseo',
    title: 'Megacoliseo Inazuma',
    subtitle: 'Obra maestra arquitectónica con techo retráctil y aforo monumental.',
    level: 5,
    capacity: 40000,
    cost: 360000,
    reputationBoost: 8,
    fanSupportBoost: 18,
    defaultSuffix: 'Megacoliseo',
  },
];

export function getHomeMatchesPerSeason(career: CareerState): number {
  const userFixtures = career.fixtures.filter((f) => f.homeTeamId === career.userTeamId);
  if (userFixtures.length > 0) return userFixtures.length;
  const mainComp = career.database.competitions[0];
  if (mainComp && mainComp.teamIds.length >= 2) {
    return Math.max(1, (mainComp.teamIds.length - 1) * (mainComp.rounds === 2 ? 1 : 1));
  }
  return 7;
}

export function getInfirmaryEffects(level: number): {
  dailyRecovery: number;
  matchFatigueMultiplier: number;
  restDayRecovery: number;
  lowFitnessExtraRecovery: number;
  weeklyMoraleBonus: number;
} {
  const lvl = clamp(Math.round(level || 1), 1, MAX_FACILITY_LEVEL);
  return {
    dailyRecovery: 1 + lvl, // Lv1: +2, Lv2: +3, Lv3: +4, Lv4: +5, Lv5: +6
    matchFatigueMultiplier: 1 - (lvl - 1) * 0.1, // Lv1: 1.0, Lv5: 0.6 (-40%)
    restDayRecovery: lvl >= 5 ? 10 : lvl >= 3 ? 8 : 6,
    lowFitnessExtraRecovery: lvl >= 4 ? 2 : 0,
    weeklyMoraleBonus: lvl >= 5 ? 1 : 0,
  };
}

export function getTrainingGroundEffects(level: number): {
  growthBonusPct: number;
  growthMultiplier: number;
  intenseFatigueReduction: number;
  pePtBonus: number;
  extraMoraleOnImprove: number;
} {
  const lvl = clamp(Math.round(level || 1), 1, MAX_FACILITY_LEVEL);
  return {
    growthBonusPct: (lvl - 1) * 8,
    growthMultiplier: 1 + (lvl - 1) * 0.08,
    intenseFatigueReduction: lvl >= 5 ? 2 : lvl >= 3 ? 1 : 0,
    pePtBonus: lvl >= 2 ? 0.05 * (lvl - 1) : 0,
    extraMoraleOnImprove: lvl >= 4 ? 1 : 0,
  };
}

export function createInitialFacilitiesState(
  userTeam: Team,
  existingTrainingLevel = 1
): FacilitiesState {
  const rep = userTeam.reputation || 75;
  let capacity = 3200;
  let level = 1;
  if (rep >= 90) {
    capacity = 8000;
    level = 2;
  } else if (rep >= 84) {
    capacity = 6000;
    level = 2;
  } else if (rep >= 78) {
    capacity = 4500;
    level = 1;
  }

  const fairTicket = clamp(Math.round(12 + (rep - 60) * 0.22 + (level - 1) * 3), 10, 35);
  const fairSeason = clamp(Math.round(fairTicket * 7 * 0.72), 50, 220);

  const stadium: StadiumState = {
    name: userTeam.stadium || `Estadio ${userTeam.shortName}`,
    level,
    capacity,
    condition: clamp(78 + Math.round((rep - 70) * 0.4), 72, 92),
    ticketPrice: fairTicket,
    seasonTicketPrice: fairSeason,
    seasonTicketsSold: Math.round(capacity * 0.34),
    seasonTicketRevenueCollected: false,
    totalMatchdayRevenueSeason: 0,
    totalSeasonTicketRevenueSeason: 0,
    homeMatchesPlayedSeason: 0,
    renovationsCount: 0,
    isNewBuiltStadium: false,
  };

  return {
    stadium,
    trainingGroundLevel: clamp(existingTrainingLevel || 1, 1, MAX_FACILITY_LEVEL),
    infirmaryLevel: 1,
    totalInvested: 0,
  };
}

export interface StadiumEconomicsEstimate {
  fairTicketPrice: number;
  fairSeasonTicketPrice: number;
  ticketReaction: { label: string; colorClass: string; fanDelta: number };
  seasonTicketReaction: { label: string; colorClass: string };
  projectedSeasonTickets: number;
  maxSeasonTicketSlots: number;
  projectedSeasonGross: number;
  projectedSeasonNet: number;
  projectedSingleMatchBuyers: number;
  projectedMatchAttendance: number;
  projectedOccupancyPct: number;
  projectedMatchGross: number;
  projectedMatchNet: number;
  projectedAnnualTotalNet: number;
  homeMatchesPerSeason: number;
}

export function estimateStadiumEconomics(
  stadium: StadiumState,
  team: Team,
  fanSupport: number,
  homeMatchesPerSeason: number,
  overrideTicketPrice?: number,
  overrideSeasonTicketPrice?: number
): StadiumEconomicsEstimate {
  const rep = team.reputation || 75;
  const ticketPrice = clamp(overrideTicketPrice ?? stadium.ticketPrice, MIN_TICKET_PRICE, MAX_TICKET_PRICE);
  const seasonTicketPrice = clamp(
    overrideSeasonTicketPrice ?? stadium.seasonTicketPrice,
    MIN_SEASON_TICKET_PRICE,
    MAX_SEASON_TICKET_PRICE
  );
  const matches = Math.max(1, homeMatchesPerSeason);

  const levelMeta = STADIUM_LEVEL_META[stadium.level] || STADIUM_LEVEL_META[1];
  const fairTicketPrice = clamp(
    Math.round(12 + (rep - 60) * 0.24 + (stadium.level - 1) * 3.5),
    10,
    42
  );
  const fairSeasonTicketPrice = clamp(
    Math.round(fairTicketPrice * matches * 0.72),
    45,
    240
  );

  // Price ratios
  const ticketRatio = ticketPrice / Math.max(1, fairTicketPrice);
  const seasonRatio = seasonTicketPrice / Math.max(1, fairSeasonTicketPrice);

  const ticketReaction =
    ticketRatio <= 0.8
      ? { label: 'Muy Asequible (Afición encantada)', colorClass: 'text-emerald-300', fanDelta: 2 }
      : ticketRatio <= 1.12
      ? { label: 'Precio Justo y Equilibrado', colorClass: 'text-sky-300', fanDelta: 1 }
      : ticketRatio <= 1.4
      ? { label: 'Algo Caro (Menor afluencia)', colorClass: 'text-amber-300', fanDelta: -1 }
      : { label: 'Abusivo (Rechazo en taquilla)', colorClass: 'text-rose-400', fanDelta: -3 };

  const seasonTicketReaction =
    seasonRatio <= 0.82
      ? { label: 'Gran Chollo (Alta demanda)', colorClass: 'text-emerald-300' }
      : seasonRatio <= 1.12
      ? { label: 'Tarifa Competitiva', colorClass: 'text-sky-300' }
      : seasonRatio <= 1.4
      ? { label: 'Elevado (Pocas renovaciones)', colorClass: 'text-amber-300' }
      : { label: 'Desorbitado (Fuga de abonados)', colorClass: 'text-rose-400' };

  const conditionFactor = 0.72 + (clamp(stadium.condition, 20, 100) / 100) * 0.28;
  const fanFactor = 0.55 + (clamp(fanSupport, 10, 100) / 100) * 0.55;
  const appealFactor = 1 + levelMeta.appealBonus;

  // Season tickets occupy up to 62% of capacity
  const maxSeasonTicketSlots = Math.floor(stadium.capacity * 0.62);
  // Smooth demand elasticity curve
  const seasonDemandMult =
    seasonRatio <= 1
      ? 1 + (1 - seasonRatio) * 0.65
      : Math.max(0.08, Math.pow(1 / seasonRatio, 2.25));
  const projectedSeasonTickets = clamp(
    Math.round(maxSeasonTicketSlots * 0.58 * fanFactor * conditionFactor * appealFactor * seasonDemandMult),
    Math.min(120, maxSeasonTicketSlots),
    maxSeasonTicketSlots
  );

  const activeSeasonHolders = stadium.seasonTicketRevenueCollected
    ? Math.min(stadium.seasonTicketsSold, stadium.capacity)
    : projectedSeasonTickets;

  const availableSingleSeats = Math.max(0, stadium.capacity - activeSeasonHolders);
  const ticketDemandMult =
    ticketRatio <= 1
      ? 1 + (1 - ticketRatio) * 0.6
      : Math.max(0.06, Math.pow(1 / ticketRatio, 2.35));

  const projectedSingleMatchBuyers = clamp(
    Math.round(availableSingleSeats * 0.66 * fanFactor * conditionFactor * appealFactor * ticketDemandMult),
    0,
    availableSingleSeats
  );

  // Roughly 88% of season ticket holders attend a typical match
  const attendingHolders = Math.round(activeSeasonHolders * 0.88);
  const projectedMatchAttendance = clamp(
    attendingHolders + projectedSingleMatchBuyers,
    0,
    stadium.capacity
  );
  const projectedOccupancyPct = clamp(
    Math.round((projectedMatchAttendance / Math.max(1, stadium.capacity)) * 100),
    0,
    100
  );

  const projectedSeasonGross = projectedSeasonTickets * seasonTicketPrice;
  const projectedSeasonNet = Math.round(projectedSeasonGross * STADIUM_NET_MARGIN);

  const projectedMatchGross = projectedSingleMatchBuyers * ticketPrice;
  const projectedMatchNet = Math.round(projectedMatchGross * STADIUM_NET_MARGIN);

  const projectedAnnualTotalNet = projectedSeasonNet + projectedMatchNet * matches;

  return {
    fairTicketPrice,
    fairSeasonTicketPrice,
    ticketReaction,
    seasonTicketReaction,
    projectedSeasonTickets,
    maxSeasonTicketSlots,
    projectedSeasonGross,
    projectedSeasonNet,
    projectedSingleMatchBuyers,
    projectedMatchAttendance,
    projectedOccupancyPct,
    projectedMatchGross,
    projectedMatchNet,
    projectedAnnualTotalNet,
    homeMatchesPerSeason: matches,
  };
}

export interface StadiumRenovationPlan {
  canRenovate: boolean;
  mode: 'expand' | 'maintenance' | 'maxed';
  title: string;
  description: string;
  cost: number;
  capacityGain: number;
  nextCapacity: number;
  nextLevel: number;
  reputationBoost: number;
  fanSupportBoost: number;
  blockedReason?: string;
}

export function getStadiumRenovationPlan(stadium: StadiumState): StadiumRenovationPlan {
  const maxRenovLevel = stadium.isNewBuiltStadium ? 5 : 4;
  const maxRenovCap = stadium.isNewBuiltStadium ? 48000 : 18500;

  if (stadium.level < maxRenovLevel) {
    const costByNextLevel: Record<number, number> = {
      2: 45000,
      3: 75000,
      4: 115000,
      5: 165000,
    };
    const gainByNextLevel: Record<number, number> = {
      2: 2800,
      3: 3600,
      4: 4500,
      5: 6000,
    };
    const nextLevel = stadium.level + 1;
    const rawGain = gainByNextLevel[nextLevel] || 3500;
    const nextCapacity = Math.min(maxRenovCap, stadium.capacity + rawGain);
    const capacityGain = Math.max(0, nextCapacity - stadium.capacity);
    return {
      canRenovate: true,
      mode: 'expand',
      title: `Ampliación y Reforma a ${STADIUM_LEVEL_META[nextLevel].name}`,
      description:
        'Amplía gradas, moderniza el césped, restaura el estado al 100% y eleva el prestigio del estadio.',
      cost: costByNextLevel[nextLevel] || 80000,
      capacityGain,
      nextCapacity,
      nextLevel,
      reputationBoost: 2,
      fanSupportBoost: 5,
    };
  }

  if (stadium.condition < 92 || stadium.capacity < maxRenovCap) {
    const capacityGain = stadium.capacity < maxRenovCap ? Math.min(2000, maxRenovCap - stadium.capacity) : 0;
    return {
      canRenovate: true,
      mode: 'maintenance',
      title: capacityGain > 0 ? 'Remodelación de Gradas y Césped' : 'Reforma Integral y Mantenimiento',
      description:
        'Restaura el estadio al 100% de su estado, mejora accesos y aumenta la satisfacción de la afición.',
      cost: capacityGain > 0 ? 32000 : 20000,
      capacityGain,
      nextCapacity: stadium.capacity + capacityGain,
      nextLevel: stadium.level,
      reputationBoost: capacityGain > 0 ? 1 : 0,
      fanSupportBoost: 4,
    };
  }

  return {
    canRenovate: false,
    mode: 'maxed',
    title: 'Estadio Reformado al Máximo',
    description: stadium.isNewBuiltStadium
      ? 'Tu nuevo estadio se encuentra en estado impecable y al máximo nivel.'
      : 'Este estadio ya alcanzó el límite de ampliaciones. Construye un Estadio Nuevo para dar el salto definitivo.',
    cost: 0,
    capacityGain: 0,
    nextCapacity: stadium.capacity,
    nextLevel: stadium.level,
    reputationBoost: 0,
    fanSupportBoost: 0,
    blockedReason: stadium.isNewBuiltStadium
      ? 'Estadio ya al máximo nivel (Nv. 5) y estado óptimo.'
      : 'Límite de reformas alcanzado. Construye un nuevo estadio para ampliar aún más.',
  };
}

/**
 * Collects season ticket revenue for the current season (called manually during campaign or automatically on first home match / new season).
 */
export function collectSeasonTicketsInPlace(career: CareerState): {
  collected: boolean;
  sold: number;
  netRevenue: number;
} {
  const userTeam = career.database.teams.find((t) => t.id === career.userTeamId);
  if (!userTeam || !career.facilities) return { collected: false, sold: 0, netRevenue: 0 };
  const stadium = career.facilities.stadium;
  if (stadium.seasonTicketRevenueCollected) {
    return { collected: false, sold: stadium.seasonTicketsSold, netRevenue: 0 };
  }

  const fanSupport = career.board?.fanSupport ?? 75;
  const est = estimateStadiumEconomics(
    stadium,
    userTeam,
    fanSupport,
    getHomeMatchesPerSeason(career)
  );

  stadium.seasonTicketsSold = est.projectedSeasonTickets;
  stadium.seasonTicketRevenueCollected = true;
  stadium.totalSeasonTicketRevenueSeason += est.projectedSeasonNet;
  userTeam.budget += est.projectedSeasonNet;

  const sym = career.database.rules.currencySymbol;
  const dateLabel = formatShortDate(career.currentDate || CAREER_START_DATE, career.deadlineHour);
  career.inbox.unshift({
    id: generateId('msg'),
    dateLabel,
    sender: `Gestión de ${stadium.name}`,
    subject: `🎟️ Campaña de Abonos cerrada: ${est.projectedSeasonTickets.toLocaleString('es-ES')} abonados (+${est.projectedSeasonNet.toLocaleString('es-ES')} ${sym})`,
    body: `La campaña de abonos de ${stadium.name} a ${stadium.seasonTicketPrice} ${sym}/abono ha alcanzado ${est.projectedSeasonTickets.toLocaleString('es-ES')} socios. Beneficio neto ingresado al presupuesto del club: +${est.projectedSeasonNet.toLocaleString('es-ES')} ${sym}.`,
    category: 'Instalaciones',
    read: false,
  });

  return {
    collected: true,
    sold: est.projectedSeasonTickets,
    netRevenue: est.projectedSeasonNet,
  };
}

/**
 * Processes home matchday attendance and ticket revenue when the user team plays at home.
 */
export function applyHomeMatchdayRevenueInPlace(
  career: CareerState,
  homeTeamId: string,
  awayTeamId: string
): { attendance: number; netRevenue: number; occupancyPct: number } | null {
  if (homeTeamId !== career.userTeamId || !career.facilities) return null;
  const userTeam = career.database.teams.find((t) => t.id === career.userTeamId);
  if (!userTeam) return null;

  // Ensure season tickets are settled before first home match
  if (!career.facilities.stadium.seasonTicketRevenueCollected) {
    collectSeasonTicketsInPlace(career);
  }

  const stadium = career.facilities.stadium;
  const awayTeam = career.database.teams.find((t) => t.id === awayTeamId);
  const fanSupport = career.board?.fanSupport ?? 75;
  const est = estimateStadiumEconomics(
    stadium,
    userTeam,
    fanSupport,
    getHomeMatchesPerSeason(career)
  );

  // Rival prestige gives +/- 10% attendance variation
  const rivalBoost = awayTeam ? clamp(0.94 + (awayTeam.reputation - 75) * 0.006, 0.9, 1.12) : 1;
  const variance = 0.95 + Math.random() * 0.1;
  const singleBuyers = clamp(
    Math.round(est.projectedSingleMatchBuyers * rivalBoost * variance),
    0,
    Math.max(0, stadium.capacity - stadium.seasonTicketsSold)
  );
  const attendance = clamp(
    Math.round(stadium.seasonTicketsSold * 0.9) + singleBuyers,
    0,
    stadium.capacity
  );
  const netRevenue = Math.round(singleBuyers * stadium.ticketPrice * STADIUM_NET_MARGIN);
  const occupancyPct = clamp(Math.round((attendance / Math.max(1, stadium.capacity)) * 100), 0, 100);

  userTeam.budget += netRevenue;
  stadium.totalMatchdayRevenueSeason += netRevenue;
  stadium.homeMatchesPlayedSeason += 1;
  stadium.lastAttendance = attendance;
  stadium.lastMatchRevenue = netRevenue;
  stadium.condition = clamp(stadium.condition - 2, 25, 100);

  if (career.board && est.ticketReaction.fanDelta !== 0) {
    career.board.fanSupport = clamp(
      career.board.fanSupport + (est.ticketReaction.fanDelta > 0 ? 1 : -1),
      5,
      100
    );
  }

  return { attendance, netRevenue, occupancyPct };
}
