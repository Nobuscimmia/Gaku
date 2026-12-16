// Crea dist/win-unpacked con electron-builder e poi l'installer con NSIS (build/gaku.nsi)
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os');
const root = path.join(__dirname, '..');
const version = require('../package.json').version;
execSync('npx electron-builder --win dir --x64', { cwd: root, stdio: 'inherit' });

function findMakensis() {
  const cache = process.env.ELECTRON_BUILDER_CACHE ||
    (process.platform === 'win32' ? path.join(process.env.LOCALAPPDATA || '', 'electron-builder', 'Cache')
      : path.join(os.homedir(), process.platform === 'darwin' ? 'Library/Caches/electron-builder' : '.cache/electron-builder'));
  const sub = process.platform === 'win32' ? 'makensis.exe' : path.join(process.platform === 'darwin' ? 'mac' : 'linux', 'makensis');
  try {
    for (const v of fs.readdirSync(cache).filter(d => d.startsWith('nsis-3'))) {
      for (const d of fs.readdirSync(path.join(cache, v))) {
        const p = path.join(cache, v, d, sub);
        if (fs.existsSync(p)) return { bin: p, dir: path.join(cache, v, d) };
      }
    }
  } catch (_) {}
  return { bin: 'makensis', dir: null }; // NSIS installato nel sistema
}
const m = findMakensis();
const env = { ...process.env };
if (m.dir && process.platform !== 'win32') env.NSISDIR = m.dir;
execSync(`"${m.bin}" -V2 -DVERSION=${version} gaku.nsi`, { cwd: path.join(root, 'build'), stdio: 'inherit', env });
console.log(`\n[gaku] installer pronto: dist/Gaku-Setup-${version}.exe`);
