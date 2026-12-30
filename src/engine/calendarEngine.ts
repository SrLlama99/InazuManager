import { GlobalRules } from '../types/game';

export const CAREER_START_DATE = '2026-07-01';

const MONTHS_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

const MONTHS_SHORT_ES = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

const WEEKDAYS_ES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

export function getWeekdayNameEs(dow: number): string {
  return WEEKDAYS_ES[((dow % 7) + 7) % 7];
}

export function parseIsoDate(iso: string): { year: number; month: number; day: number } {
  const [y, m, d] = (iso || CAREER_START_DATE).split('-').map(Number);
  return { year: y || 2026, month: m || 7, day: d || 1 };
}

export function toIsoDate(year: number, month: number, day: number): string {
  const y = String(year).padStart(4, '0');
  const m = String(month).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function dateToUtc(iso: string): Date {
  const { year, month, day } = parseIsoDate(iso);
  return new Date(Date.UTC(year, month - 1, day));
}

export function addDays(iso: string, days: number): string {
  const dt = dateToUtc(iso);
  dt.setUTCDate(dt.getUTCDate() + days);
  return toIsoDate(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function diffDays(fromIso: string, toIso: string): number {
  const ms = dateToUtc(toIso).getTime() - dateToUtc(fromIso).getTime();
  return Math.round(ms / 86400000);
}

export function getDayOfWeek(iso: string): number {
  return dateToUtc(iso).getUTCDay(); // 0=Sun, 1=Mon, ..., 6=Sat
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function formatSpanishDate(iso: string, includeWeekday = false): string {
  const { year, month, day } = parseIsoDate(iso);
  const base = `${day} de ${MONTHS_ES[month - 1]} de ${year}`;
  if (!includeWeekday) return base;
  return `${WEEKDAYS_ES[getDayOfWeek(iso)]}, ${base}`;
}

export function formatShortDate(iso: string, deadlineHour?: number | null): string {
  const { year, month, day } = parseIsoDate(iso);
  const base = `${day} ${MONTHS_SHORT_ES[month - 1]} ${year}`;
  if (deadlineHour !== null && deadlineHour !== undefined) {
    return `${base} · ${String(deadlineHour).padStart(2, '0')}:00`;
  }
  return base;
}

export function formatMonthYear(year: number, month: number): string {
  return `${MONTHS_ES[month - 1]} ${year}`;
}

export function getSeasonLabel(startYear: number): string {
  return `${startYear}/${String((startYear + 1) % 100).padStart(2, '0')}`;
}

export function getSeasonStartYearFromDate(iso: string): number {
  const { year, month } = parseIsoDate(iso);
  return month >= 7 ? year : year - 1;
}

export function getTransferWindowKey(iso: string): string {
  const { year, month } = parseIsoDate(iso);
  if (month === 7 || month === 8) return `${year}-summer`;
  if (month === 1) return `${year}-winter`;
  return `${year}-closed-${month}`;
}

export const LOW_MORALE_TRANSFER_THRESHOLD = 55;

export function checkPlayerTransferEligibility(
  player: { lastTransferWindowKey?: string; lastTransferSeasonYear?: number; morale: number },
  curDate: string
): { allowed: boolean; reason?: string } {
  const currentWindowKey = getTransferWindowKey(curDate);
  const currentSeasonYear = getSeasonStartYearFromDate(curDate);

  // Never allow moving twice in the same transfer window
  if (player.lastTransferWindowKey && player.lastTransferWindowKey === currentWindowKey) {
    return {
      allowed: false,
      reason: 'Acaba de ser traspasado/cedido en este mismo mercado y no puede volver a cambiar de club ahora.',
    };
  }

  // Same season (e.g., signed in Summer and now in Winter): only allowed if morale is low (< 55)
  if (
    player.lastTransferSeasonYear !== undefined &&
    player.lastTransferSeasonYear === currentSeasonYear &&
    player.morale >= LOW_MORALE_TRANSFER_THRESHOLD
  ) {
    return {
      allowed: false,
      reason: `Llegó esta misma temporada y está contento en el club (moral ${player.morale}%). Solo buscaría salir si su moral fuera baja (< ${LOW_MORALE_TRANSFER_THRESHOLD}%).`,
    };
  }

  return { allowed: true };
}

export interface TransferWindowStatus {
  isOpen: boolean;
  windowType: 'summer' | 'winter' | 'closed';
  label: string;
  isDeadlineDay: boolean;
  daysUntilClose?: number;
  hoursRemaining?: number;
  nextOpenDate: string;
  nextOpenLabel: string;
}

/**
 * Summer Window: July 1 -> August 31 (Deadline Day = August 31, 24 hours 1-by-1)
 * Winter Window: January 1 -> January 31 (Deadline Day = January 31, 24 hours 1-by-1)
 * Season ends: June 30
 */
export function getTransferWindowStatus(
  iso: string,
  deadlineHour?: number | null,
  rules?: GlobalRules
): TransferWindowStatus {
  const { year, month, day } = parseIsoDate(iso);

  const isSummer = month === 7 || month === 8;
  const isWinter = month === 1;
  const isSummerDeadline = month === 8 && day === 31;
  const isWinterDeadline = month === 1 && day === 31;
  const isDeadlineDay = isSummerDeadline || isWinterDeadline;

  const hoursRemaining = isDeadlineDay ? 24 - (deadlineHour ?? 0) : undefined;

  if (isSummer) {
    const closeDate = toIsoDate(year, 8, 31);
    return {
      isOpen: true,
      windowType: 'summer',
      label: isSummerDeadline ? 'ÚLTIMAS 24H · MERCADO DE VERANO' : 'Mercado de Verano Abierto',
      isDeadlineDay,
      daysUntilClose: diffDays(iso, closeDate),
      hoursRemaining,
      nextOpenDate: toIsoDate(year + 1, 1, 1),
      nextOpenLabel: `1 de Enero de ${year + 1}`,
    };
  }

  if (isWinter) {
    const closeDate = toIsoDate(year, 1, 31);
    return {
      isOpen: true,
      windowType: 'winter',
      label: isWinterDeadline ? 'ÚLTIMAS 24H · MERCADO DE INVIERNO' : 'Mercado de Invierno Abierto',
      isDeadlineDay,
      daysUntilClose: diffDays(iso, closeDate),
      hoursRemaining,
      nextOpenDate: toIsoDate(year, 7, 1),
      nextOpenLabel: `1 de Julio de ${year}`,
    };
  }

  // Closed window (Sep 1 - Dec 31 or Feb 1 - Jun 30)
  const nextOpenDate = month >= 9 ? toIsoDate(year + 1, 1, 1) : toIsoDate(year, 7, 1);
  const nextOpenLabel =
    month >= 9
      ? `1 de Enero de ${year + 1} (Invierno)`
      : `1 de Julio de ${year} (Verano)`;

  const forcedOpen = Boolean(rules?.forceTransferWindowAlwaysOpen);

  return {
    isOpen: forcedOpen,
    windowType: 'closed',
    label: forcedOpen ? 'Mercado Abierto (Regla Sandbox)' : 'Mercado Cerrado',
    isDeadlineDay: false,
    nextOpenDate,
    nextOpenLabel,
  };
}

export function isSeasonEndDate(iso: string): boolean {
  const { month, day } = parseIsoDate(iso);
  return month === 6 && day === 30;
}

export function isDeadlineDate(iso: string): boolean {
  const { month, day } = parseIsoDate(iso);
  return (month === 8 && day === 31) || (month === 1 && day === 31);
}

/**
 * Generates real weekend match dates spread nicely across the season
 * from late August (seasonStartYear-08-23) to late May ((seasonStartYear+1)-05-24).
 */
export function generateSeasonRoundDates(seasonStartYear: number, totalRounds: number): string[] {
  if (totalRounds <= 0) return [];
  const startIso = toIsoDate(seasonStartYear, 8, 23); // Late August kickoff
  const endIso = toIsoDate(seasonStartYear + 1, 5, 24); // Late May finale
  const span = Math.max(totalRounds * 7, diffDays(startIso, endIso));

  const dates: string[] = [];
  for (let r = 0; r < totalRounds; r++) {
    const offset =
      totalRounds === 1 ? 0 : Math.round((r / (totalRounds - 1)) * (span - 7));
    let candidate = addDays(startIso, offset);
    // Snap to Sunday (0) or Saturday (6) for authentic football feel
    const dow = getDayOfWeek(candidate);
    if (dow !== 0 && dow !== 6) {
      const toSunday = (7 - dow) % 7;
      candidate = addDays(candidate, toSunday);
    }
    // Avoid landing directly on Deadline Day (Aug 31 or Jan 31) so Deadline Day stays clean!
    if (isDeadlineDate(candidate)) {
      candidate = addDays(candidate, -1);
    }
    // Ensure strictly increasing dates
    if (dates.length > 0 && candidate <= dates[dates.length - 1]) {
      candidate = addDays(dates[dates.length - 1], 7);
    }
    dates.push(candidate);
  }
  return dates;
}
