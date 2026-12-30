import {
  CareerState,
  ContinentalCompetition,
  ContinentalCompetitionTemplate,
  ContinentalMatch,
  ContinentalState,
  GameDatabase,
  Team,
  TournamentGroup,
} from '../types/game';
import { calculateTeamOverall, clamp, generateId } from './utils';
import { formatShortDate, getSeasonLabel, toIsoDate } from './calendarEngine';

export const GROUP_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

export const DEFAULT_CONTINENTAL_COMPETITIONS: ContinentalCompetitionTemplate[] = [
  {
    id: 'cont_tpl_champions',
    name: 'Champions League Frontier',
    shortName: 'CLF',
    tier: 'champions',
    format: 'groups_knockout',
    groupCount: 2,
    prizeMoney: 180000,
    winBonus: 14000,
    qualifyFromPos: 1,
    qualifyToPos: 4,
    sourceLeagueIds: [], // Empty = todas las ligas de la BD
  },
  {
    id: 'cont_tpl_europa',
    name: 'Copa Continental Frontier',
    shortName: 'CCF',
    tier: 'europa',
    format: 'knockout',
    groupCount: 1,
    prizeMoney: 85000,
    winBonus: 7500,
    qualifyFromPos: 5,
    qualifyToPos: 6,
    sourceLeagueIds: [], // Empty = todas las ligas de la BD
  },
];

export function getContinentalTemplates(db: GameDatabase): ContinentalCompetitionTemplate[] {
  return db.continentalCompetitions ?? DEFAULT_CONTINENTAL_COMPETITIONS;
}

export function resolveContinentalGroups(comp: ContinentalCompetition): TournamentGroup[] {
  if (comp.groups && comp.groups.length > 0) return comp.groups;
  if (comp.groupBIds.length > 0) {
    return [
      { name: 'Grupo A', teamIds: comp.groupAIds },
      { name: 'Grupo B', teamIds: comp.groupBIds },
    ];
  }
  if (comp.matches.some((m) => m.stage === 'Fase de Liga')) {
    return [{ name: 'Fase de Liga', teamIds: comp.groupAIds }];
  }
  return [];
}

export function getLeagueQualificationZone(
  db: GameDatabase,
  leagueId: string,
  position1Indexed: number
): ContinentalCompetitionTemplate | null {
  const templates = getContinentalTemplates(db);
  for (const tpl of templates) {
    const appliesToLeague =
      !tpl.sourceLeagueIds ||
      tpl.sourceLeagueIds.length === 0 ||
      tpl.sourceLeagueIds.includes(leagueId);
    if (!appliesToLeague) continue;
    if (position1Indexed >= tpl.qualifyFromPos && position1Indexed <= tpl.qualifyToPos) {
      return tpl;
    }
  }
  return null;
}

export function getContinentalCompetitionsForLeague(
  db: GameDatabase,
  leagueId: string
): ContinentalCompetitionTemplate[] {
  return getContinentalTemplates(db).filter(
    (tpl) =>
      !tpl.sourceLeagueIds ||
      tpl.sourceLeagueIds.length === 0 ||
      tpl.sourceLeagueIds.includes(leagueId)
  );
}

function buildRoundRobinMatches(
  competitionId: string,
  stage: string,
  clubIds: string[],
  seasonStartYear: number,
  dayOffset = 0
): ContinentalMatch[] {
  if (clubIds.length < 2) return [];
  const list = [...clubIds];
  if (list.length % 2 !== 0) list.push('BYE');
  const n = list.length;
  const totalRounds = n - 1;
  const half = n / 2;

  const baseDates = [
    toIsoDate(seasonStartYear, 10, 14 + dayOffset),
    toIsoDate(seasonStartYear, 11, 4 + dayOffset),
    toIsoDate(seasonStartYear, 11, 25 + dayOffset),
    toIsoDate(seasonStartYear, 12, 9 + dayOffset),
    toIsoDate(seasonStartYear + 1, 2, 10 + dayOffset),
    toIsoDate(seasonStartYear + 1, 2, 24 + dayOffset),
  ];

  const matches: ContinentalMatch[] = [];
  for (let round = 0; round < totalRounds; round++) {
    const date = baseDates[round] || toIsoDate(seasonStartYear + 1, 2, Math.min(28, 10 + round * 3));
    for (let i = 0; i < half; i++) {
      const home = list[i];
      const away = list[n - 1 - i];
      if (home !== 'BYE' && away !== 'BYE') {
        const swap = round % 2 === 1 && i === 0;
        matches.push({
          id: generateId('cm'),
          competitionId,
          stage,
          matchday: round + 1,
          date,
          homeClubId: swap ? away : home,
          awayClubId: swap ? home : away,
          played: false,
          homeGoals: 0,
          awayGoals: 0,
          scorers: [],
        });
      }
    }
    const last = list.pop()!;
    list.splice(1, 0, last);
  }
  return matches;
}

