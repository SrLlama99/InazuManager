import {
  CareerState,
  DomesticCupInstance,
  DomesticCupsState,
  DomesticCupTemplate,
  Fixture,
  GameDatabase,
} from '../types/game';
import { clamp, generateId } from './utils';
import { formatShortDate, getSeasonLabel, toIsoDate } from './calendarEngine';

export const DEFAULT_DOMESTIC_CUPS: DomesticCupTemplate[] = [
  {
    id: 'cup_tpl_ff',
    name: 'Copa Fútbol Frontier',
    shortName: 'CFF',
    leagueId: 'comp_ff_league',
    prizeMoney: 150000,
    roundWinBonus: 12000,
  },
];

export function getDomesticCupTemplates(db: GameDatabase): DomesticCupTemplate[] {
  return db.domesticCups ?? DEFAULT_DOMESTIC_CUPS;
}

export function getCupStageLabel(numTeamsInRound: number): string {
  if (numTeamsInRound <= 2) return 'Final';
  if (numTeamsInRound <= 4) return 'Semifinal';
  if (numTeamsInRound <= 8) return 'Cuartos';
  if (numTeamsInRound <= 16) return 'Octavos';
  return '1ª Ronda';
}

function getCupRoundDate(seasonStartYear: number, stageLabel: string, cupOffset = 0): string {
  const dayBump = (cupOffset % 3);
  if (stageLabel === '1ª Ronda') return toIsoDate(seasonStartYear, 9, 23 + dayBump);
  if (stageLabel === 'Octavos') return toIsoDate(seasonStartYear, 10, 28 + dayBump);
  if (stageLabel === 'Cuartos') return toIsoDate(seasonStartYear + 1, 1, 20 + dayBump);
  if (stageLabel === 'Semifinal') return toIsoDate(seasonStartYear + 1, 3, 24 + dayBump);
  return toIsoDate(seasonStartYear + 1, 5, 23 + dayBump); // Gran Final de Copa
}

