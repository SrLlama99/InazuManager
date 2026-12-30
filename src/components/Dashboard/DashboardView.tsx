import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Binoculars,
  Briefcase,
  Dumbbell,
  Globe,
  Mail,
  Mic,
  Play,
  Shield,
  Sparkles,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { useGame } from '../../store/GameContext';
import { computeStandings } from '../../engine/careerEngine';
import { calculatePlayerOverall, calculateTeamOverall, formatMoney } from '../../engine/utils';
import { CAREER_START_DATE, diffDays, formatShortDate, formatSpanishDate } from '../../engine/calendarEngine';
import { TeamBadge } from '../Layout/TeamBadge';
import { PlayerAvatar } from '../Layout/PlayerAvatar';
import { CountryFlag } from '../Layout/CountryFlag';
import { NewsFeedPanel } from './NewsFeedPanel';

export const DashboardView: React.FC = () => {
  const {
    career,
    isNationalOnly,
    managedNationalTeam,
    userTeam,
    nextUserFixture,
    todaysUserFixture,
    pendingIncomingOffers,
    pendingPressConferences,
    openPressConferenceModal,
    dismissPressConference,
    pendingJobOffers,
    setShowJobOffersModal,
    advanceToNextEvent,
    setActiveTab,
    setActiveFixtureId,
    markInboxRead,
    setSelectedPlayerModalId,
  } = useGame();

  const [selectedMsgId, setSelectedMsgId] = useState<string | null>(career.inbox[0]?.id || null);

  const mainComp = career.database.competitions[0];
  const standings = mainComp ? computeStandings(mainComp, career.fixtures) : [];
  const userRank = standings.findIndex((r) => r.teamId === userTeam.id) + 1;

  const teamPlayers = career.database.players.filter((p) => p.teamId === userTeam.id);
  const avgFitness = teamPlayers.length
    ? Math.round(teamPlayers.reduce((s, p) => s + p.fitness, 0) / teamPlayers.length)
    : 0;
  const avgMorale = teamPlayers.length
    ? Math.round(teamPlayers.reduce((s, p) => s + p.morale, 0) / teamPlayers.length)
    : 0;
  const ratings = calculateTeamOverall(userTeam, career.database.players);

  const homeTeam = nextUserFixture
    ? career.database.teams.find((t) => t.id === nextUserFixture.homeTeamId)
    : null;
  const awayTeam = nextUserFixture
    ? career.database.teams.find((t) => t.id === nextUserFixture.awayTeamId)
    : null;

  const inaLinkMessages = career.inbox.filter((m) => m.sender !== 'Noticias del Mercado');
  const selectedMsg = inaLinkMessages.find((m) => m.id === selectedMsgId) || inaLinkMessages[0];

  // Dedicated National Team Manager Dashboard when playing pure National Team mode
  if (isNationalOnly && managedNationalTeam) {
    const intl = career.international;
    const allIntlMatches = (intl?.competitions || []).flatMap((c) => c.matches);
    const myMatches = allIntlMatches
      .filter((m) => m.homeTeamId === managedNationalTeam.id || m.awayTeamId === managedNationalTeam.id)
      .sort((a, b) => a.date.localeCompare(b.date));
    const nextIntlMatch = myMatches.find((m) => !m.played);
    const nextOpp = nextIntlMatch
      ? intl?.teams.find(
          (t) =>
            t.id ===
            (nextIntlMatch.homeTeamId === managedNationalTeam.id
              ? nextIntlMatch.awayTeamId
              : nextIntlMatch.homeTeamId)
        )
      : null;
    const curDate = career.currentDate || CAREER_START_DATE;

    return (
      <div className="p-6 max-w-[1600px] mx-auto space-y-6">
        {/* National Manager Hero Card */}
        <div className="rounded-2xl n3ds-panel-gold p-6 flex flex-wrap items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <CountryFlag
              code={managedNationalTeam.flag}
              size="lg"
              primaryColor={managedNationalTeam.primaryColor}
              secondaryColor={managedNationalTeam.secondaryColor}
            />
            <div>
              <div className="text-[10px] font-pixel uppercase text-yellow-300">
                MODO SELECCIONADOR NACIONAL · TEMPORADA {career.season}
              </div>
              <h2 className="text-2xl font-display font-black uppercase text-white n3ds-text-shadow mt-0.5">
                {managedNationalTeam.name} ({managedNationalTeam.country})
              </h2>
              <p className="text-xs text-sky-100/85 mt-1">
                Seleccionador: <strong className="text-white">{career.managerName}</strong> · Confederación:{' '}
                <strong className="text-sky-300">{managedNationalTeam.confederation}</strong> · Media OVR:{' '}
                <strong className="text-yellow-300">{managedNationalTeam.rating}</strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => setActiveTab('competitions')}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs n3ds-btn n3ds-btn-gold cursor-pointer"
            >
              <Globe size={15} /> Abrir Torneos FFI y Convocatoria
            </button>
            <button
              onClick={advanceToNextEvent}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs n3ds-btn n3ds-btn-blue cursor-pointer"
            >
              <Play size={14} className="fill-white" /> Avanzar al Próximo Evento FFI
            </button>
          </div>
        </div>

        {/* Pending Managerial Job Offers Banner (National Manager) */}
        {pendingJobOffers.length > 0 && (
          <div className="rounded-xl bg-gradient-to-r from-[#065f46] via-[#0e2d6d] to-[#1d4ed8] border-2 border-emerald-300 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-[0_4px_0_#020817]">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-400 text-slate-950 flex items-center justify-center border-2 border-white shrink-0">
                <Briefcase size={20} />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-pixel uppercase text-emerald-300">
                  💼 OFERTA DE BANQUILLO RECIBIDA ({pendingJobOffers.length})
                </div>
                <div className="text-sm font-display font-black uppercase text-white truncate">
                  {pendingJobOffers[0].kind === 'national'
                    ? `La selección ${pendingJobOffers[0].teamName} quiere contratarte`
                    : `${pendingJobOffers[0].teamName} te ofrece su banquillo`}
                </div>
                <div className="text-xs text-sky-100/85 truncate">
                  {pendingJobOffers[0].reason}
                </div>
              </div>
            </div>
            <button
              onClick={() => setShowJobOffersModal(true)}
              className="px-4 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-gold cursor-pointer shrink-0"
            >
              Ver Propuesta ▶
            </button>
          </div>
        )}

        {/* Pending Press Conference Banner (National Manager) */}
        {pendingPressConferences.length > 0 && (
          <div className="rounded-xl bg-gradient-to-r from-[#0e2d6d] via-[#1d4ed8] to-[#7e22ce] border-2 border-yellow-300 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-[0_4px_0_#020817]">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-yellow-300 text-slate-950 flex items-center justify-center border-2 border-white shrink-0">
                <Mic size={20} />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-pixel uppercase text-yellow-300">
                  🎙️ SALA DE PRENSA CONVOCADA ({pendingPressConferences.length})
                </div>
                <div className="text-sm font-display font-black text-white truncate">
                  {pendingPressConferences[0].title}
                </div>
                <div className="text-xs text-sky-100/85 truncate">
                  {pendingPressConferences[0].subtitle}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => dismissPressConference(pendingPressConferences[0].id)}
                className="px-3 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-steel cursor-pointer"
              >
                Delegar
              </button>
              <button
                onClick={() => openPressConferenceModal(pendingPressConferences[0].id)}
                className="px-4 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-gold cursor-pointer"
              >
                🎙️ Atender a la Prensa
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-7 space-y-5">
            {/* Next International Fixture */}
            <div className="rounded-xl n3ds-panel p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-pixel uppercase text-yellow-300">
                  PRÓXIMO COMPROMISO INTERNACIONAL
                </h3>
                {nextIntlMatch && (
                  <span className="text-xs font-bold text-sky-300">
                    {nextIntlMatch.stage} · {formatShortDate(nextIntlMatch.date)} (en{' '}
                    {Math.max(0, diffDays(curDate, nextIntlMatch.date))}d)
                  </span>
                )}
              </div>

              {nextIntlMatch && nextOpp ? (
                <div className="grid grid-cols-3 items-center gap-4 bg-[#05112c] rounded-xl p-4 border-2 border-[#2563eb] text-center">
                  <div className="flex flex-col items-center gap-1.5">
                    <CountryFlag
                      code={managedNationalTeam.flag}
                      size="lg"
                      primaryColor={managedNationalTeam.primaryColor}
                      secondaryColor={managedNationalTeam.secondaryColor}
                    />
                    <div className="text-sm font-display font-black text-yellow-300">
                      {managedNationalTeam.name}
                    </div>
                  </div>
                  <div className="font-pixel text-xl text-yellow-300">VS</div>
                  <div className="flex flex-col items-center gap-1.5">
                    <CountryFlag
                      code={nextOpp.flag}
                      size="lg"
                      primaryColor={nextOpp.primaryColor}
                      secondaryColor={nextOpp.secondaryColor}
                    />
                    <div className="text-sm font-display font-black text-white">{nextOpp.name}</div>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-[#05112c] border border-sky-800 text-xs text-sky-200">
                  Todos los partidos internacionales programados de esta fase han finalizado. Consulta el cuadro FFI o avanza hasta la próxima temporada.
                </div>
              )}
            </div>

            <NewsFeedPanel />

            {/* Inbox */}
            <div className="rounded-xl n3ds-panel overflow-hidden">
              <div className="px-4 py-3 n3ds-header-bar flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Mail size={17} className="text-yellow-300" />
                  <h3 className="text-sm font-display font-black uppercase text-white">
                    InaLink · Buzón del Seleccionador
                  </h3>
                </div>
                <span className="font-pixel text-[9px] text-sky-200">{inaLinkMessages.length} MSG</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-12 min-h-[220px]">
                <div className="md:col-span-5 border-r-2 border-[#1e40af] divide-y divide-[#173574] max-h-[260px] overflow-y-auto bg-[#061434]">
                  {inaLinkMessages.slice(0, 12).map((msg) => (
                    <button
                      key={msg.id}
                      onClick={() => {
                        setSelectedMsgId(msg.id);
                        markInboxRead(msg.id);
                      }}
                      className={`w-full text-left p-3 transition cursor-pointer ${
                        selectedMsg?.id === msg.id ? 'bg-blue-600/30 border-l-4 border-l-yellow-400' : 'hover:bg-[#0d2254]'
                      }`}
                    >
                      <div className="text-[10px] font-bold text-sky-300">{msg.sender}</div>
                      <div className="text-xs font-bold text-white truncate">{msg.subject}</div>
                    </button>
                  ))}
                </div>
                <div className="md:col-span-7 p-4 bg-[#07173b]">
                  {selectedMsg ? (
                    <div className="space-y-2">
                      <div className="text-[11px] font-bold text-yellow-300">
                        {selectedMsg.sender} · {selectedMsg.dateLabel}
                      </div>
                      <h4 className="text-sm font-display font-black text-white">{selectedMsg.subject}</h4>
                      <p className="text-xs text-sky-100/90 leading-relaxed">{selectedMsg.body}</p>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          </div>

          {/* Right: Managed National Team Key Stars */}
          <div className="xl:col-span-5 rounded-xl n3ds-panel p-5 space-y-3">
            <h3 className="text-xs font-pixel uppercase text-yellow-300 flex items-center gap-1.5">
              <Sparkles size={14} /> ESTRELLAS DE {managedNationalTeam.name.toUpperCase()}
            </h3>
            <div className="space-y-2">
              {managedNationalTeam.stars.map((st) => (
                <div
                  key={st.name}
                  className="p-3 rounded-xl bg-[#040d22] border border-sky-800 flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-display font-black text-white">
                      {st.name} <span className="text-sky-400 text-[10px]">({st.position})</span>
                    </div>
                    <div className="text-[11px] text-purple-300">⚡ {st.signatureHissatsu}</div>
                  </div>
                  <span className="font-pixel text-[10px] text-yellow-300">OVR {st.ovr}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const topPlayers = [...teamPlayers]
    .sort((a, b) => calculatePlayerOverall(b) - calculatePlayerOverall(a))
    .slice(0, 4);

  return (
    <div className="p-5 lg:p-6 space-y-5 max-w-[1600px] mx-auto">
      {/* 3DS Top HUD Metric Cartridges */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl n3ds-panel p-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] font-pixel uppercase text-sky-300">POSICION</p>
            <div className="text-2xl font-pixel text-yellow-300 mt-2 n3ds-text-shadow">
              {userRank > 0 ? `#${userRank}` : '-'}
              <span className="text-xs font-display text-sky-300 ml-1">/ {standings.length}</span>
            </div>
            <p className="text-xs text-sky-200/80 mt-1 font-semibold">{mainComp?.name || 'Sin competición'}</p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-gradient-to-b from-yellow-300 to-orange-500 border-2 border-yellow-100 flex items-center justify-center text-slate-950 shadow-[0_3px_0_#422006]">
            <Trophy size={24} />
          </div>
        </div>

        <div className="rounded-xl n3ds-panel p-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] font-pixel uppercase text-sky-300">PODER DEL 11</p>
            <div className="text-2xl font-pixel text-white mt-2 n3ds-text-shadow">{ratings.overall}</div>
            <p className="text-xs text-sky-200 mt-1 font-display font-bold">
              ATQ <span className="text-rose-400">{ratings.attack}</span> · MED{' '}
              <span className="text-emerald-400">{ratings.midfield}</span> · DEF{' '}
              <span className="text-sky-400">{ratings.defense}</span>
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-gradient-to-b from-sky-400 to-blue-700 border-2 border-sky-200 flex items-center justify-center text-white shadow-[0_3px_0_#020817]">
            <Shield size={24} />
          </div>
        </div>

        <div className="rounded-xl n3ds-panel p-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] font-pixel uppercase text-sky-300">FORMA / MORAL</p>
            <div className="text-xl font-pixel text-emerald-300 mt-2 n3ds-text-shadow">
              {avgFitness}%<span className="text-sky-500 mx-1">/</span>
              <span className="text-yellow-300">{avgMorale}%</span>
            </div>
            <p className="text-xs text-sky-200/80 mt-1 font-semibold">
              {career.lastTrainedDate === (career.currentDate || '2026-07-01')
                ? '✓ Entreno de hoy listo'
                : career.autoTraining !== false
                ? '🤖 Plan semanal automático'
                : '⚡ Entreno de hoy pendiente'}
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-gradient-to-b from-emerald-400 to-green-700 border-2 border-emerald-200 flex items-center justify-center text-slate-950 shadow-[0_3px_0_#052e16]">
            <Dumbbell size={24} />
          </div>
        </div>

        <div className="rounded-xl n3ds-panel p-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] font-pixel uppercase text-sky-300">PRESUPUESTO</p>
            <div className="text-lg font-display font-black text-yellow-300 mt-1.5 n3ds-text-shadow">
              {formatMoney(userTeam.budget, career.database.rules.currencySymbol)}
            </div>
            <p className="text-xs text-sky-200/80 mt-1 font-semibold">
              {teamPlayers.length} jugadores · Rep. {userTeam.reputation}
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-gradient-to-b from-purple-400 to-indigo-700 border-2 border-purple-200 flex items-center justify-center text-white shadow-[0_3px_0_#1e1b4b]">
            <Zap size={24} />
          </div>
        </div>
      </div>

      {/* Board Ultimatum / Sacking Risk Alert */}
      {career.board && (career.board.warningIssued || career.board.confidence <= 30) && (
        <div className="rounded-xl bg-gradient-to-r from-[#7f1d1d] via-[#991b1b] to-[#7c2d12] border-2 border-yellow-300 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-[0_4px_0_#020817]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-rose-500 text-white flex items-center justify-center border-2 border-yellow-300 shrink-0 animate-pulse">
              <AlertTriangle size={20} />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-pixel uppercase text-yellow-300">
                🚨 ULTIMÁTUM DE LA DIRECTIVA · CONFIANZA {career.board.confidence}%
              </div>
              <div className="text-sm font-display font-black uppercase text-white truncate">
                {career.board.warningIssued
                  ? `Te quedan ${career.board.warningMatchesRemaining ?? 1} ${
                      (career.board.warningMatchesRemaining ?? 1) === 1 ? 'partido' : 'partidos'
                    } para salvar tu puesto (meta ≥ 34%)`
                  : 'Tu puesto en el banquillo está en peligro crítico'}
              </div>
              <div className="text-xs text-rose-100/85 truncate">
                Si la confianza cae al 18% o no remontas a tiempo, la directiva te despedirá.
              </div>
            </div>
          </div>
          <button
            onClick={() => setActiveTab('board')}
            className="px-4 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-gold cursor-pointer shrink-0"
          >
            Ver Directiva ▶
          </button>
        </div>
      )}

      {/* Pending Managerial Job Offers Banner (Club Manager) */}
      {pendingJobOffers.length > 0 && (
        <div className="rounded-xl bg-gradient-to-r from-[#065f46] via-[#0e2d6d] to-[#1d4ed8] border-2 border-emerald-300 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-[0_4px_0_#020817]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-400 text-slate-950 flex items-center justify-center border-2 border-white shrink-0">
              <Briefcase size={20} />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-pixel uppercase text-emerald-300">
                💼 OFERTA DE BANQUILLO RECIBIDA
                {pendingJobOffers.length > 1 ? ` (${pendingJobOffers.length})` : ''}
              </div>
              <div className="text-sm font-display font-black uppercase text-white truncate">
                {pendingJobOffers[0].kind === 'national'
                  ? `🌍 ${pendingJobOffers[0].teamName} te ofrece el puesto de Seleccionador`
                  : `⚽ ${pendingJobOffers[0].teamName} quiere ficharte como entrenador`}
              </div>
              <div className="text-xs text-sky-100/85 truncate">
                {pendingJobOffers[0].reason}
              </div>
            </div>
          </div>
          <button
            onClick={() => setShowJobOffersModal(true)}
            className="px-4 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-gold cursor-pointer shrink-0"
          >
            Revisar Oferta ▶
          </button>
        </div>
      )}

      {/* Pending Press Conference Banner (Club Manager) */}
      {pendingPressConferences.length > 0 && (
        <div className="rounded-xl bg-gradient-to-r from-[#0e2d6d] via-[#1d4ed8] to-[#7e22ce] border-2 border-yellow-300 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-[0_4px_0_#020817]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-yellow-300 text-slate-950 flex items-center justify-center border-2 border-white shrink-0">
              <Mic size={20} />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-pixel uppercase text-yellow-300">
                🎙️ RUEDA DE PRENSA PENDIENTE
                {pendingPressConferences.length > 1 ? ` (${pendingPressConferences.length})` : ''}
              </div>
              <div className="text-sm font-display font-black uppercase text-white truncate">
                {pendingPressConferences[0].title}
              </div>
              <div className="text-xs text-sky-100/85 truncate">
                {pendingPressConferences[0].subtitle}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => dismissPressConference(pendingPressConferences[0].id)}
              className="px-3 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-steel cursor-pointer"
            >
              Delegar
            </button>
            <button
              onClick={() => openPressConferenceModal(pendingPressConferences[0].id)}
              className="px-4 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-gold cursor-pointer"
            >
              🎙️ Atender a la Prensa
            </button>
          </div>
        </div>
      )}

      {/* Pending Incoming Transfer Offers Alert */}
      {pendingIncomingOffers.length > 0 && (
        <div className="rounded-xl bg-gradient-to-r from-[#1d4ed8] via-[#0f295e] to-[#7c2d12] border-2 border-yellow-300 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-[0_4px_0_#020817]">
          <div className="flex items-center gap-3">
            <span className="font-pixel text-xs px-2.5 py-1 rounded bg-yellow-300 text-slate-950 animate-pulse">
              📩 {pendingIncomingOffers.length}
            </span>
            <div>
              <div className="text-sm font-display font-black uppercase text-white">
                ¡Has recibido {pendingIncomingOffers.length === 1 ? 'una oferta de traspaso' : `${pendingIncomingOffers.length} ofertas de traspaso`} por tus jugadores!
              </div>
              <div className="text-xs text-sky-200">
                Clubes rivales buscan reforzar posiciones clave con futbolistas de {userTeam.name}.
              </div>
            </div>
          </div>
          <button
            onClick={() => setActiveTab('transfers')}
            className="px-4 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-gold cursor-pointer"
          >
            Ver y Negociar Ofertas ▶
          </button>
        </div>
      )}

      {/* Main Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 space-y-5">
          {/* Featured Next Match 3DS VS Screen */}
          <div className="rounded-xl n3ds-panel-gold overflow-hidden">
            <div className="px-5 py-3 bg-gradient-to-r from-[#1d4ed8] via-[#0e2d6d] to-[#1d4ed8] border-b-2 border-yellow-400/70 flex items-center justify-between">
              <div>
                <span className="text-[9px] font-pixel uppercase text-yellow-300">
                  PROXIMO DUELO ·{' '}
                  {nextUserFixture?.isFriendly
                    ? 'AMISTOSO'
                    : nextUserFixture?.isCup
                    ? `🏆 COPA (${nextUserFixture.cupStage || 'ELIMINATORIA'})`
                    : `JORNADA ${nextUserFixture?.round ?? '-'}`}
                  {nextUserFixture?.date &&
                    ` · ${formatSpanishDate(nextUserFixture.date)} (${Math.max(
                      0,
                      diffDays(career.currentDate || CAREER_START_DATE, nextUserFixture.date)
                    )}d)`}
                </span>
                <h2 className="text-base font-display font-black uppercase text-white mt-0.5 n3ds-text-shadow">
                  {homeTeam ? homeTeam.stadium : 'Liga completada — Cierre el 30 de Junio'}
                </h2>
              </div>
              {todaysUserFixture ? (
                <button
                  onClick={() => {
                    setActiveFixtureId(todaysUserFixture.id);
                    setActiveTab('match');
                  }}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-gold cursor-pointer"
                >
                  <Play size={14} className="fill-slate-950" />
                  ¡Jugar Hoy!
                </button>
              ) : nextUserFixture ? (
                <button
                  onClick={advanceToNextEvent}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-blue cursor-pointer"
                >
                  <Play size={14} className="fill-white" />
                  Avanzar Fecha
                </button>
              ) : null}
            </div>

            <div className="p-5">
              {nextUserFixture && homeTeam && awayTeam ? (
                <div className="grid grid-cols-3 items-center gap-4 bg-[#05112c]/90 rounded-xl p-4 border-2 border-[#2563eb]">
                  <div className="flex flex-col items-center text-center">
                    <TeamBadge team={homeTeam} size="xl" />
                    <div className="font-display font-black text-white mt-2 text-sm uppercase">
                      {homeTeam.name}
                    </div>
                    <div className="text-[11px] font-bold text-sky-300">
                      OVR {calculateTeamOverall(homeTeam, career.database.players).overall} · LOCAL
                    </div>
                  </div>
                  <div className="flex flex-col items-center">
                    <span className="font-pixel text-2xl text-yellow-300 italic n3ds-text-shadow">VS</span>
                    <div className="mt-2.5 px-3 py-1 rounded-md bg-[#0b2358] border border-sky-400 text-sky-200 text-[10px] font-pixel">
                      {career.database.rules.matchDurationMinutes} MIN 2D
                    </div>
                  </div>
                  <div className="flex flex-col items-center text-center">
                    <TeamBadge team={awayTeam} size="xl" />
                    <div className="font-display font-black text-white mt-2 text-sm uppercase">
                      {awayTeam.name}
                    </div>
                    <div className="text-[11px] font-bold text-sky-300">
                      OVR {calculateTeamOverall(awayTeam, career.database.players).overall} · VISIT.
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-[#05112c] rounded-xl p-6 text-center border-2 border-sky-500/40">
                  <Sparkles className="mx-auto text-yellow-300 mb-2" size={28} />
                  <p className="text-sm text-sky-100">
                    ¡Temporada finalizada! Pulsa <strong className="text-emerald-300">Temp. {career.season + 1}</strong> arriba.
                  </p>
                </div>
              )}

              <div className="grid grid-cols-3 gap-3 mt-4">
                <button
                  onClick={() => setActiveTab('tactics')}
                  className="flex items-center justify-between px-3 py-2.5 rounded-lg text-[11px] n3ds-btn n3ds-btn-steel cursor-pointer"
                >
                  <span className="flex items-center gap-1.5">
                    <Users size={14} className="text-sky-300" />
                    Táctica
                  </span>
                  <ArrowRight size={13} />
                </button>
                <button
                  onClick={() => setActiveTab('training')}
                  className="flex items-center justify-between px-3 py-2.5 rounded-lg text-[11px] n3ds-btn n3ds-btn-steel cursor-pointer"
                >
                  <span className="flex items-center gap-1.5">
                    <Dumbbell size={14} className="text-emerald-300" />
                    Entrenar
                  </span>
                  <ArrowRight size={13} />
                </button>
                <button
                  onClick={() => setActiveTab('scouting')}
                  className="flex items-center justify-between px-3 py-2.5 rounded-lg text-[11px] n3ds-btn n3ds-btn-gold cursor-pointer"
                >
                  <span className="flex items-center gap-1.5">
                    <Binoculars size={14} />
                    Ojeo
                  </span>
                  <ArrowRight size={13} />
                </button>
              </div>
            </div>
          </div>

          {/* Live Football Frontier News Section */}
          <NewsFeedPanel />

          {/* 3DS Inalink / Inbox */}
          <div className="rounded-xl n3ds-panel overflow-hidden">
            <div className="px-4 py-3 n3ds-header-bar flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Mail size={17} className="text-yellow-300" />
                <h3 className="text-sm font-display font-black uppercase text-white">InaLink · Buzón del Club</h3>
              </div>
              <span className="font-pixel text-[9px] text-sky-200">{inaLinkMessages.length} MSG</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-12 min-h-[235px]">
              <div className="md:col-span-5 border-r-2 border-[#1e40af] divide-y divide-[#173574] max-h-[275px] overflow-y-auto bg-[#061434]">
                {inaLinkMessages.slice(0, 12).map((msg) => {
                  const active = selectedMsg?.id === msg.id;
                  return (
                    <button
                      key={msg.id}
                      onClick={() => {
                        setSelectedMsgId(msg.id);
                        if (!msg.read) markInboxRead(msg.id);
                      }}
                      className={`w-full text-left px-3.5 py-2.5 transition cursor-pointer ${
                        active ? 'bg-blue-600/35 border-l-4 border-l-yellow-400' : 'hover:bg-[#0e265c]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-sky-300 truncate">{msg.sender}</span>
                        <span className="text-[10px] text-sky-400/60 shrink-0">{msg.dateLabel}</span>
                      </div>
                      <div className={`text-xs mt-0.5 truncate ${msg.read ? 'text-sky-100/80' : 'text-yellow-200 font-bold'}`}>
                        {!msg.read && '⚡ '}
                        {msg.subject}
                      </div>
                    </button>
                  );
                })}
              </div>
              <div className="md:col-span-7 p-5 bg-[#07183c]">
                {selectedMsg ? (
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-[9px] font-pixel uppercase px-2 py-1 rounded bg-[#0c2761] border border-yellow-400/60 text-yellow-300">
                        {selectedMsg.category}
                      </span>
                      <span className="text-xs text-sky-300/70">{selectedMsg.dateLabel}</span>
                    </div>
                    <h4 className="text-base font-display font-black text-white">{selectedMsg.subject}</h4>
                    <p className="text-xs text-sky-300 mt-0.5 font-semibold">De: {selectedMsg.sender}</p>
                    <p className="text-sm text-sky-100/90 leading-relaxed mt-3.5">{selectedMsg.body}</p>
                  </div>
                ) : (
                  <p className="text-sm text-sky-400">Sin mensajes.</p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Mini Standings + Star Player 3DS Cards */}
        <div className="xl:col-span-5 space-y-5">
          <div className="rounded-xl n3ds-panel overflow-hidden">
            <div className="px-4 py-3 n3ds-header-bar flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Trophy size={17} className="text-yellow-300" />
                <h3 className="text-sm font-display font-black uppercase text-white">
                  {mainComp?.name || 'Clasificación'}
                </h3>
              </div>
              <button
                onClick={() => setActiveTab('competitions')}
                className="text-xs font-display font-bold text-yellow-300 hover:underline cursor-pointer"
              >
                Tabla completa →
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#05112c] text-sky-300 font-display uppercase text-[10px] border-b border-[#1e40af]">
                  <tr>
                    <th className="py-2.5 pl-4 text-left">#</th>
                    <th className="py-2.5 text-left">Equipo</th>
                    <th className="py-2.5 text-center">PJ</th>
                    <th className="py-2.5 text-center">DG</th>
                    <th className="py-2.5 pr-4 text-right">PTS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#173574]">
                  {standings.map((row, i) => {
                    const t = career.database.teams.find((tm) => tm.id === row.teamId);
                    const isUser = row.teamId === userTeam.id;
                    return (
                      <tr key={row.teamId} className={isUser ? 'bg-blue-600/25' : 'hover:bg-[#0e265c]/60'}>
                        <td className="py-2 pl-4 font-pixel text-[10px]">
                          {i === 0 ? <span className="text-yellow-300">1</span> : <span className="text-sky-400">{i + 1}</span>}
                        </td>
                        <td className="py-2">
                          <div className="flex items-center gap-2.5">
                            <TeamBadge team={t} size="xs" />
                            <span className={`font-display font-bold ${isUser ? 'text-yellow-300' : 'text-white'}`}>
                              {t?.name}
                            </span>
                          </div>
                        </td>
                        <td className="py-2 text-center text-sky-200 font-mono">{row.played}</td>
                        <td className="py-2 text-center text-sky-200 font-mono">
                          {row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}
                        </td>
                        <td className="py-2 pr-4 text-right font-pixel text-xs text-yellow-300">{row.points}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* 3DS Star Player Cards */}
          <div className="rounded-xl n3ds-panel overflow-hidden">
            <div className="px-4 py-3 n3ds-header-bar flex items-center justify-between">
              <h3 className="text-sm font-display font-black uppercase text-white">
                ⚡ Estrellas de {userTeam.shortName}
              </h3>
              <button
                onClick={() => setActiveTab('squad')}
                className="text-xs font-display font-bold text-yellow-300 hover:underline cursor-pointer"
              >
                Plantilla →
              </button>
            </div>
            <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {topPlayers.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setSelectedPlayerModalId(p.id)}
                  className="flex items-center gap-3 p-2.5 rounded-xl bg-[#061534] hover:bg-[#102b66] border-2 border-[#2563eb] hover:border-yellow-400 transition text-left cursor-pointer shadow-[0_3px_0_#020817]"
                >
                  <PlayerAvatar player={p} kitColor={userTeam.primaryColor} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-display font-bold text-white truncate">{p.name}</div>
                    <div className="text-[10px] text-sky-300 font-semibold">
                      {p.position} · {p.element}
                    </div>
                    <div className="text-[10px] text-yellow-300/90 mt-0.5">
                      {p.hissatsuIds.length} Supertécnicas
                    </div>
                  </div>
                  <div className="px-2 py-1 rounded-lg bg-[#040d22] border border-yellow-400/70 font-pixel text-xs text-yellow-300">
                    {calculatePlayerOverall(p)}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
