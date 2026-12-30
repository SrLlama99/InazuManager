import { CareerState, ManagerJobOffer } from '../types/game';
import { calculateTeamOverall, clamp, generateId } from './utils';
import {
  addDays,
  CAREER_START_DATE,
  diffDays,
  formatShortDate,
  parseIsoDate,
} from './calendarEngine';
import { computeStandings } from './careerEngine';

function computeManagerPrestige(career: CareerState): number {
  const isNationalOnly = career.careerMode === 'national';
  if (isNationalOnly) {
    const nt = career.international?.teams.find((t) => t.id === career.managedNationalTeamId);
    return clamp((nt?.rating || 78) + 2, 55, 96);
  }

  const userTeam =
    career.database.teams.find((t) => t.id === career.userTeamId) || career.database.teams[0];
  const baseRep = userTeam?.reputation || 70;
  const conf = career.board?.confidence ?? 72;
  const mainComp = career.database.competitions[0];
  let rankBonus = 0;
  if (mainComp) {
    const standings = computeStandings(mainComp, career.fixtures);
    const idx = standings.findIndex((r) => r.teamId === userTeam.id);
    if (idx === 0) rankBonus = 8;
    else if (idx === 1) rankBonus = 5;
    else if (idx === 2) rankBonus = 3;
    else if (idx >= standings.length - 2 && standings[idx]?.played >= 3) rankBonus = -6;
  }

  return clamp(Math.round(baseRep + (conf - 65) * 0.35 + rankBonus), 45, 98);
}

/**
 * Runs once per calendar day to expire outdated job offers and occasionally generate
 * realistic managerial offers from other clubs or national teams!
 */
