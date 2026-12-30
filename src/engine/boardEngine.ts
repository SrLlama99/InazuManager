import {
  BoardObjective,
  BoardRequestRecord,
  BoardRequestType,
  BoardState,
  CareerState,
  Team,
} from '../types/game';
import { calculateTeamOverall, clamp, generateId } from './utils';
import {
  CAREER_START_DATE,
  diffDays,
  formatShortDate,
  getTransferWindowStatus,
} from './calendarEngine';
import { computeStandings } from './careerEngine';

export const BOARD_REQUEST_COOLDOWN_DAYS = 30;
export const MAX_FINANCIAL_REQUESTS_PER_SEASON = 2;
export const BOARD_ULTIMATUM_THRESHOLD = 30;
export const BOARD_SAFE_RECOVERY_THRESHOLD = 34;
export const BOARD_IMMEDIATE_SACK_THRESHOLD = 18;
export const BOARD_ULTIMATUM_MATCHES = 3;

export function createInitialBoardState(
  userTeam: Team,
  allTeams: Team[],
  allPlayers: CareerState['database']['players']
): BoardState {
  const ranked = [...allTeams].sort(
    (a, b) =>
      calculateTeamOverall(b, allPlayers).overall +
      b.reputation * 0.25 -
      (calculateTeamOverall(a, allPlayers).overall + a.reputation * 0.25)
  );
  const rankIdx = Math.max(0, ranked.findIndex((t) => t.id === userTeam.id));
  const totalTeams = Math.max(2, ranked.length);

  let targetPos = 1;
  if (rankIdx === 0) targetPos = 1;
  else if (rankIdx === 1) targetPos = 2;
  else if (rankIdx <= 3) targetPos = Math.min(totalTeams, 3);
  else if (rankIdx <= 5) targetPos = Math.min(totalTeams, 4);
  else targetPos = Math.min(totalTeams, Math.max(4, Math.ceil(totalTeams * 0.7)));

  return {
    confidence: 72,
    fanSupport: 75,
    seasonObjectiveTargetPos: targetPos,
    trainingFacilityLevel: 1,
    scoutingNetworkLevel: 1,
    extraBudgetGrantedThisSeason: 0,
    requestsThisSeason: 0,
    lastRequestDate: null,
    requestsHistory: [],
    warningIssued: false,
    warningMatchesRemaining: 0,
    sacked: false,
    sackedDate: null,
    sackedClubName: null,
    sackedReason: null,
    sackedCount: 0,
  };
}

export function getBoardVerdict(confidence: number): {
  label: string;
  desc: string;
  colorClass: string;
  badgeClass: string;
} {
  if (confidence >= 85) {
    return {
      label: 'Intocable',
      desc: 'La junta directiva confía ciegamente en tu proyecto y respalda tus decisiones.',
      colorClass: 'text-emerald-300',
      badgeClass: 'bg-emerald-500/20 border-emerald-400 text-emerald-200',
    };
  }
  if (confidence >= 70) {
    return {
      label: 'Confianza Alta',
      desc: 'Buena sintonía con la directiva. Es un buen momento para negociar apoyos.',
      colorClass: 'text-sky-300',
      badgeClass: 'bg-sky-500/20 border-sky-400 text-sky-200',
    };
  }
  if (confidence >= 52) {
    return {
      label: 'Satisfecha',
      desc: 'La directiva espera regularidad para cumplir los objetivos marcados esta temporada.',
      colorClass: 'text-yellow-300',
      badgeClass: 'bg-yellow-500/20 border-yellow-400 text-yellow-200',
    };
  }
  if (confidence >= 35) {
    return {
      label: 'En Vigilancia',
      desc: 'Preocupación en los despachos. Necesitas encadenar victorias para calmar las aguas.',
      colorClass: 'text-orange-300',
      badgeClass: 'bg-orange-500/20 border-orange-400 text-orange-200',
    };
  }
  return {
    label: 'En la Cuerda Floja',
    desc: 'La paciencia de la directiva está al límite. Cualquier petición económica será muy difícil.',
    colorClass: 'text-rose-300',
    badgeClass: 'bg-rose-500/20 border-rose-400 text-rose-200',
  };
}