export interface ContinentalStandingRow {
  clubId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  gd: number;
  pts: number;
}

export function computeContinentalGroupTable(
  clubIds: string[],
  matches: ContinentalMatch[],
  stage: string
): ContinentalStandingRow[] {
  const map = new Map<string, ContinentalStandingRow>();
  clubIds.forEach((id) =>
    map.set(id, { clubId: id, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, gd: 0, pts: 0 })
  );

  matches
    .filter((m) => m.stage === stage && m.played)
    .forEach((m) => {
      const h = map.get(m.homeClubId);
      const a = map.get(m.awayClubId);
      if (!h || !a) return;
      h.played += 1;
      a.played += 1;
      h.gf += m.homeGoals;
      h.ga += m.awayGoals;
      a.gf += m.awayGoals;
      a.ga += m.homeGoals;
      if (m.homeGoals > m.awayGoals) {
        h.won += 1;
        h.pts += 3;
        a.lost += 1;
      } else if (m.homeGoals < m.awayGoals) {
        a.won += 1;
        a.pts += 3;
        h.lost += 1;
      } else {
        h.drawn += 1;
        a.drawn += 1;
        h.pts += 1;
        a.pts += 1;
      }
    });

  return Array.from(map.values())
    .map((r) => ({ ...r, gd: r.gf - r.ga }))
    .sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf);
}

export function resolveQualifiedClubsForTemplates(
  db: GameDatabase,
  leagueRankingsByCompId: Record<string, string[]>
): Record<string, string[]> {
  const templates = getContinentalTemplates(db);
  const alreadyClaimed = new Set<string>();
  const result: Record<string, string[]> = {};

  for (const tpl of templates) {
    const sourceComps =
      tpl.sourceLeagueIds && tpl.sourceLeagueIds.length > 0
        ? db.competitions.filter((c) => tpl.sourceLeagueIds.includes(c.id))
        : db.competitions;

    const picked: string[] = [];
    const fromIdx = Math.max(0, tpl.qualifyFromPos - 1);
    const toIdx = Math.max(fromIdx + 1, tpl.qualifyToPos);

    for (const league of sourceComps) {
      const ranking = leagueRankingsByCompId[league.id] || league.teamIds;
      const slice = ranking.slice(fromIdx, toIdx);
      for (const tid of slice) {
        if (!alreadyClaimed.has(tid) && db.teams.some((t) => t.id === tid)) {
          alreadyClaimed.add(tid);
          picked.push(tid);
        }
      }
    }

    result[tpl.id] = picked;
  }

  return result;
}

function getKnockoutStageName(teamCount: number): 'Octavos' | 'Cuartos' | 'Semifinal' | 'Final' {
  if (teamCount <= 2) return 'Final';
  if (teamCount <= 4) return 'Semifinal';
  if (teamCount <= 8) return 'Cuartos';
  return 'Octavos';
}

function getContinentalKnockoutDate(
  seasonStartYear: number,
  stage: 'Octavos' | 'Cuartos' | 'Semifinal' | 'Final',
  dayOffset = 0
): string {
  if (stage === 'Octavos') return toIsoDate(seasonStartYear + 1, 2, 18 + dayOffset);
  if (stage === 'Cuartos') return toIsoDate(seasonStartYear + 1, 3, 10 + dayOffset);
  if (stage === 'Semifinal') return toIsoDate(seasonStartYear + 1, 4, 14 + dayOffset);
  return toIsoDate(seasonStartYear + 1, 5, 19 + dayOffset);
}

function buildKnockoutMatchesFromSeededList(
  compId: string,
  seededIds: string[],
  seasonStartYear: number,
  dayOffset = 0
): ContinentalMatch[] {
  const count = seededIds.length;
  if (count < 2) return [];
  const stage = getKnockoutStageName(count);
  const date = getContinentalKnockoutDate(seasonStartYear, stage, dayOffset);
  const md = stage === 'Octavos' ? 10 : stage === 'Cuartos' ? 11 : stage === 'Semifinal' ? 12 : 13;
  const matches: ContinentalMatch[] = [];
  const half = Math.floor(count / 2);
  for (let i = 0; i < half; i++) {
    matches.push({
      id: generateId('cm'),
      competitionId: compId,
      stage,
      matchday: md,
      date,
      homeClubId: seededIds[i],
      awayClubId: seededIds[count - 1 - i],
      played: false,
      homeGoals: 0,
      awayGoals: 0,
      scorers: [],
    });
  }
  return matches;
}