export function runJobOffersTickInPlace(career: CareerState): ManagerJobOffer | null {
  if (career.board?.sacked) return null;

  const curDate = career.currentDate || CAREER_START_DATE;
  if (!career.jobOffers) career.jobOffers = [];

  // 1) Expire stale pending offers
  career.jobOffers.forEach((o) => {
    if (o.status === 'pending' && curDate > o.expiresDate) {
      o.status = 'expired';
    }
  });

  const pending = career.jobOffers.filter((o) => o.status === 'pending');
  if (pending.length >= 2) return null;

  // Respect cooldown between generated offers (at least 18 days after the latest offer)
  const latestOffer = career.jobOffers[0];
  if (latestOffer && diffDays(latestOffer.createdDate, curDate) < 18) {
    return null;
  }
  // Small grace period at the very beginning of career (first 12 days)
  if (career.season === 1 && diffDays(CAREER_START_DATE, curDate) < 12) {
    return null;
  }

  const { month } = parseIsoDate(curDate);
  const isHotWindow = month === 1 || month === 5 || month === 6 || month === 7 || month === 10;
  const prestige = computeManagerPrestige(career);
  const dailyChance = (isHotWindow ? 0.048 : 0.025) + (prestige >= 80 ? 0.012 : 0);

  if (Math.random() > dailyChance) return null;

  // Decide between Club offer vs National Team offer
  const canOfferNational = Boolean(
    career.international?.teams && career.international.teams.length > 1
  );
  const canOfferClub = career.database.teams.length > 1;
  if (!canOfferNational && !canOfferClub) return null;

  const isIntlSeasonWindow = month === 4 || month === 5 || month === 10 || month === 11;
  const nationalWeight = !canOfferClub
    ? 1
    : !canOfferNational
    ? 0
    : career.careerMode === 'club'
    ? isIntlSeasonWindow
      ? 0.55
      : 0.42
    : career.careerMode === 'national'
    ? 0.35
    : 0.45;

  const pickNational = Math.random() < nationalWeight;
  const dateLabel = formatShortDate(curDate, career.deadlineHour);
  const expiresDate = addDays(curDate, 14);

  if (pickNational && career.international) {
    const recentTargetIds = new Set(
      career.jobOffers
        .slice(0, 6)
        .filter((o) => o.kind === 'national' && o.nationalTeamId)
        .map((o) => o.nationalTeamId!)
    );

    const candidates = career.international.teams.filter(
      (nt) => nt.id !== career.managedNationalTeamId && !recentTargetIds.has(nt.id)
    );
    const pool =
      candidates.length > 0
        ? candidates
        : career.international.teams.filter((nt) => nt.id !== career.managedNationalTeamId);

    if (pool.length === 0) return null;

    // Weight by how closely the national team's rating matches the manager's prestige
    const sorted = [...pool].sort(
      (a, b) => Math.abs(a.rating - prestige) - Math.abs(b.rating - prestige)
    );
    const chosen = sorted[Math.floor(Math.random() * Math.min(4, sorted.length))];

    const reasons = [
      `La federación de ${chosen.country} te quiere al frente de ${chosen.name} para conquistar los torneos FFI.`,
      `Impresionados por tu dirección táctica, ${chosen.name} te ofrece el puesto de Seleccionador Nacional.`,
      `${chosen.name} busca un entrenador con carácter para liderar a sus estrellas hacia el Mundial Fútbol Frontier Internacional.`,
    ];

    const offer: ManagerJobOffer = {
      id: generateId('job'),
      kind: 'national',
      createdDate: curDate,
      expiresDate,
      nationalTeamId: chosen.id,
      teamName: chosen.name,
      reason: reasons[Math.floor(Math.random() * reasons.length)],
      startingConfidence: 74,
      status: 'pending',
    };

    career.jobOffers.unshift(offer);
    career.jobOffers = career.jobOffers.slice(0, 16);

    career.inbox.unshift({
      id: generateId('msg'),
      dateLabel,
      sender: `Federación de ${chosen.country}`,
      subject: `🌍 ¡Oferta de Selección: ${chosen.name} quiere ficharte!`,
      body: `${offer.reason} Puedes ${
        career.careerMode === 'club'
          ? 'compaginar el cargo con tu club actual'
          : 'asumir el mando de esta selección'
      }. Responde antes del ${formatShortDate(expiresDate)}.`,
      category: 'Directiva',
      read: false,
    });

    return offer;
  }

  // CLUB OFFER
  const recentClubIds = new Set(
    career.jobOffers
      .slice(0, 6)
      .filter((o) => o.kind === 'club' && o.teamId)
      .map((o) => o.teamId!)
  );

  const clubCandidates = career.database.teams.filter(
    (t) =>
      (career.careerMode === 'national' || t.id !== career.userTeamId) &&
      !recentClubIds.has(t.id)
  );
  const clubPool =
    clubCandidates.length > 0
      ? clubCandidates
      : career.database.teams.filter(
          (t) => career.careerMode === 'national' || t.id !== career.userTeamId
        );

  if (clubPool.length === 0) return null;

  const sortedClubs = [...clubPool].sort((a, b) => {
    const ovrA = calculateTeamOverall(a, career.database.players).overall;
    const ovrB = calculateTeamOverall(b, career.database.players).overall;
    return Math.abs(ovrA - prestige) - Math.abs(ovrB - prestige);
  });
  const chosenClub = sortedClubs[Math.floor(Math.random() * Math.min(4, sortedClubs.length))];
  const clubOvr = calculateTeamOverall(chosenClub, career.database.players).overall;

  const clubReasons = [
    `La junta directiva de ${chosenClub.name} admira tu trabajo y te ofrece liderar su nuevo proyecto deportivo.`,
    `${chosenClub.name} busca un entrenador contrastado para pelear por lo más alto de la liga (OVR ${clubOvr}).`,
    `El presidente de ${chosenClub.name} quiere darte plenos poderes deportivos y un presupuesto competitivo.`,
  ];

  const offer: ManagerJobOffer = {
    id: generateId('job'),
    kind: 'club',
    createdDate: curDate,
    expiresDate,
    teamId: chosenClub.id,
    teamName: chosenClub.name,
    reason: clubReasons[Math.floor(Math.random() * clubReasons.length)],
    startingConfidence: 72,
    status: 'pending',
  };

  career.jobOffers.unshift(offer);
  career.jobOffers = career.jobOffers.slice(0, 16);

  career.inbox.unshift({
    id: generateId('msg'),
    dateLabel,
    sender: `Presidencia de ${chosenClub.name}`,
    subject: `💼 ¡Oferta de Banquillo: ${chosenClub.name} quiere contratarte!`,
    body: `${offer.reason} Revisa los detalles de la propuesta en tu panel de Ofertas de Banquillo antes del ${formatShortDate(expiresDate)}.`,
    category: 'Directiva',
    read: false,
  });

  return offer;
}
