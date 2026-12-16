/* Gaku — ponte sicuro tra interfaccia e processo principale (solo PC) */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('gakuNative', {
  platform: 'desktop',
  syncStart: () => ipcRenderer.invoke('sync:start'),
  syncStop: () => ipcRenderer.invoke('sync:stop'),
  syncInfo: () => ipcRenderer.invoke('sync:info'),
  /** handler(op, args) → Promise<data>; events(ev) riceve gli eventi del server */
  onSync(handler, events) {
    ipcRenderer.removeAllListeners('sync:req');
    ipcRenderer.removeAllListeners('sync:event');
    ipcRenderer.on('sync:req', async (_e, { rid, op, args }) => {
      try {
        const data = await handler(op, args);
        ipcRenderer.send('sync:res', { rid, ok: true, data });
      } catch (err) {
        ipcRenderer.send('sync:res', { rid, ok: false, error: String((err && err.message) || err) });
      }
    });
    if (events) ipcRenderer.on('sync:event', (_e, ev) => events(ev));
  }
});