export function buildContinentalSeasonCompetitions(
  db: GameDatabase,
  seasonStartYear: number,
  leagueRankingsByCompId: Record<string, string[]>
): ContinentalCompetition[] {
  const seasonLabel = getSeasonLabel(seasonStartYear);
  const templates = getContinentalTemplates(db);
  const qualifiedMap = resolveQualifiedClubsForTemplates(db, leagueRankingsByCompId);
  const comps: ContinentalCompetition[] = [];

  templates.forEach((tpl, tplIdx) => {
    const qualified = qualifiedMap[tpl.id] || [];
    if (qualified.length < 2) return;

    const compId = `${tpl.id}_${seasonStartYear}`;
    const dayOffset = tplIdx % 2;
    const desiredGroups = clamp(Math.round(tpl.groupCount || 2), 1, 8);
    let groups: TournamentGroup[] = [];
    let matches: ContinentalMatch[] = [];

    if (qualified.length === 2) {
      matches = buildKnockoutMatchesFromSeededList(compId, qualified, seasonStartYear, dayOffset);
    } else if (tpl.format === 'knockout') {
      // Largest power of 2 <= qualified.length (2, 4, 8, 16)
      let pow2 = 2;
      while (pow2 * 2 <= qualified.length && pow2 < 16) pow2 *= 2;
      matches = buildKnockoutMatchesFromSeededList(
        compId,
        qualified.slice(0, pow2),
        seasonStartYear,
        dayOffset
      );
    } else if (tpl.format === 'groups_knockout') {
      // Respect user's configured groupCount, capped so every group has at least 2 clubs!
      const effectiveGroups = clamp(Math.min(desiredGroups, Math.floor(qualified.length / 2)), 1, 8);
      if (effectiveGroups === 1) {
        groups = [{ name: 'Fase de Liga', teamIds: [...qualified] }];
        matches = buildRoundRobinMatches(compId, 'Fase de Liga', qualified, seasonStartYear, dayOffset);
      } else {
        groups = Array.from({ length: effectiveGroups }, (_, gIdx) => ({
          name: `Grupo ${GROUP_LETTERS[gIdx] || gIdx + 1}`,
          teamIds: [] as string[],
        }));
        // Snake draft distribution so leagues & top seeds spread evenly across all N groups!
        qualified.forEach((tid, idx) => {
          const roundIdx = Math.floor(idx / effectiveGroups);
          const posInRound = idx % effectiveGroups;
          const targetGroup = roundIdx % 2 === 0 ? posInRound : effectiveGroups - 1 - posInRound;
          groups[targetGroup].teamIds.push(tid);
        });
        groups.forEach((g) => {
          matches.push(
            ...buildRoundRobinMatches(compId, g.name, g.teamIds, seasonStartYear, dayOffset)
          );
        });
      }
    } else {
      // league_final: single league table -> Final
      groups = [{ name: 'Fase de Liga', teamIds: [...qualified] }];
      matches = buildRoundRobinMatches(compId, 'Fase de Liga', qualified, seasonStartYear, dayOffset);
    }

    comps.push({
      id: compId,
      templateId: tpl.id,
      name: tpl.name,
      shortName: tpl.shortName,
      tier: tpl.tier,
      format: tpl.format,
      groupCount: groups.length || desiredGroups,
      groups,
      seasonLabel,
      prizeMoney: tpl.prizeMoney,
      winBonus: tpl.winBonus,
      qualifyFromPos: tpl.qualifyFromPos,
      qualifyToPos: tpl.qualifyToPos,
      sourceLeagueIds: [...(tpl.sourceLeagueIds || [])],
      qualifiedTeamIds: qualified,
      groupAIds: groups[0]?.teamIds || [...qualified],
      groupBIds: groups[1]?.teamIds || [],
      matches,
      championClubId: null,
      status: 'programada',
    });
  });

  return comps;
}