export function evaluateBoardObjectives(career: CareerState): BoardObjective[] {
  const userTeam =
    career.database.teams.find((t) => t.id === career.userTeamId) || career.database.teams[0];
  const board =
    career.board ||
    createInitialBoardState(userTeam, career.database.teams, career.database.players);
  const sym = career.database.rules.currencySymbol;
  const mainComp = career.database.competitions[0];
  const standings = mainComp ? computeStandings(mainComp, career.fixtures) : [];
  const rowIndex = standings.findIndex((r) => r.teamId === userTeam.id);
  const pos = rowIndex >= 0 ? rowIndex + 1 : 1;
  const row = rowIndex >= 0 ? standings[rowIndex] : null;
  const played = row?.played ?? 0;
  const wins = row?.won ?? 0;
  const totalTeams = Math.max(2, mainComp?.teamIds.length || career.database.teams.length);
  const totalSeasonMatches = (totalTeams - 1) * (mainComp?.rounds || 2);

  // 1) League Position Objective (Critical)
  const targetPos = board.seasonObjectiveTargetPos;
  const leagueFinished = totalSeasonMatches > 0 && played >= totalSeasonMatches;
  let leagueStatus: BoardObjective['status'] = 'en_curso';
  if (played === 0) {
    leagueStatus = 'en_curso';
  } else if (pos <= targetPos) {
    leagueStatus = leagueFinished ? 'cumplido' : 'cumplido';
  } else if (pos <= targetPos + 1) {
    leagueStatus = leagueFinished ? 'fallido' : 'en_riesgo';
  } else {
    leagueStatus = leagueFinished ? 'fallido' : 'en_riesgo';
  }
  const leagueProgress =
    played === 0
      ? 50
      : pos <= targetPos
      ? 100
      : clamp(Math.round(((totalTeams - pos) / Math.max(1, totalTeams - targetPos)) * 85), 10, 85);

  const leagueObj: BoardObjective = {
    id: 'obj_league_pos',
    title:
      targetPos === 1
        ? `Ganar ${mainComp?.name || 'la Liga'}`
        : `Terminar en el Top ${targetPos} de ${mainComp?.shortName || 'Liga'}`,
    description:
      targetPos === 1
        ? 'La directiva exige levantar el trofeo de campeón esta temporada.'
        : `Objetivo mínimo de clasificación exigido por la junta directiva (puesto ${targetPos}º o superior).`,
    category: 'Liga',
    priority: 'Crítico',
    targetLabel: targetPos === 1 ? '1º puesto (Campeón)' : `Top ${targetPos}`,
    currentLabel: played === 0 ? 'Pretemporada (0 PJ)' : `${pos}º puesto (${row?.points ?? 0} pts)`,
    progressPct: leagueProgress,
    status: leagueStatus,
    rewardBudget: targetPos === 1 ? 65000 : 40000,
  };

  // 2) Financial Health Objective (High)
  const minSafeBudget = Math.max(25000, Math.round((userTeam.reputation * 650) / 1000) * 1000);
  const financeOk = userTeam.budget >= minSafeBudget;
  const financePct = clamp(Math.round((userTeam.budget / Math.max(1, minSafeBudget)) * 100), 5, 100);
  const financeObj: BoardObjective = {
    id: 'obj_finance',
    title: 'Solvencia Financiera del Club',
    description: `Mantener una reserva mínima de tesorería para garantizar salarios y estabilidad económica.`,
    category: 'Economía',
    priority: 'Alto',
    targetLabel: `≥ ${minSafeBudget.toLocaleString('es-ES')} ${sym}`,
    currentLabel: `${Math.round(userTeam.budget).toLocaleString('es-ES')} ${sym}`,
    progressPct: financePct,
    status: financeOk ? 'cumplido' : userTeam.budget >= minSafeBudget * 0.5 ? 'en_riesgo' : 'fallido',
    rewardBudget: 20000,
  };

  // 3) Seasonal Wins Objective (Medium)
  const targetWins = Math.max(4, Math.round(totalSeasonMatches * (targetPos <= 2 ? 0.62 : 0.45)));
  const winsPct = clamp(Math.round((wins / targetWins) * 100), 0, 100);
  const winsRemainingPossible = Math.max(0, totalSeasonMatches - played);
  let winsStatus: BoardObjective['status'] = 'en_curso';
  if (wins >= targetWins) winsStatus = 'cumplido';
  else if (wins + winsRemainingPossible < targetWins) winsStatus = 'fallido';
  else if (played >= 4 && wins / Math.max(1, played) < (targetWins / Math.max(1, totalSeasonMatches)) * 0.7) {
    winsStatus = 'en_riesgo';
  }

  const winsObj: BoardObjective = {
    id: 'obj_wins',
    title: `Conseguir ${targetWins} victorias ligueras`,
    description: 'Mantener una dinámica ganadora que ilusione a la afición en el estadio.',
    category: 'Rendimiento',
    priority: 'Medio',
    targetLabel: `${targetWins} victorias`,
    currentLabel: `${wins} de ${targetWins} (${played} PJ)`,
    progressPct: winsPct,
    status: winsStatus,
    rewardBudget: 25000,
  };

  // 4) Squad Harmony & Morale Objective (Medium)
  const squad = career.database.players.filter((p) => p.teamId === userTeam.id);
  const avgMorale = squad.length
    ? Math.round(squad.reduce((s, p) => s + p.morale, 0) / squad.length)
    : 75;
  const moraleTarget = 75;
  const moraleObj: BoardObjective = {
    id: 'obj_morale',
    title: 'Buen Ambiente en el Vestuario',
    description: 'Mantener la moral media de la plantilla en un nivel competitivo para evitar fugas.',
    category: 'Plantilla',
    priority: 'Medio',
    targetLabel: `Moral media ≥ ${moraleTarget}%`,
    currentLabel: `${avgMorale}% actual`,
    progressPct: clamp(Math.round((avgMorale / moraleTarget) * 100), 10, 100),
    status: avgMorale >= moraleTarget ? 'cumplido' : avgMorale >= 62 ? 'en_curso' : 'en_riesgo',
    rewardBudget: 15000,
  };

  return [leagueObj, financeObj, winsObj, moraleObj];
}

