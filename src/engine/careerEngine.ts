import {
  CareerMode,
  CareerState,
  Competition,
  DailyTrainingLogEntry,
  DayOfWeekKey,
  Fixture,
  GameDatabase,
  InboxMessage,
  IncomingOffer,
  ManagerJobOffer,
  MatchEvent,
  Player,
  StandingRow,
  TrainingFocus,
  TrainingIntensity,
  WeeklyTrainingSchedule,
} from '../types/game';
import {
  autoPickLineup,
  calculatePlayerOverall,
  clamp,
  generateId,
  getElementMultiplier,
  normalizePlayerAttributes,
  resolvePlayerNationality,
} from './utils';
import { runLivingTransferMarketTick } from './transferMarketAI';
import { computeScoutingReportResult } from './scoutingEngine';
import {
  createInitialBoardState,
  evaluateBoardJobSecurityInPlace,
  evaluateBoardObjectives,
} from './boardEngine';
import {
  advanceInternationalCalendarInPlace,
  createInitialInternationalState,
  resetInternationalForNewSeason,
} from './internationalEngine';
import {
  advanceContinentalCalendarInPlace,
  createInitialContinentalState,
  DEFAULT_CONTINENTAL_COMPETITIONS,
  resetContinentalForNewSeason,
} from './continentalEngine';
import {
  advanceDomesticCupsInPlace,
  createDomesticCupsForSeason,
  DEFAULT_DOMESTIC_CUPS,
  ensureCupPenaltyTiebreaker,
} from './domesticCupEngine';
import {
  createInitialFacilitiesState,
  getInfirmaryEffects,
  getTrainingGroundEffects,
} from './facilitiesEngine';
import {
  createPreMatchPressConference,
  createPresentationPressConference,
} from './pressEngine';
import { runJobOffersTickInPlace } from './jobOffersEngine';
import { INITIAL_SCOUTS } from '../data/initialDatabase';
import {
  addDays,
  CAREER_START_DATE,
  formatShortDate,
  generateSeasonRoundDates,
  getDayOfWeek,
  getSeasonLabel,
  getSeasonStartYearFromDate,
  getWeekdayNameEs,
  isDeadlineDate,
  isSeasonEndDate,
  parseIsoDate,
  toIsoDate,
} from './calendarEngine';

export function createDefaultWeeklyTrainingPlan(): WeeklyTrainingSchedule {
  return {
    1: { focus: 'Físico', intensity: 'Normal' }, // Lunes
    2: { focus: 'Tiro', intensity: 'Normal' }, // Martes
    3: { focus: 'Supertécnicas', intensity: 'Intenso' }, // Miércoles
    4: { focus: 'Regate', intensity: 'Normal' }, // Jueves
    5: { focus: 'Defensa', intensity: 'Suave' }, // Viernes
    6: { focus: 'Descanso', intensity: 'Suave' }, // Sábado
    0: { focus: 'Descanso', intensity: 'Suave' }, // Domingo
  };
}

export const WEEKLY_TRAINING_PRESETS: {
  id: string;
  name: string;
  desc: string;
  plan: WeeklyTrainingSchedule;
}[] = [
  {
    id: 'balanced',
    name: 'Equilibrado',
    desc: 'Trabajo variado de lunes a viernes y descanso el fin de semana.',
    plan: createDefaultWeeklyTrainingPlan(),
  },
  {
    id: 'preseason',
    name: 'Pretemporada Extrema',
    desc: 'Alta carga física, tiro, regate y supertécnicas. Solo domingo libre.',
    plan: {
      1: { focus: 'Físico', intensity: 'Intenso' },
      2: { focus: 'Tiro', intensity: 'Intenso' },
      3: { focus: 'Regate', intensity: 'Normal' },
      4: { focus: 'Defensa', intensity: 'Intenso' },
      5: { focus: 'Supertécnicas', intensity: 'Intenso' },
      6: { focus: 'Portería', intensity: 'Normal' },
      0: { focus: 'Descanso', intensity: 'Suave' },
    },
  },
  {
    id: 'attack_hissatsu',
    name: 'Ataque y Supertécnicas',
    desc: 'Enfoque ofensivo con énfasis en Tiro, Regate, Suerte y PT.',
    plan: {
      1: { focus: 'Regate', intensity: 'Normal' },
      2: { focus: 'Tiro', intensity: 'Intenso' },
      3: { focus: 'Supertécnicas', intensity: 'Intenso' },
      4: { focus: 'Tiro', intensity: 'Normal' },
      5: { focus: 'Portería', intensity: 'Suave' },
      6: { focus: 'Descanso', intensity: 'Suave' },
      0: { focus: 'Descanso', intensity: 'Suave' },
    },
  },
  {
    id: 'recovery',
    name: 'Recuperación / Ligero',
    desc: 'Ideal en semanas exigentes para recuperar forma física y moral.',
    plan: {
      1: { focus: 'Descanso', intensity: 'Suave' },
      2: { focus: 'Regate', intensity: 'Suave' },
      3: { focus: 'Supertécnicas', intensity: 'Normal' },
      4: { focus: 'Descanso', intensity: 'Suave' },
      5: { focus: 'Defensa', intensity: 'Suave' },
      6: { focus: 'Descanso', intensity: 'Suave' },
      0: { focus: 'Descanso', intensity: 'Suave' },
    },
  },
];

export function generateLeagueFixtures(
  competition: Competition,
  seasonStartYear = 2026
): Fixture[] {
  const teamIds = [...competition.teamIds];
  if (teamIds.length < 2) return [];

  const list = [...teamIds];
  if (list.length % 2 !== 0) {
    list.push('BYE');
  }

  const n = list.length;
  const totalSingleRounds = n - 1;
  const half = n / 2;
  const firstLeg: Fixture[] = [];

  for (let round = 0; round < totalSingleRounds; round++) {
    for (let i = 0; i < half; i++) {
      const home = list[i];
      const away = list[n - 1 - i];
      if (home !== 'BYE' && away !== 'BYE') {
        const swap = round % 2 === 1 && i === 0;
        firstLeg.push({
          id: generateId('fix'),
          competitionId: competition.id,
          round: round + 1,
          homeTeamId: swap ? away : home,
          awayTeamId: swap ? home : away,
          played: false,
          homeGoals: 0,
          awayGoals: 0,
          events: [],
        });
      }
    }
    const last = list.pop()!;
    list.splice(1, 0, last);
  }

  const allFixtures =
    competition.rounds === 1
      ? firstLeg
      : [
          ...firstLeg,
          ...firstLeg.map((f) => ({
            ...f,
            id: generateId('fix'),
            round: f.round + totalSingleRounds,
            homeTeamId: f.awayTeamId,
            awayTeamId: f.homeTeamId,
          })),
        ];

  const totalRounds = Math.max(1, ...allFixtures.map((f) => f.round));
  const roundDates = generateSeasonRoundDates(seasonStartYear, totalRounds);

  return allFixtures.map((f) => ({
    ...f,
    date: roundDates[f.round - 1] || toIsoDate(seasonStartYear, 8, 23),
  }));
}