function buildInitialSeededRankings(db: GameDatabase): Record<string, string[]> {
  const rankings: Record<string, string[]> = {};
  for (const league of db.competitions) {
    const leagueTeams = league.teamIds
      .map((id) => db.teams.find((t) => t.id === id))
      .filter((t): t is Team => Boolean(t))
      .sort(
        (a, b) =>
          calculateTeamOverall(b, db.players).overall +
          b.reputation * 0.4 -
          (calculateTeamOverall(a, db.players).overall + a.reputation * 0.4)
      )
      .map((t) => t.id);
    rankings[league.id] = leagueTeams;
  }
  return rankings;
}

export function createInitialContinentalState(
  db: GameDatabase,
  seasonStartYear = 2026
): ContinentalState {
  const seeded = buildInitialSeededRankings(db);
  return {
    competitions: buildContinentalSeasonCompetitions(db, seasonStartYear, seeded),
    championsHistory: [],
    qualificationNote:
      'Temporada inaugural por coeficiente inicial de cada liga. A partir del 30 de junio, las plazas se asignan estrictamente según la clasificación final de liga.',
  };
}

export function resetContinentalForNewSeason(
  prev: ContinentalState | undefined,
  db: GameDatabase,
  leagueRankingsByCompId: Record<string, string[]>,
  nextSeasonStartYear: number
): ContinentalState {
  const championsHistory = prev?.championsHistory ? structuredClone(prev.championsHistory) : [];
  const nextComps = buildContinentalSeasonCompetitions(
    db,
    nextSeasonStartYear,
    leagueRankingsByCompId
  );

  const summary = nextComps
    .map((c) => {
      const names = c.qualifiedTeamIds
        .map((id) => db.teams.find((t) => t.id === id)?.shortName)
        .filter(Boolean)
        .join(', ');
      return `${c.shortName} [${names}]`;
    })
    .join(' · ');

  return {
    competitions: nextComps,
    championsHistory,
    qualificationNote: summary
      ? `Clasificados por Liga (${getSeasonLabel(nextSeasonStartYear - 1)}): ${summary}.`
      : 'Clasificación continental configurada desde la Base de Datos.',
  };
}

function simulateContinentalMatch(
  match: ContinentalMatch,
  db: GameDatabase,
  allowDraw: boolean
): void {
  const home = db.teams.find((t) => t.id === match.homeClubId);
  const away = db.teams.find((t) => t.id === match.awayClubId);
  const homeOvr = home ? calculateTeamOverall(home, db.players).overall : 75;
  const awayOvr = away ? calculateTeamOverall(away, db.players).overall : 75;

  const diff = homeOvr + 2 - awayOvr;
  const homeExp = clamp(1.35 + diff * 0.055, 0.35, 3.4);
  const awayExp = clamp(1.15 - diff * 0.05, 0.3, 3.2);

  const sampleGoals = (lambda: number) => {
    let g = 0;
    for (let i = 0; i < 6; i++) {
      if (Math.random() < lambda / 5.2) g += 1;
    }
    return g;
  };

  let hg = sampleGoals(homeExp);
  let ag = sampleGoals(awayExp);

  if (!allowDraw && hg === ag) {
    const homeEdge = clamp(0.5 + diff * 0.015, 0.3, 0.7);
    if (Math.random() < homeEdge) hg += 1;
    else ag += 1;
  }

  const pickScorers = (teamId: string, shortName: string, goals: number) => {
    const out: string[] = [];
    const attackers = db.players
      .filter((p) => p.teamId === teamId && (p.position === 'DL' || p.position === 'MC'))
      .sort((a, b) => b.attributes.kick - a.attributes.kick);
    for (let i = 0; i < goals; i++) {
      const p = attackers[Math.floor(Math.random() * Math.min(4, attackers.length))];
      out.push(`${p?.name || shortName} (${shortName})`);
    }
    return out;
  };

  match.played = true;
  match.homeGoals = hg;
  match.awayGoals = ag;
  match.scorers = [
    ...pickScorers(match.homeClubId, home?.shortName || 'LOC', hg),
    ...pickScorers(match.awayClubId, away?.shortName || 'VIS', ag),
  ];
}

const KNOCKOUT_STAGES: Array<'Octavos' | 'Cuartos' | 'Semifinal' | 'Final'> = [
  'Octavos',
  'Cuartos',
  'Semifinal',
  'Final',
];

