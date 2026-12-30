import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Binoculars,
  Building2,
  CheckCircle2,
  Coins,
  Dumbbell,
  Handshake,
  Heart,
  History,
  Landmark,
  LifeBuoy,
  ShieldCheck,
  SlidersHorizontal,
  Target,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { useGame } from '../../store/GameContext';
import { BoardObjective, BoardRequestType } from '../../types/game';
import {
  BOARD_IMMEDIATE_SACK_THRESHOLD,
  BOARD_SAFE_RECOVERY_THRESHOLD,
  BOARD_ULTIMATUM_THRESHOLD,
  createInitialBoardState,
  evaluateBoardEffortPreview,
  evaluateBoardObjectives,
  getBoardDestinationOptions,
  getBoardVerdict,
  MAX_FINANCIAL_REQUESTS_PER_SEASON,
} from '../../engine/boardEngine';
import { formatMoney } from '../../engine/utils';
import { formatShortDate, getSeasonLabel } from '../../engine/calendarEngine';
import { TeamBadge } from '../Layout/TeamBadge';

export const BoardView: React.FC = () => {
  const { career, userTeam, requestBoardEffort, openConfirmDialog } = useGame();

  const board = useMemo(
    () =>
      career.board ||
      createInitialBoardState(userTeam, career.database.teams, career.database.players),
    [career.board, userTeam, career.database.teams, career.database.players]
  );

  const objectives = useMemo(() => evaluateBoardObjectives(career), [career]);
  const destinationOptions = useMemo(() => getBoardDestinationOptions(career), [career]);
  const verdict = getBoardVerdict(board.confidence);
  const sym = career.database.rules.currencySymbol;
  const seasonLabel = getSeasonLabel(career.seasonStartYear || 2026);

  const [selectedDest, setSelectedDest] = useState<BoardRequestType>('transfer_budget');
  const currentOpt =
    destinationOptions.find((o) => o.type === selectedDest) || destinationOptions[0];
  const [sliderAmount, setSliderAmount] = useState<number>(currentOpt.defaultAmount);

  // Clamp slider when switching destination or when bounds change
  useEffect(() => {
    setSliderAmount((prev) => {
      if (prev < currentOpt.minAmount || prev > currentOpt.maxAmount) {
        return currentOpt.defaultAmount;
      }
      return Math.round(prev / currentOpt.step) * currentOpt.step;
    });
  }, [currentOpt.type, currentOpt.minAmount, currentOpt.maxAmount, currentOpt.defaultAmount, currentOpt.step]);

  const evaluation = useMemo(
    () => evaluateBoardEffortPreview(career, selectedDest, sliderAmount),
    [career, selectedDest, sliderAmount]
  );

  const statusMeta: Record<
    BoardObjective['status'],
    { label: string; cls: string; bar: string }
  > = {
    cumplido: {
      label: 'Cumplido',
      cls: 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200',
      bar: 'bg-gradient-to-r from-emerald-400 to-green-500',
    },
    en_curso: {
      label: 'En curso',
      cls: 'bg-sky-500/20 border-sky-400/70 text-sky-200',
      bar: 'bg-gradient-to-r from-sky-400 to-blue-500',
    },
    en_riesgo: {
      label: 'En riesgo',
      cls: 'bg-amber-500/20 border-amber-400/70 text-amber-200',
      bar: 'bg-gradient-to-r from-amber-400 to-orange-500',
    },
    fallido: {
      label: 'En peligro',
      cls: 'bg-rose-500/20 border-rose-400/70 text-rose-200',
      bar: 'bg-gradient-to-r from-rose-500 to-red-600',
    },
  };

  const priorityBadge: Record<BoardObjective['priority'], string> = {
    Crítico: 'bg-rose-500/25 border-rose-400 text-rose-200',
    Alto: 'bg-amber-500/25 border-amber-400 text-amber-200',
    Medio: 'bg-sky-500/20 border-sky-400/70 text-sky-200',
  };

  const destinationIcon = (type: BoardRequestType) => {
    if (type === 'transfer_budget') return <Coins size={18} className="text-yellow-300" />;
    if (type === 'wage_relief') return <LifeBuoy size={18} className="text-sky-300" />;
    if (type === 'training_boost') return <Dumbbell size={18} className="text-emerald-400" />;
    return <Binoculars size={18} className="text-purple-300" />;
  };

  const handleSubmitEffort = () => {
    if (!evaluation.canRequest) return;
    openConfirmDialog({
      title: `Reunión con la Directiva · ${evaluation.title}`,
      message: `¿Solicitar un esfuerzo económico de ${formatMoney(evaluation.amount, sym)} destinado a ${evaluation.title}?`,
      detail: `Si se aprueba: ${evaluation.effectSummary} Probabilidad estimada: ${evaluation.chanceLabel} (${evaluation.chancePct}%). Si la junta lo rechaza, tu confianza bajará un -${evaluation.failConfidencePenalty}%.`,
      confirmLabel: `Solicitar ${formatMoney(evaluation.amount, sym)}`,
      variant: 'gold',
      onConfirm: () => requestBoardEffort(evaluation.type, evaluation.amount),
    });
  };

  const scoutingLevel = board.scoutingNetworkLevel || 1;

  return (
    <div className="p-6 max-w-[1550px] mx-auto space-y-6">
      {/* Active Board Ultimatum Banner */}
      {board.warningIssued && (
        <div className="rounded-2xl bg-gradient-to-r from-[#7f1d1d] via-[#991b1b] to-[#7c2d12] border-2 border-yellow-300 px-5 py-4 flex flex-wrap items-center justify-between gap-4 shadow-[0_5px_0_#020817]">
          <div className="flex items-start gap-3">
            <AlertTriangle size={24} className="text-yellow-300 animate-pulse shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-pixel uppercase text-yellow-300">
                🚨 ULTIMÁTUM ACTIVO · QUEDAN {board.warningMatchesRemaining ?? 1}{' '}
                {(board.warningMatchesRemaining ?? 1) === 1 ? 'PARTIDO' : 'PARTIDOS'}
              </div>
              <div className="text-sm font-display font-black uppercase text-white mt-0.5">
                Tu puesto corre peligro real en {userTeam.name}
              </div>
              <p className="text-xs text-rose-100/90 mt-0.5">
                Debes subir la confianza por encima del <strong>{BOARD_SAFE_RECOVERY_THRESHOLD}%</strong> antes de agotar el margen (o serás destituido). Si cae a <strong>{BOARD_IMMEDIATE_SACK_THRESHOLD}%</strong> o menos, el despido es inmediato.
              </p>
            </div>
          </div>
          <div className="px-4 py-2 rounded-xl bg-[#040d22] border-2 border-rose-400 text-center shrink-0">
            <div className="text-[9px] font-pixel text-rose-300 uppercase">ACTUAL / META</div>
            <div className="font-pixel text-sm text-yellow-300 mt-1">
              {board.confidence}% / {BOARD_SAFE_RECOVERY_THRESHOLD}%
            </div>
          </div>
        </div>
      )}

      {/* Top Boardroom Hero Panel */}
      <div className="rounded-2xl n3ds-panel-gold p-5 flex flex-wrap items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <TeamBadge team={userTeam} size="lg" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Landmark size={19} className="text-yellow-300" />
              <h2 className="text-xl font-display font-black uppercase text-white n3ds-text-shadow">
                Junta Directiva · {userTeam.name}
              </h2>
              <span className={`px-2.5 py-0.5 rounded-full border text-[10px] font-bold uppercase ${verdict.badgeClass}`}>
                {verdict.label}
              </span>
            </div>
            <p className="text-xs text-sky-100/85 mt-1 max-w-2xl">{verdict.desc}</p>
            <div className="text-[11px] text-sky-300 mt-1 font-semibold">
              Temporada {seasonLabel} · Esfuerzos económicos aprobados este año:{' '}
              <strong className="text-yellow-300">
                {board.requestsThisSeason}/{MAX_FINANCIAL_REQUESTS_PER_SEASON}
              </strong>{' '}
              ({formatMoney(board.extraBudgetGrantedThisSeason, sym)} extra)
            </div>
          </div>
        </div>

        {/* Confidence Big Gauge */}
        <div className="min-w-[260px] p-4 rounded-xl bg-[#040d22] border-2 border-yellow-400/80 space-y-2 shadow-[0_4px_0_#020817]">
          <div className="flex items-center justify-between">
            <span className="text-[9px] font-pixel uppercase text-sky-300">CONFIANZA DIRECTIVA</span>
            <span className={`font-pixel text-base ${verdict.colorClass}`}>{board.confidence}%</span>
          </div>
          <div className="h-3.5 rounded-sm n3ds-stat-track">
            <div
              className={`h-full n3ds-stat-fill ${
                board.confidence >= 75
                  ? 'bg-gradient-to-r from-emerald-400 to-green-500'
                  : board.confidence >= 52
                  ? 'bg-gradient-to-r from-yellow-300 to-amber-500'
                  : 'bg-gradient-to-r from-rose-500 to-red-600'
              }`}
              style={{ width: `${board.confidence}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[10px] text-sky-300/85 pt-0.5 gap-2">
            <span className="inline-flex items-center gap-1">
              <Heart size={11} className="text-pink-400" /> Afición: <strong className="text-white">{board.fanSupport}%</strong>
            </span>
            <span className="inline-flex items-center gap-1">
              <Building2 size={11} className="text-emerald-300" /> Entreno:{' '}
              <strong className="text-emerald-300">Nv.{board.trainingFacilityLevel}/5</strong>
            </span>
            <span className="inline-flex items-center gap-1">
              <Binoculars size={11} className="text-purple-300" /> Ojeo:{' '}
              <strong className="text-purple-300">Nv.{scoutingLevel}/5</strong>
            </span>
          </div>
          <div className="text-[10px] text-rose-300/85 border-t border-sky-900/80 pt-1.5">
            ⚠️ Riesgo de despido: ≤ {BOARD_ULTIMATUM_THRESHOLD}% ultimátum · ≤ {BOARD_IMMEDIATE_SACK_THRESHOLD}% despido directo
          </div>
        </div>
      </div>

      {/* Quick KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl n3ds-panel p-4 flex items-center justify-between">
          <div>
            <div className="text-[9px] font-pixel uppercase text-sky-300">PRESUPUESTO ACTUAL</div>
            <div className="text-lg font-display font-black text-yellow-300 mt-1">
              {formatMoney(userTeam.budget, sym)}
            </div>
            <div className="text-[11px] text-sky-200/80">Reputación del club: {userTeam.reputation}/100</div>
          </div>
          <div className="p-2.5 rounded-xl bg-[#040d22] border border-yellow-400/50 text-yellow-300">
            <Coins size={22} />
          </div>
        </div>

        <div className="rounded-xl n3ds-panel p-4 flex items-center justify-between">
          <div>
            <div className="text-[9px] font-pixel uppercase text-sky-300">OBJETIVOS CUMPLIDOS</div>
            <div className="text-lg font-pixel text-emerald-300 mt-1">
              {objectives.filter((o) => o.status === 'cumplido').length} / {objectives.length}
            </div>
            <div className="text-[11px] text-sky-200/80">Evaluación y primas el 30 de Junio</div>
          </div>
          <div className="p-2.5 rounded-xl bg-[#040d22] border border-emerald-400/50 text-emerald-300">
            <Target size={22} />
          </div>
        </div>

        <div className="rounded-xl n3ds-panel p-4 flex items-center justify-between">
          <div>
            <div className="text-[9px] font-pixel uppercase text-sky-300">INFRAESTRUCTURA</div>
            <div className="text-base font-pixel text-sky-300 mt-1">
              +{(board.trainingFacilityLevel - 1) * 8}% ENT · +{(scoutingLevel - 1) * 4}% OJEO
            </div>
            <div className="text-[11px] text-sky-200/80">
              Instalaciones Nv.{board.trainingFacilityLevel}/5 · Red Ojeo Nv.{scoutingLevel}/5
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-[#040d22] border border-sky-400/50 text-sky-300">
            <TrendingUp size={22} />
          </div>
        </div>
      </div>

      {/* SEASON OBJECTIVES SECTION */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-display font-black uppercase text-yellow-300 flex items-center gap-2">
            <ShieldCheck size={17} /> Objetivos de la Directiva · Temporada {seasonLabel}
          </h3>
          <span className="text-xs text-sky-300/85">
            Cumplir objetivos otorga primas económicas al cierre de temporada (30 Jun) y sube tu confianza.
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {objectives.map((obj) => {
            const st = statusMeta[obj.status];
            return (
              <div key={obj.id} className="rounded-xl n3ds-panel p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                      <span className={`px-2 py-0.5 rounded border text-[9px] font-black uppercase ${priorityBadge[obj.priority]}`}>
                        {obj.priority}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-[#040d22] border border-sky-800 text-[9px] font-bold uppercase text-sky-300">
                        {obj.category}
                      </span>
                    </div>
                    <h4 className="text-sm font-display font-black text-white">{obj.title}</h4>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full border text-[10px] font-bold uppercase shrink-0 ${st.cls}`}>
                    {st.label}
                  </span>
                </div>

                <p className="text-xs text-sky-200/80">{obj.description}</p>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-sky-300">
                      Actual: <strong className="text-white">{obj.currentLabel}</strong>
                    </span>
                    <span className="text-yellow-300 font-bold">Meta: {obj.targetLabel}</span>
                  </div>
                  <div className="h-3 rounded-sm n3ds-stat-track">
                    <div
                      className={`h-full n3ds-stat-fill ${st.bar}`}
                      style={{ width: `${obj.progressPct}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-sky-900/70 text-[11px]">
                  <span className="text-sky-300/80">Prima al cumplir objetivo:</span>
                  <span className="font-mono font-black text-emerald-300">
                    +{formatMoney(obj.rewardBudget, sym)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* INTERACTIVE SLIDER ECONOMIC EFFORT + HISTORY */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Economic Effort Configurator with Destination + Slider */}
        <div className="lg:col-span-8 rounded-2xl n3ds-panel p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-800/70 pb-3">
            <div>
              <h3 className="text-base font-display font-black uppercase text-yellow-300 flex items-center gap-2">
                <Handshake size={18} /> Solicitar Esfuerzo Económico a la Directiva
              </h3>
              <p className="text-xs text-sky-200/80 mt-0.5">
                Elige <strong>dónde se gastará el dinero</strong> y ajusta con el <strong>deslizador</strong> la cantidad que pides. Cuanto más pidas, menor será la probabilidad de aprobación.
              </p>
            </div>
          </div>

          {/* Step 1: Choose Destination */}
          <div className="space-y-2">
            <label className="block text-[10px] font-pixel uppercase text-sky-300">
              1. ¿DÓNDE SE GASTARÁ EL DINERO?
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {destinationOptions.map((opt) => {
                const active = selectedDest === opt.type;
                return (
                  <button
                    key={opt.type}
                    type="button"
                    onClick={() => {
                      setSelectedDest(opt.type);
                      setSliderAmount(opt.defaultAmount);
                    }}
                    className={`p-3 rounded-xl border-2 text-left transition cursor-pointer flex flex-col justify-between gap-2 ${
                      active
                        ? 'n3ds-panel-gold'
                        : 'bg-[#05122f] border-[#1e40af]/70 hover:border-sky-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="p-1.5 rounded-lg bg-[#040d22] border border-sky-900">
                        {destinationIcon(opt.type)}
                      </span>
                      {active && (
                        <span className="px-1.5 py-0.5 rounded bg-yellow-400 text-slate-950 font-pixel text-[7px]">
                          ACTIVO
                        </span>
                      )}
                    </div>
                    <div>
                      <div className="text-xs font-display font-black uppercase text-white">
                        {opt.shortTitle}
                      </div>
                      <div className="text-[10px] text-sky-300/85 mt-0.5">
                        Hasta {formatMoney(opt.maxAmount, sym)}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-sky-100/85 bg-[#040d22]/80 border border-sky-900/70 rounded-xl px-3.5 py-2">
              <strong className="text-yellow-300">{currentOpt.title}:</strong> {currentOpt.subtitle}
            </p>
          </div>

          {/* Step 2: Interactive Slider */}
          <div className="p-4 rounded-xl bg-[#040d22] border-2 border-[#2563eb] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-display font-bold uppercase text-sky-200">
                <SlidersHorizontal size={15} className="text-yellow-300" />
                <span>2. Ajusta la cantidad solicitada</span>
              </div>
              <div className="px-3.5 py-1.5 rounded-xl bg-[#0a1d47] border-2 border-yellow-400 font-pixel text-sm text-yellow-300">
                {formatMoney(evaluation.amount, sym)}
              </div>
            </div>

            <div className="space-y-1.5">
              <input
                type="range"
                min={currentOpt.minAmount}
                max={currentOpt.maxAmount}
                step={currentOpt.step}
                value={evaluation.amount}
                onChange={(e) => setSliderAmount(Number(e.target.value))}
                className="w-full accent-yellow-400 cursor-pointer h-2.5"
              />
              <div className="flex items-center justify-between text-[10px] font-mono text-sky-300/85">
                <span>Mín: {formatMoney(currentOpt.minAmount, sym)}</span>
                <span>Recomendado: {formatMoney(currentOpt.defaultAmount, sym)}</span>
                <span>Máx: {formatMoney(currentOpt.maxAmount, sym)}</span>
              </div>
            </div>

            {/* Live Approval Chance Meter */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-sky-900/80">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-display font-bold uppercase text-sky-200">
                    Probabilidad de Aprobación
                  </span>
                  <span
                    className={`font-pixel text-[10px] ${
                      evaluation.chanceLabel === 'Alta'
                        ? 'text-emerald-300'
                        : evaluation.chanceLabel === 'Media'
                        ? 'text-yellow-300'
                        : 'text-rose-400'
                    }`}
                  >
                    {evaluation.chanceLabel.toUpperCase()} · {evaluation.chancePct}%
                  </span>
                </div>
                <div className="h-3.5 rounded-sm n3ds-stat-track">
                  <div
                    className={`h-full n3ds-stat-fill ${
                      evaluation.chanceLabel === 'Alta'
                        ? 'bg-gradient-to-r from-emerald-400 to-green-500'
                        : evaluation.chanceLabel === 'Media'
                        ? 'bg-gradient-to-r from-yellow-300 to-amber-500'
                        : 'bg-gradient-to-r from-rose-500 to-red-600'
                    }`}
                    style={{ width: `${evaluation.chancePct}%` }}
                  />
                </div>
              </div>

              <div className="space-y-1 text-[11px]">
                <div className="text-emerald-300 font-semibold">
                  ✓ Si aprueban: <span className="text-white font-normal">{evaluation.effectSummary}</span>
                </div>
                <div className="text-rose-300 font-semibold">
                  ✕ Si rechazan: <span className="text-rose-100/90 font-normal">Confianza -{evaluation.failConfidencePenalty}% y espera de 30 días.</span>
                </div>
              </div>
            </div>
          </div>

          {/* Blocked Warning + Submit Button */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            {evaluation.blockedReason ? (
              <div className="flex-1 text-xs text-amber-300 bg-amber-500/15 border border-amber-400/50 rounded-xl px-3.5 py-2.5 flex items-center gap-2">
                <AlertTriangle size={15} className="shrink-0" />
                <span>{evaluation.blockedReason}</span>
              </div>
            ) : (
              <div className="text-xs text-sky-300/85">
                Presupuesto tras aprobación:{' '}
                <strong className="text-yellow-300">
                  {formatMoney(
                    userTeam.budget + (evaluation.type === 'training_boost' ? 0 : evaluation.amount),
                    sym
                  )}
                </strong>
                {evaluation.type === 'training_boost' && (
                  <span className="text-emerald-300"> (+ mejora de instalaciones)</span>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={handleSubmitEffort}
              disabled={!evaluation.canRequest}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs n3ds-btn cursor-pointer ${
                evaluation.canRequest
                  ? 'n3ds-btn-gold'
                  : 'bg-slate-800 border-slate-700 text-slate-400 cursor-not-allowed opacity-60'
              }`}
            >
              <Handshake size={15} />
              Presentar Petición ({formatMoney(evaluation.amount, sym)})
            </button>
          </div>
        </div>

        {/* Right: Board Meetings History */}
        <div className="lg:col-span-4 rounded-2xl n3ds-panel p-4 flex flex-col max-h-[520px]">
          <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-sky-800/70">
            <h3 className="text-sm font-display font-black uppercase text-yellow-300 flex items-center gap-2">
              <History size={16} /> Actas de la Directiva
            </h3>
            <span className="text-[10px] text-sky-300 font-bold">
              {(board.requestsHistory || []).length} peticiones
            </span>
          </div>

          <div className="space-y-2.5 overflow-y-auto pr-1 flex-1">
            {(board.requestsHistory || []).length === 0 ? (
              <div className="p-5 rounded-xl bg-[#040d22] border border-sky-900/70 text-center text-xs text-sky-300/75">
                Todavía no has solicitado ningún esfuerzo económico a la junta directiva esta temporada.
              </div>
            ) : (
              board.requestsHistory.map((rec) => (
                <div
                  key={rec.id}
                  className={`p-3 rounded-xl border text-xs space-y-1 ${
                    rec.approved
                      ? 'bg-emerald-950/35 border-emerald-500/40'
                      : 'bg-rose-950/35 border-rose-500/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-black text-white flex items-center gap-1.5">
                      {rec.approved ? (
                        <CheckCircle2 size={13} className="text-emerald-400 shrink-0" />
                      ) : (
                        <XCircle size={13} className="text-rose-400 shrink-0" />
                      )}
                      {rec.title}
                    </span>
                    <span className="text-[10px] text-sky-300/80 shrink-0">
                      {formatShortDate(rec.date)}
                    </span>
                  </div>
                  <p className="text-[11px] text-sky-100/85 leading-snug">{rec.boardResponse}</p>
                  {rec.amountGranted && (
                    <div className="text-[11px] font-mono font-black text-yellow-300">
                      +{formatMoney(rec.amountGranted, sym)}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