export function ensureCareerCalendar(career: CareerState): CareerState {
  const needsCalendar =
    !career.currentDate || !career.seasonStartYear || !career.fixtures.every((f) => Boolean(f.date));
  const needsScouts = !career.database.scouts || career.database.scouts.length === 0;
  const needsAttrMigration = career.database.players.some(
    (p) =>
      typeof p.attributes?.control !== 'number' ||
      typeof p.attributes?.luck !== 'number' ||
      !p.nationality
  );
  const needsWeeklyPlan = !career.weeklyTrainingPlan || typeof career.autoTraining !== 'boolean';
  const needsBoard = !career.board;
  const needsFacilities = !career.facilities;
  const needsInternational = !career.international;
  const needsContinental = !career.continental;
  const needsDomesticCups = !career.domesticCups;
  const needsPress = !career.pendingPressConferences || !career.pressHistory;
  if (
    !needsCalendar &&
    !needsScouts &&
    !needsAttrMigration &&
    !needsWeeklyPlan &&
    !needsBoard &&
    !needsFacilities &&
    !needsInternational &&
    !needsContinental &&
    !needsDomesticCups &&
    !needsPress &&
    career.scoutedPlayers &&
    career.activeScouting &&
    career.trainingLog
  ) {
    return career;
  }
  const next = structuredClone(career);
  if (needsAttrMigration) {
    next.database.players.forEach((p) => {
      p.attributes = normalizePlayerAttributes(
        p.attributes as unknown as Record<string, number>,
        p.position
      );
      p.nationality = resolvePlayerNationality(p.id, p.nationality);
    });
  }
  if (!next.database.scouts || next.database.scouts.length === 0) {
    next.database.scouts = structuredClone(INITIAL_SCOUTS);
  }
  if (!next.scoutedPlayers) next.scoutedPlayers = {};
  if (!next.activeScouting) next.activeScouting = [];
  if (!next.incomingOffers) next.incomingOffers = [];
  if (!next.jobOffers) next.jobOffers = [];
  if (!next.weeklyTrainingPlan) next.weeklyTrainingPlan = createDefaultWeeklyTrainingPlan();
  if (typeof next.autoTraining !== 'boolean') next.autoTraining = true;
  if (!next.trainingLog) next.trainingLog = [];
  if (next.lastTrainedDate === undefined) next.lastTrainedDate = null;
  if (!next.board) {
    const uTeam = next.database.teams.find((t) => t.id === next.userTeamId) || next.database.teams[0];
    next.board = createInitialBoardState(uTeam, next.database.teams, next.database.players);
  }
  if (!next.facilities) {
    const uTeam = next.database.teams.find((t) => t.id === next.userTeamId) || next.database.teams[0];
    next.facilities = createInitialFacilitiesState(uTeam, next.board?.trainingFacilityLevel || 1);
  } else {
    const syncedTrainLvl = Math.max(
      next.facilities.trainingGroundLevel || 1,
      next.board?.trainingFacilityLevel || 1
    );
    next.facilities.trainingGroundLevel = syncedTrainLvl;
    if (next.board) next.board.trainingFacilityLevel = syncedTrainLvl;
  }
  if (!next.international) {
    next.international = createInitialInternationalState(
      next.database.players,
      next.seasonStartYear || 2026,
      next.database
    );
  }
  if (!next.database.continentalCompetitions) {
    next.database.continentalCompetitions = structuredClone(DEFAULT_CONTINENTAL_COMPETITIONS);
  }
  if (!next.continental) {
    next.continental = createInitialContinentalState(
      next.database,
      next.seasonStartYear || 2026
    );
  }
  if (next.database.domesticCups === undefined) {
    next.database.domesticCups = structuredClone(DEFAULT_DOMESTIC_CUPS);
  }
  if (!next.domesticCups) {
    const cupInit = createDomesticCupsForSeason(
      next.database,
      next.seasonStartYear || 2026
    );
    next.domesticCups = cupInit.state;
    next.fixtures.push(...cupInit.fixtures);
  }
  if (!next.pendingPressConferences) next.pendingPressConferences = [];
  if (!next.pressHistory) next.pressHistory = [];

  if (needsCalendar) {
    const startYear = next.seasonStartYear || 2026 + Math.max(0, (next.season || 1) - 1);
    next.seasonStartYear = startYear;
    next.currentDate = next.currentDate || toIsoDate(startYear, 7, 1);
    next.deadlineHour = isDeadlineDate(next.currentDate) ? (next.deadlineHour ?? 0) : null;

    const maxRound = Math.max(1, ...next.fixtures.map((f) => f.round));
    const dates = generateSeasonRoundDates(startYear, maxRound);
    next.fixtures.forEach((f) => {
      if (!f.date) {
        f.date = dates[f.round - 1] || toIsoDate(startYear, 8, 23);
      }
    });
  }
  return next;
}

export function computeStandings(competition: Competition, fixtures: Fixture[]): StandingRow[] {
  const map = new Map<string, StandingRow>();
  for (const tid of competition.teamIds) {
    map.set(tid, {
      teamId: tid,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      goalDiff: 0,
      points: 0,
      form: [],
    });
  }

  const compFixtures = fixtures
    .filter((f) => f.competitionId === competition.id && f.played)
    .sort((a, b) => a.round - b.round);

  for (const f of compFixtures) {
    const home = map.get(f.homeTeamId);
    const away = map.get(f.awayTeamId);
    if (!home || !away) continue;

    home.played += 1;
    away.played += 1;
    home.goalsFor += f.homeGoals;
    home.goalsAgainst += f.awayGoals;
    away.goalsFor += f.awayGoals;
    away.goalsAgainst += f.homeGoals;

    if (f.homeGoals > f.awayGoals) {
      home.won += 1;
      home.points += competition.pointsForWin;
      home.form.push('W');
      away.lost += 1;
      away.points += competition.pointsForLoss;
      away.form.push('L');
    } else if (f.homeGoals < f.awayGoals) {
      away.won += 1;
      away.points += competition.pointsForWin;
      away.form.push('W');
      home.lost += 1;
      home.points += competition.pointsForLoss;
      home.form.push('L');
    } else {
      home.drawn += 1;
      away.drawn += 1;
      home.points += competition.pointsForDraw;
      away.points += competition.pointsForDraw;
      home.form.push('D');
      away.form.push('D');
    }
  }

  const rows = Array.from(map.values()).map((r) => ({
    ...r,
    goalDiff: r.goalsFor - r.goalsAgainst,
    form: r.form.slice(-5),
  }));

  rows.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.goalDiff !== a.goalDiff) return b.goalDiff - a.goalDiff;
    if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
    return a.teamId.localeCompare(b.teamId);
  });

  return rows;
}

