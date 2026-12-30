import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  ArrowUpCircle,
  Building2,
  CheckCircle2,
  Coins,
  Dumbbell,
  Hammer,
  Heart,
  HeartPulse,
  Lock,
  Minus,
  Plus,
  Save,
  ShieldPlus,
  Sparkles,
  Ticket,
  TrendingUp,
  Users,
  Wrench,
} from 'lucide-react';
import { useGame } from '../../store/GameContext';
import { NewStadiumTierId } from '../../types/game';
import {
  createInitialFacilitiesState,
  estimateStadiumEconomics,
  getHomeMatchesPerSeason,
  getInfirmaryEffects,
  getStadiumRenovationPlan,
  getTrainingGroundEffects,
  INFIRMARY_TIERS,
  MAX_FACILITY_LEVEL,
  MAX_SEASON_TICKET_PRICE,
  MAX_TICKET_PRICE,
  MIN_SEASON_TICKET_PRICE,
  MIN_TICKET_PRICE,
  NEW_STADIUM_PROJECTS,
  STADIUM_LEVEL_META,
  TRAINING_GROUND_TIERS,
} from '../../engine/facilitiesEngine';
import { formatMoney } from '../../engine/utils';
import { getSeasonLabel } from '../../engine/calendarEngine';
import { TeamBadge } from '../Layout/TeamBadge';
import { PlayerAvatar } from '../Layout/PlayerAvatar';

type FacilitySubTab = 'stadium' | 'training' | 'infirmary';

