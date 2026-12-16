import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import {
  buildSite,
  esc,
  outputFile,
  pagePath,
  renderDoc,
  renderGame,
  validateGame,
  validateSite,
  withEmail,
} from './lib.mjs';

const root = new URL('..', import.meta.url);
const site = { ...JSON.parse(readFileSync(new URL('site.json', root), 'utf8')), year: 2026 };
const pixelAce = JSON.parse(readFileSync(new URL('games/pixel-ace.json', root), 'utf8'));
const noContent = () => null;

test('저장소의 site.json과 모든 games/*.json이 검증을 통과한다', () => {
  assert.deepEqual(validateSite(site), []);
  for (const name of readdirSync(new URL('games/', root))) {
    const game = JSON.parse(readFileSync(new URL(`games/${name}`, root), 'utf8'));
    assert.deepEqual(validateGame(game, name.replace(/\.json$/, ''), site), [], name);
  }
});

test('기본 언어는 루트, 나머지 언어는 하위 폴더', () => {
  assert.equal(pagePath(site, 'ko'), '/');
  assert.equal(pagePath(site, 'en'), '/en/');
  assert.equal(pagePath(site, 'ja', 'pixel-ace/privacy'), '/ja/pixel-ace/privacy/');
  assert.equal(outputFile(site, 'ko', 'pixel-ace'), 'pixel-ace/index.html');
  assert.equal(outputFile(site, 'en'), 'en/index.html');
});

test('게임 하나 × 언어 3개 → 허브·소개·방침·약관 12쪽 + 404 + sitemap + robots', () => {
  const files = buildSite(site, [pixelAce], noContent);
  assert.equal(Object.keys(files).length, 15);
  for (const path of [
    'index.html',
    'en/index.html',
    'ja/index.html',
    'pixel-ace/index.html',
    'en/pixel-ace/privacy/index.html',
    'ja/pixel-ace/terms/index.html',
  ]) {
    assert.ok(files[path], path);
  }
});

test('새 게임은 JSON 하나만 추가하면 모든 언어 페이지와 허브 카드가 생긴다', () => {
  const next = { ...pixelAce, id: 'next-game', name: 'NEXT GAME', order: 2 };
  const files = buildSite(site, [next, pixelAce], noContent);
  assert.equal(Object.keys(files).length, 24); // 허브 3 + 게임 2 × 언어 3 × 3쪽 + 404 + sitemap + robots
  assert.ok(files['ja/next-game/terms/index.html']);
  const hub = files['index.html'];
  assert.ok(hub.indexOf('/pixel-ace/') < hub.indexOf('/next-game/'), 'order 순 정렬');
});

test('게임 페이지에 hreflang 3개 + x-default, 언어 전환 링크, 지원 메일', () => {
  const html = renderGame(site, pixelAce, 'en');
  for (const href of ['/pixel-ace/', '/en/pixel-ace/', '/ja/pixel-ace/']) {
    assert.ok(html.includes(`href="https://games.joneconsulting.co.kr${href}"`), href);
  }
  assert.ok(
    html.includes('hreflang="x-default" href="https://games.joneconsulting.co.kr/pixel-ace/"'),
  );
  assert.ok(html.includes('<a href="/ja/pixel-ace/" lang="ja">日本語</a>'));
  assert.ok(html.includes('mailto:inquiry@joneconsulting.co.kr'));
  assert.ok(html.includes('<html lang="en">'));
});

test('방침 원문이 없으면 출시 전 게시 안내, 있으면 그대로 넣는다', () => {
  assert.ok(
    renderDoc(site, pixelAce, 'ko', 'privacy', null).includes('출시 전에 이 페이지에 게시합니다'),
  );
  const html = renderDoc(site, pixelAce, 'ko', 'terms', '<h2>제1조</h2>\n');
  assert.ok(html.includes('<h2>제1조</h2>'));
  assert.ok(html.includes('<h1>이용약관</h1>'));
});

test('robots.txt는 전체 허용 + sitemap 절대 주소', () => {
  const robots = buildSite(site, [pixelAce], noContent)['robots.txt'];
  assert.ok(robots.includes('User-agent: *\nAllow: /'));
  assert.ok(robots.includes('Sitemap: https://games.joneconsulting.co.kr/sitemap.xml'));
});

test('텍스트는 이스케이프하고 {email}만 링크로 바꾼다', () => {
  assert.equal(esc('<a href="x">&\''), '&lt;a href=&quot;x&quot;&gt;&amp;&#39;');
  assert.equal(withEmail('<b> {email}', 'a@b.co'), '&lt;b&gt; <a href="mailto:a@b.co">a@b.co</a>');
});

test('잘못된 게임 데이터는 이유와 함께 거부한다', () => {
  const bad = {
    id: 'Bad_Id',
    name: '',
    order: 1.5,
    platforms: [],
    languages: ['ko', 'fr'],
    stores: { appStore: 'http://insecure' },
    text: { ko: { tagline: 'x', release: 'y' } },
  };
  const errors = validateGame(bad, 'bad', site).join('\n');
  const expected = ['파일 이름', '하이픈', 'name', 'order', 'platforms', 'fr', 'appStore'];
  for (const part of [...expected, 'text.en.tagline', 'text.ja.release']) {
    assert.ok(errors.includes(part), part);
  }
});

test('site.json 필수 문구가 빠지면 거부한다', () => {
  const broken = structuredClone(site);
  delete broken.text.ja.terms;
  broken.defaultLanguage = 'fr';
  const errors = validateSite(broken).join('\n');
  assert.ok(errors.includes('text.ja.terms'));
  assert.ok(errors.includes('defaultLanguage'));
});

test('SkyRoute has localized game, privacy and terms pages in every hub language', () => {
  const game = JSON.parse(readFileSync(new URL('games/skyroute.json', root), 'utf8'));
  const files = buildSite(site, [pixelAce, game], (id, doc, lang) =>
    id === game.id
      ? readFileSync(new URL(`content/${id}/${doc}.${lang}.html`, root), 'utf8')
      : null,
  );
  for (const lang of site.languages) {
    const path = pagePath(site, lang, game.id);
    assert.ok(files[outputFile(site, lang)].includes(`href="${path}"`));
    const page = files[outputFile(site, lang, game.id)];
    assert.ok(page.includes(game.cover));
    for (const doc of ['privacy', 'terms']) {
      assert.ok(page.includes(`href="${path}${doc}/"`));
      const html = files[outputFile(site, lang, game.id + '/' + doc)];
      assert.match(html, /<time datetime="\d{4}-\d{2}-\d{2}">/);
      assert.ok(html.includes('mailto:' + site.contactEmail));
      assert.ok(html.includes(path + (doc === 'privacy' ? 'terms' : 'privacy') + '/'));
      assert.ok(html.includes(site.text[lang].company));
    }
  }
});
