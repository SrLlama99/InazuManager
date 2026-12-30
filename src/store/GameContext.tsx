import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  ActiveTab,
  AppScreen,
  BoardRequestType,
  CareerMode,
  CareerState,
  Competition,
  ContinentalCompetitionTemplate,
  DayOfWeekKey,
  DomesticCupTemplate,
  Fixture,
  Formation,
  GameDatabase,
  GlobalRules,
  Hissatsu,
  IncomingOffer,
  InternationalCompetitionTemplate,
  ManagerJobOffer,
  NationalTeam,
  NewStadiumTierId,
  Player,
  PressConference,
  PressConferenceRecord,
  SaveSlotSummary,
  Scout,
  Team,
  TeamRoles,
  TeamTactics,
  TrainingFocus,
  TrainingIntensity,
  WeeklyTrainingSchedule,
} from '../types/game';
import { createInitialDatabase } from '../data/initialDatabase';
import {
  advanceOneCalendarStep,
  applyFixtureQuickSim,
  applyTrainingToCareer,
  createDefaultWeeklyTrainingPlan,
  createNewCareer,
  ensureCareerCalendar,
  generateLeagueFixtures,
  startNextSeason,
} from '../engine/careerEngine';
import {
  addDays,
  CAREER_START_DATE,
  diffDays,
  formatShortDate,
  formatSpanishDate,
  getSeasonStartYearFromDate,
  getTransferWindowKey,
  getTransferWindowStatus,
  isDeadlineDate,
  isSeasonEndDate,
  parseIsoDate,
  toIsoDate,
  TransferWindowStatus,
} from '../engine/calendarEngine';
import { LiveMatchState } from '../engine/matchEngine';
import {
  calculateTerminationPenalty,
  ContractOffer,
  LoanOffer,
} from '../engine/negotiationEngine';
import { getScoutDaysRequired } from '../engine/scoutingEngine';
import {
  applyMatchResultToBoardConfidence,
  createInitialBoardState,
  evaluateBoardJobSecurityInPlace,
  processBoardEffortRequest,
} from '../engine/boardEngine';
import {
  advanceInternationalCalendarInPlace,
  autoPickCallupForNationalTeam,
  DEFAULT_INTERNATIONAL_COMPETITIONS,
  FFI_NATIONAL_TEAMS,
  isPlayerEligibleForNationalTeam,
} from '../engine/internationalEngine';
import {
  DEFAULT_CONTINENTAL_COMPETITIONS,
  simulateNextContinentalMatchdayInPlace,
} from '../engine/continentalEngine';
import {
  advanceDomesticCupsInPlace,
  DEFAULT_DOMESTIC_CUPS,
  ensureCupPenaltyTiebreaker,
} from '../engine/domesticCupEngine';
import {
  applyHomeMatchdayRevenueInPlace,
  collectSeasonTicketsInPlace,
  createInitialFacilitiesState,
  getInfirmaryEffects,
  getStadiumRenovationPlan,
  INFIRMARY_TIERS,
  MAX_FACILITY_LEVEL,
  MAX_SEASON_TICKET_PRICE,
  MAX_TICKET_PRICE,
  MIN_SEASON_TICKET_PRICE,
  MIN_TICKET_PRICE,
  NEW_STADIUM_PROJECTS,
  STADIUM_LEVEL_META,
  TRAINING_GROUND_TIERS,
} from '../engine/facilitiesEngine';
import {
  applyPressConferenceInPlace,
  createPostMatchPressConference,
  createPreMatchPressConference,
  createPresentationPressConference,
  createSigningPressConference,
} from '../engine/pressEngine';
import {
  deleteCareerSlot,
  listSavedCareers,
  loadCareerSlot,
  loadCustomDatabase,
  saveCareerToDisk,
  saveCustomDatabase,
} from '../engine/storage';
import {
  autoPickLineup,
  calculatePlayerOverall,
  clamp,
  generateId,
  getCountryNameEs,
  normalizePlayerAttributes,
  resolvePlayerNationality,
} from '../engine/utils';
import { soundEngine } from '../engine/soundEngine';

interface ToastMessage {
  id: string;
  text: string;
  type: 'info' | 'success' | 'error';
}

export interface GameDialogState {
  mode: 'confirm' | 'alert';
  title: string;
  message: string;
  detail?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'info' | 'gold';
  onConfirm?: () => void;
}

interface GameContextValue {
  screen: AppScreen;
  setScreen: (screen: AppScreen) => void;
  savedSlots: SaveSlotSummary[];
  refreshSavedSlots: () => Promise<void>;
  loadCareerBySlot: (slotId: string) => Promise<void>;
  deleteCareerBySlot: (slotId: string) => Promise<void>;
  openStandaloneEditor: () => void;
  returnToTitle: () => Promise<void>;

  career: CareerState;
  masterDatabase: GameDatabase;
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  activeFixtureId: string | null;
  setActiveFixtureId: (id: string | null) => void;
  selectedPlayerModalId: string | null;
  setSelectedPlayerModalId: (id: string | null) => void;
  showNewCareerModal: boolean;
  setShowNewCareerModal: (show: boolean) => void;
  friendlyModalDraft: { opponentTeamId?: string; dateIso?: string } | null;
  openProposeFriendlyModal: (opts?: { opponentTeamId?: string; dateIso?: string }) => void;
  closeProposeFriendlyModal: () => void;
  proposeFriendlyMatch: (opponentTeamId: string, dateIso: string, atHome: boolean) => boolean;
  cancelFriendlyMatch: (fixtureId: string) => void;
  activePressModalId: string | null;
  pendingPressConferences: PressConference[];
  openPressConferenceModal: (pressId?: string) => void;
  openPreMatchPressConference: (fixtureId: string) => void;
  closePressConferenceModal: () => void;
  submitPressConference: (
    pressId: string,
    selectedOptionIds: Record<string, string>
  ) => PressConferenceRecord | null;
  dismissPressConference: (pressId: string) => void;
  showJobOffersModal: boolean;
  setShowJobOffersModal: (show: boolean) => void;
  pendingJobOffers: ManagerJobOffer[];
  acceptJobOffer: (offerId: string) => void;
  rejectJobOffer: (offerId: string) => void;
  toasts: ToastMessage[];
  notify: (text: string, type?: ToastMessage['type']) => void;
  dialog: GameDialogState | null;
  openConfirmDialog: (opts: Omit<GameDialogState, 'mode'>) => void;
  openAlertDialog: (opts: Omit<GameDialogState, 'mode' | 'cancelLabel'>) => void;
  closeDialog: () => void;

  // Derived helpers
  careerMode: CareerMode;
  isNationalOnly: boolean;
  managedNationalTeam: NationalTeam | null;
  userTeam: Team;
  nextUserFixture: Fixture | undefined;
  todaysUserFixture: Fixture | undefined;
  transferWindowStatus: TransferWindowStatus;
  pendingIncomingOffers: IncomingOffer[];

  // Calendar progression
  advanceOneStep: () => void;
  advanceToNextEvent: () => void;
  rejectIncomingOffer: (offerId: string) => void;

  // Career & Manager actions
  startCareer: (
    teamId: string,
    managerName: string,
    saveName: string,
    useCurrentDb?: boolean,
    options?: { careerMode?: CareerMode; managedNationalTeamId?: string | null }
  ) => void;
  setManagedNationalTeam: (nationalTeamId: string | null) => void;
  updateTeamTactics: (teamId: string, tactics: TeamTactics) => void;
  updateTeamFormation: (teamId: string, formationId: string) => void;
  updateTeamLineup: (teamId: string, lineup: string[], bench: string[]) => void;
  autoSelectTeamLineup: (teamId: string) => void;
  updatePlayerNumber: (playerId: string, newNumber: number) => void;
  autoAssignTeamNumbers: (teamId: string) => void;
  updateTeamRoles: (teamId: string, roles: TeamRoles) => void;
  setTrainingPlan: (focus: TrainingFocus, intensity: TrainingIntensity) => void;
  setWeeklyDayTraining: (day: DayOfWeekKey, focus: TrainingFocus, intensity: TrainingIntensity) => void;
  applyWeeklyTrainingPreset: (plan: WeeklyTrainingSchedule, presetName: string) => void;
  setAutoTraining: (enabled: boolean) => void;
  runWeeklyTraining: () => void;
  signPlayer: (playerId: string, fee: number) => void;
  sellOrReleasePlayer: (playerId: string, fee: number) => void;
  completeNegotiatedTransfer: (
    playerId: string,
    transferFee: number,
    swapPlayerId: string | null,
    contract: ContractOffer
  ) => void;
  renewPlayerContract: (playerId: string, contract: ContractOffer) => void;
  terminatePlayerContract: (playerId: string) => boolean;
  completeNegotiatedSale: (playerId: string, buyerTeamId: string | null, fee: number) => void;
  completeLoanIn: (playerId: string, offer: LoanOffer) => void;
  completeLoanOut: (
    playerId: string,
    toTeamId: string,
    loanFee: number,
    wageSharePercent: number,
    optionToBuy?: number
  ) => void;
  exerciseLoanBuyOption: (playerId: string) => void;
  terminateLoan: (playerId: string) => void;
  hireScout: (scoutId: string) => void;
  fireScout: (scoutId: string) => void;
  assignScoutToPlayer: (scoutId: string, playerId: string, mode: 'rapido' | 'completo') => void;
  quickScoutPlayer: (playerId: string, mode?: 'rapido' | 'completo') => void;
  cancelScoutingAssignment: (assignmentId: string) => void;
  markInboxRead: (msgId: string) => void;
  commitLiveMatchResult: (liveState: LiveMatchState) => void;
  quickSimulateCurrentRound: () => void;
  advanceToNextSeason: () => void;
  requestBoardEffort: (type: BoardRequestType, amount: number) => void;
  acceptRescueClubOffer: (newTeamId: string) => void;
  continueAsNationalManagerAfterSack: () => void;
  toggleManageJapan: () => void;
  toggleJapanCallupPlayer: (playerId: string) => void;
  autoPickJapanSquad: () => void;
  toggleNationalCallupPlayer: (nationalTeamId: string, playerId: string) => void;
  autoPickNationalSquad: (nationalTeamId: string) => void;
  simulateNextInternationalRound: (competitionId: string) => void;
  simulateNextContinentalRound: (competitionId: string) => void;
  updateStadiumPrices: (ticketPrice: number, seasonTicketPrice: number) => void;
  launchSeasonTicketCampaign: () => void;
  renovateStadium: () => void;
  buildNewStadium: (tierId: NewStadiumTierId, customName: string) => void;
  upgradeTrainingGround: () => void;
  upgradeInfirmary: () => void;

  // Editor Total actions (modify ANYTHING!)
  updateDatabase: (updater: (db: GameDatabase) => GameDatabase, toastMsg?: string) => void;
  upsertTeam: (team: Team) => void;
  deleteTeam: (teamId: string) => void;
  upsertPlayer: (player: Player) => void;
  deletePlayer: (playerId: string) => void;
  upsertHissatsu: (hissatsu: Hissatsu) => void;
  deleteHissatsu: (hissatsuId: string) => void;
  upsertFormation: (formation: Formation) => void;
  deleteFormation: (formationId: string) => void;
  upsertCompetition: (comp: Competition, regenerateSchedule?: boolean) => void;
  deleteCompetition: (compId: string) => void;
  upsertContinentalCompetition: (comp: ContinentalCompetitionTemplate) => void;
  deleteContinentalCompetition: (compId: string) => void;
  upsertDomesticCup: (cup: DomesticCupTemplate) => void;
  deleteDomesticCup: (cupId: string) => void;
  upsertScout: (scout: Scout) => void;
  deleteScout: (scoutId: string) => void;
  upsertNationalTeam: (team: NationalTeam) => void;
  deleteNationalTeam: (teamId: string) => void;
  upsertInternationalCompetition: (comp: InternationalCompetitionTemplate) => void;
  deleteInternationalCompetition: (compId: string) => void;
  updateGlobalRules: (rules: GlobalRules) => void;
  importDatabaseJson: (raw: string) => { ok: boolean; message: string };
  importCareerJson: (raw: string) => { ok: boolean; message: string };
  resetOfficialDatabase: () => void;
  copyCareerDbToMaster: () => void;
}

const GameContext = createContext<GameContextValue | null>(null);

