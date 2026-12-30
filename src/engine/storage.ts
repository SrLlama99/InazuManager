import { CareerState, GameDatabase, SaveSlotSummary } from '../types/game';

const STORAGE_KEY_LEGACY = 'iefm_career_v1';
const STORAGE_KEY_SLOTS_INDEX = 'iefm_save_slots_v1';
const STORAGE_KEY_SLOT_PREFIX = 'iefm_slot_';
const STORAGE_KEY_CUSTOM_DB = 'iefm_custom_db_v1';

function buildSummary(slotId: string, career: CareerState, fallbackTs?: number): SaveSlotSummary {
  const mode = career.careerMode || 'club';
  const team = career.database?.teams?.find((t) => t.id === career.userTeamId) || career.database?.teams?.[0];
  const ntId = career.managedNationalTeamId || career.international?.managedNationalTeamId || null;
  const nt = ntId ? career.international?.teams?.find((t) => t.id === ntId) : undefined;
  return {
    slotId,
    saveName: career.saveName || 'Partida sin nombre',
    managerName: career.managerName || 'Entrenador',
    userTeamId: career.userTeamId,
    teamName: mode === 'national' ? (nt?.name || 'Selección Nacional') : (team?.name || 'Club Desconocido'),
    teamShortName: mode === 'national' ? (nt?.shortName || 'SEL') : (team?.shortName || 'CLB'),
    teamPrimaryColor: mode === 'national' ? (nt?.primaryColor || '#1d4ed8') : (team?.primaryColor || '#38bdf8'),
    teamSecondaryColor: mode === 'national' ? (nt?.secondaryColor || '#facc15') : (team?.secondaryColor || '#facc15'),
    teamBadgeIcon: team?.badgeIcon || 'lightning',
    teamCustomBadgeUrl: mode === 'national' ? undefined : team?.customBadgeUrl,
    careerMode: mode,
    nationalTeamName: nt?.name,
    nationalTeamFlag: nt?.flag,
    season: career.season || 1,
    currentRound: career.currentRound || 1,
    week: career.week || 1,
    databaseName: career.database?.name || 'Fútbol Frontier',
    updatedAt: career.updatedAt || (fallbackTs ? new Date(fallbackTs).toISOString() : new Date().toISOString()),
  };
}

function getLocalIndex(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SLOTS_INDEX);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

function setLocalIndex(ids: string[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_SLOTS_INDEX, JSON.stringify(Array.from(new Set(ids))));
  } catch {
    // ignore
  }
}

export async function saveCareerToDisk(career: CareerState): Promise<void> {
  const slotId = career.saveId || 'autosave_career';
  const payload: CareerState = {
    ...career,
    saveId: slotId,
    updatedAt: new Date().toISOString(),
  };
  const serialized = JSON.stringify(payload);

  try {
    localStorage.setItem(`${STORAGE_KEY_SLOT_PREFIX}${slotId}`, serialized);
    localStorage.setItem(STORAGE_KEY_LEGACY, serialized);
    setLocalIndex([...getLocalIndex(), slotId]);
  } catch {
    // ignore quota errors
  }

  if (window.electronAPI?.isElectron) {
    try {
      await window.electronAPI.saveState(slotId, serialized);
    } catch {
      // fallback already in localStorage
    }
  }
}

