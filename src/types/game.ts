export type ElementType = 'Fuego' | 'Aire' | 'Bosque' | 'Montaña';

export type Position = 'PR' | 'DF' | 'MC' | 'DL';

export type HissatsuCategory = 'Tiro' | 'Regate' | 'Bloqueo' | 'Parada';

export type Mentality =
  | 'Ultra Defensiva'
  | 'Defensiva'
  | 'Equilibrada'
  | 'Ofensiva'
  | 'Fútbol Total';

export type Tempo = 'Lento' | 'Normal' | 'Rápido';
export type Pressing = 'Bajo' | 'Medio' | 'Alto';
export type HissatsuPolicy = 'Ahorro PT' | 'Equilibrado' | 'Sin Límites';

export type BadgeIcon =
  | 'lightning'
  | 'crown'
  | 'shield'
  | 'flame'
  | 'star'
  | 'wing'
  | 'skull'
  | 'bolt'
  | 'mountain'
  | 'wave';

export type TrainingFocus =
  | 'Tiro'
  | 'Regate'
  | 'Defensa'
  | 'Portería'
  | 'Físico'
  | 'Supertécnicas'
  | 'Descanso';

export type TrainingIntensity = 'Suave' | 'Normal' | 'Intenso';

export type DayOfWeekKey = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0=Domingo, 1=Lunes, ..., 6=Sábado

export interface DailyTrainingSlot {
  focus: TrainingFocus;
  intensity: TrainingIntensity;
}

export type WeeklyTrainingSchedule = Record<DayOfWeekKey, DailyTrainingSlot>;

export interface DailyTrainingLogEntry {
  id: string;
  date: string; // YYYY-MM-DD
  weekday: string;
  focus: TrainingFocus;
  intensity: TrainingIntensity;
  automatic: boolean;
  highlights: string[];
  skippedForMatch?: boolean;
}

export type SquadRole = 'Estrella' | 'Titular' | 'Rotación' | 'Promesa';

export type ScoutSpecialty =
  | 'General'
  | 'Promesas'
  | 'Supertécnicas'
  | 'Portería'
  | 'Ataque'
  | 'Defensa';

export interface ScoutStats {
  judgingAbility: number; // 1-99 Precisión calidad actual
  judgingPotential: number; // 1-99 Precisión potencial
  speed: number; // 1-99 Rapidez para entregar informes
  tactics: number; // 1-99 Conocimiento de Supertécnicas / PE / PT
}

export interface Scout {
  id: string;
  name: string;
  age: number;
  specialty: ScoutSpecialty;
  teamId: string | null; // null = disponible para contratar
  stats: ScoutStats;
  signingFee: number;
  wage: number;
  hairColor: string;
  bio: string;
}

export interface ScoutingReport {
  playerId: string;
  knowledge: number; // 0..100
  lastUpdatedDate: string;
  scoutName: string;
  accuracyError: number; // 0..8 (+/- error margin when < 100%)
}

export interface ScoutingAssignment {
  id: string;
  scoutId: string;
  playerId: string;
  startedDate: string;
  finishDate: string;
  mode: 'rapido' | 'completo';
}

export interface PlayerLoan {
  fromTeamId: string; // Club propietario
  toTeamId: string; // Club receptor
  endDate: string; // YYYY-06-30
  wageSharePercent: number; // 0..100
  loanFee: number;
  optionToBuy?: number;
  startOvr?: number; // OVR al iniciar la cesión para seguir su progresión
}

export interface Hissatsu {
  id: string;
  name: string;
  category: HissatsuCategory;
  element: ElementType;
  power: number; // 20 - 200
  tpCost: number; // 10 - 80
  description: string;
  color: string;
  isCoop?: boolean;
}

export interface PlayerAttributes {
  kick: number; // Tiro: fuerza de disparos y probabilidad de marcar
  dribble: number; // Regate: velocidad y probabilidad de sortear rivales
  defense: number; // Defensa: probabilidad de robar el balón y acciones defensivas
  technique: number; // Técnica: potencia general, éxito de supertécnicas y reduce aturdimiento en porteros
  speed: number; // Rapidez: velocidad de desplazamiento en el campo
  stamina: number; // Aguante: ritmo de consumo de PE
  control: number; // Control: recepción de pases y habilidad bajo palos (atajar)
  luck: number; // Suerte: probabilidad de golpes críticos y potenciar supertécnicas
}

export interface PlayerSeasonStats {
  matches: number;
  goals: number;
  assists: number;
  saves: number;
  hissatsuUsed: number;
  ratingSum: number;
}

