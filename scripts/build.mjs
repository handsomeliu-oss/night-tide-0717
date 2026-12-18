import { cpSync, existsSync, mkdirSync, rmSync, copyFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const dist = join(root, 'dist');
const entries = ['index.html', 'styles.css', 'art.js', 'audio.js', 'app.js', 'favicon.svg', 'assets'];

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

for (const entry of entries) {
  const source = join(root, entry);
  if (!existsSync(source)) continue;
  cpSync(source, join(dist, entry), { recursive: true });
}

copyFileSync(join(root, 'docs', 'DEPLOY.md'), join(dist, 'DEPLOY.md'));
writeFileSync(join(dist, '.nojekyll'), '');

function totalBytes(directory) {
  let total = 0;
  for (const name of readdirSync(directory)) {
    const path = join(directory, name);
    const info = statSync(path);
    total += info.isDirectory() ? totalBytes(path) : info.size;
  }
  return total;
}

console.log(`已生成 dist/，共 ${(totalBytes(dist) / 1024 / 1024).toFixed(2)} MB。`);
