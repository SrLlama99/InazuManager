import { ElementType, Player, Position, Team, TeamRoles, GameDatabase } from '../types/game';

export function getElementAdvantage(attacker: ElementType, defender: ElementType): 'strong' | 'weak' | 'neutral' {
  if (
    (attacker === 'Fuego' && defender === 'Bosque') ||
    (attacker === 'Bosque' && defender === 'Aire') ||
    (attacker === 'Aire' && defender === 'Montaña') ||
    (attacker === 'Montaña' && defender === 'Fuego')
  ) {
    return 'strong';
  }
  if (
    (defender === 'Fuego' && attacker === 'Bosque') ||
    (defender === 'Bosque' && attacker === 'Aire') ||
    (defender === 'Aire' && attacker === 'Montaña') ||
    (defender === 'Montaña' && attacker === 'Fuego')
  ) {
    return 'weak';
  }
  return 'neutral';
}

export function getElementMultiplier(
  attacker: ElementType,
  defender: ElementType,
  bonusMultiplier = 1.25
): number {
  const adv = getElementAdvantage(attacker, defender);
  if (adv === 'strong') return bonusMultiplier;
  if (adv === 'weak') return Number((1 / bonusMultiplier).toFixed(2));
  return 1;
}

export function normalizePlayerAttributes(raw: Record<string, number> | undefined, pos: Position): Player['attributes'] {
  const r = raw || {};
  const fallbackControl =
    typeof r.control === 'number'
      ? r.control
      : pos === 'PR'
      ? (r.catch ?? r.technique ?? 70)
      : (r.pass ?? r.technique ?? 68);
  const fallbackLuck =
    typeof r.luck === 'number'
      ? r.luck
      : Math.max(40, Math.min(95, Math.round(((r.technique ?? 70) + (r.kick ?? 65)) / 2)));

  return {
    kick: r.kick ?? 65,
    dribble: r.dribble ?? 65,
    defense: r.defense ?? 65,
    technique: r.technique ?? 68,
    speed: r.speed ?? 68,
    stamina: r.stamina ?? 68,
    control: fallbackControl,
    luck: fallbackLuck,
  };
}

export function calculatePlayerOverall(player: Player): number {
  const a = normalizePlayerAttributes(player.attributes as unknown as Record<string, number>, player.position);
  switch (player.position) {
    case 'PR':
      return Math.round(
        a.control * 0.4 +
          a.technique * 0.2 +
          a.defense * 0.14 +
          a.stamina * 0.12 +
          a.speed * 0.08 +
          a.luck * 0.06
      );
    case 'DF':
      return Math.round(
        a.defense * 0.36 +
          a.stamina * 0.16 +
          a.speed * 0.16 +
          a.control * 0.12 +
          a.technique * 0.12 +
          a.luck * 0.08
      );
    case 'MC':
      return Math.round(
        a.dribble * 0.22 +
          a.control * 0.22 +
          a.technique * 0.2 +
          a.speed * 0.14 +
          a.stamina * 0.12 +
          a.defense * 0.05 +
          a.luck * 0.05
      );
    case 'DL':
      return Math.round(
        a.kick * 0.36 +
          a.dribble * 0.2 +
          a.speed * 0.16 +
          a.technique * 0.12 +
          a.control * 0.08 +
          a.luck * 0.08
      );
  }
}

export function calculateTeamOverall(team: Team, players: Player[]): {
  overall: number;
  attack: number;
  midfield: number;
  defense: number;
} {
  const squad = team.lineup
    .map((id) => players.find((p) => p.id === id))
    .filter((p): p is Player => Boolean(p));

  if (squad.length === 0) {
    return { overall: 50, attack: 50, midfield: 50, defense: 50 };
  }

  const ovrs = squad.map((p) => calculatePlayerOverall(p));
  const overall = Math.round(ovrs.reduce((s, v) => s + v, 0) / ovrs.length);

  const atkPlayers = squad.filter((p) => p.position === 'DL' || p.position === 'MC');
  const midPlayers = squad.filter((p) => p.position === 'MC');
  const defPlayers = squad.filter((p) => p.position === 'DF' || p.position === 'PR');

  const avg = (arr: Player[]) =>
    arr.length ? Math.round(arr.reduce((s, p) => s + calculatePlayerOverall(p), 0) / arr.length) : overall;

  return {
    overall,
    attack: avg(atkPlayers),
    midfield: avg(midPlayers),
    defense: avg(defPlayers),
  };
}

