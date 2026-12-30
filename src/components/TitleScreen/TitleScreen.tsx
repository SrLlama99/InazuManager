import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Database,
  FolderOpen,
  Globe,
  Monitor,
  Play,
  PlusCircle,
  Search,
  Shield,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
} from 'lucide-react';
import { useGame } from '../../store/GameContext';
import { CareerMode } from '../../types/game';
import { TeamBadge } from '../Layout/TeamBadge';
import { PlayerAvatar } from '../Layout/PlayerAvatar';
import { CountryFlag } from '../Layout/CountryFlag';
import { calculateTeamOverall, formatMoney } from '../../engine/utils';
import { importJsonFileElectron } from '../../engine/storage';
import { createInitialDatabase } from '../../data/initialDatabase';
import { FFI_NATIONAL_TEAMS } from '../../engine/internationalEngine';

interface TitleScreenProps {
  lcdFilter: boolean;
  onToggleLcd: () => void;
  sfxEnabled: boolean;
  onToggleSfx: () => void;
}

type TitleSubView = 'menu' | 'new' | 'load';

export const TitleScreen: React.FC<TitleScreenProps> = ({
  lcdFilter,
  onToggleLcd,
  sfxEnabled,
  onToggleSfx,
}) => {
  const {
    masterDatabase,
    savedSlots,
    startCareer,
    loadCareerBySlot,
    deleteCareerBySlot,
    openStandaloneEditor,
    importCareerJson,
    openConfirmDialog,
    notify,
  } = useGame();

  const [subView, setSubView] = useState<TitleSubView>('menu');
  const [managerName, setManagerName] = useState<string>('Míster Inazuma');
  const [saveName, setSaveName] = useState<string>('Carrera Fútbol Frontier');
  const [useMasterDb, setUseMasterDb] = useState<boolean>(true);
  const [careerMode, setCareerMode] = useState<CareerMode>('club');
  const officialDatabase = useMemo(() => createInitialDatabase(), []);
  const previewDb = useMasterDb ? masterDatabase : officialDatabase;
  const previewNationalTeams =
    previewDb.nationalTeams && previewDb.nationalTeams.length > 0
      ? previewDb.nationalTeams
      : FFI_NATIONAL_TEAMS;
  const [selectedTeamId, setSelectedTeamId] = useState<string>(masterDatabase.teams[0]?.id || 't_raimon');
  const [clubSearch, setClubSearch] = useState<string>('');
  const [selectedNationalTeamId, setSelectedNationalTeamId] = useState<string>(
    previewNationalTeams[0]?.id || 'nt_japan'
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const heroPlayers = useMemo(() => {
    const preferredIds = ['p_mark', 'p_axel', 'p_jude', 'p_shawn', 'p_byron', 'p_xavier'];
    const found = preferredIds
      .map((id) => masterDatabase.players.find((p) => p.id === id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
    if (found.length < 6) {
      const fallbacks = ['Xene', 'Xavier Foster', 'Arion Sherwind', 'Nathan Swift', 'Kevin Dragonfly'];
      for (const name of fallbacks) {
        if (found.length >= 6) break;
        const match = masterDatabase.players.find(
          (p) => p.name.toLowerCase() === name.toLowerCase() && !found.some((f) => f.id === p.id)
        );
        if (match) found.push(match);
      }
    }
    return found.slice(0, 6);
  }, [masterDatabase.players]);

  const teamOverallMap = useMemo(() => {
    const map = new Map<string, number>();
    const playersByTeam = new Map<string, typeof previewDb.players>();
    for (const p of previewDb.players) {
      if (!p.teamId) continue;
      let list = playersByTeam.get(p.teamId);
      if (!list) {
        list = [];
        playersByTeam.set(p.teamId, list);
      }
      list.push(p);
    }
    for (const t of previewDb.teams) {
      map.set(t.id, calculateTeamOverall(t, playersByTeam.get(t.id) || []).overall);
    }
    return map;
  }, [previewDb.teams, previewDb.players]);

  const filteredPreviewTeams = useMemo(() => {
    const q = clubSearch.trim().toLowerCase();
    if (!q) return previewDb.teams;
    return previewDb.teams.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.shortName.toLowerCase().includes(q) ||
        t.city.toLowerCase().includes(q)
    );
  }, [previewDb.teams, clubSearch]);

  const latestSave = savedSlots[0];

  const handleImportSaveClick = async () => {
    if (window.electronAPI?.isElectron) {
      const res = await importJsonFileElectron();
      if (res.ok && res.content) {
        const imported = importCareerJson(res.content);
        if (!imported.ok) notify(imported.message, 'error');
      }
    } else {
      fileInputRef.current?.click();
    }
  };

  const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const res = importCareerJson(reader.result);
        if (!res.ok) notify(res.message, 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleString('es-ES', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  return (
    <div className="h-screen w-screen flex flex-col n3ds-bg overflow-hidden select-none">
      {/* Hidden JSON importer */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json"
        onChange={handleImportFileChange}
        className="hidden"
      />

      {/* Top Nintendo 3DS Console Bar */}
      <header className="h-14 n3ds-header-bar px-6 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <span className="font-display font-bold text-xs uppercase tracking-wider text-sky-200">
            BD Maestra: <strong className="text-yellow-300">{masterDatabase.name}</strong> ({masterDatabase.teams.length} clubes · {masterDatabase.players.length} jugadores · {masterDatabase.hissatsus.length} técnicas)
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onToggleSfx}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] n3ds-btn cursor-pointer ${
              sfxEnabled ? 'n3ds-btn-blue' : 'n3ds-btn-steel opacity-75'
            }`}
            title="Activar / Silenciar sonidos retro 3DS"
          >
            {sfxEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
            {sfxEnabled ? 'SFX ON' : 'SFX OFF'}
          </button>
          <button
            onClick={onToggleLcd}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] n3ds-btn cursor-pointer ${
              lcdFilter ? 'n3ds-btn-blue' : 'n3ds-btn-steel opacity-80'
            }`}
          >
            <Monitor size={14} />
            {lcdFilter ? 'LCD ON' : 'LCD OFF'}
          </button>
          <span className="font-pixel text-[8px] px-2.5 py-1.5 rounded-lg bg-[#040d22] border border-yellow-400/50 text-yellow-300">
            v{masterDatabase.version}
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-4 sm:p-6 flex flex-col items-center">
        {subView === 'menu' && (
          <div className="w-full max-w-5xl space-y-6 my-auto">
            {/* Hero Title Banner */}
            <div className="rounded-2xl n3ds-panel-gold p-6 lg:p-8 relative overflow-hidden text-center">
              <div className="absolute left-0 top-0 bottom-0 w-3 n3ds-stripe-gold opacity-90" />
              <div className="absolute right-0 top-0 bottom-0 w-3 n3ds-stripe-gold opacity-90" />

              {/* Flanking Real Player Portraits + Central Logo */}
              <div className="flex flex-col items-center">
                <div className="flex items-center justify-center gap-2 sm:gap-3 mb-4">
                  {heroPlayers.slice(0, 3).map((p) => (
                    <div key={p.id} className="hidden sm:block transform -rotate-3 hover:rotate-0 transition">
                      <PlayerAvatar player={p} size="md" />
                    </div>
                  ))}

                  <div className="mx-2 w-16 h-16 rounded-2xl bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 border-[3px] border-yellow-100 flex items-center justify-center shadow-[0_5px_0_#451a03,0_0_30px_rgba(250,204,21,0.4)]">
                    <Zap size={38} className="text-slate-950 fill-slate-950" />
                  </div>

                  {heroPlayers.slice(3, 6).map((p) => (
                    <div key={p.id} className="hidden sm:block transform rotate-3 hover:rotate-0 transition">
                      <PlayerAvatar player={p} size="md" />
                    </div>
                  ))}
                </div>

                <div className="inline-block px-3 py-1 rounded-full bg-[#040d22] border border-sky-400/70 font-pixel text-[9px] text-sky-300 tracking-widest mb-2">
                  ⚡ EDITION RETRO 3DS · FÚTBOL FRONTIER ⚡
                </div>

                <h1 className="text-3xl sm:text-5xl font-display font-black italic uppercase tracking-wider text-yellow-300 n3ds-text-shadow leading-tight">
                  INAZUMANAGER
                </h1>
                <div className="text-sm sm:text-lg font-display font-black uppercase tracking-[0.24em] text-white n3ds-text-shadow mt-1">
                  FÚTBOL FRONTIER EDITION
                </div>

                {/* Strip of Official Club Crests */}
                <div className="flex flex-wrap items-center justify-center gap-2.5 mt-5">
                  {masterDatabase.teams.slice(0, 8).map((t) => (
                    <TeamBadge key={t.id} team={t} size="sm" />
                  ))}
                </div>
              </div>
            </div>

            {/* Quick Continue Banner if there is a recent save */}
            {latestSave && (
              <div className="rounded-xl n3ds-panel p-4 flex flex-wrap items-center justify-between gap-4 border-emerald-400/80">
                <div className="flex items-center gap-3.5">
                  {latestSave.careerMode === 'national' ? (
                    <CountryFlag code={latestSave.nationalTeamFlag} size="lg" />
                  ) : (
                    <TeamBadge
                      team={{
                        id: latestSave.userTeamId,
                        name: latestSave.teamName,
                        shortName: latestSave.teamShortName,
                        primaryColor: latestSave.teamPrimaryColor,
                        secondaryColor: latestSave.teamSecondaryColor,
                        badgeIcon: latestSave.teamBadgeIcon,
                        customBadgeUrl: latestSave.teamCustomBadgeUrl,
                      }}
                      size="md"
                    />
                  )}
                  <div>
                    <div className="font-pixel text-[9px] text-emerald-300 uppercase">
                      ▶ CONTINUAR ÚLTIMA PARTIDA
                    </div>
                    <div className="text-base font-display font-black text-white mt-0.5 flex flex-wrap items-center gap-1.5">
                      <span>{latestSave.saveName} ·</span>
                      <span className="text-yellow-300">{latestSave.teamName}</span>
                      {latestSave.careerMode === 'both' && latestSave.nationalTeamName && (
                        <span className="inline-flex items-center gap-1 text-xs text-sky-300">
                          + <CountryFlag code={latestSave.nationalTeamFlag} size="xs" /> {latestSave.nationalTeamName}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-sky-200/80">
                      {latestSave.managerName} · Temp. {latestSave.season} · Jornada {latestSave.currentRound} ·{' '}
                      {formatDate(latestSave.updatedAt)}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => loadCareerBySlot(latestSave.slotId)}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs n3ds-btn n3ds-btn-green cursor-pointer"
                >
                  <Play size={16} className="fill-slate-950" />
                  Continuar Ahora
                </button>
              </div>
            )}

            {/* 3 Primary 3DS Cartridge Action Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* 1. Crear Nueva Partida */}
              <button
                onClick={() => setSubView('new')}
                className="group rounded-2xl n3ds-panel-gold p-6 text-left flex flex-col justify-between hover:brightness-110 active:translate-y-[2px] transition cursor-pointer"
              >
                <div>
                  <div className="w-14 h-14 rounded-xl bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 border-2 border-yellow-100 flex items-center justify-center text-slate-950 shadow-[0_4px_0_#422006] mb-4 group-hover:scale-105 transition">
                    <PlusCircle size={30} />
                  </div>
                  <div className="font-pixel text-[9px] text-yellow-300 mb-1">MODO CARRERA</div>
                  <h2 className="text-xl font-display font-black uppercase text-white n3ds-text-shadow">
                    Crear Partida
                  </h2>
                  <p className="text-xs text-sky-100/80 mt-2 leading-relaxed">
                    Elige tu club, configura tu entrenador y comienza una nueva temporada en la Liga Fútbol Frontier.
                  </p>
                </div>
                <div className="mt-5 inline-flex items-center gap-2 text-xs font-display font-black uppercase text-yellow-300">
                  <span>Empezar nueva carrera</span>
                  <span>▶</span>
                </div>
              </button>

              {/* 2. Cargar Partida */}
              <button
                onClick={() => setSubView('load')}
                className="group rounded-2xl n3ds-panel p-6 text-left flex flex-col justify-between hover:border-sky-300 hover:brightness-110 active:translate-y-[2px] transition cursor-pointer"
              >
                <div>
                  <div className="w-14 h-14 rounded-xl bg-gradient-to-b from-sky-400 to-blue-700 border-2 border-sky-200 flex items-center justify-center text-white shadow-[0_4px_0_#020817] mb-4 group-hover:scale-105 transition">
                    <FolderOpen size={30} />
                  </div>
                  <div className="font-pixel text-[9px] text-sky-300 mb-1">
                    {savedSlots.length} {savedSlots.length === 1 ? 'PARTIDA' : 'PARTIDAS'}
                  </div>
                  <h2 className="text-xl font-display font-black uppercase text-white n3ds-text-shadow">
                    Cargar Partida
                  </h2>
                  <p className="text-xs text-sky-100/80 mt-2 leading-relaxed">
                    Retoma cualquiera de tus carreras guardadas o importa un archivo de partida en formato JSON.
                  </p>
                </div>
                <div className="mt-5 inline-flex items-center gap-2 text-xs font-display font-black uppercase text-sky-300">
                  <span>Abrir gestor de partidas</span>
                  <span>▶</span>
                </div>
              </button>

              {/* 3. Editar Base de Datos */}
              <button
                onClick={openStandaloneEditor}
                className="group rounded-2xl n3ds-panel p-6 text-left flex flex-col justify-between border-amber-400/70 hover:border-yellow-300 hover:brightness-110 active:translate-y-[2px] transition cursor-pointer"
              >
                <div>
                  <div className="w-14 h-14 rounded-xl bg-gradient-to-b from-purple-400 to-indigo-700 border-2 border-purple-200 flex items-center justify-center text-white shadow-[0_4px_0_#1e1b4b] mb-4 group-hover:scale-105 transition">
                    <Wrench size={28} />
                  </div>
                  <div className="font-pixel text-[9px] text-purple-300 mb-1">EDITOR TOTAL</div>
                  <h2 className="text-xl font-display font-black uppercase text-white n3ds-text-shadow">
                    Editar Base de Datos
                  </h2>
                  <p className="text-xs text-sky-100/80 mt-2 leading-relaxed">
                    Modifica equipos, escudos, jugadores, fotos, supertécnicas, formaciones, ligas y reglas globales antes de jugar.
                  </p>
                </div>
                <div className="mt-5 inline-flex items-center gap-2 text-xs font-display font-black uppercase text-yellow-300">
                  <span>Entrar al Editor Total</span>
                  <span>▶</span>
                </div>
              </button>
            </div>
          </div>
        )}

        {/* SUBVIEW: CREAR NUEVA PARTIDA */}
        {subView === 'new' && (
          <div className="w-full max-w-4xl rounded-2xl n3ds-panel-gold overflow-hidden my-auto flex flex-col max-h-[calc(100vh-5.5rem)]">
            <div className="px-6 py-4 n3ds-header-bar flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setSubView('menu')}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs n3ds-btn n3ds-btn-steel cursor-pointer"
                >
                  <ArrowLeft size={14} /> Volver
                </button>
                <div>
                  <h2 className="text-lg font-display font-black uppercase text-white n3ds-text-shadow">
                    Crear Nueva Partida
                  </h2>
                  <p className="text-xs text-sky-200">
                    Personaliza tu perfil de entrenador y elige el club que dirigirás.
                  </p>
                </div>
              </div>
              <button
                onClick={openStandaloneEditor}
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs n3ds-btn n3ds-btn-steel cursor-pointer"
              >
                <Database size={14} /> Editar BD antes
              </button>
            </div>

            <div className="p-6 space-y-5 bg-[#07173b] flex-1 overflow-y-auto min-h-0">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-display font-bold uppercase text-sky-300 mb-1.5">
                    Nombre de la Partida
                  </label>
                  <input
                    value={saveName}
                    onChange={(e) => setSaveName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#040d22] border-2 border-[#2563eb] focus:border-yellow-400 text-sm text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block font-display font-bold uppercase text-sky-300 mb-1.5">
                    Nombre del Entrenador
                  </label>
                  <input
                    value={managerName}
                    onChange={(e) => setManagerName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#040d22] border-2 border-[#2563eb] focus:border-yellow-400 text-sm text-white outline-none"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="flex items-center gap-2.5 text-xs font-semibold text-sky-100 cursor-pointer bg-[#05112c] border border-[#1e40af] rounded-xl px-4 py-3">
                  <input
                    type="checkbox"
                    checked={useMasterDb}
                    onChange={(e) => {
                      const nextUse = e.target.checked;
                      setUseMasterDb(nextUse);
                      const nextDb = nextUse ? masterDatabase : officialDatabase;
                      if (!nextDb.teams.some((t) => t.id === selectedTeamId)) {
                        setSelectedTeamId(nextDb.teams[0]?.id || 't_raimon');
                      }
                    }}
                    className="accent-yellow-400 w-4 h-4"
                  />
                  <span>
                    Usar mi Base de Datos Maestra (<strong className="text-yellow-300">{masterDatabase.name}</strong> — plantilla del Editor Total del menú; desmarca para usar la BD Oficial limpia)
                  </span>
                </label>
                <p className="text-[11px] text-emerald-300/90 px-1">
                  🔒 Cada partida crea su propia copia aislada de la base de datos. Los fichajes y cambios de una carrera nunca afectan a otras partidas ni a tu BD Maestra.
                </p>
              </div>

              {/* Mode Picker: Solo Club / Club + Selección / Solo Selección */}
              <div className="space-y-2">
                <div className="text-xs font-display font-bold uppercase text-yellow-300">
                  Tipo de Carrera
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {(
                    [
                      {
                        id: 'club',
                        title: 'Solo Club',
                        desc: 'Dirige un equipo en la Liga Fútbol Frontier.',
                        icon: <Shield size={16} className="text-yellow-300" />,
                      },
                      {
                        id: 'both',
                        title: 'Club + Selección',
                        desc: 'Compagina tu club con una selección nacional FFI.',
                        icon: <Globe size={16} className="text-emerald-300" />,
                      },
                      {
                        id: 'national',
                        title: 'Solo Selección',
                        desc: 'Entrena solo a una selección nacional sin club.',
                        icon: <Globe size={16} className="text-sky-300" />,
                      },
                    ] as { id: CareerMode; title: string; desc: string; icon: React.ReactNode }[]
                  ).map((m) => {
                    const active = careerMode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setCareerMode(m.id)}
                        className={`p-3 rounded-xl border-2 text-left transition cursor-pointer ${
                          active
                            ? 'bg-blue-600/35 border-yellow-400 shadow-[0_3px_0_#422006]'
                            : 'bg-[#05112c] border-[#1e40af] hover:border-sky-400'
                        }`}
                      >
                        <div className="flex items-center gap-2 font-display font-black uppercase text-xs text-white">
                          {m.icon}
                          <span>{m.title}</span>
                        </div>
                        <p className="text-[11px] text-sky-200/80 mt-1">{m.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {careerMode !== 'national' && (
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                    <div className="text-xs font-display font-bold uppercase text-yellow-300">
                      Selecciona tu Club ({filteredPreviewTeams.length} de {previewDb.teams.length})
                    </div>
                    <div className="relative w-full sm:w-64">
                      <Search size={13} className="absolute left-3 top-2.5 text-sky-400" />
                      <input
                        value={clubSearch}
                        onChange={(e) => setClubSearch(e.target.value)}
                        placeholder="Buscar club o región..."
                        className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#040d22] border border-[#2563eb] focus:border-yellow-400 text-xs text-white outline-none"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[240px] overflow-y-auto pr-1">
                    {filteredPreviewTeams.map((t) => {
                      const active = selectedTeamId === t.id;
                      const ovr = teamOverallMap.get(t.id) ?? 60;
                      return (
                        <button
                          key={t.id}
                          onClick={() => setSelectedTeamId(t.id)}
                          className={`flex items-center justify-between p-3 rounded-xl border-2 text-left transition cursor-pointer ${
                            active
                              ? 'bg-blue-600/30 border-yellow-400 shadow-[0_3px_0_#422006]'
                              : 'bg-[#05112c] border-[#1e40af] hover:border-sky-400'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <TeamBadge team={t} size="md" />
                            <div className="min-w-0">
                              <div className="text-sm font-display font-black text-white truncate">
                                {t.name}
                              </div>
                              <div className="text-[11px] text-sky-300 truncate">
                                {t.city} · {formatMoney(t.budget, previewDb.rules.currencySymbol)}
                              </div>
                            </div>
                          </div>
                          <div className="px-2.5 py-1 rounded-lg bg-[#040d22] border border-yellow-400/60 font-pixel text-[10px] text-yellow-300 shrink-0 ml-2">
                            {ovr}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {careerMode !== 'club' && (
                <div>
                  <div className="text-xs font-display font-bold uppercase text-sky-300 mb-2.5 flex items-center gap-1.5">
                    <Globe size={14} /> Selecciona tu Selección Nacional ({previewNationalTeams.length} disponibles)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[240px] overflow-y-auto pr-1">
                    {previewNationalTeams.map((nt) => {
                      const active = selectedNationalTeamId === nt.id;
                      return (
                        <button
                          key={nt.id}
                          type="button"
                          onClick={() => setSelectedNationalTeamId(nt.id)}
                          className={`flex items-center justify-between p-3 rounded-xl border-2 text-left transition cursor-pointer ${
                            active
                              ? 'bg-emerald-600/25 border-yellow-400 shadow-[0_3px_0_#422006]'
                              : 'bg-[#05112c] border-[#1e40af] hover:border-sky-400'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <CountryFlag
                              code={nt.flag}
                              size="md"
                              primaryColor={nt.primaryColor}
                              secondaryColor={nt.secondaryColor}
                            />
                            <div className="min-w-0">
                              <div className="text-sm font-display font-black text-white truncate">
                                {nt.name}
                              </div>
                              <div className="text-[11px] text-sky-300 truncate">
                                {nt.country} · {nt.confederation}
                                {nt.isJapan ? ' · Convoca liga' : ''}
                              </div>
                            </div>
                          </div>
                          <div className="px-2.5 py-1 rounded-lg bg-[#040d22] border border-yellow-400/60 font-pixel text-[10px] text-yellow-300 shrink-0 ml-2">
                            {nt.rating}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 py-4 bg-[#05112c] border-t-2 border-[#1e40af] flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="text-xs text-sky-200 truncate">
                {careerMode === 'club' && (
                  <>
                    Club:{' '}
                    <strong className="text-yellow-300">
                      {previewDb.teams.find((t) => t.id === selectedTeamId)?.name || 'Club'}
                    </strong>
                  </>
                )}
                {careerMode === 'both' && (
                  <>
                    Club:{' '}
                    <strong className="text-yellow-300">
                      {previewDb.teams.find((t) => t.id === selectedTeamId)?.name || 'Club'}
                    </strong>{' '}
                    · Selección:{' '}
                    <strong className="text-emerald-300">
                      {previewNationalTeams.find((nt) => nt.id === selectedNationalTeamId)?.name || 'Selección'}
                    </strong>
                  </>
                )}
                {careerMode === 'national' && (
                  <>
                    Selección:{' '}
                    <strong className="text-sky-300">
                      {previewNationalTeams.find((nt) => nt.id === selectedNationalTeamId)?.name || 'Selección'}
                    </strong>
                  </>
                )}
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setSubView('menu')}
                  className="px-4 py-2.5 rounded-xl text-xs n3ds-btn n3ds-btn-steel cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  onClick={() =>
                    startCareer(
                      selectedTeamId,
                      managerName.trim() || 'Míster Inazuma',
                      saveName.trim() || 'Mi Carrera Fútbol Frontier',
                      useMasterDb,
                      {
                        careerMode,
                        managedNationalTeamId: careerMode === 'club' ? null : selectedNationalTeamId,
                      }
                    )
                  }
                  className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs n3ds-btn n3ds-btn-gold cursor-pointer"
                >
                  <Play size={15} className="fill-slate-950" />
                  ¡Comenzar Carrera!
                </button>
              </div>
            </div>
          </div>
        )}

        {/* SUBVIEW: CARGAR PARTIDA */}
        {subView === 'load' && (
          <div className="w-full max-w-4xl rounded-2xl n3ds-panel overflow-hidden my-auto">
            <div className="px-6 py-4 n3ds-header-bar flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setSubView('menu')}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs n3ds-btn n3ds-btn-steel cursor-pointer"
                >
                  <ArrowLeft size={14} /> Volver
                </button>
                <div>
                  <h2 className="text-lg font-display font-black uppercase text-white n3ds-text-shadow">
                    Cargar Partida Guardada
                  </h2>
                  <p className="text-xs text-sky-200">
                    Selecciona una ranura guardada en disco o importa un archivo JSON externo.
                  </p>
                </div>
              </div>

              <button
                onClick={handleImportSaveClick}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-blue cursor-pointer"
              >
                <Upload size={14} /> Importar Partida (.JSON)
              </button>
            </div>

            <div className="p-6 bg-[#07173b] space-y-3 max-h-[65vh] overflow-y-auto">
              {savedSlots.length > 0 ? (
                savedSlots.map((slot) => (
                  <div
                    key={slot.slotId}
                    className="rounded-xl bg-[#05112c] border-2 border-[#2563eb] hover:border-yellow-400 p-4 flex flex-wrap items-center justify-between gap-4 transition"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      {slot.careerMode === 'national' ? (
                        <CountryFlag code={slot.nationalTeamFlag} size="lg" />
                      ) : (
                        <TeamBadge
                          team={{
                            id: slot.userTeamId,
                            name: slot.teamName,
                            shortName: slot.teamShortName,
                            primaryColor: slot.teamPrimaryColor,
                            secondaryColor: slot.teamSecondaryColor,
                            badgeIcon: slot.teamBadgeIcon,
                            customBadgeUrl: slot.teamCustomBadgeUrl,
                          }}
                          size="md"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="text-base font-display font-black text-white truncate">
                          {slot.saveName}
                        </div>
                        <div className="text-xs font-bold text-yellow-300 flex flex-wrap items-center gap-1.5">
                          <span>
                            {slot.careerMode === 'national' ? 'Selección: ' : ''}
                            {slot.teamName}
                          </span>
                          {slot.careerMode === 'both' && slot.nationalTeamName && (
                            <span className="inline-flex items-center gap-1 text-sky-300">
                              + <CountryFlag code={slot.nationalTeamFlag} size="xs" /> {slot.nationalTeamName}
                            </span>
                          )}
                          <span>· {slot.managerName}</span>
                        </div>
                        <div className="text-[11px] text-sky-300/80 mt-0.5">
                          Temporada {slot.season} · Jornada {slot.currentRound} · BD: {slot.databaseName} ·{' '}
                          {formatDate(slot.updatedAt)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          openConfirmDialog({
                            title: 'Eliminar Partida',
                            message: `¿Seguro que quieres eliminar la partida "${slot.saveName}"?`,
                            detail: `Se borrará permanentemente la carrera con ${slot.teamName} (Temporada ${slot.season}, Jornada ${slot.currentRound}).`,
                            confirmLabel: 'Sí, Eliminar',
                            variant: 'danger',
                            onConfirm: () => deleteCareerBySlot(slot.slotId),
                          });
                        }}
                        className="p-2.5 rounded-lg n3ds-btn bg-gradient-to-b from-rose-500 to-red-700 border-rose-200 text-white cursor-pointer"
                        title="Eliminar partida"
                      >
                        <Trash2 size={15} />
                      </button>
                      <button
                        onClick={() => loadCareerBySlot(slot.slotId)}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs n3ds-btn n3ds-btn-gold cursor-pointer"
                      >
                        <Play size={14} className="fill-slate-950" />
                        Cargar
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-12 space-y-3">
                  <Sparkles size={36} className="mx-auto text-sky-400" />
                  <div className="text-base font-display font-black uppercase text-white">
                    Todavía no hay partidas guardadas
                  </div>
                  <p className="text-xs text-sky-200/80">
                    Crea tu primera carrera o importa un archivo JSON de partida guardada.
                  </p>
                  <button
                    onClick={() => setSubView('new')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs n3ds-btn n3ds-btn-gold cursor-pointer mt-2"
                  >
                    <PlusCircle size={15} /> Crear Mi Primera Partida
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
