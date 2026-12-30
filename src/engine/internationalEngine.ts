import {
  CareerState,
  GameDatabase,
  InternationalCompetition,
  InternationalCompetitionTemplate,
  InternationalMatch,
  InternationalState,
  NationalTeam,
  Player,
  TournamentGroup,
} from '../types/game';
import {
  calculatePlayerOverall,
  clamp,
  generateId,
  resolvePlayerNationality,
} from './utils';
import { normalizeFlagCode } from '../components/Layout/CountryFlag';
import {
  formatShortDate,
  getSeasonLabel,
  toIsoDate,
} from './calendarEngine';

export const FFI_NATIONAL_TEAMS: NationalTeam[] = [
  {
    id: 'nt_japan',
    name: 'Inazuma Japón',
    country: 'Japón',
    flag: 'JP',
    shortName: 'JPN',
    primaryColor: '#1d4ed8',
    secondaryColor: '#facc15',
    rating: 85,
    confederation: 'Asia',
    coachName: 'Percival Travis',
    isJapan: true,
    stars: [
      { name: 'Mark Evans', position: 'PR', ovr: 86, signatureHissatsu: 'Mano Dimensional' },
      { name: 'Axel Blaze', position: 'DL', ovr: 87, signatureHissatsu: 'Tormenta de Fuego' },
      { name: 'Jude Sharp', position: 'MC', ovr: 86, signatureHissatsu: 'Pingüino Emperador Nº 3' },
      { name: 'Shawn Froste', position: 'DL', ovr: 85, signatureHissatsu: 'Aullido de Lobo' },
    ],
  },
  {
    id: 'nt_costail',
    name: 'The Little Giants',
    country: 'Costail',
    flag: 'CG',
    shortName: 'COS',
    primaryColor: '#dc2626',
    secondaryColor: '#facc15',
    rating: 88,
    confederation: 'África',
    coachName: 'David Evans',
    stars: [
      { name: 'Héctor Helio', position: 'PR', ovr: 90, signatureHissatsu: 'Mano Espiritual / Disparo X' },
      { name: 'Drago Hill', position: 'DL', ovr: 87, signatureHissatsu: 'Mandíbula Doble' },
      { name: 'Maximino Cruz', position: 'MC', ovr: 85, signatureHissatsu: 'Impulso Aéreo' },
      { name: 'Walter Mountain', position: 'DF', ovr: 85, signatureHissatsu: 'Tierra Temblorosa' },
    ],
  },
  {
    id: 'nt_italy',
    name: 'Orfeo',
    country: 'Italia',
    flag: 'IT',
    shortName: 'ITA',
    primaryColor: '#2563eb',
    secondaryColor: '#ffffff',
    rating: 86,
    confederation: 'Europa',
    coachName: 'Ray Dark / Hidetoshi',
    stars: [
      { name: 'Paolo Bianchi', position: 'DL', ovr: 88, signatureHissatsu: 'Espada de Odín' },
      { name: 'Hidetoshi Nakata', position: 'MC', ovr: 89, signatureHissatsu: 'Tiro Valiente' },
      { name: 'Gigi Blasi', position: 'PR', ovr: 85, signatureHissatsu: 'Guardia Coliseo' },
      { name: 'Angelo Gabrini', position: 'MC', ovr: 83, signatureHissatsu: 'Contraataque Catenaccio' },
    ],
  },
  {
    id: 'nt_brazil',
    name: 'Os Reis (El Reino)',
    country: 'Brasil',
    flag: 'BR',
    shortName: 'BRA',
    primaryColor: '#eab308',
    secondaryColor: '#16a34a',
    rating: 87,
    confederation: 'América',
    coachName: 'Zoolan Rice / Leonel',
    stars: [
      { name: 'Mac Robingo', position: 'DL', ovr: 89, signatureHissatsu: 'Golpe de Samba' },
      { name: 'Falcão da Silva', position: 'PR', ovr: 85, signatureHissatsu: 'Parada Capoeira' },
      { name: 'Lagarto Carlos', position: 'DF', ovr: 84, signatureHissatsu: 'Superelástica' },
      { name: 'Arthur', position: 'MC', ovr: 84, signatureHissatsu: 'Ola Amazónica' },
    ],
  },
  {
    id: 'nt_argentina',
    name: 'Los Emperadores',
    country: 'Argentina',
    flag: 'AR',
    shortName: 'ARG',
    primaryColor: '#38bdf8',
    secondaryColor: '#ffffff',
    rating: 84,
    confederation: 'América',
    coachName: 'Diego Oro',
    stars: [
      { name: 'Thiago Torres', position: 'DF', ovr: 88, signatureHissatsu: 'Muro de Hierro' },
      { name: 'Leone Batigo', position: 'DL', ovr: 85, signatureHissatsu: 'Fuego Helado' },
      { name: 'Jorge Ortega', position: 'MC', ovr: 82, signatureHissatsu: 'Tango Relámpago' },
      { name: 'Julio Acosta', position: 'PR', ovr: 82, signatureHissatsu: 'Mano Andina' },
    ],
  },
  {
    id: 'nt_usa',
    name: 'Unicornio',
    country: 'Estados Unidos',
    flag: 'US',
    shortName: 'USA',
    primaryColor: '#1e3a8a',
    secondaryColor: '#ef4444',
    rating: 85,
    confederation: 'América',
    coachName: 'Mac Scride',
    stars: [
      { name: 'Mark Kruger', position: 'MC', ovr: 86, signatureHissatsu: 'Gran Lobo' },
      { name: 'Dylan Keats', position: 'DL', ovr: 86, signatureHissatsu: 'Tiro Unicornio' },
      { name: 'Erik Eagle (USA)', position: 'MC', ovr: 86, signatureHissatsu: 'Pegaso Volador' },
      { name: 'Billy Rapid', position: 'PR', ovr: 82, signatureHissatsu: 'Destello Estelar' },
    ],
  },
  {
    id: 'nt_england',
    name: 'Caballeros de la Reina',
    country: 'Inglaterra',
    flag: 'GB',
    shortName: 'ENG',
    primaryColor: '#f8fafc',
    secondaryColor: '#b91c1c',
    rating: 83,
    confederation: 'Europa',
    coachName: 'Aaron Adams',
    stars: [
      { name: 'Edgar Partinus', position: 'DL', ovr: 87, signatureHissatsu: 'Excalibur' },
      { name: 'Freddie McQueen', position: 'PR', ovr: 82, signatureHissatsu: 'Puño Galáctico' },
      { name: 'Lance Rotten', position: 'DF', ovr: 81, signatureHissatsu: 'Muralla Real' },
      { name: 'Philip Owen', position: 'MC', ovr: 81, signatureHissatsu: 'Táctica Caballeros' },
    ],
  },
  {
    id: 'nt_korea',
    name: 'Dragones de Fuego',
    country: 'Corea del Sur',
    flag: 'KR',
    shortName: 'KOR',
    primaryColor: '#b91c1c',
    secondaryColor: '#1e293b',
    rating: 85,
    confederation: 'Asia',
    coachName: 'Chang Soo Choi',
    stars: [
      { name: 'Byron Love (KOR)', position: 'MC', ovr: 87, signatureHissatsu: 'Hora Celestial' },
      { name: 'Claude Beacons', position: 'DL', ovr: 86, signatureHissatsu: 'Llamarada Atómica' },
      { name: 'Bryce Whitingale', position: 'DL', ovr: 86, signatureHissatsu: 'Balón Iceberg' },
      { name: 'Chang Soo Choi', position: 'MC', ovr: 84, signatureHissatsu: 'Presión Perfecta' },
    ],
  },
  {
    id: 'nt_australia',
    name: 'Big Waves',
    country: 'Australia',
    flag: 'AU',
    shortName: 'AUS',
    primaryColor: '#0284c7',
    secondaryColor: '#facc15',
    rating: 79,
    confederation: 'Asia',
    coachName: 'Dolphin Coach',
    stars: [
      { name: 'Dolph Hensen', position: 'MC', ovr: 82, signatureHissatsu: 'Tiburón Megalodón' },
      { name: 'Gene Whalon', position: 'PR', ovr: 80, signatureHissatsu: 'Gran Barrera' },
      { name: 'Cole Launce', position: 'DL', ovr: 79, signatureHissatsu: 'Ola Gigante' },
    ],
  },
  {
    id: 'nt_qatar',
    name: 'Leones del Desierto',
    country: 'Catar',
    flag: 'QA',
    shortName: 'QAT',
    primaryColor: '#991b1b',
    secondaryColor: '#fde047',
    rating: 78,
    confederation: 'Asia',
    coachName: 'Elijah',
    stars: [
      { name: 'Bjorn Kyle', position: 'DL', ovr: 81, signatureHissatsu: 'Espejismo de Arena' },
      { name: 'Nasser Mustafa', position: 'PR', ovr: 79, signatureHissatsu: 'Tormenta de Dunas' },
      { name: 'Zak Abdulla', position: 'DF', ovr: 78, signatureHissatsu: 'Muro del Oasis' },
    ],
  },
];

