import { readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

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
