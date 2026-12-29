'use strict';
/* Lo único que la app web recibe del escritorio: en qué sistema va y cómo guardar con la ventana del sistema. */
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('planosNative', {
  platform: process.platform,
  saveFile: (name, data) => ipcRenderer.invoke('planos:save', String(name || ''), data)
});
