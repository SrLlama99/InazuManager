import React, { useEffect } from 'react';
import { AlertTriangle, Info, ShieldAlert, Sparkles, X } from 'lucide-react';
import { useGame } from '../../store/GameContext';

export const InGameDialog: React.FC = () => {
  const { dialog, closeDialog } = useGame();

  useEffect(() => {
    if (!dialog) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeDialog();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dialog, closeDialog]);

  if (!dialog) return null;

  const variant = dialog.variant || (dialog.mode === 'confirm' ? 'warning' : 'info');
  const isDanger = variant === 'danger';
  const isWarning = variant === 'warning';
  const isGold = variant === 'gold';

  const headerClass = isDanger
    ? 'bg-gradient-to-r from-[#7f1d1d] via-[#991b1b] to-[#450a0a] border-b-2 border-rose-300'
    : isWarning
    ? 'bg-gradient-to-r from-[#78350f] via-[#b45309] to-[#451a03] border-b-2 border-yellow-300'
    : 'n3ds-header-bar';

  const panelClass = isDanger
    ? 'n3ds-panel border-rose-400'
    : isGold || isWarning
    ? 'n3ds-panel-gold'
    : 'n3ds-panel';

  const confirmBtnClass = isDanger
    ? 'bg-gradient-to-b from-rose-500 to-red-700 border-rose-200 text-white'
    : isGold || isWarning
    ? 'n3ds-btn-gold'
    : 'n3ds-btn-blue';

  const handleConfirm = () => {
    const cb = dialog.onConfirm;
    closeDialog();
    cb?.();
  };

  return (
    <div
      className="fixed inset-0 z-[80] bg-[#020817]/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={closeDialog}
    >
      <div
        className={`w-full max-w-md rounded-2xl overflow-hidden shadow-[0_14px_42px_rgba(0,0,0,0.85)] ${panelClass}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`px-5 py-3.5 flex items-center justify-between gap-3 ${headerClass}`}>
          <div className="flex items-center gap-2.5 min-w-0">
            {isDanger ? (
              <ShieldAlert size={19} className="text-rose-200 shrink-0" />
            ) : isWarning ? (
              <AlertTriangle size={19} className="text-yellow-300 shrink-0" />
            ) : isGold ? (
              <Sparkles size={19} className="text-yellow-300 shrink-0" />
            ) : (
              <Info size={19} className="text-sky-200 shrink-0" />
            )}
            <h3 className="text-sm font-display font-black uppercase text-white n3ds-text-shadow truncate">
              {dialog.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={closeDialog}
            className="p-1.5 rounded-lg n3ds-btn n3ds-btn-steel cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>

        <div className="p-5 bg-[#07173b] space-y-4">
          <p className="text-sm font-semibold text-white leading-relaxed">{dialog.message}</p>
          {dialog.detail && (
            <div className="p-3 rounded-xl bg-[#040d22] border border-sky-900 text-xs text-sky-200/90 leading-relaxed">
              {dialog.detail}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-sky-900/80">
            {dialog.mode === 'confirm' && (
              <button
                type="button"
                onClick={closeDialog}
                className="px-4 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-steel cursor-pointer"
              >
                {dialog.cancelLabel || 'Cancelar'}
              </button>
            )}
            <button
              type="button"
              onClick={handleConfirm}
              className={`px-4 py-2 rounded-lg text-xs n3ds-btn cursor-pointer ${confirmBtnClass}`}
            >
              {dialog.confirmLabel || (dialog.mode === 'confirm' ? 'Confirmar' : 'Entendido')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