function ensureKnockoutProgression(
  comp: ContinentalCompetition,
  seasonStartYear: number
): void {
  const groups = resolveContinentalGroups(comp);
  const groupStageNames = new Set(groups.map((g) => g.name));

  // 1) Progress from Group Stage -> First Knockout Round
  const hasAnyKnockout = comp.matches.some((m) =>
    KNOCKOUT_STAGES.includes(m.stage as 'Octavos' | 'Cuartos' | 'Semifinal' | 'Final')
  );
  if (groups.length > 0 && !hasAnyKnockout) {
    const groupMatches = comp.matches.filter((m) => groupStageNames.has(m.stage));
    if (groupMatches.length > 0 && groupMatches.every((m) => m.played)) {
      const tables = groups.map((g) =>
        computeContinentalGroupTable(g.teamIds, comp.matches, g.name)
      );
      const firsts = tables.map((t) => t[0]).filter(Boolean);
      const seconds = tables.map((t) => t[1]).filter(Boolean);

      // Build clean power-of-two qualifiers (2, 4, 8, or 16)
      let qualifiers: string[] = [];
      if (groups.length === 1) {
        qualifiers = tables[0].slice(0, 2).map((r) => r.clubId);
      } else {
        const raw = [...firsts, ...seconds].map((r) => r.clubId);
        let targetPow2 = 2;
        while (targetPow2 * 2 <= raw.length && targetPow2 < 16) targetPow2 *= 2;
        if (raw.length === targetPow2) {
          // Cross-seed 1st of Group A vs 2nd of last group, etc.
          qualifiers = [...firsts.map((r) => r.clubId), ...seconds.map((r) => r.clubId)];
        } else {
          // Sort all 2nd-place teams by pts/gd/gf to pick best runners-up up to targetPow2
          const bestSeconds = [...seconds]
            .sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf)
            .slice(0, Math.max(0, targetPow2 - firsts.length));
          qualifiers = [...firsts.map((r) => r.clubId), ...bestSeconds.map((r) => r.clubId)];
        }
      }

      if (qualifiers.length >= 2) {
        comp.matches.push(
          ...buildKnockoutMatchesFromSeededList(comp.id, qualifiers, seasonStartYear)
        );
      }
    }
  }

  // 2) Progress through Octavos -> Cuartos -> Semifinal -> Final
  for (let i = 0; i < KNOCKOUT_STAGES.length - 1; i++) {
    const curStage = KNOCKOUT_STAGES[i];
    const nextStage = KNOCKOUT_STAGES[i + 1];
    const curMatches = comp.matches.filter((m) => m.stage === curStage);
    const nextExists = comp.matches.some((m) => m.stage === nextStage);
    if (curMatches.length >= 2 && curMatches.every((m) => m.played) && !nextExists) {
      const winners = curMatches.map((m) =>
        m.homeGoals >= m.awayGoals ? m.homeClubId : m.awayClubId
      );
      const nextDate = getContinentalKnockoutDate(seasonStartYear, nextStage);
      const md = nextStage === 'Cuartos' ? 11 : nextStage === 'Semifinal' ? 12 : 13;
      for (let j = 0; j + 1 < winners.length; j += 2) {
        comp.matches.push({
          id: generateId('cm'),
          competitionId: comp.id,
          stage: nextStage,
          matchday: md,
          date: nextDate,
          homeClubId: winners[j],
          awayClubId: winners[j + 1],
          played: false,
          homeGoals: 0,
          awayGoals: 0,
          scorers: [],
        });
      }
    }
  }
}