export interface Player {
  id: string;
  name: string;
  teamId: string | null; // null = Agente libre
  nationality?: string; // ISO country code (e.g. 'JP', 'US', 'KR', 'IT', 'CG', 'ES')
  position: Position;
  element: ElementType;
  age: number;
  number: number;
  hairColor: string;
  skinTone: string;
  customAvatarUrl?: string;
  attributes: PlayerAttributes;
  maxPe: number; // Puntos de Esfuerzo
  maxPt: number; // Puntos de Técnica
  fitness: number; // 0-100
  morale: number; // 0-100
  potential: number; // 1-99
  value: number;
  wage: number;
  contractYears: number;
  releaseClause?: number;
  squadRole?: SquadRole;
  signingBonus?: number;
  loan?: PlayerLoan | null;
  lastTransferWindowKey?: string; // e.g. '2026-summer', '2027-winter'
  lastTransferSeasonYear?: number; // e.g. 2026 for 2026/27
  hissatsuIds: string[];
  seasonStats: PlayerSeasonStats;
}

export interface FormationSlot {
  index: number;
  role: Position;
  label: string;
  x: number; // 0..100 (left to right attacking direction)
  y: number; // 0..100 (top to bottom)
}

export interface Formation {
  id: string;
  name: string;
  description: string;
  slots: FormationSlot[];
}

export interface TeamTactics {
  mentality: Mentality;
  tempo: Tempo;
  pressing: Pressing;
  hissatsuPolicy: HissatsuPolicy;
}

export interface TeamRoles {
  captainId?: string | null;
  viceCaptainId?: string | null;
  freeKickTakerId?: string | null;
  penaltyTakerId?: string | null;
  cornerTakerId?: string | null;
}

export interface Team {
  id: string;
  name: string;
  shortName: string;
  city: string;
  stadium: string;
  coachName: string;
  founded: number;
  primaryColor: string;
  secondaryColor: string;
  badgeIcon: BadgeIcon;
  customBadgeUrl?: string;
  budget: number;
  reputation: number; // 1-100
  formationId: string;
  lineup: string[]; // 11 player IDs
  bench: string[]; // up to 7 player IDs
  tactics: TeamTactics;
  roles?: TeamRoles;
}

export interface Competition {
  id: string;
  name: string;
  shortName: string;
  type: 'Liga' | 'Copa';
  teamIds: string[];
  pointsForWin: number;
  pointsForDraw: number;
  pointsForLoss: number;
  rounds: 1 | 2;
  prizeMoney: number;
}

export interface GlobalRules {
  currencySymbol: string;
  matchDurationMinutes: number; // 60 (Inazuma) or 90 (FM)
  maxSubstitutions: number;
  elementBonusMultiplier: number; // e.g., 1.25
  ptRegenPerHalf: number;
  peDrainMultiplier: number;
  trainingGrowthMultiplier: number;
  hissatsuBaseChance: number; // 0.15 - 0.85
  transferWindowOpen: boolean; // Legacy / sandbox override when forceAlwaysOpen is enabled
  forceTransferWindowAlwaysOpen?: boolean;
  allowNegativeBudget: boolean;
}

export interface TournamentGroup {
  name: string;
  teamIds: string[];
}

export interface InternationalCompetitionTemplate {
  id: string;
  name: string;
  shortName: string;
  type: 'world_cup' | 'continental';
  groupCount?: number; // 1..8 customizable groups
  groups?: TournamentGroup[];
  groupAIds: string[]; // Legacy alias synced with groups[0]
  groupBIds: string[]; // Legacy alias synced with groups[1]
}

export interface GameDatabase {
  version: string;
  name: string;
  teams: Team[];
  players: Player[];
  hissatsus: Hissatsu[];
  formations: Formation[];
  competitions: Competition[];
  domesticCups?: DomesticCupTemplate[];
  continentalCompetitions?: ContinentalCompetitionTemplate[];
  scouts?: Scout[];
  nationalTeams?: NationalTeam[];
  internationalCompetitions?: InternationalCompetitionTemplate[];
  rules: GlobalRules;
}

export interface MatchEvent {
  id: string;
  minute: number;
  type: 'kickoff' | 'goal' | 'hissatsu' | 'save' | 'duel' | 'sub' | 'halftime' | 'fulltime' | 'chance' | 'tackle';
  teamId?: string;
  playerId?: string;
  assistPlayerId?: string;
  opponentPlayerId?: string;
  hissatsuId?: string;
  counterHissatsuId?: string;
  text: string;
  isImportant?: boolean;
}

