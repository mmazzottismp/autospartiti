import { readdirSync, statSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// Le cartelle che l'applicazione serve davvero al browser. Tutto il resto
// (docs, test, tools, prova, .git) non finisce mai nella cache.
const SERVED_DIRS = ['css', 'js', 'vendor'];
const SERVED_ROOT_FILES = ['index.html', 'manifest.webmanifest'];

function walk(dir, root, out) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, root, out);
    else out.push(relative(root, full).split(sep).join('/'));
  }
}

/** I percorsi relativi di tutti i file che l'applicazione serve, ordinati. */
export function listAssets(rootDir) {
  const out = [];
  for (const name of SERVED_ROOT_FILES) {
    try {
      if (statSync(join(rootDir, name)).isFile()) out.push(name);
    } catch {
      // il file non c'è ancora: lo dirà il confronto, non un'eccezione qui
    }
  }
  for (const dir of SERVED_DIRS) {
    try {
      if (statSync(join(rootDir, dir)).isDirectory()) walk(join(rootDir, dir), rootDir, out);
    } catch {
      // cartella non ancora creata
    }
  }
  return out.sort();
}

/** Riscrive la lista FILE dentro sw.js a partire dai file su disco. */
export function writeCacheList(rootDir) {
  const swPath = join(rootDir, 'sw.js');
  const sorgente = readFileSync(swPath, 'utf8');
  const voci = ["'./'", ...listAssets(rootDir).map((p) => `'./${p}'`)];
  const nuovo = sorgente.replace(
    /const FILE\s*=\s*\[[\s\S]*?\];/,
    `const FILE = [\n  ${voci.join(',\n  ')}\n];`
  );
  if (nuovo === sorgente) return false;
  writeFileSync(swPath, nuovo);
  return true;
}

/** La lista FILE dichiarata dentro sw.js, normalizzata come listAssets. */
export function extractCacheList(swSource) {
  const match = swSource.match(/const FILE\s*=\s*\[([\s\S]*?)\]/);
  if (!match) throw new Error('sw.js non dichiara un array FILE');
  return match[1]
    .split(',')
    .map((riga) => riga.trim().replace(/^['"]|['"]$/g, ''))
    .filter((voce) => voce && voce !== './')
    .map((voce) => voce.replace(/^\.\//, ''))
    .sort();
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  console.log(writeCacheList(root) ? 'sw.js aggiornato' : 'sw.js gia allineato');
}