export function advanceContinentalCalendarInPlace(
  career: CareerState,
  targetDateIso: string
): string | null {
  if (!career.continental) {
    career.continental = createInitialContinentalState(
      career.database,
      career.seasonStartYear || 2026
    );
  }
  const cont = career.continental;
  const seasonStartYear = career.seasonStartYear || 2026;
  const sym = career.database.rules.currencySymbol;
  let headline: string | null = null;

  for (const comp of cont.competitions) {
    if (comp.status === 'finalizada') continue;
    ensureKnockoutProgression(comp, seasonStartYear);

    const due = comp.matches.filter((m) => !m.played && m.date <= targetDateIso);
    if (due.length === 0) continue;

    comp.status = 'en_curso';
    const userTeamId = career.careerMode === 'national' ? null : career.userTeamId;

    for (const m of due) {
      const isKnockout = KNOCKOUT_STAGES.includes(
        m.stage as 'Octavos' | 'Cuartos' | 'Semifinal' | 'Final'
      );
      simulateContinentalMatch(m, career.database, !isKnockout);

      const hTeam = career.database.teams.find((t) => t.id === m.homeClubId);
      const aTeam = career.database.teams.find((t) => t.id === m.awayClubId);

      if (userTeamId && (m.homeClubId === userTeamId || m.awayClubId === userTeamId)) {
        const isHome = m.homeClubId === userTeamId;
        const ug = isHome ? m.homeGoals : m.awayGoals;
        const og = isHome ? m.awayGoals : m.homeGoals;
        const uTeam = career.database.teams.find((t) => t.id === userTeamId);
        let prize = 0;
        if (ug > og) {
          prize = comp.winBonus || 10000;
          if (uTeam) uTeam.budget += prize;
          if (career.board) {
            career.board.confidence = clamp(career.board.confidence + 3, 5, 100);
            career.board.fanSupport = clamp(career.board.fanSupport + 4, 5, 100);
          }
        } else if (ug === og) {
          prize = Math.round((comp.winBonus || 10000) * 0.35);
          if (uTeam) uTeam.budget += prize;
        } else if (career.board) {
          career.board.confidence = clamp(career.board.confidence - 2, 5, 100);
        }

        const icon = comp.tier === 'champions' ? '★' : '◆';
        headline = `${icon} ${comp.shortName} (${m.stage}): ${hTeam?.shortName} ${m.homeGoals}-${m.awayGoals} ${aTeam?.shortName}`;

        career.inbox.unshift({
          id: generateId('msg'),
          dateLabel: formatShortDate(m.date),
          sender: comp.name,
          subject: `${icon} ${comp.name} · ${m.stage}: ${hTeam?.shortName} ${m.homeGoals} - ${m.awayGoals} ${aTeam?.shortName}`,
          body: `Resultado continental: ${hTeam?.name} ${m.homeGoals} - ${m.awayGoals} ${aTeam?.name}.${
            m.scorers.length > 0 ? ` Goleadores: ${m.scorers.join(', ')}.` : ''
          }${prize > 0 ? ` Prima por resultado: +${prize.toLocaleString('es-ES')} ${sym}.` : ''}`,
          category: 'Partido',
          read: false,
        });
      }
    }

    ensureKnockoutProgression(comp, seasonStartYear);

    const finalMatch = comp.matches.find((m) => m.stage === 'Final' && m.played);
    if (finalMatch && !comp.championClubId) {
      const champId =
        finalMatch.homeGoals >= finalMatch.awayGoals ? finalMatch.homeClubId : finalMatch.awayClubId;
      const champ = career.database.teams.find((t) => t.id === champId);
      comp.championClubId = champId;
      comp.status = 'finalizada';

      if (champ) {
        champ.budget += comp.prizeMoney;
        if (champ.id === career.userTeamId && career.board) {
          career.board.confidence = clamp(career.board.confidence + 12, 5, 100);
          career.board.fanSupport = clamp(career.board.fanSupport + 15, 5, 100);
        }
      }

      cont.championsHistory.unshift({
        seasonLabel: comp.seasonLabel,
        competitionName: comp.name,
        tier: comp.tier,
        championClubId: champId,
        championName: champ?.name || 'Campeón',
      });

      const hName = career.database.teams.find((t) => t.id === finalMatch.homeClubId)?.name || 'Local';
      const aName = career.database.teams.find((t) => t.id === finalMatch.awayClubId)?.name || 'Visitante';

      headline = `🏆 ¡${champ?.name || 'Campeón'} conquista la ${comp.name} ${comp.seasonLabel}!`;
      career.inbox.unshift({
        id: generateId('msg'),
        dateLabel: formatShortDate(finalMatch.date),
        sender: `Comité ${comp.name}`,
        subject: `🏆 ¡${champ?.name || 'Campeón'} CAMPEÓN de la ${comp.name}!`,
        body: `Final disputada el ${formatShortDate(finalMatch.date)}: ${hName} ${finalMatch.homeGoals} - ${finalMatch.awayGoals} ${aName}. ${
          champ
            ? `${champ.name} recibe el premio de campeón (+${comp.prizeMoney.toLocaleString('es-ES')} ${sym}).`
            : ''
        }`,
        category: 'Directiva',
        read: false,
      });
    }
  }

  return headline;
}

export function simulateNextContinentalMatchdayInPlace(
  career: CareerState,
  competitionId: string
): string | null {
  if (!career.continental) return null;
  const comp = career.continental.competitions.find((c) => c.id === competitionId);
  if (!comp) return null;
  ensureKnockoutProgression(comp, career.seasonStartYear || 2026);
  const nextUnplayed = comp.matches
    .filter((m) => !m.played)
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  if (!nextUnplayed) return null;
  return advanceContinentalCalendarInPlace(career, nextUnplayed.date);
}