export function formatMoney(amount: number, symbol = 'PP'): string {
  const formatted = Math.round(amount).toLocaleString('es-ES');
  return `${formatted} ${symbol}`;
}

export function getElementColors(element: ElementType): {
  bg: string;
  text: string;
  border: string;
  hex: string;
} {
  switch (element) {
    case 'Fuego':
      return {
        bg: 'bg-rose-500/20',
        text: 'text-rose-300',
        border: 'border-rose-500/50',
        hex: '#f43f5e',
      };
    case 'Aire':
      return {
        bg: 'bg-sky-500/20',
        text: 'text-sky-300',
        border: 'border-sky-500/50',
        hex: '#38bdf8',
      };
    case 'Bosque':
      return {
        bg: 'bg-emerald-500/20',
        text: 'text-emerald-300',
        border: 'border-emerald-500/50',
        hex: '#10b981',
      };
    case 'Montaña':
      return {
        bg: 'bg-amber-500/20',
        text: 'text-amber-300',
        border: 'border-amber-500/50',
        hex: '#f59e0b',
      };
  }
}

export function getPositionColors(pos: Position): string {
  switch (pos) {
    case 'PR':
      return 'bg-amber-500/20 text-amber-300 border-amber-500/40';
    case 'DF':
      return 'bg-blue-500/20 text-blue-300 border-blue-500/40';
    case 'MC':
      return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
    case 'DL':
      return 'bg-rose-500/20 text-rose-300 border-rose-500/40';
  }
}

export function autoPickLineup(team: Team, db: GameDatabase): { lineup: string[]; bench: string[] } {
  const teamPlayers = db.players.filter((p) => p.teamId === team.id);
  const formation = db.formations.find((f) => f.id === team.formationId) || db.formations[0];
  const used = new Set<string>();
  const lineup: string[] = [];

  for (const slot of formation.slots) {
    const candidates = teamPlayers
      .filter((p) => !used.has(p.id))
      .sort((a, b) => {
        const aMatch = a.position === slot.role ? 25 : 0;
        const bMatch = b.position === slot.role ? 25 : 0;
        const aScore = calculatePlayerOverall(a) + aMatch + a.fitness * 0.15;
        const bScore = calculatePlayerOverall(b) + bMatch + b.fitness * 0.15;
        return bScore - aScore;
      });
    if (candidates[0]) {
      lineup.push(candidates[0].id);
      used.add(candidates[0].id);
    }
  }

  const bench = teamPlayers
    .filter((p) => !used.has(p.id))
    .sort((a, b) => calculatePlayerOverall(b) - calculatePlayerOverall(a))
    .slice(0, 7)
    .map((p) => p.id);

  return { lineup, bench };
}