export interface BoardDestinationOption {
  type: BoardRequestType;
  title: string;
  shortTitle: string;
  subtitle: string;
  minAmount: number;
  maxAmount: number;
  step: number;
  defaultAmount: number;
  disabledReason?: string;
}

export interface BoardEffortEvaluation {
  type: BoardRequestType;
  title: string;
  amount: number;
  chancePct: number;
  chanceLabel: 'Alta' | 'Media' | 'Baja';
  failConfidencePenalty: number;
  approveConfidenceDelta: number;
  effectSummary: string;
  canRequest: boolean;
  blockedReason?: string;
}

export function getBoardDestinationOptions(career: CareerState): BoardDestinationOption[] {
  const userTeam =
    career.database.teams.find((t) => t.id === career.userTeamId) || career.database.teams[0];
  const board =
    career.board ||
    createInitialBoardState(userTeam, career.database.teams, career.database.players);

  const rep = userTeam.reputation || 70;
  const maxTransfer = Math.round((80000 + rep * 900) / 5000) * 5000;
  const maxWage = Math.round((55000 + rep * 600) / 5000) * 5000;
  const maxTraining = Math.round((70000 + rep * 700) / 5000) * 5000;
  const maxScouting = Math.round((55000 + rep * 550) / 5000) * 5000;

  const facilityLevel = Math.max(
    board.trainingFacilityLevel || 1,
    career.facilities?.trainingGroundLevel || 1
  );
  const scoutingLevel = board.scoutingNetworkLevel || 1;
  const facilityMin = Math.min(maxTraining - 10000, Math.round((20000 + (facilityLevel - 1) * 10000) / 5000) * 5000);

  return [
    {
      type: 'transfer_budget',
      title: 'Presupuesto de Fichajes',
      shortTitle: 'Fichajes',
      subtitle: 'El importe aprobado entra directamente en caja para fichar y negociar traspasos.',
      minAmount: 10000,
      maxAmount: maxTransfer,
      step: 5000,
      defaultAmount: Math.round((maxTransfer * 0.35) / 5000) * 5000,
    },
    {
      type: 'wage_relief',
      title: 'Salarios y Renovaciones',
      shortTitle: 'Salarios / Renov.',
      subtitle: 'Refuerza la tesorería para renovaciones, primas salariales y sube +2% la moral del vestuario.',
      minAmount: 10000,
      maxAmount: maxWage,
      step: 5000,
      defaultAmount: Math.round((maxWage * 0.35) / 5000) * 5000,
    },
    {
      type: 'training_boost',
      title: 'Instalaciones de Entrenamiento',
      shortTitle: 'Instalaciones',
      subtitle: `Financia la mejora permanente de tus campos (+8% crecimiento diario por nivel). Actual: Nv.${facilityLevel}/5.`,
      minAmount: Math.max(15000, facilityMin),
      maxAmount: maxTraining,
      step: 5000,
      defaultAmount: Math.max(20000, facilityMin),
      disabledReason: facilityLevel >= 5 ? 'Tus instalaciones ya están al nivel máximo (5/5).' : undefined,
    },
    {
      type: 'scouting_budget',
      title: 'Red de Ojeo y Captación',
      shortTitle: 'Red de Ojeo',
      subtitle: `Aporta fondos para contratar ojeadores y sube tu Red de Ojeo (+4% conocimiento por informe). Actual: Nv.${scoutingLevel}/5.`,
      minAmount: 10000,
      maxAmount: maxScouting,
      step: 5000,
      defaultAmount: Math.round((maxScouting * 0.35) / 5000) * 5000,
    },
  ];
}

