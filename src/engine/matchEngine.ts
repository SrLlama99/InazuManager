import {
  Fixture,
  GameDatabase,
  Hissatsu,
  MatchEvent,
  Mentality,
  Player,
  Team,
  TeamTactics,
} from '../types/game';
import { clamp, generateId, getElementMultiplier, resolveEffectiveTeamRoles } from './utils';

export interface LivePlayerState {
  playerId: string;
  teamId: string;
  slotIndex: number;
  x: number; // 0..100
  y: number; // 0..100
  vx: number;
  vy: number;
  homeX: number;
  homeY: number;
  pe: number;
  maxPe: number;
  pt: number;
  maxPt: number;
  stun: number; // 0..100 Medidor de aturdimiento (clave en porteros, mitigado por Técnica)
  talkBoost: number; // -0.10 .. +0.16 multiplicador activo por charla de vestuario
  talkMood?: 'encendido' | 'motivado' | 'concentrado' | 'indiferente' | 'nervioso' | 'molesto';
  goals: number;
  assists: number;
  saves: number;
  hissatsuUsed: number;
  rating: number;
}

export interface LiveMatchStats {
  shots: number;
  shotsOnTarget: number;
  possessionTicks: number;
  hissatsuUsed: number;
  saves: number;
  tackles: number;
}

export interface HissatsuCutIn {
  id: string;
  attackerName: string;
  defenderName?: string;
  hissatsu: Hissatsu;
  counterHissatsu?: Hissatsu;
  outcome: 'success' | 'blocked' | 'goal' | 'saved';
  summary: string;
  teamColor: string;
  ttl: number; // ticks remaining
}

export interface PendingShotResolution {
  shooterId: string;
  shooterTeamId: string;
  oppTeamId: string;
  oppGkId: string;
  assisterId: string | null;
  shootHissatsuId?: string;
  saveHissatsuId?: string;
  outcome: 'goal' | 'saved' | 'wide';
  setPieceType: 'none' | 'penalty' | 'freekick' | 'corner';
  targetX: number;
  targetY: number;
  ticksLeft: number;
  stunGain: number;
}

export interface LiveMatchState {
  fixtureId: string;
  homeTeamId: string;
  awayTeamId: string;
  durationMinutes: number;
  minute: number;
  tickCount: number;
  resetCounter: number; // Incremented on kickoff/goal resets so canvas snaps cleanly
  half: 1 | 2;
  status: 'prematch' | 'playing' | 'paused' | 'halftime' | 'fulltime';
  speed: 1 | 2 | 4;
  homeGoals: number;
  awayGoals: number;
  homeStats: LiveMatchStats;
  awayStats: LiveMatchStats;
  homeLineup: string[];
  awayLineup: string[];
  homeBench: string[];
  awayBench: string[];
  homeSubsUsed: number;
  awaySubsUsed: number;
  homeTactics: TeamTactics;
  awayTactics: TeamTactics;
  forcedHissatsuTeamId: string | null;
  preMatchTalkDone?: boolean;
  halfTimeTalkDone?: boolean;
  ball: {
    x: number;
    y: number;
    z: number; // 0..1 visual height for crosses, goal kicks & shots
    vx: number;
    vy: number;
    ownerId: string | null;
    lastTouchTeamId: string | null;
    lastPasserId: string | null;
    intendedTargetId: string | null;
    flightType: 'none' | 'pass' | 'cross' | 'shot' | 'clearance';
    flightTicks: number;
    maxFlightTicks: number;
    trailColor: string | null;
    cooldown: number;
    holdTicks: number; // Anti-stall counter for current carrier
    gkProtectedTicks: number; // Prevents attackers from swarming/tackling GK after save
    pendingShot: PendingShotResolution | null;
  };
  players: Record<string, LivePlayerState>;
  events: MatchEvent[];
  activeCutIn: HissatsuCutIn | null;
  goalBanner: { teamName: string; scorerName: string; color: string; ttl: number } | null;
}

function getMentalityOffset(m: Mentality): number {
  switch (m) {
    case 'Ultra Defensiva':
      return -13;
    case 'Defensiva':
      return -7;
    case 'Equilibrada':
      return 0;
    case 'Ofensiva':
      return 7;
    case 'Fútbol Total':
      return 13;
  }
}

function getHissatsuPolicyBonus(policy: TeamTactics['hissatsuPolicy']): number {
  switch (policy) {
    case 'Ahorro PT':
      return -0.2;
    case 'Equilibrado':
      return 0;
    case 'Sin Límites':
      return 0.28;
  }
}

function pointToSegmentDist(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq < 0.001) return Math.hypot(px - ax, py - ay);
  const t = clamp(((px - ax) * abx + (py - ay) * aby) / lenSq, 0, 1);
  return Math.hypot(px - (ax + t * abx), py - (ay + t * aby));
}

export function createLiveMatchState(fixture: Fixture, db: GameDatabase): LiveMatchState {
  const homeTeam = db.teams.find((t) => t.id === fixture.homeTeamId)!;
  const awayTeam = db.teams.find((t) => t.id === fixture.awayTeamId)!;
  const homeForm = db.formations.find((f) => f.id === homeTeam.formationId) || db.formations[0];
  const awayForm = db.formations.find((f) => f.id === awayTeam.formationId) || db.formations[0];

  const players: Record<string, LivePlayerState> = {};

  homeTeam.lineup.forEach((pid, idx) => {
    const p = db.players.find((pl) => pl.id === pid);
    const slot = homeForm.slots[idx] || homeForm.slots[0];
    if (!p) return;
    const baseX = idx === 0 ? 5.5 : clamp(slot.x * 0.56 + 3, 10, 47);
    players[pid] = {
      playerId: pid,
      teamId: homeTeam.id,
      slotIndex: idx,
      x: baseX,
      y: slot.y,
      vx: 0,
      vy: 0,
      homeX: idx === 0 ? 5.5 : slot.x,
      homeY: idx === 0 ? 50 : slot.y,
      pe: Math.round(p.maxPe * (0.65 + p.fitness * 0.0035)),
      maxPe: p.maxPe,
      pt: p.maxPt,
      maxPt: p.maxPt,
      stun: 0,
      talkBoost: 0,
      goals: 0,
      assists: 0,
      saves: 0,
      hissatsuUsed: 0,
      rating: 6.5,
    };
  });

  awayTeam.lineup.forEach((pid, idx) => {
    const p = db.players.find((pl) => pl.id === pid);
    const slot = awayForm.slots[idx] || awayForm.slots[0];
    if (!p) return;
    const mirroredX = idx === 0 ? 94.5 : 100 - slot.x;
    const baseX = idx === 0 ? 94.5 : clamp(53 + (mirroredX - 50) * 0.56, 53, 90);
    players[pid] = {
      playerId: pid,
      teamId: awayTeam.id,
      slotIndex: idx,
      x: baseX,
      y: idx === 0 ? 50 : 100 - slot.y,
      vx: 0,
      vy: 0,
      homeX: mirroredX,
      homeY: idx === 0 ? 50 : 100 - slot.y,
      pe: Math.round(p.maxPe * (0.65 + p.fitness * 0.0035)),
      maxPe: p.maxPe,
      pt: p.maxPt,
      maxPt: p.maxPt,
      stun: 0,
      talkBoost: 0,
      goals: 0,
      assists: 0,
      saves: 0,
      hissatsuUsed: 0,
      rating: 6.5,
    };
  });

  const kickoffPlayerId = homeTeam.lineup[9] || homeTeam.lineup[homeTeam.lineup.length - 1] || null;
  if (kickoffPlayerId && players[kickoffPlayerId]) {
    players[kickoffPlayerId].x = 48.5;
    players[kickoffPlayerId].y = 50;
  }

  return {
    fixtureId: fixture.id,
    homeTeamId: homeTeam.id,
    awayTeamId: awayTeam.id,
    durationMinutes: db.rules.matchDurationMinutes || 60,
    minute: 0,
    tickCount: 0,
    resetCounter: 0,
    half: 1,
    status: 'prematch',
    speed: 1,
    homeGoals: 0,
    awayGoals: 0,
    homeStats: { shots: 0, shotsOnTarget: 0, possessionTicks: 0, hissatsuUsed: 0, saves: 0, tackles: 0 },
    awayStats: { shots: 0, shotsOnTarget: 0, possessionTicks: 0, hissatsuUsed: 0, saves: 0, tackles: 0 },
    homeLineup: [...homeTeam.lineup],
    awayLineup: [...awayTeam.lineup],
    homeBench: [...homeTeam.bench],
    awayBench: [...awayTeam.bench],
    homeSubsUsed: 0,
    awaySubsUsed: 0,
    homeTactics: { ...homeTeam.tactics },
    awayTactics: { ...awayTeam.tactics },
    forcedHissatsuTeamId: null,
    ball: {
      x: 50,
      y: 50,
      z: 0,
      vx: 0,
      vy: 0,
      ownerId: kickoffPlayerId,
      lastTouchTeamId: homeTeam.id,
      lastPasserId: null,
      intendedTargetId: null,
      flightType: 'none',
      flightTicks: 0,
      maxFlightTicks: 0,
      trailColor: null,
      cooldown: 6,
      holdTicks: 0,
      gkProtectedTicks: 0,
      pendingShot: null,
    },
    players,
    events: [
      {
        id: generateId('ev'),
        minute: 0,
        type: 'kickoff',
        text: `¡Todo listo en ${homeTeam.stadium}! ${homeTeam.name} se enfrenta a ${awayTeam.name}.`,
        isImportant: true,
      },
    ],
    activeCutIn: null,
    goalBanner: null,
  };
}

