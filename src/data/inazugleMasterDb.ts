import inazugleCompact from './inazugleCompact.json';
import {
  BadgeIcon,
  ElementType,
  Formation,
  GameDatabase,
  Hissatsu,
  Player,
  Position,
  Scout,
  Team,
} from '../types/game';
import {
  DEFAULT_INTERNATIONAL_COMPETITIONS,
  FFI_NATIONAL_TEAMS,
} from '../engine/internationalEngine';
import { DEFAULT_CONTINENTAL_COMPETITIONS } from '../engine/continentalEngine';
import { DEFAULT_DOMESTIC_CUPS } from '../engine/domesticCupEngine';
import { autoPickLineup, calculatePlayerOverall, clamp } from '../engine/utils';

type CompactTeamTuple = [
  string, // id
  string, // name
  string, // shortName
  string, // city
  string, // stadium
  string, // primaryColor
  string, // secondaryColor
  string, // badgeIcon
  number, // reputation
  number, // budget
  string, // nationality
];

type CompactPlayerTuple = [
  string, // charaId (CloudFront path)
  string, // name
  number, // posIdx (0..3)
  number, // elIdx (0..3)
  number, // age
  string, // nationality
  number, // teamIdx (-1 = Free Agent)
  number, // kick
  number, // control
  number, // technique
  number, // pressure
  number, // physical
  number, // agility
  number, // intelligence
  string, // canonicalId (optional)
];

interface CompactCatalog {
  v: string;
  teams: CompactTeamTuple[];
  players: CompactPlayerTuple[];
}

const POSITIONS: Position[] = ['PR', 'DF', 'MC', 'DL'];
const ELEMENTS: ElementType[] = ['Montaña', 'Fuego', 'Aire', 'Bosque'];

const CDN_BASE = 'https://dxi4wb638ujep.cloudfront.net/1/';

function normLv50(v: number): number {
  // Official Inazugle Lv50 stats span ~80..121 -> map cleanly to 54..95
  return clamp(Math.round(54 + ((v - 80) / 41) * 41), 50, 96);
}

const ICONIC_HISSATSUS: Record<string, string[]> = {
  'Mark Evans': ['h_mano_celestial', 'h_mano_magica', 'h_puno_furia'],
  'Axel Blaze': ['h_tornado_fuego', 'h_tormenta_fuego', 'h_ventisca_fuego'],
  'Jude Sharp': ['h_pinguino_2', 'h_espejismo_balon', 'h_tiro_cometa'],
  'Shawn Froste': ['h_ventisca_eterna', 'h_aullido_lobo', 'h_paisaje_helado'],
  'Byron Love': ['h_sabiduria_divina', 'h_hora_celestial', 'h_alas_celestiales'],
  'Kevin Dragonfly': ['h_remate_dragon', 'h_tormenta_fuego'],
  'Nathan Swift': ['h_entrada_huracan', 'h_danza_viento'],
  'Jack Wallside': ['h_el_muro', 'h_montana'],
  'Joseph King': ['h_escudo_fuerza', 'h_colmillo_pantera'],
  'David Samford': ['h_pinguino_2', 'h_espejismo_balon'],
  'Xavier Foster': ['h_canon_meteoritos', 'h_supernova'],
  'Xene': ['h_canon_meteoritos', 'h_supernova'],
};

function pickHissatsusForPlayer(
  name: string,
  position: Position,
  element: ElementType,
  allHissatsus: Hissatsu[],
  seed: number
): string[] {
  const validIds = new Set(allHissatsus.map((h) => h.id));
  const iconic = ICONIC_HISSATSUS[name];
  if (iconic) {
    const matched = iconic.filter((id) => validIds.has(id));
    if (matched.length > 0) return matched;
  }

  const preferredCats: Record<Position, Hissatsu['category'][]> = {
    PR: ['Parada', 'Bloqueo'],
    DF: ['Bloqueo', 'Regate'],
    MC: ['Regate', 'Tiro', 'Bloqueo'],
    DL: ['Tiro', 'Regate'],
  };

  const picked: string[] = [];
  for (const cat of preferredCats[position]) {
    const sameEl = allHissatsus.filter((h) => h.category === cat && h.element === element);
    const pool = sameEl.length > 0 ? sameEl : allHissatsus.filter((h) => h.category === cat);
    if (pool.length > 0) {
      const chosen = pool[seed % pool.length];
      if (!picked.includes(chosen.id)) picked.push(chosen.id);
    }
    if (picked.length >= 2) break;
  }
  return picked;
}