export function evaluateBoardEffortPreview(
  career: CareerState,
  type: BoardRequestType,
  rawAmount: number
): BoardEffortEvaluation {
  const userTeam =
    career.database.teams.find((t) => t.id === career.userTeamId) || career.database.teams[0];
  const board =
    career.board ||
    createInitialBoardState(userTeam, career.database.teams, career.database.players);
  const curDate = career.currentDate || CAREER_START_DATE;
  const sym = career.database.rules.currencySymbol;
  const winStatus = getTransferWindowStatus(curDate, career.deadlineHour, career.database.rules);

  const options = getBoardDestinationOptions(career);
  const opt = options.find((o) => o.type === type) || options[0];
  const amount = clamp(Math.round(rawAmount / opt.step) * opt.step, opt.minAmount, opt.maxAmount);

  const daysSinceLast = board.lastRequestDate ? diffDays(board.lastRequestDate, curDate) : 999;
  const cooldownLeft = Math.max(0, BOARD_REQUEST_COOLDOWN_DAYS - daysSinceLast);
  const seasonCapReached = board.requestsThisSeason >= MAX_FINANCIAL_REQUESTS_PER_SEASON;

  const commonBlock =
    opt.disabledReason ||
    (cooldownLeft > 0
      ? `Debes esperar ${cooldownLeft} ${cooldownLeft === 1 ? 'día' : 'días'} antes de hacer otra petición.`
      : seasonCapReached
      ? `Ya alcanzaste el límite de ${MAX_FINANCIAL_REQUESTS_PER_SEASON} esfuerzos económicos aprobados esta temporada.`
      : undefined);

  // Ratio of requested amount within [0..1]: asking more lowers approval chance smoothly!
  const span = Math.max(1, opt.maxAmount - opt.minAmount);
  const ambitionRatio = (amount - opt.minAmount) / span; // 0 = modest, 1 = maximum ambitious ask

  let contextBonus = 0;
  if (type === 'transfer_budget') {
    contextBonus = (winStatus.isOpen ? 15 : -12) + (userTeam.budget < 85000 ? 7 : -4);
  } else if (type === 'wage_relief') {
    contextBonus = userTeam.budget < 65000 ? 22 : -10;
  } else if (type === 'training_boost') {
    contextBonus = 10 - ((board.trainingFacilityLevel || 1) - 1) * 7;
  } else {
    contextBonus = 12 - ((board.scoutingNetworkLevel || 1) - 1) * 6;
  }

  const baseChance = (board.confidence - 18) * 1.12 + contextBonus - board.requestsThisSeason * 14;
  // Slider penalty: up to -48% when pushing slider all the way to max!
  const amountPenalty = ambitionRatio * 48;
  const chancePct = clamp(Math.round(baseChance - amountPenalty), 5, 95);
  const chanceLabel: 'Alta' | 'Media' | 'Baja' =
    chancePct >= 65 ? 'Alta' : chancePct >= 38 ? 'Media' : 'Baja';

  const failConfidencePenalty = ambitionRatio >= 0.7 ? 5 : ambitionRatio >= 0.35 ? 3 : 2;
  const approveConfidenceDelta =
    type === 'training_boost' || type === 'scouting_budget'
      ? 1
      : ambitionRatio >= 0.65
      ? -3
      : -1;

  let effectSummary = '';
  if (type === 'transfer_budget') {
    effectSummary = `+${amount.toLocaleString('es-ES')} ${sym} directos al presupuesto para fichajes.`;
  } else if (type === 'wage_relief') {
    effectSummary = `+${amount.toLocaleString('es-ES')} ${sym} para tesorería/renovaciones y +2% moral en la plantilla.`;
  } else if (type === 'training_boost') {
    const curLvl = board.trainingFacilityLevel || 1;
    const levelsGain = ambitionRatio >= 0.78 && curLvl <= 3 ? 2 : 1;
    const nextLvl = Math.min(5, curLvl + levelsGain);
    const surplus = Math.max(0, amount - opt.minAmount);
    effectSummary = `Sube Instalaciones a Nv.${nextLvl}/5 (+${(nextLvl - 1) * 8}% crecimiento diario)${
      surplus > 0 ? ` y +${Math.round(surplus * 0.4).toLocaleString('es-ES')} ${sym} remanentes al club.` : '.'
    }`;
  } else {
    const curSc = board.scoutingNetworkLevel || 1;
    const upgradeNetwork = curSc < 5 && amount >= opt.minAmount + 10000;
    effectSummary = `+${amount.toLocaleString('es-ES')} ${sym} para fichar ojeadores${
      upgradeNetwork ? ` y sube Red de Ojeo a Nv.${curSc + 1}/5 (+${curSc * 4}% conocimiento).` : '.'
    }`;
  }

  return {
    type,
    title: opt.title,
    amount,
    chancePct,
    chanceLabel,
    failConfidencePenalty,
    approveConfidenceDelta,
    effectSummary,
    canRequest: !commonBlock,
    blockedReason: commonBlock,
  };
}

