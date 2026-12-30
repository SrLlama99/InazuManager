import React from 'react';
import {
  Briefcase,
  CheckCircle2,
  Clock,
  Globe,
  Shield,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import { useGame } from '../../store/GameContext';
import { ManagerJobOffer } from '../../types/game';
import { calculateTeamOverall, formatMoney } from '../../engine/utils';
import { formatShortDate } from '../../engine/calendarEngine';
import { TeamBadge } from '../Layout/TeamBadge';
import { CountryFlag } from '../Layout/CountryFlag';

export const JobOffersModal: React.FC = () => {
  const {
    career,
    userTeam,
    isNationalOnly,
    managedNationalTeam,
    showJobOffersModal,
    setShowJobOffersModal,
    pendingJobOffers,
    acceptJobOffer,
    rejectJobOffer,
    openConfirmDialog,
  } = useGame();

  if (!showJobOffersModal) return null;

  const sym = career.database.rules.currencySymbol;
  const pastOffers = (career.jobOffers || []).filter((o) => o.status !== 'pending').slice(0, 8);

  const handleConfirmAccept = (offer: ManagerJobOffer) => {
    const isClub = offer.kind === 'club';
    const transitionDetail = isClub
      ? isNationalOnly
        ? `Pasarás a dirigir a ${offer.teamName} compaginándolo con tu Selección Nacional (${managedNationalTeam?.name || 'FFI'}).`
        : `Dejarás el banquillo de ${userTeam.name} para firmar por ${offer.teamName} (confianza inicial ${offer.startingConfidence}%).`
      : career.careerMode === 'club'
      ? `Compaginarás tu cargo actual en ${userTeam.name} con el puesto de Seleccionador Nacional de ${offer.teamName}.`
      : `Dejarás ${managedNationalTeam?.name || 'tu selección actual'} para pasar a dirigir a ${offer.teamName}.`;

    openConfirmDialog({
      title: isClub
        ? `¿Firmar con ${offer.teamName}?`
        : `¿Aceptar la selección ${offer.teamName}?`,
      message: transitionDetail,
      detail: 'Podrás continuar tu carrera normalmente en la misma partida guardada.',
      confirmLabel: isClub ? `Firmar por ${offer.teamName}` : `Dirigir a ${offer.teamName}`,
      variant: 'gold',
      onConfirm: () => acceptJobOffer(offer.id),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={() => setShowJobOffersModal(false)}
    >
      <div
        className="w-full max-w-3xl rounded-2xl n3ds-panel-gold overflow-hidden flex flex-col max-h-[90vh] shadow-[0_14px_45px_rgba(0,0,0,0.8)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-[#0e2d6d] via-[#1d4ed8] to-[#065f46] border-b-2 border-yellow-300 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-yellow-300 text-slate-950 border-2 border-white flex items-center justify-center shrink-0">
              <Briefcase size={22} />
            </div>
            <div className="min-w-0">
              <div className="font-pixel text-[9px] uppercase text-yellow-300">
                DESPACHO DEL ENTRENADOR
              </div>
              <h2 className="text-lg font-display font-black uppercase text-white n3ds-text-shadow truncate">
                Ofertas de Banquillo (Clubes y Selecciones)
              </h2>
              <p className="text-xs text-sky-100/85 truncate">
                Propuestas formales recibidas por {career.managerName} gracias a tu trayectoria.
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowJobOffersModal(false)}
            className="p-2 rounded-lg n3ds-btn n3ds-btn-steel cursor-pointer"
            title="Cerrar"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 bg-[#05122e] overflow-y-auto min-h-0 space-y-5">
          {/* Pending Offers */}
          <div className="space-y-3">
            <div className="text-[10px] font-pixel uppercase text-yellow-300 flex items-center gap-1.5">
              <Sparkles size={13} /> OFERTAS PENDIENTES ({pendingJobOffers.length})
            </div>

            {pendingJobOffers.length > 0 ? (
              <div className="space-y-3">
                {pendingJobOffers.map((offer) => {
                  const club =
                    offer.kind === 'club' && offer.teamId
                      ? career.database.teams.find((t) => t.id === offer.teamId)
                      : null;
                  const nt =
                    offer.kind === 'national' && offer.nationalTeamId
                      ? career.international?.teams.find((t) => t.id === offer.nationalTeamId)
                      : null;
                  const clubOvr = club
                    ? calculateTeamOverall(club, career.database.players).overall
                    : null;

                  return (
                    <div
                      key={offer.id}
                      className="rounded-xl bg-[#081a42] border-2 border-yellow-400/80 p-4 space-y-3 shadow-[0_4px_0_#020817]"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-center gap-3.5 min-w-0">
                          {club ? (
                            <TeamBadge team={club} size="md" />
                          ) : nt ? (
                            <CountryFlag
                              code={nt.flag}
                              size="md"
                              primaryColor={nt.primaryColor}
                              secondaryColor={nt.secondaryColor}
                            />
                          ) : null}
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`inline-flex items-center gap-1 text-[9px] font-pixel uppercase px-2 py-0.5 rounded border ${
                                  offer.kind === 'national'
                                    ? 'bg-emerald-400 text-slate-950 border-white'
                                    : 'bg-sky-400 text-slate-950 border-white'
                                }`}
                              >
                                {offer.kind === 'national' ? (
                                  <>
                                    <Globe size={10} /> SELECCIÓN NACIONAL
                                  </>
                                ) : (
                                  <>
                                    <Shield size={10} /> OFERTA DE CLUB
                                  </>
                                )}
                              </span>
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-300">
                                <Clock size={11} /> Caduca el {formatShortDate(offer.expiresDate)}
                              </span>
                            </div>
                            <h3 className="text-base font-display font-black uppercase text-white mt-1 truncate">
                              {offer.teamName}
                            </h3>
                            <div className="text-[11px] text-sky-300 font-semibold">
                              {club && clubOvr !== null
                                ? `OVR ${clubOvr} · Presupuesto ${formatMoney(club.budget, sym)} · Rep. ${club.reputation}`
                                : nt
                                ? `${nt.country} · Confederación ${nt.confederation} · OVR ${nt.rating}`
                                : ''}
                            </div>
                          </div>
                        </div>

                        <div className="px-2.5 py-1.5 rounded-lg bg-[#040d22] border border-sky-500/60 text-right shrink-0">
                          <div className="text-[9px] font-pixel text-sky-300">CONFIANZA INIC.</div>
                          <div className="font-pixel text-xs text-emerald-300 mt-0.5">
                            {offer.startingConfidence}%
                          </div>
                        </div>
                      </div>

                      <p className="text-xs text-sky-100/90 leading-relaxed bg-[#05112c] rounded-lg px-3.5 py-2.5 border border-[#1e40af]">
                        “{offer.reason}”
                      </p>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span className="text-[11px] text-emerald-300/90 font-semibold">
                          {offer.kind === 'national' && career.careerMode === 'club'
                            ? '✓ Compaginarás el cargo sin dejar tu club actual.'
                            : offer.kind === 'club' && isNationalOnly
                            ? '✓ Compaginarás este club con tu selección actual.'
                            : offer.kind === 'club'
                            ? '💡 Rechazar una oferta de club rival sube +3% tu confianza actual.'
                            : '⇄ Sustituirá a tu selección nacional actual.'}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={() => rejectJobOffer(offer.id)}
                            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-steel cursor-pointer"
                          >
                            <XCircle size={14} /> Rechazar
                          </button>
                          <button
                            onClick={() => handleConfirmAccept(offer)}
                            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-gold cursor-pointer"
                          >
                            <CheckCircle2 size={14} /> Aceptar Oferta
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-5 rounded-xl bg-[#071638] border border-sky-900 text-center space-y-1.5">
                <Briefcase size={24} className="mx-auto text-sky-400 opacity-75" />
                <div className="text-xs font-bold text-white">No tienes ofertas de banquillo pendientes</div>
                <p className="text-[11px] text-sky-300/80">
                  A medida que avances en el calendario y mejores tu prestigio, otros clubes y federaciones nacionales se pondrán en contacto contigo.
                </p>
              </div>
            )}
          </div>

          {/* Past Offers History */}
          {pastOffers.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-sky-900">
              <div className="text-[10px] font-pixel uppercase text-sky-300">
                HISTORIAL RECIENTE ({pastOffers.length})
              </div>
              <div className="space-y-1.5">
                {pastOffers.map((o) => (
                  <div
                    key={o.id}
                    className="px-3.5 py-2 rounded-lg bg-[#061434] border border-[#173574] flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-white">{o.teamName}</span>{' '}
                      <span className="text-[10px] text-sky-300">
                        ({o.kind === 'national' ? 'Selección' : 'Club'} · {formatShortDate(o.createdDate)})
                      </span>
                    </div>
                    <span
                      className={`text-[9px] font-pixel uppercase px-2 py-0.5 rounded border ${
                        o.status === 'accepted'
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400'
                          : o.status === 'rejected'
                          ? 'bg-rose-500/20 text-rose-300 border-rose-400'
                          : 'bg-slate-600/25 text-slate-300 border-slate-500'
                      }`}
                    >
                      {o.status === 'accepted'
                        ? 'Aceptada'
                        : o.status === 'rejected'
                        ? 'Rechazada'
                        : 'Expirada'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