export function isPlayerEligibleForNationalTeam(
  player: Player,
  nationalTeam: Pick<NationalTeam, 'flag'>
): boolean {
  const playerNat = normalizeFlagCode(resolvePlayerNationality(player.id, player.nationality));
  const teamNat = normalizeFlagCode(nationalTeam.flag);
  return playerNat === teamNat;
}

export function autoPickCallupForNationalTeam(
  players: Player[],
  nationalTeam: Pick<NationalTeam, 'flag'>
): string[] {
  const eligible = players.filter((p) => isPlayerEligibleForNationalTeam(p, nationalTeam));
  const pickPos = (pos: Player['position'], count: number, exclude: Set<string>) =>
    eligible
      .filter((p) => p.position === pos && !exclude.has(p.id))
      .sort((a, b) => calculatePlayerOverall(b) - calculatePlayerOverall(a))
      .slice(0, count);

  const chosen = new Set<string>();
  const add = (list: Player[]) => list.forEach((p) => chosen.add(p.id));

  add(pickPos('PR', 2, chosen));
  add(pickPos('DF', 5, chosen));
  add(pickPos('MC', 5, chosen));
  add(pickPos('DL', 4, chosen));

  if (chosen.size < 16) {
    eligible
      .filter((p) => !chosen.has(p.id))
      .sort((a, b) => calculatePlayerOverall(b) - calculatePlayerOverall(a))
      .slice(0, 16 - chosen.size)
      .forEach((p) => chosen.add(p.id));
  }

  return Array.from(chosen);
}