export function createNewCareer(
  baseDb: GameDatabase,
  userTeamId: string,
  managerName = 'Entrenador',
  saveName = 'Mi Carrera Fútbol Frontier',
  options?: { careerMode?: CareerMode; managedNationalTeamId?: string | null }
): CareerState {
  const db: GameDatabase = structuredClone(baseDb);
  const careerMode: CareerMode = options?.careerMode || 'club';
  const managedNationalTeamId =
    careerMode === 'club' ? null : (options?.managedNationalTeamId || db.nationalTeams?.[0]?.id || 'nt_japan');

  db.players.forEach((p) => {
    p.fitness = 96;
    p.morale = 80;
    p.seasonStats = { matches: 0, goals: 0, assists: 0, saves: 0, hissatsuUsed: 0, ratingSum: 0 };
  });

  db.teams.forEach((t) => {
    const validLineup = t.lineup.filter((pid) => db.players.some((p) => p.id === pid && p.teamId === t.id));
    if (validLineup.length < 11) {
      const picked = autoPickLineup(t, db);
      t.lineup = picked.lineup;
      t.bench = picked.bench;
    }
  });

  const seasonStartYear = 2026;
  const startDate = CAREER_START_DATE; // 2026-07-01

  const fixtures: Fixture[] = [];
  for (const comp of db.competitions) {
    fixtures.push(...generateLeagueFixtures(comp, seasonStartYear));
  }
  const cupSetup = createDomesticCupsForSeason(db, seasonStartYear);
  fixtures.push(...cupSetup.fixtures);

  const userTeam = db.teams.find((t) => t.id === userTeamId) || db.teams[0];
  const international = createInitialInternationalState(
    db.players,
    seasonStartYear,
    db,
    managedNationalTeamId
  );
  const managedNt = managedNationalTeamId
    ? international.teams.find((t) => t.id === managedNationalTeamId)
    : null;

  const welcomeInbox: InboxMessage[] =
    careerMode === 'national' && managedNt
      ? [
          {
            id: generateId('msg'),
            dateLabel: formatShortDate(startDate),
            sender: `Federación de ${managedNt.country}`,
            subject: `¡Bienvenido como Seleccionador de ${managedNt.name} (${getSeasonLabel(seasonStartYear)})!`,
            body: `Hola ${managerName}. Has sido nombrado oficialmente Seleccionador Nacional de ${managedNt.name} (${managedNt.country}). Tu calendario incluye las ventanas internacionales y el gran Mundial Fútbol Frontier Internacional (FFI) en junio. Las ligas de clubes avanzarán automáticamente para que puedas seguir el estado de forma de los jugadores.`,
            category: 'Directiva',
            read: false,
          },
        ]
      : [
          {
            id: generateId('msg'),
            dateLabel: formatShortDate(startDate),
            sender: `Directiva de ${userTeam.name}`,
            subject: `¡Bienvenido a ${userTeam.name} · Temporada 2026/27!`,
            body: `Hola ${managerName}. Hoy, 1 de julio de 2026, arranca oficialmente la temporada 2026/27 que finalizará el 30 de junio de 2027.${
              careerMode === 'both' && managedNt
                ? ` Además, compaginarás el club con el cargo de Seleccionador Nacional de ${managedNt.name} (${managedNt.country}) en los torneos FFI.`
                : ''
            } La liga comienza a finales de agosto; aprovecha julio y agosto para entrenar y reforzar la plantilla.`,
            category: 'Directiva',
            read: false,
          },
          {
            id: generateId('msg'),
            dateLabel: formatShortDate(startDate),
            sender: 'Dirección Deportiva',
            subject: '☀️ Mercado de Verano ABIERTO (1 Jul – 31 Ago)',
            body: `El mercado de fichajes de verano permanecerá abierto desde hoy 1 de julio hasta el 31 de agosto (con las últimas 24 horas avanzando hora a hora). Recuerda contratar ojeadores en la pestaña Ojeo para descubrir los atributos, potencial y supertécnicas reales de los jugadores de otros clubes.`,
            category: 'Fichajes',
            read: false,
          },
        ];

  const initialCareer: CareerState = {
    saveId: generateId('save'),
    updatedAt: new Date().toISOString(),
    saveName,
    managerName,
    careerMode,
    userTeamId: userTeam.id,
    managedNationalTeamId: managedNt ? managedNt.id : null,
    season: 1,
    seasonStartYear,
    currentDate: startDate,
    deadlineHour: null,
    currentRound: 1,
    week: 1,
    trainingFocus: 'Supertécnicas',
    trainingIntensity: 'Intenso',
    trainedThisWeek: false,
    weeklyTrainingPlan: createDefaultWeeklyTrainingPlan(),
    autoTraining: true,
    lastTrainedDate: null,
    trainingLog: [],
    fixtures,
    inbox: welcomeInbox,
    transferHistory: [],
    incomingOffers: [],
    jobOffers: [],
    scoutedPlayers: {},
    activeScouting: [],
    board: createInitialBoardState(userTeam, db.teams, db.players),
    facilities: createInitialFacilitiesState(userTeam, 1),
    international,
    continental: createInitialContinentalState(db, seasonStartYear),
    domesticCups: cupSetup.state,
    pendingPressConferences: [],
    pressHistory: [],
    database: db,
  };

  initialCareer.pendingPressConferences = [createPresentationPressConference(initialCareer)];
  return initialCareer;
}

export interface QuickSimSummary {
  homeGoals: number;
  awayGoals: number;
  events: MatchEvent[];
  playerUpdates: Record<
    string,
    {
      goals: number;
      assists: number;
      saves: number;
      hissatsuUsed: number;
      rating: number;
      fitnessDrop: number;
    }
  >;
}

export function simulateQuickMatch(fixture: Fixture, db: GameDatabase): QuickSimSummary {
  const homeTeam = db.teams.find((t) => t.id === fixture.homeTeamId);
  const awayTeam = db.teams.find((t) => t.id === fixture.awayTeamId);
  const duration = db.rules.matchDurationMinutes || 60;

  if (!homeTeam || !awayTeam) {
    return { homeGoals: 0, awayGoals: 0, events: [], playerUpdates: {} };
  }

  const getLineupPlayers = (ids: string[]) =>
    ids.map((id) => db.players.find((p) => p.id === id)).filter((p): p is Player => Boolean(p));

  const homePlayers = getLineupPlayers(homeTeam.lineup);
  const awayPlayers = getLineupPlayers(awayTeam.lineup);

  const playerUpdates: QuickSimSummary['playerUpdates'] = {};
  for (const p of [...homePlayers, ...awayPlayers]) {
    playerUpdates[p.id] = {
      goals: 0,
      assists: 0,
      saves: 0,
      hissatsuUsed: 0,
      rating: 6.5,
      fitnessDrop: Math.round((8 + Math.random() * 8) * db.rules.peDrainMultiplier),
    };
  }

  const teamPower = (players: Player[], isHome: boolean) => {
    const avg = players.length
      ? players.reduce((s, p) => s + calculatePlayerOverall(p) * (0.75 + p.fitness * 0.0025), 0) / players.length
      : 70;
    return avg + (isHome ? 2.5 : 0);
  };

  const homePow = teamPower(homePlayers, true);
  const awayPow = teamPower(awayPlayers, false);
  const events: MatchEvent[] = [];
  let homeGoals = 0;
  let awayGoals = 0;

  const chances = 8 + Math.floor(Math.random() * 6);
  const usedMinutes = new Set<number>();

  for (let i = 0; i < chances; i++) {
    let min = Math.max(
      2,
      Math.min(duration - 1, Math.round(((i + 0.5) / chances) * duration + (Math.random() * 4 - 2)))
    );
    while (usedMinutes.has(min) && min < duration) min++;
    usedMinutes.add(min);

    const homeChanceProb = clamp(0.5 + (homePow - awayPow) * 0.02, 0.25, 0.75);
    const isHomeAttack = Math.random() < homeChanceProb;
    const atkPlayers = isHomeAttack ? homePlayers : awayPlayers;
    const defPlayers = isHomeAttack ? awayPlayers : homePlayers;
    const atkTeam = isHomeAttack ? homeTeam : awayTeam;

    const shooters = atkPlayers.filter((p) => p.position === 'DL' || p.position === 'MC');
    const shooter = shooters[Math.floor(Math.random() * shooters.length)] || atkPlayers[atkPlayers.length - 1];
    const gk = defPlayers.find((p) => p.position === 'PR') || defPlayers[0];
    if (!shooter || !gk) continue;

    const shootHissatsu = shooter.hissatsuIds
      .map((hid) => db.hissatsus.find((h) => h.id === hid))
      .find((h) => h && h.category === 'Tiro');
    const saveHissatsu = gk.hissatsuIds
      .map((hid) => db.hissatsus.find((h) => h.id === hid))
      .find((h) => h && h.category === 'Parada');

    const useShootHissatsu = Boolean(shootHissatsu && Math.random() < db.rules.hissatsuBaseChance + 0.2);
    const useSaveHissatsu = Boolean(saveHissatsu && Math.random() < db.rules.hissatsuBaseChance + 0.2);

    const atkElement = useShootHissatsu && shootHissatsu ? shootHissatsu.element : shooter.element;
    const defElement = useSaveHissatsu && saveHissatsu ? saveHissatsu.element : gk.element;
    const mult = getElementMultiplier(atkElement, defElement, db.rules.elementBonusMultiplier);

    const atkCrit = Math.random() < 0.04 + shooter.attributes.luck * 0.002;
    const defCrit = Math.random() < 0.04 + gk.attributes.luck * 0.002;

    const atkScore =
      (shooter.attributes.kick * 1.15 +
        shooter.attributes.technique * (useShootHissatsu ? 0.45 : 0.3) +
        (useShootHissatsu && shootHissatsu ? shootHissatsu.power * 0.65 : 0)) *
        mult *
        (atkCrit ? 1.2 : 1) +
      Math.random() * 42;

    const defScore =
      (gk.attributes.control * 1.2 +
        gk.attributes.technique * (useSaveHissatsu ? 0.45 : 0.32) +
        (useSaveHissatsu && saveHissatsu ? saveHissatsu.power * 0.65 : 0)) *
        (defCrit ? 1.2 : 1) +
      Math.random() * 46;

    if (useShootHissatsu) playerUpdates[shooter.id].hissatsuUsed += 1;
    if (useSaveHissatsu) playerUpdates[gk.id].hissatsuUsed += 1;

    if (atkScore > defScore) {
      if (isHomeAttack) homeGoals += 1;
      else awayGoals += 1;

      const assistPool = atkPlayers.filter((p) => p.id !== shooter.id && p.position !== 'PR');
      const assister = assistPool.length ? assistPool[Math.floor(Math.random() * assistPool.length)] : undefined;
      playerUpdates[shooter.id].goals += 1;
      playerUpdates[shooter.id].rating = clamp(playerUpdates[shooter.id].rating + 1.1, 4, 10);
      if (assister) {
        playerUpdates[assister.id].assists += 1;
        playerUpdates[assister.id].rating = clamp(playerUpdates[assister.id].rating + 0.6, 4, 10);
      }
      playerUpdates[gk.id].rating = clamp(playerUpdates[gk.id].rating - 0.4, 4, 10);

      events.push({
        id: generateId('ev'),
        minute: min,
        type: 'goal',
        teamId: atkTeam.id,
        playerId: shooter.id,
        assistPlayerId: assister?.id,
        hissatsuId: useShootHissatsu ? shootHissatsu?.id : undefined,
        text:
          useShootHissatsu && shootHissatsu
            ? `¡GOLAZO de ${shooter.name} con ${shootHissatsu.name}!`
            : `¡GOL de ${shooter.name} para ${atkTeam.shortName}!`,
        isImportant: true,
      });
    } else {
      playerUpdates[gk.id].saves += 1;
      playerUpdates[gk.id].rating = clamp(playerUpdates[gk.id].rating + 0.45, 4, 10);
      events.push({
        id: generateId('ev'),
        minute: min,
        type: 'save',
        teamId: isHomeAttack ? awayTeam.id : homeTeam.id,
        playerId: gk.id,
        hissatsuId: useSaveHissatsu ? saveHissatsu?.id : undefined,
        text:
          useSaveHissatsu && saveHissatsu
            ? `¡${gk.name} detiene el remate de ${shooter.name} con ${saveHissatsu.name}!`
            : `Parada segura de ${gk.name} ante el disparo de ${shooter.name}.`,
      });
    }
  }

  events.sort((a, b) => a.minute - b.minute);

  return { homeGoals, awayGoals, events, playerUpdates };
}