function shuffleIds(ids: string[]): string[] {
  const arr = [...ids];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function resolveCupFixtureWinner(fix: Fixture): string {
  if (fix.homeGoals > fix.awayGoals) return fix.homeTeamId;
  if (fix.awayGoals > fix.homeGoals) return fix.awayTeamId;
  if ((fix.homePenalties ?? 0) > (fix.awayPenalties ?? 0)) return fix.homeTeamId;
  return fix.awayTeamId;
}

/**
 * Guarantees a knockout cup match never ends unresolved in a draw (runs a realistic penalty shootout).
 */
export function ensureCupPenaltyTiebreaker(fix: Fixture, db: GameDatabase): void {
  if (!fix.isCup || !fix.played) return;
  if (fix.homeGoals !== fix.awayGoals) return;
  if (
    typeof fix.homePenalties === 'number' &&
    typeof fix.awayPenalties === 'number' &&
    fix.homePenalties !== fix.awayPenalties
  ) {
    return;
  }

  let hp = 3 + Math.floor(Math.random() * 3); // 3..5
  let ap = 3 + Math.floor(Math.random() * 3);
  if (hp === ap) {
    if (Math.random() < 0.52) hp += 1;
    else ap += 1;
  }
  fix.homePenalties = hp;
  fix.awayPenalties = ap;

  const home = db.teams.find((t) => t.id === fix.homeTeamId);
  const away = db.teams.find((t) => t.id === fix.awayTeamId);
  const winner = hp > ap ? home : away;

  fix.events.push({
    id: generateId('ev'),
    minute: db.rules.matchDurationMinutes || 60,
    type: 'fulltime',
    teamId: winner?.id,
    text: `🎯 Tanda de penaltis: ${home?.shortName || 'LOC'} ${hp} - ${ap} ${away?.shortName || 'VIS'}. ¡Clasifica ${winner?.name || 'el ganador'}!`,
    isImportant: true,
  });
}

function buildKnockoutRoundFixtures(
  cup: DomesticCupInstance,
  teamIds: string[],
  roundIndex: number,
  seasonStartYear: number,
  cupOffset: number
): Fixture[] {
  const valid = teamIds.filter(Boolean);
  if (valid.length < 2) return [];

  // Power-of-two bracket sizing: e.g. if 6 teams, top 2 get byes -> 2 matches in opening round -> 4 teams in Semis!
  let pow2 = 2;
  while (pow2 * 2 <= valid.length) pow2 *= 2;

  let roundTeams = valid;
  let stageLabel = getCupStageLabel(valid.length);

  if (valid.length > pow2) {
    // Preliminary play-in round for excess teams so next round is an exact power of 2
    const matchesNeeded = valid.length - pow2;
    roundTeams = valid.slice(valid.length - matchesNeeded * 2);
    stageLabel = getCupStageLabel(pow2 * 2);
  }

  const date = getCupRoundDate(seasonStartYear, stageLabel, cupOffset);
  const fixtures: Fixture[] = [];
  for (let i = 0; i + 1 < roundTeams.length; i += 2) {
    fixtures.push({
      id: generateId('cupfix'),
      competitionId: cup.id,
      round: roundIndex,
      date,
      homeTeamId: roundTeams[i],
      awayTeamId: roundTeams[i + 1],
      played: false,
      homeGoals: 0,
      awayGoals: 0,
      events: [],
      isCup: true,
      cupId: cup.id,
      cupStage: stageLabel,
    });
  }
  return fixtures;
}

export function createDomesticCupsForSeason(
  db: GameDatabase,
  seasonStartYear: number,
  existingHistory: DomesticCupsState['championsHistory'] = []
): { state: DomesticCupsState; fixtures: Fixture[] } {
  const templates = getDomesticCupTemplates(db);
  const seasonLabel = getSeasonLabel(seasonStartYear);
  const cups: DomesticCupInstance[] = [];
  const fixtures: Fixture[] = [];

  templates.forEach((tpl, idx) => {
    const league =
      db.competitions.find((c) => c.id === tpl.leagueId) || db.competitions[0];
    if (!league) return;

    const leagueTeamIds = league.teamIds.filter((tid) => db.teams.some((t) => t.id === tid));
    if (leagueTeamIds.length < 2) return;

    const cupId = `${tpl.id}_${seasonStartYear}`;
    const cup: DomesticCupInstance = {
      id: cupId,
      templateId: tpl.id,
      name: tpl.name,
      shortName: tpl.shortName,
      leagueId: league.id,
      seasonLabel,
      prizeMoney: tpl.prizeMoney,
      roundWinBonus: tpl.roundWinBonus,
      currentStageIndex: 1,
      championTeamId: null,
      status: 'programada',
    };

    const drawn = shuffleIds(leagueTeamIds);
    const openingFixtures = buildKnockoutRoundFixtures(
      cup,
      drawn,
      1,
      seasonStartYear,
      idx
    );
    cups.push(cup);
    fixtures.push(...openingFixtures);
  });

  return {
    state: {
      cups,
      championsHistory: structuredClone(existingHistory),
    },
    fixtures,
  };
}

/**
 * Checks all domestic cups after any cup match completes:
 * - Resolves penalty shootouts on any tied cup fixture
 * - Awards round win bonuses
 * - Automatically generates the next knockout round (Cuartos -> Semis -> Final)
 * - Crowns the Cup Champion and pays champion prize money!
 */
export function advanceDomesticCupsInPlace(career: CareerState): string | null {
  if (!career.domesticCups) return null;
  const seasonStartYear = career.seasonStartYear || 2026;
  const sym = career.database.rules.currencySymbol;
  let headline: string | null = null;

  // Ensure every played cup fixture has a clean penalty tiebreaker if tied
  career.fixtures
    .filter((f) => f.isCup && f.played && f.homeGoals === f.awayGoals)
    .forEach((f) => ensureCupPenaltyTiebreaker(f, career.database));

  career.domesticCups.cups.forEach((cup, cupIdx) => {
    if (cup.status === 'finalizada') return;

    const cupFixtures = career.fixtures.filter((f) => f.isCup && f.cupId === cup.id);
    if (cupFixtures.length === 0) return;

    const currentRoundFixtures = cupFixtures.filter((f) => f.round === cup.currentStageIndex);
    if (currentRoundFixtures.length === 0) return;
    if (currentRoundFixtures.some((f) => f.played)) {
      cup.status = 'en_curso';
    }
    if (!currentRoundFixtures.every((f) => f.played)) return;

    // All ties in the current round are complete! Collect winners + any first-round bye clubs
    const winners = currentRoundFixtures.map((f) => resolveCupFixtureWinner(f));

    // Award round win bonus to advancing teams
    if (cup.roundWinBonus > 0) {
      winners.forEach((wid) => {
        const team = career.database.teams.find((t) => t.id === wid);
        if (team) team.budget += cup.roundWinBonus;
      });
    }

    // Check if there were bye teams from round 1 (when league size wasn't a power of 2)
    let nextPool = [...winners];
    if (cup.currentStageIndex === 1) {
      const league = career.database.competitions.find((c) => c.id === cup.leagueId);
      if (league) {
        const playedInR1 = new Set<string>();
        currentRoundFixtures.forEach((f) => {
          playedInR1.add(f.homeTeamId);
          playedInR1.add(f.awayTeamId);
        });
        const byeTeams = league.teamIds.filter(
          (tid) => !playedInR1.has(tid) && career.database.teams.some((t) => t.id === tid)
        );
        if (byeTeams.length > 0) {
          nextPool = shuffleIds([...byeTeams, ...winners]);
        }
      }
    }

    // If only 1 winner remains -> CROWN THE CUP CHAMPION!
    if (nextPool.length === 1) {
      const champId = nextPool[0];
      const champ = career.database.teams.find((t) => t.id === champId);
      cup.championTeamId = champId;
      cup.status = 'finalizada';

      if (champ) {
        champ.budget += cup.prizeMoney;
        if (champ.id === career.userTeamId && career.careerMode !== 'national' && career.board) {
          career.board.confidence = clamp(career.board.confidence + 10, 5, 100);
          career.board.fanSupport = clamp(career.board.fanSupport + 12, 5, 100);
        }
      }

      career.domesticCups!.championsHistory.unshift({
        seasonLabel: cup.seasonLabel,
        cupId: cup.id,
        cupName: cup.name,
        championTeamId: champId,
        championName: champ?.name || 'Campeón',
      });

      const finalFix = currentRoundFixtures[0];
      const dateLabel = formatShortDate(finalFix.date || career.currentDate || '2027-05-23');
      headline = `🏆 ¡${champ?.name || 'Campeón'} conquista la ${cup.name}!`;

      career.inbox.unshift({
        id: generateId('msg'),
        dateLabel,
        sender: `Comité ${cup.name}`,
        subject: `🏆 ¡${champ?.name || 'Campeón'} CAMPEÓN de la ${cup.name}!`,
        body: `${champ?.name} levanta el trofeo de la ${cup.name} ${cup.seasonLabel} y recibe el premio de campeón (+${cup.prizeMoney.toLocaleString('es-ES')} ${sym}).`,
        category: 'Directiva',
        read: false,
      });
      return;
    }

    // Generate next knockout round!
    const nextRoundIndex = cup.currentStageIndex + 1;
    const nextStageLabel = getCupStageLabel(nextPool.length);
    const nextDate = getCupRoundDate(seasonStartYear, nextStageLabel, cupIdx);
    const shuffledNext = shuffleIds(nextPool);
    const nextFixtures: Fixture[] = [];

    for (let i = 0; i + 1 < shuffledNext.length; i += 2) {
      nextFixtures.push({
        id: generateId('cupfix'),
        competitionId: cup.id,
        round: nextRoundIndex,
        date: nextDate,
        homeTeamId: shuffledNext[i],
        awayTeamId: shuffledNext[i + 1],
        played: false,
        homeGoals: 0,
        awayGoals: 0,
        events: [],
        isCup: true,
        cupId: cup.id,
        cupStage: nextStageLabel,
      });
    }

    cup.currentStageIndex = nextRoundIndex;
    career.fixtures.push(...nextFixtures);

    // Notify user if their club is in the newly drawn round!
    const userTie = nextFixtures.find(
      (f) => career.careerMode !== 'national' && (f.homeTeamId === career.userTeamId || f.awayTeamId === career.userTeamId)
    );
    if (userTie) {
      const oppId = userTie.homeTeamId === career.userTeamId ? userTie.awayTeamId : userTie.homeTeamId;
      const opp = career.database.teams.find((t) => t.id === oppId);
      career.inbox.unshift({
        id: generateId('msg'),
        dateLabel: formatShortDate(career.currentDate || nextDate),
        sender: `Sorteo ${cup.name}`,
        subject: `🏆 Sorteo ${cup.name} (${nextStageLabel}): vs ${opp?.name || 'Rival'}`,
        body: `¡Has avanzado a ${nextStageLabel} de la ${cup.name}! Tu rival será ${opp?.name || 'un club rival'} el ${formatShortDate(nextDate)}.${
          cup.roundWinBonus > 0
            ? ` Además recibiste +${cup.roundWinBonus.toLocaleString('es-ES')} ${sym} por pasar de ronda.`
            : ''
        }`,
        category: 'Partido',
        read: false,
      });
    }
  });

  return headline;
}