function resetPositionsForKickoff(state: LiveMatchState, kickoffTeamId: string): void {
  state.resetCounter += 1;
  Object.values(state.players).forEach((lp) => {
    const isHome = lp.teamId === state.homeTeamId;
    if (lp.slotIndex === 0) {
      lp.x = isHome ? 5.5 : 94.5;
      lp.y = 50;
    } else if (isHome) {
      lp.x = clamp(lp.homeX * 0.56 + 3, 11, 47);
      lp.y = lp.homeY;
    } else {
      lp.x = clamp(53 + (lp.homeX - 50) * 0.56, 53, 89);
      lp.y = lp.homeY;
    }
    lp.vx = 0;
    lp.vy = 0;
  });

  const lineup = kickoffTeamId === state.homeTeamId ? state.homeLineup : state.awayLineup;
  const strikerId = lineup[lineup.length - 1] || lineup[1] || lineup[0];
  if (strikerId && state.players[strikerId]) {
    state.players[strikerId].x = kickoffTeamId === state.homeTeamId ? 48.5 : 51.5;
    state.players[strikerId].y = 50;
    state.ball.ownerId = strikerId;
  } else {
    state.ball.ownerId = null;
  }
  state.ball.x = 50;
  state.ball.y = 50;
  state.ball.z = 0;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.lastTouchTeamId = kickoffTeamId;
  state.ball.lastPasserId = null;
  state.ball.intendedTargetId = null;
  state.ball.flightType = 'none';
  state.ball.flightTicks = 0;
  state.ball.maxFlightTicks = 0;
  state.ball.trailColor = null;
  state.ball.cooldown = 6;
  state.ball.holdTicks = 0;
  state.ball.gkProtectedTicks = 0;
  state.ball.pendingShot = null;
}

function pickBestHissatsu(
  player: Player,
  lp: LivePlayerState,
  category: Hissatsu['category'],
  db: GameDatabase,
  force: boolean,
  policy: TeamTactics['hissatsuPolicy']
): Hissatsu | null {
  const candidates = player.hissatsuIds
    .map((id) => db.hissatsus.find((h) => h.id === id))
    .filter((h): h is Hissatsu => Boolean(h && h.category === category && lp.pt >= h.tpCost))
    .sort((a, b) => b.power - a.power);

  if (candidates.length === 0) return null;
  const chance = clamp(db.rules.hissatsuBaseChance + getHissatsuPolicyBonus(policy), 0.12, 0.92);
  if (!force && Math.random() > chance) return null;
  return candidates[0];
}

function launchPass(
  state: LiveMatchState,
  passer: LivePlayerState,
  target: LivePlayerState,
  flightType: 'pass' | 'cross' | 'clearance',
  trailColor: string,
  attackDir: number
): void {
  // Lead the target slightly in their movement / attack direction for realistic passing!
  const leadScale = flightType === 'cross' ? 2.2 : flightType === 'clearance' ? 1.5 : 1.4;
  const targetX = clamp(target.x + target.vx * leadScale + (flightType === 'pass' ? attackDir * 1.4 : 0), 6, 94);
  const targetY = clamp(target.y + target.vy * leadScale, 6, 94);

  const dx = targetX - passer.x;
  const dy = targetY - passer.y;
  const dist = Math.max(1, Math.hypot(dx, dy));

  const baseSpeed =
    flightType === 'clearance' ? 4.9 : flightType === 'cross' ? 4.3 : dist > 28 ? 4.6 : 3.8;
  const estTicks = clamp(Math.ceil(dist / baseSpeed) + 3, 4, 20);

  state.ball.x = passer.x + (dx / dist) * 1.4;
  state.ball.y = passer.y + (dy / dist) * 1.4;
  state.ball.vx = (dx / dist) * baseSpeed;
  state.ball.vy = (dy / dist) * baseSpeed;
  state.ball.z = flightType === 'pass' && dist < 24 ? 0.12 : 0.4;
  state.ball.ownerId = null;
  state.ball.lastPasserId = passer.playerId;
  state.ball.intendedTargetId = target.playerId;
  state.ball.lastTouchTeamId = passer.teamId;
  state.ball.flightType = flightType;
  state.ball.flightTicks = 0;
  state.ball.maxFlightTicks = estTicks;
  state.ball.trailColor = trailColor;
  state.ball.cooldown = flightType === 'clearance' ? 5 : 4;
  state.ball.holdTicks = 0;
}

function chooseBestPassTarget(
  state: LiveMatchState,
  passer: LivePlayerState,
  ownerLineup: string[],
  oppLineup: string[],
  isHomeOwner: boolean,
  tactics: TeamTactics,
  forceForwardOrSafe = false
): { target: LivePlayerState; type: 'pass' | 'cross' | 'clearance' } | null {
  const attackDir = isHomeOwner ? 1 : -1;
  const isGK = passer.slotIndex === 0;
  const opps = oppLineup.map((id) => state.players[id]).filter(Boolean);

  const candidates = ownerLineup
    .filter((id) => id !== passer.playerId && state.players[id])
    .map((id) => state.players[id])
    // Never pass back to the GK when already in opponent's half unless completely desperate
    .filter((m) => !(m.slotIndex === 0 && (isHomeOwner ? passer.x > 46 : passer.x < 54)));

  if (candidates.length === 0) return null;

  const isInCrossingZone =
    !isGK &&
    (isHomeOwner ? passer.x > 74 : passer.x < 26) &&
    (passer.y < 27 || passer.y > 73);

  let bestScore = -9999;
  let bestTarget: LivePlayerState | null = null;
  let bestType: 'pass' | 'cross' | 'clearance' = isGK ? 'clearance' : 'pass';

  for (const mate of candidates) {
    const dist = Math.hypot(mate.x - passer.x, mate.y - passer.y);
    if (dist < 6) continue;
    if (isGK && dist < 14) continue; // GK never taps to someone 5px away in the 6-yard box
    if (!isGK && dist > 56) continue;

    // Distance from mate to closest opponent (openness)
    let minOppToMate = 99;
    let laneRisk = 0;
    for (const op of opps) {
      const dMate = Math.hypot(op.x - mate.x, op.y - mate.y);
      if (dMate < minOppToMate) minOppToMate = dMate;

      // Check if opponent stands near the passing corridor (only for ground passes)
      if (!isGK && !isInCrossingZone && op.slotIndex !== 0) {
        const dLine = pointToSegmentDist(op.x, op.y, passer.x, passer.y, mate.x, mate.y);
        if (dLine < 4.8 && dMate > 3) {
          laneRisk += (4.8 - dLine) * 8;
        }
      }
    }

    const forwardGain = (mate.x - passer.x) * attackDir;
    let score = minOppToMate * 2.4 - laneRisk;

    // Passing preferences driven by Tempo & Mentality
    if (tactics.tempo === 'Lento') {
      score += forwardGain * 0.78 - Math.abs(dist - 18) * 0.8;
    } else if (tactics.tempo === 'Rápido') {
      score += forwardGain * 1.42 - Math.abs(dist - 32) * 0.45;
    } else {
      const wingBonus =
        (tactics.mentality === 'Ofensiva' || tactics.mentality === 'Fútbol Total') &&
        Math.abs(mate.y - 50) > 24
          ? 8
          : 0;
      score += forwardGain * 1.08 + wingBonus - Math.abs(dist - 24) * 0.5;
    }

    // Crossing from the wing into central attackers inside the box!
    let candType: 'pass' | 'cross' | 'clearance' = isGK ? 'clearance' : 'pass';
    if (isInCrossingZone && (isHomeOwner ? mate.x > 74 : mate.x < 26) && mate.y > 26 && mate.y < 74) {
      score += 28;
      candType = 'cross';
    }

    // Cut-back / recycle pass when near the byline
    if (forceForwardOrSafe && forwardGain < 0 && minOppToMate > 8) {
      score += 18;
    }

    // GK prefers either safe fullback/CB or open midfielder
    if (isGK) {
      score += mate.slotIndex >= 1 && mate.slotIndex <= 8 ? 10 : 0;
      score += minOppToMate * 2.0;
    }

    // Small randomness so play feels varied and organic
    score += Math.random() * 10;

    if (score > bestScore) {
      bestScore = score;
      bestTarget = mate;
      bestType = candType;
    }
  }

  if (!bestTarget && forceForwardOrSafe && candidates.length > 0) {
    // Guaranteed fallback so a ball carrier or GK can NEVER stall
    const fallback = [...candidates].sort(
      (a, b) => Math.hypot(a.x - passer.x, a.y - passer.y) - Math.hypot(b.x - passer.x, b.y - passer.y)
    )[0];
    return { target: fallback, type: isGK ? 'clearance' : 'pass' };
  }
  if (!bestTarget) return null;
  return { target: bestTarget, type: bestType };
}

