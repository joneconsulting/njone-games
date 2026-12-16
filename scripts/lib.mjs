// games.joneconsulting.co.kr 페이지 생성 — 순수 함수 (파일 입출력은 build.mjs)

export const DOCS = ['privacy', 'terms'];
const GAME_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const SITE_KEYS = [
  'company',
  'companyUrl',
  'hubTitle',
  'hubLead',
  'platforms',
  'release',
  'languages',
  'support',
  'supportBody',
  'policies',
  'privacy',
  'terms',
  'notYetPosted',
  'stores',
  'comingSoon',
  'allGames',
];
const GAME_KEYS = ['tagline', 'release'];

export function esc(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** 텍스트를 이스케이프한 뒤 {email} 자리에 메일 링크를 넣는다. */
export function withEmail(text, email) {
  const link = `<a href="mailto:${esc(email)}">${esc(email)}</a>`;
  return esc(text).replace('{email}', link);
}

export function validateSite(site) {
  const errors = [];
  if (!Array.isArray(site.languages) || site.languages.length === 0)
    errors.push('languages 비어 있음');
  if (!site.languages?.includes(site.defaultLanguage))
    errors.push('defaultLanguage가 languages에 없음');
  if (!/^https:\/\/[^/]+$/.test(site.baseUrl ?? ''))
    errors.push('baseUrl은 https://호스트 형식 (끝 / 없음)');
  for (const lang of site.languages ?? []) {
    if (!site.languageNames?.[lang]) errors.push(`languageNames.${lang} 없음`);
    for (const key of SITE_KEYS) {
      if (!site.text?.[lang]?.[key]) errors.push(`text.${lang}.${key} 없음`);
    }
  }
  return errors;
}

export function validateGame(game, fileId, site) {
  const errors = [];
  const where = `games/${fileId}.json`;
  if (game.id !== fileId) errors.push(`${where}: id(${game.id})가 파일 이름과 다름`);
  if (!GAME_ID.test(game.id ?? '')) errors.push(`${where}: id는 소문자·숫자·하이픈`);
  if (!game.name) errors.push(`${where}: name 없음`);
  if (!Number.isInteger(game.order)) errors.push(`${where}: order는 정수`);
  if (!Array.isArray(game.platforms) || game.platforms.length === 0)
    errors.push(`${where}: platforms 비어 있음`);
  if (!Array.isArray(game.languages) || game.languages.length === 0)
    errors.push(`${where}: languages 비어 있음`);
  for (const lang of game.languages ?? []) {
    if (!site.languages.includes(lang))
      errors.push(`${where}: languages.${lang}는 site.json에 없는 언어`);
  }
  for (const [store, url] of Object.entries(game.stores ?? {})) {
    if (url !== null && !/^https:\/\//.test(url))
      errors.push(`${where}: stores.${store}는 https URL 또는 null`);
  }
  // 게임이 지원하지 않는 언어라도 사이트의 모든 언어로 페이지를 만들므로 문구는 전부 필요하다.
  for (const lang of site.languages) {
    for (const key of GAME_KEYS) {
      if (!game.text?.[lang]?.[key]) errors.push(`${where}: text.${lang}.${key} 없음`);
    }
  }
  return errors;
}

/** 언어별 경로 접두사: 기본 언어는 루트, 나머지는 /en 같은 하위 폴더. */
export function langPrefix(site, lang) {
  return lang === site.defaultLanguage ? '' : `/${lang}`;
}

/** 사이트 안 경로 (앞뒤 /). rest 예: '', 'pixel-ace', 'pixel-ace/privacy' */
export function pagePath(site, lang, rest = '') {
  const tail = rest ? `${rest}/` : '';
  return `${langPrefix(site, lang)}/${tail}`;
}

/** dist 기준 출력 파일 경로 */
export function outputFile(site, lang, rest = '') {
  return `${pagePath(site, lang, rest).slice(1)}index.html`;
}

function layout(site, lang, rest, title, description, body) {
  const t = site.text[lang];
  const alternates = site.languages
    .map(
      (l) =>
        `    <link rel="alternate" hreflang="${l}" href="${site.baseUrl}${pagePath(site, l, rest)}" />`,
    )
    .concat(
      `    <link rel="alternate" hreflang="x-default" href="${site.baseUrl}${pagePath(site, site.defaultLanguage, rest)}" />`,
    )
    .join('\n');
  const nav = site.languages
    .map((l) =>
      l === lang
        ? `<span>${esc(site.languageNames[l])}</span>`
        : `<a href="${pagePath(site, l, rest)}" lang="${l}">${esc(site.languageNames[l])}</a>`,
    )
    .join('');
  return `<!doctype html>
<html lang="${lang}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    <link rel="canonical" href="${site.baseUrl}${pagePath(site, lang, rest)}" />
${alternates}
    <link rel="stylesheet" href="/assets/style.css" />
  </head>
  <body>
    <header>
      <div class="wrap">
        <a class="brand" href="${pagePath(site, lang)}">${esc(t.hubTitle)}</a>
        <nav class="lang">${nav}</nav>
      </div>
    </header>
    <main class="wrap">
${body}
    </main>
    <footer>
      <div class="wrap">© ${site.year} <a href="${esc(t.companyUrl)}">${esc(t.company)}</a></div>
    </footer>
  </body>
</html>
`;
}

export function renderHub(site, games, lang) {
  const t = site.text[lang];
  const cards = games
    .map(
      (g) => `      <a class="card" href="${pagePath(site, lang, g.id)}">
        <strong>${esc(g.name)}</strong>
        <span>${esc(g.text[lang].tagline)}</span>
      </a>`,
    )
    .join('\n');
  const body = `      <h1>${esc(t.hubTitle)}</h1>
      <p class="lead">${esc(t.hubLead)}</p>
${cards}`;
  return layout(site, lang, '', `${t.hubTitle} · ${t.company}`, t.hubLead, body);
}

function storeLinks(game) {
  const labels = { appStore: 'App Store', googlePlay: 'Google Play' };
  return Object.entries(game.stores ?? {})
    .filter(([, url]) => url)
    .map(([store, url]) => `<a href="${esc(url)}">${esc(labels[store] ?? store)}</a>`);
}

export function renderGame(site, game, lang) {
  const t = site.text[lang];
  const g = game.text[lang];
  const langs = game.languages.map((l) => site.languageNames[l]).join(' · ');
  const stores = storeLinks(game);
  const cover = game.cover ? `<img class="game-cover" src="${esc(game.cover)}" alt="" />` : '';
  const policyLinks = DOCS.map(
    (doc) => `<a href="${pagePath(site, lang, game.id + '/' + doc)}">${esc(t[doc])}</a>`,
  );
  const body = `      ${cover}<h1>${esc(game.name)}</h1>
      <p class="lead">${esc(g.tagline)}</p>
      ${g.intro ? `<nav class="game-links" aria-label="${esc(t.policies)}">${policyLinks.join('')}</nav>` : ''}
      ${g.intro ? `<p>${esc(g.intro)}</p>` : ''}

      <h2>${esc(t.release)}</h2>
      <dl>
        <dt>${esc(t.platforms)}</dt>
        <dd>${esc(game.platforms.join(' · '))}</dd>
        <dt>${esc(t.release)}</dt>
        <dd>${esc(g.release)}</dd>
        <dt>${esc(t.languages)}</dt>
        <dd>${esc(langs)}</dd>
        <dt>${esc(t.stores)}</dt>
        <dd>${stores.length ? stores.join(' · ') : esc(t.comingSoon)}</dd>
      </dl>

      <h2>${esc(t.support)}</h2>
      <p>${withEmail(g.supportBody ?? t.supportBody, site.contactEmail)}</p>

      ${g.intro ? '' : `<h2>${esc(t.policies)}</h2><ul>${policyLinks.map((a) => `<li>${a}</li>`).join('')}</ul>`}`;
  return layout(site, lang, game.id, `${game.name} · ${t.company}`, g.tagline, body);
}

/**
 * 개인정보처리방침·이용약관. content는 content/<id>/<doc>.<lang>.html (직접 쓴 HTML 조각)이며
 * 없으면 "출시 전 게시" 안내를 넣는다.
 */
export function renderDoc(site, game, lang, doc, content) {
  const t = site.text[lang];
  const docTitle = t[doc];
  const inner = content ? content.trim() : `<p>${withEmail(t.notYetPosted, site.contactEmail)}</p>`;
  const body = `      <p><a href="${pagePath(site, lang, game.id)}">← ${esc(game.name)}</a></p>
      <h1>${esc(docTitle)}</h1>
      <article class="doc">
${inner}
      </article>`;
  return layout(
    site,
    lang,
    `${game.id}/${doc}`,
    `${docTitle} · ${game.name}`,
    `${game.name} ${docTitle}`,
    body,
  );
}

export function render404(site) {
  const lines = site.languages
    .map(
      (l) =>
        `      <p lang="${l}"><a href="${pagePath(site, l)}">${esc(site.text[l].allGames)}</a></p>`,
    )
    .join('\n');
  return `<!doctype html>
<html lang="${site.defaultLanguage}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>404</title>
    <link rel="stylesheet" href="/assets/style.css" />
  </head>
  <body>
    <main class="wrap">
      <h1>404</h1>
${lines}
    </main>
  </body>
</html>
`;
}

export function renderSitemap(site, games) {
  const rests = ['', ...games.flatMap((g) => [g.id, ...DOCS.map((d) => `${g.id}/${d}`)])];
  const urls = rests.flatMap((rest) =>
    site.languages.map((l) => `  <url><loc>${site.baseUrl}${pagePath(site, l, rest)}</loc></url>`),
  );
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`;
}

export function renderRobots(site) {
  return `User-agent: *
Allow: /

Sitemap: ${site.baseUrl}/sitemap.xml
`;
}

/** 전체 사이트: { 'dist 기준 경로': 'HTML' }. contentOf(id, doc, lang) → 문자열 | null */
export function buildSite(site, games, contentOf) {
  const sorted = [...games].sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  const files = {
    '404.html': render404(site),
    'sitemap.xml': renderSitemap(site, sorted),
    'robots.txt': renderRobots(site),
  };
  for (const lang of site.languages) {
    files[outputFile(site, lang)] = renderHub(site, sorted, lang);
    for (const game of sorted) {
      files[outputFile(site, lang, game.id)] = renderGame(site, game, lang);
      for (const doc of DOCS) {
        files[outputFile(site, lang, `${game.id}/${doc}`)] = renderDoc(
          site,
          game,
          lang,
          doc,
          contentOf(game.id, doc, lang),
        );
      }
    }
  }
  return files;
}
