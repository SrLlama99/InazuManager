import React, { useEffect, useMemo, useState } from 'react';
import {
  Bot,
  Building2,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Dumbbell,
  Flame,
  Hand,
  Heart,
  Shield,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react';
import { useGame } from '../../store/GameContext';
import { DayOfWeekKey, TrainingFocus, TrainingIntensity } from '../../types/game';
import {
  addDays,
  CAREER_START_DATE,
  formatShortDate,
  formatSpanishDate,
  getDayOfWeek,
  getWeekdayNameEs,
} from '../../engine/calendarEngine';
import {
  createDefaultWeeklyTrainingPlan,
  getDailyFitnessDelta,
  WEEKLY_TRAINING_PRESETS,
} from '../../engine/careerEngine';

const WEEK_ORDER: { key: DayOfWeekKey; short: string; full: string }[] = [
  { key: 1, short: 'LUN', full: 'Lunes' },
  { key: 2, short: 'MAR', full: 'Martes' },
  { key: 3, short: 'MIÉ', full: 'Miércoles' },
  { key: 4, short: 'JUE', full: 'Jueves' },
  { key: 5, short: 'VIE', full: 'Viernes' },
  { key: 6, short: 'SÁB', full: 'Sábado' },
  { key: 0, short: 'DOM', full: 'Domingo' },
];

const FOCUS_CARDS: {
  id: TrainingFocus;
  title: string;
  desc: string;
  attrs: string;
  colorClass: string;
  icon: React.ReactNode;
  smallIcon: React.ReactNode;
}[] = [
  {
    id: 'Tiro',
    title: 'Definición y Chut',
    desc: 'Remates a puerta, técnica de disparo y golpes críticos.',
    attrs: '+Tiro, +Técnica, +Suerte',
    colorClass: 'text-rose-400',
    icon: <Target size={20} className="text-rose-400" />,
    smallIcon: <Target size={14} className="text-rose-400" />,
  },
  {
    id: 'Regate',
    title: 'Regate y Rapidez',
    desc: 'Conducción rápida, fintas y recepción precisa del balón.',
    attrs: '+Regate, +Rapidez, +Control',
    colorClass: 'text-sky-400',
    icon: <Zap size={20} className="text-sky-400" />,
    smallIcon: <Zap size={14} className="text-sky-400" />,
  },
  {
    id: 'Defensa',
    title: 'Muro Defensivo',
    desc: 'Coberturas tácticas, robos directos y aguante defensivo.',
    attrs: '+Defensa, +Aguante',
    colorClass: 'text-blue-400',
    icon: <Shield size={20} className="text-blue-400" />,
    smallIcon: <Shield size={14} className="text-blue-400" />,
  },
  {
    id: 'Portería',
    title: 'Reflejos Bajo Palos',
    desc: 'Entrenamiento con neumáticos para atajar y evitar aturdimiento.',
    attrs: '+Control (atajar), +Técnica',
    colorClass: 'text-amber-400',
    icon: <Flame size={20} className="text-amber-400" />,
    smallIcon: <Flame size={14} className="text-amber-400" />,
  },
  {
    id: 'Físico',
    title: 'Aguante Inazuma',
    desc: 'Carreras en la Ribera para reducir el consumo de PE y ganar velocidad.',
    attrs: '+Aguante, +Rapidez, +PE Máx',
    colorClass: 'text-emerald-400',
    icon: <Dumbbell size={20} className="text-emerald-400" />,
    smallIcon: <Dumbbell size={14} className="text-emerald-400" />,
  },
  {
    id: 'Supertécnicas',
    title: 'Supertécnicas',
    desc: 'Perfeccionamiento energético para críticos y PT máximos.',
    attrs: '+Técnica, +Suerte, +PT Máx',
    colorClass: 'text-purple-400',
    icon: <Sparkles size={20} className="text-purple-400" />,
    smallIcon: <Sparkles size={14} className="text-purple-400" />,
  },
  {
    id: 'Descanso',
    title: 'Descanso',
    desc: 'Día libre para recuperar forma física y subir la moral.',
    attrs: '+6% Forma (+2% noche), +2 Moral',
    colorClass: 'text-pink-400',
    icon: <Heart size={20} className="text-pink-400" />,
    smallIcon: <Heart size={14} className="text-pink-400" />,
  },
];

const FOCUS_MAP = Object.fromEntries(FOCUS_CARDS.map((c) => [c.id, c])) as Record<
  TrainingFocus,
  (typeof FOCUS_CARDS)[number]
>;

export const TrainingView: React.FC = () => {
  const {
    career,
    userTeam,
    todaysUserFixture,
    setActiveTab,
    setWeeklyDayTraining,
    applyWeeklyTrainingPreset,
    setAutoTraining,
    runWeeklyTraining,
  } = useGame();

  const trainingFacilityLevel = Math.max(
    career.facilities?.trainingGroundLevel || 1,
    career.board?.trainingFacilityLevel || 1
  );
  const infirmaryLevel = career.facilities?.infirmaryLevel || 1;
  const dailyRecovery = 1 + infirmaryLevel;

  const curDate = career.currentDate || CAREER_START_DATE;
  const todayDow = getDayOfWeek(curDate) as DayOfWeekKey;
  const todayName = getWeekdayNameEs(todayDow);
  const autoEnabled = career.autoTraining !== false;
  const trainedToday = career.lastTrainedDate === curDate;
  const weeklyPlan = career.weeklyTrainingPlan || createDefaultWeeklyTrainingPlan();

  const [selectedDay, setSelectedDay] = useState<DayOfWeekKey>(todayDow);

  useEffect(() => {
    setSelectedDay(todayDow);
  }, [todayDow]);

  const teamPlayers = career.database.players.filter((p) => p.teamId === userTeam.id);
  const avgFitness = teamPlayers.length
    ? Math.round(teamPlayers.reduce((s, p) => s + p.fitness, 0) / teamPlayers.length)
    : 0;
  const avgMorale = teamPlayers.length
    ? Math.round(teamPlayers.reduce((s, p) => s + p.morale, 0) / teamPlayers.length)
    : 0;

  // Map each day of the current Mon-Sun week to its real ISO date & check if user has a match
  const currentWeekDates = useMemo(() => {
    const mondayOffset = todayDow === 0 ? -6 : 1 - todayDow;
    const mondayIso = addDays(curDate, mondayOffset);
    const map: Record<DayOfWeekKey, { iso: string; hasMatch: boolean; trained: boolean }> = {} as Record<
      DayOfWeekKey,
      { iso: string; hasMatch: boolean; trained: boolean }
    >;
    const trainedSet = new Set((career.trainingLog || []).map((l) => l.date));
    WEEK_ORDER.forEach((d, idx) => {
      const iso = addDays(mondayIso, idx);
      const hasMatch = career.fixtures.some(
        (f) => f.date === iso && (f.homeTeamId === userTeam.id || f.awayTeamId === userTeam.id)
      );
      map[d.key] = { iso, hasMatch, trained: trainedSet.has(iso) };
    });
    return map;
  }, [curDate, todayDow, career.fixtures, career.trainingLog, userTeam.id]);

  // Weekly projected net fitness balance (includes daily overnight recovery from Infirmary)
  const weeklyNetFitness = useMemo(() => {
    return WEEK_ORDER.reduce((sum, d) => {
      const slot = weeklyPlan[d.key];
      const delta = getDailyFitnessDelta(slot.focus, slot.intensity);
      return sum + delta + dailyRecovery;
    }, 0);
  }, [weeklyPlan, dailyRecovery]);

  const selectedSlot = weeklyPlan[selectedDay];
  const selectedDayMeta = WEEK_ORDER.find((d) => d.key === selectedDay)!;
  const todaySlot = weeklyPlan[todayDow];

  const applySelectedToWeekdays = () => {
    const nextPlan = structuredClone(weeklyPlan);
    ([1, 2, 3, 4, 5] as DayOfWeekKey[]).forEach((k) => {
      nextPlan[k] = { ...selectedSlot };
    });
    applyWeeklyTrainingPreset(nextPlan, `${selectedSlot.focus} (${selectedSlot.intensity}) de Lunes a Viernes`);
  };

  return (
    <div className="p-6 max-w-[1400px] mx-auto space-y-5">
      {/* Header + Auto Toggle + Execute Today */}
      <div className="rounded-2xl n3ds-panel p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Dumbbell size={22} className="text-emerald-400" />
            <h2 className="text-xl font-display font-black uppercase text-white n3ds-text-shadow">
              Plan Semanal de Entrenamiento
            </h2>
            <span className="px-2 py-0.5 rounded bg-[#040d22] border border-sky-400/60 font-pixel text-[9px] text-yellow-300">
              SEMANA {career.week}
            </span>
          </div>
          <p className="text-xs text-sky-200/85 mt-1">
            Hoy: <strong className="text-white">{formatSpanishDate(curDate, true)}</strong> · Forma media:{' '}
            <strong className="text-emerald-400">{avgFitness}%</strong> · Moral:{' '}
            <strong className="text-yellow-300">{avgMorale}%</strong> · Campo Entreno:{' '}
            <button
              type="button"
              onClick={() => setActiveTab('facilities')}
              className="inline-flex items-center gap-1 text-emerald-300 hover:text-yellow-300 font-bold underline cursor-pointer"
            >
              <Building2 size={12} /> Nv.{trainingFacilityLevel}/5 (+{(trainingFacilityLevel - 1) * 8}%)
            </button>{' '}
            · Enfermería: <strong className="text-rose-300">Nv.{infirmaryLevel}/5 (+{dailyRecovery}%/día)</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Auto vs Manual Switch */}
          <button
            onClick={() => setAutoTraining(!autoEnabled)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs cursor-pointer n3ds-btn ${
              autoEnabled ? 'n3ds-btn-blue' : 'n3ds-btn-steel'
            }`}
            title="Si está activo, cada vez que avances de día se ejecutará automáticamente el entrenamiento asignado en el plan semanal."
          >
            {autoEnabled ? <Bot size={16} className="text-yellow-300" /> : <Hand size={16} className="text-sky-300" />}
            <span>{autoEnabled ? 'Automático: ACTIVADO' : 'Automático: MANUAL'}</span>
          </button>

          {/* Execute Today's Training Manually */}
          <button
            onClick={runWeeklyTraining}
            disabled={trainedToday}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs cursor-pointer n3ds-btn ${
              trainedToday
                ? 'bg-slate-800 border-slate-600 text-slate-400 cursor-not-allowed opacity-70'
                : 'n3ds-btn-green'
            }`}
          >
            <CheckCircle2 size={16} />
            {trainedToday
              ? `Sesión de hoy (${todayName}) hecha`
              : `Entrenar Hoy: ${todaySlot.focus} (${todaySlot.intensity})`}
          </button>
        </div>
      </div>

      {/* Automation Explainer Banner */}
      <div
        className={`rounded-xl px-4 py-2.5 border text-xs flex flex-wrap items-center justify-between gap-2 ${
          autoEnabled
            ? 'bg-sky-950/60 border-sky-400/50 text-sky-100'
            : 'bg-amber-950/50 border-amber-400/50 text-amber-100'
        }`}
      >
        <div className="flex items-center gap-2">
          {autoEnabled ? (
            <>
              <Bot size={15} className="text-yellow-300 shrink-0" />
              <span>
                <strong>Entrenamiento día a día automatizado:</strong> al avanzar días en el calendario, el cuerpo técnico
                ejecutará automáticamente la sesión de cada día. Los días con partido oficial se omiten para no fatigar al 11.
              </span>
            </>
          ) : (
            <>
              <Hand size={15} className="text-amber-300 shrink-0" />
              <span>
                <strong>Modo manual:</strong> los entrenamientos no se ejecutarán solos al avanzar el calendario. Pulsa{' '}
                <em>Entrenar Hoy</em> cada día que quieras entrenar.
              </span>
            </>
          )}
        </div>
        <span className="text-[11px] font-bold text-sky-300 shrink-0">
          Balance físico semanal estimado:{' '}
          <strong className={weeklyNetFitness >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
            {weeklyNetFitness >= 0 ? `+${weeklyNetFitness}%` : `${weeklyNetFitness}%`}
          </strong>
        </span>
      </div>

      {/* 7-Day Weekly Planner Strip (Mon -> Sun) */}
      <div className="rounded-2xl n3ds-panel p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CalendarDays size={18} className="text-yellow-300" />
            <h3 className="text-sm font-display font-black uppercase text-white">
              Calendario Semanal (Haz clic en cualquier día para configurarlo)
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-bold uppercase text-sky-300 mr-1">Plantillas:</span>
            {WEEKLY_TRAINING_PRESETS.map((preset) => (
              <button
                key={preset.id}
                onClick={() => applyWeeklyTrainingPreset(preset.plan, preset.name)}
                title={preset.desc}
                className="px-2.5 py-1 rounded-lg bg-[#040e26] hover:bg-[#102b63] border border-sky-500/40 text-[11px] font-bold text-sky-100 cursor-pointer transition"
              >
                {preset.name}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {WEEK_ORDER.map((day) => {
            const slot = weeklyPlan[day.key];
            const meta = FOCUS_MAP[slot.focus];
            const isToday = day.key === todayDow;
            const isSelected = day.key === selectedDay;
            const dayInfo = currentWeekDates[day.key];
            const delta = getDailyFitnessDelta(slot.focus, slot.intensity);

            return (
              <button
                key={day.key}
                onClick={() => setSelectedDay(day.key)}
                className={`p-3 rounded-xl border-2 text-left transition cursor-pointer flex flex-col justify-between min-h-[132px] relative ${
                  isSelected
                    ? 'n3ds-panel-gold scale-[1.01]'
                    : isToday
                    ? 'bg-[#0e2a62] border-sky-400 hover:border-yellow-300'
                    : 'bg-[#05122f] border-[#1d4ed8]/60 hover:border-sky-400'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-pixel text-[10px] text-white">{day.short}</span>
                  <div className="flex items-center gap-1">
                    {dayInfo.hasMatch && (
                      <span
                        className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 font-pixel text-[7px]"
                        title="Día de partido esta semana"
                      >
                        ⚽
                      </span>
                    )}
                    {isToday && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-400 text-slate-950 font-pixel text-[7px]">
                        HOY
                      </span>
                    )}
                  </div>
                </div>

                <div className="my-2">
                  <div className="flex items-center gap-1.5">
                    <span className="p-1.5 rounded-lg bg-[#030b1d] border border-sky-900">{meta.smallIcon}</span>
                    <span className="text-xs font-display font-black uppercase text-white leading-tight truncate">
                      {slot.focus}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[10px] pt-1.5 border-t border-white/10">
                  <span
                    className={`font-bold ${
                      slot.focus === 'Descanso'
                        ? 'text-pink-300'
                        : slot.intensity === 'Intenso'
                        ? 'text-rose-300'
                        : slot.intensity === 'Normal'
                        ? 'text-sky-300'
                        : 'text-emerald-300'
                    }`}
                  >
                    {slot.focus === 'Descanso' ? 'Libre' : slot.intensity}
                  </span>
                  <span className={`font-mono font-bold ${delta >= 0 ? 'text-emerald-300' : 'text-amber-300'}`}>
                    {delta >= 0 ? `+${delta}%` : `${delta}%`}
                  </span>
                </div>

                {dayInfo.trained && (
                  <div className="absolute bottom-1.5 right-1.5 opacity-80" title="Sesión ya realizada esta semana">
                    <CheckCircle2 size={11} className="text-emerald-400" />
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Day Editor + Recent Daily Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Edit selected weekday's focus & intensity */}
        <div className="lg:col-span-8 space-y-4">
          <div className="rounded-2xl n3ds-panel p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sky-800/60 pb-3">
              <div>
                <h3 className="text-base font-display font-black uppercase text-yellow-300">
                  Configurando: {selectedDayMeta.full}
                  {selectedDay === todayDow ? ' (Hoy)' : ''}
                </h3>
                <p className="text-xs text-sky-200/80">
                  {currentWeekDates[selectedDay].hasMatch
                    ? '⚽ Esta semana hay partido programado este día (en modo automático se omitirá la fatiga).'
                    : 'Elige la disciplina y la intensidad que el equipo trabajará todos los ' +
                      selectedDayMeta.full.toLowerCase() +
                      '.'}
                </p>
              </div>
              <button
                onClick={applySelectedToWeekdays}
                className="px-3 py-1.5 rounded-lg bg-[#040e26] hover:bg-[#102b63] border border-sky-400/50 text-[11px] font-bold text-sky-200 cursor-pointer"
              >
                Copiar a Lunes–Viernes
              </button>
            </div>

            {/* Focus Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {FOCUS_CARDS.map((card) => {
                const active = selectedSlot.focus === card.id;
                return (
                  <button
                    key={card.id}
                    onClick={() => setWeeklyDayTraining(selectedDay, card.id, selectedSlot.intensity)}
                    className={`p-3.5 rounded-xl border-2 text-left transition cursor-pointer ${
                      active ? 'n3ds-panel-gold' : 'bg-[#05122f] border-[#1e40af]/70 hover:border-sky-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="p-1.5 rounded-lg bg-slate-950 border border-slate-800">{card.icon}</div>
                      {active && (
                        <span className="text-[9px] font-pixel uppercase px-2 py-0.5 rounded bg-yellow-400 text-slate-950">
                          ACTIVO
                        </span>
                      )}
                    </div>
                    <div className="text-sm font-display font-bold text-white">{card.title}</div>
                    <p className="text-[11px] text-sky-200/75 mt-0.5 leading-snug">{card.desc}</p>
                    <div className="text-[11px] font-bold text-emerald-400 mt-2">{card.attrs}</div>
                  </button>
                );
              })}
            </div>

            {/* Intensity Selector for Selected Day */}
            {selectedSlot.focus !== 'Descanso' && (
              <div className="pt-2">
                <h4 className="text-xs font-display font-black uppercase text-sky-300 mb-2.5">
                  Intensidad del {selectedDayMeta.full}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {(
                    [
                      { id: 'Suave', desc: 'Progreso constante · -1% forma (+2% noche)', badge: 'Sostenible' },
                      { id: 'Normal', desc: 'Buen crecimiento diario · -3% forma', badge: 'Equilibrado' },
                      { id: 'Intenso', desc: 'Máximo progreso y PT · -6% forma', badge: 'Alta carga' },
                    ] as { id: TrainingIntensity; desc: string; badge: string }[]
                  ).map((item) => {
                    const active = selectedSlot.intensity === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => setWeeklyDayTraining(selectedDay, selectedSlot.focus, item.id)}
                        className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                          active
                            ? 'bg-emerald-500/15 border-emerald-400 text-white'
                            : 'bg-[#040e26] border-slate-800 text-slate-300 hover:border-sky-500/60'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black uppercase">{item.id}</span>
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                            {item.badge}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1">{item.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Daily Training Execution Log */}
        <div className="lg:col-span-4 rounded-2xl n3ds-panel p-5 flex flex-col max-h-[650px]">
          <div className="flex items-center justify-between mb-3 border-b border-sky-800/60 pb-2.5">
            <h3 className="text-sm font-display font-black uppercase text-yellow-300 flex items-center gap-2">
              <ClipboardList size={16} /> Diario de Sesiones
            </h3>
            <span className="text-[10px] text-sky-300 font-bold">
              {(career.trainingLog || []).length} registros
            </span>
          </div>

          {todaysUserFixture && !trainedToday && (
            <div className="mb-3 p-2.5 rounded-xl bg-amber-500/15 border border-amber-400/50 text-[11px] text-amber-200">
              ⚽ Hoy tienes partido oficial (Jornada {todaysUserFixture.round}). Con la automatización activa, el
              entrenamiento de hoy se omitirá para preservar energía.
            </div>
          )}

          <div className="space-y-2.5 overflow-y-auto pr-1 flex-1">
            {(career.trainingLog || []).length === 0 ? (
              <div className="p-6 text-center rounded-xl bg-[#040d22] border border-sky-900/60 text-xs text-sky-300/75">
                Aún no se ha registrado ninguna sesión diaria. Avanza un día (con el modo automático activado) o pulsa{' '}
                <strong>Entrenar Hoy</strong>.
              </div>
            ) : (
              (career.trainingLog || []).map((entry) => (
                <div
                  key={entry.id}
                  className="p-3 rounded-xl bg-[#040d22] border border-[#1e40af]/80 space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-black text-white uppercase">
                      {entry.weekday} · {formatShortDate(entry.date)}
                    </span>
                    <span
                      className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${
                        entry.skippedForMatch
                          ? 'bg-amber-500/20 text-amber-300'
                          : entry.automatic
                          ? 'bg-sky-500/20 text-sky-300'
                          : 'bg-emerald-500/20 text-emerald-300'
                      }`}
                    >
                      {entry.skippedForMatch ? 'Partido' : entry.automatic ? 'Auto' : 'Manual'}
                    </span>
                  </div>

                  {entry.skippedForMatch ? (
                    <p className="text-[11px] text-amber-200/80">
                      ⚽ Día de partido: activación ligera para evitar fatiga previa al encuentro.
                    </p>
                  ) : entry.focus === 'Descanso' ? (
                    <p className="text-[11px] text-pink-300/90">
                      ❤️ Día de descanso: +6% forma física y +2 moral en toda la plantilla.
                    </p>
                  ) : (
                    <>
                      <div className="text-[11px] text-sky-200">
                        Sesión: <strong className="text-yellow-300">{entry.focus}</strong> ({entry.intensity})
                      </div>
                      {entry.highlights.length > 0 ? (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {entry.highlights.map((h, i) => (
                            <span
                              key={`${entry.id}-${i}`}
                              className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-[10px] font-bold"
                            >
                              {h}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <div className="text-[10px] text-sky-400/75">
                          Sesión completada sin subidas de atributo hoy.
                        </div>
                      )}
                    </>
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