function resolvePendingShot(state: LiveMatchState, db: GameDatabase, currentMin: number): void {
  const shot = state.ball.pendingShot;
  if (!shot) return;
  state.ball.pendingShot = null;

  const shooterTeam = db.teams.find((t) => t.id === shot.shooterTeamId)!;
  const oppTeam = db.teams.find((t) => t.id === shot.oppTeamId)!;
  const shooterLp = state.players[shot.shooterId];
  const oppGkLp = state.players[shot.oppGkId];
  const shooterPlayer = db.players.find((p) => p.id === shot.shooterId);
  const oppGkPlayer = db.players.find((p) => p.id === shot.oppGkId);

  if (!shooterLp || !oppGkLp || !shooterPlayer || !oppGkPlayer) {
    resetPositionsForKickoff(state, shot.oppTeamId);
    return;
  }

  const isHomeShooter = shot.shooterTeamId === state.homeTeamId;
  const oppStats = isHomeShooter ? state.awayStats : state.homeStats;
  const shootH = shot.shootHissatsuId
    ? db.hissatsus.find((h) => h.id === shot.shootHissatsuId)
    : undefined;
  const saveH = shot.saveHissatsuId
    ? db.hissatsus.find((h) => h.id === shot.saveHissatsuId)
    : undefined;

  const spPrefix =
    shot.setPieceType === 'penalty'
      ? '⚽ [PENALTI] '
      : shot.setPieceType === 'freekick'
      ? '🎯 [FALTA DIRECTA] '
      : shot.setPieceType === 'corner'
      ? '🚩 [CÓRNER] '
      : '';

  if (shot.outcome === 'wide') {
    state.events.unshift({
      id: generateId('ev'),
      minute: currentMin,
      type: 'chance',
      teamId: shooterTeam.id,
      playerId: shooterPlayer.id,
      text: `${spPrefix}¡Uyy! El disparo de ${shooterPlayer.name} se marcha rozando el palo. Saque de puerta para ${oppTeam.shortName}.`,
    });

    // Clean Goal Kick setup for opponent GK (push attackers away from box!)
    oppGkLp.x = isHomeShooter ? 94.5 : 5.5;
    oppGkLp.y = 50;
    state.ball.ownerId = oppGkLp.playerId;
    state.ball.lastTouchTeamId = oppTeam.id;
    state.ball.lastPasserId = null;
    state.ball.intendedTargetId = null;
    state.ball.flightType = 'none';
    state.ball.x = oppGkLp.x;
    state.ball.y = oppGkLp.y;
    state.ball.z = 0;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.trailColor = null;
    state.ball.cooldown = 8;
    state.ball.holdTicks = 0;
    state.ball.gkProtectedTicks = 18;
    return;
  }

  // Shot on target -> apply GK stun
  oppGkLp.stun = clamp(oppGkLp.stun + shot.stunGain, 0, 100);

  if (shot.outcome === 'goal') {
    if (isHomeShooter) state.homeGoals += 1;
    else state.awayGoals += 1;

    shooterLp.goals += 1;
    shooterLp.rating = clamp(shooterLp.rating + 1.1, 4, 10);
    oppGkLp.rating = clamp(oppGkLp.rating - 0.35, 4, 10);

    if (
      shot.assisterId &&
      shot.assisterId !== shooterLp.playerId &&
      state.players[shot.assisterId]?.teamId === shooterTeam.id
    ) {
      state.players[shot.assisterId].assists += 1;
      state.players[shot.assisterId].rating = clamp(
        state.players[shot.assisterId].rating + 0.55,
        4,
        10
      );
    }

    const goalText = shootH
      ? saveH
        ? `${spPrefix}¡GOLAZO! ${shooterPlayer.name} destroza ${saveH.name} de ${oppGkPlayer.name} con su ${shootH.name}!`
        : `${spPrefix}¡GOLAZO ESPECTACULAR! ${shooterPlayer.name} revienta la red con ${shootH.name}!`
      : `${spPrefix}¡GOL de ${shooterPlayer.name}! Remate imparable para ${shooterTeam.name}.`;

    state.events.unshift({
      id: generateId('ev'),
      minute: currentMin,
      type: 'goal',
      teamId: shooterTeam.id,
      playerId: shooterPlayer.id,
      assistPlayerId: shot.assisterId || undefined,
      opponentPlayerId: oppGkPlayer.id,
      hissatsuId: shootH?.id,
      counterHissatsuId: saveH?.id,
      text: goalText,
      isImportant: true,
    });

    if (shootH) {
      state.activeCutIn = {
        id: generateId('cut'),
        attackerName: shooterPlayer.name,
        defenderName: oppGkPlayer.name,
        hissatsu: shootH,
        counterHissatsu: saveH || undefined,
        outcome: 'goal',
        summary: `¡GOL CON ${shootH.name.toUpperCase()}!`,
        teamColor: shooterTeam.primaryColor,
        ttl: 24,
      };
    }

    state.goalBanner = {
      teamName: shooterTeam.name,
      scorerName: shooterPlayer.name,
      color: shooterTeam.primaryColor,
      ttl: 24,
    };

    resetPositionsForKickoff(state, oppTeam.id);
    return;
  }

  // SAVED by GK!
  oppGkLp.saves += 1;
  oppStats.saves += 1;
  oppGkLp.rating = clamp(oppGkLp.rating + 0.5, 4, 10);

  const saveText = saveH
    ? shootH
      ? `${spPrefix}¡PARADÓN ÉPICO! ${oppGkPlayer.name} frena el ${shootH.name} de ${shooterPlayer.name} con ${saveH.name}!`
      : `${spPrefix}¡${oppGkPlayer.name} usa ${saveH.name} y bloca el disparo de ${shooterPlayer.name}!`
    : `${spPrefix}¡Gran parada de ${oppGkPlayer.name} ante el tiro de ${shooterPlayer.name}!`;

  state.events.unshift({
    id: generateId('ev'),
    minute: currentMin,
    type: 'save',
    teamId: oppTeam.id,
    playerId: oppGkPlayer.id,
    opponentPlayerId: shooterPlayer.id,
    hissatsuId: saveH?.id,
    counterHissatsuId: shootH?.id,
    text: saveText,
    isImportant: Boolean(saveH || shootH),
  });

  if (saveH || shootH) {
    state.activeCutIn = {
      id: generateId('cut'),
      attackerName: saveH ? oppGkPlayer.name : shooterPlayer.name,
      defenderName: saveH ? shooterPlayer.name : oppGkPlayer.name,
      hissatsu: saveH || shootH!,
      counterHissatsu: saveH && shootH ? shootH : undefined,
      outcome: 'saved',
      summary: saveH
        ? `¡${saveH.name.toUpperCase()} DETIENE EL TIRO!`
        : `¡${oppGkPlayer.name} ATRAPA EL BALÓN!`,
      teamColor: oppTeam.primaryColor,
      ttl: 20,
    };
  }

  // Give GK clean possession with protection ticks so attackers NEVER stack on top of the keeper!
  state.ball.ownerId = oppGkLp.playerId;
  state.ball.lastTouchTeamId = oppTeam.id;
  state.ball.lastPasserId = null;
  state.ball.intendedTargetId = null;
  state.ball.flightType = 'none';
  state.ball.x = oppGkLp.x;
  state.ball.y = oppGkLp.y;
  state.ball.z = 0;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.trailColor = null;
  state.ball.cooldown = 8;
  state.ball.holdTicks = 0;
  state.ball.gkProtectedTicks = 18;
}