export interface Fixture {
  id: string;
  competitionId: string;
  round: number;
  date?: string; // YYYY-MM-DD real calendar date
  homeTeamId: string;
  awayTeamId: string;
  played: boolean;
  homeGoals: number;
  awayGoals: number;
  homePenalties?: number;
  awayPenalties?: number;
  events: MatchEvent[];
  isFriendly?: boolean;
  isCup?: boolean;
  cupId?: string;
  cupStage?: string; // e.g. 'Octavos', 'Cuartos', 'Semifinal', 'Final'
}

export interface InboxMessage {
  id: string;
  dateLabel: string;
  sender: string;
  subject: string;
  body: string;
  category: 'Partido' | 'Directiva' | 'Fichajes' | 'Entrenamiento' | 'Instalaciones' | 'Prensa' | 'Sistema';
  read: boolean;
}

export type PressConferenceType = 'presentacion' | 'prepartido' | 'postpartido' | 'fichaje';

export type PressTone =
  | 'Motivador'
  | 'Diplomático'
  | 'Ambicioso'
  | 'Autocrítico'
  | 'Protector';

export interface PressOption {
  id: string;
  text: string;
  tone: PressTone;
  headlineQuote: string;
  moraleDelta: number;
  boardDelta: number;
  fanDelta: number;
  targetPlayerMoraleDelta?: number;
}

export interface PressQuestion {
  id: string;
  journalist: string;
  outlet: string;
  question: string;
  options: PressOption[];
}

export interface PressConference {
  id: string;
  type: PressConferenceType;
  title: string;
  subtitle: string;
  date: string;
  fixtureId?: string;
  targetPlayerId?: string;
  questions: PressQuestion[];
}

export interface PressConferenceRecord {
  id: string;
  type: PressConferenceType;
  title: string;
  date: string;
  headline: string;
  moraleDelta: number;
  boardDelta: number;
  fanDelta: number;
}

export interface TransferRecord {
  id: string;
  dateLabel: string;
  playerId: string;
  playerName: string;
  fromTeamId: string | null;
  toTeamId: string | null;
  fee: number;
  isAiTransfer?: boolean;
  isLoan?: boolean;
}

export interface IncomingOffer {
  id: string;
  offerType?: 'transfer' | 'loan';
  createdDate: string;
  expiresDate: string;
  buyerTeamId: string;
  playerId: string;
  offeredFee: number;
  maxWillingFee: number;
  wageSharePercent?: number;
  optionToBuy?: number;
  neededPosition: Position;
  reason: string;
  status: 'pending' | 'accepted' | 'rejected' | 'expired';
}

export interface ManagerJobOffer {
  id: string;
  kind: 'club' | 'national';
  createdDate: string;
  expiresDate: string;
  teamId?: string;
  nationalTeamId?: string;
  teamName: string;
  reason: string;
  startingConfidence: number;
  status: 'pending' | 'accepted' | 'rejected' | 'expired';
}

export type BoardObjectiveStatus = 'en_curso' | 'cumplido' | 'en_riesgo' | 'fallido';

export interface BoardObjective {
  id: string;
  title: string;
  description: string;
  category: 'Liga' | 'Economía' | 'Rendimiento' | 'Plantilla';
  priority: 'Crítico' | 'Alto' | 'Medio';
  targetLabel: string;
  currentLabel: string;
  progressPct: number;
  status: BoardObjectiveStatus;
  rewardBudget: number;
}

export type BoardRequestType =
  | 'transfer_budget'
  | 'wage_relief'
  | 'training_boost'
  | 'scouting_budget';

export interface BoardRequestRecord {
  id: string;
  date: string;
  type: BoardRequestType;
  title: string;
  requestedAmount?: number;
  amountGranted?: number;
  approved: boolean;
  boardResponse: string;
}

export interface BoardState {
  confidence: number; // 0..100
  fanSupport: number; // 0..100
  seasonObjectiveTargetPos: number;
  trainingFacilityLevel: number; // 1..5
  scoutingNetworkLevel?: number; // 1..5
  extraBudgetGrantedThisSeason: number;
  requestsThisSeason: number;
  lastRequestDate?: string | null;
  requestsHistory: BoardRequestRecord[];
  warningIssued?: boolean;
  warningMatchesRemaining?: number;
  sacked?: boolean;
  sackedDate?: string | null;
  sackedClubName?: string | null;
  sackedReason?: string | null;
  sackedCount?: number;
}

export type NewStadiumTierId = 'moderno' | 'elite' | 'coliseo';

