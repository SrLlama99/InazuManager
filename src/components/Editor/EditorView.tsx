import React, { useRef, useState } from 'react';
import {
  Binoculars,
  Database,
  Download,
  Globe,
  LayoutGrid,
  RotateCcw,
  Settings,
  Shield,
  Sparkles,
  Trophy,
  Upload,
  Users,
  Wrench,
} from 'lucide-react';
import { useGame } from '../../store/GameContext';
import { exportJsonFile, importJsonFileElectron } from '../../engine/storage';
import { TeamsEditor } from './TeamsEditor';
import { PlayersEditor } from './PlayersEditor';
import { HissatsuEditor } from './HissatsuEditor';
import { FormationsEditor } from './FormationsEditor';
import { CompetitionsEditor } from './CompetitionsEditor';
import { ScoutsEditor } from './ScoutsEditor';
import { NationalTeamsEditor } from './NationalTeamsEditor';
import { GlobalRulesEditor } from './GlobalRulesEditor';
import { getDomesticCupTemplates } from '../../engine/domesticCupEngine';
import { getContinentalTemplates } from '../../engine/continentalEngine';

type EditorSection =
  | 'teams'
  | 'players'
  | 'scouts'
  | 'hissatsus'
  | 'formations'
  | 'competitions'
  | 'national'
  | 'rules';

export const EditorView: React.FC = () => {
  const {
    career,
    importDatabaseJson,
    importCareerJson,
    resetOfficialDatabase,
    openConfirmDialog,
    notify,
  } = useGame();

  const [section, setSection] = useState<EditorSection>('teams');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleExportDb = async () => {
    const slug = career.database.name.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'inazuma_db';
    const res = await exportJsonFile(`${slug}_database.json`, career.database);
    notify(res.message, res.ok ? 'success' : 'info');
  };

  const processImportedJson = (raw: string) => {
    try {
      const parsed = JSON.parse(raw);
      if (parsed.database && parsed.fixtures) {
        const res = importCareerJson(raw);
        notify(res.message, res.ok ? 'success' : 'error');
      } else {
        const res = importDatabaseJson(raw);
        notify(res.message, res.ok ? 'success' : 'error');
      }
    } catch {
      notify('El archivo seleccionado no es un JSON válido.', 'error');
    }
  };

  const handleImportClick = async () => {
    if (window.electronAPI?.isElectron) {
      const res = await importJsonFileElectron();
      if (res.ok && res.content) {
        processImportedJson(res.content);
      }
    } else {
      fileInputRef.current?.click();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        processImportedJson(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const tabs: { id: EditorSection; label: string; count?: number; icon: React.ReactNode }[] = [
    { id: 'teams', label: 'Equipos', count: career.database.teams.length, icon: <Shield size={15} /> },
    { id: 'players', label: 'Jugadores', count: career.database.players.length, icon: <Users size={15} /> },
    { id: 'scouts', label: 'Ojeadores', count: (career.database.scouts || []).length, icon: <Binoculars size={15} /> },
    { id: 'hissatsus', label: 'Supertécnicas', count: career.database.hissatsus.length, icon: <Sparkles size={15} /> },
    { id: 'formations', label: 'Formaciones', count: career.database.formations.length, icon: <LayoutGrid size={15} /> },
    {
      id: 'competitions',
      label: 'Competiciones',
      count:
        career.database.competitions.length +
        getDomesticCupTemplates(career.database).length +
        getContinentalTemplates(career.database).length,
      icon: <Trophy size={15} />,
    },
    { id: 'national', label: 'Selecciones', count: (career.database.nationalTeams || []).length || 10, icon: <Globe size={15} /> },
    { id: 'rules', label: 'Reglas y Todo', icon: <Settings size={15} /> },
  ];

  return (
    <div className="p-6 max-w-[1650px] mx-auto space-y-5">
      {/* Header Banner */}
      <div className="rounded-xl n3ds-panel-gold p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 border-2 border-yellow-100 flex items-center justify-center text-slate-950 shadow-[0_3px_0_#422006]">
            <Wrench size={24} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-display font-black uppercase text-white n3ds-text-shadow">
                Editor Total de Base de Datos
              </h2>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sky-500/20 border border-sky-400/70 text-[10px] font-bold uppercase text-sky-200">
                <Database size={11} /> BD Maestra (Plantilla Global)
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            onClick={handleExportDb}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-gold cursor-pointer"
          >
            <Download size={14} />
            Exportar DB
          </button>
          <button
            onClick={handleImportClick}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-blue cursor-pointer"
          >
            <Upload size={14} />
            Importar JSON
          </button>
          <button
            onClick={() => {
              openConfirmDialog({
                title: 'Restaurar BD Oficial',
                message: '¿Restaurar la Base de Datos Maestra a la versión oficial de Fútbol Frontier?',
                detail:
                  'Se descartarán los cambios no exportados de tu plantilla maestra. Tus partidas ya guardadas mantendrán su propia base de datos aislada.',
                confirmLabel: 'Restaurar Oficial',
                variant: 'danger',
                onConfirm: () => resetOfficialDatabase(),
              });
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs n3ds-btn bg-gradient-to-b from-rose-500 to-red-700 border-rose-200 text-white cursor-pointer"
          >
            <RotateCcw size={14} />
            Restaurar Oficial
          </button>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b-2 border-[#1e40af] pb-3">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setSection(t.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs n3ds-btn cursor-pointer ${
              section === t.id ? 'n3ds-btn-gold' : 'n3ds-btn-steel'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
            {t.count !== undefined && (
              <span
                className={`px-1.5 py-0.5 rounded text-[9px] font-pixel ${
                  section === t.id ? 'bg-slate-950/25 text-slate-950' : 'bg-[#040d22] text-yellow-300'
                }`}
              >
                {t.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Active Sub-Editor */}
      <div>
        {section === 'teams' && <TeamsEditor />}
        {section === 'players' && <PlayersEditor />}
        {section === 'scouts' && <ScoutsEditor />}
        {section === 'hissatsus' && <HissatsuEditor />}
        {section === 'formations' && <FormationsEditor />}
        {section === 'competitions' && <CompetitionsEditor />}
        {section === 'national' && <NationalTeamsEditor />}
        {section === 'rules' && <GlobalRulesEditor />}
      </div>
    </div>
  );
};