export function stepLiveMatch(prev: LiveMatchState, db: GameDatabase): LiveMatchState {
  if (prev.status !== 'playing') return prev;
  const state: LiveMatchState = structuredClone(prev);
  state.tickCount = (state.tickCount || 0) + 1;

  // Decrement banners
  if (state.activeCutIn) {
    state.activeCutIn.ttl -= 1;
    if (state.activeCutIn.ttl <= 0) state.activeCutIn = null;
  }
  if (state.goalBanner) {
    state.goalBanner.ttl -= 1;
    if (state.goalBanner.ttl <= 0) state.goalBanner = null;
  }

  // Advance clock smoothly (~420 ticks per full match -> rich passing sequences & realistic pace)
  const minutesPerTick = state.durationMinutes / 420;
  state.minute = Math.min(state.durationMinutes, state.minute + minutesPerTick);
  const currentMin = Math.floor(state.minute);

  // Check Half-Time (resolve any airborne shot first so goals aren't swallowed!)
  const halfMark = state.durationMinutes / 2;
  if (state.half === 1 && state.minute >= halfMark && !state.ball.pendingShot) {
    state.half = 2;
    state.status = 'halftime';
    Object.values(state.players).forEach((lp) => {
      lp.pt = Math.min(lp.maxPt, lp.pt + db.rules.ptRegenPerHalf);
      lp.pe = Math.min(lp.maxPe, lp.pe + Math.round(lp.maxPe * 0.16));
      lp.stun = 0;
      lp.talkBoost = Number((lp.talkBoost * 0.35).toFixed(3));
      lp.talkMood = undefined;
    });
    resetPositionsForKickoff(state, state.awayTeamId);
    state.events.unshift({
      id: generateId('ev'),
      minute: Math.round(halfMark),
      type: 'halftime',
      text: `Descanso en el marcador (${state.homeGoals} - ${state.awayGoals}). Los jugadores recuperan +${db.rules.ptRegenPerHalf} PT y energía.`,
      isImportant: true,
    });
    return state;
  }

  // Check Full-Time
  if (state.minute >= state.durationMinutes && !state.ball.pendingShot) {
    state.status = 'fulltime';
    const homeTeam = db.teams.find((t) => t.id === state.homeTeamId);
    const awayTeam = db.teams.find((t) => t.id === state.awayTeamId);
    state.events.unshift({
      id: generateId('ev'),
      minute: state.durationMinutes,
      type: 'fulltime',
      text: `¡FINAL DEL PARTIDO! ${homeTeam?.name} ${state.homeGoals} - ${state.awayGoals} ${awayTeam?.name}.`,
      isImportant: true,
    });
    return state;
  }

  const homeTeam = db.teams.find((t) => t.id === state.homeTeamId)!;
  const awayTeam = db.teams.find((t) => t.id === state.awayTeamId)!;

  if (state.ball.cooldown > 0) state.ball.cooldown -= 1;
  if (state.ball.gkProtectedTicks > 0) state.ball.gkProtectedTicks -= 1;

  // Track possession
  const ballOwner = state.ball.ownerId ? state.players[state.ball.ownerId] : null;
  const gkHasBall = Boolean(ballOwner && ballOwner.slotIndex === 0);
  if (ballOwner) {
    if (ballOwner.teamId === state.homeTeamId) state.homeStats.possessionTicks += 1;
    else state.awayStats.possessionTicks += 1;
    state.ball.holdTicks += 1;
  } else {
    state.ball.holdTicks = 0;
  }

  // Identify designated pressers for the defending team (1 primary presser, +1 cover when pressing Alto)
  const defendingTeamId =
    state.ball.lastTouchTeamId === state.homeTeamId ? state.awayTeamId : state.homeTeamId;
  const defendingLineup =
    defendingTeamId === state.homeTeamId ? state.homeLineup : state.awayLineup;
  const defendingTactics =
    defendingTeamId === state.homeTeamId ? state.homeTactics : state.awayTactics;

  const sortedDefenders = defendingLineup
    .slice(1) // never make GK press outfield
    .map((id) => state.players[id])
    .filter(Boolean)
    .sort(
      (a, b) =>
        Math.hypot(a.x - state.ball.x, a.y - state.ball.y) -
        Math.hypot(b.x - state.ball.x, b.y - state.ball.y)
    );

  const primaryPresserId = !gkHasBall ? sortedDefenders[0]?.playerId || null : null;
  const secondaryPresserId =
    !gkHasBall && defendingTactics.pressing === 'Alto' ? sortedDefenders[1]?.playerId || null : null;

  // =========================================================================
  // 1) FLUID REALISTIC MOVEMENT FOR ALL 22 PLAYERS
  // =========================================================================
  const ballX = state.ball.x;
  const ballY = state.ball.y;
  const activeIds = [...state.homeLineup, ...state.awayLineup];

  for (const pid of activeIds) {
    const lp = state.players[pid];
    const p = db.players.find((pl) => pl.id === pid);
    if (!lp || !p) continue;

    const isHome = lp.teamId === state.homeTeamId;
    const attackDir = isHome ? 1 : -1;
    const tactics = isHome ? state.homeTactics : state.awayTactics;
    const isOwner = state.ball.ownerId === pid;
    const isGK = lp.slotIndex === 0;
    const teamHasBall = state.ball.lastTouchTeamId === lp.teamId;
    const isIntendedReceiver = !state.ball.ownerId && state.ball.intendedTargetId === pid;

    // Stamina drain
    const pressMult = tactics.pressing === 'Alto' ? 1.25 : tactics.pressing === 'Bajo' ? 0.78 : 1.0;
    const drain =
      (isOwner ? 0.19 : pid === primaryPresserId ? 0.13 : 0.055) *
      pressMult *
      db.rules.peDrainMultiplier *
      Math.max(0.45, 1.32 - p.attributes.stamina / 115);
    lp.pe = Math.max(8, lp.pe - drain);
    if (lp.stun > 0) lp.stun = Math.max(0, lp.stun - 0.35);

    const staminaFactor = 0.68 + (lp.pe / lp.maxPe) * 0.32;
    const dribbleBoost = isOwner ? p.attributes.dribble * 0.0028 : 0;
    const sprintBonus = isIntendedReceiver || pid === primaryPresserId ? 0.25 : 0;
    const moveSpeed = (0.78 + p.attributes.speed / 65 + dribbleBoost + sprintBonus) * staminaFactor;

    let targetX = lp.homeX;
    let targetY = lp.homeY;

    if (isGK) {
      // GK tracks shot trajectory or narrows angle smoothly along the 6-yard line
      if (state.ball.pendingShot && state.ball.pendingShot.oppGkId === pid) {
        targetX = isHome ? 5.2 : 94.8;
        targetY = clamp(state.ball.pendingShot.targetY, 37, 63);
      } else {
        const ballDistFromGoal = isHome ? ballX : 100 - ballX;
        const advanceOut = ballDistFromGoal < 30 ? 2.5 : ballDistFromGoal > 65 ? 5.0 : 1.2;
        targetX = isHome ? 4.8 + advanceOut : 95.2 - advanceOut;
        targetY = clamp(50 + (ballY - 50) * 0.36, 36, 64);
      }
    } else if (isIntendedReceiver) {
      // Run actively to meet an incoming pass / cross!
      targetX = clamp(ballX + state.ball.vx * 2.2, 8, 92);
      targetY = clamp(ballY + state.ball.vy * 2.2, 6, 94);
    } else if (isOwner) {
      // Smart ball-carrier dribbling: steer toward goal while curving away from the nearest defender!
      const oppLineup = isHome ? state.awayLineup : state.homeLineup;
      let nearestOpp: LivePlayerState | null = null;
      let minOppD = 99;
      for (const oid of oppLineup.slice(1)) {
        const op = state.players[oid];
        if (!op) continue;
        const d = Math.hypot(op.x - lp.x, op.y - lp.y);
        if (d < minOppD) {
          minOppD = d;
          nearestOpp = op;
        }
      }

      // Stop advancing right into the 6-yard box; instead cut inside around the penalty spot!
      const maxAdvanceX = isHome ? 86 : 14;
      const desiredGoalX = isHome ? Math.min(maxAdvanceX, lp.x + 14) : Math.max(maxAdvanceX, lp.x - 14);
      let desiredY = lp.y + (50 - lp.y) * 0.18;

      // Wingers stay wider until the final third, then cut inside
      if (Math.abs(lp.y - 50) > 20 && (isHome ? lp.x < 75 : lp.x > 25)) {
        desiredY = lp.y < 50 ? 15 : 85;
      }

      // Evasive lateral sidestep if a defender is closing in
      if (nearestOpp && minOppD < 14) {
        const evadeDir = lp.y >= nearestOpp.y ? 1 : -1;
        desiredY += evadeDir * (14 - minOppD) * 0.65;
      }

      targetX = clamp(desiredGoalX, 11, 89);
      targetY = clamp(desiredY, 8, 92);
    } else {
      // Organic off-the-ball movement
      const mentOffset = getMentalityOffset(tactics.mentality) * attackDir;
      const phase = state.tickCount * 0.08 + lp.slotIndex * 1.7;
      const swayX = Math.sin(phase) * 2.2;
      const swayY = Math.cos(phase * 0.85) * 2.6;

      if (teamHasBall) {
        // ATTACKING SHAPE: push forward, stretch width, make runs into open space!
        const ballShiftX = (ballX - 50) * 0.52;
        const isOffensive = tactics.mentality === 'Ofensiva' || tactics.mentality === 'Fútbol Total';
        const widthStretch = (lp.homeY - 50) * (isOffensive ? 1.15 : 1.07);
        targetX = lp.homeX + mentOffset + ballShiftX + attackDir * 5 + swayX;
        targetY = 50 + widthStretch + (ballY - 50) * 0.22 + swayY;

        // Forwards & attacking mids make forward runs into the box when ball approaches final third!
        if (lp.slotIndex >= 8 && (isHome ? ballX > 52 : ballX < 48)) {
          targetX += attackDir * 9;
          targetY = clamp(lp.homeY * 0.6 + 50 * 0.4 + swayY, 22, 78);
        }

        // One nearby midfielder offers a support triangle near the ball carrier
        if (lp.slotIndex >= 4 && lp.slotIndex <= 8) {
          const distBall = Math.hypot(lp.x - ballX, lp.y - ballY);
          if (distBall > 14 && distBall < 32) {
            targetX = targetX * 0.65 + (ballX + attackDir * 9) * 0.35;
            targetY = targetY * 0.7 + (ballY + (lp.y > ballY ? 12 : -12)) * 0.3;
          }
        }
      } else {
        // DEFENDING SHAPE: shift compactly as a unit toward the ball!
        const ballShiftX = (ballX - 50) * 0.56;
        const compactness = 0.82;
        targetX = lp.homeX + mentOffset * 0.7 + ballShiftX - attackDir * 4 + swayX * 0.7;
        targetY = 50 + (lp.homeY - 50) * compactness + (ballY - 50) * 0.38 + swayY * 0.7;

        // Defenders hold a realistic defensive line (never dropping into the 6-yard goal line unless ball is inside box)
        if (lp.slotIndex >= 1 && lp.slotIndex <= 4) {
          const minLineX = isHome ? 15 : 22;
          const maxLineX = isHome ? 78 : 85;
          targetX = clamp(targetX, minLineX, maxLineX);
        }

        // Active pressing by designated presser (or tight shadow cover by 2nd presser)
        if (pid === primaryPresserId) {
          // Approach slightly on the goal-side of the ball carrier!
          targetX = ballX - attackDir * 2.0;
          targetY = ballY;
        } else if (pid === secondaryPresserId) {
          // Cover half-way between ball and goal to block passing lane
          targetX = ballX - attackDir * 9;
          targetY = ballY + (lp.y >= ballY ? 7 : -7);
        }
      }

      // CRITICAL GK PROTECTION: If opponent GK holds the ball (after save / goal kick), ALL attackers retreat outside the penalty box!
      if (gkHasBall && !teamHasBall) {
        if (isHome) {
          targetX = Math.min(targetX, 74); // retreat from away box
        } else {
          targetX = Math.max(targetX, 26); // retreat from home box
        }
      }

      // Keep outfield players out of the opponent's 6-yard goalmouth unless actively shooting
      if (isHome) {
        targetX = clamp(targetX, 11, 89);
      } else {
        targetX = clamp(targetX, 11, 89);
      }
      targetY = clamp(targetY, 6, 94);
    }

    const dx = targetX - lp.x;
    const dy = targetY - lp.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 0.25) {
      const step = Math.min(dist, moveSpeed);
      const stepX = (dx / dist) * step;
      const stepY = (dy / dist) * step;
      lp.vx = stepX;
      lp.vy = stepY;
      lp.x = clamp(lp.x + stepX, isGK ? 4 : 7, isGK ? 96 : 93);
      lp.y = clamp(lp.y + stepY, 5, 95);
    } else {
      lp.vx *= 0.5;
      lp.vy *= 0.5;
    }
  }

  // =========================================================================
  // 2) SOFT SEPARATION PASS (PREVENT PLAYERS FROM EVER STACKING ON TOP OF EACH OTHER)
  // =========================================================================
  const minSep = 3.4;
  for (let i = 0; i < activeIds.length; i++) {
    const a = state.players[activeIds[i]];
    if (!a) continue;
    for (let j = i + 1; j < activeIds.length; j++) {
      const b = state.players[activeIds[j]];
      if (!b) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d < minSep) {
        const nx = d > 0.01 ? dx / d : Math.cos(i + j);
        const ny = d > 0.01 ? dy / d : Math.sin(i + j);
        const push = (minSep - d) * 0.55;
        // GK stays anchored in goal area; push outfield player away cleanly
        if (a.slotIndex === 0 && b.slotIndex !== 0) {
          b.x = clamp(b.x + nx * push * 2.2, 10, 90);
          b.y = clamp(b.y + ny * push * 2.2, 6, 94);
        } else if (b.slotIndex === 0 && a.slotIndex !== 0) {
          a.x = clamp(a.x - nx * push * 2.2, 10, 90);
          a.y = clamp(a.y - ny * push * 2.2, 6, 94);
        } else {
          a.x = clamp(a.x - nx * push, 7, 93);
          a.y = clamp(a.y - ny * push, 5, 95);
          b.x = clamp(b.x + nx * push, 7, 93);
          b.y = clamp(b.y + ny * push, 5, 95);
        }
      }
    }
  }

  // =========================================================================
  // 3) BALL IN FLIGHT: ANIMATED SHOT RESOLUTION
  // =========================================================================
  if (state.ball.pendingShot) {
    const shot = state.ball.pendingShot;
    state.ball.x = clamp(state.ball.x + state.ball.vx, 1, 99);
    state.ball.y = clamp(state.ball.y + state.ball.vy, 2, 98);
    state.ball.flightTicks += 1;
    const progress = clamp(state.ball.flightTicks / Math.max(1, state.ball.maxFlightTicks), 0, 1);
    state.ball.z = Math.sin(progress * Math.PI) * 0.75;
    shot.ticksLeft -= 1;

    const reachedTarget =
      shot.ticksLeft <= 0 ||
      Math.hypot(shot.targetX - state.ball.x, shot.targetY - state.ball.y) < 3.6;

    if (reachedTarget) {
      state.ball.x = shot.targetX;
      state.ball.y = shot.targetY;
      resolvePendingShot(state, db, currentMin);
    }
    return state;
  }

  // =========================================================================
  // 4) BALL WITH OWNER: GK DISTRIBUTION, SHOOTING, DUELS, PASSING/CROSSING
  // =========================================================================
  if (state.ball.ownerId && state.players[state.ball.ownerId]) {
    const ownerLp = state.players[state.ball.ownerId];
    const ownerPlayer = db.players.find((pl) => pl.id === ownerLp.playerId)!;
    const isHomeOwner = ownerLp.teamId === state.homeTeamId;
    const attackDir = isHomeOwner ? 1 : -1;
    const ownerTeam: Team = isHomeOwner ? homeTeam : awayTeam;
    const oppTeam: Team = isHomeOwner ? awayTeam : homeTeam;
    const ownerTactics = isHomeOwner ? state.homeTactics : state.awayTactics;
    const oppTactics = isHomeOwner ? state.awayTactics : state.homeTactics;
    const ownerStats = isHomeOwner ? state.homeStats : state.awayStats;
    const oppStats = isHomeOwner ? state.awayStats : state.homeStats;
    const ownerLineup = isHomeOwner ? state.homeLineup : state.awayLineup;
    const oppLineup = isHomeOwner ? state.awayLineup : state.homeLineup;

    state.ball.x = clamp(ownerLp.x + attackDir * 1.4, 3, 97);
    state.ball.y = ownerLp.y;
    state.ball.z = 0;

    // A) GOALKEEPER DISTRIBUTION (NEVER enters tackle duels!)
    if (ownerLp.slotIndex === 0) {
      if (state.ball.cooldown === 0 || state.ball.holdTicks >= 10) {
        const pick = chooseBestPassTarget(
          state,
          ownerLp,
          ownerLineup,
          oppLineup,
          isHomeOwner,
          ownerTactics,
          true
        );
        if (pick) {
          launchPass(state, ownerLp, pick.target, 'clearance', ownerTeam.primaryColor, attackDir);
          state.ball.gkProtectedTicks = 6;
        }
      }
      return state;
    }

    if (state.ball.cooldown === 0) {
      const goalX = isHomeOwner ? 97 : 3;
      const distToGoal = Math.hypot(goalX - ownerLp.x, 50 - ownerLp.y);
      const centralAngle = Math.abs(ownerLp.y - 50) < 25;

      // B) SHOOTING CHECK (realistic range & angle, or forced Hissatsu!)
      const shootRange = ownerLp.slotIndex >= 8 ? 28 : 22;
      const forcedShoot = state.forcedHissatsuTeamId === ownerTeam.id && distToGoal < 38;
      const mustShootNearGoal = distToGoal < 16 && centralAngle;
      const shootProb = forcedShoot
        ? 0.9
        : mustShootNearGoal
        ? 0.72
        : centralAngle
        ? 0.28
        : 0.14;

      if ((distToGoal < shootRange || forcedShoot) && Math.random() < shootProb) {
        const oppGkId = oppLineup[0];
        const oppGkLp = state.players[oppGkId];
        const oppGkPlayer = db.players.find((pl) => pl.id === oppGkId);

        if (oppGkLp && oppGkPlayer) {
          const ownerRoles = resolveEffectiveTeamRoles(ownerTeam, db.players);
          const oppRoles = resolveEffectiveTeamRoles(oppTeam, db.players);

          const ownerHasCaptain = Boolean(
            (ownerRoles.captainId && ownerLineup.includes(ownerRoles.captainId)) ||
              (ownerRoles.viceCaptainId && ownerLineup.includes(ownerRoles.viceCaptainId))
          );
          const oppHasCaptain = Boolean(
            (oppRoles.captainId && oppLineup.includes(oppRoles.captainId)) ||
              (oppRoles.viceCaptainId && oppLineup.includes(oppRoles.viceCaptainId))
          );

          let shooterLp = ownerLp;
          let shooterPlayer = ownerPlayer;
          let setPieceType: 'none' | 'penalty' | 'freekick' | 'corner' = 'none';
          let setPieceBonus = 1.0;

          if (!forcedShoot) {
            const spRoll = Math.random();
            if (
              spRoll < 0.025 &&
              ownerRoles.penaltyTakerId &&
              ownerLineup.includes(ownerRoles.penaltyTakerId)
            ) {
              const pLp = state.players[ownerRoles.penaltyTakerId];
              const pPl = db.players.find((pl) => pl.id === ownerRoles.penaltyTakerId);
              if (pLp && pPl) {
                shooterLp = pLp;
                shooterPlayer = pPl;
                setPieceType = 'penalty';
                setPieceBonus = 1.12;
                state.ball.lastPasserId = null;
              }
            } else if (
              spRoll < 0.085 &&
              ownerRoles.freeKickTakerId &&
              ownerLineup.includes(ownerRoles.freeKickTakerId)
            ) {
              const fkLp = state.players[ownerRoles.freeKickTakerId];
              const fkPl = db.players.find((pl) => pl.id === ownerRoles.freeKickTakerId);
              if (fkLp && fkPl) {
                shooterLp = fkLp;
                shooterPlayer = fkPl;
                setPieceType = 'freekick';
                setPieceBonus = 1.05;
                state.ball.lastPasserId = null;
              }
            } else if (
              spRoll < 0.13 &&
              ownerRoles.cornerTakerId &&
              ownerLineup.includes(ownerRoles.cornerTakerId) &&
              ownerRoles.cornerTakerId !== ownerLp.playerId
            ) {
              setPieceType = 'corner';
              setPieceBonus = 1.04;
              state.ball.lastPasserId = ownerRoles.cornerTakerId;
            }
          }

          const forceHissatsu = state.forcedHissatsuTeamId === ownerTeam.id;
          if (forceHissatsu) state.forcedHissatsuTeamId = null;

          const shootH = pickBestHissatsu(
            shooterPlayer,
            shooterLp,
            'Tiro',
            db,
            forceHissatsu,
            ownerTactics.hissatsuPolicy
          );
          const saveH = pickBestHissatsu(
            oppGkPlayer,
            oppGkLp,
            'Parada',
            db,
            Boolean(shootH),
            oppTactics.hissatsuPolicy
          );

          if (shootH) {
            shooterLp.pt = Math.max(0, shooterLp.pt - shootH.tpCost);
            shooterLp.hissatsuUsed += 1;
            ownerStats.hissatsuUsed += 1;
          }
          ownerStats.shots += 1;

          // Realistic off-target chance for normal non-Hissatsu shots from distance
          const offTargetChance = shootH
            ? 0.04
            : clamp(0.14 + Math.max(0, distToGoal - 16) * 0.01 - shooterPlayer.attributes.technique * 0.001, 0.06, 0.30);
          const isWide = setPieceType !== 'penalty' && Math.random() < offTargetChance;

          let outcome: 'goal' | 'saved' | 'wide' = 'wide';
          let stunGain = 0;

          if (!isWide) {
            ownerStats.shotsOnTarget += 1;
            if (saveH) {
              oppGkLp.pt = Math.max(0, oppGkLp.pt - saveH.tpCost);
              oppGkLp.hissatsuUsed += 1;
              oppStats.hissatsuUsed += 1;
            }

            const atkEl = shootH ? shootH.element : shooterPlayer.element;
            const defEl = saveH ? saveH.element : oppGkPlayer.element;
            const elMult = getElementMultiplier(atkEl, defEl, db.rules.elementBonusMultiplier);

            const peModAtk = 0.74 + (shooterLp.pe / shooterLp.maxPe) * 0.26;
            const peModDef = 0.74 + (oppGkLp.pe / oppGkLp.maxPe) * 0.26;
            const stunPenalty = Math.max(0.7, 1 - oppGkLp.stun * 0.0035);
            const atkCrit = Math.random() < 0.04 + shooterPlayer.attributes.luck * 0.0022;
            const defCrit = Math.random() < 0.04 + oppGkPlayer.attributes.luck * 0.0022;

            const shotPower =
              (shooterPlayer.attributes.kick * 1.15 +
                shooterPlayer.attributes.technique * (shootH ? 0.45 : 0.28) +
                (shootH ? shootH.power * 0.72 : 0)) *
                peModAtk *
                elMult *
                (ownerHasCaptain ? 1.03 : 1) *
                (1 + (shooterLp.talkBoost || 0)) *
                setPieceBonus *
                (atkCrit ? 1.22 : 1) +
              Math.random() * 34;

            const savePower =
              (oppGkPlayer.attributes.control * 1.22 +
                oppGkPlayer.attributes.technique * (saveH ? 0.45 : 0.3) +
                (saveH ? saveH.power * 0.72 : 0)) *
                peModDef *
                (oppHasCaptain ? 1.03 : 1) *
                (1 + (oppGkLp.talkBoost || 0)) *
                stunPenalty *
                (defCrit ? 1.22 : 1) +
              Math.random() * 42;

            stunGain = Math.max(8, Math.round(26 - oppGkPlayer.attributes.technique * 0.2));
            outcome = shotPower > savePower ? 'goal' : 'saved';
          }

          // Launch animated shot ball across the pitch toward the goal / keeper!
          const targetX = isHomeOwner ? (outcome === 'goal' ? 99 : 95.2) : (outcome === 'goal' ? 1 : 4.8);
          const targetY =
            outcome === 'wide'
              ? Math.random() < 0.5
                ? 33 + Math.random() * 4
                : 63 + Math.random() * 4
              : 42 + Math.random() * 16;

          const sdx = targetX - shooterLp.x;
          const sdy = targetY - shooterLp.y;
          const sDist = Math.max(4, Math.hypot(sdx, sdy));
          const shotSpeed = shootH ? 6.2 : 5.2;
          const flightTicks = clamp(Math.ceil(sDist / shotSpeed), 3, 9);

          state.ball.x = shooterLp.x;
          state.ball.y = shooterLp.y;
          state.ball.vx = sdx / flightTicks;
          state.ball.vy = sdy / flightTicks;
          state.ball.z = 0.25;
          state.ball.ownerId = null;
          state.ball.intendedTargetId = null;
          state.ball.flightType = 'shot';
          state.ball.flightTicks = 0;
          state.ball.maxFlightTicks = flightTicks;
          state.ball.trailColor = shootH ? shootH.color : '#facc15';
          state.ball.cooldown = 6;
          state.ball.holdTicks = 0;
          state.ball.pendingShot = {
            shooterId: shooterLp.playerId,
            shooterTeamId: ownerTeam.id,
            oppTeamId: oppTeam.id,
            oppGkId: oppGkLp.playerId,
            assisterId: state.ball.lastPasserId,
            shootHissatsuId: shootH?.id,
            saveHissatsuId: isWide ? undefined : saveH?.id,
            outcome,
            setPieceType,
            targetX,
            targetY,
            ticksLeft: flightTicks,
            stunGain,
          };
          return state;
        }
      }

      // C) CHECK FOR NEARBY OUTFIELD DEFENDER DUEL (Regate vs Bloqueo)
      const nearestOpp = oppLineup
        .slice(1) // Never duel an opposing GK
        .map((id) => state.players[id])
        .filter(Boolean)
        .sort(
          (a, b) =>
            Math.hypot(a.x - ownerLp.x, a.y - ownerLp.y) -
            Math.hypot(b.x - ownerLp.x, b.y - ownerLp.y)
        )[0];

      const oppDist = nearestOpp
        ? Math.hypot(nearestOpp.x - ownerLp.x, nearestOpp.y - ownerLp.y)
        : 99;

      // Under pressure, smart players often pass FIRST before colliding!
      if (nearestOpp && oppDist < 8.5 && oppDist >= 5.0 && Math.random() < 0.42) {
        const quickPass = chooseBestPassTarget(
          state,
          ownerLp,
          ownerLineup,
          oppLineup,
          isHomeOwner,
          ownerTactics,
          true
        );
        if (quickPass) {
          launchPass(state, ownerLp, quickPass.target, quickPass.type, ownerTeam.primaryColor, attackDir);
          return state;
        }
      }

      if (nearestOpp && oppDist < 5.4) {
        const oppPlayer = db.players.find((pl) => pl.id === nearestOpp.playerId)!;
        const forceAtk = state.forcedHissatsuTeamId === ownerTeam.id;
        const forceDef = state.forcedHissatsuTeamId === oppTeam.id;
        if (forceAtk || forceDef) state.forcedHissatsuTeamId = null;

        const dribbleH = pickBestHissatsu(
          ownerPlayer,
          ownerLp,
          'Regate',
          db,
          forceAtk,
          ownerTactics.hissatsuPolicy
        );
        const blockH = pickBestHissatsu(
          oppPlayer,
          nearestOpp,
          'Bloqueo',
          db,
          forceDef,
          oppTactics.hissatsuPolicy
        );

        if (dribbleH) {
          ownerLp.pt = Math.max(0, ownerLp.pt - dribbleH.tpCost);
          ownerLp.hissatsuUsed += 1;
          ownerStats.hissatsuUsed += 1;
        }
        if (blockH) {
          nearestOpp.pt = Math.max(0, nearestOpp.pt - blockH.tpCost);
          nearestOpp.hissatsuUsed += 1;
          oppStats.hissatsuUsed += 1;
        }

        const atkEl = dribbleH ? dribbleH.element : ownerPlayer.element;
        const defEl = blockH ? blockH.element : oppPlayer.element;
        const mult = getElementMultiplier(atkEl, defEl, db.rules.elementBonusMultiplier);
        const atkCrit = Math.random() < 0.04 + ownerPlayer.attributes.luck * 0.002;
        const defCrit = Math.random() < 0.04 + oppPlayer.attributes.luck * 0.002;

        const dribbleVal =
          (ownerPlayer.attributes.dribble * 1.12 +
            ownerPlayer.attributes.technique * (dribbleH ? 0.38 : 0.2) +
            ownerPlayer.attributes.speed * 0.2 +
            (dribbleH ? dribbleH.power * 0.65 : 0)) *
            mult *
            (1 + (ownerLp.talkBoost || 0)) *
            (atkCrit ? 1.2 : 1) +
          Math.random() * 32;

        const tackleVal =
          (oppPlayer.attributes.defense * 1.15 +
            oppPlayer.attributes.technique * (blockH ? 0.38 : 0.2) +
            oppPlayer.attributes.stamina * 0.15 +
            (blockH ? blockH.power * 0.65 : 0)) *
            (1 + (nearestOpp.talkBoost || 0)) *
            (defCrit ? 1.2 : 1) +
          Math.random() * 34;

        if (tackleVal > dribbleVal) {
          oppStats.tackles += 1;
          nearestOpp.rating = clamp(nearestOpp.rating + 0.2, 4, 10);
          state.ball.ownerId = nearestOpp.playerId;
          state.ball.lastTouchTeamId = oppTeam.id;
          state.ball.lastPasserId = null;
          state.ball.cooldown = 10;
          state.ball.holdTicks = 0;

          if (blockH) {
            state.events.unshift({
              id: generateId('ev'),
              minute: currentMin,
              type: 'hissatsu',
              teamId: oppTeam.id,
              playerId: oppPlayer.id,
              opponentPlayerId: ownerPlayer.id,
              hissatsuId: blockH.id,
              text: `¡${oppPlayer.name} frena a ${ownerPlayer.name} usando ${blockH.name}!`,
            });
            state.activeCutIn = {
              id: generateId('cut'),
              attackerName: oppPlayer.name,
              defenderName: ownerPlayer.name,
              hissatsu: blockH,
              counterHissatsu: dribbleH || undefined,
              outcome: 'blocked',
              summary: `¡${blockH.name.toUpperCase()} ROBA EL BALÓN!`,
              teamColor: oppTeam.primaryColor,
              ttl: 16,
            };
          }
          return state;
        } else {
          // Dribble beats defender cleanly (keep inside safe bounds away from GK!)
          ownerLp.x = clamp(ownerLp.x + attackDir * 5.2, 12, 88);
          ownerLp.rating = clamp(ownerLp.rating + 0.15, 4, 10);
          state.ball.cooldown = 9;

          if (dribbleH) {
            state.events.unshift({
              id: generateId('ev'),
              minute: currentMin,
              type: 'hissatsu',
              teamId: ownerTeam.id,
              playerId: ownerPlayer.id,
              opponentPlayerId: oppPlayer.id,
              hissatsuId: dribbleH.id,
              text: `¡${ownerPlayer.name} deja sentado a ${oppPlayer.name} con ${dribbleH.name}!`,
            });
            state.activeCutIn = {
              id: generateId('cut'),
              attackerName: ownerPlayer.name,
              defenderName: oppPlayer.name,
              hissatsu: dribbleH,
              counterHissatsu: blockH || undefined,
              outcome: 'success',
              summary: `¡${dribbleH.name.toUpperCase()} SUPERA AL RIVAL!`,
              teamColor: ownerTeam.primaryColor,
              ttl: 16,
            };
          }
          return state;
        }
      }

      // D) SMART PASSING / CROSSING / ANTI-STALL RELEASE
      const nearByline = isHomeOwner ? ownerLp.x > 82 : ownerLp.x < 18;
      const tempoChance =
        ownerTactics.tempo === 'Rápido'
          ? 0.32
          : ownerTactics.tempo === 'Normal'
          ? 0.22
          : 0.15;
      const forcePass = state.ball.holdTicks >= 18 || nearByline;

      if (forcePass || Math.random() < tempoChance) {
        const pick = chooseBestPassTarget(
          state,
          ownerLp,
          ownerLineup,
          oppLineup,
          isHomeOwner,
          ownerTactics,
          forcePass
        );
        if (pick) {
          launchPass(state, ownerLp, pick.target, pick.type, ownerTeam.primaryColor, attackDir);
        }
      }
    }
  } else {
    // =========================================================================
    // 5) BALL IN FLIGHT (PASS / CROSS / CLEARANCE)
    // =========================================================================
    state.ball.flightTicks += 1;
    state.ball.x = clamp(state.ball.x + state.ball.vx, 3, 97);
    state.ball.y = clamp(state.ball.y + state.ball.vy, 4, 96);
    state.ball.vx *= 0.965;
    state.ball.vy *= 0.965;

    // Parabolic visual height for crosses & clearances
    if (state.ball.flightType === 'cross' || state.ball.flightType === 'clearance') {
      const p = clamp(state.ball.flightTicks / Math.max(1, state.ball.maxFlightTicks), 0, 1);
      state.ball.z = Math.sin(p * Math.PI) * 0.9;
    } else {
      state.ball.z = Math.max(0, state.ball.z - 0.04);
    }

    // Check reception (intended teammate gets clean priority; defenders can intercept ground passes if right on the ball)
    let receiver: LivePlayerState | null = null;
    const intended = state.ball.intendedTargetId
      ? state.players[state.ball.intendedTargetId]
      : null;

    if (intended && Math.hypot(intended.x - state.ball.x, intended.y - state.ball.y) < 5.0) {
      receiver = intended;
    } else {
      // High aerial clearances/crosses cannot be intercepted mid-flight at peak height
      const canIntercept = state.ball.z < 0.45 && state.ball.flightTicks >= 2;
      if (canIntercept) {
        let bestDist = 4.2;
        for (const pid of activeIds) {
          const lp = state.players[pid];
          if (!lp) continue;
          if (pid === state.ball.lastPasserId && state.ball.flightTicks < 5) continue;
          // Protected GK clearance cannot be stolen by an opponent during launch
          if (state.ball.gkProtectedTicks > 0 && lp.teamId !== state.ball.lastTouchTeamId) continue;

          const pObj = db.players.find((pl) => pl.id === pid);
          const ctrlBonus = pObj ? (pObj.attributes.control - 65) * 0.025 : 0;
          const d = Math.hypot(lp.x - state.ball.x, lp.y - state.ball.y) - ctrlBonus;
          if (d < bestDist) {
            bestDist = d;
            receiver = lp;
          }
        }
      }
    }

    if (receiver) {
      state.ball.ownerId = receiver.playerId;
      state.ball.lastTouchTeamId = receiver.teamId;
      state.ball.intendedTargetId = null;
      state.ball.flightType = 'none';
      state.ball.vx = 0;
      state.ball.vy = 0;
      state.ball.z = 0;
      state.ball.trailColor = null;
      state.ball.cooldown = receiver.slotIndex === 0 ? 7 : 4;
      state.ball.holdTicks = 0;
      if (receiver.slotIndex === 0) state.ball.gkProtectedTicks = 14;
    } else if (
      state.ball.flightTicks >= state.ball.maxFlightTicks ||
      Math.hypot(state.ball.vx, state.ball.vy) < 0.45
    ) {
      // Ball landed: give to nearest player to landing spot
      let anyClosest: LivePlayerState | null = null;
      let minD = 999;
      for (const pid of activeIds) {
        const lp = state.players[pid];
        if (!lp) continue;
        const d = Math.hypot(lp.x - state.ball.x, lp.y - state.ball.y);
        if (d < minD) {
          minD = d;
          anyClosest = lp;
        }
      }
      if (anyClosest) {
        state.ball.ownerId = anyClosest.playerId;
        state.ball.lastTouchTeamId = anyClosest.teamId;
        state.ball.intendedTargetId = null;
        state.ball.flightType = 'none';
        state.ball.vx = 0;
        state.ball.vy = 0;
        state.ball.z = 0;
        state.ball.trailColor = null;
        state.ball.cooldown = 5;
        state.ball.holdTicks = 0;
      }
    }
  }

  return state;
}

