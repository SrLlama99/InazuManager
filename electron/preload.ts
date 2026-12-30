import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  saveState: (slotName: string, data: string) => ipcRenderer.invoke('iefm:save-state', slotName, data),
  loadState: (slotName: string) => ipcRenderer.invoke('iefm:load-state', slotName),
  listSaves: () => ipcRenderer.invoke('iefm:list-saves'),
  deleteSave: (slotName: string) => ipcRenderer.invoke('iefm:delete-save', slotName),
  exportJson: (defaultFilename: string, content: string) =>
    ipcRenderer.invoke('iefm:export-json', defaultFilename, content),
  importJson: () => ipcRenderer.invoke('iefm:import-json'),
});