export function processBoardEffortRequest(
  career: CareerState,
  type: BoardRequestType,
  rawAmount: number
): {
  nextCareer: CareerState;
  approved: boolean;
  title: string;
  message: string;
  detail: string;
} {
  const chosen = evaluateBoardEffortPreview(career, type, rawAmount);
  if (!chosen.canRequest) {
    return {
      nextCareer: career,
      approved: false,
      title: 'Petición no disponible',
      message: chosen.blockedReason || 'No es posible realizar esta petición ahora mismo.',
      detail: 'Vuelve a intentarlo cuando se cumplan las condiciones de la junta directiva.',
    };
  }

  const next = structuredClone(career);
  const userTeam =
    next.database.teams.find((t) => t.id === next.userTeamId) || next.database.teams[0];
  if (!next.board) {
    next.board = createInitialBoardState(userTeam, next.database.teams, next.database.players);
  }
  const board = next.board;
  const curDate = next.currentDate || CAREER_START_DATE;
  const sym = next.database.rules.currencySymbol;
  const dateLabel = formatShortDate(curDate, next.deadlineHour);

  const roll = Math.random() * 100;
  const approved = roll < chosen.chancePct;

  board.lastRequestDate = curDate;

  let responseText = '';
  let detailText = '';
  let cashAdded = 0;

  if (approved) {
    board.requestsThisSeason += 1;
    board.confidence = clamp(board.confidence + chosen.approveConfidenceDelta, 10, 100);

    if (type === 'transfer_budget') {
      cashAdded = chosen.amount;
      userTeam.budget += cashAdded;
      board.extraBudgetGrantedThisSeason += cashAdded;
      responseText = `La directiva aprueba un esfuerzo de ${cashAdded.toLocaleString('es-ES')} ${sym} destinado a Fichajes.`;
      detailText = `Ingresados +${cashAdded.toLocaleString('es-ES')} ${sym} en tu presupuesto. ${
        chosen.approveConfidenceDelta < 0
          ? `La inversión aumenta la exigencia sobre tus resultados (${chosen.approveConfidenceDelta}% margen de confianza).`
          : ''
      }`;
    } else if (type === 'wage_relief') {
      cashAdded = chosen.amount;
      userTeam.budget += cashAdded;
      board.extraBudgetGrantedThisSeason += cashAdded;
      next.database.players.forEach((p) => {
        if (p.teamId === userTeam.id) p.morale = clamp(p.morale + 2, 10, 100);
      });
      responseText = `La junta autoriza ${cashAdded.toLocaleString('es-ES')} ${sym} para Salarios y Renovaciones.`;
      detailText = `Ingresados +${cashAdded.toLocaleString('es-ES')} ${sym} y +2% de moral en toda la plantilla por estabilidad contractual.`;
    } else if (type === 'training_boost') {
      const opt = getBoardDestinationOptions(career).find((o) => o.type === 'training_boost')!;
      const span = Math.max(1, opt.maxAmount - opt.minAmount);
      const ambitionRatio = (chosen.amount - opt.minAmount) / span;
      const levelsGain = ambitionRatio >= 0.78 && board.trainingFacilityLevel <= 3 ? 2 : 1;
      board.trainingFacilityLevel = Math.min(5, board.trainingFacilityLevel + levelsGain);
      if (next.facilities) {
        next.facilities.trainingGroundLevel = Math.max(
          next.facilities.trainingGroundLevel,
          board.trainingFacilityLevel
        );
      }
      const surplus = Math.round(Math.max(0, chosen.amount - opt.minAmount) * 0.4);
      if (surplus > 0) {
        cashAdded = surplus;
        userTeam.budget += surplus;
      }
      board.extraBudgetGrantedThisSeason += chosen.amount;
      responseText = `¡Aprobado! La directiva invierte ${chosen.amount.toLocaleString('es-ES')} ${sym} en Instalaciones de Entrenamiento (Nv.${board.trainingFacilityLevel}/5).`;
      detailText = `Tus jugadores reciben un bono permanente de +${(board.trainingFacilityLevel - 1) * 8}% en el crecimiento diario${
        surplus > 0 ? ` y +${surplus.toLocaleString('es-ES')} ${sym} extra para el club.` : '.'
      }`;
    } else {
      cashAdded = chosen.amount;
      userTeam.budget += cashAdded;
      board.extraBudgetGrantedThisSeason += cashAdded;
      const curSc = board.scoutingNetworkLevel || 1;
      const opt = getBoardDestinationOptions(career).find((o) => o.type === 'scouting_budget')!;
      const upgraded = curSc < 5 && chosen.amount >= opt.minAmount + 10000;
      if (upgraded) {
        board.scoutingNetworkLevel = curSc + 1;
      }
      responseText = `La directiva aprueba ${cashAdded.toLocaleString('es-ES')} ${sym} para ampliar la Red de Ojeo.`;
      detailText = `Ingresados +${cashAdded.toLocaleString('es-ES')} ${sym} en caja para contratar ojeadores${
        upgraded
          ? ` y Red de Ojeo subida a Nv.${board.scoutingNetworkLevel}/5 (+${(board.scoutingNetworkLevel! - 1) * 4}% conocimiento extra por informe).`
          : '.'
      }`;
    }
  } else {
    board.confidence = clamp(board.confidence - chosen.failConfidencePenalty, 10, 100);
    responseText = `La directiva rechaza el esfuerzo económico de ${chosen.amount.toLocaleString('es-ES')} ${sym} para ${chosen.title}.`;
    detailText = `La junta consideró demasiado arriesgada la cifra solicitada (${chosen.chancePct}% de opciones). Confianza -${chosen.failConfidencePenalty}%. Próxima reunión disponible en ${BOARD_REQUEST_COOLDOWN_DAYS} días.`;
  }

  const record: BoardRequestRecord = {
    id: generateId('breq'),
    date: curDate,
    type,
    title: `${chosen.title} (${chosen.amount.toLocaleString('es-ES')} ${sym})`,
    requestedAmount: chosen.amount,
    amountGranted: approved ? chosen.amount : undefined,
    approved,
    boardResponse: responseText,
  };
  board.requestsHistory = [record, ...(board.requestsHistory || [])].slice(0, 15);

  next.inbox.unshift({
    id: generateId('msg'),
    dateLabel,
    sender: `Directiva de ${userTeam.name}`,
    subject: approved
      ? `✅ Esfuerzo económico aprobado: ${chosen.title}`
      : `❌ Esfuerzo económico rechazado: ${chosen.title}`,
    body: `${responseText} ${detailText}`,
    category: 'Directiva',
    read: false,
  });

  return {
    nextCareer: next,
    approved,
    title: approved ? '¡Directiva: Esfuerzo Aprobado!' : 'Directiva: Petición Rechazada',
    message: responseText,
    detail: detailText,
  };
}