export function computeSuggestedTeamRoles(team: Team, players: Player[]): TeamRoles {
  const squad = players.filter((p) => p.teamId === team.id);
  if (squad.length === 0) return {};

  const outfield = squad.filter((p) => p.position !== 'PR');
  const pool = outfield.length > 0 ? outfield : squad;

  const byLeadership = [...squad].sort((a, b) => {
    const aStarter = team.lineup.includes(a.id) ? 8 : 0;
    const bStarter = team.lineup.includes(b.id) ? 8 : 0;
    const aScore = calculatePlayerOverall(a) + aStarter + a.morale * 0.15 + (a.position === 'PR' ? 3 : 0);
    const bScore = calculatePlayerOverall(b) + bStarter + b.morale * 0.15 + (b.position === 'PR' ? 3 : 0);
    return bScore - aScore;
  });

  const byFreeKick = [...pool].sort((a, b) => {
    const aScore = a.attributes.kick * 0.5 + a.attributes.technique * 0.35 + a.attributes.control * 0.15;
    const bScore = b.attributes.kick * 0.5 + b.attributes.technique * 0.35 + b.attributes.control * 0.15;
    return bScore - aScore;
  });

  const byPenalty = [...pool].sort((a, b) => {
    const aScore = a.attributes.kick * 0.55 + a.attributes.technique * 0.25 + a.attributes.luck * 0.2;
    const bScore = b.attributes.kick * 0.55 + b.attributes.technique * 0.25 + b.attributes.luck * 0.2;
    return bScore - aScore;
  });

  const byCorner = [...pool].sort((a, b) => {
    const aScore = a.attributes.control * 0.45 + a.attributes.technique * 0.4 + a.attributes.dribble * 0.15;
    const bScore = b.attributes.control * 0.45 + b.attributes.technique * 0.4 + b.attributes.dribble * 0.15;
    return bScore - aScore;
  });

  return {
    captainId: byLeadership[0]?.id ?? null,
    viceCaptainId: byLeadership[1]?.id ?? byLeadership[0]?.id ?? null,
    freeKickTakerId: byFreeKick[0]?.id ?? null,
    penaltyTakerId: byPenalty[0]?.id ?? null,
    cornerTakerId: byCorner[0]?.id ?? null,
  };
}

export function resolveEffectiveTeamRoles(team: Team, players: Player[]): TeamRoles {
  const squadIds = new Set(players.filter((p) => p.teamId === team.id).map((p) => p.id));
  const suggested = computeSuggestedTeamRoles(team, players);
  const current = team.roles || {};
  const valid = (id?: string | null) => (id && squadIds.has(id) ? id : null);

  return {
    captainId: valid(current.captainId) ?? suggested.captainId ?? null,
    viceCaptainId: valid(current.viceCaptainId) ?? suggested.viceCaptainId ?? null,
    freeKickTakerId: valid(current.freeKickTakerId) ?? suggested.freeKickTakerId ?? null,
    penaltyTakerId: valid(current.penaltyTakerId) ?? suggested.penaltyTakerId ?? null,
    cornerTakerId: valid(current.cornerTakerId) ?? suggested.cornerTakerId ?? null,
  };
}

export const CANONICAL_PLAYER_NATIONALITIES: Record<string, string> = {
  p_erik: 'US',
  p_bobby: 'US',
  p_byron: 'KR',
  p_claude: 'KR',
  p_bryce: 'KR',
  p_hector: 'CG',
  p_paolo: 'IT',
};

export const COUNTRY_NAMES_ES: Record<string, string> = {
  JP: 'Japón',
  ES: 'España',
  IT: 'Italia',
  BR: 'Brasil',
  AR: 'Argentina',
  US: 'Estados Unidos',
  GB: 'Inglaterra',
  KR: 'Corea del Sur',
  CG: 'Costail',
  AU: 'Australia',
  QA: 'Catar',
  FR: 'Francia',
  DE: 'Alemania',
  PT: 'Portugal',
  NL: 'Países Bajos',
  MX: 'México',
  UY: 'Uruguay',
  MA: 'Marruecos',
};

export function resolvePlayerNationality(playerId: string, existing?: string): string {
  if (existing && existing.trim()) return existing.trim().toUpperCase();
  return CANONICAL_PLAYER_NATIONALITIES[playerId] || 'JP';
}

export function getCountryNameEs(code?: string): string {
  const key = (code || 'JP').trim().toUpperCase();
  return COUNTRY_NAMES_ES[key] || key;
}

export function generateId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36).slice(-4)}`;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}
