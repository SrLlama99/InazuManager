import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  History,
  Megaphone,
  Mic,
  Newspaper,
  SkipForward,
  Sparkles,
  ThumbsUp,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useGame } from '../../store/GameContext';
import { PressConferenceRecord, PressConferenceType, PressTone } from '../../types/game';
import { formatShortDate } from '../../engine/calendarEngine';
import { TeamBadge } from '../Layout/TeamBadge';
import { CountryFlag } from '../Layout/CountryFlag';
import { PlayerAvatar } from '../Layout/PlayerAvatar';

const TYPE_META: Record<
  PressConferenceType,
  { label: string; badgeClass: string; headerGradient: string }
> = {
  presentacion: {
    label: 'PRESENTACIÓN OFICIAL',
    badgeClass: 'bg-yellow-300 text-slate-950 border-white',
    headerGradient: 'from-[#1d4ed8] via-[#0e2d6d] to-[#b45309]',
  },
  prepartido: {
    label: 'PREVIA DE PARTIDO',
    badgeClass: 'bg-sky-400 text-slate-950 border-sky-100',
    headerGradient: 'from-[#0369a1] via-[#0c295c] to-[#1d4ed8]',
  },
  postpartido: {
    label: 'RUEDA POSTPARTIDO',
    badgeClass: 'bg-emerald-400 text-slate-950 border-emerald-100',
    headerGradient: 'from-[#065f46] via-[#0c295c] to-[#1e3a8a]',
  },
  fichaje: {
    label: 'PRESENTACIÓN DE FICHAJE',
    badgeClass: 'bg-fuchsia-400 text-slate-950 border-fuchsia-100',
    headerGradient: 'from-[#7e22ce] via-[#1e1b4b] to-[#1d4ed8]',
  },
};

const TONE_BADGE: Record<PressTone, string> = {
  Motivador: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/70',
  Diplomático: 'bg-sky-500/25 text-sky-200 border-sky-400/70',
  Ambicioso: 'bg-amber-400/25 text-yellow-200 border-yellow-400/70',
  Autocrítico: 'bg-rose-500/25 text-rose-200 border-rose-400/70',
  Protector: 'bg-indigo-500/25 text-indigo-200 border-indigo-400/70',
};

const formatDelta = (val: number) => (val > 0 ? `+${val}%` : `${val}%`);