export const FacilitiesView: React.FC = () => {
  const {
    career,
    userTeam,
    setActiveTab,
    openConfirmDialog,
    updateStadiumPrices,
    launchSeasonTicketCampaign,
    renovateStadium,
    buildNewStadium,
    upgradeTrainingGround,
    upgradeInfirmary,
  } = useGame();

  const [subTab, setSubTab] = useState<FacilitySubTab>('stadium');

  const facilities = useMemo(
    () =>
      career.facilities ||
      createInitialFacilitiesState(userTeam, career.board?.trainingFacilityLevel || 1),
    [career.facilities, userTeam, career.board?.trainingFacilityLevel]
  );

  const stadium = facilities.stadium;
  const trainingLevel = Math.max(
    facilities.trainingGroundLevel,
    career.board?.trainingFacilityLevel || 1
  );
  const infirmaryLevel = facilities.infirmaryLevel;
  const sym = career.database.rules.currencySymbol;
  const allowNegative = career.database.rules.allowNegativeBudget;
  const fanSupport = career.board?.fanSupport ?? 75;
  const seasonLabel = getSeasonLabel(career.seasonStartYear || 2026);
  const homeMatches = useMemo(() => getHomeMatchesPerSeason(career), [career]);

  // Local editable pricing sliders
  const [draftTicketPrice, setDraftTicketPrice] = useState<number>(stadium.ticketPrice);
  const [draftSeasonPrice, setDraftSeasonPrice] = useState<number>(stadium.seasonTicketPrice);

  useEffect(() => {
    setDraftTicketPrice(stadium.ticketPrice);
    setDraftSeasonPrice(stadium.seasonTicketPrice);
  }, [stadium.ticketPrice, stadium.seasonTicketPrice]);

  // Local New Stadium configurator
  const [selectedProjectId, setSelectedProjectId] = useState<NewStadiumTierId>('moderno');
  const [customStadiumName, setCustomStadiumName] = useState<string>(
    `Nuevo Estadio ${userTeam.shortName}`
  );

  const selectedProject =
    NEW_STADIUM_PROJECTS.find((p) => p.id === selectedProjectId) || NEW_STADIUM_PROJECTS[0];

  const pricingDirty =
    draftTicketPrice !== stadium.ticketPrice || draftSeasonPrice !== stadium.seasonTicketPrice;

  const economics = useMemo(
    () =>
      estimateStadiumEconomics(
        stadium,
        userTeam,
        fanSupport,
        homeMatches,
        draftTicketPrice,
        draftSeasonPrice
      ),
    [stadium, userTeam, fanSupport, homeMatches, draftTicketPrice, draftSeasonPrice]
  );

  const renovationPlan = useMemo(() => getStadiumRenovationPlan(stadium), [stadium]);
  const trainingEffects = useMemo(() => getTrainingGroundEffects(trainingLevel), [trainingLevel]);
  const infirmaryEffects = useMemo(() => getInfirmaryEffects(infirmaryLevel), [infirmaryLevel]);

  const currentTrainingTier =
    TRAINING_GROUND_TIERS.find((t) => t.level === trainingLevel) || TRAINING_GROUND_TIERS[0];
  const nextTrainingTier = TRAINING_GROUND_TIERS.find((t) => t.level === trainingLevel + 1);

  const currentInfirmaryTier =
    INFIRMARY_TIERS.find((t) => t.level === infirmaryLevel) || INFIRMARY_TIERS[0];
  const nextInfirmaryTier = INFIRMARY_TIERS.find((t) => t.level === infirmaryLevel + 1);

  const squadPlayers = useMemo(
    () =>
      career.database.players
        .filter((p) => p.teamId === userTeam.id)
        .sort((a, b) => a.fitness - b.fitness),
    [career.database.players, userTeam.id]
  );

  const avgFitness = squadPlayers.length
    ? Math.round(squadPlayers.reduce((s, p) => s + p.fitness, 0) / squadPlayers.length)
    : 100;
  const tiredPlayersCount = squadPlayers.filter((p) => p.fitness < 80).length;

  const stadiumLevelMeta = STADIUM_LEVEL_META[stadium.level] || STADIUM_LEVEL_META[1];
  const seasonTotalStadiumIncome =
    stadium.totalMatchdayRevenueSeason + stadium.totalSeasonTicketRevenueSeason;

  const canAfford = (cost: number) => allowNegative || userTeam.budget >= cost;

  const handleSavePrices = () => {
    updateStadiumPrices(draftTicketPrice, draftSeasonPrice);
  };

  const handleLaunchCampaign = () => {
    openConfirmDialog({
      title: 'Cerrar Campaña de Abonos',
      message: `¿Lanzar y cobrar ahora los abonos de la temporada ${seasonLabel} a ${formatMoney(draftSeasonPrice, sym)} por abono?`,
      detail: `Previsión: ${economics.projectedSeasonTickets.toLocaleString('es-ES')} abonados (${Math.round(
        (economics.projectedSeasonTickets / Math.max(1, stadium.capacity)) * 100
      )}% del aforo) · Beneficio neto estimado: +${formatMoney(economics.projectedSeasonNet, sym)}. Una vez cerrada, las futuras modificaciones de abono se aplicarán a la próxima temporada.`,
      confirmLabel: `Cobrar +${formatMoney(economics.projectedSeasonNet, sym)}`,
      variant: 'gold',
      onConfirm: () => {
        if (pricingDirty) {
          updateStadiumPrices(draftTicketPrice, draftSeasonPrice);
        }
        launchSeasonTicketCampaign();
      },
    });
  };

  const handleRenovateStadium = () => {
    if (!renovationPlan.canRenovate || !canAfford(renovationPlan.cost)) return;
    openConfirmDialog({
      title: `Renovar Estadio · ${stadium.name}`,
      message: `¿Confirmas "${renovationPlan.title}" por ${formatMoney(renovationPlan.cost, sym)}?`,
      detail: `Nuevo aforo: ${renovationPlan.nextCapacity.toLocaleString('es-ES')} plazas (${
        renovationPlan.capacityGain > 0
          ? `+${renovationPlan.capacityGain.toLocaleString('es-ES')}`
          : 'mantenimiento integral'
      }) · Nivel: Nv.${renovationPlan.nextLevel}/5 · Estado: 100% · Presupuesto restante: ${formatMoney(
        userTeam.budget - renovationPlan.cost,
        sym
      )}.`,
      confirmLabel: `Renovar (${formatMoney(renovationPlan.cost, sym)})`,
      variant: 'gold',
      onConfirm: () => renovateStadium(),
    });
  };

  const handleBuildNewStadium = () => {
    if (!canAfford(selectedProject.cost)) return;
    const finalName =
      customStadiumName.trim() || `Nuevo ${userTeam.shortName} ${selectedProject.defaultSuffix}`;
    openConfirmDialog({
      title: `Construir Nuevo Estadio · ${selectedProject.title}`,
      message: `¿Construir "${finalName}" (${selectedProject.capacity.toLocaleString('es-ES')} plazas · Nv.${selectedProject.level}) por ${formatMoney(selectedProject.cost, sym)}?`,
      detail: `Sustituirá a "${stadium.name}". Ganarás +${selectedProject.reputationBoost} de reputación, +${selectedProject.fanSupportBoost}% de apoyo de la afición y el estado arrancará al 100%. Presupuesto restante: ${formatMoney(
        userTeam.budget - selectedProject.cost,
        sym
      )}.`,
      confirmLabel: `Construir (${formatMoney(selectedProject.cost, sym)})`,
      variant: 'gold',
      onConfirm: () => buildNewStadium(selectedProject.id, finalName),
    });
  };

  const handleUpgradeTraining = () => {
    if (!nextTrainingTier || !canAfford(nextTrainingTier.cost)) return;
    openConfirmDialog({
      title: `Mejorar Campo de Entrenamiento · Nv.${nextTrainingTier.level}`,
      message: `¿Subir el Campo de Entrenamiento a "${nextTrainingTier.name}" (Nv.${nextTrainingTier.level}/5) por ${formatMoney(nextTrainingTier.cost, sym)}?`,
      detail: `Beneficios permanentes: ${nextTrainingTier.bonuses.join(' · ')}. Presupuesto restante: ${formatMoney(
        userTeam.budget - nextTrainingTier.cost,
        sym
      )}.`,
      confirmLabel: `Subir a Nv.${nextTrainingTier.level} (${formatMoney(nextTrainingTier.cost, sym)})`,
      variant: 'gold',
      onConfirm: () => upgradeTrainingGround(),
    });
  };

  const handleUpgradeInfirmary = () => {
    if (!nextInfirmaryTier || !canAfford(nextInfirmaryTier.cost)) return;
    openConfirmDialog({
      title: `Mejorar Enfermería · Nv.${nextInfirmaryTier.level}`,
      message: `¿Subir la Enfermería a "${nextInfirmaryTier.name}" (Nv.${nextInfirmaryTier.level}/5) por ${formatMoney(nextInfirmaryTier.cost, sym)}?`,
      detail: `Beneficios permanentes: ${nextInfirmaryTier.bonuses.join(' · ')}. Además, toda la plantilla recupera +5% de forma física de inmediato. Presupuesto restante: ${formatMoney(
        userTeam.budget - nextInfirmaryTier.cost,
        sym
      )}.`,
      confirmLabel: `Subir a Nv.${nextInfirmaryTier.level} (${formatMoney(nextInfirmaryTier.cost, sym)})`,
      variant: 'gold',
      onConfirm: () => upgradeInfirmary(),
    });
  };

  const namePresets = [
    `Nuevo Estadio ${userTeam.shortName}`,
    `${userTeam.name.replace('Instituto ', '')} Arena`,
    `Estadio Rayo Inazuma`,
    `Coliseo Fútbol Frontier`,
  ];

  return (
    <div className="p-6 max-w-[1550px] mx-auto space-y-5">
      {/* Top Hero Banner */}
      <div className="rounded-2xl n3ds-panel-gold p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <TeamBadge team={userTeam} size="lg" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Building2 size={20} className="text-yellow-300" />
              <h2 className="text-xl font-display font-black uppercase text-white n3ds-text-shadow">
                Instalaciones del Club · {userTeam.name}
              </h2>
              <span className="px-2.5 py-0.5 rounded bg-[#040d22] border border-sky-400/60 font-pixel text-[9px] text-sky-200">
                TEMP. {seasonLabel}
              </span>
            </div>
            <p className="text-xs text-sky-100/85 mt-1">
              Gestiona tu <strong>Estadio</strong> (entradas, abonos, reformas o nuevo recinto),{' '}
              <strong>Campo de Entrenamiento</strong> y <strong>Enfermería</strong>.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="px-4 py-2.5 rounded-xl bg-[#040d22] border-2 border-yellow-400/80 shadow-[0_3px_0_#020817]">
            <div className="text-[9px] font-pixel uppercase text-sky-300">PRESUPUESTO</div>
            <div className="text-base font-display font-black text-yellow-300 mt-0.5 flex items-center gap-1.5">
              <Coins size={15} /> {formatMoney(userTeam.budget, sym)}
            </div>
          </div>

          <div className="px-4 py-2.5 rounded-xl bg-[#040d22] border-2 border-emerald-400/70 shadow-[0_3px_0_#020817]">
            <div className="text-[9px] font-pixel uppercase text-sky-300">INGRESOS ESTADIO</div>
            <div className="text-base font-display font-black text-emerald-300 mt-0.5 flex items-center gap-1.5">
              <TrendingUp size={15} /> +{formatMoney(seasonTotalStadiumIncome, sym)}
            </div>
          </div>
        </div>
      </div>

      {/* 3 Interactive Facility Selector Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Card 1: Stadium */}
        <button
          type="button"
          onClick={() => setSubTab('stadium')}
          className={`p-4 rounded-2xl border-2 text-left transition cursor-pointer flex flex-col justify-between gap-3 ${
            subTab === 'stadium'
              ? 'n3ds-panel-gold scale-[1.01]'
              : 'n3ds-panel hover:border-sky-300'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-b from-amber-300 to-orange-600 border-2 border-yellow-100 flex items-center justify-center text-slate-950 shadow-[0_3px_0_#422006]">
                <Building2 size={22} />
              </div>
              <div>
                <div className="text-[9px] font-pixel uppercase text-yellow-300">ESTADIO</div>
                <div className="text-sm font-display font-black text-white leading-tight mt-0.5">
                  {stadium.name}
                </div>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded bg-[#040d22] border border-yellow-400/70 font-pixel text-[9px] text-yellow-300 shrink-0">
              NV.{stadium.level}/5
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-[11px] bg-[#040d22]/80 rounded-xl p-2.5 border border-sky-900/70">
            <div>
              <div className="text-[9px] text-sky-400 uppercase font-bold">Aforo</div>
              <div className="font-mono font-black text-white">
                {stadium.capacity.toLocaleString('es-ES')}
              </div>
            </div>
            <div>
              <div className="text-[9px] text-sky-400 uppercase font-bold">Entrada</div>
              <div className="font-mono font-black text-yellow-300">
                {stadium.ticketPrice} {sym}
              </div>
            </div>
            <div>
              <div className="text-[9px] text-sky-400 uppercase font-bold">Estado</div>
              <div
                className={`font-mono font-black ${
                  stadium.condition >= 80
                    ? 'text-emerald-300'
                    : stadium.condition >= 60
                    ? 'text-amber-300'
                    : 'text-rose-400'
                }`}
              >
                {stadium.condition}%
              </div>
            </div>
          </div>
        </button>

        {/* Card 2: Training Ground */}
        <button
          type="button"
          onClick={() => setSubTab('training')}
          className={`p-4 rounded-2xl border-2 text-left transition cursor-pointer flex flex-col justify-between gap-3 ${
            subTab === 'training'
              ? 'n3ds-panel-gold scale-[1.01]'
              : 'n3ds-panel hover:border-sky-300'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-b from-emerald-400 to-green-700 border-2 border-emerald-100 flex items-center justify-center text-slate-950 shadow-[0_3px_0_#052e16]">
                <Dumbbell size={22} />
              </div>
              <div>
                <div className="text-[9px] font-pixel uppercase text-emerald-300">
                  CAMPO DE ENTRENAMIENTO
                </div>
                <div className="text-sm font-display font-black text-white leading-tight mt-0.5">
                  {currentTrainingTier.name}
                </div>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded bg-[#040d22] border border-emerald-400/70 font-pixel text-[9px] text-emerald-300 shrink-0">
              NV.{trainingLevel}/5
            </span>
          </div>
          <div className="flex items-center justify-between text-[11px] bg-[#040d22]/80 rounded-xl p-2.5 border border-sky-900/70">
            <span className="text-sky-200">
              Bono crecimiento:{' '}
              <strong className="text-emerald-300">+{trainingEffects.growthBonusPct}%</strong>
            </span>
            <span className="text-yellow-300 font-bold">
              {nextTrainingTier ? `Mejora: ${formatMoney(nextTrainingTier.cost, sym)}` : 'NIVEL MÁX'}
            </span>
          </div>
        </button>

        {/* Card 3: Infirmary */}
        <button
          type="button"
          onClick={() => setSubTab('infirmary')}
          className={`p-4 rounded-2xl border-2 text-left transition cursor-pointer flex flex-col justify-between gap-3 ${
            subTab === 'infirmary'
              ? 'n3ds-panel-gold scale-[1.01]'
              : 'n3ds-panel hover:border-sky-300'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-b from-rose-400 to-red-700 border-2 border-rose-100 flex items-center justify-center text-white shadow-[0_3px_0_#450a0a]">
                <HeartPulse size={22} />
              </div>
              <div>
                <div className="text-[9px] font-pixel uppercase text-rose-300">ENFERMERÍA</div>
                <div className="text-sm font-display font-black text-white leading-tight mt-0.5">
                  {currentInfirmaryTier.name}
                </div>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded bg-[#040d22] border border-rose-400/70 font-pixel text-[9px] text-rose-300 shrink-0">
              NV.{infirmaryLevel}/5
            </span>
          </div>
          <div className="flex items-center justify-between text-[11px] bg-[#040d22]/80 rounded-xl p-2.5 border border-sky-900/70">
            <span className="text-sky-200">
              Recup. diaria:{' '}
              <strong className="text-rose-300">+{infirmaryEffects.dailyRecovery}%/día</strong>
            </span>
            <span className="text-yellow-300 font-bold">
              {nextInfirmaryTier
                ? `Mejora: ${formatMoney(nextInfirmaryTier.cost, sym)}`
                : 'NIVEL MÁX'}
            </span>
          </div>
        </button>
      </div>

      {/* ============================================================ */}
      {/* SUB-TAB 1: ESTADIO                                           */}
      {/* ============================================================ */}
      {subTab === 'stadium' && (
        <div className="space-y-5">
          {/* Stadium Overview Strip */}
          <div className="rounded-2xl n3ds-panel p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
            <div className="lg:col-span-5 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded bg-yellow-400 text-slate-950 font-pixel text-[9px]">
                  {stadiumLevelMeta.badge} · {stadiumLevelMeta.name}
                </span>
                {stadium.isNewBuiltStadium && (
                  <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/60 text-emerald-200 text-[10px] font-bold uppercase">
                    ✨ Estadio Nuevo
                  </span>
                )}
              </div>
              <h3 className="text-xl font-display font-black uppercase text-white n3ds-text-shadow">
                {stadium.name}
              </h3>
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-sky-300 font-semibold">Estado de conservación</span>
                  <span
                    className={`font-pixel text-[10px] ${
                      stadium.condition >= 80
                        ? 'text-emerald-300'
                        : stadium.condition >= 60
                        ? 'text-amber-300'
                        : 'text-rose-400'
                    }`}
                  >
                    {stadium.condition}%
                  </span>
                </div>
                <div className="h-3 rounded-sm n3ds-stat-track">
                  <div
                    className={`h-full n3ds-stat-fill ${
                      stadium.condition >= 80
                        ? 'bg-gradient-to-r from-emerald-400 to-green-500'
                        : stadium.condition >= 60
                        ? 'bg-gradient-to-r from-yellow-300 to-amber-500'
                        : 'bg-gradient-to-r from-rose-500 to-red-600'
                    }`}
                    style={{ width: `${stadium.condition}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-[#040d22] border border-sky-900">
                <div className="text-[9px] font-pixel text-sky-400">CAPACIDAD</div>
                <div className="text-base font-display font-black text-white mt-1">
                  {stadium.capacity.toLocaleString('es-ES')}
                </div>
                <div className="text-[10px] text-sky-300/80">espectadores</div>
              </div>

              <div className="p-3 rounded-xl bg-[#040d22] border border-sky-900">
                <div className="text-[9px] font-pixel text-sky-400">ABONADOS</div>
                <div className="text-base font-display font-black text-yellow-300 mt-1">
                  {(stadium.seasonTicketRevenueCollected
                    ? stadium.seasonTicketsSold
                    : economics.projectedSeasonTickets
                  ).toLocaleString('es-ES')}
                </div>
                <div className="text-[10px] text-sky-300/80">
                  {stadium.seasonTicketRevenueCollected ? 'confirmados' : 'estimados'}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#040d22] border border-sky-900">
                <div className="text-[9px] font-pixel text-sky-400">TAQUILLA TEMP.</div>
                <div className="text-base font-display font-black text-emerald-300 mt-1">
                  +{formatMoney(stadium.totalMatchdayRevenueSeason, sym)}
                </div>
                <div className="text-[10px] text-sky-300/80">
                  {stadium.homeMatchesPlayedSeason} part. local
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#040d22] border border-sky-900">
                <div className="text-[9px] font-pixel text-sky-400">ÚLT. ASISTENCIA</div>
                <div className="text-base font-display font-black text-sky-200 mt-1">
                  {stadium.lastAttendance
                    ? stadium.lastAttendance.toLocaleString('es-ES')
                    : `${economics.projectedOccupancyPct}%`}
                </div>
                <div className="text-[10px] text-sky-300/80">
                  {stadium.lastMatchRevenue !== undefined
                    ? `+${formatMoney(stadium.lastMatchRevenue, sym)}`
                    : 'previsión'}
                </div>
              </div>
            </div>
          </div>

          {/* Pricing Section: Entradas & Abonos */}
          <div className="rounded-2xl n3ds-panel p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sky-800/70 pb-3">
              <div>
                <h3 className="text-base font-display font-black uppercase text-yellow-300 flex items-center gap-2">
                  <Ticket size={18} /> Precios de Entradas y Abonos
                </h3>
                <p className="text-xs text-sky-200/80 mt-0.5">
                  Ajusta el precio de las entradas por partido y el abono anual. Precios justos llenan las gradas y suben el apoyo de la afición ({fanSupport}%).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {!stadium.seasonTicketRevenueCollected && (
                  <button
                    type="button"
                    onClick={handleLaunchCampaign}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs n3ds-btn n3ds-btn-green cursor-pointer"
                  >
                    <Coins size={15} />
                    Cobrar Abonos (+{formatMoney(economics.projectedSeasonNet, sym)})
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSavePrices}
                  disabled={!pricingDirty}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs n3ds-btn cursor-pointer ${
                    pricingDirty
                      ? 'n3ds-btn-gold'
                      : 'bg-slate-800 border-slate-700 text-slate-400 cursor-not-allowed opacity-60'
                  }`}
                >
                  <Save size={15} />
                  {pricingDirty ? 'Guardar Tarifas' : 'Tarifas Guardadas'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Single-Match Ticket Price Control */}
              <div className="p-4 rounded-xl bg-[#040d22] border-2 border-[#2563eb] space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-pixel uppercase text-sky-300">
                      ENTRADA POR PARTIDO
                    </div>
                    <div className={`text-xs font-bold mt-0.5 ${economics.ticketReaction.colorClass}`}>
                      {economics.ticketReaction.label}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setDraftTicketPrice((p) => Math.max(MIN_TICKET_PRICE, p - 1))
                      }
                      className="w-8 h-8 rounded-lg bg-[#0d2459] hover:bg-[#193b88] border border-sky-400/60 flex items-center justify-center text-white cursor-pointer"
                    >
                      <Minus size={14} />
                    </button>
                    <div className="min-w-[84px] text-center px-3 py-1.5 rounded-lg bg-[#0a1d47] border-2 border-yellow-400 font-pixel text-xs text-yellow-300">
                      {draftTicketPrice} {sym}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setDraftTicketPrice((p) => Math.min(MAX_TICKET_PRICE, p + 1))
                      }
                      className="w-8 h-8 rounded-lg bg-[#0d2459] hover:bg-[#193b88] border border-sky-400/60 flex items-center justify-center text-white cursor-pointer"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <input
                    type="range"
                    min={MIN_TICKET_PRICE}
                    max={MAX_TICKET_PRICE}
                    step={1}
                    value={draftTicketPrice}
                    onChange={(e) => setDraftTicketPrice(Number(e.target.value))}
                    className="w-full accent-yellow-400 cursor-pointer h-2.5"
                  />
                  <div className="flex items-center justify-between text-[10px] font-mono text-sky-300/80">
                    <span>Mín: {MIN_TICKET_PRICE} {sym}</span>
                    <span>Recomendado: {economics.fairTicketPrice} {sym}</span>
                    <span>Máx: {MAX_TICKET_PRICE} {sym}</span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-sky-900/80 text-xs">
                  <div>
                    <div className="text-[10px] text-sky-400">Asistencia est.</div>
                    <div className="font-bold text-white">
                      {economics.projectedMatchAttendance.toLocaleString('es-ES')} ({economics.projectedOccupancyPct}%)
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-sky-400">Taquilla bruta</div>
                    <div className="font-bold text-sky-200">
                      {formatMoney(economics.projectedMatchGross, sym)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-sky-400">Neto / partido</div>
                    <div className="font-bold text-emerald-300">
                      +{formatMoney(economics.projectedMatchNet, sym)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Season Pass Price Control */}
              <div className="p-4 rounded-xl bg-[#040d22] border-2 border-[#2563eb] space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-pixel uppercase text-sky-300">
                      ABONO DE TEMPORADA
                    </div>
                    <div
                      className={`text-xs font-bold mt-0.5 ${economics.seasonTicketReaction.colorClass}`}
                    >
                      {economics.seasonTicketReaction.label}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setDraftSeasonPrice((p) => Math.max(MIN_SEASON_TICKET_PRICE, p - 5))
                      }
                      className="w-8 h-8 rounded-lg bg-[#0d2459] hover:bg-[#193b88] border border-sky-400/60 flex items-center justify-center text-white cursor-pointer"
                    >
                      <Minus size={14} />
                    </button>
                    <div className="min-w-[94px] text-center px-3 py-1.5 rounded-lg bg-[#0a1d47] border-2 border-yellow-400 font-pixel text-xs text-yellow-300">
                      {draftSeasonPrice} {sym}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setDraftSeasonPrice((p) => Math.min(MAX_SEASON_TICKET_PRICE, p + 5))
                      }
                      className="w-8 h-8 rounded-lg bg-[#0d2459] hover:bg-[#193b88] border border-sky-400/60 flex items-center justify-center text-white cursor-pointer"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <input
                    type="range"
                    min={MIN_SEASON_TICKET_PRICE}
                    max={MAX_SEASON_TICKET_PRICE}
                    step={5}
                    value={draftSeasonPrice}
                    onChange={(e) => setDraftSeasonPrice(Number(e.target.value))}
                    className="w-full accent-yellow-400 cursor-pointer h-2.5"
                  />
                  <div className="flex items-center justify-between text-[10px] font-mono text-sky-300/80">
                    <span>Mín: {MIN_SEASON_TICKET_PRICE} {sym}</span>
                    <span>Recomendado: {economics.fairSeasonTicketPrice} {sym}</span>
                    <span>Máx: {MAX_SEASON_TICKET_PRICE} {sym}</span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-sky-900/80 text-xs">
                  <div>
                    <div className="text-[10px] text-sky-400">Abonados est.</div>
                    <div className="font-bold text-white">
                      {economics.projectedSeasonTickets.toLocaleString('es-ES')} /{' '}
                      {economics.maxSeasonTicketSlots.toLocaleString('es-ES')}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-sky-400">Campaña bruta</div>
                    <div className="font-bold text-sky-200">
                      {formatMoney(economics.projectedSeasonGross, sym)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-sky-400">Neto / temp.</div>
                    <div className="font-bold text-emerald-300">
                      +{formatMoney(economics.projectedSeasonNet, sym)}
                    </div>
                  </div>
                </div>

                {stadium.seasonTicketRevenueCollected && (
                  <div className="text-[11px] text-emerald-300 bg-emerald-500/10 border border-emerald-500/35 rounded-lg px-3 py-1.5 flex items-center gap-1.5">
                    <CheckCircle2 size={13} className="shrink-0" />
                    <span>
                      Abonos de esta temporada ya cobrados (+
                      {formatMoney(stadium.totalSeasonTicketRevenueSeason, sym)}). Los cambios se
                      aplicarán a la próxima temporada.
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-xl bg-[#05122f] border border-sky-800/70 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-sky-200">
                Previsión total anual del estadio ({homeMatches} partidos en casa + abonos, tras gastos operativos):
              </span>
              <span className="font-pixel text-xs text-emerald-300">
                +{formatMoney(economics.projectedAnnualTotalNet, sym)} / TEMP.
              </span>
            </div>
          </div>

          {/* Stadium Construction: Renovate vs Build New */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Option A: Renovate Current Stadium */}
            <div className="lg:col-span-5 rounded-2xl n3ds-panel p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 border-b border-sky-800/70 pb-3">
                  <h3 className="text-base font-display font-black uppercase text-sky-300 flex items-center gap-2">
                    <Wrench size={18} /> Renovar Estadio
                  </h3>
                  <span className="px-2 py-0.5 rounded bg-[#040d22] border border-sky-500/50 text-[10px] font-bold text-sky-200">
                    Reformas: {stadium.renovationsCount}
                  </span>
                </div>

                <div className="p-4 rounded-xl bg-[#040d22] border border-sky-900 space-y-2.5">
                  <div className="text-sm font-display font-black text-white">
                    {renovationPlan.title}
                  </div>
                  <p className="text-xs text-sky-200/80 leading-relaxed">
                    {renovationPlan.description}
                  </p>

                  {renovationPlan.canRenovate ? (
                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-sky-900/80 text-xs">
                      <div>
                        <span className="text-sky-400 text-[10px] block">Nuevo Aforo</span>
                        <strong className="text-white">
                          {renovationPlan.nextCapacity.toLocaleString('es-ES')} plazas
                        </strong>
                        {renovationPlan.capacityGain > 0 && (
                          <span className="text-emerald-300 font-bold ml-1">
                            (+{renovationPlan.capacityGain.toLocaleString('es-ES')})
                          </span>
                        )}
                      </div>
                      <div>
                        <span className="text-sky-400 text-[10px] block">Nivel y Estado</span>
                        <strong className="text-yellow-300">
                          Nv.{renovationPlan.nextLevel}/5 · 100%
                        </strong>
                      </div>
                      <div>
                        <span className="text-sky-400 text-[10px] block">Bonos Club</span>
                        <strong className="text-emerald-300">
                          +{renovationPlan.reputationBoost} Rep · +{renovationPlan.fanSupportBoost}% Afición
                        </strong>
                      </div>
                      <div>
                        <span className="text-sky-400 text-[10px] block">Coste Reforma</span>
                        <strong className="text-yellow-300 font-mono">
                          {formatMoney(renovationPlan.cost, sym)}
                        </strong>
                      </div>
                    </div>
                  ) : (
                    <div className="text-xs text-amber-300 bg-amber-500/10 border border-amber-400/40 rounded-lg p-2.5">
                      {renovationPlan.blockedReason}
                    </div>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={handleRenovateStadium}
                disabled={!renovationPlan.canRenovate || !canAfford(renovationPlan.cost)}
                className={`w-full flex items-center justify-center gap-2 py-3 rounded-xl text-xs n3ds-btn cursor-pointer ${
                  renovationPlan.canRenovate && canAfford(renovationPlan.cost)
                    ? 'n3ds-btn-blue'
                    : 'bg-slate-800 border-slate-700 text-slate-400 cursor-not-allowed opacity-60'
                }`}
              >
                <Wrench size={15} />
                {!renovationPlan.canRenovate
                  ? 'Estadio Renovado al Máximo'
                  : !canAfford(renovationPlan.cost)
                  ? `Faltan ${formatMoney(renovationPlan.cost - userTeam.budget, sym)}`
                  : `Renovar Estadio (${formatMoney(renovationPlan.cost, sym)})`}
              </button>
            </div>

            {/* Option B: Build a Brand New Stadium */}
            <div className="lg:col-span-7 rounded-2xl n3ds-panel-gold p-5 flex flex-col justify-between gap-4">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-yellow-500/40 pb-3">
                  <div>
                    <h3 className="text-base font-display font-black uppercase text-yellow-300 flex items-center gap-2">
                      <Hammer size={18} /> Construir un Estadio Nuevo
                    </h3>
                    <p className="text-xs text-sky-100/80 mt-0.5">
                      Diseña un recinto desde cero con nombre propio y gran capacidad para disparar tus ingresos.
                    </p>
                  </div>
                </div>

                {/* Custom Stadium Name Input */}
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-pixel uppercase text-sky-200">
                    NOMBRE DEL NUEVO ESTADIO
                  </label>
                  <input
                    type="text"
                    maxLength={48}
                    value={customStadiumName}
                    onChange={(e) => setCustomStadiumName(e.target.value)}
                    placeholder={`Ej: Nuevo Estadio ${userTeam.shortName}`}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#040d22] border-2 border-[#2563eb] focus:border-yellow-400 outline-none text-sm font-display font-bold text-white"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {namePresets.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setCustomStadiumName(preset)}
                        className="px-2 py-0.5 rounded bg-[#05122f] hover:bg-[#102b63] border border-sky-500/40 text-[10px] font-bold text-sky-200 cursor-pointer"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 3 Project Tiers */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {NEW_STADIUM_PROJECTS.map((proj) => {
                    const active = selectedProjectId === proj.id;
                    const affordable = canAfford(proj.cost);
                    return (
                      <button
                        key={proj.id}
                        type="button"
                        onClick={() => setSelectedProjectId(proj.id)}
                        className={`p-3 rounded-xl border-2 text-left transition cursor-pointer flex flex-col justify-between gap-2 ${
                          active
                            ? 'bg-gradient-to-b from-blue-800/70 to-[#061534] border-yellow-300 shadow-[0_3px_0_#422006]'
                            : 'bg-[#040d22] border-[#1e40af]/70 hover:border-sky-400'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-pixel text-[8px] px-1.5 py-0.5 rounded bg-yellow-400/20 border border-yellow-400/60 text-yellow-300">
                              NV.{proj.level}
                            </span>
                            {active && (
                              <Sparkles size={13} className="text-yellow-300 shrink-0" />
                            )}
                          </div>
                          <div className="text-xs font-display font-black uppercase text-white mt-1.5">
                            {proj.title}
                          </div>
                          <div className="text-[11px] font-mono font-bold text-sky-300 mt-0.5">
                            {proj.capacity.toLocaleString('es-ES')} plazas
                          </div>
                          <p className="text-[10px] text-sky-200/75 mt-1 leading-snug">
                            {proj.subtitle}
                          </p>
                        </div>

                        <div className="pt-2 border-t border-sky-900/80 space-y-0.5">
                          <div className="text-[10px] text-emerald-300 font-bold">
                            +{proj.reputationBoost} Rep · +{proj.fanSupportBoost}% Afición
                          </div>
                          <div
                            className={`text-xs font-mono font-black ${
                              affordable ? 'text-yellow-300' : 'text-rose-400'
                            }`}
                          >
                            {formatMoney(proj.cost, sym)}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={handleBuildNewStadium}
                disabled={!canAfford(selectedProject.cost)}
                className={`w-full flex items-center justify-center gap-2 py-3 rounded-xl text-xs n3ds-btn cursor-pointer ${
                  canAfford(selectedProject.cost)
                    ? 'n3ds-btn-gold'
                    : 'bg-slate-800 border-slate-700 text-slate-400 cursor-not-allowed opacity-60'
                }`}
              >
                <Hammer size={15} />
                {canAfford(selectedProject.cost)
                  ? `Construir "${customStadiumName.trim() || selectedProject.title}" (${formatMoney(selectedProject.cost, sym)})`
                  : `Presupuesto insuficiente (faltan ${formatMoney(selectedProject.cost - userTeam.budget, sym)})`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* SUB-TAB 2: CAMPO DE ENTRENAMIENTO                            */}
      {/* ============================================================ */}
      {subTab === 'training' && (
        <div className="space-y-5">
          <div className="rounded-2xl n3ds-panel p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Dumbbell size={20} className="text-emerald-400" />
                <h3 className="text-lg font-display font-black uppercase text-white">
                  {currentTrainingTier.name}
                </h3>
                <span className="px-2.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400 text-emerald-200 font-pixel text-[9px]">
                  NIVEL {trainingLevel} / {MAX_FACILITY_LEVEL}
                </span>
              </div>
              <p className="text-xs text-sky-200/85 max-w-2xl">{currentTrainingTier.summary}</p>
              <div className="flex flex-wrap gap-2 pt-1">
                <span className="px-2.5 py-1 rounded-lg bg-[#040d22] border border-emerald-500/40 text-xs font-bold text-emerald-300">
                  ⚡ +{trainingEffects.growthBonusPct}% crecimiento diario
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-[#040d22] border border-sky-500/40 text-xs font-bold text-sky-200">
                  🛡️ -{trainingEffects.intenseFatigueReduction}% fatiga en sesiones intensas
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-[#040d22] border border-purple-500/40 text-xs font-bold text-purple-300">
                  ✨ +{Math.round(trainingEffects.pePtBonus * 100)}% prob. mejora PE/PT
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setActiveTab('training')}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs n3ds-btn n3ds-btn-steel cursor-pointer"
              >
                Ir al Plan Semanal <ArrowRight size={14} />
              </button>

              {nextTrainingTier ? (
                <button
                  type="button"
                  onClick={handleUpgradeTraining}
                  disabled={!canAfford(nextTrainingTier.cost)}
                  className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs n3ds-btn cursor-pointer ${
                    canAfford(nextTrainingTier.cost)
                      ? 'n3ds-btn-gold'
                      : 'bg-slate-800 border-slate-700 text-slate-400 cursor-not-allowed opacity-60'
                  }`}
                >
                  <ArrowUpCircle size={16} />
                  {canAfford(nextTrainingTier.cost)
                    ? `Subir a Nivel ${nextTrainingTier.level} (${formatMoney(nextTrainingTier.cost, sym)})`
                    : `Necesitas ${formatMoney(nextTrainingTier.cost, sym)}`}
                </button>
              ) : (
                <div className="px-4 py-2.5 rounded-xl bg-emerald-500/20 border-2 border-emerald-400 text-emerald-200 font-pixel text-[10px]">
                  ★ NIVEL MÁXIMO ALCANZADO
                </div>
              )}
            </div>
          </div>

          {/* 5-Level Progression Roadmap */}
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3.5">
            {TRAINING_GROUND_TIERS.map((tier) => {
              const unlocked = tier.level <= trainingLevel;
              const isCurrent = tier.level === trainingLevel;
              const isNext = tier.level === trainingLevel + 1;
              return (
                <div
                  key={tier.level}
                  className={`rounded-2xl p-4 border-2 flex flex-col justify-between gap-3 ${
                    isCurrent
                      ? 'n3ds-panel-gold'
                      : unlocked
                      ? 'bg-emerald-950/35 border-emerald-500/50'
                      : isNext
                      ? 'bg-[#0b1f4c] border-sky-400'
                      : 'bg-[#040d22]/85 border-slate-800 opacity-75'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-pixel text-[9px] text-yellow-300">
                        NV. {tier.level}
                      </span>
                      {isCurrent ? (
                        <span className="px-1.5 py-0.5 rounded bg-yellow-400 text-slate-950 font-pixel text-[7px]">
                          ACTUAL
                        </span>
                      ) : unlocked ? (
                        <CheckCircle2 size={15} className="text-emerald-400" />
                      ) : isNext ? (
                        <span className="px-1.5 py-0.5 rounded bg-sky-400 text-slate-950 font-pixel text-[7px]">
                          SIGUIENTE
                        </span>
                      ) : (
                        <Lock size={14} className="text-slate-500" />
                      )}
                    </div>

                    <div className="text-sm font-display font-black text-white leading-tight">
                      {tier.name}
                    </div>
                    <p className="text-[11px] text-sky-200/75 leading-snug">{tier.summary}</p>

                    <ul className="space-y-1 pt-1">
                      {tier.bonuses.map((b, i) => (
                        <li
                          key={i}
                          className="text-[11px] text-emerald-300 font-semibold flex items-start gap-1.5"
                        >
                          <span>•</span>
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-2 border-t border-white/10">
                    {tier.level === 1 ? (
                      <div className="text-[10px] font-bold text-sky-300 uppercase">Nivel Inicial</div>
                    ) : unlocked ? (
                      <div className="text-[10px] font-bold text-emerald-300 uppercase">
                        ✓ Completado
                      </div>
                    ) : isNext ? (
                      <button
                        type="button"
                        onClick={handleUpgradeTraining}
                        disabled={!canAfford(tier.cost)}
                        className={`w-full py-2 rounded-lg text-[11px] n3ds-btn cursor-pointer ${
                          canAfford(tier.cost)
                            ? 'n3ds-btn-green'
                            : 'bg-slate-800 border-slate-700 text-slate-400 cursor-not-allowed opacity-60'
                        }`}
                      >
                        Subir · {formatMoney(tier.cost, sym)}
                      </button>
                    ) : (
                      <div className="text-xs font-mono font-bold text-sky-300/70">
                        Coste: {formatMoney(tier.cost, sym)}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* SUB-TAB 3: ENFERMERÍA                                        */}
      {/* ============================================================ */}
      {subTab === 'infirmary' && (
        <div className="space-y-5">
          {/* Infirmary Hero + Upgrade CTA */}
          <div className="rounded-2xl n3ds-panel p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <HeartPulse size={20} className="text-rose-400" />
                <h3 className="text-lg font-display font-black uppercase text-white">
                  {currentInfirmaryTier.name}
                </h3>
                <span className="px-2.5 py-0.5 rounded bg-rose-500/20 border border-rose-400 text-rose-200 font-pixel text-[9px]">
                  NIVEL {infirmaryLevel} / {MAX_FACILITY_LEVEL}
                </span>
              </div>
              <p className="text-xs text-sky-200/85 max-w-2xl">{currentInfirmaryTier.summary}</p>
              <div className="flex flex-wrap gap-2 pt-1">
                <span className="px-2.5 py-1 rounded-lg bg-[#040d22] border border-rose-500/40 text-xs font-bold text-rose-300">
                  ❤️ +{infirmaryEffects.dailyRecovery}% recuperación diaria
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-[#040d22] border border-emerald-500/40 text-xs font-bold text-emerald-300">
                  🛡️ -{Math.round((1 - infirmaryEffects.matchFatigueMultiplier) * 100)}% desgaste en partidos
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-[#040d22] border border-sky-500/40 text-xs font-bold text-sky-200">
                  🛌 +{infirmaryEffects.restDayRecovery}% forma en días de descanso
                </span>
              </div>
            </div>

            {nextInfirmaryTier ? (
              <button
                type="button"
                onClick={handleUpgradeInfirmary}
                disabled={!canAfford(nextInfirmaryTier.cost)}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs n3ds-btn cursor-pointer ${
                  canAfford(nextInfirmaryTier.cost)
                    ? 'n3ds-btn-gold'
                    : 'bg-slate-800 border-slate-700 text-slate-400 cursor-not-allowed opacity-60'
                }`}
              >
                <ArrowUpCircle size={16} />
                {canAfford(nextInfirmaryTier.cost)
                  ? `Subir a Nivel ${nextInfirmaryTier.level} (${formatMoney(nextInfirmaryTier.cost, sym)})`
                  : `Necesitas ${formatMoney(nextInfirmaryTier.cost, sym)}`}
              </button>
            ) : (
              <div className="px-4 py-2.5 rounded-xl bg-emerald-500/20 border-2 border-emerald-400 text-emerald-200 font-pixel text-[10px]">
                ★ NIVEL MÁXIMO ALCANZADO
              </div>
            )}
          </div>

          {/* 5-Level Infirmary Progression Roadmap */}
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3.5">
            {INFIRMARY_TIERS.map((tier) => {
              const unlocked = tier.level <= infirmaryLevel;
              const isCurrent = tier.level === infirmaryLevel;
              const isNext = tier.level === infirmaryLevel + 1;
              return (
                <div
                  key={tier.level}
                  className={`rounded-2xl p-4 border-2 flex flex-col justify-between gap-3 ${
                    isCurrent
                      ? 'n3ds-panel-gold'
                      : unlocked
                      ? 'bg-rose-950/35 border-rose-400/50'
                      : isNext
                      ? 'bg-[#0b1f4c] border-sky-400'
                      : 'bg-[#040d22]/85 border-slate-800 opacity-75'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-pixel text-[9px] text-yellow-300">
                        NV. {tier.level}
                      </span>
                      {isCurrent ? (
                        <span className="px-1.5 py-0.5 rounded bg-yellow-400 text-slate-950 font-pixel text-[7px]">
                          ACTUAL
                        </span>
                      ) : unlocked ? (
                        <CheckCircle2 size={15} className="text-emerald-400" />
                      ) : isNext ? (
                        <span className="px-1.5 py-0.5 rounded bg-sky-400 text-slate-950 font-pixel text-[7px]">
                          SIGUIENTE
                        </span>
                      ) : (
                        <Lock size={14} className="text-slate-500" />
                      )}
                    </div>

                    <div className="text-sm font-display font-black text-white leading-tight">
                      {tier.name}
                    </div>
                    <p className="text-[11px] text-sky-200/75 leading-snug">{tier.summary}</p>

                    <ul className="space-y-1 pt-1">
                      {tier.bonuses.map((b, i) => (
                        <li
                          key={i}
                          className="text-[11px] text-rose-200 font-semibold flex items-start gap-1.5"
                        >
                          <span>•</span>
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-2 border-t border-white/10">
                    {tier.level === 1 ? (
                      <div className="text-[10px] font-bold text-sky-300 uppercase">Nivel Inicial</div>
                    ) : unlocked ? (
                      <div className="text-[10px] font-bold text-emerald-300 uppercase">
                        ✓ Completado
                      </div>
                    ) : isNext ? (
                      <button
                        type="button"
                        onClick={handleUpgradeInfirmary}
                        disabled={!canAfford(tier.cost)}
                        className={`w-full py-2 rounded-lg text-[11px] n3ds-btn cursor-pointer ${
                          canAfford(tier.cost)
                            ? 'n3ds-btn-green'
                            : 'bg-slate-800 border-slate-700 text-slate-400 cursor-not-allowed opacity-60'
                        }`}
                      >
                        Subir · {formatMoney(tier.cost, sym)}
                      </button>
                    ) : (
                      <div className="text-xs font-mono font-bold text-sky-300/70">
                        Coste: {formatMoney(tier.cost, sym)}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Squad Physical Status Monitor */}
          <div className="rounded-2xl n3ds-panel p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-800/70 pb-3">
              <div className="flex items-center gap-2">
                <Activity size={18} className="text-rose-400" />
                <h4 className="text-sm font-display font-black uppercase text-white">
                  Parte Médico y Estado Físico de la Plantilla
                </h4>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="inline-flex items-center gap-1.5 text-sky-200">
                  <ShieldPlus size={14} className="text-emerald-400" />
                  Forma media: <strong className="text-emerald-300">{avgFitness}%</strong>
                </span>
                <span className="inline-flex items-center gap-1.5 text-sky-200">
                  <Users size={14} className="text-amber-300" />
                  Con fatiga (&lt;80%):{' '}
                  <strong className={tiredPlayersCount > 0 ? 'text-amber-300' : 'text-emerald-300'}>
                    {tiredPlayersCount}
                  </strong>
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {squadPlayers.map((p) => {
                const status =
                  p.fitness >= 85
                    ? { label: 'Óptimo', cls: 'text-emerald-300', bar: 'from-emerald-400 to-green-500' }
                    : p.fitness >= 68
                    ? { label: 'Cansado', cls: 'text-amber-300', bar: 'from-yellow-300 to-amber-500' }
                    : { label: 'Fatigado', cls: 'text-rose-400', bar: 'from-rose-500 to-red-600' };
                return (
                  <div
                    key={p.id}
                    className="p-3 rounded-xl bg-[#040d22] border border-sky-900/90 flex items-center gap-3"
                  >
                    <PlayerAvatar player={p} kitColor={userTeam.primaryColor} size="sm" />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-display font-bold text-white truncate">
                          {p.name}
                        </span>
                        <span className={`text-[10px] font-bold shrink-0 ${status.cls}`}>
                          {p.fitness}%
                        </span>
                      </div>
                      <div className="h-2 rounded-sm n3ds-stat-track">
                        <div
                          className={`h-full n3ds-stat-fill bg-gradient-to-r ${status.bar}`}
                          style={{ width: `${p.fitness}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-sky-400">
                        <span>{p.position} · #{p.number}</span>
                        <span className={`font-semibold inline-flex items-center gap-1 ${status.cls}`}>
                          <Heart size={9} /> {status.label}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