const DEFAULT_LEAGUE_CLUB_IDS = [
  't_raimon',
  't_royal',
  't_zeus',
  't_kirkwood',
  't_alpine',
  't_cloister',
  't_occult',
  't_wild',
  't_brain',
  't_shuriken',
];

export function buildInazugleMasterDatabase(
  hissatsus: Hissatsu[],
  formations: Formation[],
  scouts: Scout[]
): GameDatabase {
  const catalog = inazugleCompact as unknown as CompactCatalog;

  const teams: Team[] = catalog.teams.map((t) => ({
    id: t[0],
    name: t[1],
    shortName: t[2],
    city: t[3],
    stadium: t[4],
    coachName: `Entrenador ${t[2]}`,
    founded: 2008,
    primaryColor: t[5],
    secondaryColor: t[6],
    badgeIcon: (t[7] as BadgeIcon) || 'shield',
    budget: t[9],
    reputation: t[8],
    formationId: formations[0]?.id || 'f_442',
    lineup: [],
    bench: [],
    tactics: {
      mentality: t[8] >= 84 ? 'Ofensiva' : 'Equilibrada',
      tempo: 'Normal',
      pressing: t[8] >= 82 ? 'Alto' : 'Medio',
      hissatsuPolicy: 'Equilibrado',
    },
  }));

  const teamNumberCounters = new Map<string, number>();

  const players: Player[] = catalog.players.map((row, idx) => {
    const [
      charaId,
      name,
      posIdx,
      elIdx,
      age,
      nat,
      teamIdx,
      rawKick,
      rawCtrl,
      rawTech,
      rawPres,
      rawPhys,
      rawAgil,
      rawIntel,
      canonicalId,
    ] = row;

    const position = POSITIONS[posIdx] || 'MC';
    const element = ELEMENTS[elIdx] || 'Aire';
    const team = teamIdx >= 0 ? teams[teamIdx] : null;
    const teamId = team ? team.id : null;

    // Assign jersey number cleanly per club
    let num = ((idx % 98) + 1);
    if (teamId) {
      const nextNum = (teamNumberCounters.get(teamId) || 0) + 1;
      teamNumberCounters.set(teamId, nextNum);
      num = Math.min(99, nextNum);
    }

    const attributes = {
      kick: normLv50(rawKick),
      dribble: normLv50(rawCtrl * 0.55 + rawTech * 0.45),
      defense: normLv50(rawPres * 0.52 + rawIntel * 0.48),
      technique: normLv50(rawTech),
      speed: normLv50(rawAgil),
      stamina: normLv50(rawPhys),
      control:
        position === 'PR'
          ? normLv50(rawCtrl * 0.5 + rawAgil * 0.5)
          : normLv50(rawCtrl),
      luck: normLv50(rawIntel * 0.45 + rawTech * 0.35 + rawAgil * 0.2),
    };

    const tempPlayer = { position, attributes } as Player;
    const ovr = calculatePlayerOverall(tempPlayer);
    const potential = clamp(
      ovr + (age <= 14 ? 9 : age <= 16 ? 5 : 2) + (idx % 4),
      ovr,
      97
    );
    const value = Math.max(
      8000,
      Math.round((Math.pow(Math.max(1, ovr - 45), 2.15) * 42) / 1000) * 1000
    );
    const wage = Math.max(400, Math.round((value * 0.032) / 50) * 50);

    return {
      id: canonicalId || `p_iz_${idx + 1}`,
      name,
      teamId,
      nationality: nat || 'JP',
      position,
      element,
      age,
      number: num,
      hairColor: '#1e293b',
      skinTone: '#f3c6a5',
      customAvatarUrl: `${CDN_BASE}${charaId}.webp`,
      attributes,
      maxPe: clamp(110 + Math.round((attributes.stamina - 50) * 1.4), 105, 195),
      maxPt: clamp(110 + Math.round((attributes.technique - 50) * 1.5), 105, 200),
      fitness: 96,
      morale: 80,
      potential,
      value,
      wage,
      contractYears: teamId ? 2 + (idx % 3) : 0,
      squadRole: teamId ? (ovr >= 82 ? 'Estrella' : ovr >= 74 ? 'Titular' : 'Rotación') : undefined,
      releaseClause: teamId ? Math.round(value * 1.65) : undefined,
      hissatsuIds: pickHissatsusForPlayer(name, position, element, hissatsus, idx),
      seasonStats: { matches: 0, goals: 0, assists: 0, saves: 0, hissatsuUsed: 0, ratingSum: 0 },
    };
  });

  const starterLeagueIds = DEFAULT_LEAGUE_CLUB_IDS.filter((id) =>
    teams.some((t) => t.id === id)
  );
  const finalLeagueIds =
    starterLeagueIds.length >= 6 ? starterLeagueIds : teams.slice(0, 10).map((t) => t.id);

  const db: GameDatabase = {
    version: catalog.v || '2.0.0-inazugle',
    name: 'Inazugle Oficial (zukan.inazuma.jp)',
    teams,
    players,
    hissatsus: structuredClone(hissatsus),
    formations: structuredClone(formations),
    scouts: structuredClone(scouts),
    nationalTeams: structuredClone(FFI_NATIONAL_TEAMS),
    internationalCompetitions: structuredClone(DEFAULT_INTERNATIONAL_COMPETITIONS),
    continentalCompetitions: structuredClone(DEFAULT_CONTINENTAL_COMPETITIONS),
    domesticCups: structuredClone(DEFAULT_DOMESTIC_CUPS),
    competitions: [
      {
        id: 'comp_ff_league',
        name: 'Liga Fútbol Frontier',
        shortName: 'LFF',
        type: 'Liga',
        teamIds: finalLeagueIds,
        pointsForWin: 3,
        pointsForDraw: 1,
        pointsForLoss: 0,
        rounds: 2,
        prizeMoney: 350000,
      },
    ],
    rules: {
      currencySymbol: 'PP',
      matchDurationMinutes: 60,
      maxSubstitutions: 5,
      elementBonusMultiplier: 1.25,
      ptRegenPerHalf: 18,
      peDrainMultiplier: 1.0,
      trainingGrowthMultiplier: 1.0,
      hissatsuBaseChance: 0.42,
      transferWindowOpen: true,
      allowNegativeBudget: false,
    },
  };

  // Auto-pick valid starting 11 + 7 bench for all 182 clubs once at initialization!
  const playersByTeam = new Map<string, Player[]>();
  for (const p of db.players) {
    if (!p.teamId) continue;
    let arr = playersByTeam.get(p.teamId);
    if (!arr) {
      arr = [];
      playersByTeam.set(p.teamId, arr);
    }
    arr.push(p);
  }

  const defaultForm = db.formations[0];
  for (const team of db.teams) {
    const squad = playersByTeam.get(team.id) || [];
    if (squad.length === 0) continue;
    const picked = autoPickLineup(team, { ...db, players: squad });
    team.lineup = picked.lineup;
    team.bench = picked.bench;
    if (defaultForm && team.lineup.length < 11 && squad.length >= 11) {
      team.lineup = squad.slice(0, 11).map((p) => p.id);
      team.bench = squad.slice(11, 18).map((p) => p.id);
    }
  }

  return db;
}
