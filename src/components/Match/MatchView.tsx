import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  FastForward,
  Handshake,
  MessageSquare,
  Mic,
  Pause,
  Play,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useGame } from '../../store/GameContext';
import {
  createLiveMatchState,
  LiveMatchState,
  performLiveSubstitution,
  stepLiveMatch,
} from '../../engine/matchEngine';
import { HissatsuPolicy, Mentality } from '../../types/game';
import { TeamBadge } from '../Layout/TeamBadge';
import { Pitch2DCanvas } from './Pitch2DCanvas';
import { TeamTalkModal } from './TeamTalkModal';
import { MOOD_META, TeamTalkPhase } from '../../engine/teamTalkEngine';
import { getPositionColors } from '../../engine/utils';
import { CAREER_START_DATE, diffDays, formatSpanishDate } from '../../engine/calendarEngine';
import { soundEngine } from '../../engine/soundEngine';

export const MatchView: React.FC = () => {
  const {
    career,
    userTeam,
    nextUserFixture,
    todaysUserFixture,
    activeFixtureId,
    advanceToNextEvent,
    setActiveTab,
    commitLiveMatchResult,
    openProposeFriendlyModal,
    openPreMatchPressConference,
    notify,
  } = useGame();

  const curDate = career.currentDate || CAREER_START_DATE;
  const fixture =
    todaysUserFixture ||
    career.fixtures.find((f) => f.id === activeFixtureId && !f.played && f.date === curDate);

  const [match, setMatch] = useState<LiveMatchState | null>(() =>
    fixture ? createLiveMatchState(fixture, career.database) : null
  );
  const [subOutId, setSubOutId] = useState<string | null>(null);
  const [teamTalkPhase, setTeamTalkPhase] = useState<TeamTalkPhase | null>(null);
  const lastCutInRef = useRef<string | null>(null);
  const lastGoalsRef = useRef<number>(0);
  const lastStatusRef = useRef<string>('prematch');

  // Match SFX triggers (Hissatsu, Goals, Referee Whistle)
  useEffect(() => {
    if (!match) return;
    if (match.activeCutIn && match.activeCutIn.id !== lastCutInRef.current) {
      lastCutInRef.current = match.activeCutIn.id;
      soundEngine.playHissatsu();
    }
    const totalGoals = match.homeGoals + match.awayGoals;
    if (totalGoals > lastGoalsRef.current) {
      lastGoalsRef.current = totalGoals;
      soundEngine.playGoal();
    }
    if (match.status !== lastStatusRef.current) {
      if (
        (lastStatusRef.current === 'prematch' && match.status === 'playing') ||
        match.status === 'halftime' ||
        match.status === 'fulltime'
      ) {
        soundEngine.playWhistle();
      }
      lastStatusRef.current = match.status;
    }
  }, [match?.activeCutIn?.id, match?.homeGoals, match?.awayGoals, match?.status]);

  useEffect(() => {
    if (fixture && (!match || match.fixtureId !== fixture.id)) {
      setMatch(createLiveMatchState(fixture, career.database));
      setSubOutId(null);
      setTeamTalkPhase(null);
      lastCutInRef.current = null;
      lastGoalsRef.current = 0;
      lastStatusRef.current = 'prematch';
    }
  }, [fixture, career.database, match]);

  useEffect(() => {
    if (!match || match.status !== 'playing') return;
    const intervalMs = match.speed === 4 ? 26 : match.speed === 2 ? 52 : 92;
    const timer = setInterval(() => {
      setMatch((prev) => (prev ? stepLiveMatch(prev, career.database) : prev));
    }, intervalMs);
    return () => clearInterval(timer);
  }, [match?.status, match?.speed, career.database]);

  if (!fixture || !match) {
    const daysLeft = nextUserFixture?.date ? Math.max(0, diffDays(curDate, nextUserFixture.date)) : null;
    const nextHome = nextUserFixture
      ? career.database.teams.find((t) => t.id === nextUserFixture.homeTeamId)
      : null;
    const nextAway = nextUserFixture
      ? career.database.teams.find((t) => t.id === nextUserFixture.awayTeamId)
      : null;

    return (
      <div className="p-8 max-w-2xl mx-auto">
        <div className="rounded-2xl n3ds-panel-gold p-8 text-center space-y-5">
          <Sparkles size={40} className="mx-auto text-yellow-300" />
          <h2 className="text-xl font-display font-black uppercase text-white n3ds-text-shadow">
            {nextUserFixture ? 'Hoy no hay partido oficial' : 'Todos los partidos de la temporada jugados'}
          </h2>
          {nextUserFixture && nextHome && nextAway ? (
            <div className="space-y-4">
              <p className="text-xs font-bold text-yellow-300 uppercase">
                Próximo partido ·{' '}
                {nextUserFixture.isFriendly
                  ? 'AMISTOSO'
                  : nextUserFixture.isCup
                  ? `🏆 COPA (${nextUserFixture.cupStage || 'ELIMINATORIA'})`
                  : `Jornada ${nextUserFixture.round}`}{' '}
                · {nextUserFixture.date ? formatSpanishDate(nextUserFixture.date, true) : ''} (en {daysLeft} días)
              </p>
              <div className="flex items-center justify-center gap-6 bg-[#05112c] rounded-xl p-4 border-2 border-[#2563eb]">
                <div className="flex flex-col items-center">
                  <TeamBadge team={nextHome} size="lg" />
                  <span className="text-xs font-display font-bold text-white mt-1.5">{nextHome.name}</span>
                </div>
                <span className="font-pixel text-xl text-yellow-300">VS</span>
                <div className="flex flex-col items-center">
                  <TeamBadge team={nextAway} size="lg" />
                  <span className="text-xs font-display font-bold text-white mt-1.5">{nextAway.name}</span>
                </div>
              </div>
              <div className="flex flex-wrap justify-center gap-3">
                <button
                  onClick={advanceToNextEvent}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl n3ds-btn n3ds-btn-gold text-xs cursor-pointer"
                >
                  <Play size={14} className="fill-slate-950" />
                  Avanzar Calendario al Próximo Evento
                </button>
                <button
                  onClick={() => openProposeFriendlyModal()}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl n3ds-btn n3ds-btn-green text-xs cursor-pointer"
                >
                  <Handshake size={14} /> Proponer Amistoso
                </button>
                <button
                  onClick={() => setActiveTab('calendar')}
                  className="px-4 py-2.5 rounded-xl n3ds-btn n3ds-btn-steel text-xs cursor-pointer"
                >
                  Ver Calendario
                </button>
              </div>
            </div>
          ) : (
            <p className="text-sm text-sky-200">
              Avanza el calendario hasta el <strong>30 de junio</strong> para cerrar la temporada y comenzar el 1 de julio.
            </p>
          )}
        </div>
      </div>
    );
  }

  const homeTeam = career.database.teams.find((t) => t.id === match.homeTeamId)!;
  const awayTeam = career.database.teams.find((t) => t.id === match.awayTeamId)!;
  const userIsHome = match.homeTeamId === userTeam.id;
  const userTactics = userIsHome ? match.homeTactics : match.awayTactics;
  const userLineup = userIsHome ? match.homeLineup : match.awayLineup;
  const userBench = userIsHome ? match.homeBench : match.awayBench;
  const userSubsUsed = userIsHome ? match.homeSubsUsed : match.awaySubsUsed;

  const totalPoss = Math.max(1, match.homeStats.possessionTicks + match.awayStats.possessionTicks);
  const homePossPct = Math.round((match.homeStats.possessionTicks / totalPoss) * 100);
  const awayPossPct = 100 - homePossPct;

  const updateUserLiveTactics = (patch: Partial<typeof userTactics>) => {
    setMatch((prev) => {
      if (!prev) return prev;
      return userIsHome
        ? { ...prev, homeTactics: { ...prev.homeTactics, ...patch } }
        : { ...prev, awayTactics: { ...prev.awayTactics, ...patch } };
    });
  };

  const handleOrderHissatsu = () => {
    setMatch((prev) => (prev ? { ...prev, forcedHissatsuTeamId: userTeam.id } : prev));
    notify('¡Orden enviada! Tu equipo lanzará una Supertécnica en la próxima jugada.', 'info');
  };

  const handleMakeSub = (inPlayerId: string) => {
    if (!subOutId) return;
    setMatch((prev) =>
      prev ? performLiveSubstitution(prev, userTeam.id, subOutId, inPlayerId, career.database) : prev
    );
    setSubOutId(null);
    notify('Cambio realizado sobre el terreno de juego.', 'success');
  };

  const handleStartOrToggle = () => {
    setMatch((prev) => {
      if (!prev) return prev;
      if (prev.status === 'prematch' || prev.status === 'paused' || prev.status === 'halftime') {
        return { ...prev, status: 'playing' };
      }
      if (prev.status === 'playing') {
        return { ...prev, status: 'paused' };
      }
      return prev;
    });
  };

  return (
    <div className="p-4 lg:p-5 max-w-[1650px] mx-auto space-y-4">
      {/* 3DS Arcade Broadcast Scoreboard */}
      <div className="rounded-xl n3ds-panel-gold px-5 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-1 min-w-[200px]">
          <TeamBadge team={homeTeam} size="md" />
          <div>
            <div className="text-sm lg:text-base font-display font-black uppercase text-white n3ds-text-shadow">
              {homeTeam.name}
            </div>
            <div className="text-[11px] font-semibold text-sky-300">
              LOCAL · {match.homeTactics.mentality}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <span className="font-pixel text-3xl text-yellow-300 n3ds-text-shadow">{match.homeGoals}</span>
          <div className="px-4 py-1.5 rounded-xl bg-[#040d22] border-2 border-sky-400 text-center min-w-[106px] shadow-inner">
            <div className="font-pixel text-base text-yellow-300 leading-none">
              {Math.floor(match.minute)}&apos;
            </div>
            <div className="text-[9px] font-pixel uppercase text-sky-300 mt-1">
              {match.status === 'prematch'
                ? 'PREVIO'
                : match.status === 'halftime'
                ? 'DESCANSO'
                : match.status === 'fulltime'
                ? 'FINAL'
                : `${match.half}A PARTE`}
            </div>
          </div>
          <span className="font-pixel text-3xl text-yellow-300 n3ds-text-shadow">{match.awayGoals}</span>
        </div>

        <div className="flex items-center justify-end gap-3 flex-1 min-w-[200px] text-right">
          <div>
            <div className="text-sm lg:text-base font-display font-black uppercase text-white n3ds-text-shadow">
              {awayTeam.name}
            </div>
            <div className="text-[11px] font-semibold text-sky-300">
              VISIT. · {match.awayTactics.mentality}
            </div>
          </div>
          <TeamBadge team={awayTeam} size="md" />
        </div>
      </div>

      {/* Tactile 3DS Command Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 n3ds-panel rounded-xl px-4 py-2.5">
        <div className="flex items-center gap-2">
          {match.status !== 'fulltime' ? (
            <button
              onClick={handleStartOrToggle}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-gold cursor-pointer"
            >
              {match.status === 'playing' ? (
                <>
                  <Pause size={15} /> Pausar
                </>
              ) : (
                <>
                  <Play size={15} className="fill-slate-950" />
                  {match.status === 'prematch'
                    ? 'Sacar de Centro'
                    : match.status === 'halftime'
                    ? 'Iniciar 2ª Parte'
                    : 'Reanudar'}
                </>
              )}
            </button>
          ) : (
            <button
              onClick={() => commitLiveMatchResult(match)}
              className="flex items-center gap-2 px-5 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-green cursor-pointer"
            >
              <CheckCircle2 size={16} />
              Guardar Resultado
            </button>
          )}

          <div className="flex items-center bg-[#040d22] rounded-lg p-1 border border-[#2563eb] gap-1">
            {([1, 2, 4] as const).map((sp) => (
              <button
                key={sp}
                onClick={() => setMatch((prev) => (prev ? { ...prev, speed: sp } : prev))}
                className={`px-2.5 py-1 rounded text-[10px] font-pixel cursor-pointer ${
                  match.speed === sp ? 'bg-sky-400 text-slate-950' : 'text-sky-300 hover:text-white'
                }`}
              >
                {sp}X
              </button>
            ))}
          </div>

          {match.status === 'prematch' && (
            <>
              <button
                onClick={() => setTeamTalkPhase('prematch')}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs n3ds-btn cursor-pointer ${
                  match.preMatchTalkDone ? 'n3ds-btn-green' : 'n3ds-btn-gold'
                }`}
                title="Dar charla en el vestuario antes del partido (grupal, por posición o individual)"
              >
                <MessageSquare size={14} />
                {match.preMatchTalkDone ? '✓ Charla Prepartido' : 'Charla Prepartido'}
              </button>
              <button
                onClick={() => openPreMatchPressConference(fixture.id)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-blue cursor-pointer"
                title="Comparecer en la rueda de prensa previa al encuentro"
              >
                <Mic size={14} /> Previa en Prensa
              </button>
            </>
          )}

          {match.status === 'halftime' && (
            <button
              onClick={() => setTeamTalkPhase('halftime')}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs n3ds-btn cursor-pointer ${
                match.halfTimeTalkDone ? 'n3ds-btn-green' : 'n3ds-btn-gold animate-pulse'
              }`}
              title="Dar charla del descanso en el vestuario (grupal, por posición o individual)"
            >
              <MessageSquare size={14} />
              {match.halfTimeTalkDone ? '✓ Charla Descanso' : '🗣️ Charla del Descanso'}
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleOrderHissatsu}
            disabled={match.status !== 'playing' || match.forcedHissatsuTeamId === userTeam.id}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs n3ds-btn cursor-pointer ${
              match.forcedHissatsuTeamId === userTeam.id
                ? 'n3ds-btn-gold animate-pulse'
                : 'bg-gradient-to-b from-fuchsia-500 to-purple-700 border-fuchsia-200 text-white disabled:opacity-40'
            }`}
          >
            <Zap size={14} className="fill-current" />
            {match.forcedHissatsuTeamId === userTeam.id ? 'Supertécnica Lista...' : '¡Activar Supertécnica!'}
          </button>

          <select
            value={userTactics.mentality}
            onChange={(e) => updateUserLiveTactics({ mentality: e.target.value as Mentality })}
            className="px-2.5 py-2 rounded-lg bg-[#040d22] border-2 border-[#2563eb] text-xs font-display font-bold text-white"
          >
            {(['Ultra Defensiva', 'Defensiva', 'Equilibrada', 'Ofensiva', 'Fútbol Total'] as Mentality[]).map((m) => (
              <option key={m} value={m}>
                Mentalidad: {m}
              </option>
            ))}
          </select>

          <select
            value={userTactics.hissatsuPolicy}
            onChange={(e) => updateUserLiveTactics({ hissatsuPolicy: e.target.value as HissatsuPolicy })}
            className="px-2.5 py-2 rounded-lg bg-[#040d22] border-2 border-yellow-400/70 text-xs font-display font-bold text-yellow-300"
          >
            {(['Ahorro PT', 'Equilibrado', 'Sin Límites'] as HissatsuPolicy[]).map((p) => (
              <option key={p} value={p}>
                PT: {p}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Halftime / Pre-match Quick Locker Room Banner */}
      {(match.status === 'halftime' && !match.halfTimeTalkDone) && (
        <div className="rounded-xl bg-gradient-to-r from-[#1d4ed8] via-[#0e2d6d] to-[#b45309] border-2 border-yellow-300 px-5 py-3 flex flex-wrap items-center justify-between gap-3 shadow-[0_4px_0_#020817]">
          <div className="flex items-center gap-3">
            <span className="font-pixel text-xs px-2.5 py-1 rounded bg-yellow-300 text-slate-950">
              DESCANSO
            </span>
            <div>
              <div className="text-sm font-display font-black uppercase text-white">
                El equipo espera tus palabras en el vestuario
              </div>
              <div className="text-xs text-sky-100/85">
                Habla con todo el grupo, por líneas (PR/DF/MC/DL) o cara a cara con un jugador antes de la 2ª parte.
              </div>
            </div>
          </div>
          <button
            onClick={() => setTeamTalkPhase('halftime')}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-gold cursor-pointer"
          >
            <MessageSquare size={14} /> Entrar al Vestuario
          </button>
        </div>
      )}

      {/* Main Split: 2D Pitch + Live Commentary / Subs */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-8 space-y-4">
          <Pitch2DCanvas match={match} homeTeam={homeTeam} awayTeam={awayTeam} db={career.database} />

          {/* 3DS Stats Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              { label: 'Posesión', h: `${homePossPct}%`, a: `${awayPossPct}%` },
              { label: 'Tiros', h: match.homeStats.shots, a: match.awayStats.shots },
              { label: 'Técnicas', h: match.homeStats.hissatsuUsed, a: match.awayStats.hissatsuUsed },
              { label: 'Paradas', h: match.homeStats.saves, a: match.awayStats.saves },
              { label: 'Robos', h: match.homeStats.tackles, a: match.awayStats.tackles },
            ].map((st) => (
              <div key={st.label} className="rounded-xl n3ds-panel p-2.5 text-center">
                <div className="text-[9px] font-pixel uppercase text-sky-300">{st.label}</div>
                <div className="flex items-center justify-center gap-2.5 mt-1.5 font-pixel text-xs">
                  <span className="text-yellow-300">{st.h}</span>
                  <span className="text-sky-500 text-[9px]">:</span>
                  <span className="text-rose-300">{st.a}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Commentary & Live PE/PT Subs */}
        <div className="xl:col-span-4 space-y-4 flex flex-col">
          <div className="rounded-xl n3ds-panel overflow-hidden flex flex-col h-[270px]">
            <div className="px-4 py-2.5 n3ds-header-bar flex items-center justify-between">
              <span className="text-xs font-display font-black uppercase text-white flex items-center gap-1.5">
                <FastForward size={14} className="text-yellow-300" />
                Narración en Directo
              </span>
              <span className="font-pixel text-[9px] text-sky-200">{match.events.length} EV</span>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2 bg-[#05122e]">
              {match.events.map((ev) => (
                <div
                  key={ev.id}
                  className={`px-3 py-2 rounded-lg text-xs border-2 ${
                    ev.type === 'goal'
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-100 font-bold'
                      : ev.type === 'hissatsu' || ev.type === 'save'
                      ? 'bg-blue-600/25 border-sky-400 text-sky-100 font-semibold'
                      : ev.type === 'halftime' || ev.type === 'fulltime'
                      ? 'bg-amber-500/20 border-yellow-400 text-yellow-200 font-bold'
                      : 'bg-[#081a42] border-[#1e40af] text-sky-100/90'
                  }`}
                >
                  <span className="font-pixel text-[9px] text-yellow-300 mr-2">{ev.minute}&apos;</span>
                  {ev.text}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl n3ds-panel overflow-hidden flex-1 flex flex-col min-h-[290px]">
            <div className="px-4 py-2.5 n3ds-header-bar flex items-center justify-between">
              <span className="text-xs font-display font-black uppercase text-white flex items-center gap-1.5">
                <ArrowLeftRight size={14} className="text-yellow-300" />
                Cambios ({userSubsUsed}/{career.database.rules.maxSubstitutions})
              </span>
              {subOutId && (
                <span className="text-[10px] font-bold text-yellow-300 animate-pulse">Elige suplente ↓</span>
              )}
            </div>

            <div className="p-2.5 space-y-1.5 overflow-y-auto max-h-[300px] bg-[#05122e]">
              {userLineup.map((pid) => {
                const p = career.database.players.find((pl) => pl.id === pid);
                const lp = match.players[pid];
                if (!p || !lp) return null;
                const selected = subOutId === pid;
                return (
                  <button
                    key={pid}
                    onClick={() => setSubOutId(selected ? null : pid)}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[11px] border-2 transition cursor-pointer ${
                      selected
                        ? 'bg-amber-500/25 border-yellow-400 text-white'
                        : 'bg-[#091c46] border-[#1e40af] hover:border-sky-400 text-sky-100'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`px-1 py-0.5 rounded font-bold border text-[9px] ${getPositionColors(p.position)}`}>
                        {p.position}
                      </span>
                      <span className="font-display font-bold truncate">{p.name}</span>
                      {lp.talkMood && (
                        <span
                          title={`Charla: ${MOOD_META[lp.talkMood].label}`}
                          className="text-xs leading-none shrink-0"
                        >
                          {MOOD_META[lp.talkMood].emoji}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0 font-mono text-[10px] font-bold">
                      <span className={lp.pe / lp.maxPe < 0.35 ? 'text-rose-400' : 'text-emerald-300'}>
                        PE {Math.round(lp.pe)}
                      </span>
                      <span className="text-sky-300">PT {Math.round(lp.pt)}</span>
                      <span className="text-yellow-300">{lp.rating.toFixed(1)}</span>
                    </div>
                  </button>
                );
              })}

              {userBench.length > 0 && (
                <div className="pt-2 mt-2 border-t-2 border-[#1e40af]">
                  <div className="text-[9px] font-pixel uppercase text-sky-400 px-1 mb-1.5">
                    BANQUILLO
                  </div>
                  <div className="space-y-1">
                    {userBench.map((pid) => {
                      const p = career.database.players.find((pl) => pl.id === pid);
                      if (!p) return null;
                      return (
                        <button
                          key={pid}
                          disabled={!subOutId || userSubsUsed >= career.database.rules.maxSubstitutions}
                          onClick={() => handleMakeSub(pid)}
                          className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[11px] bg-[#071637] border border-[#1e40af] hover:border-emerald-400 disabled:opacity-45 text-sky-100 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <span className="flex items-center gap-2">
                            <span className={`px-1 py-0.5 rounded font-bold border text-[9px] ${getPositionColors(p.position)}`}>
                              {p.position}
                            </span>
                            <span className="font-display font-bold">{p.name}</span>
                          </span>
                          <span className="text-[10px] text-emerald-300 font-bold">ENTRAR ↑</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Locker Room Team Talk Modal (Pre-Match & Half-Time) */}
      {teamTalkPhase && (
        <TeamTalkModal
          key={`${match.fixtureId}_${teamTalkPhase}`}
          open={Boolean(teamTalkPhase)}
          phase={teamTalkPhase}
          match={match}
          userTeam={userTeam}
          oppTeam={userIsHome ? awayTeam : homeTeam}
          db={career.database}
          onUpdateMatch={(next) => setMatch(next)}
          onClose={() => setTeamTalkPhase(null)}
          onProceedToPitch={() => {
            setTeamTalkPhase(null);
            setMatch((prev) =>
              prev && (prev.status === 'prematch' || prev.status === 'halftime')
                ? { ...prev, status: 'playing' }
                : prev
            );
          }}
        />
      )}
    </div>
  );
};