export function autoPickJapanCallup(players: Player[]): string[] {
  return autoPickCallupForNationalTeam(players, { flag: 'JP' });
}

const INTL_GROUP_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
const INTL_KNOCKOUT_STAGES: Array<'Octavos' | 'Cuartos' | 'Semifinal' | 'Final'> = [
  'Octavos',
  'Cuartos',
  'Semifinal',
  'Final',
];

export function resolveInternationalGroups(
  comp: Pick<InternationalCompetitionTemplate, 'type' | 'groups' | 'groupAIds' | 'groupBIds'>
): TournamentGroup[] {
  if (comp.groups && comp.groups.length > 0) return comp.groups;
  if (comp.type === 'continental' && comp.groupBIds.length === 0) {
    return [{ name: 'Fase Asiática', teamIds: [...comp.groupAIds] }];
  }
  const list: TournamentGroup[] = [{ name: 'Grupo A', teamIds: [...comp.groupAIds] }];
  if (comp.groupBIds.length > 0) {
    list.push({ name: 'Grupo B', teamIds: [...comp.groupBIds] });
  }
  return list;
}

function buildGroupMatches(
  compId: string,
  stage: string,
  teamIds: string[],
  dates: string[]
): InternationalMatch[] {
  if (teamIds.length < 2) return [];
  const list = [...teamIds];
  if (list.length % 2 !== 0) list.push('BYE');
  const n = list.length;
  const totalRounds = n - 1;
  const half = n / 2;
  const matches: InternationalMatch[] = [];

  for (let round = 0; round < totalRounds; round++) {
    const date = dates[round] || dates[dates.length - 1];
    for (let i = 0; i < half; i++) {
      const home = list[i];
      const away = list[n - 1 - i];
      if (home !== 'BYE' && away !== 'BYE') {
        const swap = round % 2 === 1 && i === 0;
        matches.push({
          id: generateId('im'),
          competitionId: compId,
          stage,
          date,
          homeTeamId: swap ? away : home,
          awayTeamId: swap ? home : away,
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

export const DEFAULT_INTERNATIONAL_COMPETITIONS: InternationalCompetitionTemplate[] = [
  {
    id: 'intl_tpl_ffi',
    name: 'Mundial Fútbol Frontier Internacional (FFI)',
    shortName: 'Mundial FFI',
    type: 'world_cup',
    groupCount: 2,
    groups: [
      { name: 'Grupo A', teamIds: ['nt_japan', 'nt_italy', 'nt_usa', 'nt_england'] },
      { name: 'Grupo B', teamIds: ['nt_costail', 'nt_brazil', 'nt_argentina', 'nt_korea'] },
    ],
    groupAIds: ['nt_japan', 'nt_italy', 'nt_usa', 'nt_england'],
    groupBIds: ['nt_costail', 'nt_brazil', 'nt_argentina', 'nt_korea'],
  },
  {
    id: 'intl_tpl_asia',
    name: 'Copa Asiática de Selecciones FFI',
    shortName: 'Copa Asia FFI',
    type: 'continental',
    groupCount: 1,
    groups: [
      { name: 'Grupo A', teamIds: ['nt_japan', 'nt_korea', 'nt_australia', 'nt_qatar'] },
    ],
    groupAIds: ['nt_japan', 'nt_korea', 'nt_australia', 'nt_qatar'],
    groupBIds: [],
  },
];

export function buildSeasonInternationalCompetitions(
  seasonStartYear: number,
  templates?: InternationalCompetitionTemplate[]
): InternationalCompetition[] {
  const seasonLabel = getSeasonLabel(seasonStartYear);
  const nextYear = seasonStartYear + 1;
  const sourceTemplates =
    templates && templates.length > 0 ? templates : DEFAULT_INTERNATIONAL_COMPETITIONS;

  return sourceTemplates.map((tpl, idx) => {
    const compId = `${tpl.id}_${seasonStartYear}`;
    const resolvedGroups = resolveInternationalGroups(tpl).filter((g) => g.teamIds.length >= 2);
    const groups =
      resolvedGroups.length > 0
        ? resolvedGroups.map((g, gi) => ({
            name: g.name || `Grupo ${INTL_GROUP_LETTERS[gi] || gi + 1}`,
            teamIds: [...g.teamIds],
          }))
        : [{ name: 'Grupo A', teamIds: [...tpl.groupAIds] }];

    const matches: InternationalMatch[] = [];

    if (tpl.type === 'continental') {
      const dayShift = idx % 3;
      groups.forEach((g, gIdx) => {
        const gShift = dayShift + (gIdx % 2);
        matches.push(
          ...buildGroupMatches(compId, g.name, g.teamIds, [
            toIsoDate(seasonStartYear, 10, 10 + gShift),
            toIsoDate(seasonStartYear, 10, 14 + gShift),
            toIsoDate(nextYear, 3, 22 + gShift),
            toIsoDate(nextYear, 3, 25 + gShift),
            toIsoDate(nextYear, 3, 28 + gShift),
          ])
        );
      });
      return {
        id: compId,
        name: `${tpl.name} (${seasonLabel})`,
        shortName: tpl.shortName,
        seasonLabel,
        type: 'continental',
        groupCount: groups.length,
        groups,
        groupAIds: [...(groups[0]?.teamIds || [])],
        groupBIds: [...(groups[1]?.teamIds || [])],
        matches,
        championTeamId: null,
        status: 'programada',
      };
    }

    // World Cup format (N customizable groups -> Knockouts in June!)
    groups.forEach((g, gIdx) => {
      const offset = gIdx % 2;
      matches.push(
        ...buildGroupMatches(compId, g.name, g.teamIds, [
          toIsoDate(nextYear, 6, 3 + offset),
          toIsoDate(nextYear, 6, 7 + offset),
          toIsoDate(nextYear, 6, 11 + offset),
          toIsoDate(nextYear, 6, 13 + offset),
          toIsoDate(nextYear, 6, 14 + offset),
        ])
      );
    });

    return {
      id: compId,
      name: `${tpl.name} (${nextYear})`,
      shortName: `${tpl.shortName} ${nextYear}`,
      seasonLabel,
      type: 'world_cup',
      groupCount: groups.length,
      groups,
      groupAIds: [...(groups[0]?.teamIds || [])],
      groupBIds: [...(groups[1]?.teamIds || [])],
      matches,
      championTeamId: null,
      status: 'programada',
    };
  });
}

export function createInitialInternationalState(
  players: Player[],
  seasonStartYear = 2026,
  db?: Pick<GameDatabase, 'nationalTeams' | 'internationalCompetitions'>,
  managedNationalTeamId: string | null = null
): InternationalState {
  const teams =
    db?.nationalTeams && db.nationalTeams.length > 0
      ? structuredClone(db.nationalTeams)
      : structuredClone(FFI_NATIONAL_TEAMS);
  const managedNt = managedNationalTeamId ? teams.find((t) => t.id === managedNationalTeamId) : null;
  const callupsByTeamId: Record<string, string[]> = {};
  teams.forEach((nt) => {
    callupsByTeamId[nt.id] = autoPickCallupForNationalTeam(players, nt);
  });
  const japanTeam = teams.find((t) => t.isJapan) || teams[0];
  const japanIds = japanTeam ? callupsByTeamId[japanTeam.id] || [] : autoPickJapanCallup(players);
  return {
    teams,
    competitions: buildSeasonInternationalCompetitions(
      seasonStartYear,
      db?.internationalCompetitions
    ),
    japanCallupPlayerIds: japanIds,
    callupsByTeamId,
    managingJapan: Boolean(managedNt?.isJapan),
    managedNationalTeamId: managedNt ? managedNt.id : null,
    championsHistory: [],
  };
}

export interface IntlStandingRow {
  teamId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
}

export function computeInternationalGroupTable(
  teamIds: string[],
  matches: InternationalMatch[],
  stage: InternationalMatch['stage']
): IntlStandingRow[] {
  const map = new Map<string, IntlStandingRow>();
  for (const tid of teamIds) {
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
    });
  }

  for (const m of matches) {
    if (!m.played || m.stage !== stage) continue;
    const h = map.get(m.homeTeamId);
    const a = map.get(m.awayTeamId);
    if (!h || !a) continue;
    h.played += 1;
    a.played += 1;
    h.goalsFor += m.homeGoals;
    h.goalsAgainst += m.awayGoals;
    a.goalsFor += m.awayGoals;
    a.goalsAgainst += m.homeGoals;
    if (m.homeGoals > m.awayGoals) {
      h.won += 1;
      h.points += 3;
      a.lost += 1;
    } else if (m.homeGoals < m.awayGoals) {
      a.won += 1;
      a.points += 3;
      h.lost += 1;
    } else {
      h.drawn += 1;
      a.drawn += 1;
      h.points += 1;
      a.points += 1;
    }
  }

  return Array.from(map.values())
    .map((r) => ({ ...r, goalDiff: r.goalsFor - r.goalsAgainst }))
    .sort((a, b) => b.points - a.points || b.goalDiff - a.goalDiff || b.goalsFor - a.goalsFor);
}

function getJapanDynamicRating(career: CareerState): number {
  const ids = career.international?.japanCallupPlayerIds || [];
  const called = ids
    .map((id) => career.database.players.find((p) => p.id === id))
    .filter((p): p is Player => Boolean(p));
  if (called.length < 6) return 85;
  const top11 = [...called]
    .sort((a, b) => calculatePlayerOverall(b) - calculatePlayerOverall(a))
    .slice(0, 11);
  return Math.round(top11.reduce((s, p) => s + calculatePlayerOverall(p), 0) / top11.length);
}

function simulateIntlMatch(
  match: InternationalMatch,
  teams: NationalTeam[],
  career: CareerState,
  mustHaveWinner: boolean
): void {
  const home = teams.find((t) => t.id === match.homeTeamId);
  const away = teams.find((t) => t.id === match.awayTeamId);
  if (!home || !away) return;

  const managedId = career.managedNationalTeamId || career.international?.managedNationalTeamId || null;
  const homeRating = (home.isJapan ? getJapanDynamicRating(career) : home.rating) + (home.id === managedId ? 2 : 0);
  const awayRating = (away.isJapan ? getJapanDynamicRating(career) : away.rating) + (away.id === managedId ? 2 : 0);
  const diff = (homeRating - awayRating) * 0.045;

  const expectedHome = clamp(1.35 + diff, 0.45, 3.2);
  const expectedAway = clamp(1.25 - diff, 0.45, 3.2);

  const sampleGoals = (lam: number) => {
    let g = 0;
    for (let i = 0; i < 6; i++) {
      if (Math.random() < lam / 5.2) g += 1;
    }
    return g;
  };

  let hg = sampleGoals(expectedHome);
  let ag = sampleGoals(expectedAway);

  if (mustHaveWinner && hg === ag) {
    if (Math.random() < clamp(0.5 + diff * 0.25, 0.35, 0.65)) hg += 1;
    else ag += 1;
  }

  const pickScorerName = (team: NationalTeam): string => {
    if (team.isJapan) {
      const ids = career.international?.japanCallupPlayerIds || [];
      const attackers = ids
        .map((id) => career.database.players.find((p) => p.id === id))
        .filter((p): p is Player => Boolean(p))
        .filter((p) => p.position === 'DL' || p.position === 'MC');
      if (attackers.length > 0) {
        return attackers[Math.floor(Math.random() * attackers.length)].name;
      }
    }
    const pool = team.stars.filter((s) => s.position !== 'PR');
    const chosen = (pool.length ? pool : team.stars)[Math.floor(Math.random() * (pool.length || team.stars.length))];
    return chosen ? chosen.name : team.shortName;
  };

  const scorers: string[] = [];
  for (let i = 0; i < hg; i++) scorers.push(`${pickScorerName(home)} (${home.shortName})`);
  for (let i = 0; i < ag; i++) scorers.push(`${pickScorerName(away)} (${away.shortName})`);

  match.played = true;
  match.homeGoals = hg;
  match.awayGoals = ag;
  match.scorers = scorers;
}

/**
 * Runs on every calendar day advance: announces call-ups and simulates scheduled
 * international matches (Copa Asiática FFI & Mundial FFI), progressing knockouts automatically!
 */
export function advanceInternationalCalendarInPlace(
  next: CareerState,
  dateIso: string
): string | undefined {
  if (!next.international) {
    next.international = createInitialInternationalState(
      next.database.players,
      next.seasonStartYear || 2026
    );
  }
  const intl = next.international;
  const dateLabel = formatShortDate(dateIso);
  let headline: string | undefined;

  // Refresh call-ups cleanly ensuring strict nationality eligibility for every national team
  if (!intl.callupsByTeamId) intl.callupsByTeamId = {};
  const japanTeam = intl.teams.find((t) => t.isJapan) || intl.teams[0];
  intl.teams.forEach((nt) => {
    const existing = intl.callupsByTeamId![nt.id];
    const valid = (existing || []).filter((id) => {
      const pl = next.database.players.find((p) => p.id === id);
      return Boolean(pl && isPlayerEligibleForNationalTeam(pl, nt));
    });
    if (!existing || (nt.isJapan && valid.length < 11)) {
      intl.callupsByTeamId![nt.id] = autoPickCallupForNationalTeam(next.database.players, nt);
    } else {
      intl.callupsByTeamId![nt.id] = valid;
    }
  });
  if (japanTeam) {
    intl.japanCallupPlayerIds = intl.callupsByTeamId[japanTeam.id] || [];
  }

  const mmdd = dateIso.slice(5);
  if (mmdd === '10-05' || mmdd === '05-28') {
    if (!intl.managingJapan) {
      intl.japanCallupPlayerIds = autoPickJapanCallup(next.database.players);
    }
    const userCalled = next.database.players.filter(
      (p) => p.teamId === next.userTeamId && intl.japanCallupPlayerIds.includes(p.id)
    );
    userCalled.forEach((p) => {
      p.morale = clamp(p.morale + 5, 10, 100);
      p.value = Math.round(p.value * 1.03);
    });
    const compName = mmdd === '10-05' ? 'la Copa Asiática FFI' : 'el Mundial Fútbol Frontier Internacional (FFI)';
    next.inbox.unshift({
      id: generateId('msg'),
      dateLabel,
      sender: 'Selección Inazuma Japón',
      subject: `Convocatoria Oficial de Inazuma Japón para ${compName}`,
      body:
        userCalled.length > 0
          ? `¡Orgullo para el club! ${userCalled.length} ${
              userCalled.length === 1 ? 'jugador tuyo ha sido convocado' : 'jugadores tuyos han sido convocados'
            } con Inazuma Japón: ${userCalled.map((p) => p.name).join(', ')} (+5% moral y revalorización). Consulta el torneo en Clasificación → Selecciones (FFI).`
          : `Inazuma Japón ha anunciado su lista de 16 convocados para ${compName}. Puedes seguir el torneo (o asumir como Seleccionador) en Clasificación → Selecciones (FFI).`,
      category: 'Sistema',
      read: false,
    });
    headline = `Convocatoria de Inazuma Japón anunciada (${userCalled.length} de tu club)`;
  }

  for (const comp of intl.competitions) {
    if (comp.status === 'finalizada') continue;

    // 1) Play any matches scheduled for today
    const dueToday = comp.matches.filter((m) => !m.played && m.date <= dateIso);
    if (dueToday.length > 0) {
      comp.status = 'en_curso';
      for (const m of dueToday) {
        const mustWin = INTL_KNOCKOUT_STAGES.includes(
          m.stage as 'Octavos' | 'Cuartos' | 'Semifinal' | 'Final'
        );
        simulateIntlMatch(m, intl.teams, next, mustWin);
      }
    }

    const groups = resolveInternationalGroups(comp);
    const groupStageNames = new Set(groups.map((g) => g.name));
    const nextYear = (next.seasonStartYear || 2026) + 1;

    // 2) Single-group Continental League (1 group -> 1st place wins directly!)
    if (comp.type === 'continental' && groups.length === 1) {
      const grp = groups[0];
      if (comp.matches.length > 0 && comp.matches.every((m) => m.played)) {
        const table = computeInternationalGroupTable(grp.teamIds, comp.matches, grp.name);
        const champ = intl.teams.find((t) => t.id === table[0]?.teamId);
        comp.status = 'finalizada';
        comp.championTeamId = champ?.id || null;
        if (champ) {
          intl.championsHistory.unshift({
            seasonLabel: comp.seasonLabel,
            competitionName: comp.name,
            championTeamId: champ.id,
            championName: champ.name,
            championFlag: champ.flag,
          });
          next.inbox.unshift({
            id: generateId('msg'),
            dateLabel,
            sender: 'Federación Internacional FFI',
            subject: `🏆 ¡${champ.name} (${champ.country}) conquista la ${comp.shortName}!`,
            body: `${champ.name} se corona campeón de la ${comp.name} con ${table[0].points} puntos.`,
            category: 'Sistema',
            read: false,
          });
          headline = `🏆 ${champ.name} gana la ${comp.shortName}!`;
        }
      }
      continue;
    }

    // 3) Multi-group (or World Cup) progression: N Groups -> Octavos / Cuartos / Semifinales -> Final
    const groupMatches = comp.matches.filter((m) => groupStageNames.has(m.stage));
    const hasAnyKnockout = comp.matches.some((m) =>
      INTL_KNOCKOUT_STAGES.includes(m.stage as 'Octavos' | 'Cuartos' | 'Semifinal' | 'Final')
    );

    const getStageDate = (st: 'Octavos' | 'Cuartos' | 'Semifinal' | 'Final') => {
      if (comp.type === 'continental') {
        if (st === 'Octavos') return toIsoDate(nextYear, 3, 29);
        if (st === 'Cuartos') return toIsoDate(nextYear, 4, 2);
        if (st === 'Semifinal') return toIsoDate(nextYear, 4, 5);
        return toIsoDate(nextYear, 4, 8);
      }
      if (st === 'Octavos') return toIsoDate(nextYear, 6, 15);
      if (st === 'Cuartos') return toIsoDate(nextYear, 6, 17);
      if (st === 'Semifinal') return toIsoDate(nextYear, 6, 19);
      return toIsoDate(nextYear, 6, 22);
    };

    if (groupMatches.length > 0 && groupMatches.every((m) => m.played) && !hasAnyKnockout) {
      const tables = groups.map((g) => computeInternationalGroupTable(g.teamIds, comp.matches, g.name));
      const firsts = tables.map((t) => t[0]).filter(Boolean);
      const seconds = tables.map((t) => t[1]).filter(Boolean);

      let qualifiers: string[] = [];
      if (groups.length === 1) {
        qualifiers = tables[0].slice(0, 2).map((r) => r.teamId);
      } else {
        const raw = [...firsts, ...seconds].map((r) => r.teamId);
        let pow2 = 2;
        while (pow2 * 2 <= raw.length && pow2 < 16) pow2 *= 2;
        if (raw.length === pow2) {
          qualifiers = [...firsts.map((r) => r.teamId), ...seconds.map((r) => r.teamId)];
        } else {
          const bestSeconds = [...seconds]
            .sort((a, b) => b.points - a.points || b.goalDiff - a.goalDiff || b.goalsFor - a.goalsFor)
            .slice(0, Math.max(0, pow2 - firsts.length));
          qualifiers = [...firsts.map((r) => r.teamId), ...bestSeconds.map((r) => r.teamId)];
        }
      }

      if (qualifiers.length >= 2) {
        const stageName: 'Octavos' | 'Cuartos' | 'Semifinal' | 'Final' =
          qualifiers.length <= 2
            ? 'Final'
            : qualifiers.length <= 4
            ? 'Semifinal'
            : qualifiers.length <= 8
            ? 'Cuartos'
            : 'Octavos';
        const koDate = getStageDate(stageName);
        const half = Math.floor(qualifiers.length / 2);
        for (let i = 0; i < half; i++) {
          comp.matches.push({
            id: generateId('im'),
            competitionId: comp.id,
            stage: stageName,
            date: koDate,
            homeTeamId: qualifiers[i],
            awayTeamId: qualifiers[qualifiers.length - 1 - i],
            played: false,
            homeGoals: 0,
            awayGoals: 0,
            scorers: [],
          });
        }
      }
    }

    // Advance knockout rounds: Octavos -> Cuartos -> Semifinal -> Final
    for (let i = 0; i < INTL_KNOCKOUT_STAGES.length - 1; i++) {
      const curStage = INTL_KNOCKOUT_STAGES[i];
      const nextStage = INTL_KNOCKOUT_STAGES[i + 1];
      const curMs = comp.matches.filter((m) => m.stage === curStage);
      const nextExists = comp.matches.some((m) => m.stage === nextStage);
      if (curMs.length >= 2 && curMs.every((m) => m.played) && !nextExists) {
        const winners = curMs.map((m) =>
          m.homeGoals >= m.awayGoals ? m.homeTeamId : m.awayTeamId
        );
        const nextDate = getStageDate(nextStage);
        for (let j = 0; j + 1 < winners.length; j += 2) {
          comp.matches.push({
            id: generateId('im'),
            competitionId: comp.id,
            stage: nextStage,
            date: nextDate,
            homeTeamId: winners[j],
            awayTeamId: winners[j + 1],
            played: false,
            homeGoals: 0,
            awayGoals: 0,
            scorers: [],
          });
        }
      }
    }

    const updatedFinal = comp.matches.find((m) => m.stage === 'Final');
    if (updatedFinal && updatedFinal.played) {
      const winnerId =
        updatedFinal.homeGoals >= updatedFinal.awayGoals ? updatedFinal.homeTeamId : updatedFinal.awayTeamId;
      const runnerId =
        winnerId === updatedFinal.homeTeamId ? updatedFinal.awayTeamId : updatedFinal.homeTeamId;
      const champ = intl.teams.find((t) => t.id === winnerId);
      const runner = intl.teams.find((t) => t.id === runnerId);
      comp.status = 'finalizada';
      comp.championTeamId = winnerId;

      if (champ) {
        intl.championsHistory.unshift({
          seasonLabel: comp.seasonLabel,
          competitionName: comp.name,
          championTeamId: champ.id,
          championName: champ.name,
          championFlag: champ.flag,
        });
        next.inbox.unshift({
          id: generateId('msg'),
          dateLabel,
          sender: 'Federación Internacional FFI',
          subject: `🏆 ¡${champ.name} (${champ.country}) CAMPEÓN DE ${comp.shortName}!`,
          body: `¡Final histórica del ${comp.name}! ${champ.name} venció a ${
            runner?.name || 'su rival'
          } (${updatedFinal.homeGoals}-${updatedFinal.awayGoals}) y levanta el trofeo internacional.`,
          category: 'Sistema',
          read: false,
        });
        headline = `🏆 ¡${champ.name} gana ${comp.shortName}!`;
      }
    }
  }

  return headline;
}

export function resetInternationalForNewSeason(
  prev: InternationalState | undefined,
  players: Player[],
  nextStartYear: number,
  db?: Pick<GameDatabase, 'nationalTeams' | 'internationalCompetitions'>
): InternationalState {
  const base = createInitialInternationalState(players, nextStartYear, db);
  if (!prev) return base;
  return {
    ...base,
    managingJapan: prev.managingJapan,
    managedNationalTeamId: prev.managedNationalTeamId ?? null,
    japanCallupPlayerIds: prev.managingJapan
      ? prev.japanCallupPlayerIds.filter((id) => players.some((p) => p.id === id))
      : base.japanCallupPlayerIds,
    championsHistory: prev.championsHistory || [],
  };
}