export function applyFixtureQuickSim(career: CareerState, fix: Fixture): void {
  const sim = simulateQuickMatch(fix, career.database);
  fix.played = true;
  fix.homeGoals = sim.homeGoals;
  fix.awayGoals = sim.awayGoals;
  fix.events = sim.events;
  if (fix.isCup) {
    ensureCupPenaltyTiebreaker(fix, career.database);
  }

  const infirmaryEff = getInfirmaryEffects(career.facilities?.infirmaryLevel || 1);

  Object.entries(sim.playerUpdates).forEach(([pid, upd]) => {
    const pl = career.database.players.find((p) => p.id === pid);
    if (!pl) return;
    if (!fix.isFriendly) {
      pl.seasonStats.matches += 1;
      pl.seasonStats.goals += upd.goals;
      pl.seasonStats.assists += upd.assists;
      pl.seasonStats.saves += upd.saves;
      pl.seasonStats.hissatsuUsed += upd.hissatsuUsed;
      pl.seasonStats.ratingSum += upd.rating;
    }
    const friendlyMult = fix.isFriendly ? 0.65 : 1;
    const effectiveDrop =
      pl.teamId === career.userTeamId
        ? Math.max(2, Math.round(upd.fitnessDrop * infirmaryEff.matchFatigueMultiplier * friendlyMult))
        : Math.max(2, Math.round(upd.fitnessDrop * friendlyMult));
    pl.fitness = clamp(pl.fitness - effectiveDrop, 40, 100);

    // Accelerated development for low-OVR / high-potential players getting match minutes on loan!
    if (pl.loan) {
      const ovr = calculatePlayerOverall(pl);
      const headroom = pl.potential - ovr;
      if (headroom >= 3 && Math.random() < 0.45 * career.database.rules.trainingGrowthMultiplier) {
        const keysByPos: Record<Player['position'], (keyof Player['attributes'])[]> = {
          PR: ['control', 'technique', 'defense', 'stamina', 'luck'],
          DF: ['defense', 'stamina', 'speed', 'control', 'technique'],
          MC: ['dribble', 'control', 'technique', 'speed', 'stamina'],
          DL: ['kick', 'dribble', 'speed', 'technique', 'luck'],
        };
        const keys = keysByPos[pl.position];
        const chosenKey = keys[Math.floor(Math.random() * keys.length)];
        if (pl.attributes[chosenKey] < pl.potential) {
          pl.attributes[chosenKey] = clamp(pl.attributes[chosenKey] + 1, 1, 99);
        }
      }
    }
  });
}

const ATTR_LABELS_ES: Record<keyof Player['attributes'], string> = {
  kick: 'Tiro',
  dribble: 'Regate',
  defense: 'Defensa',
  technique: 'Técnica',
  speed: 'Rapidez',
  stamina: 'Aguante',
  control: 'Control',
  luck: 'Suerte',
};

export function getDailyFitnessDelta(focus: TrainingFocus, intensity: TrainingIntensity): number {
  if (focus === 'Descanso') return 6;
  if (intensity === 'Suave') return -1;
  if (intensity === 'Normal') return -3;
  return -6;
}

