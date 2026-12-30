import React, { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Megaphone,
  Newspaper,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { useGame } from '../../store/GameContext';
import { formatMoney } from '../../engine/utils';
import { formatShortDate } from '../../engine/calendarEngine';
import { TeamBadge } from '../Layout/TeamBadge';
import { PlayerAvatar } from '../Layout/PlayerAvatar';

type NewsFilter = 'all' | 'results' | 'transfers' | 'club';

interface NewsCardItem {
  id: string;
  kind: 'results' | 'transfers' | 'club';
  dateLabel: string;
  sortWeight: number;
  title: string;
  subtitle: string;
  badgeText: string;
  badgeStyle: string;
  playerId?: string;
  homeTeamId?: string;
  awayTeamId?: string;
  scoreLabel?: string;
  fromTeamId?: string | null;
  toTeamId?: string | null;
  onClick?: () => void;
}

export const NewsFeedPanel: React.FC = () => {
  const {
    career,
    userTeam,
    setActiveTab,
    setSelectedPlayerModalId,
    openPressConferenceModal,
  } = useGame();

  const [filter, setFilter] = useState<NewsFilter>('all');
  const sym = career.database.rules.currencySymbol;

  const items = useMemo<NewsCardItem[]>(() => {
    const list: NewsCardItem[] = [];

    // 1) Recent played match results across the whole league
    const playedFixtures = [...career.fixtures]
      .filter((f) => f.played)
      .sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.round - a.round)
      .slice(0, 12);

    playedFixtures.forEach((f, idx) => {
      const home = career.database.teams.find((t) => t.id === f.homeTeamId);
      const away = career.database.teams.find((t) => t.id === f.awayTeamId);
      if (!home || !away) return;

      const isUser = home.id === userTeam.id || away.id === userTeam.id;
      const goalEvents = f.events.filter((e) => e.type === 'goal');
      const highlight = goalEvents[0]?.text || `Partido finalizado en ${home.stadium}.`;

      const winner =
        f.homeGoals > f.awayGoals
          ? `Victoria de ${home.name}`
          : f.awayGoals > f.homeGoals
          ? `Triunfo visitante de ${away.name}`
          : `Empate entre ${home.shortName} y ${away.shortName}`;

      list.push({
        id: `news_fix_${f.id}`,
        kind: 'results',
        dateLabel: f.date ? formatShortDate(f.date) : `Jornada ${f.round}`,
        sortWeight: 900 - idx * 3 + (isUser ? 15 : 0),
        title: `${winner} (${f.homeGoals} - ${f.awayGoals})`,
        subtitle: `Jor. ${f.round} · ${highlight}`,
        badgeText: isUser ? 'TU PARTIDO' : 'RESULTADO',
        badgeStyle: isUser
          ? 'bg-yellow-300 text-slate-950 border-white'
          : 'bg-sky-500/25 text-sky-200 border-sky-400/60',
        homeTeamId: home.id,
        awayTeamId: away.id,
        scoreLabel: `${f.homeGoals} - ${f.awayGoals}`,
        onClick: () => setActiveTab('calendar'),
      });
    });

    // 2) Live transfer & loan deals (both user & AI clubs!)
    career.transferHistory.slice(0, 14).forEach((tr, idx) => {
      const fromT = career.database.teams.find((t) => t.id === tr.fromTeamId);
      const toT = career.database.teams.find((t) => t.id === tr.toTeamId);
      const player = career.database.players.find((p) => p.id === tr.playerId);

      const actionLabel = tr.isLoan
        ? `${toT?.name || 'Club'} consigue cedido a ${tr.playerName}`
        : toT
        ? `${toT.name} ficha a ${tr.playerName}`
        : `${tr.playerName} queda libre`;

      const feeText =
        tr.fee > 0
          ? `${tr.isLoan ? 'Cuota' : 'Traspaso'}: ${formatMoney(tr.fee, sym)}`
          : tr.fromTeamId
          ? 'Intercambio / Libre'
          : 'Agente Libre';

      list.push({
        id: `news_tr_${tr.id}`,
        kind: 'transfers',
        dateLabel: tr.dateLabel,
        sortWeight: 940 - idx * 4,
        title: actionLabel,
        subtitle: `${fromT ? `Desde ${fromT.name}` : 'Agente Libre'} · ${feeText}`,
        badgeText: tr.isLoan ? 'CESIÓN' : tr.isAiTransfer ? 'MERCADO' : 'FICHAJE',
        badgeStyle: tr.isLoan
          ? 'bg-cyan-400 text-slate-950 border-cyan-100'
          : tr.isAiTransfer
          ? 'bg-purple-500/30 text-purple-200 border-purple-400/60'
          : 'bg-emerald-400 text-slate-950 border-emerald-100',
        playerId: player?.id,
        fromTeamId: tr.fromTeamId,
        toTeamId: tr.toTeamId,
        onClick: player ? () => setSelectedPlayerModalId(player.id) : () => setActiveTab('transfers'),
      });
    });

    // 3) Key club / press headlines from Inbox (offers, market events, training, season milestones)
    career.inbox
      .filter((m) => m.category !== 'Partido')
      .slice(0, 10)
      .forEach((m, idx) => {
        const isTransferNews = m.category === 'Fichajes';
        const isPressNews = m.category === 'Prensa';
        list.push({
          id: `news_msg_${m.id}`,
          kind: isTransferNews ? 'transfers' : 'club',
          dateLabel: m.dateLabel,
          sortWeight: (isPressNews ? 920 : 860) - idx * 5,
          title: m.subject,
          subtitle: m.body,
          badgeText: isPressNews ? '🎙️ PRENSA' : m.category.toUpperCase(),
          badgeStyle:
            isPressNews
              ? 'bg-fuchsia-400/25 text-fuchsia-200 border-fuchsia-400/70'
              : m.category === 'Fichajes'
              ? 'bg-amber-400/25 text-yellow-200 border-yellow-400/60'
              : m.category === 'Entrenamiento'
              ? 'bg-emerald-500/25 text-emerald-200 border-emerald-400/60'
              : 'bg-blue-500/25 text-sky-200 border-sky-400/60',
          onClick: () =>
            isPressNews
              ? openPressConferenceModal('hub')
              : setActiveTab(
                  m.category === 'Fichajes'
                    ? 'transfers'
                    : m.category === 'Entrenamiento'
                    ? 'training'
                    : 'competitions'
                ),
        });
      });

    // Deduplicate slightly if identical transfer appears in both transferHistory and inbox
    return list
      .filter((item) => (filter === 'all' ? true : item.kind === filter))
      .sort((a, b) => b.sortWeight - a.sortWeight)
      .slice(0, 14);
  }, [
    career.fixtures,
    career.transferHistory,
    career.inbox,
    career.database.teams,
    career.database.players,
    userTeam.id,
    sym,
    filter,
    setActiveTab,
    setSelectedPlayerModalId,
    openPressConferenceModal,
  ]);

  return (
    <div className="rounded-xl n3ds-panel overflow-hidden">
      <div className="px-4 py-3 n3ds-header-bar flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Newspaper size={17} className="text-yellow-300" />
          <h3 className="text-sm font-display font-black uppercase text-white n3ds-text-shadow">
            Noticias Fútbol Frontier
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              { id: 'all', label: 'Todas' },
              { id: 'results', label: 'Resultados' },
              { id: 'transfers', label: 'Traspasos' },
              { id: 'club', label: 'Club' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`px-2.5 py-1 rounded-md text-[10px] font-display font-bold uppercase border transition cursor-pointer ${
                filter === tab.id
                  ? 'bg-yellow-300 text-slate-950 border-white'
                  : 'bg-[#040e26] text-sky-200 border-[#2563eb] hover:border-sky-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="p-3 bg-[#05122e] space-y-2 max-h-[340px] overflow-y-auto">
        {items.length > 0 ? (
          items.map((item) => {
            const homeT = item.homeTeamId
              ? career.database.teams.find((t) => t.id === item.homeTeamId)
              : undefined;
            const awayT = item.awayTeamId
              ? career.database.teams.find((t) => t.id === item.awayTeamId)
              : undefined;
            const toT = item.toTeamId
              ? career.database.teams.find((t) => t.id === item.toTeamId)
              : undefined;
            const player = item.playerId
              ? career.database.players.find((p) => p.id === item.playerId)
              : undefined;

            return (
              <button
                key={item.id}
                onClick={item.onClick}
                className="w-full text-left p-3 rounded-xl bg-[#081a42] hover:bg-[#102b66] border-2 border-[#1e40af] hover:border-yellow-400 transition flex items-start justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  {/* Visual Thumbnail */}
                  {homeT && awayT ? (
                    <div className="flex items-center gap-1 bg-[#040d22] px-2 py-1.5 rounded-lg border border-sky-400/40 shrink-0">
                      <TeamBadge team={homeT} size="xs" />
                      <span className="font-pixel text-[9px] text-yellow-300 px-1">
                        {item.scoreLabel}
                      </span>
                      <TeamBadge team={awayT} size="xs" />
                    </div>
                  ) : player ? (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <PlayerAvatar player={player} kitColor={toT?.primaryColor || '#38bdf8'} size="sm" />
                      {toT && <TeamBadge team={toT} size="xs" />}
                    </div>
                  ) : (
                    <div className="w-9 h-9 rounded-lg bg-[#040d22] border border-sky-400/40 flex items-center justify-center shrink-0">
                      {item.kind === 'transfers' ? (
                        <ArrowRightLeft size={16} className="text-yellow-300" />
                      ) : item.kind === 'results' ? (
                        <Trophy size={16} className="text-sky-300" />
                      ) : (
                        <Megaphone size={16} className="text-emerald-300" />
                      )}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-[9px] font-pixel uppercase px-1.5 py-0.5 rounded border ${item.badgeStyle}`}
                      >
                        {item.badgeText}
                      </span>
                      <span className="text-[10px] font-semibold text-sky-300/75">
                        {item.dateLabel}
                      </span>
                    </div>
                    <div className="text-xs font-display font-black text-white mt-1 truncate">
                      {item.title}
                    </div>
                    <p className="text-[11px] text-sky-100/80 mt-0.5 line-clamp-2 leading-snug">
                      {item.subtitle}
                    </p>
                  </div>
                </div>
              </button>
            );
          })
        ) : (
          <div className="py-8 text-center text-xs text-sky-300/80 space-y-2">
            <Sparkles size={24} className="mx-auto text-yellow-300" />
            <p>Aún no hay noticias en esta categoría. Avanza días o disputa partidos para llenar la portada.</p>
          </div>
        )}
      </div>
    </div>
  );
};
