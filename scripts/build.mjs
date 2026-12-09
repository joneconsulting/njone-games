// site.json + games/*.json + content/ → dist/  (node scripts/build.mjs)
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSite, validateGame, validateSite } from './lib.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

const site = { ...readJson(join(ROOT, 'site.json')), year: new Date().getFullYear() };
const errors = validateSite(site);

const games = readdirSync(join(ROOT, 'games'))
  .filter((name) => name.endsWith('.json'))
  .map((name) => {
    const game = readJson(join(ROOT, 'games', name));
    errors.push(...validateGame(game, name.slice(0, -'.json'.length), site));
    return game;
  });

if (errors.length) {
  console.error(`데이터 오류 ${errors.length}건:\n- ${errors.join('\n- ')}`);
  process.exit(1);
}

const contentOf = (id, doc, lang) => {
  const path = join(ROOT, 'content', id, `${doc}.${lang}.html`);
  return existsSync(path) ? readFileSync(path, 'utf8') : null;
};

rmSync(DIST, { recursive: true, force: true });
cpSync(join(ROOT, 'static'), DIST, { recursive: true });
const files = buildSite(site, games, contentOf);
for (const [path, html] of Object.entries(files)) {
  const target = join(DIST, path);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, html);
}
console.log(
  `게임 ${games.length}개 · 언어 ${site.languages.length}개 · 파일 ${Object.keys(files).length}개 → dist/`,
);