export const PressConferenceModal: React.FC = () => {
  const {
    career,
    userTeam,
    isNationalOnly,
    managedNationalTeam,
    activePressModalId,
    pendingPressConferences,
    openPressConferenceModal,
    closePressConferenceModal,
    submitPressConference,
    dismissPressConference,
  } = useGame();

  const [questionIdx, setQuestionIdx] = useState(0);
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>({});
  const [completedRecord, setCompletedRecord] = useState<PressConferenceRecord | null>(null);
  const [viewMode, setViewMode] = useState<'active' | 'hub'>('active');

  const activePress =
    activePressModalId && activePressModalId !== 'hub'
      ? pendingPressConferences.find((p) => p.id === activePressModalId) || null
      : null;

  useEffect(() => {
    setQuestionIdx(0);
    setSelectedOptions({});
    setCompletedRecord(null);
    setViewMode(activePressModalId === 'hub' || !activePress ? 'hub' : 'active');
  }, [activePressModalId]);

  if (!activePressModalId) return null;

  const history = career.pressHistory || [];
  const targetPlayer = activePress?.targetPlayerId
    ? career.database.players.find((p) => p.id === activePress.targetPlayerId)
    : null;

  const currentQuestion = activePress ? activePress.questions[questionIdx] : null;
  const totalQuestions = activePress ? activePress.questions.length : 0;

  const handleChooseOption = (questionId: string, optionId: string) => {
    if (!activePress) return;
    const nextSelections = { ...selectedOptions, [questionId]: optionId };
    setSelectedOptions(nextSelections);

    if (questionIdx + 1 < totalQuestions) {
      setQuestionIdx((idx) => idx + 1);
    } else {
      const rec = submitPressConference(activePress.id, nextSelections);
      if (rec) {
        setCompletedRecord(rec);
      }
    }
  };

  const handleClose = () => {
    setCompletedRecord(null);
    closePressConferenceModal();
  };

  const typeMeta = activePress
    ? TYPE_META[activePress.type]
    : {
        label: 'SALA DE PRENSA FÚTBOL FRONTIER',
        badgeClass: 'bg-yellow-300 text-slate-950 border-white',
        headerGradient: 'from-[#1d4ed8] via-[#0e2d6d] to-[#1d4ed8]',
      };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-3xl rounded-2xl n3ds-panel-gold overflow-hidden shadow-[0_14px_40px_rgba(0,0,0,0.75)] flex flex-col max-h-[90vh]">
        {/* Press Room Studio Backdrop Header */}
        <div
          className={`px-5 py-4 bg-gradient-to-r ${typeMeta.headerGradient} border-b-2 border-yellow-300 flex items-center justify-between gap-4`}
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="shrink-0">
              {isNationalOnly && managedNationalTeam ? (
                <CountryFlag
                  code={managedNationalTeam.flag}
                  size="md"
                  primaryColor={managedNationalTeam.primaryColor}
                  secondaryColor={managedNationalTeam.secondaryColor}
                />
              ) : (
                <TeamBadge team={userTeam} size="md" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`text-[9px] font-pixel uppercase px-2 py-0.5 rounded border ${typeMeta.badgeClass}`}
                >
                  🎙️ {typeMeta.label}
                </span>
                {activePress && (
                  <span className="text-[11px] font-bold text-sky-200">
                    {formatShortDate(activePress.date)}
                  </span>
                )}
              </div>
              <h2 className="text-base sm:text-lg font-display font-black uppercase text-white n3ds-text-shadow truncate mt-1">
                {completedRecord
                  ? 'Reacción de la Prensa'
                  : viewMode === 'hub'
                  ? 'Sala de Prensa · Pendientes e Historial'
                  : activePress?.title}
              </h2>
              <p className="text-xs text-sky-100/85 truncate">
                {completedRecord
                  ? completedRecord.title
                  : viewMode === 'hub'
                  ? `Gestiona las comparecencias ante los medios de ${career.managerName}.`
                  : activePress?.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!completedRecord && (
              <button
                onClick={() => setViewMode((m) => (m === 'hub' && activePress ? 'active' : 'hub'))}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] n3ds-btn n3ds-btn-steel cursor-pointer"
                title="Ver pendientes e historial de prensa"
              >
                {viewMode === 'hub' && activePress ? (
                  <>
                    <Mic size={13} /> Volver
                  </>
                ) : (
                  <>
                    <History size={13} /> Historial ({history.length})
                  </>
                )}
              </button>
            )}
            <button
              onClick={handleClose}
              className="p-2 rounded-lg n3ds-btn n3ds-btn-steel cursor-pointer"
              title="Cerrar Sala de Prensa"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 bg-[#05122e] overflow-y-auto space-y-5">
          {/* STATE 1: RESULT SUMMARY AFTER COMPLETING PRESS CONFERENCE */}
          {completedRecord ? (
            <div className="space-y-5">
              <div className="rounded-xl bg-gradient-to-br from-[#0a1f4d] to-[#040d22] border-2 border-yellow-300 p-5 text-center space-y-3">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-yellow-300 text-slate-950 font-pixel text-[9px] uppercase">
                  <Newspaper size={12} /> PORTADA · PERIÓDICO DEPORTIVO INAZUMA
                </div>
                <blockquote className="text-lg sm:text-xl font-display font-black text-white n3ds-text-shadow leading-snug">
                  {completedRecord.headline}
                </blockquote>
                <p className="text-xs text-sky-200/85">
                  Tus declaraciones ya circulan en InaLink y en Noticias Fútbol Frontier.
                </p>
              </div>

              {!isNationalOnly && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-xl bg-[#07183d] border-2 border-[#1e40af] p-3.5 text-center">
                    <div className="flex items-center justify-center gap-1.5 text-[10px] font-pixel text-sky-300">
                      <Users size={13} /> VESTUARIO
                    </div>
                    <div
                      className={`text-xl font-pixel mt-2 ${
                        completedRecord.moraleDelta >= 0 ? 'text-emerald-300' : 'text-rose-400'
                      }`}
                    >
                      {formatDelta(completedRecord.moraleDelta)}
                    </div>
                    <div className="text-[11px] text-sky-200/80 mt-0.5">Moral de la plantilla</div>
                  </div>

                  <div className="rounded-xl bg-[#07183d] border-2 border-[#1e40af] p-3.5 text-center">
                    <div className="flex items-center justify-center gap-1.5 text-[10px] font-pixel text-sky-300">
                      <UserCheck size={13} /> DIRECTIVA
                    </div>
                    <div
                      className={`text-xl font-pixel mt-2 ${
                        completedRecord.boardDelta >= 0 ? 'text-yellow-300' : 'text-rose-400'
                      }`}
                    >
                      {formatDelta(completedRecord.boardDelta)}
                    </div>
                    <div className="text-[11px] text-sky-200/80 mt-0.5">Confianza del club</div>
                  </div>

                  <div className="rounded-xl bg-[#07183d] border-2 border-[#1e40af] p-3.5 text-center">
                    <div className="flex items-center justify-center gap-1.5 text-[10px] font-pixel text-sky-300">
                      <ThumbsUp size={13} /> AFICIÓN
                    </div>
                    <div
                      className={`text-xl font-pixel mt-2 ${
                        completedRecord.fanDelta >= 0 ? 'text-sky-300' : 'text-rose-400'
                      }`}
                    >
                      {formatDelta(completedRecord.fanDelta)}
                    </div>
                    <div className="text-[11px] text-sky-200/80 mt-0.5">Ilusión en la grada</div>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-sky-900">
                {pendingPressConferences.length > 0 && (
                  <button
                    onClick={() => openPressConferenceModal(pendingPressConferences[0].id)}
                    className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs n3ds-btn n3ds-btn-blue cursor-pointer"
                  >
                    <Mic size={14} /> Siguiente Rueda ({pendingPressConferences.length})
                  </button>
                )}
                <button
                  onClick={handleClose}
                  className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs n3ds-btn n3ds-btn-gold cursor-pointer"
                >
                  <CheckCircle2 size={15} /> Finalizar Comparecencia
                </button>
              </div>
            </div>
          ) : viewMode === 'active' && activePress && currentQuestion ? (
            /* STATE 2: ACTIVE STEP-BY-STEP PRESS Q&A */
            <div className="space-y-4">
              {/* Progress + Optional Featured Player Pill */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="font-pixel text-[10px] text-yellow-300">
                    PREGUNTA {questionIdx + 1} / {totalQuestions}
                  </span>
                  <div className="flex items-center gap-1">
                    {activePress.questions.map((q, i) => (
                      <span
                        key={q.id}
                        className={`h-2 rounded-full transition-all ${
                          i < questionIdx
                            ? 'w-5 bg-emerald-400'
                            : i === questionIdx
                            ? 'w-8 bg-yellow-300'
                            : 'w-4 bg-sky-900 border border-sky-600'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                {targetPlayer && (
                  <div className="flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#081a42] border border-sky-500/60">
                    <PlayerAvatar player={targetPlayer} kitColor={userTeam.primaryColor} size="sm" />
                    <span className="text-[11px] font-bold text-white">
                      Protagonista: <span className="text-yellow-300">{targetPlayer.name}</span>
                    </span>
                  </div>
                )}
              </div>

              {/* Journalist Question Bubble */}
              <div className="rounded-2xl bg-gradient-to-br from-[#0b2358] to-[#061536] border-2 border-sky-400 p-4 sm:p-5 space-y-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-b from-yellow-300 to-orange-500 border-2 border-yellow-100 flex items-center justify-center text-slate-950 shrink-0">
                    <Mic size={18} />
                  </div>
                  <div>
                    <div className="text-xs font-display font-black text-yellow-300 uppercase">
                      {currentQuestion.journalist}
                    </div>
                    <div className="text-[10px] font-semibold text-sky-300">
                      {currentQuestion.outlet}
                    </div>
                  </div>
                </div>
                <p className="text-sm sm:text-base font-display font-bold text-white leading-relaxed">
                  “{currentQuestion.question}”
                </p>
              </div>

              {/* Response Options */}
              <div className="space-y-2.5">
                <div className="text-[10px] font-pixel uppercase text-sky-300">
                  ELIGE TU RESPUESTA ANTE LOS MICRÓFONOS:
                </div>
                {currentQuestion.options.map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => handleChooseOption(currentQuestion.id, opt.id)}
                    className="w-full text-left p-4 rounded-xl bg-[#081a42] hover:bg-[#113178] border-2 border-[#1e40af] hover:border-yellow-300 transition flex items-start justify-between gap-3 group cursor-pointer shadow-[0_3px_0_#020817]"
                  >
                    <div className="space-y-1.5 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-[9px] font-pixel uppercase px-2 py-0.5 rounded border ${TONE_BADGE[opt.tone]}`}
                        >
                          {opt.tone}
                        </span>
                        {opt.targetPlayerMoraleDelta && opt.targetPlayerMoraleDelta > 0 && targetPlayer && (
                          <span className="text-[10px] font-bold text-emerald-300">
                            ★ Impulsa moral de {targetPlayer.name}
                          </span>
                        )}
                      </div>
                      <p className="text-xs sm:text-sm font-semibold text-white group-hover:text-yellow-100 leading-snug">
                        “{opt.text}”
                      </p>
                    </div>
                    <ChevronRight
                      size={18}
                      className="text-sky-400 group-hover:text-yellow-300 group-hover:translate-x-0.5 transition shrink-0 mt-1"
                    />
                  </button>
                ))}
              </div>

              {/* Footer Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-sky-900">
                <p className="text-[11px] text-sky-300/80">
                  Tus respuestas afectan a la moral del vestuario, la directiva y la afición.
                </p>
                <button
                  onClick={() => dismissPressConference(activePress.id)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] n3ds-btn n3ds-btn-steel cursor-pointer"
                >
                  <SkipForward size={13} /> Delegar en el 2º entrenador
                </button>
              </div>
            </div>
          ) : (
            /* STATE 3: PRESS ROOM HUB (PENDING LIST + ARCHIVE HISTORY) */
            <div className="space-y-5">
              {/* Pending Conferences */}
              <div className="space-y-2.5">
                <div className="text-[10px] font-pixel uppercase text-yellow-300 flex items-center gap-1.5">
                  <Megaphone size={13} /> RUEDAS DE PRENSA PENDIENTES ({pendingPressConferences.length})
                </div>
                {pendingPressConferences.length > 0 ? (
                  <div className="space-y-2">
                    {pendingPressConferences.map((p) => (
                      <div
                        key={p.id}
                        className="p-3.5 rounded-xl bg-[#081a42] border-2 border-yellow-400/70 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-[9px] font-pixel uppercase px-1.5 py-0.5 rounded border ${TYPE_META[p.type].badgeClass}`}
                            >
                              {TYPE_META[p.type].label}
                            </span>
                            <span className="text-[10px] text-sky-300">{formatShortDate(p.date)}</span>
                          </div>
                          <div className="text-sm font-display font-black text-white mt-1 truncate">
                            {p.title}
                          </div>
                          <div className="text-[11px] text-sky-200/80 truncate">{p.subtitle}</div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={() => dismissPressConference(p.id)}
                            className="px-3 py-1.5 rounded-lg text-[11px] n3ds-btn n3ds-btn-steel cursor-pointer"
                          >
                            Delegar
                          </button>
                          <button
                            onClick={() => {
                              openPressConferenceModal(p.id);
                              setViewMode('active');
                            }}
                            className="px-3.5 py-1.5 rounded-lg text-[11px] n3ds-btn n3ds-btn-gold cursor-pointer"
                          >
                            🎙️ Asistir
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-[#071638] border border-sky-800 text-xs text-sky-200/85 flex items-center gap-2.5">
                    <Sparkles size={16} className="text-yellow-300 shrink-0" />
                    No tienes ruedas de prensa pendientes ahora mismo. Se convocarán automáticamente en días de partido, tras jugar o al cerrar fichajes.
                  </div>
                )}
              </div>

              {/* Archive History */}
              <div className="space-y-2.5">
                <div className="text-[10px] font-pixel uppercase text-sky-300 flex items-center gap-1.5">
                  <Newspaper size={13} /> HISTORIAL DE TITULARES ({history.length})
                </div>
                {history.length > 0 ? (
                  <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                    {history.map((rec) => (
                      <div
                        key={rec.id}
                        className="p-3 rounded-xl bg-[#061434] border border-[#1e40af] space-y-1.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`text-[9px] font-pixel uppercase px-1.5 py-0.5 rounded border ${TYPE_META[rec.type].badgeClass}`}
                          >
                            {TYPE_META[rec.type].label}
                          </span>
                          <span className="text-[10px] text-sky-300/80">{formatShortDate(rec.date)}</span>
                        </div>
                        <div className="text-xs font-display font-black text-white">
                          {rec.headline}
                        </div>
                        {!isNationalOnly && (
                          <div className="flex flex-wrap gap-3 text-[10px] font-bold">
                            <span className={rec.moraleDelta >= 0 ? 'text-emerald-300' : 'text-rose-400'}>
                              Moral {formatDelta(rec.moraleDelta)}
                            </span>
                            <span className={rec.boardDelta >= 0 ? 'text-yellow-300' : 'text-rose-400'}>
                              Directiva {formatDelta(rec.boardDelta)}
                            </span>
                            <span className={rec.fanDelta >= 0 ? 'text-sky-300' : 'text-rose-400'}>
                              Afición {formatDelta(rec.fanDelta)}
                            </span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-[#071638] border border-sky-900 text-xs text-sky-300/75 text-center">
                    Todavía no has dado declaraciones esta temporada.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
