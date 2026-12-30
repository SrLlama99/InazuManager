import React, { useEffect, useState } from 'react';
import { ArrowLeft, Monitor, Play, Volume2, VolumeX, Wrench } from 'lucide-react';
import { GameProvider, useGame } from './store/GameContext';
import { Sidebar } from './components/Layout/Sidebar';
import { TopBar } from './components/Layout/TopBar';
import { GlobalSearchBar } from './components/Layout/GlobalSearchBar';
import { TitleScreen } from './components/TitleScreen/TitleScreen';
import { DashboardView } from './components/Dashboard/DashboardView';
import { SquadView } from './components/Squad/SquadView';
import { TacticsView } from './components/Squad/TacticsView';
import { MatchView } from './components/Match/MatchView';
import { CompetitionsView } from './components/Competitions/CompetitionsView';
import { CalendarView } from './components/Competitions/CalendarView';
import { TrainingView } from './components/Training/TrainingView';
import { TransfersView } from './components/Transfers/TransfersView';
import { ScoutingView } from './components/Scouting/ScoutingView';
import { FacilitiesView } from './components/Facilities/FacilitiesView';
import { BoardView } from './components/Board/BoardView';
import { EditorView } from './components/Editor/EditorView';
import { PlayerDetailModal } from './components/Modals/PlayerDetailModal';
import { NewCareerModal } from './components/Modals/NewCareerModal';
import { InGameDialog } from './components/Modals/InGameDialog';
import { ProposeFriendlyModal } from './components/Modals/ProposeFriendlyModal';
import { PressConferenceModal } from './components/Modals/PressConferenceModal';
import { SackedModal } from './components/Modals/SackedModal';
import { JobOffersModal } from './components/Modals/JobOffersModal';
import { attachGlobalUiSounds, soundEngine } from './engine/soundEngine';

const AppShell: React.FC = () => {
  const { screen, activeTab, toasts, returnToTitle, setShowNewCareerModal } = useGame();
  const [lcdFilter, setLcdFilter] = useState(true);
  const [sfxEnabled, setSfxEnabled] = useState(() => soundEngine.isEnabled());

  useEffect(() => {
    return attachGlobalUiSounds();
  }, []);

  const handleToggleSfx = () => {
    const next = !sfxEnabled;
    setSfxEnabled(next);
    soundEngine.setEnabled(next);
  };

  return (
    <div className="h-screen w-screen flex bg-[#051029] text-slate-100 overflow-hidden relative">
      {screen === 'title' && (
        <TitleScreen
          lcdFilter={lcdFilter}
          onToggleLcd={() => setLcdFilter((v) => !v)}
          sfxEnabled={sfxEnabled}
          onToggleSfx={handleToggleSfx}
        />
      )}

      {screen === 'editor_standalone' && (
        <div className="h-screen w-screen flex flex-col overflow-hidden">
          <header className="h-16 n3ds-header-bar px-5 flex items-center justify-between shrink-0 z-20">
            <div className="flex items-center gap-3">
              <button
                onClick={returnToTitle}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-steel cursor-pointer"
              >
                <ArrowLeft size={14} /> Menú Inicial
              </button>
              <div className="flex items-center gap-2 min-w-0">
                <Wrench size={18} className="text-yellow-300 shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-display font-black uppercase text-white n3ds-text-shadow truncate">
                    Editor Total de Base de Datos
                  </div>
                  <div className="text-[11px] text-sky-200 truncate">
                    Guardado automático en tu BD Maestra.
                  </div>
                </div>
              </div>
            </div>

            <GlobalSearchBar />

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={handleToggleSfx}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] n3ds-btn cursor-pointer ${
                  sfxEnabled ? 'n3ds-btn-blue' : 'n3ds-btn-steel opacity-75'
                }`}
                title="Activar / Silenciar efectos de sonido 3DS"
              >
                {sfxEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
                {sfxEnabled ? 'SFX' : 'MUTE'}
              </button>
              <button
                onClick={() => setLcdFilter((v) => !v)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] n3ds-btn cursor-pointer ${
                  lcdFilter ? 'n3ds-btn-blue' : 'n3ds-btn-steel opacity-80'
                }`}
              >
                <Monitor size={14} />
                {lcdFilter ? 'LCD ON' : 'LCD OFF'}
              </button>
              <button
                onClick={() => setShowNewCareerModal(true)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-gold cursor-pointer"
              >
                <Play size={14} className="fill-slate-950" />
                Crear Partida con esta BD
              </button>
            </div>
          </header>
          <main className="flex-1 overflow-y-auto n3ds-bg">
            <EditorView />
          </main>
        </div>
      )}

      {screen === 'career' && (
        <>
          <Sidebar />
          <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
            <TopBar
              lcdFilter={lcdFilter}
              onToggleLcd={() => setLcdFilter((v) => !v)}
              sfxEnabled={sfxEnabled}
              onToggleSfx={handleToggleSfx}
            />
            <main className="flex-1 overflow-y-auto n3ds-bg relative">
              {activeTab === 'dashboard' && <DashboardView />}
              {activeTab === 'squad' && <SquadView />}
              {activeTab === 'tactics' && <TacticsView />}
              {activeTab === 'match' && <MatchView />}
              {activeTab === 'competitions' && <CompetitionsView />}
              {activeTab === 'calendar' && <CalendarView />}
              {activeTab === 'training' && <TrainingView />}
              {activeTab === 'scouting' && <ScoutingView />}
              {activeTab === 'transfers' && <TransfersView />}
              {activeTab === 'facilities' && <FacilitiesView />}
              {activeTab === 'board' && <BoardView />}
            </main>
          </div>
        </>
      )}

      {/* Subtle Nintendo 3DS LCD Scanlines / Pixel Grid Overlay */}
      {lcdFilter && (
        <div className="fixed inset-0 pointer-events-none z-40 n3ds-lcd-overlay opacity-45" />
      )}

      {/* Modals */}
      <PlayerDetailModal />
      <NewCareerModal />
      <ProposeFriendlyModal />
      <PressConferenceModal />
      <JobOffersModal />
      <SackedModal />
      <InGameDialog />

      {/* 3DS Style Notification Banners */}
      <div className="fixed bottom-4 right-4 z-50 space-y-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-4 py-2.5 rounded-xl text-xs font-display font-bold uppercase tracking-wide border-2 shadow-[0_4px_0_#020817] ${
              t.type === 'success'
                ? 'bg-gradient-to-b from-emerald-500 to-green-700 border-emerald-200 text-slate-950'
                : t.type === 'error'
                ? 'bg-gradient-to-b from-rose-500 to-red-700 border-rose-200 text-white'
                : 'bg-gradient-to-b from-sky-500 to-blue-700 border-sky-200 text-white'
            }`}
          >
            ⚡ {t.text}
          </div>
        ))}
      </div>
    </div>
  );
};

export default function App() {
  return (
    <GameProvider>
      <AppShell />
    </GameProvider>
  );
}
