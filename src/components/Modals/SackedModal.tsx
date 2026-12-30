import React, { useMemo } from 'react';
import {
  AlertTriangle,
  Briefcase,
  FolderPlus,
  Globe,
  Home,
  Newspaper,
} from 'lucide-react';
import { useGame } from '../../store/GameContext';
import { getRescueClubOffers } from '../../engine/boardEngine';
import { calculateTeamOverall, formatMoney } from '../../engine/utils';
import { formatSpanishDate } from '../../engine/calendarEngine';
import { TeamBadge } from '../Layout/TeamBadge';
import { CountryFlag } from '../Layout/CountryFlag';

export const SackedModal: React.FC = () => {
  const {
    screen,
    career,
    userTeam,
    isNationalOnly,
    managedNationalTeam,
    acceptRescueClubOffer,
    continueAsNationalManagerAfterSack,
    returnToTitle,
    setShowNewCareerModal,
  } = useGame();

  const isSacked = screen === 'career' && !isNationalOnly && Boolean(career.board?.sacked);

  const rescueOffers = useMemo(
    () => (isSacked ? getRescueClubOffers(career) : []),
    [isSacked, career]
  );

  if (!isSacked) return null;

  const sym = career.database.rules.currencySymbol;
  const sackedDate = career.board?.sackedDate || career.currentDate || '2026-07-01';
  const clubName = career.board?.sackedClubName || userTeam.name;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-3xl rounded-2xl border-[3px] border-rose-400 bg-[#06122c] overflow-hidden shadow-[0_18px_50px_rgba(0,0,0,0.85)] flex flex-col max-h-[92vh]">
        {/* Dramatic Crimson Press Release Header */}
        <div className="px-6 py-5 bg-gradient-to-r from-[#7f1d1d] via-[#991b1b] to-[#450a0a] border-b-2 border-rose-300 flex items-center gap-4 shrink-0">
          <TeamBadge team={userTeam} size="lg" />
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-yellow-300 text-slate-950 font-pixel text-[9px] uppercase">
              <Newspaper size={11} /> ÚLTIMA HORA · COMUNICADO OFICIAL
            </div>
            <h2 className="text-xl sm:text-2xl font-display font-black uppercase text-white n3ds-text-shadow mt-1">
              ¡Has sido despedido de {clubName}!
            </h2>
            <p className="text-xs text-rose-100/90 mt-0.5">
              {formatSpanishDate(sackedDate, true)} · Confianza final de la directiva:{' '}
              <strong className="text-yellow-300">{career.board?.confidence ?? 0}%</strong>
            </p>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 overflow-y-auto min-h-0 bg-[#05122e]">
          {/* Official Board Reason */}
          <div className="rounded-xl bg-rose-950/50 border-2 border-rose-500/70 p-4 flex items-start gap-3">
            <AlertTriangle size={22} className="text-rose-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="text-xs font-display font-black uppercase text-rose-200">
                Motivo de la destitución
              </div>
              <p className="text-xs sm:text-sm text-rose-100/95 leading-relaxed">
                {career.board?.sackedReason ||
                  'La Junta Directiva ha perdido la confianza en tu proyecto deportivo y ha decidido rescindir tu contrato.'}
              </p>
            </div>
          </div>

          {/* Rescue Offers from other clubs */}
          {rescueOffers.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-display font-black uppercase text-yellow-300">
                <Briefcase size={15} /> Clubes interesados en ficharte para continuar esta carrera
              </div>
              <div className="grid grid-cols-1 gap-2.5">
                {rescueOffers.map((club) => {
                  const ovr = calculateTeamOverall(club, career.database.players).overall;
                  return (
                    <div
                      key={club.id}
                      className="p-3.5 rounded-xl bg-[#081a42] border-2 border-[#1e40af] hover:border-yellow-300 transition flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <TeamBadge team={club} size="md" />
                        <div className="min-w-0">
                          <div className="text-sm font-display font-black text-white truncate">
                            {club.name}
                          </div>
                          <div className="text-[11px] text-sky-300">
                            OVR {ovr} · Presupuesto {formatMoney(club.budget, sym)} · Rep. {club.reputation}
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={() => acceptRescueClubOffer(club.id)}
                        className="px-4 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-gold cursor-pointer shrink-0"
                      >
                        ✍️ Firmar con {club.shortName}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Option to continue purely as National Manager if managing a national team */}
          {managedNationalTeam && (
            <div className="p-4 rounded-xl bg-gradient-to-r from-emerald-950/70 to-[#081a42] border-2 border-emerald-400/70 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <CountryFlag
                  code={managedNationalTeam.flag}
                  size="md"
                  primaryColor={managedNationalTeam.primaryColor}
                  secondaryColor={managedNationalTeam.secondaryColor}
                />
                <div className="min-w-0">
                  <div className="text-xs font-display font-black uppercase text-emerald-300">
                    Sigues siendo Seleccionador Nacional
                  </div>
                  <div className="text-xs text-sky-100/90">
                    Puedes continuar esta misma carrera dirigiendo únicamente a{' '}
                    <strong>{managedNationalTeam.name}</strong>.
                  </div>
                </div>
              </div>
              <button
                onClick={continueAsNationalManagerAfterSack}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-green cursor-pointer shrink-0"
              >
                <Globe size={14} /> Seguir con {managedNationalTeam.name}
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-[#040d22] border-t-2 border-rose-900/70 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <span className="text-[11px] text-sky-300/80">
            Elige un nuevo banquillo para seguir tu carrera o comienza una nueva partida.
          </span>
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setShowNewCareerModal(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-blue cursor-pointer"
            >
              <FolderPlus size={14} /> Nueva Carrera
            </button>
            <button
              onClick={returnToTitle}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-steel cursor-pointer"
            >
              <Home size={14} /> Menú Inicial
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
