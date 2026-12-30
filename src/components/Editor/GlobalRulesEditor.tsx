import React, { useEffect, useState } from 'react';
import { Save, Sliders } from 'lucide-react';
import { useGame } from '../../store/GameContext';
import { GlobalRules } from '../../types/game';

export const GlobalRulesEditor: React.FC = () => {
  const { career, updateDatabase, updateGlobalRules } = useGame();
  const [dbName, setDbName] = useState(career.database.name);
  const [dbVersion, setDbVersion] = useState(career.database.version);
  const [rules, setRules] = useState<GlobalRules>(() => ({ ...career.database.rules }));

  useEffect(() => {
    setDbName(career.database.name);
    setDbVersion(career.database.version);
    setRules({ ...career.database.rules });
  }, [career.database.name, career.database.version, career.database.rules]);

  const handleSave = () => {
    updateDatabase((db) => {
      db.name = dbName;
      db.version = dbVersion;
      db.rules = { ...rules };
      return db;
    });
    updateGlobalRules(rules);
  };

  return (
    <div className="rounded-xl n3ds-panel p-6 space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <Sliders size={22} className="text-amber-400" />
          <div>
            <h3 className="text-lg font-black text-white">Reglas Globales y Motor del Juego</h3>
            <p className="text-xs text-slate-400">
              Controla duración de partidos, ventaja elemental, frecuencia de Supertécnicas, economía y entrenamiento.
            </p>
          </div>
        </div>
        <button
          onClick={handleSave}
          className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer"
        >
          <Save size={15} /> Guardar Todo
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
        <div>
          <label className="block text-slate-400 mb-1">Nombre de la Base de Datos</label>
          <input
            value={dbName}
            onChange={(e) => setDbName(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-slate-400 mb-1">Versión DB</label>
            <input
              value={dbVersion}
              onChange={(e) => setDbVersion(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-slate-400 mb-1">Símbolo de Moneda</label>
            <input
              value={rules.currencySymbol}
              onChange={(e) => setRules({ ...rules, currencySymbol: e.target.value })}
              placeholder="PP, €, $, ¥"
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-amber-300 font-bold"
            />
          </div>
        </div>

        <div>
          <label className="block text-slate-400 mb-1">
            Duración del Partido: <strong className="text-white">{rules.matchDurationMinutes} minutos</strong> (60 estilo Inazuma / 90 estilo FM)
          </label>
          <input
            type="range"
            min={30}
            max={90}
            step={10}
            value={rules.matchDurationMinutes}
            onChange={(e) => setRules({ ...rules, matchDurationMinutes: Number(e.target.value) })}
            className="w-full accent-amber-400"
          />
        </div>

        <div>
          <label className="block text-slate-400 mb-1">
            Cambios Máximos por Partido: <strong className="text-white">{rules.maxSubstitutions}</strong>
          </label>
          <input
            type="range"
            min={1}
            max={11}
            value={rules.maxSubstitutions}
            onChange={(e) => setRules({ ...rules, maxSubstitutions: Number(e.target.value) })}
            className="w-full accent-amber-400"
          />
        </div>

        <div>
          <label className="block text-slate-400 mb-1">
            Bonus Afinidad Elemental (Fuego &gt; Bosque &gt; Aire &gt; Montaña):{' '}
            <strong className="text-amber-300">{rules.elementBonusMultiplier.toFixed(2)}x</strong>
          </label>
          <input
            type="range"
            min={1.0}
            max={2.0}
            step={0.05}
            value={rules.elementBonusMultiplier}
            onChange={(e) => setRules({ ...rules, elementBonusMultiplier: Number(e.target.value) })}
            className="w-full accent-amber-400"
          />
        </div>

        <div>
          <label className="block text-slate-400 mb-1">
            Probabilidad Base de Supertécnicas:{' '}
            <strong className="text-sky-300">{Math.round(rules.hissatsuBaseChance * 100)}%</strong>
          </label>
          <input
            type="range"
            min={0.1}
            max={0.9}
            step={0.05}
            value={rules.hissatsuBaseChance}
            onChange={(e) => setRules({ ...rules, hissatsuBaseChance: Number(e.target.value) })}
            className="w-full accent-sky-400"
          />
        </div>

        <div>
          <label className="block text-slate-400 mb-1">
            Regeneración de PT en el Descanso: <strong className="text-sky-300">+{rules.ptRegenPerHalf} PT</strong>
          </label>
          <input
            type="range"
            min={0}
            max={100}
            step={2}
            value={rules.ptRegenPerHalf}
            onChange={(e) => setRules({ ...rules, ptRegenPerHalf: Number(e.target.value) })}
            className="w-full accent-sky-400"
          />
        </div>

        <div>
          <label className="block text-slate-400 mb-1">
            Desgaste de PE en Partido: <strong className="text-emerald-300">{rules.peDrainMultiplier.toFixed(2)}x</strong>
          </label>
          <input
            type="range"
            min={0.2}
            max={2.5}
            step={0.1}
            value={rules.peDrainMultiplier}
            onChange={(e) => setRules({ ...rules, peDrainMultiplier: Number(e.target.value) })}
            className="w-full accent-emerald-400"
          />
        </div>

        <div>
          <label className="block text-slate-400 mb-1">
            Velocidad de Crecimiento en Entrenamientos:{' '}
            <strong className="text-emerald-300">{rules.trainingGrowthMultiplier.toFixed(2)}x</strong>
          </label>
          <input
            type="range"
            min={0.5}
            max={3.0}
            step={0.1}
            value={rules.trainingGrowthMultiplier}
            onChange={(e) => setRules({ ...rules, trainingGrowthMultiplier: Number(e.target.value) })}
            className="w-full accent-emerald-400"
          />
        </div>

        <div className="space-y-3 pt-2">
          <label className="flex items-center gap-2.5 text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(rules.forceTransferWindowAlwaysOpen)}
              onChange={(e) =>
                setRules({ ...rules, forceTransferWindowAlwaysOpen: e.target.checked })
              }
              className="accent-amber-400"
            />
            Ignorar fechas de mercado (Forzar fichajes siempre abiertos — por defecto: 1 Jul–31 Ago y 1 Ene–31 Ene)
          </label>

          <label className="flex items-center gap-2.5 text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={rules.allowNegativeBudget}
              onChange={(e) => setRules({ ...rules, allowNegativeBudget: e.target.checked })}
              className="accent-amber-400"
            />
            Permitir Presupuesto Negativo (Modo Sandbox / Sin límite económico)
          </label>
        </div>
      </div>
    </div>
  );
};