export function applyMatchResultToBoardConfidence(
  career: CareerState,
  homeTeamId: string,
  awayTeamId: string,
  homeGoals: number,
  awayGoals: number
): void {
  const userTeam = career.database.teams.find((t) => t.id === career.userTeamId);
  if (!userTeam) return;
  if (homeTeamId !== userTeam.id && awayTeamId !== userTeam.id) return;

  if (!career.board) {
    career.board = createInitialBoardState(userTeam, career.database.teams, career.database.players);
  }

  const isHome = homeTeamId === userTeam.id;
  const userGoals = isHome ? homeGoals : awayGoals;
  const oppGoals = isHome ? awayGoals : homeGoals;
  const oppId = isHome ? awayTeamId : homeTeamId;
  const oppTeam = career.database.teams.find((t) => t.id === oppId);

  const userOvr = calculateTeamOverall(userTeam, career.database.players).overall;
  const oppOvr = oppTeam ? calculateTeamOverall(oppTeam, career.database.players).overall : userOvr;
  const isUnderdog = oppOvr - userOvr >= 3;

  if (userGoals > oppGoals) {
    const bonus = (userGoals - oppGoals >= 2 ? 1 : 0) + (isUnderdog ? 2 : 0);
    career.board.confidence = clamp(career.board.confidence + 3 + bonus, 5, 100);
    career.board.fanSupport = clamp(career.board.fanSupport + 4 + bonus, 5, 100);
  } else if (userGoals === oppGoals) {
    const delta = isUnderdog ? 1 : -2;
    career.board.confidence = clamp(career.board.confidence + delta, 5, 100);
    career.board.fanSupport = clamp(career.board.fanSupport + (isUnderdog ? 2 : -1), 5, 100);
  } else {
    const heavy = oppGoals - userGoals >= 3 ? 3 : oppGoals - userGoals >= 2 ? 1 : 0;
    const expectedWinPenalty = oppOvr + 3 < userOvr ? 2 : 0;
    career.board.confidence = clamp(
      career.board.confidence - (5 + heavy + expectedWinPenalty),
      5,
      100
    );
    career.board.fanSupport = clamp(career.board.fanSupport - (5 + heavy), 5, 100);
  }
}