export function applyDailyTrainingInPlace(
  next: CareerState,
  dateIso: string,
  automatic: boolean
): DailyTrainingLogEntry | null {
  if (next.lastTrainedDate === dateIso) return null;

  const plan = next.weeklyTrainingPlan || createDefaultWeeklyTrainingPlan();
  const dow = getDayOfWeek(dateIso) as DayOfWeekKey;
  const weekday = getWeekdayNameEs(dow);
  const slot = plan[dow] || { focus: next.trainingFocus, intensity: next.trainingIntensity };

  const hasUserMatchOnDate = next.fixtures.some(
    (f) => f.date === dateIso && (f.homeTeamId === next.userTeamId || f.awayTeamId === next.userTeamId)
  );

  // When automated on a match day, skip fatigue-causing training automatically
  if (automatic && hasUserMatchOnDate && slot.focus !== 'Descanso') {
    const entry: DailyTrainingLogEntry = {
      id: generateId('trlog'),
      date: dateIso,
      weekday,
      focus: 'Descanso',
      intensity: 'Suave',
      automatic: true,
      highlights: [],
      skippedForMatch: true,
    };
    next.lastTrainedDate = dateIso;
    next.trainedThisWeek = true;
    next.trainingLog = [entry, ...(next.trainingLog || [])].slice(0, 21);
    return entry;
  }

  const teamPlayers = next.database.players.filter((p) => p.teamId === next.userTeamId);
  const focus = slot.focus;
  const intensity = slot.intensity;
  const trainingLvl = Math.max(
    next.facilities?.trainingGroundLevel || 1,
    next.board?.trainingFacilityLevel || 1
  );
  const trainingEff = getTrainingGroundEffects(trainingLvl);
  const infirmaryEff = getInfirmaryEffects(next.facilities?.infirmaryLevel || 1);
  const growthMult = next.database.rules.trainingGrowthMultiplier * trainingEff.growthMultiplier;

  // Tuned for day-by-day cadence (up to 5-6 sessions/week)
  const intensityBonus = intensity === 'Suave' ? 0.48 : intensity === 'Normal' ? 0.85 : 1.35;
  const baseFitnessDelta = getDailyFitnessDelta(focus, intensity);
  const fitnessDelta =
    focus === 'Descanso'
      ? infirmaryEff.restDayRecovery
      : intensity === 'Intenso'
      ? Math.min(-2, baseFitnessDelta + trainingEff.intenseFatigueReduction)
      : baseFitnessDelta;

  const highlights: string[] = [];

  for (const p of teamPlayers) {
    if (focus === 'Descanso') {
      p.fitness = clamp(p.fitness + fitnessDelta, 20, 100);
      p.morale = clamp(p.morale + 2, 10, 100);
      continue;
    }

    p.fitness = clamp(p.fitness + fitnessDelta, 25, 100);
    const headroom = Math.max(0.18, (p.potential - calculatePlayerOverall(p)) / 18);
    const dailyPower = intensityBonus * growthMult * headroom;

    const tryBump = (key: keyof Player['attributes'], baseChance: number): boolean => {
      if (p.attributes[key] >= p.potential) return false;
      const prob = clamp(baseChance * dailyPower, 0.02, 0.46);
      if (Math.random() < prob) {
        p.attributes[key] = clamp(p.attributes[key] + 1, 1, 99);
        highlights.push(`${p.name} (+1 ${ATTR_LABELS_ES[key]})`);
        return true;
      }
      return false;
    };

    let improved = false;
    if (focus === 'Tiro') {
      improved = tryBump('kick', 0.22) || tryBump('technique', 0.14) || tryBump('luck', 0.12);
    } else if (focus === 'Regate') {
      improved = tryBump('dribble', 0.22) || tryBump('speed', 0.14) || tryBump('control', 0.13);
    } else if (focus === 'Defensa') {
      improved = tryBump('defense', 0.23) || tryBump('stamina', 0.14);
    } else if (focus === 'Portería') {
      if (p.position === 'PR') {
        improved = tryBump('control', 0.30) || tryBump('technique', 0.20);
      } else {
        improved = tryBump('control', 0.13) || tryBump('defense', 0.10);
      }
    } else if (focus === 'Físico') {
      improved = tryBump('stamina', 0.22) || tryBump('speed', 0.15);
      if (!improved && Math.random() < (0.16 + trainingEff.pePtBonus) * intensityBonus) {
        p.maxPe = Math.min(250, p.maxPe + 1);
        highlights.push(`${p.name} (+1 PE)`);
        improved = true;
      }
    } else if (focus === 'Supertécnicas') {
      improved = tryBump('technique', 0.20) || tryBump('luck', 0.16);
      if (!improved && Math.random() < (0.22 + trainingEff.pePtBonus) * intensityBonus) {
        p.maxPt = Math.min(250, p.maxPt + 2);
        highlights.push(`${p.name} (+2 PT)`);
        improved = true;
      }
    }

    if (improved) {
      p.morale = clamp(p.morale + 1 + trainingEff.extraMoraleOnImprove, 10, 100);
    }
  }

  const entry: DailyTrainingLogEntry = {
    id: generateId('trlog'),
    date: dateIso,
    weekday,
    focus,
    intensity,
    automatic,
    highlights,
  };

  next.lastTrainedDate = dateIso;
  next.trainedThisWeek = true;
  next.trainingFocus = focus;
  next.trainingIntensity = intensity;
  next.trainingLog = [entry, ...(next.trainingLog || [])].slice(0, 21);

  if (!automatic) {
    const dateLabel = formatShortDate(dateIso, next.deadlineHour);
    next.inbox.unshift({
      id: generateId('msg'),
      dateLabel,
      sender: 'Cuerpo Técnico',
      subject:
        focus === 'Descanso'
          ? `Descanso diario completado (${weekday})`
          : `Entrenamiento del ${weekday}: ${focus} (${intensity})`,
      body:
        focus === 'Descanso'
          ? 'El equipo ha descansado y recuperado energía (+6% forma física y +2 moral).'
          : highlights.length > 0
          ? `Sesión diaria de ${focus} completada. Mejoras destacadas: ${highlights.slice(0, 6).join(', ')}${highlights.length > 6 ? ` y ${highlights.length - 6} más` : ''}.`
          : `Sesión diaria de ${focus} completada sin contratiempos. El equipo mantiene buen ritmo.`,
      category: 'Entrenamiento',
      read: false,
    });
  }

  return entry;
}

export function applyTrainingToCareer(career: CareerState): CareerState {
  const next = structuredClone(ensureCareerCalendar(career));
  const curDate = next.currentDate || CAREER_START_DATE;
  if (next.lastTrainedDate === curDate) return career;
  applyDailyTrainingInPlace(next, curDate, false);
  return next;
}

