// Copia le librerie necessarie nella cartella web (usata sia da Electron che da Capacitor)
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const libs = [
  ['node_modules/@techstark/opencv-js/dist/opencv.js', 'www/lib/opencv.js'],
  ['node_modules/@capacitor/core/dist/capacitor.js', 'www/lib/capacitor.js']
];
fs.mkdirSync(path.join(root, 'www', 'lib'), { recursive: true });
for (const [from, to] of libs) {
  const src = path.join(root, from);
  if (!fs.existsSync(src)) { console.warn('[gaku] mancante: ' + from + ' (esegui npm install)'); continue; }
  fs.copyFileSync(src, path.join(root, to));
  console.log('[gaku] copiato ' + to);
}