export interface StadiumState {
  name: string;
  level: number; // 1..5
  capacity: number; // e.g. 3,200 .. 45,000
  condition: number; // 0..100
  ticketPrice: number; // PP per single match ticket (5..60)
  seasonTicketPrice: number; // PP per season pass (25..300)
  seasonTicketsSold: number; // active season ticket holders this season
  seasonTicketRevenueCollected: boolean; // whether current season passes were collected
  totalMatchdayRevenueSeason: number; // net PP earned from home match tickets this season
  totalSeasonTicketRevenueSeason: number; // net PP earned from season passes this season
  homeMatchesPlayedSeason: number;
  lastAttendance?: number;
  lastMatchRevenue?: number;
  renovationsCount: number;
  isNewBuiltStadium?: boolean;
}

export interface FacilitiesState {
  stadium: StadiumState;
  trainingGroundLevel: number; // 1..5 (synced with board.trainingFacilityLevel)
  infirmaryLevel: number; // 1..5
  totalInvested: number;
}

export interface NationalTeamStar {
  name: string;
  position: Position;
  ovr: number;
  signatureHissatsu: string;
}

export interface NationalTeam {
  id: string;
  name: string;
  country: string;
  flag: string;
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  rating: number;
  confederation: 'Asia' | 'Europa' | 'América' | 'África';
  coachName: string;
  stars: NationalTeamStar[];
  isJapan?: boolean;
}

export interface InternationalMatch {
  id: string;
  competitionId: string;
  stage: string; // 'Grupo A'..'Grupo H', 'Fase Asiática', 'Octavos', 'Cuartos', 'Semifinal', 'Final'
  date: string; // YYYY-MM-DD
  homeTeamId: string;
  awayTeamId: string;
  played: boolean;
  homeGoals: number;
  awayGoals: number;
  scorers: string[];
}

export interface InternationalCompetition {
  id: string;
  name: string;
  shortName: string;
  seasonLabel: string;
  type: 'world_cup' | 'continental';
  groupCount?: number;
  groups?: TournamentGroup[];
  groupAIds: string[];
  groupBIds: string[];
  matches: InternationalMatch[];
  championTeamId?: string | null;
  status: 'programada' | 'en_curso' | 'finalizada';
}

export interface InternationalChampionEntry {
  seasonLabel: string;
  competitionName: string;
  championTeamId: string;
  championName: string;
  championFlag: string;
}

export interface InternationalState {
  teams: NationalTeam[];
  competitions: InternationalCompetition[];
  japanCallupPlayerIds: string[]; // Legacy alias synced with local team call-up
  callupsByTeamId?: Record<string, string[]>; // Per-national-team call-ups filtered strictly by nationality
  managingJapan: boolean;
  managedNationalTeamId?: string | null;
  championsHistory: InternationalChampionEntry[];
}

export type ContinentalTier = 'champions' | 'europa' | 'conference';
export type ContinentalFormat = 'groups_knockout' | 'league_final' | 'knockout';

export interface ContinentalCompetitionTemplate {
  id: string;
  name: string;
  shortName: string;
  tier: ContinentalTier;
  format: ContinentalFormat;
  groupCount?: number; // 1..8 customizable groups for groups_knockout
  prizeMoney: number;
  winBonus: number;
  qualifyFromPos: number; // 1-indexed inclusive (e.g. 1)
  qualifyToPos: number; // 1-indexed inclusive (e.g. 4)
  sourceLeagueIds: string[]; // Empty = all domestic leagues in db.competitions
}

export interface ContinentalMatch {
  id: string;
  competitionId: string;
  stage: string; // 'Grupo A'..'Grupo H', 'Fase de Liga', 'Octavos', 'Cuartos', 'Semifinal', 'Final'
  matchday: number;
  date: string; // YYYY-MM-DD
  homeClubId: string;
  awayClubId: string;
  played: boolean;
  homeGoals: number;
  awayGoals: number;
  scorers: string[];
}

export interface ContinentalCompetition {
  id: string;
  templateId: string;
  name: string;
  shortName: string;
  tier: ContinentalTier;
  format: ContinentalFormat;
  groupCount?: number;
  groups?: TournamentGroup[];
  seasonLabel: string;
  prizeMoney: number;
  winBonus: number;
  qualifyFromPos: number;
  qualifyToPos: number;
  sourceLeagueIds: string[];
  qualifiedTeamIds: string[];
  groupAIds: string[];
  groupBIds: string[];
  matches: ContinentalMatch[];
  championClubId?: string | null;
  status: 'programada' | 'en_curso' | 'finalizada';
}

