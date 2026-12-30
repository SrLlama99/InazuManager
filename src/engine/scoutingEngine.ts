import { Player, PlayerAttributes, Scout, ScoutingReport } from '../types/game';
import { calculatePlayerOverall, clamp } from './utils';

export interface MaskedPlayerIntel {
  knowledge: number; // 0..100 (100 for user's own players)
  isFullyKnown: boolean;
  isPartiallyKnown: boolean;
  ovrLabel: string;
  potLabel: string;
  valueLabel: string;
  peLabel: string;
  ptLabel: string;
  attributes: Record<keyof PlayerAttributes, { label: string; barPct: number; known: boolean }>;
  visibleHissatsuCount: number; // how many hissatsu are revealed
  totalHissatsuCount: number;
  scoutName?: string;
}

/** Deterministic pseudo-random offset from player ID so masked ranges don't flicker on re-render */
function hashSeed(id: string, salt: number): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h % 1000) / 1000;
}

function formatMaskedNumber(
  realValue: number,
  spread: number,
  seedId: string,
  salt: number,
  minVal = 1,
  maxVal = 99
): string {
  if (spread <= 0) return String(realValue);
  const shift = Math.round((hashSeed(seedId, salt) - 0.5) * spread);
  const low = clamp(realValue - Math.ceil(spread / 2) + shift, minVal, maxVal);
  const high = clamp(low + spread, minVal, maxVal);
  const adjLow = Math.min(low, realValue);
  const adjHigh = Math.max(high, realValue);
  return `${adjLow}-${adjHigh}`;
}

export function getScoutDaysRequired(scout: Scout, mode: 'rapido' | 'completo'): number {
  // Fast scouts (speed 90+) take ~2 days rapid / 4 days complete; slower scouts (65) take ~4 / 8 days
  const base = mode === 'rapido' ? 5 : 10;
  const speedReduction = Math.round((scout.stats.speed / 100) * (mode === 'rapido' ? 3 : 6));
  return clamp(base - speedReduction, mode === 'rapido' ? 2 : 3, 9);
}

export function computeScoutingReportResult(
  scout: Scout,
  player: Player,
  mode: 'rapido' | 'completo',
  existingReport: ScoutingReport | undefined,
  curDate: string
): ScoutingReport {
  const prevKnowledge = existingReport?.knowledge ?? 0;

  // Specialty bonus!
  let specialtyBonus = 0;
  if (
    (scout.specialty === 'Portería' && player.position === 'PR') ||
    (scout.specialty === 'Defensa' && player.position === 'DF') ||
    (scout.specialty === 'Ataque' && player.position === 'DL') ||
    (scout.specialty === 'Promesas' && player.potential - calculatePlayerOverall(player) >= 7) ||
    scout.specialty === 'Supertécnicas' ||
    scout.specialty === 'General'
  ) {
    specialtyBonus = 12;
  }

  const avgSkill =
    (scout.stats.judgingAbility + scout.stats.judgingPotential + scout.stats.tactics) / 3;

  const baseGain = mode === 'completo' ? 75 + avgSkill * 0.3 : 42 + avgSkill * 0.22;
  const nextKnowledge = clamp(
    Math.round(Math.max(prevKnowledge + 25, baseGain + specialtyBonus)),
    35,
    100
  );

  // Error margin shrinks with scout judging ability and knowledge
  const rawError = Math.round(((100 - nextKnowledge) / 14) + ((100 - scout.stats.judgingAbility) / 28));
  const accuracyError = nextKnowledge >= 95 ? 0 : clamp(rawError, 1, 7);

  return {
    playerId: player.id,
    knowledge: nextKnowledge,
    lastUpdatedDate: curDate,
    scoutName: scout.name,
    accuracyError,
  };
}

