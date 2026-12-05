/* Gives the page the same desktop API it has inside the Claude app: files, shell, os. Everything runs on this PC. */
const { contextBridge, ipcRenderer } = require('electron');
const call = (op, ...a) => ipcRenderer.invoke('ft', op, ...a).then(r => { if (r && r.err) { const e = new Error(r.err); e.code = r.code; throw e } return r ? r.v : undefined });
const desktop = {
  fs: {
    readFile: (p, enc) => call('readFile', p, enc || null),
    writeFile: (p, d, enc) => call('writeFile', p, d, enc || null),
    appendFile: (p, d, enc) => call('appendFile', p, d, enc || null),
    readdir: p => call('readdir', p),
    stat: p => call('stat', p),
    exists: p => call('exists', p),
    mkdir: (p, o) => call('mkdir', p, o || null),
    rm: (p, o) => call('rm', p, o || null),
    rename: (a, b) => call('rename', a, b),
    copyFile: (a, b) => call('copyFile', a, b)
  },
  shell: {
    openPath: p => call('openPath', p),
    showItemInFolder: p => call('showItemInFolder', p),
    trashItem: p => call('trashItem', p),
    openExternal: u => call('openExternal', u)
  },
  os: { platform: () => call('platform'), homedir: () => call('homedir') },
  permissions: { state: async () => 'granted', request: async () => ({ 'full-access': 'granted' }), manage: async () => {} },
  install: { state: async () => 'installed', request: async () => {} },
  app: { dock: { setIcon: u => call('setIcon', u) }, version: () => call('version'), checkUpdates: () => call('checkUpdates') }
};
contextBridge.exposeInMainWorld('claude', { use: async k => (k === 'desktop' ? desktop : null) });