export interface ContinentalChampionEntry {
  seasonLabel: string;
  competitionName: string;
  tier: ContinentalTier;
  championClubId: string;
  championName: string;
}

export interface ContinentalState {
  competitions: ContinentalCompetition[];
  championsHistory: ContinentalChampionEntry[];
  qualificationNote: string;
}

export interface DomesticCupTemplate {
  id: string;
  name: string;
  shortName: string;
  leagueId: string; // Linked domestic league in db.competitions
  prizeMoney: number;
  roundWinBonus: number;
}

export interface DomesticCupChampionEntry {
  seasonLabel: string;
  cupId: string;
  cupName: string;
  championTeamId: string;
  championName: string;
}

export interface DomesticCupInstance {
  id: string; // e.g. cup_ff_2026
  templateId: string;
  name: string;
  shortName: string;
  leagueId: string;
  seasonLabel: string;
  prizeMoney: number;
  roundWinBonus: number;
  currentStageIndex: number; // 1 = opening round, increments up to Final
  championTeamId?: string | null;
  status: 'programada' | 'en_curso' | 'finalizada';
}

export interface DomesticCupsState {
  cups: DomesticCupInstance[];
  championsHistory: DomesticCupChampionEntry[];
}

export type CareerMode = 'club' | 'both' | 'national';

export interface CareerState {
  saveId?: string;
  updatedAt?: string;
  saveName: string;
  managerName: string;
  careerMode?: CareerMode;
  userTeamId: string;
  managedNationalTeamId?: string | null;
  season: number;
  seasonStartYear?: number; // 2026 for 2026/27
  currentDate?: string; // YYYY-MM-DD, starts 2026-07-01
  deadlineHour?: number | null; // 0..23 during Aug 31 or Jan 31 (last 24h hour-by-hour)
  currentRound: number;
  week: number;
  trainingFocus: TrainingFocus;
  trainingIntensity: TrainingIntensity;
  trainedThisWeek: boolean;
  weeklyTrainingPlan?: WeeklyTrainingSchedule;
  autoTraining?: boolean;
  lastTrainedDate?: string | null;
  trainingLog?: DailyTrainingLogEntry[];
  fixtures: Fixture[];
  inbox: InboxMessage[];
  transferHistory: TransferRecord[];
  incomingOffers?: IncomingOffer[];
  jobOffers?: ManagerJobOffer[];
  scoutedPlayers?: Record<string, ScoutingReport>;
  activeScouting?: ScoutingAssignment[];
  board?: BoardState;
  facilities?: FacilitiesState;
  international?: InternationalState;
  continental?: ContinentalState;
  domesticCups?: DomesticCupsState;
  pendingPressConferences?: PressConference[];
  pressHistory?: PressConferenceRecord[];
  database: GameDatabase;
}

export interface SaveSlotSummary {
  slotId: string;
  saveName: string;
  managerName: string;
  userTeamId: string;
  teamName: string;
  teamShortName: string;
  teamPrimaryColor: string;
  teamSecondaryColor: string;
  teamBadgeIcon: BadgeIcon;
  teamCustomBadgeUrl?: string;
  careerMode?: CareerMode;
  nationalTeamName?: string;
  nationalTeamFlag?: string;
  season: number;
  currentRound: number;
  week: number;
  databaseName: string;
  updatedAt: string;
}

export type AppScreen = 'title' | 'career' | 'editor_standalone';

export type ActiveTab =
  | 'dashboard'
  | 'squad'
  | 'tactics'
  | 'match'
  | 'competitions'
  | 'calendar'
  | 'training'
  | 'transfers'
  | 'scouting'
  | 'facilities'
  | 'board';

export interface StandingRow {
  teamId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
  form: ('W' | 'D' | 'L')[];
}

declare global {
  interface Window {
    electronAPI?: {
      isElectron: boolean;
      saveState: (slotName: string, data: string) => Promise<{ ok: boolean; path?: string }>;
      loadState: (slotName: string) => Promise<{ ok: boolean; data: string | null }>;
      listSaves?: () => Promise<{ ok: boolean; slots: Array<{ slotId: string; raw: string; mtimeMs: number }> }>;
      deleteSave?: (slotName: string) => Promise<{ ok: boolean }>;
      exportJson: (defaultFilename: string, content: string) => Promise<{ canceled: boolean; filePath?: string }>;
      importJson: () => Promise<{ canceled: boolean; content?: string; filePath?: string }>;
    };
  }
}