export function getMaskedPlayerIntel(
  player: Player,
  userTeamId: string,
  scoutedMap: Record<string, ScoutingReport> | undefined,
  currencySymbol = 'PP'
): MaskedPlayerIntel {
  const isOwn = player.teamId === userTeamId;
  const report = scoutedMap?.[player.id];
  const knowledge = isOwn ? 100 : report?.knowledge ?? 0;
  const ovr = calculatePlayerOverall(player);

  const attrKeys: (keyof PlayerAttributes)[] = [
    'kick',
    'dribble',
    'defense',
    'technique',
    'speed',
    'stamina',
    'control',
    'luck',
  ];

  // 100% KNOWN (Own team or fully scouted >= 90%)
  if (isOwn || knowledge >= 90) {
    const attributes = {} as MaskedPlayerIntel['attributes'];
    for (const k of attrKeys) {
      const val = player.attributes[k] ?? 50;
      attributes[k] = {
        label: String(val),
        barPct: clamp(val, 0, 100),
        known: true,
      };
    }
    return {
      knowledge: 100,
      isFullyKnown: true,
      isPartiallyKnown: false,
      ovrLabel: String(ovr),
      potLabel: String(player.potential),
      valueLabel: `${Math.round(player.value).toLocaleString('es-ES')} ${currencySymbol}`,
      peLabel: String(player.maxPe),
      ptLabel: String(player.maxPt),
      attributes,
      visibleHissatsuCount: player.hissatsuIds.length,
      totalHissatsuCount: player.hissatsuIds.length,
      scoutName: report?.scoutName,
    };
  }

  // PARTIALLY SCOUTED (40..89%)
  if (knowledge >= 40) {
    const spread = Math.max(4, (report?.accuracyError ?? 4) * 2);
    const attributes = {} as MaskedPlayerIntel['attributes'];
    attrKeys.forEach((k, idx) => {
      const val = player.attributes[k];
      attributes[k] = {
        label: formatMaskedNumber(val, spread + 2, player.id, idx + 11),
        barPct: clamp(val, 15, 95),
        known: false,
      };
    });

    const valLow = Math.round((player.value * 0.8) / 1000) * 1000;
    const valHigh = Math.round((player.value * 1.25) / 1000) * 1000;

    return {
      knowledge,
      isFullyKnown: false,
      isPartiallyKnown: true,
      ovrLabel: formatMaskedNumber(ovr, spread, player.id, 1),
      potLabel: formatMaskedNumber(player.potential, spread + 3, player.id, 2),
      valueLabel: `~${valLow.toLocaleString('es-ES')} - ${valHigh.toLocaleString('es-ES')} ${currencySymbol}`,
      peLabel: formatMaskedNumber(player.maxPe, 18, player.id, 3, 60, 250),
      ptLabel: formatMaskedNumber(player.maxPt, 18, player.id, 4, 60, 250),
      attributes,
      visibleHissatsuCount: Math.max(1, Math.ceil(player.hissatsuIds.length / 2)),
      totalHissatsuCount: player.hissatsuIds.length,
      scoutName: report?.scoutName,
    };
  }

  // UNSCOUTED (0..39%): Fog of War active!
  const attributes = {} as MaskedPlayerIntel['attributes'];
  for (const k of attrKeys) {
    attributes[k] = { label: '??', barPct: 0, known: false };
  }

  const roughLow = Math.round((player.value * 0.65) / 5000) * 5000;
  const roughHigh = Math.round((player.value * 1.45) / 5000) * 5000;

  return {
    knowledge,
    isFullyKnown: false,
    isPartiallyKnown: false,
    ovrLabel: '??',
    potLabel: '??',
    valueLabel:
      roughHigh > 0
        ? `~${Math.max(5000, roughLow).toLocaleString('es-ES')} - ${roughHigh.toLocaleString('es-ES')} ${currencySymbol}`
        : '??',
    peLabel: '??',
    ptLabel: '??',
    attributes,
    visibleHissatsuCount: 0,
    totalHissatsuCount: player.hissatsuIds.length,
  };
}