export async function listSavedCareers(): Promise<SaveSlotSummary[]> {
  const map = new Map<string, SaveSlotSummary>();

  // 1) Read from Electron disk saves if available
  if (window.electronAPI?.isElectron && window.electronAPI.listSaves) {
    try {
      const res = await window.electronAPI.listSaves();
      if (res.ok && Array.isArray(res.slots)) {
        for (const entry of res.slots) {
          try {
            const parsed = JSON.parse(entry.raw) as CareerState;
            if (parsed?.database?.teams && (parsed.userTeamId || parsed.careerMode === 'national')) {
              map.set(entry.slotId, buildSummary(entry.slotId, parsed, entry.mtimeMs));
            }
          } catch {
            // skip invalid
          }
        }
      }
    } catch {
      // fallback to localStorage
    }
  }

  // 2) Merge localStorage indexed slots
  for (const slotId of getLocalIndex()) {
    if (map.has(slotId)) continue;
    try {
      const raw = localStorage.getItem(`${STORAGE_KEY_SLOT_PREFIX}${slotId}`);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as CareerState;
      if (parsed?.database?.teams && parsed.userTeamId) {
        map.set(slotId, buildSummary(slotId, parsed));
      }
    } catch {
      // skip
    }
  }

  // 3) Check legacy autosave if nothing found yet
  if (map.size === 0) {
    try {
      const legacy = localStorage.getItem(STORAGE_KEY_LEGACY);
      if (legacy) {
        const parsed = JSON.parse(legacy) as CareerState;
        if (parsed?.database?.teams && parsed.userTeamId) {
          const id = parsed.saveId || 'autosave_career';
          map.set(id, buildSummary(id, parsed));
        }
      }
    } catch {
      // skip
    }
  }

  return Array.from(map.values()).sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export async function loadCareerSlot(slotId: string): Promise<CareerState | null> {
  if (window.electronAPI?.isElectron) {
    try {
      const res = await window.electronAPI.loadState(slotId);
      if (res.ok && res.data) {
        const parsed = JSON.parse(res.data) as CareerState;
        parsed.saveId = parsed.saveId || slotId;
        return parsed;
      }
    } catch {
      // fallback
    }
  }
  try {
    const raw =
      localStorage.getItem(`${STORAGE_KEY_SLOT_PREFIX}${slotId}`) ||
      (slotId === 'autosave_career' ? localStorage.getItem(STORAGE_KEY_LEGACY) : null);
    if (raw) {
      const parsed = JSON.parse(raw) as CareerState;
      parsed.saveId = parsed.saveId || slotId;
      return parsed;
    }
  } catch {
    return null;
  }
  return null;
}

export async function deleteCareerSlot(slotId: string): Promise<void> {
  try {
    localStorage.removeItem(`${STORAGE_KEY_SLOT_PREFIX}${slotId}`);
    setLocalIndex(getLocalIndex().filter((id) => id !== slotId));
    const legacy = localStorage.getItem(STORAGE_KEY_LEGACY);
    if (legacy) {
      const parsed = JSON.parse(legacy) as CareerState;
      if ((parsed.saveId || 'autosave_career') === slotId) {
        localStorage.removeItem(STORAGE_KEY_LEGACY);
      }
    }
  } catch {
    // ignore
  }

  if (window.electronAPI?.isElectron && window.electronAPI.deleteSave) {
    try {
      await window.electronAPI.deleteSave(slotId);
    } catch {
      // ignore
    }
  }
}

export async function saveCustomDatabase(db: GameDatabase): Promise<void> {
  const serialized = JSON.stringify(db);
  try {
    localStorage.setItem(STORAGE_KEY_CUSTOM_DB, serialized);
  } catch {
    // ignore
  }
  if (window.electronAPI?.isElectron) {
    try {
      await window.electronAPI.saveState('master_database', serialized);
    } catch {
      // ignore
    }
  }
}

export async function loadCustomDatabase(): Promise<GameDatabase | null> {
  if (window.electronAPI?.isElectron) {
    try {
      const res = await window.electronAPI.loadState('master_database');
      if (res.ok && res.data) {
        const parsed = JSON.parse(res.data) as GameDatabase;
        if (parsed?.teams?.length > 0) return parsed;
      }
    } catch {
      // fallback
    }
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CUSTOM_DB);
    if (raw) {
      const parsed = JSON.parse(raw) as GameDatabase;
      if (parsed?.teams?.length > 0) return parsed;
    }
  } catch {
    return null;
  }
  return null;
}

export async function exportJsonFile(
  defaultFilename: string,
  payload: unknown
): Promise<{ ok: boolean; message: string }> {
  const content = JSON.stringify(payload, null, 2);
  if (window.electronAPI?.isElectron) {
    const res = await window.electronAPI.exportJson(defaultFilename, content);
    if (res.canceled) return { ok: false, message: 'Exportación cancelada.' };
    return { ok: true, message: `Exportado correctamente en ${res.filePath}` };
  }

  const blob = new Blob([content], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = defaultFilename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return { ok: true, message: `Archivo ${defaultFilename} descargado.` };
}

export async function importJsonFileElectron(): Promise<{
  ok: boolean;
  content?: string;
  message?: string;
}> {
  if (!window.electronAPI?.isElectron) {
    return { ok: false, message: 'Usa el selector de archivo del navegador.' };
  }
  const res = await window.electronAPI.importJson();
  if (res.canceled || !res.content) {
    return { ok: false, message: 'Importación cancelada.' };
  }
  return { ok: true, content: res.content };
}
