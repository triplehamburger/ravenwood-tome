const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  worldsIndex: () => ipcRenderer.invoke('worlds:index'),
  worldData: (slug) => ipcRenderer.invoke('worlds:data', slug),
  listProfiles: () => ipcRenderer.invoke('profiles:list'),
  getProfile: (slug) => ipcRenderer.invoke('profiles:get', slug),
  saveProfile: (slug, profile) => ipcRenderer.invoke('profiles:save', slug, profile),
  deleteProfile: (slug) => ipcRenderer.invoke('profiles:delete', slug),
  appVersion: () => ipcRenderer.invoke('app:version')
});