export function performLiveSubstitution(
  prev: LiveMatchState,
  teamId: string,
  outPlayerId: string,
  inPlayerId: string,
  db: GameDatabase
): LiveMatchState {
  const state = structuredClone(prev);
  const isHome = teamId === state.homeTeamId;
  const subsUsed = isHome ? state.homeSubsUsed : state.awaySubsUsed;
  if (subsUsed >= db.rules.maxSubstitutions) return prev;

  const lineup = isHome ? state.homeLineup : state.awayLineup;
  const bench = isHome ? state.homeBench : state.awayBench;

  const outIdx = lineup.indexOf(outPlayerId);
  const inIdx = bench.indexOf(inPlayerId);
  if (outIdx === -1 || inIdx === -1) return prev;

  const outLp = state.players[outPlayerId];
  const inPlayer = db.players.find((p) => p.id === inPlayerId);
  const outPlayer = db.players.find((p) => p.id === outPlayerId);
  if (!outLp || !inPlayer || !outPlayer) return prev;

  lineup[outIdx] = inPlayerId;
  bench.splice(inIdx, 1);

  state.players[inPlayerId] = {
    playerId: inPlayerId,
    teamId,
    slotIndex: outLp.slotIndex,
    x: outLp.x,
    y: outLp.y,
    vx: 0,
    vy: 0,
    homeX: outLp.homeX,
    homeY: outLp.homeY,
    pe: Math.round(inPlayer.maxPe * (0.75 + inPlayer.fitness * 0.0025)),
    maxPe: inPlayer.maxPe,
    pt: inPlayer.maxPt,
    maxPt: inPlayer.maxPt,
    stun: 0,
    talkBoost: 0,
    goals: 0,
    assists: 0,
    saves: 0,
    hissatsuUsed: 0,
    rating: 6.5,
  };

  if (state.ball.ownerId === outPlayerId) {
    state.ball.ownerId = inPlayerId;
  }
  if (state.ball.intendedTargetId === outPlayerId) {
    state.ball.intendedTargetId = inPlayerId;
  }

  if (isHome) state.homeSubsUsed += 1;
  else state.awaySubsUsed += 1;

  state.events.unshift({
    id: generateId('ev'),
    minute: Math.floor(state.minute),
    type: 'sub',
    teamId,
    playerId: inPlayerId,
    opponentPlayerId: outPlayerId,
    text: `Cambio táctico: entra ${inPlayer.name} por ${outPlayer.name}.`,
    isImportant: true,
  });

  return state;
}