export function startNextSeason(career: CareerState): CareerState {
  const next = structuredClone(ensureCareerCalendar(career));

  // Ensure any remaining fixtures & cup rounds of the ending season are resolved
  for (let pass = 0; pass < 5; pass++) {
    const remaining = next.fixtures.filter((f) => !f.played);
    if (remaining.length === 0) break;
    remaining.forEach((f) => applyFixtureQuickSim(next, f));
    advanceDomesticCupsInPlace(next);
  }

  // Award champion prize money & compute final league rankings for ALL domestic leagues!
  const mainComp = next.database.competitions[0];
  const prevLabel = getSeasonLabel(next.seasonStartYear || 2026);
  let champText = '';
  const leagueRankingsByCompId: Record<string, string[]> = {};
  for (const league of next.database.competitions) {
    const tbl = computeStandings(league, next.fixtures);
    leagueRankingsByCompId[league.id] = tbl.length > 0 ? tbl.map((r) => r.teamId) : [...league.teamIds];
  }
  if (mainComp) {
    const table = computeStandings(mainComp, next.fixtures);
    const champ = next.database.teams.find((t) => t.id === table[0]?.teamId);
    if (champ) {
      champ.budget += mainComp.prizeMoney;
      champText = `🏆 ${champ.name} se coronó campeón de la temporada ${prevLabel} (+${mainComp.prizeMoney.toLocaleString('es-ES')} ${next.database.rules.currencySymbol}). `;
    }
  }

  // Evaluate end-of-season board objectives & award bonuses before resetting for new season
  const uTeamForBoard = next.database.teams.find((t) => t.id === next.userTeamId);
  if (uTeamForBoard && next.careerMode !== 'national') {
    const endObjectives = evaluateBoardObjectives(next);
    const completed = endObjectives.filter((o) => o.status === 'cumplido');
    const failed = endObjectives.filter((o) => o.status === 'fallido' || o.status === 'en_riesgo');
    const bonusMoney = completed.reduce((sum, o) => sum + o.rewardBudget, 0);
    if (bonusMoney > 0) uTeamForBoard.budget += bonusMoney;
    const prevBoard = next.board || createInitialBoardState(uTeamForBoard, next.database.teams, next.database.players);
    const freshBoard = createInitialBoardState(uTeamForBoard, next.database.teams, next.database.players);
    next.board = {
      ...freshBoard,
      confidence: clamp(prevBoard.confidence + completed.length * 4 - failed.length * 6, 10, 100),
      fanSupport: clamp(prevBoard.fanSupport + completed.length * 3 - failed.length * 4, 10, 100),
      trainingFacilityLevel: prevBoard.trainingFacilityLevel,
      scoutingNetworkLevel: prevBoard.scoutingNetworkLevel || 1,
      requestsHistory: prevBoard.requestsHistory || [],
      sackedCount: prevBoard.sackedCount || 0,
    };
    if (completed.length > 0 || failed.length > 0) {
      next.inbox.unshift({
        id: generateId('msg'),
        dateLabel: formatShortDate(toIsoDate((next.seasonStartYear || 2026) + 1, 6, 30)),
        sender: `Directiva de ${uTeamForBoard.name}`,
        subject: `🏛️ Balance final de Directiva (${completed.length}/${endObjectives.length} objetivos cumplidos)`,
        body: `Temporada ${prevLabel} evaluada: ${completed.length} objetivos cumplidos${
          bonusMoney > 0
            ? ` (+${bonusMoney.toLocaleString('es-ES')} ${next.database.rules.currencySymbol} en primas de directiva)`
            : ''
        }. Nuevo objetivo liguero para la próxima temporada: ${
          next.board.seasonObjectiveTargetPos === 1
            ? 'Ganar la Liga'
            : `Top ${next.board.seasonObjectiveTargetPos}`
        }.`,
        category: 'Directiva',
        read: false,
      });
    }
    evaluateBoardJobSecurityInPlace(next, 'season_end');
  }

  const nextStartYear = (next.seasonStartYear || getSeasonStartYearFromDate(next.currentDate || CAREER_START_DATE)) + 1;
  // Finish any remaining international & continental matches of the ending season before rolling over
  advanceInternationalCalendarInPlace(next, toIsoDate(nextStartYear, 6, 29));
  advanceContinentalCalendarInPlace(next, toIsoDate(nextStartYear, 6, 29));
  next.international = resetInternationalForNewSeason(
    next.international,
    next.database.players,
    nextStartYear,
    next.database
  );
  next.continental = resetContinentalForNewSeason(
    next.continental,
    next.database,
    leagueRankingsByCompId,
    nextStartYear
  );
  next.season += 1;
  next.seasonStartYear = nextStartYear;
  next.currentDate = toIsoDate(nextStartYear, 7, 1); // Always starts July 1!
  next.deadlineHour = null;
  next.currentRound = 1;
  next.week = 1;
  next.trainedThisWeek = false;
  next.lastTrainedDate = null;

  // Reset seasonal stadium stats for the new season (re-opens season pass campaign!)
  if (next.facilities?.stadium) {
    next.facilities.stadium.seasonTicketRevenueCollected = false;
    next.facilities.stadium.totalMatchdayRevenueSeason = 0;
    next.facilities.stadium.totalSeasonTicketRevenueSeason = 0;
    next.facilities.stadium.homeMatchesPlayedSeason = 0;
    next.facilities.stadium.lastAttendance = undefined;
    next.facilities.stadium.lastMatchRevenue = undefined;
  }

  // 0) Return all active loans to their parent clubs on June 30!
  const returnedToUser: string[] = [];
  const leftUserAfterLoan: string[] = [];
  next.database.players.forEach((p) => {
    if (p.loan) {
      const parentId = p.loan.fromTeamId;
      const borrowerId = p.loan.toTeamId;
      const borrower = next.database.teams.find((t) => t.id === borrowerId);
      const parent = next.database.teams.find((t) => t.id === parentId);
      if (borrower) {
        borrower.lineup = borrower.lineup.filter((id) => id !== p.id);
        borrower.bench = borrower.bench.filter((id) => id !== p.id);
      }
      if (parent) {
        p.teamId = parent.id;
        if (!parent.lineup.includes(p.id) && !parent.bench.includes(p.id) && parent.bench.length < 7) {
          parent.bench.push(p.id);
        }
        if (parent.id === next.userTeamId) {
          const newOvr = calculatePlayerOverall(p);
          const diff = p.loan.startOvr ? newOvr - p.loan.startOvr : 0;
          returnedToUser.push(diff > 0 ? `${p.name} (+${diff} OVR)` : p.name);
        }
      } else {
        p.teamId = null;
      }
      if (borrowerId === next.userTeamId) leftUserAfterLoan.push(p.name);
      p.loan = null;
    }
  });

  // Age players by 1, decrement contracts, release expired players
  const expiredUserPlayers: string[] = [];
  const expiringSoonUserPlayers: string[] = [];

  next.database.players.forEach((p) => {
    p.age += 1;
    p.fitness = 96;
    p.morale = clamp(p.morale + 5, 40, 100);
    p.seasonStats = { matches: 0, goals: 0, assists: 0, saves: 0, hissatsuUsed: 0, ratingSum: 0 };

    if (p.teamId) {
      const currentYears = typeof p.contractYears === 'number' ? p.contractYears : 2;
      p.contractYears = Math.max(0, currentYears - 1);
      if (p.contractYears === 0) {
        if (p.teamId === next.userTeamId) {
          expiredUserPlayers.push(p.name);
        }
        const oldTeam = next.database.teams.find((t) => t.id === p.teamId);
        const teamCount = next.database.players.filter((pl) => pl.teamId === p.teamId).length;
        if (p.teamId !== next.userTeamId && teamCount <= 12) {
          p.contractYears = 2;
        } else {
          if (oldTeam) {
            oldTeam.lineup = oldTeam.lineup.filter((id) => id !== p.id);
            oldTeam.bench = oldTeam.bench.filter((id) => id !== p.id);
          }
          p.teamId = null;
          p.releaseClause = undefined;
          p.squadRole = undefined;
        }
      } else if (p.contractYears === 1 && p.teamId === next.userTeamId) {
        expiringSoonUserPlayers.push(p.name);
      }
    }
  });

  next.database.teams.forEach((t) => {
    if (t.lineup.length < 11) {
      const picked = autoPickLineup(t, next.database);
      t.lineup = picked.lineup;
      t.bench = picked.bench;
    }
  });

  const dateLabel = formatShortDate(next.currentDate);
  if (returnedToUser.length > 0 || leftUserAfterLoan.length > 0) {
    next.inbox.unshift({
      id: generateId('msg'),
      dateLabel,
      sender: 'Dirección Deportiva',
      subject: '🔄 Fin de Cesiones (30 de Junio)',
      body: `${
        returnedToUser.length > 0
          ? `Regresan a tu plantilla tras cesión: ${returnedToUser.join(', ')}. `
          : ''
      }${
        leftUserAfterLoan.length > 0
          ? `Finalizaron su cesión y volvieron a su club de origen: ${leftUserAfterLoan.join(', ')}.`
          : ''
      }`,
      category: 'Fichajes',
      read: false,
    });
  }
  if (expiredUserPlayers.length > 0 || expiringSoonUserPlayers.length > 0) {
    next.inbox.unshift({
      id: generateId('msg'),
      dateLabel,
      sender: 'Dirección Deportiva',
      subject: 'Cierre de Contratos (30 de Junio)',
      body: `${
        expiredUserPlayers.length > 0
          ? `Fin de contrato (pasaron a Agentes Libres): ${expiredUserPlayers.join(', ')}. `
          : ''
      }${
        expiringSoonUserPlayers.length > 0
          ? `Entran en su último año de contrato: ${expiringSoonUserPlayers.join(', ')}.`
          : ''
      }`,
      category: 'Fichajes',
      read: false,
    });
  }

  // Regenerate league & domestic cup fixtures for the new real calendar season
  const fixtures: Fixture[] = [];
  for (const comp of next.database.competitions) {
    fixtures.push(...generateLeagueFixtures(comp, nextStartYear));
  }
  const nextCups = createDomesticCupsForSeason(
    next.database,
    nextStartYear,
    next.domesticCups?.championsHistory || []
  );
  fixtures.push(...nextCups.fixtures);
  next.domesticCups = nextCups.state;
  next.fixtures = fixtures;

  next.inbox.unshift({
    id: generateId('msg'),
    dateLabel,
    sender: 'Comité Fútbol Frontier',
    subject: `☀️ ¡Arranca la Temporada ${getSeasonLabel(nextStartYear)} y abre el Mercado de Verano!`,
    body: `${champText}Hoy, 1 de julio de ${nextStartYear}, comienza la temporada ${getSeasonLabel(nextStartYear)}. El mercado de verano estará abierto hasta el 31 de agosto.`,
    category: 'Directiva',
    read: false,
  });

  // Continental qualification official notice based on final League standings!
  if (next.careerMode !== 'national' && next.continental && next.continental.competitions.length > 0) {
    const userQualifiedComp = next.continental.competitions.find((c) =>
      c.qualifiedTeamIds.includes(next.userTeamId)
    );
    const breakdown = next.continental.competitions
      .map((c) => {
        const clubNames = c.qualifiedTeamIds
          .map((id) => next.database.teams.find((t) => t.id === id)?.name)
          .filter(Boolean)
          .join(', ');
        return `${c.name}: ${clubNames}`;
      })
      .join(' · ');

    const userQualMsg = userQualifiedComp
      ? `¡Enhorabuena! Por tu clasificación liguera, tu club disputará ${userQualifiedComp.name} ${getSeasonLabel(nextStartYear)}.`
      : `Tu club no obtuvo plaza continental esta temporada según la clasificación liguera.`;

    next.inbox.unshift({
      id: generateId('msg'),
      dateLabel,
      sender: 'Comité Continental de Clubes',
      subject: `★ Plazas Continentales ${getSeasonLabel(nextStartYear)} definidas por Liga`,
      body: `${userQualMsg} ${breakdown}.`,
      category: 'Directiva',
      read: false,
    });
  }

  return next;
}