export const GameProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [screen, setScreen] = useState<AppScreen>('title');
  const [savedSlots, setSavedSlots] = useState<SaveSlotSummary[]>([]);
  const [masterDatabase, setMasterDatabase] = useState<GameDatabase>(() => createInitialDatabase());
  const [career, setCareer] = useState<CareerState>(() =>
    createNewCareer(createInitialDatabase(), 't_raimon', 'Míster Inazuma', 'Carrera Instituto Raimon')
  );
  const [booted, setBooted] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [activeFixtureId, setActiveFixtureId] = useState<string | null>(null);
  const [selectedPlayerModalId, setSelectedPlayerModalId] = useState<string | null>(null);
  const [showNewCareerModal, setShowNewCareerModal] = useState(false);
  const [friendlyModalDraft, setFriendlyModalDraft] = useState<{
    opponentTeamId?: string;
    dateIso?: string;
  } | null>(null);
  const openProposeFriendlyModal = useCallback(
    (opts?: { opponentTeamId?: string; dateIso?: string }) => {
      soundEngine.playClick();
      setFriendlyModalDraft(opts || {});
    },
    []
  );
  const closeProposeFriendlyModal = useCallback(() => {
    setFriendlyModalDraft(null);
  }, []);
  const [activePressModalId, setActivePressModalId] = useState<string | null>(null);
  const [showJobOffersModal, setShowJobOffersModal] = useState<boolean>(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [dialog, setDialog] = useState<GameDialogState | null>(null);

  const openConfirmDialog = useCallback((opts: Omit<GameDialogState, 'mode'>) => {
    soundEngine.playClick();
    setDialog({ ...opts, mode: 'confirm' });
  }, []);

  const openAlertDialog = useCallback((opts: Omit<GameDialogState, 'mode' | 'cancelLabel'>) => {
    soundEngine.playNotify(opts.variant === 'danger' ? 'error' : 'info');
    setDialog({ ...opts, mode: 'alert' });
  }, []);

  const closeDialog = useCallback(() => {
    setDialog(null);
  }, []);

  const notify = useCallback((text: string, type: ToastMessage['type'] = 'info') => {
    const id = generateId('toast');
    soundEngine.playNotify(type);
    setToasts((prev) => [...prev.slice(-3), { id, text, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const refreshSavedSlots = useCallback(async () => {
    const slots = await listSavedCareers();
    setSavedSlots(slots);
  }, []);

  // Boot: load saved slots list & custom Master DB template (isolated from individual saves)
  useEffect(() => {
    Promise.all([listSavedCareers(), loadCustomDatabase()]).then(([slots, customDb]) => {
      setSavedSlots(slots);
      // Automatically adopt the new official Inazugle Master DB if the saved custom DB is legacy v1.0.0
      if (customDb && customDb.teams?.length > 0 && customDb.version !== '1.0.0') {
        const normalizedDb: GameDatabase = {
          ...customDb,
          nationalTeams:
            customDb.nationalTeams && customDb.nationalTeams.length > 0
              ? customDb.nationalTeams
              : structuredClone(FFI_NATIONAL_TEAMS),
          internationalCompetitions:
            customDb.internationalCompetitions && customDb.internationalCompetitions.length > 0
              ? customDb.internationalCompetitions
              : structuredClone(DEFAULT_INTERNATIONAL_COMPETITIONS),
          continentalCompetitions:
            customDb.continentalCompetitions !== undefined
              ? customDb.continentalCompetitions
              : structuredClone(DEFAULT_CONTINENTAL_COMPETITIONS),
          domesticCups:
            customDb.domesticCups !== undefined
              ? customDb.domesticCups
              : structuredClone(DEFAULT_DOMESTIC_CUPS),
          players: (customDb.players || []).map((p) => ({
            ...p,
            nationality: resolvePlayerNationality(p.id, p.nationality),
            attributes: normalizePlayerAttributes(
              p.attributes as unknown as Record<string, number>,
              p.position
            ),
          })),
        };
        setMasterDatabase(normalizedDb);
        setCareer((prev) => ({ ...prev, database: structuredClone(normalizedDb) }));
      }
      setBooted(true);
    });
  }, []);

  // Auto-save active career ONLY while in career screen
  useEffect(() => {
    if (!booted || screen !== 'career') return;
    const t = setTimeout(async () => {
      await saveCareerToDisk(career);
      const slots = await listSavedCareers();
      setSavedSlots(slots);
    }, 450);
    return () => clearTimeout(t);
  }, [career, booted, screen]);

  const careerMode: CareerMode = career.careerMode || 'club';
  const isNationalOnly = careerMode === 'national';
  const managedNationalTeamId =
    career.managedNationalTeamId || career.international?.managedNationalTeamId || null;
  const managedNationalTeam = managedNationalTeamId
    ? (career.international?.teams || career.database.nationalTeams || FFI_NATIONAL_TEAMS).find(
        (nt) => nt.id === managedNationalTeamId
      ) || null
    : null;

  const userTeam =
    career.database.teams.find((t) => t.id === career.userTeamId) || career.database.teams[0];

  const currentDate = career.currentDate || CAREER_START_DATE;

  const nextUserFixture = isNationalOnly
    ? undefined
    : career.fixtures
        .filter((f) => !f.played && (f.homeTeamId === userTeam.id || f.awayTeamId === userTeam.id))
        .sort((a, b) => (a.date || '').localeCompare(b.date || '') || a.round - b.round)[0];

  const todaysUserFixture = isNationalOnly
    ? undefined
    : career.fixtures.find(
        (f) =>
          !f.played &&
          f.date === currentDate &&
          (f.homeTeamId === userTeam.id || f.awayTeamId === userTeam.id)
      );

  const transferWindowStatus = getTransferWindowStatus(
    currentDate,
    career.deadlineHour,
    career.database.rules
  );

  const pendingIncomingOffers = isNationalOnly
    ? []
    : (career.incomingOffers || []).filter(
        (o) =>
          o.status === 'pending' &&
          career.database.players.some((p) => p.id === o.playerId && p.teamId === userTeam.id)
      );

  const pendingPressConferences = career.pendingPressConferences || [];
  const pendingJobOffers = (career.jobOffers || []).filter((o) => o.status === 'pending');

  const openPressConferenceModal = useCallback(
    (pressId?: string) => {
      soundEngine.playClick();
      if (pressId) {
        setActivePressModalId(pressId);
      } else {
        const firstPending = (career.pendingPressConferences || [])[0];
        setActivePressModalId(firstPending ? firstPending.id : 'hub');
      }
    },
    [career.pendingPressConferences]
  );

  const openPreMatchPressConference = useCallback(
    (fixtureId: string) => {
      soundEngine.playClick();
      const existing = (career.pendingPressConferences || []).find(
        (p) => p.type === 'prepartido' && p.fixtureId === fixtureId
      );
      if (existing) {
        setActivePressModalId(existing.id);
        return;
      }
      const fix = career.fixtures.find((f) => f.id === fixtureId);
      if (!fix) return;
      const created = createPreMatchPressConference(career, fix);
      setCareer((prev) => {
        const next = structuredClone(ensureCareerCalendar(prev));
        next.pendingPressConferences = [
          created,
          ...(next.pendingPressConferences || []).filter(
            (p) => !(p.type === 'prepartido' && p.fixtureId === fixtureId)
          ),
        ].slice(0, 4);
        return next;
      });
      setActivePressModalId(created.id);
    },
    [career]
  );

  const closePressConferenceModal = useCallback(() => {
    setActivePressModalId(null);
  }, []);

  const submitPressConference = useCallback(
    (
      pressId: string,
      selectedOptionIds: Record<string, string>
    ): PressConferenceRecord | null => {
      const normalized = ensureCareerCalendar(career);
      const next = structuredClone(normalized);
      const record = applyPressConferenceInPlace(next, pressId, selectedOptionIds);
      if (!record) return null;
      const jobCheck = evaluateBoardJobSecurityInPlace(next, 'press');
      setCareer(next);
      soundEngine.playConfirm();
      notify('🎙️ Declaraciones publicadas en la prensa Fútbol Frontier.', 'success');
      if (jobCheck.event === 'ultimatum_issued' && jobCheck.detail) {
        openAlertDialog({
          title: jobCheck.headline || '🚨 Ultimátum de la Directiva',
          message: jobCheck.detail,
          variant: 'danger',
          confirmLabel: 'Entendido',
        });
      }
      return record;
    },
    [career, notify, openAlertDialog]
  );

  const dismissPressConference = useCallback(
    (pressId: string) => {
      setCareer((prev) => {
        const next = structuredClone(ensureCareerCalendar(prev));
        next.pendingPressConferences = (next.pendingPressConferences || []).filter(
          (p) => p.id !== pressId
        );
        return next;
      });
      setActivePressModalId((cur) => (cur === pressId ? null : cur));
      notify('Has delegado la rueda de prensa en el segundo entrenador.', 'info');
    },
    [notify]
  );

  const acceptJobOffer = useCallback(
    (offerId: string) => {
      let msg: string | null = null;
      setCareer((prev) => {
        const next = structuredClone(ensureCareerCalendar(prev));
        const offer = (next.jobOffers || []).find(
          (o) => o.id === offerId && o.status === 'pending'
        );
        if (!offer) return prev;

        const curDate = next.currentDate || CAREER_START_DATE;
        const dateLabel = formatShortDate(curDate, next.deadlineHour);

        if (offer.kind === 'club' && offer.teamId) {
          const newTeam = next.database.teams.find((t) => t.id === offer.teamId);
          if (!newTeam) return prev;

          const prevTeam = next.database.teams.find((t) => t.id === next.userTeamId);
          offer.status = 'accepted';
          // Expire other pending club offers
          (next.jobOffers || []).forEach((o) => {
            if (o.id !== offer.id && o.kind === 'club' && o.status === 'pending') {
              o.status = 'expired';
            }
          });

          next.userTeamId = newTeam.id;
          if (next.careerMode === 'national') {
            next.careerMode = next.managedNationalTeamId ? 'both' : 'club';
          }
          next.board = {
            ...createInitialBoardState(newTeam, next.database.teams, next.database.players),
            confidence: offer.startingConfidence || 72,
            fanSupport: 74,
            sacked: false,
            sackedCount: next.board?.sackedCount || 0,
          };
          next.facilities = createInitialFacilitiesState(newTeam, 1);
          next.incomingOffers = [];
          next.activeScouting = [];
          next.pendingPressConferences = [createPresentationPressConference(next)];

          next.inbox.unshift({
            id: generateId('msg'),
            dateLabel,
            sender: `Directiva de ${newTeam.name}`,
            subject: `✍️ ¡Oficial! ${next.managerName} ficha por ${newTeam.name}`,
            body: `${
              prevTeam && prev.careerMode !== 'national'
                ? `Tras dejar el banquillo de ${prevTeam.name}, `
                : ''
            }inicias una nueva etapa al mando de ${newTeam.name} con una confianza inicial del ${
              next.board.confidence
            }%. La prensa ya te espera en la sala de presentación.`,
            category: 'Directiva',
            read: false,
          });
          msg = `✍️ ¡Ahora eres el entrenador de ${newTeam.name}!`;
        } else if (offer.kind === 'national' && offer.nationalTeamId && next.international) {
          const nt = next.international.teams.find((t) => t.id === offer.nationalTeamId);
          if (!nt) return prev;

          offer.status = 'accepted';
          (next.jobOffers || []).forEach((o) => {
            if (o.id !== offer.id && o.kind === 'national' && o.status === 'pending') {
              o.status = 'expired';
            }
          });

          next.managedNationalTeamId = nt.id;
          next.international.managedNationalTeamId = nt.id;
          next.international.managingJapan = Boolean(nt.isJapan);
          if (!next.careerMode || next.careerMode === 'club') {
            next.careerMode = 'both';
          }

          next.inbox.unshift({
            id: generateId('msg'),
            dateLabel,
            sender: `Federación de ${nt.country}`,
            subject: `🌍 ¡Oficial! ${next.managerName}, nuevo Seleccionador de ${nt.name}`,
            body: `Has aceptado dirigir a ${nt.name} (${nt.country}) en las competiciones internacionales FFI${
              next.careerMode === 'both' ? ', compaginando el cargo con tu club actual' : ''
            }. Ya puedes gestionar tu convocatoria desde Competiciones → Selecciones FFI.`,
            category: 'Directiva',
            read: false,
          });
          msg = `🌍 ¡Aceptaste dirigir a la selección ${nt.name}!`;
        }

        return next;
      });
      setShowJobOffersModal(false);
      setActiveFixtureId(null);
      setActiveTab('dashboard');
      if (msg) {
        soundEngine.playConfirm();
        notify(msg, 'success');
      }
    },
    [notify]
  );

  const rejectJobOffer = useCallback(
    (offerId: string) => {
      let loyaltyAwarded = false;
      setCareer((prev) => {
        const next = structuredClone(ensureCareerCalendar(prev));
        const offer = (next.jobOffers || []).find(
          (o) => o.id === offerId && o.status === 'pending'
        );
        if (!offer) return prev;
        offer.status = 'rejected';

        // Rejecting a rival club offer boosts loyalty with your current board & fans!
        if (offer.kind === 'club' && next.careerMode !== 'national' && next.board) {
          next.board.confidence = clamp(next.board.confidence + 3, 5, 100);
          next.board.fanSupport = clamp(next.board.fanSupport + 2, 5, 100);
          loyaltyAwarded = true;
        }
        return next;
      });
      notify(
        loyaltyAwarded
          ? 'Oferta rechazada. Tu lealtad sube la confianza de tu directiva (+3%) y afición (+2%).'
          : 'Oferta de banquillo rechazada.',
        'info'
      );
    },
    [notify]
  );

  const rejectIncomingOffer = useCallback(
    (offerId: string) => {
      setCareer((prev) => {
        const next = structuredClone(prev);
        const off = (next.incomingOffers || []).find((o) => o.id === offerId);
        if (off) off.status = 'rejected';
        return next;
      });
      notify('Oferta rechazada.', 'info');
    },
    [notify]
  );

  const advanceOneStep = useCallback(() => {
    setCareer((prev) => {
      const res = advanceOneCalendarStep(prev);
      if (res.blockedByUserMatch) {
        notify(res.notableEvent || 'Hoy tienes partido oficial.', 'info');
        setActiveFixtureId(res.blockedByUserMatch.id);
        setActiveTab('match');
        return prev;
      }
      if (res.notableEvent) {
        notify(res.notableEvent, 'info');
      }
      return res.career;
    });
  }, [notify]);

  const advanceToNextEvent = useCallback(() => {
    setCareer((prev) => {
      let cur = ensureCareerCalendar(prev);
      // Never fast-skip while on Deadline Day (24h must pass 1 hour at a time!)
      if (isDeadlineDate(cur.currentDate || CAREER_START_DATE)) {
        const res = advanceOneCalendarStep(cur);
        if (res.notableEvent) notify(res.notableEvent, 'info');
        return res.career;
      }

      const nationalMode = cur.careerMode === 'national';
      const maxSteps = nationalMode ? 90 : 60;

      for (let i = 0; i < maxSteps; i++) {
        const res = advanceOneCalendarStep(cur);
        if (res.blockedByUserMatch) {
          setActiveFixtureId(res.blockedByUserMatch.id);
          setActiveTab('match');
          notify(
            res.blockedByUserMatch.isFriendly
              ? '🤝 ¡Día de partido amistoso!'
              : `⚽ ¡Día de partido! Jornada ${res.blockedByUserMatch.round}`,
            'info'
          );
          return cur;
        }
        cur = res.career;
        const d = cur.currentDate || CAREER_START_DATE;
        const { month, day } = parseIsoDate(d);
        const hasClubMatchNow =
          !nationalMode &&
          cur.fixtures.some(
            (f) =>
              !f.played &&
              f.date === d &&
              (f.homeTeamId === cur.userTeamId || f.awayTeamId === cur.userTeamId)
          );
        const hasIntlEventToday =
          Boolean(
            cur.international?.competitions.some((c) =>
              c.matches.some((m) => m.date === d)
            )
          ) ||
          d.slice(5) === '10-05' ||
          d.slice(5) === '05-28';

        const isMajorMilestone = nationalMode
          ? hasIntlEventToday ||
            Boolean(res.newJobOffer) ||
            isSeasonEndDate(d) ||
            (month === 7 && day === 1)
          : hasClubMatchNow ||
            Boolean(res.newUserOffer) ||
            Boolean(res.newJobOffer) ||
            isDeadlineDate(d) ||
            isSeasonEndDate(d) ||
            (month === 1 && day === 1) ||
            (month === 7 && day === 1);

        if (isMajorMilestone) {
          if (res.notableEvent) {
            notify(res.notableEvent, res.newUserOffer || res.newJobOffer ? 'success' : 'info');
          }
          return cur;
        }
      }
      return cur;
    });
  }, [notify]);

  const loadCareerBySlot = useCallback(
    async (slotId: string) => {
      const loaded = await loadCareerSlot(slotId);
      if (!loaded) {
        notify('No se pudo cargar esta partida.', 'error');
        return;
      }
      setCareer(ensureCareerCalendar(loaded));
      setActiveFixtureId(null);
      setActiveTab('dashboard');
      setScreen('career');
      notify(`Partida "${loaded.saveName}" cargada.`, 'success');
    },
    [notify]
  );

  const deleteCareerBySlot = useCallback(
    async (slotId: string) => {
      await deleteCareerSlot(slotId);
      await refreshSavedSlots();
      notify('Partida eliminada.', 'info');
    },
    [refreshSavedSlots, notify]
  );

  const openStandaloneEditor = useCallback(() => {
    // Always open the Standalone Editor with the clean Master DB (never a career's isolated DB)
    setCareer((prev) => ({ ...prev, database: structuredClone(masterDatabase) }));
    setScreen('editor_standalone');
  }, [masterDatabase]);

  const returnToTitle = useCallback(async () => {
    if (screen === 'career') {
      await saveCareerToDisk(career);
    } else if (screen === 'editor_standalone') {
      setMasterDatabase(structuredClone(career.database));
      await saveCustomDatabase(career.database);
    }
    await refreshSavedSlots();
    setActiveFixtureId(null);
    setScreen('title');
  }, [screen, career, refreshSavedSlots]);

  const startCareer = useCallback(
    (
      teamId: string,
      managerName: string,
      saveName: string,
      useMasterDb = true,
      options?: { careerMode?: CareerMode; managedNationalTeamId?: string | null }
    ) => {
      // Always deep-clone from the clean Master DB or Official DB — NEVER from a previous played career!
      const baseDb = useMasterDb ? structuredClone(masterDatabase) : createInitialDatabase();
      const mode: CareerMode = options?.careerMode || 'club';
      const safeTeamId = teamId || baseDb.teams[0]?.id || 't_raimon';
      const fresh = createNewCareer(baseDb, safeTeamId, managerName, saveName, {
        careerMode: mode,
        managedNationalTeamId: options?.managedNationalTeamId ?? null,
      });
      setCareer(fresh);
      setActiveFixtureId(null);
      setActiveTab('dashboard');
      setShowNewCareerModal(false);
      setScreen('career');
      saveCareerToDisk(fresh).then(() => refreshSavedSlots());
      const nt = fresh.managedNationalTeamId
        ? fresh.international?.teams.find((t) => t.id === fresh.managedNationalTeamId)
        : null;
      const clubName = fresh.database.teams.find((t) => t.id === safeTeamId)?.name;
      notify(
        mode === 'national'
          ? `¡Nueva carrera iniciada como Seleccionador de ${nt?.name || 'Selección'}!`
          : mode === 'both'
          ? `¡Nueva carrera iniciada con ${clubName} y ${nt?.name || 'Selección'}!`
          : `¡Nueva carrera iniciada con BD aislada (${clubName})!`,
        'success'
      );
    },
    [masterDatabase, notify, refreshSavedSlots]
  );

  const setManagedNationalTeam = useCallback(
    (nationalTeamId: string | null) => {
      let label: string | null = null;
      setCareer((prev) => {
        const next = structuredClone(ensureCareerCalendar(prev));
        if (!next.international) return prev;
        if (next.careerMode === 'national' && !nationalTeamId) {
          return prev; // Pure national manager must keep a selection
        }
        const nt = nationalTeamId
          ? next.international.teams.find((t) => t.id === nationalTeamId)
          : null;
        next.managedNationalTeamId = nt ? nt.id : null;
        next.international.managedNationalTeamId = nt ? nt.id : null;
        next.international.managingJapan = Boolean(nt?.isJapan);
        if (next.careerMode !== 'national') {
          next.careerMode = nt ? 'both' : 'club';
        }
        label = nt ? `Ahora diriges a ${nt.name} (${nt.country}).` : 'Has dejado el cargo de seleccionador.';
        return next;
      });
      if (label) notify(label, 'success');
    },
    [notify]
  );

  const updateTeamTactics = useCallback((teamId: string, tactics: TeamTactics) => {
    setCareer((prev) => {
      const next = structuredClone(prev);
      const t = next.database.teams.find((tm) => tm.id === teamId);
      if (t) t.tactics = { ...tactics };
      return next;
    });
  }, []);

  const updateTeamFormation = useCallback((teamId: string, formationId: string) => {
    setCareer((prev) => {
      const next = structuredClone(prev);
      const t = next.database.teams.find((tm) => tm.id === teamId);
      if (t) t.formationId = formationId;
      return next;
    });
  }, []);

  const updateTeamLineup = useCallback((teamId: string, lineup: string[], bench: string[]) => {
    setCareer((prev) => {
      const next = structuredClone(prev);
      const t = next.database.teams.find((tm) => tm.id === teamId);
      if (t) {
        t.lineup = lineup;
        t.bench = bench;
      }
      return next;
    });
  }, []);

  const autoSelectTeamLineup = useCallback(
    (teamId: string) => {
      setCareer((prev) => {
        const next = structuredClone(prev);
        const t = next.database.teams.find((tm) => tm.id === teamId);
        if (t) {
          const picked = autoPickLineup(t, next.database);
          t.lineup = picked.lineup;
          t.bench = picked.bench;
        }
        return next;
      });
      notify('Alineación óptima seleccionada automáticamente.', 'success');
    },
    [notify]
  );

  const updatePlayerNumber = useCallback(
    (playerId: string, rawNumber: number) => {
      const targetNum = clamp(Math.round(rawNumber), 1, 99);
      let swapMsg: string | null = null;
      let changed = false;

      setCareer((prev) => {
        const next = structuredClone(prev);
        const player = next.database.players.find((p) => p.id === playerId);
        if (!player || player.number === targetNum) return prev;

        const oldNum = player.number;
        const teammateWithNum = player.teamId
          ? next.database.players.find(
              (p) => p.teamId === player.teamId && p.id !== player.id && p.number === targetNum
            )
          : undefined;

        player.number = targetNum;
        changed = true;
        if (teammateWithNum) {
          teammateWithNum.number = oldNum;
          swapMsg = `Dorsal #${targetNum} asignado a ${player.name} (intercambiado con ${teammateWithNum.name} → #${oldNum}).`;
        } else {
          swapMsg = `Dorsal #${targetNum} asignado a ${player.name}.`;
        }
        return next;
      });

      if (changed && swapMsg) notify(swapMsg, 'success');
    },
    [notify]
  );

  const autoAssignTeamNumbers = useCallback(
    (teamId: string) => {
      setCareer((prev) => {
        const next = structuredClone(prev);
        const team = next.database.teams.find((t) => t.id === teamId);
        if (!team) return prev;
        const squad = next.database.players.filter((p) => p.teamId === teamId);
        const ordered: Player[] = [];
        const seen = new Set<string>();

        // Starting XI first (1..11), then bench (12..18), then reserves
        [...team.lineup, ...team.bench].forEach((pid) => {
          const pl = squad.find((p) => p.id === pid);
          if (pl && !seen.has(pl.id)) {
            ordered.push(pl);
            seen.add(pl.id);
          }
        });
        squad
          .filter((p) => !seen.has(p.id))
          .sort((a, b) => calculatePlayerOverall(b) - calculatePlayerOverall(a))
          .forEach((pl) => ordered.push(pl));

        ordered.forEach((pl, idx) => {
          pl.number = idx + 1;
        });
        return next;
      });
      notify('Dorsales 1–N reasignados automáticamente según el 11 titular.', 'success');
    },
    [notify]
  );

  const updateTeamRoles = useCallback(
    (teamId: string, roles: TeamRoles) => {
      setCareer((prev) => {
        const next = structuredClone(prev);
        const t = next.database.teams.find((tm) => tm.id === teamId);
        if (!t) return prev;
        t.roles = { ...(t.roles || {}), ...roles };
        return next;
      });
      notify('Roles del equipo actualizados.', 'success');
    },
    [notify]
  );

  const setTrainingPlan = useCallback((focus: TrainingFocus, intensity: TrainingIntensity) => {
    setCareer((prev) => ({
      ...prev,
      trainingFocus: focus,
      trainingIntensity: intensity,
    }));
  }, []);

  const setWeeklyDayTraining = useCallback(
    (day: DayOfWeekKey, focus: TrainingFocus, intensity: TrainingIntensity) => {
      setCareer((prev) => {
        const currentPlan = prev.weeklyTrainingPlan || createDefaultWeeklyTrainingPlan();
        const nextPlan: WeeklyTrainingSchedule = {
          ...currentPlan,
          [day]: { focus, intensity },
        };
        return {
          ...prev,
          trainingFocus: focus,
          trainingIntensity: intensity,
          weeklyTrainingPlan: nextPlan,
        };
      });
    },
    []
  );

  const applyWeeklyTrainingPreset = useCallback(
    (plan: WeeklyTrainingSchedule, presetName: string) => {
      setCareer((prev) => ({
        ...prev,
        weeklyTrainingPlan: structuredClone(plan),
      }));
      notify(`Plan semanal "${presetName}" aplicado.`, 'success');
    },
    [notify]
  );

  const setAutoTraining = useCallback(
    (enabled: boolean) => {
      setCareer((prev) => ({
        ...prev,
        autoTraining: enabled,
      }));
      notify(
        enabled
          ? 'Entrenamientos automatizados: el plan semanal se ejecutará día a día al avanzar.'
          : 'Modo manual activado: ejecuta cada sesión diaria cuando quieras.',
        'info'
      );
    },
    [notify]
  );

  const runWeeklyTraining = useCallback(() => {
    let executed = false;
    setCareer((prev) => {
      const curDate = prev.currentDate || CAREER_START_DATE;
      if (prev.lastTrainedDate === curDate) return prev;
      executed = true;
      return applyTrainingToCareer(prev);
    });
    if (executed) {
      notify('Sesión diaria completada. Revisa el registro de mejoras.', 'success');
    } else {
      notify('Ya completaste la sesión de entrenamiento de hoy.', 'info');
    }
  }, [notify]);

  const signPlayer = useCallback(
    (playerId: string, fee: number) => {
      setCareer((prev) => {
        const next = structuredClone(prev);
        const buyer = next.database.teams.find((t) => t.id === next.userTeamId);
        const player = next.database.players.find((p) => p.id === playerId);
        if (!buyer || !player) return prev;
        if (!next.database.rules.transferWindowOpen) {
          notify('El mercado de fichajes está cerrado en las Reglas Globales.', 'error');
          return prev;
        }
        if (!next.database.rules.allowNegativeBudget && buyer.budget < fee) {
          notify('No tienes suficiente presupuesto para este fichaje.', 'error');
          return prev;
        }

        const sellerId = player.teamId;
        if (sellerId) {
          const seller = next.database.teams.find((t) => t.id === sellerId);
          if (seller) {
            seller.budget += fee;
            seller.lineup = seller.lineup.filter((id) => id !== playerId);
            seller.bench = seller.bench.filter((id) => id !== playerId);
            const refilled = autoPickLineup(seller, next.database);
            seller.lineup = refilled.lineup;
            seller.bench = refilled.bench;
          }
        }

        buyer.budget -= fee;
        player.teamId = buyer.id;
        player.morale = clamp(player.morale + 10, 50, 100);
        if (buyer.bench.length < 7 && !buyer.lineup.includes(playerId)) {
          buyer.bench.push(playerId);
        }

        next.transferHistory.unshift({
          id: generateId('tr'),
          dateLabel: `Temp. ${next.season} · Sem. ${next.week}`,
          playerId: player.id,
          playerName: player.name,
          fromTeamId: sellerId,
          toTeamId: buyer.id,
          fee,
        });

        next.inbox.unshift({
          id: generateId('msg'),
          dateLabel: `Temp. ${next.season} · Sem. ${next.week}`,
          sender: 'Dirección Deportiva',
          subject: `¡Fichaje confirmado: ${player.name}!`,
          body: `${player.name} (${player.position}, ${player.element}) se incorpora a ${buyer.name} por ${fee.toLocaleString('es-ES')} ${next.database.rules.currencySymbol}. Ya está disponible para entrar en tu convocatoria.`,
          category: 'Fichajes',
          read: false,
        });

        return next;
      });
      notify('¡Fichaje realizado con éxito!', 'success');
    },
    [notify]
  );

  const sellOrReleasePlayer = useCallback(
    (playerId: string, fee: number) => {
      setCareer((prev) => {
        const next = structuredClone(prev);
        const seller = next.database.teams.find((t) => t.id === next.userTeamId);
        const player = next.database.players.find((p) => p.id === playerId);
        if (!seller || !player || player.teamId !== seller.id) return prev;

        const squadCount = next.database.players.filter((p) => p.teamId === seller.id).length;
        if (squadCount <= 11) {
          notify('No puedes quedarte con menos de 11 jugadores en plantilla.', 'error');
          return prev;
        }

        seller.budget += fee;
        seller.lineup = seller.lineup.filter((id) => id !== playerId);
        seller.bench = seller.bench.filter((id) => id !== playerId);
        player.teamId = null;

        const refilled = autoPickLineup(seller, next.database);
        seller.lineup = refilled.lineup;
        seller.bench = refilled.bench;

        if (next.incomingOffers) {
          next.incomingOffers.forEach((o) => {
            if (o.playerId === player.id && o.status === 'pending') {
              o.status = 'expired';
            }
          });
        }

        next.transferHistory.unshift({
          id: generateId('tr'),
          dateLabel: formatShortDate(next.currentDate || CAREER_START_DATE, next.deadlineHour),
          playerId: player.id,
          playerName: player.name,
          fromTeamId: seller.id,
          toTeamId: null,
          fee,
        });

        return next;
      });
      notify('Jugador traspasado / liberado correctamente.', 'info');
    },
    [notify]
  );

  const completeNegotiatedTransfer = useCallback(
    (
      playerId: string,
      transferFee: number,
      swapPlayerId: string | null,
      contract: ContractOffer
    ) => {
      setCareer((prev) => {
        const next = structuredClone(prev);
        const buyer = next.database.teams.find((t) => t.id === next.userTeamId);
        const player = next.database.players.find((p) => p.id === playerId);
        if (!buyer || !player) return prev;

        const winStatus = getTransferWindowStatus(
          next.currentDate || CAREER_START_DATE,
          next.deadlineHour,
          next.database.rules
        );
        if (!winStatus.isOpen) {
          notify(`Mercado cerrado. Próxima apertura: ${winStatus.nextOpenLabel}.`, 'error');
          return prev;
        }
        const totalUpfront = transferFee + contract.signingBonus;
        if (!next.database.rules.allowNegativeBudget && buyer.budget < totalUpfront) {
          notify('No tienes presupuesto suficiente para cubrir traspaso + prima de fichaje.', 'error');
          return prev;
        }

        const sellerId = player.teamId;
        const seller = sellerId ? next.database.teams.find((t) => t.id === sellerId) : null;

        if (seller) {
          seller.budget += transferFee;
          seller.lineup = seller.lineup.filter((id) => id !== playerId);
          seller.bench = seller.bench.filter((id) => id !== playerId);

          if (swapPlayerId) {
            const swapPlayer = next.database.players.find((p) => p.id === swapPlayerId);
            if (swapPlayer && swapPlayer.teamId === buyer.id) {
              buyer.lineup = buyer.lineup.filter((id) => id !== swapPlayerId);
              buyer.bench = buyer.bench.filter((id) => id !== swapPlayerId);
              swapPlayer.teamId = seller.id;
              if (seller.bench.length < 7) seller.bench.push(swapPlayer.id);
              next.transferHistory.unshift({
                id: generateId('tr'),
                dateLabel: `Temp. ${next.season} · Sem. ${next.week}`,
                playerId: swapPlayer.id,
                playerName: `${swapPlayer.name} (Intercambio)`,
                fromTeamId: buyer.id,
                toTeamId: seller.id,
                fee: 0,
              });
            }
          }

          const refilledSeller = autoPickLineup(seller, next.database);
          seller.lineup = refilledSeller.lineup;
          seller.bench = refilledSeller.bench;
        }

        buyer.budget -= totalUpfront;
        player.teamId = buyer.id;
        player.loan = null;
        player.lastTransferWindowKey = getTransferWindowKey(next.currentDate || CAREER_START_DATE);
        player.lastTransferSeasonYear = getSeasonStartYearFromDate(next.currentDate || CAREER_START_DATE);
        player.wage = contract.wage;
        player.contractYears = contract.contractYears;
        player.squadRole = contract.squadRole;
        player.releaseClause = contract.releaseClause;
        player.signingBonus = contract.signingBonus;
        player.morale = clamp(player.morale + 14, 65, 100);

        if (buyer.lineup.length < 11) {
          const refilledBuyer = autoPickLineup(buyer, next.database);
          buyer.lineup = refilledBuyer.lineup;
          buyer.bench = refilledBuyer.bench;
        } else if (buyer.bench.length < 7 && !buyer.lineup.includes(playerId)) {
          buyer.bench.push(playerId);
        }

        const sym = next.database.rules.currencySymbol;
        next.transferHistory.unshift({
          id: generateId('tr'),
          dateLabel: `Temp. ${next.season} · Sem. ${next.week}`,
          playerId: player.id,
          playerName: player.name,
          fromTeamId: sellerId,
          toTeamId: buyer.id,
          fee: transferFee,
        });

        next.inbox.unshift({
          id: generateId('msg'),
          dateLabel: `Temp. ${next.season} · Sem. ${next.week}`,
          sender: 'Dirección Deportiva',
          subject: `✍️ ¡Fichaje cerrado: ${player.name} (${contract.contractYears} temp.)!`,
          body: `${player.name} firma con ${buyer.name} tras completar las negociaciones${
            seller ? ` con ${seller.name} (${transferFee.toLocaleString('es-ES')} ${sym})` : ' como Agente Libre'
          }. Contrato: ${contract.wage.toLocaleString('es-ES')} ${sym}/sem · ${contract.contractYears} temporadas · Rol: ${contract.squadRole} · Cláusula: ${contract.releaseClause.toLocaleString('es-ES')} ${sym}.`,
          category: 'Fichajes',
          read: false,
        });

        next.pendingPressConferences = [
          createSigningPressConference(next, player, false),
          ...(next.pendingPressConferences || []),
        ].slice(0, 4);

        return next;
      });
      notify('¡Fichaje y contrato firmados oficialmente!', 'success');
    },
    [notify]
  );

  const renewPlayerContract = useCallback(
    (playerId: string, contract: ContractOffer) => {
      setCareer((prev) => {
        const next = structuredClone(prev);
        const club = next.database.teams.find((t) => t.id === next.userTeamId);
        const player = next.database.players.find((p) => p.id === playerId);
        if (!club || !player || player.teamId !== club.id) return prev;

        if (!next.database.rules.allowNegativeBudget && club.budget < contract.signingBonus) {
          notify('Presupuesto insuficiente para pagar la prima de renovación.', 'error');
          return prev;
        }

        club.budget -= contract.signingBonus;
        player.wage = contract.wage;
        player.contractYears = contract.contractYears;
        player.squadRole = contract.squadRole;
        player.releaseClause = contract.releaseClause;
        player.signingBonus = contract.signingBonus;
        player.morale = clamp(player.morale + 12, 50, 100);

        const sym = next.database.rules.currencySymbol;
        next.inbox.unshift({
          id: generateId('msg'),
          dateLabel: `Temp. ${next.season} · Sem. ${next.week}`,
          sender: 'Dirección Deportiva',
          subject: `✍️ Renovación oficial: ${player.name}`,
          body: `${player.name} renueva con ${club.name} por ${contract.contractYears} temporadas (${contract.wage.toLocaleString('es-ES')} ${sym}/sem, rol ${contract.squadRole}, cláusula ${contract.releaseClause.toLocaleString('es-ES')} ${sym}).`,
          category: 'Fichajes',
          read: false,
        });

        return next;
      });
      notify('¡Contrato renovado con éxito!', 'success');
    },
    [notify]
  );

  const terminatePlayerContract = useCallback(
    (playerId: string): boolean => {
      let ok = false;
      let errMsg: string | null = null;
      let successMsg: string | null = null;

      setCareer((prev) => {
        const next = structuredClone(prev);
        const club = next.database.teams.find((t) => t.id === next.userTeamId);
        const player = next.database.players.find((p) => p.id === playerId);
        if (!club || !player || player.teamId !== club.id) return prev;

        if (player.loan) {
          errMsg = 'No puedes rescindir un jugador cedido. Usa "Terminar Cesión" en Contratos.';
          return prev;
        }

        const squadPlayers = next.database.players.filter((p) => p.teamId === club.id);
        if (squadPlayers.length <= 11) {
          errMsg = 'No puedes rescindir: el club necesita al menos 11 jugadores en plantilla.';
          return prev;
        }

        const penalty = calculateTerminationPenalty(player);
        const sym = next.database.rules.currencySymbol;

        if (!next.database.rules.allowNegativeBudget && club.budget < penalty.severanceFee) {
          errMsg = `Presupuesto insuficiente para pagar la indemnización de ${penalty.severanceFee.toLocaleString('es-ES')} ${sym}.`;
          return prev;
        }

        // Apply financial, reputation, and locker-room morale penalties
        club.budget -= penalty.severanceFee;
        if (penalty.reputationPenalty > 0) {
          club.reputation = clamp(club.reputation - penalty.reputationPenalty, 10, 100);
        }

        club.lineup = club.lineup.filter((id) => id !== playerId);
        club.bench = club.bench.filter((id) => id !== playerId);

        // Release player to Free Agents
        player.teamId = null;
        player.loan = null;
        player.contractYears = 0;
        player.releaseClause = undefined;
        player.squadRole = undefined;
        player.morale = clamp(player.morale - 20, 20, 100);

        // Locker-room morale impact on remaining teammates
        next.database.players.forEach((p) => {
          if (p.teamId === club.id) {
            p.morale = clamp(p.morale - penalty.squadMoralePenalty, 15, 100);
          }
        });

        const refilled = autoPickLineup(club, next.database);
        club.lineup = refilled.lineup;
        club.bench = refilled.bench;

        // Expire any pending offers for this player
        if (next.incomingOffers) {
          next.incomingOffers.forEach((o) => {
            if (o.playerId === player.id && o.status === 'pending') {
              o.status = 'expired';
            }
          });
        }

        const dateLabel = formatShortDate(next.currentDate || CAREER_START_DATE, next.deadlineHour);
        next.transferHistory.unshift({
          id: generateId('tr'),
          dateLabel,
          playerId: player.id,
          playerName: `${player.name} (Rescisión)`,
          fromTeamId: club.id,
          toTeamId: null,
          fee: penalty.severanceFee,
        });

        next.inbox.unshift({
          id: generateId('msg'),
          dateLabel,
          sender: 'Dirección Deportiva',
          subject: `⚖️ Rescisión oficial: ${player.name} (-${penalty.severanceFee.toLocaleString('es-ES')} ${sym})`,
          body: `${club.name} ha rescindido unilateralmente el contrato de ${player.name} (${penalty.role}, ${penalty.yearsRemaining} ${
            penalty.yearsRemaining === 1 ? 'año restante' : 'años restantes'
          }). Penalizaciones aplicadas: indemnización de ${penalty.severanceFee.toLocaleString('es-ES')} ${sym}, moral del vestuario -${
            penalty.squadMoralePenalty
          }%${penalty.reputationPenalty > 0 ? ` y reputación del club -${penalty.reputationPenalty}` : ''}. El jugador pasa a ser Agente Libre.`,
          category: 'Fichajes',
          read: false,
        });

        ok = true;
        successMsg = `Contrato de ${player.name} rescindido (-${penalty.severanceFee.toLocaleString('es-ES')} ${sym}, moral -${penalty.squadMoralePenalty}%).`;
        return next;
      });

      if (errMsg) notify(errMsg, 'error');
      else if (successMsg) notify(successMsg, 'info');
      return ok;
    },
    [notify]
  );

  const completeNegotiatedSale = useCallback(
    (playerId: string, buyerTeamId: string | null, fee: number) => {
      setCareer((prev) => {
        const next = structuredClone(prev);
        const seller = next.database.teams.find((t) => t.id === next.userTeamId);
        const player = next.database.players.find((p) => p.id === playerId);
        if (!seller || !player || player.teamId !== seller.id) return prev;

        const squadCount = next.database.players.filter((p) => p.teamId === seller.id).length;
        if (squadCount <= 11) {
          notify('No puedes quedarte con menos de 11 jugadores en plantilla.', 'error');
          return prev;
        }

        seller.budget += fee;
        seller.lineup = seller.lineup.filter((id) => id !== playerId);
        seller.bench = seller.bench.filter((id) => id !== playerId);

        const buyer = buyerTeamId ? next.database.teams.find((t) => t.id === buyerTeamId) : null;
        if (buyer) {
          buyer.budget = Math.max(0, buyer.budget - fee);
          player.teamId = buyer.id;
          player.loan = null;
          player.lastTransferWindowKey = getTransferWindowKey(next.currentDate || CAREER_START_DATE);
          player.lastTransferSeasonYear = getSeasonStartYearFromDate(next.currentDate || CAREER_START_DATE);
          player.contractYears = 3;
          player.releaseClause = Math.round(player.value * 1.65);
          if (buyer.bench.length < 7) buyer.bench.push(player.id);
        } else {
          player.teamId = null;
          player.contractYears = 0;
          player.releaseClause = undefined;
          player.squadRole = undefined;
        }

        const refilled = autoPickLineup(seller, next.database);
        seller.lineup = refilled.lineup;
        seller.bench = refilled.bench;

        if (next.incomingOffers) {
          next.incomingOffers.forEach((o) => {
            if (o.playerId === player.id && o.status === 'pending') {
              o.status = buyer && o.buyerTeamId === buyer.id ? 'accepted' : 'expired';
            }
          });
        }

        const saleDateLabel = formatShortDate(next.currentDate || CAREER_START_DATE, next.deadlineHour);
        next.transferHistory.unshift({
          id: generateId('tr'),
          dateLabel: saleDateLabel,
          playerId: player.id,
          playerName: player.name,
          fromTeamId: seller.id,
          toTeamId: buyer ? buyer.id : null,
          fee,
        });

        const sym = next.database.rules.currencySymbol;
        next.inbox.unshift({
          id: generateId('msg'),
          dateLabel: saleDateLabel,
          sender: 'Dirección Deportiva',
          subject: buyer ? `Venta cerrada: ${player.name} → ${buyer.name}` : `Rescisión: ${player.name}`,
          body: buyer
            ? `${player.name} ha sido traspasado a ${buyer.name} por ${fee.toLocaleString('es-ES')} ${sym}.`
            : `${player.name} ha rescindido su contrato con ${seller.name} y pasa a ser Agente Libre.`,
          category: 'Fichajes',
          read: false,
        });

        return next;
      });
      notify('Operación de salida completada.', 'success');
    },
    [notify]
  );

  const completeLoanIn = useCallback(
    (playerId: string, offer: LoanOffer) => {
      setCareer((prev) => {
        const next = structuredClone(prev);
        const curDate = next.currentDate || CAREER_START_DATE;
        const winStatus = getTransferWindowStatus(curDate, next.deadlineHour, next.database.rules);
        if (!winStatus.isOpen) {
          notify(`Mercado cerrado. Próxima apertura: ${winStatus.nextOpenLabel}.`, 'error');
          return prev;
        }
        const borrower = next.database.teams.find((t) => t.id === next.userTeamId);
        const player = next.database.players.find((p) => p.id === playerId);
        if (!borrower || !player || !player.teamId || player.loan) return prev;

        if (!next.database.rules.allowNegativeBudget && borrower.budget < offer.loanFee) {
          notify('Presupuesto insuficiente para pagar la cuota de cesión.', 'error');
          return prev;
        }

        const parent = next.database.teams.find((t) => t.id === player.teamId);
        if (!parent) return prev;

        borrower.budget -= offer.loanFee;
        parent.budget += offer.loanFee;

        parent.lineup = parent.lineup.filter((id) => id !== player.id);
        parent.bench = parent.bench.filter((id) => id !== player.id);
        const refilledParent = autoPickLineup(parent, next.database);
        parent.lineup = refilledParent.lineup;
        parent.bench = refilledParent.bench;

        const seasonEndYear = getSeasonStartYearFromDate(curDate) + 1;
        const endDate = toIsoDate(seasonEndYear, 6, 30);

        player.teamId = borrower.id;
        player.lastTransferWindowKey = getTransferWindowKey(curDate);
        player.lastTransferSeasonYear = getSeasonStartYearFromDate(curDate);
        player.loan = {
          fromTeamId: parent.id,
          toTeamId: borrower.id,
          endDate,
          wageSharePercent: offer.wageSharePercent,
          loanFee: offer.loanFee,
          optionToBuy: offer.optionToBuy ?? undefined,
          startOvr: calculatePlayerOverall(player),
        };
        player.morale = clamp(player.morale + 10, 60, 100);

        if (borrower.bench.length < 7 && !borrower.lineup.includes(player.id)) {
          borrower.bench.push(player.id);
        }

        const dateLabel = formatShortDate(curDate, next.deadlineHour);
        const sym = next.database.rules.currencySymbol;
        next.transferHistory.unshift({
          id: generateId('tr'),
          dateLabel,
          playerId: player.id,
          playerName: player.name,
          fromTeamId: parent.id,
          toTeamId: borrower.id,
          fee: offer.loanFee,
          isLoan: true,
        });

        next.inbox.unshift({
          id: generateId('msg'),
          dateLabel,
          sender: 'Dirección Deportiva',
          subject: `🔄 ¡Cesión cerrada: ${player.name} llega hasta el 30 de Junio!`,
          body: `${player.name} llega cedido desde ${parent.name} por una cuota de ${offer.loanFee.toLocaleString('es-ES')} ${sym} (cubres el ${offer.wageSharePercent}% del salario)${
            offer.optionToBuy ? ` con opción de compra de ${offer.optionToBuy.toLocaleString('es-ES')} ${sym}` : ''
          }.`,
          category: 'Fichajes',
          read: false,
        });

        next.pendingPressConferences = [
          createSigningPressConference(next, player, true),
          ...(next.pendingPressConferences || []),
        ].slice(0, 4);

        return next;
      });
      notify('¡Cesión firmada oficialmente!', 'success');
    },
    [notify]
  );

  const completeLoanOut = useCallback(
    (
      playerId: string,
      toTeamId: string,
      loanFee: number,
      wageSharePercent: number,
      optionToBuy?: number
    ) => {
      setCareer((prev) => {
        const next = structuredClone(prev);
        const curDate = next.currentDate || CAREER_START_DATE;
        const parent = next.database.teams.find((t) => t.id === next.userTeamId);
        const borrower = next.database.teams.find((t) => t.id === toTeamId);
        const player = next.database.players.find((p) => p.id === playerId);
        if (!parent || !borrower || !player || player.teamId !== parent.id || player.loan) return prev;

        const squadCount = next.database.players.filter((p) => p.teamId === parent.id).length;
        if (squadCount <= 11) {
          notify('No puedes quedarte con menos de 11 jugadores en plantilla.', 'error');
          return prev;
        }

        parent.budget += loanFee;
        borrower.budget = Math.max(0, borrower.budget - loanFee);

        parent.lineup = parent.lineup.filter((id) => id !== player.id);
        parent.bench = parent.bench.filter((id) => id !== player.id);
        const refilledParent = autoPickLineup(parent, next.database);
        parent.lineup = refilledParent.lineup;
        parent.bench = refilledParent.bench;

        const seasonEndYear = getSeasonStartYearFromDate(curDate) + 1;
        const endDate = toIsoDate(seasonEndYear, 6, 30);

        player.teamId = borrower.id;
        player.lastTransferWindowKey = getTransferWindowKey(curDate);
        player.lastTransferSeasonYear = getSeasonStartYearFromDate(curDate);
        player.loan = {
          fromTeamId: parent.id,
          toTeamId: borrower.id,
          endDate,
          wageSharePercent,
          loanFee,
          optionToBuy,
          startOvr: calculatePlayerOverall(player),
        };

        const refilledBorrower = autoPickLineup(borrower, next.database);
        borrower.lineup = refilledBorrower.lineup;
        borrower.bench = refilledBorrower.bench;

        if (next.incomingOffers) {
          next.incomingOffers.forEach((o) => {
            if (o.playerId === player.id && o.status === 'pending') {
              o.status = o.buyerTeamId === borrower.id ? 'accepted' : 'expired';
            }
          });
        }

        const dateLabel = formatShortDate(curDate, next.deadlineHour);
        const sym = next.database.rules.currencySymbol;
        next.transferHistory.unshift({
          id: generateId('tr'),
          dateLabel,
          playerId: player.id,
          playerName: player.name,
          fromTeamId: parent.id,
          toTeamId: borrower.id,
          fee: loanFee,
          isLoan: true,
        });

        next.inbox.unshift({
          id: generateId('msg'),
          dateLabel,
          sender: 'Dirección Deportiva',
          subject: `🔄 Cesión acordada: ${player.name} → ${borrower.name}`,
          body: `${player.name} jugará cedido en ${borrower.name} hasta el 30 de junio (${loanFee.toLocaleString('es-ES')} ${sym} de cuota · ${wageSharePercent}% salario cubierto).`,
          category: 'Fichajes',
          read: false,
        });

        return next;
      });
      notify('Jugador cedido correctamente.', 'success');
    },
    [notify]
  );

  const exerciseLoanBuyOption = useCallback(
    (playerId: string) => {
      setCareer((prev) => {
        const next = structuredClone(prev);
        const curDate = next.currentDate || CAREER_START_DATE;
        const buyer = next.database.teams.find((t) => t.id === next.userTeamId);
        const player = next.database.players.find((p) => p.id === playerId);
        if (!buyer || !player || !player.loan || player.loan.toTeamId !== buyer.id || !player.loan.optionToBuy) {
          return prev;
        }

        const buyPrice = player.loan.optionToBuy;
        if (!next.database.rules.allowNegativeBudget && buyer.budget < buyPrice) {
          notify('Presupuesto insuficiente para ejecutar la opción de compra.', 'error');
          return prev;
        }

        const parent = next.database.teams.find((t) => t.id === player.loan?.fromTeamId);
        buyer.budget -= buyPrice;
        if (parent) parent.budget += buyPrice;

        player.loan = null;
        player.contractYears = 3;
        player.releaseClause = Math.round(player.value * 1.65);
        player.morale = clamp(player.morale + 12, 65, 100);

        const dateLabel = formatShortDate(curDate, next.deadlineHour);
        const sym = next.database.rules.currencySymbol;
        next.transferHistory.unshift({
          id: generateId('tr'),
          dateLabel,
          playerId: player.id,
          playerName: `${player.name} (Opción de Compra)`,
          fromTeamId: parent?.id || null,
          toTeamId: buyer.id,
          fee: buyPrice,
        });

        next.inbox.unshift({
          id: generateId('msg'),
          dateLabel,
          sender: 'Dirección Deportiva',
          subject: `✍️ ¡Opción de compra ejecutada por ${player.name}!`,
          body: `${buyer.name} ejerce la opción de compra de ${buyPrice.toLocaleString('es-ES')} ${sym} y ficha en propiedad a ${player.name} por 3 temporadas.`,
          category: 'Fichajes',
          read: false,
        });

        return next;
      });
      notify('¡Opción de compra ejecutada! El jugador ya es tuyo en propiedad.', 'success');
    },
    [notify]
  );

  const terminateLoan = useCallback(
    (playerId: string) => {
      setCareer((prev) => {
        const next = structuredClone(prev);
        const player = next.database.players.find((p) => p.id === playerId);
        if (!player || !player.loan) return prev;

        const parent = next.database.teams.find((t) => t.id === player.loan?.fromTeamId);
        const borrower = next.database.teams.find((t) => t.id === player.loan?.toTeamId);
        if (!parent || !borrower) return prev;

        // If user is returning a loaned-in player, ensure user still has >=11 players
        if (borrower.id === next.userTeamId) {
          const count = next.database.players.filter((p) => p.teamId === borrower.id).length;
          if (count <= 11) {
            notify('No puedes devolver la cesión si te quedas con menos de 11 jugadores.', 'error');
            return prev;
          }
        }

        borrower.lineup = borrower.lineup.filter((id) => id !== player.id);
        borrower.bench = borrower.bench.filter((id) => id !== player.id);
        const refilledBorrower = autoPickLineup(borrower, next.database);
        borrower.lineup = refilledBorrower.lineup;
        borrower.bench = refilledBorrower.bench;

        player.teamId = parent.id;
        player.loan = null;
        if (parent.bench.length < 7 && !parent.lineup.includes(player.id)) {
          parent.bench.push(player.id);
        }

        return next;
      });
      notify('Cesión finalizada: el jugador ha regresado a su club de origen.', 'info');
    },
    [notify]
  );

  // =================== SCOUTING ACTIONS ===================
  const hireScout = useCallback(
    (scoutId: string) => {
      setCareer((prev) => {
        const next = structuredClone(ensureCareerCalendar(prev));
        const club = next.database.teams.find((t) => t.id === next.userTeamId);
        const scout = (next.database.scouts || []).find((s) => s.id === scoutId);
        if (!club || !scout || scout.teamId === club.id) return prev;

        if (!next.database.rules.allowNegativeBudget && club.budget < scout.signingFee) {
          notify('Presupuesto insuficiente para contratar a este ojeador.', 'error');
          return prev;
        }

        club.budget -= scout.signingFee;
        scout.teamId = club.id;

        next.inbox.unshift({
          id: generateId('msg'),
          dateLabel: formatShortDate(next.currentDate || CAREER_START_DATE, next.deadlineHour),
          sender: 'Dirección Deportiva',
          subject: `🔍 Nuevo ojeador contratado: ${scout.name}`,
          body: `${scout.name} (Especialidad: ${scout.specialty}) se une a tu red de ojeadores por ${scout.signingFee.toLocaleString('es-ES')} ${next.database.rules.currencySymbol}. Ya puedes asignarle jugadores para descubrir sus atributos reales.`,
          category: 'Directiva',
          read: false,
        });
        return next;
      });
      notify('¡Ojeador contratado con éxito!', 'success');
    },
    [notify]
  );

  const fireScout = useCallback(
    (scoutId: string) => {
      setCareer((prev) => {
        const next = structuredClone(ensureCareerCalendar(prev));
        const scout = (next.database.scouts || []).find((s) => s.id === scoutId);
        if (!scout) return prev;
        scout.teamId = null;
        next.activeScouting = (next.activeScouting || []).filter((a) => a.scoutId !== scoutId);
        return next;
      });
      notify('Ojeador dado de baja del club.', 'info');
    },
    [notify]
  );

  const assignScoutToPlayer = useCallback(
    (scoutId: string, playerId: string, mode: 'rapido' | 'completo') => {
      setCareer((prev) => {
        const next = structuredClone(ensureCareerCalendar(prev));
        const scout = (next.database.scouts || []).find(
          (s) => s.id === scoutId && s.teamId === next.userTeamId
        );
        const player = next.database.players.find((p) => p.id === playerId);
        if (!scout || !player) return prev;

        const busy = (next.activeScouting || []).some((a) => a.scoutId === scoutId);
        if (busy) {
          notify(`${scout.name} ya está trabajando en otro informe.`, 'error');
          return prev;
        }
        const alreadyTarget = (next.activeScouting || []).some((a) => a.playerId === playerId);
        if (alreadyTarget) {
          notify(`${player.name} ya está siendo ojeado actualmente.`, 'info');
          return prev;
        }

        const curDate = next.currentDate || CAREER_START_DATE;
        const days = getScoutDaysRequired(scout, mode);
        const finishDate = addDays(curDate, days);

        next.activeScouting = [
          ...(next.activeScouting || []),
          {
            id: generateId('sc_asg'),
            scoutId: scout.id,
            playerId: player.id,
            startedDate: curDate,
            finishDate,
            mode,
          },
        ];
        notify(
          `${scout.name} enviado a ojear a ${player.name} (${days} días, entrega ${formatShortDate(finishDate)}).`,
          'success'
        );
        return next;
      });
    },
    [notify]
  );

  const quickScoutPlayer = useCallback(
    (playerId: string, mode: 'rapido' | 'completo' = 'completo') => {
      const normalized = ensureCareerCalendar(career);
      const hired = (normalized.database.scouts || []).filter((s) => s.teamId === normalized.userTeamId);
      if (hired.length === 0) {
        notify('Primero debes contratar al menos un ojeador en la pestaña Ojeo.', 'error');
        setActiveTab('scouting');
        return;
      }
      const busyIds = new Set((normalized.activeScouting || []).map((a) => a.scoutId));
      const freeScout = hired
        .filter((s) => !busyIds.has(s.id))
        .sort(
          (a, b) =>
            b.stats.judgingAbility + b.stats.judgingPotential - (a.stats.judgingAbility + a.stats.judgingPotential)
        )[0];

      if (!freeScout) {
        notify('Todos tus ojeadores están ocupados ahora mismo. Contrata más o espera a que terminen.', 'error');
        return;
      }
      assignScoutToPlayer(freeScout.id, playerId, mode);
    },
    [career, assignScoutToPlayer, notify]
  );

  const cancelScoutingAssignment = useCallback(
    (assignmentId: string) => {
      setCareer((prev) => {
        const next = structuredClone(prev);
        next.activeScouting = (next.activeScouting || []).filter((a) => a.id !== assignmentId);
        return next;
      });
      notify('Misión de ojeo cancelada.', 'info');
    },
    [notify]
  );

  const markInboxRead = useCallback((msgId: string) => {
    setCareer((prev) => ({
      ...prev,
      inbox: prev.inbox.map((m) => (m.id === msgId ? { ...m, read: true } : m)),
    }));
  }, []);

  const finalizeMatchDay = (next: CareerState, matchDate?: string, playedRound?: number) => {
    const sameDayUnplayed = next.fixtures.filter(
      (f) => !f.played && (matchDate ? f.date === matchDate : !f.isFriendly && f.round === playedRound)
    );
    for (const fix of sameDayUnplayed) {
      applyFixtureQuickSim(next, fix);
    }

    const remainingUnplayed = next.fixtures.filter((f) => !f.played && !f.isFriendly && !f.isCup);
    if (remainingUnplayed.length > 0) {
      next.currentRound = Math.min(...remainingUnplayed.map((f) => f.round));
    }
    advanceDomesticCupsInPlace(next);
  };

  const commitLiveMatchResult = useCallback(
    (liveState: LiveMatchState) => {
      setCareer((prev) => {
        const next = structuredClone(ensureCareerCalendar(prev));
        const fixture = next.fixtures.find((f) => f.id === liveState.fixtureId);
        if (!fixture || fixture.played) return prev;

        fixture.played = true;
        fixture.homeGoals = liveState.homeGoals;
        fixture.awayGoals = liveState.awayGoals;
        fixture.events = [...liveState.events].reverse();
        if (fixture.isCup) {
          ensureCupPenaltyTiebreaker(fixture, next.database);
        }

        const infirmaryEff = getInfirmaryEffects(next.facilities?.infirmaryLevel || 1);
        const isFriendly = Boolean(fixture.isFriendly);

        Object.values(liveState.players).forEach((lp) => {
          const pl = next.database.players.find((p) => p.id === lp.playerId);
          if (!pl) return;
          if (!isFriendly) {
            pl.seasonStats.matches += 1;
            pl.seasonStats.goals += lp.goals;
            pl.seasonStats.assists += lp.assists;
            pl.seasonStats.saves += lp.saves;
            pl.seasonStats.hissatsuUsed += lp.hissatsuUsed;
            pl.seasonStats.ratingSum += lp.rating;
          }
          const usedPct = 1 - lp.pe / Math.max(1, lp.maxPe);
          const rawDrop = usedPct * (isFriendly ? 16 : 24);
          const effDrop =
            pl.teamId === next.userTeamId
              ? rawDrop * infirmaryEff.matchFatigueMultiplier
              : rawDrop;
          pl.fitness = clamp(Math.round(pl.fitness - effDrop), 30, 100);

          const isHome = lp.teamId === liveState.homeTeamId;
          const won = isHome
            ? liveState.homeGoals > liveState.awayGoals
            : liveState.awayGoals > liveState.homeGoals;
          const lost = isHome
            ? liveState.homeGoals < liveState.awayGoals
            : liveState.awayGoals < liveState.homeGoals;
          const talkMoraleAdj =
            pl.teamId === next.userTeamId && lp.talkBoost
              ? lp.talkBoost >= 0.08
                ? 3
                : lp.talkBoost <= -0.04
                ? -2
                : 1
              : 0;
          pl.morale = clamp(
            pl.morale +
              talkMoraleAdj +
              (isFriendly ? (won ? 4 : lost ? -1 : 2) : won ? 6 : lost ? -5 : 1),
            15,
            100
          );
        });

        const homeTeam = next.database.teams.find((t) => t.id === fixture.homeTeamId);
        const awayTeam = next.database.teams.find((t) => t.id === fixture.awayTeamId);
        const dateLabel = formatShortDate(next.currentDate || CAREER_START_DATE, next.deadlineHour);
        const matchdayMoney = applyHomeMatchdayRevenueInPlace(
          next,
          fixture.homeTeamId,
          fixture.awayTeamId
        );
        const sym = next.database.rules.currencySymbol;
        const gateText = matchdayMoney
          ? ` Asistencia: ${matchdayMoney.attendance.toLocaleString('es-ES')} espectadores (${matchdayMoney.occupancyPct}% aforo) · Taquilla neta: +${matchdayMoney.netRevenue.toLocaleString('es-ES')} ${sym}.`
          : '';

        next.inbox.unshift({
          id: generateId('msg'),
          dateLabel,
          sender: isFriendly
            ? 'Crónica de Amistoso'
            : fixture.isCup
            ? `Crónica de Copa (${fixture.cupStage || 'Eliminatoria'})`
            : 'Crónica del Partido',
          subject: isFriendly
            ? `🤝 Amistoso: ${homeTeam?.shortName} ${fixture.homeGoals} - ${fixture.awayGoals} ${awayTeam?.shortName}`
            : fixture.isCup
            ? `🏆 Copa (${fixture.cupStage}): ${homeTeam?.shortName} ${fixture.homeGoals} - ${fixture.awayGoals} ${awayTeam?.shortName}${
                typeof fixture.homePenalties === 'number'
                  ? ` (Pen. ${fixture.homePenalties}-${fixture.awayPenalties})`
                  : ''
              }`
            : `Resultado: ${homeTeam?.shortName} ${fixture.homeGoals} - ${fixture.awayGoals} ${awayTeam?.shortName}`,
          body: `${
            isFriendly
              ? 'Partido amistoso'
              : fixture.isCup
              ? `Eliminatoria de Copa (${fixture.cupStage})`
              : 'Partido oficial'
          } disputado en ${homeTeam?.stadium}. Supertécnicas usadas: ${liveState.homeStats.hissatsuUsed} (${homeTeam?.shortName}) vs ${liveState.awayStats.hissatsuUsed} (${awayTeam?.shortName}). Tiros: ${liveState.homeStats.shots} - ${liveState.awayStats.shots}.${gateText}`,
          category: 'Partido',
          read: false,
        });

        finalizeMatchDay(next, fixture.date, fixture.round);
        let jobEvent: ReturnType<typeof evaluateBoardJobSecurityInPlace> = { event: 'none' };
        if (!isFriendly) {
          applyMatchResultToBoardConfidence(
            next,
            fixture.homeTeamId,
            fixture.awayTeamId,
            fixture.homeGoals,
            fixture.awayGoals
          );
          jobEvent = evaluateBoardJobSecurityInPlace(next, 'match');
        }

        // Queue Post-Match Press Conference with top-rated user player as standout (unless just sacked)
        if (!next.board?.sacked) {
          const topUserLp = Object.values(liveState.players)
            .filter((lp) => lp.teamId === next.userTeamId)
            .sort((a, b) => b.rating - a.rating)[0];
          next.pendingPressConferences = [
            createPostMatchPressConference(next, fixture, topUserLp?.playerId),
            ...(next.pendingPressConferences || []).filter(
              (p) => !(p.type === 'prepartido' && p.fixtureId === fixture.id)
            ),
          ].slice(0, 4);
        }

        if (jobEvent.event === 'ultimatum_issued' && jobEvent.detail) {
          setTimeout(() => {
            openAlertDialog({
              title: jobEvent.headline || '🚨 Ultimátum de la Directiva',
              message: jobEvent.detail!,
              variant: 'danger',
              confirmLabel: 'Entendido',
            });
          }, 120);
        } else if (jobEvent.event === 'ultimatum_lifted' && jobEvent.headline) {
          setTimeout(() => notify(jobEvent.headline!, 'success'), 120);
        }

        return next;
      });
      setActiveFixtureId(null);
      setActiveTab('dashboard');
      notify('Resultado registrado. Puedes seguir avanzando el calendario.', 'success');
    },
    [notify, openAlertDialog]
  );

  const quickSimulateCurrentRound = useCallback(() => {
    setCareer((prev) => {
      const next = structuredClone(ensureCareerCalendar(prev));
      const curDate = next.currentDate || CAREER_START_DATE;
      const userFixToday = next.fixtures.find(
        (f) =>
          !f.played &&
          f.date === curDate &&
          (f.homeTeamId === next.userTeamId || f.awayTeamId === next.userTeamId)
      );
      const targetFix =
        userFixToday ||
        next.fixtures
          .filter((f) => !f.played && (f.homeTeamId === next.userTeamId || f.awayTeamId === next.userTeamId))
          .sort((a, b) => (a.date || '').localeCompare(b.date || ''))[0];
      if (!targetFix) return prev;

      if (targetFix.date && targetFix.date > curDate) {
        next.currentDate = targetFix.date;
        next.deadlineHour = null;
      }

      finalizeMatchDay(next, targetFix.date, targetFix.round);
      let jobEvent: ReturnType<typeof evaluateBoardJobSecurityInPlace> = { event: 'none' };
      if (!targetFix.isFriendly) {
        applyMatchResultToBoardConfidence(
          next,
          targetFix.homeTeamId,
          targetFix.awayTeamId,
          targetFix.homeGoals,
          targetFix.awayGoals
        );
        jobEvent = evaluateBoardJobSecurityInPlace(next, 'match');
      }

      const home = next.database.teams.find((t) => t.id === targetFix.homeTeamId);
      const away = next.database.teams.find((t) => t.id === targetFix.awayTeamId);
      const matchdayMoney = applyHomeMatchdayRevenueInPlace(
        next,
        targetFix.homeTeamId,
        targetFix.awayTeamId
      );
      const sym = next.database.rules.currencySymbol;
      const gateText = matchdayMoney
        ? ` Asistencia en ${home?.stadium}: ${matchdayMoney.attendance.toLocaleString('es-ES')} (${matchdayMoney.occupancyPct}%) · Taquilla neta: +${matchdayMoney.netRevenue.toLocaleString('es-ES')} ${sym}.`
        : '';
      next.inbox.unshift({
        id: generateId('msg'),
        dateLabel: formatShortDate(next.currentDate || CAREER_START_DATE),
        sender: 'Simulación Rápida',
        subject: targetFix.isFriendly
          ? `🤝 Amistoso: ${home?.shortName} ${targetFix.homeGoals} - ${targetFix.awayGoals} ${away?.shortName}`
          : targetFix.isCup
          ? `🏆 Copa (${targetFix.cupStage}): ${home?.shortName} ${targetFix.homeGoals} - ${targetFix.awayGoals} ${away?.shortName}${
              typeof targetFix.homePenalties === 'number'
                ? ` (Pen. ${targetFix.homePenalties}-${targetFix.awayPenalties})`
                : ''
            }`
          : `Jornada ${targetFix.round}: ${home?.shortName} ${targetFix.homeGoals} - ${targetFix.awayGoals} ${away?.shortName}`,
        body: targetFix.isFriendly
          ? `Tu equipo disputó el partido amistoso con resultado final ${home?.name} ${targetFix.homeGoals} - ${targetFix.awayGoals} ${away?.name}.${gateText}`
          : targetFix.isCup
          ? `Eliminatoria de Copa (${targetFix.cupStage}) finalizada: ${home?.name} ${targetFix.homeGoals} - ${targetFix.awayGoals} ${away?.name}.${gateText}`
          : `Tu equipo disputó la jornada ${targetFix.round} con resultado final ${home?.name} ${targetFix.homeGoals} - ${targetFix.awayGoals} ${away?.name}.${gateText}`,
        category: 'Partido',
        read: false,
      });

      if (!next.board?.sacked) {
        const scorerEvent = targetFix.events.find(
          (e) => e.type === 'goal' && e.teamId === next.userTeamId && e.playerId
        );
        next.pendingPressConferences = [
          createPostMatchPressConference(next, targetFix, scorerEvent?.playerId),
          ...(next.pendingPressConferences || []).filter(
            (p) => !(p.type === 'prepartido' && p.fixtureId === targetFix.id)
          ),
        ].slice(0, 4);
      }

      if (jobEvent.event === 'ultimatum_issued' && jobEvent.detail) {
        setTimeout(() => {
          openAlertDialog({
            title: jobEvent.headline || '🚨 Ultimátum de la Directiva',
            message: jobEvent.detail!,
            variant: 'danger',
            confirmLabel: 'Entendido',
          });
        }, 120);
      } else if (jobEvent.event === 'ultimatum_lifted' && jobEvent.headline) {
        setTimeout(() => notify(jobEvent.headline!, 'success'), 120);
      }

      return next;
    });
    notify('Partido simulado.', 'success');
  }, [notify, openAlertDialog]);

  const proposeFriendlyMatch = useCallback(
    (opponentTeamId: string, dateIso: string, atHome: boolean): boolean => {
      const normalized = ensureCareerCalendar(career);
      const curDate = normalized.currentDate || CAREER_START_DATE;
      const seasonEndIso = toIsoDate((normalized.seasonStartYear || 2026) + 1, 6, 30);
      const club = normalized.database.teams.find((t) => t.id === normalized.userTeamId);
      const opponent = normalized.database.teams.find((t) => t.id === opponentTeamId);

      if (!club || !opponent || opponent.id === club.id) {
        notify('Selecciona un equipo rival válido.', 'error');
        return false;
      }
      if (dateIso < curDate || dateIso >= seasonEndIso) {
        openAlertDialog({
          title: 'Fecha no válida',
          message: `El amistoso debe programarse entre hoy (${formatShortDate(curDate)}) y el 29 de junio.`,
          variant: 'warning',
        });
        return false;
      }
      if (isDeadlineDate(dateIso) || isSeasonEndDate(dateIso)) {
        openAlertDialog({
          title: 'Fecha reservada',
          message: 'No se pueden concertar amistosos en el día de cierre del mercado (31 Ago / 31 Ene) ni el 30 de Junio.',
          variant: 'warning',
        });
        return false;
      }

      const hasConflict = (teamId: string) =>
        normalized.fixtures.find(
          (f) =>
            f.date &&
            (f.homeTeamId === teamId || f.awayTeamId === teamId) &&
            Math.abs(diffDays(f.date, dateIso)) <= 1
        );

      const userConflict = hasConflict(club.id);
      if (userConflict) {
        openAlertDialog({
          title: 'Calendario ocupado',
          message: `Tu equipo ya tiene un partido demasiado cerca (${formatShortDate(userConflict.date || dateIso)}).`,
          detail: 'Debe haber al menos 1 día libre entre partidos para poder concertar un amistoso.',
          variant: 'warning',
        });
        return false;
      }

      const oppConflict = hasConflict(opponent.id);
      if (oppConflict) {
        openAlertDialog({
          title: `${opponent.name} rechaza la fecha`,
          message: `${opponent.name} tiene otro compromiso muy próximo (${formatShortDate(oppConflict.date || dateIso)}) y no puede aceptar ese día.`,
          detail: 'Prueba otra fecha libre en el calendario o elige otro rival.',
          variant: 'danger',
        });
        return false;
      }

      // Dynamic acceptance probability (very high in pre-season Jul/Aug or away at their stadium)
      const { month } = parseIsoDate(dateIso);
      const isPreseason = month === 7 || month === 8;
      const repGap = opponent.reputation - club.reputation;
      const acceptProb = clamp(
        0.84 + (isPreseason ? 0.12 : 0) + (!atHome ? 0.08 : -0.04) - Math.max(0, repGap) * 0.006,
        0.48,
        0.97
      );
      const accepted = Math.random() < acceptProb;

      if (!accepted) {
        openAlertDialog({
          title: `${opponent.name} declina el amistoso`,
          message: `El cuerpo técnico de ${opponent.name} prefiere reservar a sus titulares esa semana y declina la invitación.`,
          detail:
            'Consejo: en pretemporada (Julio–Agosto) o jugando en el estadio del rival es mucho más fácil que acepten.',
          variant: 'danger',
        });
        return false;
      }

      const newFixture: Fixture = {
        id: generateId('fr'),
        competitionId: 'friendly',
        round: 0,
        date: dateIso,
        homeTeamId: atHome ? club.id : opponent.id,
        awayTeamId: atHome ? opponent.id : club.id,
        played: false,
        homeGoals: 0,
        awayGoals: 0,
        events: [],
        isFriendly: true,
      };

      setCareer((prev) => {
        const next = structuredClone(ensureCareerCalendar(prev));
        next.fixtures.push(newFixture);
        next.inbox.unshift({
          id: generateId('msg'),
          dateLabel: formatShortDate(next.currentDate || CAREER_START_DATE, next.deadlineHour),
          sender: `Secretaría Técnica · ${opponent.name}`,
          subject: `🤝 Amistoso confirmado vs ${opponent.name} (${formatShortDate(dateIso)})`,
          body: `${opponent.name} ha aceptado disputar un partido amistoso el ${formatSpanishDate(dateIso, true)} en ${
            atHome ? club.stadium : opponent.stadium
          }. No computa para la clasificación liguera y permite probar tácticas${
            atHome ? ' además de recaudar taquilla en tu estadio' : ''
          }.`,
          category: 'Partido',
          read: false,
        });
        return next;
      });

      openAlertDialog({
        title: '¡Amistoso Confirmado!',
        message: `${opponent.name} ha aceptado tu invitación para el ${formatSpanishDate(dateIso, true)}.`,
        detail: `Sede: ${atHome ? `${club.stadium} (Local · recaudarás taquilla)` : `${opponent.stadium} (Visitante)`}. El partido ya aparece en tu calendario.`,
        variant: 'gold',
        confirmLabel: '¡Genial!',
      });
      return true;
    },
    [career, notify, openAlertDialog]
  );

  const cancelFriendlyMatch = useCallback(
    (fixtureId: string) => {
      setCareer((prev) => {
        const fix = prev.fixtures.find((f) => f.id === fixtureId && f.isFriendly && !f.played);
        if (!fix) return prev;
        const next = structuredClone(prev);
        next.fixtures = next.fixtures.filter((f) => f.id !== fixtureId);
        return next;
      });
      notify('Partido amistoso cancelado.', 'info');
    },
    [notify]
  );

  const advanceToNextSeason = useCallback(() => {
    setCareer((prev) => startNextSeason(prev));
    notify('¡Nueva temporada comenzada!', 'success');
  }, [notify]);

  const requestBoardEffort = useCallback(
    (type: BoardRequestType, amount: number) => {
      let result: ReturnType<typeof processBoardEffortRequest> | null = null;
      let jobEvent: ReturnType<typeof evaluateBoardJobSecurityInPlace> = { event: 'none' };
      setCareer((prev) => {
        const evaluated = processBoardEffortRequest(ensureCareerCalendar(prev), type, amount);
        result = evaluated;
        if (!evaluated.approved) {
          jobEvent = evaluateBoardJobSecurityInPlace(evaluated.nextCareer, 'board_request');
        }
        return evaluated.nextCareer;
      });
      if (result) {
        const r = result as ReturnType<typeof processBoardEffortRequest>;
        if (jobEvent.event !== 'sacked') {
          openAlertDialog({
            title: r.title,
            message: r.message,
            detail:
              jobEvent.event === 'ultimatum_issued' && jobEvent.detail
                ? `${r.detail} ⚠️ ${jobEvent.detail}`
                : r.detail,
            confirmLabel: 'Entendido',
            variant: r.approved ? 'gold' : 'danger',
          });
        }
      }
    },
    [openAlertDialog]
  );

  const acceptRescueClubOffer = useCallback(
    (newTeamId: string) => {
      let signedClubName: string | null = null;
      setCareer((prev) => {
        const next = structuredClone(ensureCareerCalendar(prev));
        const newTeam = next.database.teams.find((t) => t.id === newTeamId);
        if (!newTeam) return prev;

        const prevSackedCount = next.board?.sackedCount || 1;
        next.userTeamId = newTeam.id;
        next.board = {
          ...createInitialBoardState(newTeam, next.database.teams, next.database.players),
          confidence: 65,
          fanSupport: 68,
          sacked: false,
          sackedDate: null,
          sackedClubName: null,
          sackedReason: null,
          sackedCount: prevSackedCount,
        };
        next.facilities = createInitialFacilitiesState(newTeam, 1);
        next.incomingOffers = [];
        next.activeScouting = [];
        next.pendingPressConferences = [createPresentationPressConference(next)];
        next.inbox.unshift({
          id: generateId('msg'),
          dateLabel: formatShortDate(next.currentDate || CAREER_START_DATE, next.deadlineHour),
          sender: `Directiva de ${newTeam.name}`,
          subject: `✍️ ¡Nueva etapa! Bienvenido a ${newTeam.name}`,
          body: `Hola ${next.managerName}. La directiva de ${newTeam.name} te brinda una nueva oportunidad para liderar el equipo. Tu confianza inicial es del 65%. ¡Demuestra de qué eres capaz!`,
          category: 'Directiva',
          read: false,
        });
        signedClubName = newTeam.name;
        return next;
      });
      setActiveFixtureId(null);
      setActiveTab('dashboard');
      if (signedClubName) {
        soundEngine.playConfirm();
        notify(`✍️ ¡Has fichado como nuevo entrenador de ${signedClubName}!`, 'success');
      }
    },
    [notify]
  );

  const continueAsNationalManagerAfterSack = useCallback(() => {
    setCareer((prev) => {
      const next = structuredClone(ensureCareerCalendar(prev));
      if (!next.managedNationalTeamId) return prev;
      next.careerMode = 'national';
      if (next.board) {
        next.board.sacked = false;
        next.board.warningIssued = false;
      }
      next.pendingPressConferences = [];
      next.inbox.unshift({
        id: generateId('msg'),
        dateLabel: formatShortDate(next.currentDate || CAREER_START_DATE, next.deadlineHour),
        sender: 'Federación Internacional FFI',
        subject: '🌍 Continúas al frente de tu Selección Nacional',
        body: `Tras tu salida del banquillo de club, continuarás tu carrera en exclusiva como Seleccionador Nacional rumbo a los torneos FFI.`,
        category: 'Directiva',
        read: false,
      });
      return next;
    });
    setActiveFixtureId(null);
    setActiveTab('dashboard');
    notify('Continúas tu carrera como Seleccionador Nacional.', 'info');
  }, [notify]);

  const toggleManageJapan = useCallback(() => {
    let nowManaging = false;
    setCareer((prev) => {
      const next = structuredClone(ensureCareerCalendar(prev));
      if (!next.international) return prev;
      next.international.managingJapan = !next.international.managingJapan;
      nowManaging = next.international.managingJapan;
      return next;
    });
    notify(
      nowManaging
        ? '¡Ahora eres Seleccionador de Inazuma Japón! Puedes elegir la convocatoria de 16 jugadores.'
        : 'Has cedido el mando de Inazuma Japón a la federación.',
      nowManaging ? 'success' : 'info'
    );
  }, [notify]);

  const toggleNationalCallupPlayer = useCallback(
    (nationalTeamId: string, playerId: string) => {
      let msg: string | null = null;
      let type: 'info' | 'success' | 'error' = 'info';
      setCareer((prev) => {
        const next = structuredClone(ensureCareerCalendar(prev));
        if (!next.international) return prev;
        const nt = next.international.teams.find((t) => t.id === nationalTeamId);
        const pl = next.database.players.find((p) => p.id === playerId);
        if (!nt || !pl) return prev;

        if (!isPlayerEligibleForNationalTeam(pl, nt)) {
          msg = `No puedes convocar a ${pl.name} (${getCountryNameEs(pl.nationality)}) con ${nt.name}: solo jugadores con nacionalidad ${nt.country}.`;
          type = 'error';
          return prev;
        }

        if (!next.international.callupsByTeamId) next.international.callupsByTeamId = {};
        const currentList =
          next.international.callupsByTeamId[nt.id] ||
          (nt.isJapan ? next.international.japanCallupPlayerIds : []) ||
          [];

        if (currentList.includes(playerId)) {
          next.international.callupsByTeamId[nt.id] = currentList.filter((id) => id !== playerId);
          msg = `${pl.name} sale de la convocatoria de ${nt.name}.`;
        } else {
          if (currentList.length >= 16) {
            msg = `La convocatoria de ${nt.name} tiene el límite de 16 jugadores. Quita a uno primero.`;
            type = 'error';
            return prev;
          }
          next.international.callupsByTeamId[nt.id] = [...currentList, playerId];
          msg = `${pl.name} convocado con ${nt.name}.`;
          type = 'success';
        }
        if (nt.isJapan) {
          next.international.japanCallupPlayerIds = next.international.callupsByTeamId[nt.id];
        }
        return next;
      });
      if (msg) notify(msg, type);
    },
    [notify]
  );

  const autoPickNationalSquad = useCallback(
    (nationalTeamId: string) => {
      let teamName = '';
      let count = 0;
      setCareer((prev) => {
        const next = structuredClone(ensureCareerCalendar(prev));
        if (!next.international) return prev;
        const nt = next.international.teams.find((t) => t.id === nationalTeamId);
        if (!nt) return prev;
        const picked = autoPickCallupForNationalTeam(next.database.players, nt);
        if (!next.international.callupsByTeamId) next.international.callupsByTeamId = {};
        next.international.callupsByTeamId[nt.id] = picked;
        if (nt.isJapan) next.international.japanCallupPlayerIds = picked;
        teamName = nt.name;
        count = picked.length;
        return next;
      });
      if (teamName) {
        notify(`Convocatoria óptima de ${teamName} actualizada (${count} jugadores elegibles).`, 'success');
      }
    },
    [notify]
  );

  const toggleJapanCallupPlayer = useCallback(
    (playerId: string) => {
      const japanTeam = (career.international?.teams || FFI_NATIONAL_TEAMS).find((t) => t.isJapan);
      toggleNationalCallupPlayer(japanTeam?.id || 'nt_japan', playerId);
    },
    [career.international?.teams, toggleNationalCallupPlayer]
  );

  const autoPickJapanSquad = useCallback(() => {
    const japanTeam = (career.international?.teams || FFI_NATIONAL_TEAMS).find((t) => t.isJapan);
    autoPickNationalSquad(japanTeam?.id || 'nt_japan');
  }, [career.international?.teams, autoPickNationalSquad]);

  const simulateNextInternationalRound = useCallback(
    (competitionId: string) => {
      let headline: string | undefined;
      let simulatedDate: string | null = null;
      setCareer((prev) => {
        const next = structuredClone(ensureCareerCalendar(prev));
        const comp = next.international?.competitions.find((c) => c.id === competitionId);
        if (!comp) return prev;
        const nextUnplayed = comp.matches
          .filter((m) => !m.played)
          .sort((a, b) => a.date.localeCompare(b.date))[0];
        if (!nextUnplayed) return prev;
        simulatedDate = nextUnplayed.date;
        headline = advanceInternationalCalendarInPlace(next, nextUnplayed.date);
        return next;
      });
      if (headline) notify(headline, 'success');
      else if (simulatedDate) notify(`Jornada internacional del ${formatShortDate(simulatedDate)} simulada.`, 'success');
    },
    [notify]
  );

  const simulateNextContinentalRound = useCallback(
    (competitionId: string) => {
      let headline: string | null = null;
      setCareer((prev) => {
        const next = structuredClone(ensureCareerCalendar(prev));
        headline = simulateNextContinentalMatchdayInPlace(next, competitionId);
        return next;
      });
      if (headline) notify(headline, 'success');
      else notify('Jornada continental simulada.', 'success');
    },
    [notify]
  );

  // =================== FACILITIES ACTIONS ===================
  const updateStadiumPrices = useCallback(
    (rawTicketPrice: number, rawSeasonTicketPrice: number) => {
      const ticketPrice = clamp(Math.round(rawTicketPrice), MIN_TICKET_PRICE, MAX_TICKET_PRICE);
      const seasonTicketPrice = clamp(
        Math.round(rawSeasonTicketPrice),
        MIN_SEASON_TICKET_PRICE,
        MAX_SEASON_TICKET_PRICE
      );
      setCareer((prev) => {
        const next = structuredClone(ensureCareerCalendar(prev));
        const team = next.database.teams.find((t) => t.id === next.userTeamId);
        if (!team) return prev;
        if (!next.facilities) {
          next.facilities = createInitialFacilitiesState(
            team,
            next.board?.trainingFacilityLevel || 1
          );
        }
        next.facilities.stadium.ticketPrice = ticketPrice;
        next.facilities.stadium.seasonTicketPrice = seasonTicketPrice;
        return next;
      });
      notify(
        `Tarifas guardadas: Entradas ${ticketPrice} · Abonos ${seasonTicketPrice}.`,
        'success'
      );
    },
    [notify]
  );

  const launchSeasonTicketCampaign = useCallback(() => {
    let info: { collected: boolean; sold: number; netRevenue: number; sym: string } | null = null;
    setCareer((prev) => {
      const next = structuredClone(ensureCareerCalendar(prev));
      const res = collectSeasonTicketsInPlace(next);
      info = { ...res, sym: next.database.rules.currencySymbol };
      return res.collected ? next : prev;
    });
    if (info) {
      const r = info as { collected: boolean; sold: number; netRevenue: number; sym: string };
      if (r.collected) {
        notify(
          `¡Campaña cerrada! ${r.sold.toLocaleString('es-ES')} abonados (+${r.netRevenue.toLocaleString('es-ES')} ${r.sym}).`,
          'success'
        );
      } else {
        notify('La campaña de abonos de esta temporada ya fue cobrada.', 'info');
      }
    }
  }, [notify]);

  const renovateStadium = useCallback(() => {
    let outcome: { ok: boolean; msg: string } | null = null;
    setCareer((prev) => {
      const next = structuredClone(ensureCareerCalendar(prev));
      const team = next.database.teams.find((t) => t.id === next.userTeamId);
      if (!team || !next.facilities) return prev;
      const stadium = next.facilities.stadium;
      const plan = getStadiumRenovationPlan(stadium);
      const sym = next.database.rules.currencySymbol;

      if (!plan.canRenovate) {
        outcome = { ok: false, msg: plan.blockedReason || 'No se puede renovar más el estadio.' };
        return prev;
      }
      if (!next.database.rules.allowNegativeBudget && team.budget < plan.cost) {
        outcome = {
          ok: false,
          msg: `Presupuesto insuficiente. Necesitas ${plan.cost.toLocaleString('es-ES')} ${sym}.`,
        };
        return prev;
      }

      team.budget -= plan.cost;
      next.facilities.totalInvested += plan.cost;
      stadium.level = plan.nextLevel;
      stadium.capacity = plan.nextCapacity;
      stadium.condition = 100;
      stadium.renovationsCount += 1;
      team.reputation = clamp(team.reputation + plan.reputationBoost, 1, 100);
      if (next.board) {
        next.board.fanSupport = clamp(next.board.fanSupport + plan.fanSupportBoost, 5, 100);
      }

      const dateLabel = formatShortDate(next.currentDate || CAREER_START_DATE, next.deadlineHour);
      next.inbox.unshift({
        id: generateId('msg'),
        dateLabel,
        sender: 'Departamento de Infraestructuras',
        subject: `🏟️ ¡Reforma completada en ${stadium.name}!`,
        body: `Se ha completado "${plan.title}" por ${plan.cost.toLocaleString('es-ES')} ${sym}. Nuevo aforo: ${stadium.capacity.toLocaleString('es-ES')} plazas (${STADIUM_LEVEL_META[stadium.level].name}) y estado al 100%.`,
        category: 'Instalaciones',
        read: false,
      });

      outcome = {
        ok: true,
        msg: `¡${stadium.name} renovado! Aforo: ${stadium.capacity.toLocaleString('es-ES')} plazas (Nv.${stadium.level}).`,
      };
      return next;
    });

    if (outcome) {
      const o = outcome as { ok: boolean; msg: string };
      notify(o.msg, o.ok ? 'success' : 'error');
    }
  }, [notify]);

  const buildNewStadium = useCallback(
    (tierId: NewStadiumTierId, customName: string) => {
      let outcome: { ok: boolean; msg: string } | null = null;
      setCareer((prev) => {
        const next = structuredClone(ensureCareerCalendar(prev));
        const team = next.database.teams.find((t) => t.id === next.userTeamId);
        const project = NEW_STADIUM_PROJECTS.find((p) => p.id === tierId);
        if (!team || !next.facilities || !project) return prev;
        const sym = next.database.rules.currencySymbol;

        if (!next.database.rules.allowNegativeBudget && team.budget < project.cost) {
          outcome = {
            ok: false,
            msg: `Presupuesto insuficiente. Necesitas ${project.cost.toLocaleString('es-ES')} ${sym}.`,
          };
          return prev;
        }

        const cleanName =
          customName.trim().slice(0, 48) || `Nuevo ${team.shortName} ${project.defaultSuffix}`;

        team.budget -= project.cost;
        team.stadium = cleanName;
        team.reputation = clamp(team.reputation + project.reputationBoost, 1, 100);
        next.facilities.totalInvested += project.cost;

        const st = next.facilities.stadium;
        st.name = cleanName;
        st.level = project.level;
        st.capacity = project.capacity;
        st.condition = 100;
        st.isNewBuiltStadium = true;
        st.renovationsCount = 0;

        if (next.board) {
          next.board.fanSupport = clamp(next.board.fanSupport + project.fanSupportBoost, 5, 100);
          next.board.confidence = clamp(next.board.confidence + 3, 5, 100);
        }

        const dateLabel = formatShortDate(next.currentDate || CAREER_START_DATE, next.deadlineHour);
        next.inbox.unshift({
          id: generateId('msg'),
          dateLabel,
          sender: `Directiva de ${team.name}`,
          subject: `🏟️✨ ¡Inauguración oficial del nuevo estadio: ${cleanName}!`,
          body: `¡Día histórico para ${team.name}! Tras invertir ${project.cost.toLocaleString('es-ES')} ${sym}, se inaugura "${cleanName}" (${project.title}) con capacidad para ${project.capacity.toLocaleString('es-ES')} espectadores. Reputación del club +${project.reputationBoost} y apoyo de la afición +${project.fanSupportBoost}%.`,
          category: 'Instalaciones',
          read: false,
        });

        outcome = {
          ok: true,
          msg: `¡Nuevo estadio "${cleanName}" inaugurado (${project.capacity.toLocaleString('es-ES')} plazas)!`,
        };
        return next;
      });

      if (outcome) {
        const o = outcome as { ok: boolean; msg: string };
        notify(o.msg, o.ok ? 'success' : 'error');
      }
    },
    [notify]
  );

  const upgradeTrainingGround = useCallback(() => {
    let outcome: { ok: boolean; msg: string } | null = null;
    setCareer((prev) => {
      const next = structuredClone(ensureCareerCalendar(prev));
      const team = next.database.teams.find((t) => t.id === next.userTeamId);
      if (!team || !next.facilities) return prev;
      const curLvl = Math.max(
        next.facilities.trainingGroundLevel,
        next.board?.trainingFacilityLevel || 1
      );
      if (curLvl >= MAX_FACILITY_LEVEL) {
        outcome = { ok: false, msg: 'El Campo de Entrenamiento ya está al nivel máximo (5/5).' };
        return prev;
      }

      const nextTier = TRAINING_GROUND_TIERS.find((t) => t.level === curLvl + 1);
      if (!nextTier) return prev;
      const sym = next.database.rules.currencySymbol;
      if (!next.database.rules.allowNegativeBudget && team.budget < nextTier.cost) {
        outcome = {
          ok: false,
          msg: `Presupuesto insuficiente. Necesitas ${nextTier.cost.toLocaleString('es-ES')} ${sym}.`,
        };
        return prev;
      }

      team.budget -= nextTier.cost;
      next.facilities.totalInvested += nextTier.cost;
      next.facilities.trainingGroundLevel = nextTier.level;
      if (next.board) {
        next.board.trainingFacilityLevel = nextTier.level;
      }

      const dateLabel = formatShortDate(next.currentDate || CAREER_START_DATE, next.deadlineHour);
      next.inbox.unshift({
        id: generateId('msg'),
        dateLabel,
        sender: 'Cuerpo Técnico',
        subject: `⚽ Campo de Entrenamiento mejorado a Nv.${nextTier.level}: ${nextTier.name}`,
        body: `Inversión de ${nextTier.cost.toLocaleString('es-ES')} ${sym} completada. Beneficios activos: ${nextTier.bonuses.join(' · ')}.`,
        category: 'Instalaciones',
        read: false,
      });

      outcome = {
        ok: true,
        msg: `¡Campo de Entrenamiento subido a Nv.${nextTier.level} (${nextTier.name})!`,
      };
      return next;
    });

    if (outcome) {
      const o = outcome as { ok: boolean; msg: string };
      notify(o.msg, o.ok ? 'success' : 'error');
    }
  }, [notify]);

  const upgradeInfirmary = useCallback(() => {
    let outcome: { ok: boolean; msg: string } | null = null;
    setCareer((prev) => {
      const next = structuredClone(ensureCareerCalendar(prev));
      const team = next.database.teams.find((t) => t.id === next.userTeamId);
      if (!team || !next.facilities) return prev;
      const curLvl = next.facilities.infirmaryLevel;
      if (curLvl >= MAX_FACILITY_LEVEL) {
        outcome = { ok: false, msg: 'La Enfermería ya está al nivel máximo (5/5).' };
        return prev;
      }

      const nextTier = INFIRMARY_TIERS.find((t) => t.level === curLvl + 1);
      if (!nextTier) return prev;
      const sym = next.database.rules.currencySymbol;
      if (!next.database.rules.allowNegativeBudget && team.budget < nextTier.cost) {
        outcome = {
          ok: false,
          msg: `Presupuesto insuficiente. Necesitas ${nextTier.cost.toLocaleString('es-ES')} ${sym}.`,
        };
        return prev;
      }

      team.budget -= nextTier.cost;
      next.facilities.totalInvested += nextTier.cost;
      next.facilities.infirmaryLevel = nextTier.level;

      // Small morale/fitness boost for the squad when upgrading medical center
      next.database.players.forEach((p) => {
        if (p.teamId === team.id) {
          p.fitness = clamp(p.fitness + 5, 30, 100);
        }
      });

      const dateLabel = formatShortDate(next.currentDate || CAREER_START_DATE, next.deadlineHour);
      next.inbox.unshift({
        id: generateId('msg'),
        dateLabel,
        sender: 'Servicios Médicos',
        subject: `🏥 Enfermería mejorada a Nv.${nextTier.level}: ${nextTier.name}`,
        body: `Inversión de ${nextTier.cost.toLocaleString('es-ES')} ${sym} completada. Beneficios activos: ${nextTier.bonuses.join(' · ')}. La plantilla recibe +5% de forma física inmediata.`,
        category: 'Instalaciones',
        read: false,
      });

      outcome = {
        ok: true,
        msg: `¡Enfermería subida a Nv.${nextTier.level} (${nextTier.name})!`,
      };
      return next;
    });

    if (outcome) {
      const o = outcome as { ok: boolean; msg: string };
      notify(o.msg, o.ok ? 'success' : 'error');
    }
  }, [notify]);

  // =================== EDITOR TOTAL ACTIONS ===================
  // Strict DB Isolation:
  // - In 'editor_standalone': edits Master DB template (persisted to master_database, never touches saves)
  // - In 'career': edits ONLY this career's isolated database (auto-saved to its own slot, never touches Master DB!)
  const updateDatabase = useCallback(
    (updater: (db: GameDatabase) => GameDatabase, toastMsg?: string) => {
      setCareer((prev) => {
        const nextDb = updater(structuredClone(prev.database));
        if (screen === 'editor_standalone') {
          setMasterDatabase(structuredClone(nextDb));
          saveCustomDatabase(nextDb);
        }
        return { ...prev, database: nextDb };
      });
      if (toastMsg) notify(toastMsg, 'success');
    },
    [notify, screen]
  );

  const upsertTeam = useCallback(
    (team: Team) => {
      updateDatabase((db) => {
        const idx = db.teams.findIndex((t) => t.id === team.id);
        if (idx >= 0) db.teams[idx] = team;
        else db.teams.push(team);
        return db;
      }, `Equipo "${team.name}" guardado.`);
    },
    [updateDatabase]
  );

  const deleteTeam = useCallback(
    (teamId: string) => {
      setCareer((prev) => {
        if (prev.database.teams.length <= 2) {
          notify('Debe haber al menos 2 equipos en la base de datos.', 'error');
          return prev;
        }
        const next = structuredClone(prev);
        next.database.teams = next.database.teams.filter((t) => t.id !== teamId);
        next.database.players.forEach((p) => {
          if (p.teamId === teamId) p.teamId = null;
        });
        next.database.competitions.forEach((c) => {
          c.teamIds = c.teamIds.filter((id) => id !== teamId);
        });
        next.fixtures = next.fixtures.filter((f) => f.homeTeamId !== teamId && f.awayTeamId !== teamId);
        if (next.userTeamId === teamId) {
          next.userTeamId = next.database.teams[0].id;
        }
        if (screen === 'editor_standalone') {
          setMasterDatabase(structuredClone(next.database));
          saveCustomDatabase(next.database);
        }
        return next;
      });
      notify('Equipo eliminado. Sus jugadores pasaron a Agentes Libres.', 'info');
    },
    [notify, screen]
  );

  const upsertPlayer = useCallback(
    (player: Player) => {
      updateDatabase((db) => {
        const idx = db.players.findIndex((p) => p.id === player.id);
        const prevTeamId = idx >= 0 ? db.players[idx].teamId : null;
        if (idx >= 0) db.players[idx] = player;
        else db.players.push(player);

        if (prevTeamId && prevTeamId !== player.teamId) {
          const oldT = db.teams.find((t) => t.id === prevTeamId);
          if (oldT) {
            oldT.lineup = oldT.lineup.filter((id) => id !== player.id);
            oldT.bench = oldT.bench.filter((id) => id !== player.id);
          }
        }
        if (player.teamId) {
          const newT = db.teams.find((t) => t.id === player.teamId);
          if (newT && !newT.lineup.includes(player.id) && !newT.bench.includes(player.id)) {
            if (newT.lineup.length < 11) newT.lineup.push(player.id);
            else if (newT.bench.length < 7) newT.bench.push(player.id);
          }
        }
        return db;
      }, `Jugador "${player.name}" guardado.`);
    },
    [updateDatabase]
  );

  const deletePlayer = useCallback(
    (playerId: string) => {
      updateDatabase((db) => {
        db.players = db.players.filter((p) => p.id !== playerId);
        db.teams.forEach((t) => {
          t.lineup = t.lineup.filter((id) => id !== playerId);
          t.bench = t.bench.filter((id) => id !== playerId);
        });
        return db;
      }, 'Jugador eliminado de la base de datos.');
    },
    [updateDatabase]
  );

  const upsertHissatsu = useCallback(
    (hissatsu: Hissatsu) => {
      updateDatabase((db) => {
        const idx = db.hissatsus.findIndex((h) => h.id === hissatsu.id);
        if (idx >= 0) db.hissatsus[idx] = hissatsu;
        else db.hissatsus.push(hissatsu);
        return db;
      }, `Supertécnica "${hissatsu.name}" guardada.`);
    },
    [updateDatabase]
  );

  const deleteHissatsu = useCallback(
    (hissatsuId: string) => {
      updateDatabase((db) => {
        db.hissatsus = db.hissatsus.filter((h) => h.id !== hissatsuId);
        db.players.forEach((p) => {
          p.hissatsuIds = p.hissatsuIds.filter((id) => id !== hissatsuId);
        });
        return db;
      }, 'Supertécnica eliminada.');
    },
    [updateDatabase]
  );

  const upsertFormation = useCallback(
    (formation: Formation) => {
      updateDatabase((db) => {
        const idx = db.formations.findIndex((f) => f.id === formation.id);
        if (idx >= 0) db.formations[idx] = formation;
        else db.formations.push(formation);
        return db;
      }, `Formación "${formation.name}" guardada.`);
    },
    [updateDatabase]
  );

  const deleteFormation = useCallback(
    (formationId: string) => {
      updateDatabase((db) => {
        if (db.formations.length <= 1) return db;
        db.formations = db.formations.filter((f) => f.id !== formationId);
        const fallback = db.formations[0].id;
        db.teams.forEach((t) => {
          if (t.formationId === formationId) t.formationId = fallback;
        });
        return db;
      }, 'Formación eliminada.');
    },
    [updateDatabase]
  );

  const upsertCompetition = useCallback(
    (comp: Competition, regenerateSchedule = false) => {
      setCareer((prev) => {
        const next = structuredClone(prev);
        const idx = next.database.competitions.findIndex((c) => c.id === comp.id);
        if (idx >= 0) next.database.competitions[idx] = comp;
        else next.database.competitions.push(comp);

        if (regenerateSchedule) {
          next.fixtures = [
            ...next.fixtures.filter((f) => f.competitionId !== comp.id),
            ...generateLeagueFixtures(comp, next.seasonStartYear || 2026),
          ];
          next.currentRound = 1;
        }
        if (screen === 'editor_standalone') {
          setMasterDatabase(structuredClone(next.database));
          saveCustomDatabase(next.database);
        }
        return next;
      });
      notify(
        regenerateSchedule
          ? `Competición "${comp.name}" guardada y calendario regenerado.`
          : `Competición "${comp.name}" guardada.`,
        'success'
      );
    },
    [notify, screen]
  );

  const deleteCompetition = useCallback(
    (compId: string) => {
      setCareer((prev) => {
        if (prev.database.competitions.length <= 1) {
          notify('Debe existir al menos una competición.', 'error');
          return prev;
        }
        const next = structuredClone(prev);
        next.database.competitions = next.database.competitions.filter((c) => c.id !== compId);
        next.fixtures = next.fixtures.filter((f) => f.competitionId !== compId);
        if (screen === 'editor_standalone') {
          setMasterDatabase(structuredClone(next.database));
          saveCustomDatabase(next.database);
        }
        return next;
      });
      notify('Competición eliminada.', 'info');
    },
    [notify, screen]
  );

  const updateGlobalRules = useCallback(
    (rules: GlobalRules) => {
      updateDatabase((db) => {
        db.rules = { ...rules };
        return db;
      }, 'Reglas globales actualizadas al instante.');
    },
    [updateDatabase]
  );

  const upsertScout = useCallback(
    (scout: Scout) => {
      updateDatabase((db) => {
        if (!db.scouts) db.scouts = [];
        const idx = db.scouts.findIndex((s) => s.id === scout.id);
        if (idx >= 0) db.scouts[idx] = scout;
        else db.scouts.push(scout);
        return db;
      }, `Ojeador "${scout.name}" guardado.`);
    },
    [updateDatabase]
  );

  const deleteScout = useCallback(
    (scoutId: string) => {
      setCareer((prev) => {
        const next = structuredClone(prev);
        next.database.scouts = (next.database.scouts || []).filter((s) => s.id !== scoutId);
        next.activeScouting = (next.activeScouting || []).filter((a) => a.scoutId !== scoutId);
        if (screen === 'editor_standalone') {
          setMasterDatabase(structuredClone(next.database));
          saveCustomDatabase(next.database);
        }
        return next;
      });
      notify('Ojeador eliminado de la base de datos.', 'info');
    },
    [notify, screen]
  );

  const upsertNationalTeam = useCallback(
    (team: NationalTeam) => {
      updateDatabase((db) => {
        if (!db.nationalTeams || db.nationalTeams.length === 0) {
          db.nationalTeams = structuredClone(FFI_NATIONAL_TEAMS);
        }
        const idx = db.nationalTeams.findIndex((t) => t.id === team.id);
        if (idx >= 0) db.nationalTeams[idx] = team;
        else db.nationalTeams.push(team);
        return db;
      }, `Selección "${team.name}" guardada.`);
    },
    [updateDatabase]
  );

  const deleteNationalTeam = useCallback(
    (teamId: string) => {
      updateDatabase((db) => {
        if (!db.nationalTeams) db.nationalTeams = structuredClone(FFI_NATIONAL_TEAMS);
        if (db.nationalTeams.length <= 4) {
          notify('Debe haber al menos 4 selecciones nacionales en la base de datos.', 'error');
          return db;
        }
        db.nationalTeams = db.nationalTeams.filter((t) => t.id !== teamId);
        if (db.internationalCompetitions) {
          db.internationalCompetitions.forEach((c) => {
            c.groupAIds = c.groupAIds.filter((id) => id !== teamId);
            c.groupBIds = c.groupBIds.filter((id) => id !== teamId);
            if (c.groups) {
              c.groups.forEach((g) => {
                g.teamIds = g.teamIds.filter((id) => id !== teamId);
              });
            }
          });
        }
        return db;
      }, 'Selección eliminada de la base de datos.');
    },
    [notify, updateDatabase]
  );

  const upsertInternationalCompetition = useCallback(
    (comp: InternationalCompetitionTemplate) => {
      updateDatabase((db) => {
        if (!db.internationalCompetitions || db.internationalCompetitions.length === 0) {
          db.internationalCompetitions = structuredClone(DEFAULT_INTERNATIONAL_COMPETITIONS);
        }
        const idx = db.internationalCompetitions.findIndex((c) => c.id === comp.id);
        if (idx >= 0) db.internationalCompetitions[idx] = comp;
        else db.internationalCompetitions.push(comp);
        return db;
      }, `Torneo de selecciones "${comp.name}" guardado.`);
    },
    [updateDatabase]
  );

  const deleteInternationalCompetition = useCallback(
    (compId: string) => {
      updateDatabase((db) => {
        if (!db.internationalCompetitions) {
          db.internationalCompetitions = structuredClone(DEFAULT_INTERNATIONAL_COMPETITIONS);
        }
        if (db.internationalCompetitions.length <= 1) {
          notify('Debe existir al menos un torneo de selecciones.', 'error');
          return db;
        }
        db.internationalCompetitions = db.internationalCompetitions.filter((c) => c.id !== compId);
        return db;
      }, 'Torneo de selecciones eliminado.');
    },
    [notify, updateDatabase]
  );

  const upsertContinentalCompetition = useCallback(
    (comp: ContinentalCompetitionTemplate) => {
      updateDatabase((db) => {
        if (!db.continentalCompetitions) {
          db.continentalCompetitions = structuredClone(DEFAULT_CONTINENTAL_COMPETITIONS);
        }
        const idx = db.continentalCompetitions.findIndex((c) => c.id === comp.id);
        if (idx >= 0) db.continentalCompetitions[idx] = comp;
        else db.continentalCompetitions.push(comp);
        return db;
      }, `Competición continental "${comp.name}" guardada en la BD.`);
    },
    [updateDatabase]
  );

  const deleteContinentalCompetition = useCallback(
    (compId: string) => {
      updateDatabase((db) => {
        if (!db.continentalCompetitions) {
          db.continentalCompetitions = structuredClone(DEFAULT_CONTINENTAL_COMPETITIONS);
        }
        db.continentalCompetitions = db.continentalCompetitions.filter((c) => c.id !== compId);
        return db;
      }, 'Competición continental eliminada de la BD.');
    },
    [updateDatabase]
  );

  const upsertDomesticCup = useCallback(
    (cup: DomesticCupTemplate) => {
      updateDatabase((db) => {
        if (!db.domesticCups) {
          db.domesticCups = structuredClone(DEFAULT_DOMESTIC_CUPS);
        }
        const idx = db.domesticCups.findIndex((c) => c.id === cup.id);
        if (idx >= 0) db.domesticCups[idx] = cup;
        else db.domesticCups.push(cup);
        return db;
      }, `Copa "${cup.name}" guardada en la BD.`);
    },
    [updateDatabase]
  );

  const deleteDomesticCup = useCallback(
    (cupId: string) => {
      updateDatabase((db) => {
        if (!db.domesticCups) {
          db.domesticCups = structuredClone(DEFAULT_DOMESTIC_CUPS);
        }
        db.domesticCups = db.domesticCups.filter((c) => c.id !== cupId);
        return db;
      }, 'Copa eliminada de la BD.');
    },
    [updateDatabase]
  );

  const importDatabaseJson = useCallback(
    (raw: string): { ok: boolean; message: string } => {
      try {
        const parsed = JSON.parse(raw) as GameDatabase;
        if (!parsed.teams || !parsed.players || !parsed.hissatsus || !parsed.formations) {
          return { ok: false, message: 'El archivo JSON no tiene una estructura de Base de Datos válida.' };
        }
        parsed.players = parsed.players.map((p) => ({
          ...p,
          attributes: normalizePlayerAttributes(
            p.attributes as unknown as Record<string, number>,
            p.position
          ),
        }));
        if (screen === 'editor_standalone' || screen === 'title') {
          setMasterDatabase(structuredClone(parsed));
          saveCustomDatabase(parsed);
          setCareer((prev) => ({ ...prev, database: structuredClone(parsed) }));
          notify('¡Base de datos Maestra importada!', 'success');
        } else {
          // Inside a career: ONLY replace this save's isolated DB (never touch Master DB or other saves)
          setCareer((prev) => {
            const validTeam = parsed.teams.some((t) => t.id === prev.userTeamId)
              ? prev.userTeamId
              : parsed.teams[0].id;
            const fresh = createNewCareer(parsed, validTeam, prev.managerName, prev.saveName);
            fresh.saveId = prev.saveId;
            return fresh;
          });
          notify('¡Base de datos importada solo para esta partida!', 'success');
        }
        return { ok: true, message: 'Base de datos importada correctamente.' };
      } catch (e) {
        return { ok: false, message: `Error al leer JSON: ${(e as Error).message}` };
      }
    },
    [notify, screen]
  );

  const importCareerJson = useCallback(
    (raw: string): { ok: boolean; message: string } => {
      try {
        const parsed = JSON.parse(raw) as CareerState;
        if (!parsed.database || !parsed.fixtures || !parsed.userTeamId) {
          return { ok: false, message: 'El archivo JSON no es una partida guardada válida.' };
        }
        const normalized = ensureCareerCalendar(parsed);
        normalized.saveId = normalized.saveId || generateId('save');
        setCareer(normalized);
        setActiveTab('dashboard');
        setScreen('career');
        saveCareerToDisk(normalized).then(() => refreshSavedSlots());
        notify('¡Partida importada correctamente!', 'success');
        return { ok: true, message: 'Partida importada correctamente.' };
      } catch (e) {
        return { ok: false, message: `Error al leer JSON: ${(e as Error).message}` };
      }
    },
    [notify, refreshSavedSlots]
  );

  const resetOfficialDatabase = useCallback(() => {
    const official = createInitialDatabase();
    if (screen === 'editor_standalone' || screen === 'title') {
      setMasterDatabase(structuredClone(official));
      saveCustomDatabase(official);
      setCareer((prev) => ({ ...prev, database: structuredClone(official) }));
      notify('Base de datos Maestra restaurada a la versión oficial Fútbol Frontier.', 'info');
    } else {
      // Inside a career: ONLY reset this save's isolated DB (never touch Master DB!)
      setCareer((prev) => {
        const fresh = createNewCareer(official, 't_raimon', prev.managerName, prev.saveName);
        fresh.saveId = prev.saveId;
        return fresh;
      });
      notify('Base de datos de esta partida restaurada a la versión oficial.', 'info');
    }
  }, [notify, screen]);

  const copyCareerDbToMaster = useCallback(() => {
    const cloned = structuredClone(career.database);
    setMasterDatabase(cloned);
    saveCustomDatabase(cloned);
    notify('Copia de la BD de esta partida guardada como Plantilla Maestra para futuras carreras.', 'success');
  }, [career.database, notify]);

  return (
    <GameContext.Provider
      value={{
        screen,
        setScreen,
        savedSlots,
        refreshSavedSlots,
        loadCareerBySlot,
        deleteCareerBySlot,
        openStandaloneEditor,
        returnToTitle,
        career,
        masterDatabase,
        activeTab,
        setActiveTab,
        activeFixtureId,
        setActiveFixtureId,
        selectedPlayerModalId,
        setSelectedPlayerModalId,
        showNewCareerModal,
        setShowNewCareerModal,
        friendlyModalDraft,
        openProposeFriendlyModal,
        closeProposeFriendlyModal,
        proposeFriendlyMatch,
        cancelFriendlyMatch,
        activePressModalId,
        pendingPressConferences,
        openPressConferenceModal,
        openPreMatchPressConference,
        closePressConferenceModal,
        submitPressConference,
        dismissPressConference,
        showJobOffersModal,
        setShowJobOffersModal,
        pendingJobOffers,
        acceptJobOffer,
        rejectJobOffer,
        toasts,
        notify,
        dialog,
        openConfirmDialog,
        openAlertDialog,
        closeDialog,
        careerMode,
        isNationalOnly,
        managedNationalTeam,
        userTeam,
        nextUserFixture,
        todaysUserFixture,
        transferWindowStatus,
        pendingIncomingOffers,
        advanceOneStep,
        advanceToNextEvent,
        rejectIncomingOffer,
        startCareer,
        setManagedNationalTeam,
        updateTeamTactics,
        updateTeamFormation,
        updateTeamLineup,
        autoSelectTeamLineup,
        updatePlayerNumber,
        autoAssignTeamNumbers,
        updateTeamRoles,
        setTrainingPlan,
        setWeeklyDayTraining,
        applyWeeklyTrainingPreset,
        setAutoTraining,
        runWeeklyTraining,
        signPlayer,
        sellOrReleasePlayer,
        completeNegotiatedTransfer,
        renewPlayerContract,
        terminatePlayerContract,
        completeNegotiatedSale,
        completeLoanIn,
        completeLoanOut,
        exerciseLoanBuyOption,
        terminateLoan,
        hireScout,
        fireScout,
        assignScoutToPlayer,
        quickScoutPlayer,
        cancelScoutingAssignment,
        markInboxRead,
        commitLiveMatchResult,
        quickSimulateCurrentRound,
        advanceToNextSeason,
        requestBoardEffort,
        acceptRescueClubOffer,
        continueAsNationalManagerAfterSack,
        toggleManageJapan,
        toggleJapanCallupPlayer,
        autoPickJapanSquad,
        toggleNationalCallupPlayer,
        autoPickNationalSquad,
        simulateNextInternationalRound,
        simulateNextContinentalRound,
        updateStadiumPrices,
        launchSeasonTicketCampaign,
        renovateStadium,
        buildNewStadium,
        upgradeTrainingGround,
        upgradeInfirmary,
        updateDatabase,
        upsertTeam,
        deleteTeam,
        upsertPlayer,
        deletePlayer,
        upsertHissatsu,
        deleteHissatsu,
        upsertFormation,
        deleteFormation,
        upsertCompetition,
        deleteCompetition,
        upsertContinentalCompetition,
        deleteContinentalCompetition,
        upsertDomesticCup,
        deleteDomesticCup,
        upsertScout,
        deleteScout,
        upsertNationalTeam,
        deleteNationalTeam,
        upsertInternationalCompetition,
        deleteInternationalCompetition,
        updateGlobalRules,
        importDatabaseJson,
        importCareerJson,
        resetOfficialDatabase,
        copyCareerDbToMaster,
      }}
    >
      {children}
    </GameContext.Provider>
  );
};

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame must be used inside GameProvider');
  return ctx;
}