export interface BoardStatusCheckResult {
  event: 'none' | 'ultimatum_issued' | 'ultimatum_lifted' | 'sacked';
  headline?: string;
  detail?: string;
}

/**
 * Evaluates whether the Board issues an ultimatum, lifts an existing ultimatum,
 * or sacks the manager due to critically low confidence.
 */
export function evaluateBoardJobSecurityInPlace(
  career: CareerState,
  context: 'match' | 'board_request' | 'press' | 'season_end'
): BoardStatusCheckResult {
  if (career.careerMode === 'national') return { event: 'none' };
  const userTeam = career.database.teams.find((t) => t.id === career.userTeamId);
  if (!userTeam) return { event: 'none' };

  if (!career.board) {
    career.board = createInitialBoardState(userTeam, career.database.teams, career.database.players);
  }
  const board = career.board;
  if (board.sacked) return { event: 'none' };

  const curDate = career.currentDate || CAREER_START_DATE;
  const dateLabel = formatShortDate(curDate, career.deadlineHour);

  // 1) Check if an active ultimatum was overcome!
  if (board.warningIssued && board.confidence >= BOARD_SAFE_RECOVERY_THRESHOLD) {
    board.warningIssued = false;
    board.warningMatchesRemaining = 0;
    const msg = `La directiva de ${userTeam.name} retira el ultimátum tras recuperar la confianza (${board.confidence}%).`;
    career.inbox.unshift({
      id: generateId('msg'),
      dateLabel,
      sender: `Directiva de ${userTeam.name}`,
      subject: `✅ Ultimátum superado: sigues al frente de ${userTeam.name}`,
      body: `${msg} El club confía en que mantengas esta buena dinámica para cumplir los objetivos de la temporada.`,
      category: 'Directiva',
      read: false,
    });
    return { event: 'ultimatum_lifted', headline: msg };
  }

  // 2) Decrement remaining matches on ultimatum when an official match finishes
  if (context === 'match' && board.warningIssued) {
    board.warningMatchesRemaining = Math.max(0, (board.warningMatchesRemaining ?? 1) - 1);
  }

  // 3) Check for SACKING conditions
  const immediateCollapse = board.confidence <= BOARD_IMMEDIATE_SACK_THRESHOLD;
  const ultimatumExpired =
    context === 'match' &&
    Boolean(board.warningIssued) &&
    (board.warningMatchesRemaining ?? 0) <= 0 &&
    board.confidence < BOARD_SAFE_RECOVERY_THRESHOLD;
  const failedSeasonReview = context === 'season_end' && board.confidence <= 25;

  if (immediateCollapse || ultimatumExpired || failedSeasonReview) {
    const reason = immediateCollapse
      ? `La confianza de la junta directiva se desplomó hasta un crítico ${board.confidence}%, haciendo insostenible tu continuidad en el banquillo.`
      : ultimatumExpired
      ? `No lograste revertir la situación durante el ultimátum de ${BOARD_ULTIMATUM_MATCHES} partidos oficiales (confianza final: ${board.confidence}%).`
      : `Tras el balance de final de temporada, la directiva consideró insuficientes los resultados obtenidos (confianza final: ${board.confidence}%).`;

    board.sacked = true;
    board.warningIssued = false;
    board.warningMatchesRemaining = 0;
    board.sackedDate = curDate;
    board.sackedClubName = userTeam.name;
    board.sackedReason = reason;
    board.sackedCount = (board.sackedCount || 0) + 1;

    career.inbox.unshift({
      id: generateId('msg'),
      dateLabel,
      sender: `Presidencia de ${userTeam.name}`,
      subject: `🚨 COMUNICADO OFICIAL: ${userTeam.name} prescinde de ${career.managerName}`,
      body: `La Junta Directiva de ${userTeam.name} ha decidido cesarte con efecto inmediato. ${reason}`,
      category: 'Directiva',
      read: false,
    });

    return {
      event: 'sacked',
      headline: `🚨 Has sido despedido de ${userTeam.name}`,
      detail: reason,
    };
  }

  // 4) Check for issuing a new ULTIMATUM (when confidence <= 30%)
  if (!board.warningIssued && board.confidence <= BOARD_ULTIMATUM_THRESHOLD) {
    board.warningIssued = true;
    board.warningMatchesRemaining = BOARD_ULTIMATUM_MATCHES;
    const detail = `La directiva de ${userTeam.name} te da un ultimátum de ${BOARD_ULTIMATUM_MATCHES} partidos oficiales para superar el ${BOARD_SAFE_RECOVERY_THRESHOLD}% de confianza (actual: ${board.confidence}%) o serás despedido.`;

    career.inbox.unshift({
      id: generateId('msg'),
      dateLabel,
      sender: `Directiva de ${userTeam.name}`,
      subject: `🚨 ULTIMÁTUM DE LA DIRECTIVA (${BOARD_ULTIMATUM_MATCHES} partidos de margen)`,
      body: `${detail} Si tu confianza cae al ${BOARD_IMMEDIATE_SACK_THRESHOLD}% o menos, la destitución será inmediata.`,
      category: 'Directiva',
      read: false,
    });

    return {
      event: 'ultimatum_issued',
      headline: `🚨 Último aviso de la directiva (${BOARD_ULTIMATUM_MATCHES} partidos)`,
      detail,
    };
  }

  return { event: 'none' };
}

/**
 * Generates up to 3 rescue job offers from other clubs when a manager is sacked.
 */
export function getRescueClubOffers(career: CareerState): Team[] {
  const others = career.database.teams.filter((t) => t.id !== career.userTeamId);
  if (others.length === 0) return [];
  // Prefer clubs with lower or mid reputation willing to take a chance on a free manager
  const sorted = [...others].sort(
    (a, b) =>
      calculateTeamOverall(a, career.database.players).overall -
      calculateTeamOverall(b, career.database.players).overall
  );
  // Pick 2 lower/mid clubs + 1 higher-mid club for variety
  const picks: Team[] = [];
  if (sorted[0]) picks.push(sorted[0]);
  if (sorted[Math.floor(sorted.length / 2)] && !picks.includes(sorted[Math.floor(sorted.length / 2)])) {
    picks.push(sorted[Math.floor(sorted.length / 2)]);
  }
  if (sorted[1] && !picks.includes(sorted[1])) picks.push(sorted[1]);
  return picks.slice(0, 3);
}
