'use strict';
/* Lo único que la app web recibe del escritorio: en qué sistema va y cómo guardar con la ventana del sistema. */
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('unifilarNative', {
  platform: process.platform,
  saveFile: (name, data) => ipcRenderer.invoke('unifilar:save', String(name || ''), data)
});