export interface AdvanceResult {
  career: CareerState;
  blockedByUserMatch?: Fixture;
  newUserOffer?: IncomingOffer;
  newJobOffer?: ManagerJobOffer;
  notableEvent?: string;
}

/**
 * Advances the game calendar by ONE step:
 * - On Deadline Day (Aug 31 or Jan 31): advances strictly by 1 HOUR (00:00 -> 23:00 -> next day 00:00)
 * - On June 30: rolls over to July 1 of the next season (end of season)
 * - On normal days: simulates today's AI fixtures and advances by 1 DAY
 */
export function advanceOneCalendarStep(prev: CareerState): AdvanceResult {
  if (prev.board?.sacked && prev.careerMode !== 'national') {
    return { career: prev };
  }
  const next = structuredClone(ensureCareerCalendar(prev));
  const curDate = next.currentDate || CAREER_START_DATE;

  const isNationalOnly = next.careerMode === 'national';

  // 1) Block if user has an unplayed CLUB match TODAY (skipped in pure National Manager mode!)
  const userMatchToday = isNationalOnly
    ? undefined
    : next.fixtures.find(
        (f) =>
          !f.played &&
          f.date === curDate &&
          (f.homeTeamId === next.userTeamId || f.awayTeamId === next.userTeamId)
      );
  if (userMatchToday) {
    return {
      career: prev,
      blockedByUserMatch: userMatchToday,
      notableEvent: userMatchToday.isFriendly
        ? 'Hoy tienes un partido amistoso. ¡Juégalo o simúlalo para continuar!'
        : 'Hoy tienes partido oficial. ¡Juega o simúlalo para continuar!',
    };
  }

  // 2) Simulate any AI-only matches scheduled for today (ALL club matches if National-only mode!)
  const aiToday = next.fixtures.filter(
    (f) =>
      !f.played &&
      f.date === curDate &&
      (isNationalOnly || (f.homeTeamId !== next.userTeamId && f.awayTeamId !== next.userTeamId))
  );
  aiToday.forEach((f) => applyFixtureQuickSim(next, f));
  const cupHeadline = advanceDomesticCupsInPlace(next);

  // 3) DEADLINE DAY (Aug 31 or Jan 31): step 1 HOUR at a time!
  if (isDeadlineDate(curDate)) {
    const curHour = next.deadlineHour ?? 0;
    // Execute daily automated training at most ONCE on Deadline Day (at 09:00 or before leaving the day)
    if (next.autoTraining !== false && next.lastTrainedDate !== curDate && curHour >= 9) {
      applyDailyTrainingInPlace(next, curDate, true);
    }
    if (curHour < 23) {
      next.deadlineHour = curHour + 1;
      const remaining = 24 - next.deadlineHour;
      let eventMsg: string | undefined;

      // Exciting milestone buzz in Inbox on key deadline hours
      if (next.deadlineHour === 12) {
        next.inbox.unshift({
          id: generateId('msg'),
          dateLabel: formatShortDate(curDate, next.deadlineHour),
          sender: 'Prensa Deportiva',
          subject: '⏰ Quedan 12 horas para el cierre del mercado',
          body: 'Los teléfonos arden en las oficinas de todos los institutos. Quedan 12 horas para cerrar incorporaciones de última hora.',
          category: 'Fichajes',
          read: false,
        });
        eventMsg = 'Quedan 12 horas para el cierre del mercado.';
      } else if (next.deadlineHour === 21) {
        next.inbox.unshift({
          id: generateId('msg'),
          dateLabel: formatShortDate(curDate, next.deadlineHour),
          sender: 'Prensa Deportiva',
          subject: '🔥 ¡Recta final! Últimas 3 horas de mercado',
          body: 'Solo quedan 3 horas para registrar nuevos fichajes antes del cierre oficial a medianoche.',
          category: 'Fichajes',
          read: false,
        });
        eventMsg = '¡Últimas 3 horas del mercado!';
      }

      const marketTick = runLivingTransferMarketTick(next);
      return {
        career: next,
        newUserOffer: marketTick.newUserOffer,
        notableEvent:
          marketTick.headline ||
          eventMsg ||
          `Últimas 24h: ${String(next.deadlineHour).padStart(2, '0')}:00 (quedan ${remaining}h)`,
      };
    }

    // Hour 23 -> 00:00 next day (Sep 1 or Feb 1): Window CLOSES!
    if (next.autoTraining !== false && next.lastTrainedDate !== curDate) {
      applyDailyTrainingInPlace(next, curDate, true);
    }
    const afterDeadline = addDays(curDate, 1);
    const { month } = parseIsoDate(curDate);
    next.currentDate = afterDeadline;
    next.deadlineHour = null;
    next.trainedThisWeek = false;
    // Expire any unanswered offers now that window closed
    runLivingTransferMarketTick(next);

    next.inbox.unshift({
      id: generateId('msg'),
      dateLabel: formatShortDate(afterDeadline),
      sender: 'Comité Fútbol Frontier',
      subject:
        month === 8
          ? '🔒 Cierre oficial del Mercado de Verano'
          : '🔒 Cierre oficial del Mercado de Invierno',
      body:
        month === 8
          ? 'Ha finalizado el mercado de fichajes de verano (31 de agosto). La próxima ventana de transferencias abrirá el 1 de enero.'
          : 'Ha finalizado el mercado de fichajes de invierno (31 de enero). La próxima ventana abrirá el 1 de julio con la nueva temporada.',
      category: 'Fichajes',
      read: false,
    });

    return {
      career: next,
      notableEvent: '🔒 ¡El mercado de fichajes ha cerrado oficialmente!',
    };
  }

  // 4) SEASON END (June 30): rollover to July 1 of next year!
  if (isSeasonEndDate(curDate)) {
    const rolled = startNextSeason(next);
    return {
      career: rolled,
      notableEvent: `☀️ ¡Nueva temporada ${getSeasonLabel(rolled.seasonStartYear || 2027)} iniciada el 1 de julio!`,
    };
  }

  // 5) NORMAL DAY: run today's automated club training (if managing a club), then advance +1 day
  if (!isNationalOnly && next.autoTraining !== false && next.lastTrainedDate !== curDate) {
    applyDailyTrainingInPlace(next, curDate, true);
  }

  const tomorrow = addDays(curDate, 1);
  next.currentDate = tomorrow;
  next.deadlineHour = null;
  next.trainedThisWeek = false;

  // Daily fitness recovery (+2/day base; boosted for user squad by Infirmary level)
  const infirmaryEff = getInfirmaryEffects(next.facilities?.infirmaryLevel || 1);
  next.database.players.forEach((p) => {
    if (p.teamId === next.userTeamId) {
      const extraLow = p.fitness < 75 ? infirmaryEff.lowFitnessExtraRecovery : 0;
      p.fitness = clamp(p.fitness + infirmaryEff.dailyRecovery + extraLow, 30, 100);
    } else {
      p.fitness = clamp(p.fitness + 2, 30, 100);
    }
  });

  // Every Monday: new training week + concise weekly training summary if auto-training ran
  if (getDayOfWeek(tomorrow) === 1) {
    next.week += 1;
    if (infirmaryEff.weeklyMoraleBonus > 0) {
      next.database.players.forEach((p) => {
        if (p.teamId === next.userTeamId) {
          p.morale = clamp(p.morale + infirmaryEff.weeklyMoraleBonus, 10, 100);
        }
      });
    }
    const weekStartIso = addDays(tomorrow, -7);
    const lastWeekLogs = (next.trainingLog || []).filter(
      (entry) => entry.date >= weekStartIso && entry.date < tomorrow && !entry.skippedForMatch
    );
    if (lastWeekLogs.length > 0 && next.autoTraining !== false) {
      const allHighlights = lastWeekLogs.flatMap((l) => l.highlights);
      const activeSessions = lastWeekLogs.filter((l) => l.focus !== 'Descanso').length;
      const restDays = lastWeekLogs.filter((l) => l.focus === 'Descanso').length;
      next.inbox.unshift({
        id: generateId('msg'),
        dateLabel: formatShortDate(tomorrow),
        sender: 'Cuerpo Técnico',
        subject: `📋 Resumen semanal de entrenamientos (Semana ${next.week - 1})`,
        body:
          allHighlights.length > 0
            ? `Se completaron ${activeSessions} sesiones de entrenamiento y ${restDays} días de descanso según tu plan semanal. Progresos registrados: ${allHighlights.slice(0, 7).join(', ')}${allHighlights.length > 7 ? ` y ${allHighlights.length - 7} mejoras más` : ''}.`
            : `Se completaron ${activeSessions} sesiones de entrenamiento y ${restDays} días de descanso esta semana según el plan automático.`,
        category: 'Entrenamiento',
        read: false,
      });
    }
  }

  // Update currentRound to next unplayed official league round
  const unplayed = next.fixtures.filter((f) => !f.played && !f.isFriendly && !f.isCup);
  if (unplayed.length > 0) {
    next.currentRound = Math.min(...unplayed.map((f) => f.round));
  }

  const { month, day, year } = parseIsoDate(tomorrow);
  let notableEvent: string | undefined = cupHeadline || undefined;

  // Winter window opening (Jan 1)
  if (month === 1 && day === 1) {
    next.inbox.unshift({
      id: generateId('msg'),
      dateLabel: formatShortDate(tomorrow),
      sender: 'Dirección Deportiva',
      subject: `❄️ ¡Mercado de Invierno ABIERTO (1 Ene – 31 Ene ${year})!`,
      body: `Se abre la ventana invernal de fichajes hasta el 31 de enero de ${year}. Refuerza el equipo para la segunda mitad de la temporada.`,
      category: 'Fichajes',
      read: false,
    });
    notableEvent = `❄️ ¡Abre el Mercado de Invierno (${year})!`;
  }

  // Entering Deadline Day (Aug 31 or Jan 31) at 00:00!
  if (isDeadlineDate(tomorrow)) {
    next.deadlineHour = 0;
    const isSummer = month === 8;
    next.inbox.unshift({
      id: generateId('msg'),
      dateLabel: formatShortDate(tomorrow, 0),
      sender: 'Comité Fútbol Frontier',
      subject: isSummer
        ? '🚨 ¡ÚLTIMAS 24 HORAS DEL MERCADO DE VERANO!'
        : '🚨 ¡ÚLTIMAS 24 HORAS DEL MERCADO DE INVIERNO!',
      body: 'Entramos en el día límite de traspasos (00:00). A partir de ahora el reloj avanzará de 1 hora en 1 hora hasta el cierre a medianoche.',
      category: 'Fichajes',
      read: false,
    });
    notableEvent = '🚨 ¡Últimas 24 horas del mercado! El reloj avanza de 1h en 1h.';
  }

  // June 30 season finale notice
  if (isSeasonEndDate(tomorrow)) {
    next.inbox.unshift({
      id: generateId('msg'),
      dateLabel: formatShortDate(tomorrow),
      sender: 'Directiva del Club',
      subject: `📅 Último día de la temporada ${getSeasonLabel(next.seasonStartYear || year - 1)} (30 de Junio)`,
      body: 'Hoy finaliza oficialmente la temporada. Revisa y renueva los contratos que expiran antes de avanzar al 1 de julio.',
      category: 'Directiva',
      read: false,
    });
    notableEvent = '📅 Hoy es 30 de junio: último día de temporada.';
  }

  // Notify if user has a match on this new day (and queue Pre-Match Press Conference!)
  const matchTomorrow = isNationalOnly
    ? undefined
    : next.fixtures.find(
        (f) =>
          !f.played &&
          f.date === tomorrow &&
          (f.homeTeamId === next.userTeamId || f.awayTeamId === next.userTeamId)
      );
  if (matchTomorrow) {
    notableEvent = matchTomorrow.isFriendly
      ? '🤝 ¡Día de partido amistoso!'
      : matchTomorrow.isCup
      ? `🏆 ¡Día de Copa (${matchTomorrow.cupStage || 'Eliminatoria'})!`
      : `⚽ ¡Día de partido! Jornada ${matchTomorrow.round}.`;
    const existingPending = next.pendingPressConferences || [];
    const alreadyQueued = existingPending.some(
      (p) => p.type === 'prepartido' && p.fixtureId === matchTomorrow.id
    );
    if (!alreadyQueued) {
      next.pendingPressConferences = [
        createPreMatchPressConference(next, matchTomorrow),
        ...existingPending.filter((p) => p.type !== 'prepartido'),
      ].slice(0, 3);
    }
  }

  // Complete any scouting assignments finishing today!
  if (next.activeScouting && next.activeScouting.length > 0) {
    if (!next.scoutedPlayers) next.scoutedPlayers = {};
    const remainingAssignments = [];
    for (const assign of next.activeScouting) {
      if (tomorrow >= assign.finishDate) {
        const scout = (next.database.scouts || []).find((s) => s.id === assign.scoutId);
        const player = next.database.players.find((p) => p.id === assign.playerId);
        if (scout && player) {
          const report = computeScoutingReportResult(
            scout,
            player,
            assign.mode,
            next.scoutedPlayers[player.id],
            tomorrow
          );
          const networkBonus = ((next.board?.scoutingNetworkLevel || 1) - 1) * 4;
          if (networkBonus > 0) {
            report.knowledge = clamp(report.knowledge + networkBonus, 0, 100);
          }
          next.scoutedPlayers[player.id] = report;
          next.inbox.unshift({
            id: generateId('msg'),
            dateLabel: formatShortDate(tomorrow),
            sender: `Ojeador: ${scout.name}`,
            subject: `🔍 Informe completado: ${player.name} (${report.knowledge}% conocimiento)`,
            body: `${scout.name} ha terminado el informe ${assign.mode === 'completo' ? 'completo' : 'rápido'} sobre ${player.name} (${player.position}). Nivel de conocimiento alcanzado: ${report.knowledge}%. Ya puedes consultar sus datos revelados en Ojeo o Fichajes.`,
            category: 'Fichajes',
            read: false,
          });
          if (!notableEvent) {
            notableEvent = `🔍 Informe de ojeo completado: ${player.name} (${report.knowledge}%)`;
          }
        }
      } else {
        remainingAssignments.push(assign);
      }
    }
    next.activeScouting = remainingAssignments;
  }

  // Advance National Team competitions (Copa Asiática FFI & Mundial FFI)
  const intlHeadline = advanceInternationalCalendarInPlace(next, tomorrow);
  if (!notableEvent && intlHeadline) {
    notableEvent = intlHeadline;
  }

  // Advance Continental Club competitions (Champions League Frontier & Copa Continental)
  const contHeadline = advanceContinentalCalendarInPlace(next, tomorrow);
  if (!notableEvent && contHeadline) {
    notableEvent = contHeadline;
  }

  // Run living transfer market AI tick (AI<->AI transfers + targeted offers for user players)
  const marketTick = runLivingTransferMarketTick(next);
  if (!notableEvent && marketTick.headline) {
    notableEvent = marketTick.headline;
  }

  // Run managerial job offers tick (offers from other clubs & national teams)
  const newJobOffer = runJobOffersTickInPlace(next);
  if (newJobOffer && !notableEvent) {
    notableEvent =
      newJobOffer.kind === 'national'
        ? `🌍 ¡Oferta de Selección: ${newJobOffer.teamName} quiere contratarte!`
        : `💼 ¡Oferta de Banquillo: ${newJobOffer.teamName} quiere ficharte!`;
  }

  return {
    career: next,
    newUserOffer: marketTick.newUserOffer,
    newJobOffer: newJobOffer || undefined,
    notableEvent,
  };
}
