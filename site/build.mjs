// Builds spec.sukhi.social into dist/ from specs/*.md. No script runs in the pages.
//
// The original of a specification is Japanese. English is a translation. The identifier page shows the
// translation (the Japanese original, if there is none yet); the original is at /ja/….
//
//   /                                        index (English)     /ja/                 index (Japanese)
//   /sukhi-<n>/                              guide to one spec   /ja/sukhi-<n>-<slug>/
//   /sukhi-<n>/<version>/                    the identifier (the English translation of that version; the Japanese original if there is none)
//   /<lang>/sukhi-<n>-<slug>/<version>/      the readable URL    (/ja/ is the original, /en/ the translation)
//   /sukhi-<n>/diff/<a>..<b>/                what changed        /ja/sukhi-<n>-<slug>/diff/<a>..<b>/
//   /topics/<topic>/  /how-to-read/          and the same under /ja/
//
// Files: specs/sukhi-<n>-<slug>.md is the original (front matter: language: ja, original: true) of the
// newest version, and specs/sukhi-<n>-<slug>.en.md its translation (language: en, original: false,
// translated-from: <version>). An older version is kept in specs/older/ as
// sukhi-<n>-<slug>.v<version>[.en].md. Who implements what is in data/implementations.json.

import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync, cpSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import MarkdownIt from 'markdown-it';
import anchor from 'markdown-it-anchor';
import { diffLines, diffWords } from 'diff';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'dist');
const ORIGIN = 'https://spec.sukhi.social';
const ORIG = 'ja'; // the language of the originals
const topicNames = JSON.parse(readFileSync(join(root, 'site/topics.json'), 'utf8'));
const instances = JSON.parse(readFileSync(join(root, 'data/implementations.json'), 'utf8')).instances;

const T = {
  en: {
    site: 'sukhi specifications', other: '日本語',
    intro: 'Specifications for what a server does on the wire, where no listed standard says it.',
    howto: 'How to read', topics: 'Topics',
    id: 'Identifier', authors: 'Authors', translators: 'Translators',
    assisted: 'Assisted by', skip: 'Skip to the text',
    versions: 'Versions', implementedBy: 'Implemented by',
    translation: (v, href) => `This is a translation of the <a href="${href}">Japanese original</a> (version ${v}). If the two differ, the Japanese is right.`,
    newer: (v, latest, href, diff, jaOnly) => `This is version ${v}. <a href="${href}">Version ${latest}</a> is newer${jaOnly ? ' (in Japanese only so far)' : ''}. <a href="${diff}">What changed</a>`,
    versionN: (v) => `Version ${v}`, read: (v) => `Read version ${v}`, firstVersion: 'The first version.',
    jaOnly: 'Japanese only so far',
    diffFrom: (a) => `What changed since version ${a}`, diffTitle: (a, b) => `version ${a} → ${b}`,
    implementers: 'Who implements it', nobody: 'No server has been listed yet.',
    server: 'Server', version: 'Version', updated: 'Updated', older: 'older than the newest',
    footer: 'The text is licensed under', source: 'Source on GitHub', notFound: 'This page does not exist.', home: 'Back to the list',
  },
  ja: {
    site: 'sukhi の仕様', other: 'English',
    intro: '標準にまだ書かれていない、サーバがネットの上でしていることを書いた仕様です。',
    howto: '読み方', topics: '題材',
    id: '識別子', authors: '書いた人', translators: '訳した人',
    assisted: '手伝ったAI', skip: '本文へ',
    versions: '版', implementedBy: '実装しているサーバ',
    newer: (v, latest, href, diff) => `これは第${v}版です。新しい<a href="${href}">第${latest}版</a>があります。<a href="${diff}">変わったところ</a>`,
    versionN: (v) => `第${v}版`, read: (v) => `第${v}版を読む`, firstVersion: '最初の版です。',
    diffFrom: (a) => `第${a}版から変わったところ`, diffTitle: (a, b) => `第${a}版から第${b}版へ`,
    implementers: '実装しているサーバ', nobody: 'まだ、載っているサーバはありません。',
    server: 'サーバ', version: '版', updated: '更新', older: '最新より古い版',
    footer: '文章のライセンス:', source: 'GitHub のソース', notFound: 'このページは、ありません。', home: '一覧にもどる',
  },
};

const LICENCE_URL = 'https://creativecommons.org/licenses/by/4.0/';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function parseFront(text) {
  if (!text.startsWith('---\n')) return { data: {}, body: text };
  const end = text.indexOf('\n---\n', 4);
  if (end < 0) return { data: {}, body: text };
  const data = {};
  for (const line of text.slice(4, end).split('\n')) {
    const m = line.match(/^([\w-]+):\s*(.*)$/);
    if (m) data[m[1]] = m[2].trim();
  }
  return { data, body: text.slice(end + 5) };
}

// ---- read the specification files ----------------------------------------
const specs = new Map(); // n -> { n, slug, versions: Map(version -> { version, ja, en }) }
const specDir = join(root, 'specs');

function readDir(dir, older) {
  for (const file of readdirSync(dir).sort()) {
    const m = file.match(/^sukhi-(\d+)-([a-z0-9-]+?)(?:\.v(\d+))?(?:\.([a-z]{2}))?\.md$/);
    if (!m) continue;
    if (older !== Boolean(m[3])) throw new Error(`${file}: a file in specs/older/ is named ….v<version>.md, and one in specs/ is not`);
    const n = Number(m[1]);
    const { data, body } = parseFront(readFileSync(join(dir, file), 'utf8'));
    if (data.id !== `sukhi-${n}`) throw new Error(`${file}: front matter id must be sukhi-${n}`);
    const version = Number(data.version);
    if (!Number.isInteger(version) || version < 1) throw new Error(`${file}: front matter version must be a whole number`);
    if (m[3] && Number(m[3]) !== version) throw new Error(`${file}: the file name says version ${m[3]}, the front matter says ${version}`);
    // a BCP 47 tag whose first part is ja or en; a dialect is private use, for example ja-x-oita
    if (!/^(ja|en)(-[A-Za-z]{2})?(-x(-[A-Za-z0-9]{1,8})+)?$/i.test(data.language ?? '')) throw new Error(`${file}: front matter language must be ja or en, optionally with a private-use part for a dialect (ja-x-oita)`);
    const lang = data.language.slice(0, 2).toLowerCase();
    if (m[4] ? m[4] !== lang : lang !== ORIG) throw new Error(`${file}: the file name and the front matter language do not agree (the original is the file with no language in its name)`);
    if (lang === ORIG) {
      if (data.original !== 'true') throw new Error(`${file}: the original must say "original: true"`);
    } else {
      if (data.original !== 'false') throw new Error(`${file}: a translation must say "original: false"`);
      if (Number(data['translated-from']) !== version) throw new Error(`${file}: "translated-from" must be the version of the original it was translated from (${version})`);
    }
    const title = (body.match(/^# (.+)$/m)?.[1] ?? '').replace(/^sukhi-\d+:\s*/, '');
    const status = body.match(/^- (?:Status|状態): ([^.。]+)/m)?.[1]?.trim() ?? '';
    const para = (body.match(/^## (?:In one paragraph|一言で)\s*\n+([\s\S]*?)(?:\n\s*\n|$)/m)?.[1] ?? '').trim();
    const description = para.replace(/\*\*|`/g, '').replace(/\s+/g, ' ').trim();
    const s = specs.get(n) ?? { n, slug: m[2], versions: new Map() };
    if (s.slug !== m[2]) throw new Error(`${file}: sukhi-${n} has two titles in file names (${s.slug}, ${m[2]})`);
    const v = s.versions.get(version) ?? { version };
    v[lang] = { data, body, title, status, para, description };
    s.versions.set(version, v);
    specs.set(n, s);
  }
}
readDir(specDir, false);
if (existsSync(join(specDir, 'older'))) readDir(join(specDir, 'older'), true);

for (const s of specs.values()) {
  s.vs = [...s.versions.values()].sort((a, b) => a.version - b.version);
  s.latest = s.vs.at(-1).version;
  for (const v of s.vs) {
    if (!v[ORIG]) throw new Error(`sukhi-${s.n} version ${v.version}: no Japanese file (the original)`);
    if (v.version > s.vs[0].version && !v[ORIG].data.changes) {
      throw new Error(`sukhi-${s.n} version ${v.version}: front matter needs "changes:", a short summary of what changed`);
    }
  }
  s.topics = (s.vs.at(-1)[ORIG].data.topics ?? '').split(',').map((t) => t.trim()).filter(Boolean);
}
const sorted = [...specs.values()].sort((a, b) => a.n - b.n);
const allTopics = [...new Set(sorted.flatMap((s) => s.topics))].sort();
const rec = (v, l) => v[l] ?? v[ORIG];
// text that is in the original language, shown on a page of another language, says so
const wrap = (v, l, html) => (v[l] ? html : `<span lang="${ORIG}">${html}</span>`);

// who implements what: [{ host, versions: [..], updated }]
function implementersOf(s) {
  return instances.flatMap((i) => {
    const w = i.implements?.[`sukhi-${s.n}`];
    if (w === undefined) return [];
    const versions = [].concat(w).sort((a, b) => a - b);
    for (const v of versions) if (!s.versions.has(v)) throw new Error(`${i.host}: sukhi-${s.n} has no version ${v}`);
    return [{ host: i.host, versions, updated: i.updated }];
  });
}

// ---- URLs ------------------------------------------------------------------
const prefix = (lang) => (lang === 'ja' ? '/ja' : '');
const home = (l, s) => (l === 'ja' ? `/ja/sukhi-${s.n}-${s.slug}` : `/sukhi-${s.n}`);
const url = {
  index: (l) => (l === 'ja' ? '/ja/' : '/'),
  name: (s, v = s.latest) => `/sukhi-${s.n}/${v}/`,
  readable: (l, s, v = s.latest) => `/${l}/sukhi-${s.n}-${s.slug}/${v}/`,
  landing: (l, s) => `${home(l, s)}/`,
  diff: (l, s, a, b) => `${home(l, s)}/diff/${a}..${b}/`,
  // where a reader of `lang` should land on a version of a spec: Japanese readers on the original, others on the identifier page
  spec: (l, s, v = s.latest) => (l === 'ja' ? url.readable('ja', s, v) : url.name(s, v)),
  topic: (l, t) => `${prefix(l)}/topics/${t}/`,
  howto: (l) => `${prefix(l)}/how-to-read/`,
};
const topicLabel = (t, l) => topicNames[t]?.[l] ?? t;

// ---- markdown --------------------------------------------------------------
const md = new MarkdownIt({ html: false, linkify: false });
md.use(anchor, {
  level: [2, 3, 4],
  permalink: anchor.permalink.linkInsideHeader({ symbol: '#', placement: 'after', class: 'anchor', space: false }),
});
md.renderer.rules.table_open = () => '<div class="table-wrap"><table>\n';
md.renderer.rules.table_close = () => '</table></div>\n';
md.core.ruler.push('rewrite_links', (state) => {
  const lang = state.env.lang;
  for (const blk of state.tokens) {
    for (const tok of blk.children ?? []) {
      if (tok.type !== 'link_open') continue;
      const href = tok.attrGet('href') ?? '';
      let m;
      if ((m = href.match(/^(?:\.\/)?how-to-read(\.en)?\.md(#.*)?$/))) {
        const target = m[1] ? 'en' : 'ja';
        tok.attrSet('href', url.howto(target) + (m[2] ?? ''));
        // a link whose visible text is the file name gets a name a reader can use
        const label = blk.children[blk.children.indexOf(tok) + 1];
        if (label?.type === 'text' && /^how-to-read(\.en)?\.md$/.test(label.content)) {
          label.content = target === lang ? T[lang].howto : target === 'ja' ? '日本語' : 'English';
        }
      } else if ((m = href.match(/^(?:\.\/)?sukhi-(\d+)-[a-z0-9-]+?(\.en)?\.md(#.*)?$/))) {
        const s = specs.get(Number(m[1]));
        if (s) tok.attrSet('href', url.spec(m[2] ? 'en' : lang, s) + (m[3] ?? ''));
      }
    }
  }
});

// ---- page shell ------------------------------------------------------------
function chips(topics, l) {
  if (!topics.length) return '';
  return `<ul class="chips">${topics.map((t) => `<li><a href="${url.topic(l, t)}">${esc(topicLabel(t, l))}</a></li>`).join('')}</ul>`;
}

function shell({ lang, htmlLang, title, description, path, canonical, alternates = [], switchTo, body }) {
  const t = T[lang];
  const alts = alternates.map((a) => `<link rel="alternate" hreflang="${a.lang}" href="${ORIGIN}${a.href}">`).join('\n');
  const sw = switchTo ? `<a class="switch" href="${switchTo}" hreflang="${lang === 'ja' ? 'en' : 'ja'}" lang="${lang === 'ja' ? 'en' : 'ja'}">${t.other}</a>` : '';
  return `<!doctype html>
<html lang="${htmlLang ?? lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${esc(title)}</title>
${description ? `<meta name="description" content="${esc(description.slice(0, 200))}">` : ''}
<link rel="canonical" href="${ORIGIN}${canonical ?? path}">
${alts}
<link rel="stylesheet" href="/style.css">
</head>
<body>
<a class="skip" href="#main">${t.skip}</a>
<header class="top">
  <a class="brand" href="${url.index(lang)}">${esc(t.site)}</a>
  <nav aria-label="Site">
    <a href="${url.howto(lang)}">${t.howto}</a>
    ${sw}
  </nav>
</header>
<main id="main">
${body}
</main>
<footer class="foot">
  <p>${t.footer} <a href="${LICENCE_URL}">CC BY 4.0</a>. <a href="https://github.com/sukhi-social/spec-sukhi">${t.source}</a></p>
</footer>
</body>
</html>
`;
}

function write(path, html) {
  const file = path.endsWith('/') ? join(out, path, 'index.html') : join(out, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
}

// ---- pages -----------------------------------------------------------------
function specRow(s, l) {
  const latest = s.vs.at(-1);
  const v = rec(latest, l);
  return `<li class="spec">
  <a class="spec-id" href="${url.landing(l, s)}">sukhi-${s.n}</a>
  <div>
    <a class="spec-title" href="${url.landing(l, s)}">${wrap(latest, l, esc(v.title))}</a>
    <p>${wrap(latest, l, esc(v.description))}</p>
    <p class="row-meta">${v.status ? `<span class="badge">${wrap(latest, l, esc(v.status))}</span>` : ''}${chips(s.topics, l)}</p>
  </div>
</li>`;
}

function indexPage(l) {
  const t = T[l];
  const body = `<h1 class="sr-only">${esc(t.site)}</h1>
<nav aria-label="${t.topics}">${chips(allTopics, l)}</nav>
<ol class="specs">
${sorted.map((s) => specRow(s, l)).join('\n')}
</ol>`;
  write(url.index(l), shell({
    lang: l, title: t.site, description: t.intro, path: url.index(l),
    alternates: [{ lang: 'en', href: '/' }, { lang: 'ja', href: '/ja/' }],
    switchTo: url.index(l === 'ja' ? 'en' : 'ja'), body,
  }));
}

function topicPage(topic, l) {
  const t = T[l];
  const label = topicLabel(topic, l);
  const list = sorted.filter((s) => s.topics.includes(topic));
  const body = `<h1>${esc(label)}</h1>
<ol class="specs">
${list.map((s) => specRow(s, l)).join('\n')}
</ol>`;
  write(url.topic(l, topic), shell({
    lang: l, title: `${label} · ${t.site}`, path: url.topic(l, topic),
    alternates: [{ lang: 'en', href: url.topic('en', topic) }, { lang: 'ja', href: url.topic('ja', topic) }],
    switchTo: url.topic(l === 'ja' ? 'en' : 'ja', topic), body,
  }));
}

function versionLinks(s, l, current) {
  return s.vs.map((x) => (x.version === current
    ? `<strong aria-current="page">${x.version}</strong>`
    : `<a href="${url.spec(l, s, x.version)}">${x.version}</a>`)).join(' · ');
}

function metaBox(s, l, v) {
  const t = T[l];
  const r = v[l];
  const rows = [];
  rows.push(`<dt>${t.id}</dt><dd><code>${ORIGIN}${url.name(s, v.version).replace(/\/$/, '')}</code></dd>`);
  if (s.vs.length > 1) rows.push(`<dt>${t.versions}</dt><dd>${versionLinks(s, l, v.version)}</dd>`);
  if (v[ORIG].data.authors) rows.push(`<dt>${t.authors}</dt><dd>${esc(v[ORIG].data.authors)}</dd>`);
  if (r.data.translators) rows.push(`<dt>${t.translators}</dt><dd>${esc(r.data.translators)}</dd>`);
  if (r.data['assisted-by']) rows.push(`<dt>${t.assisted}</dt><dd>${esc(r.data['assisted-by'])}</dd>`);
  if (s.topics.length) rows.push(`<dt>${t.topics}</dt><dd>${chips(s.topics, l)}</dd>`);
  const impl = implementersOf(s).filter((i) => i.versions.includes(v.version));
  if (impl.length) rows.push(`<dt>${t.implementedBy}</dt><dd><a href="${url.landing(l, s)}#implementers">${impl.map((i) => esc(i.host)).join(', ')}</a></dd>`);
  return `<aside class="meta" aria-label="${t.id}"><dl>${rows.join('')}</dl></aside>`;
}

// l is the language of the text: ja is the original, en the translation
function specPage(s, v, l, path) {
  const r = v[l];
  const t = T[l];
  const notices = [];
  if (v.version < s.latest) {
    const jaOnly = l === 'en' && !s.versions.get(s.latest).en;
    notices.push(`<p class="notice" role="note">${t.newer(v.version, s.latest, url.spec(l, s), url.diff(l, s, v.version, s.latest), jaOnly)}</p>`);
  }
  if (l === 'en') notices.push(`<p class="notice" role="note">${t.translation(v.version, url.readable('ja', s, v.version))}</p>`);
  const body = `<article class="doc">
${notices.join('\n')}
${md.render(r.body.replace(/^- (?:Identifier|識別子): .*\n/m, ''), { lang: l }).replace('</h1>', `</h1>\n${metaBox(s, l, v)}`)}
</article>`;
  const alternates = [{ lang: 'ja', href: url.readable('ja', s, v.version) }];
  if (v.en) alternates.push({ lang: 'en', href: url.name(s, v.version) });
  const other = l === 'en' ? url.readable('ja', s, v.version) : v.en ? url.name(s, v.version) : null;
  write(path, shell({
    lang: l, htmlLang: r.data.language, title: `sukhi-${s.n}: ${r.title} · ${t.site}`, description: r.description, path,
    // the identifier page is canonical for the translation (/en/…); a Japanese page with no translation is the identifier page's text
    canonical: path === url.name(s, v.version) || (l === 'ja' && v.en) ? path : url.name(s, v.version),
    alternates, switchTo: other, body,
  }));
}

function landingPage(s, l, path) {
  const t = T[l];
  const latest = s.vs.at(-1);
  const r = rec(latest, l);
  const first = s.vs[0].version;
  const versions = [...s.vs].reverse().map((v) => {
    const x = rec(v, l);
    const prev = s.vs[s.vs.indexOf(v) - 1];
    const what = v.version === first ? t.firstVersion : wrap(v, l, esc(x.data.changes ?? v[ORIG].data.changes));
    const note = l === 'en' && !v.en ? ` <span class="badge muted">${t.jaOnly}</span>` : '';
    return `<li>
  <p class="ver-head"><strong>${t.versionN(v.version)}</strong>${x.status ? ` <span class="badge">${wrap(v, l, esc(x.status))}</span>` : ''}${note}</p>
  <p>${what}</p>
  <p class="links"><a href="${url.spec(l, s, v.version)}">${t.read(v.version)}</a>${prev ? ` · <a href="${url.diff(l, s, prev.version, v.version)}">${t.diffFrom(prev.version)}</a>` : ''}</p>
</li>`;
  }).join('\n');
  const impl = implementersOf(s);
  const table = impl.length
    ? `<div class="table-wrap"><table>
<thead><tr><th>${t.server}</th><th>${t.version}</th><th>${t.updated}</th></tr></thead>
<tbody>
${impl.map((i) => `<tr><td><a href="https://${esc(i.host)}">${esc(i.host)}</a></td><td>${i.versions.join(', ')}${i.versions.includes(s.latest) ? '' : ` <span class="badge muted">${t.older}</span>`}</td><td>${esc(i.updated ?? '')}</td></tr>`).join('\n')}
</tbody></table></div>`
    : `<p>${t.nobody}</p>`;
  const body = `<h1>sukhi-${s.n}: ${wrap(latest, l, esc(r.title))}</h1>
${chips(s.topics, l)}
<p class="purpose">${wrap(latest, l, md.renderInline(r.para, { lang: l }))}</p>
<p><a class="button" href="${url.spec(l, s)}">${t.read(s.latest)}</a></p>
<h2>${t.versions}</h2>
<ol class="versions">
${versions}
</ol>
<h2 id="implementers">${t.implementers}</h2>
${table}`;
  write(path, shell({
    lang: l, title: `sukhi-${s.n}: ${r.title} · ${t.site}`, description: r.description, path,
    canonical: l === 'en' ? url.landing('en', s) : path,
    alternates: [{ lang: 'en', href: url.landing('en', s) }, { lang: 'ja', href: url.landing('ja', s) }],
    switchTo: url.landing(l === 'ja' ? 'en' : 'ja', s), body,
  }));
}

function diffPage(s, a, b, l) {
  const t = T[l];
  const va = s.versions.get(a);
  const vb = s.versions.get(b);
  // the text of the language, if both versions have it; otherwise the original
  const lang = va[l] && vb[l] ? l : ORIG;
  // rows: { mark, html }. A removed line that is answered by an added line of the same place
  // gets its changed words marked (<del>, <ins>), so a small change in a paragraph can be found.
  const rows = [];
  const lines = (part) => part.value.replace(/\n$/, '').split('\n');
  const parts = diffLines(va[lang].body, vb[lang].body);
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    const next = parts[i + 1];
    if (part.removed && next?.added && lines(part).length === lines(next).length) {
      const gone = lines(part);
      const came = lines(next);
      const dels = [];
      const adds = [];
      gone.forEach((g, k) => {
        const words = diffWords(g, came[k]);
        dels.push({ mark: '−', html: words.filter((w) => !w.added).map((w) => (w.removed ? `<del>${esc(w.value)}</del>` : esc(w.value))).join('') });
        adds.push({ mark: '+', html: words.filter((w) => !w.removed).map((w) => (w.added ? `<ins>${esc(w.value)}</ins>` : esc(w.value))).join('') });
      });
      rows.push(...dels, ...adds);
      i++;
      continue;
    }
    const mark = part.added ? '+' : part.removed ? '−' : ' ';
    for (const line of lines(part)) rows.push({ mark, html: esc(line) });
  }
  // keep two lines around each change; fold the rest
  const keep = rows.map((r, i) => r.mark !== ' ' || rows.slice(Math.max(0, i - 2), i + 3).some((x) => x.mark !== ' '));
  let html = '';
  let folded = false;
  rows.forEach((r, i) => {
    if (!keep[i]) {
      if (!folded) html += '<span class="gap" aria-hidden="true">⋯</span>';
      folded = true;
      return;
    }
    folded = false;
    const cls = r.mark === '+' ? 'add' : r.mark === '−' ? 'del' : 'ctx';
    html += `<span class="l ${cls}"><span class="mark" aria-hidden="true">${r.mark}</span>${r.html}</span>`;
  });
  const summary = rec(vb, l).data.changes ?? vb[ORIG].data.changes;
  const body = `<h1><a href="${url.landing(l, s)}">sukhi-${s.n}</a>: ${esc(t.diffTitle(a, b))}</h1>
${a + 1 === b && summary ? `<p${vb[l] ? '' : ` lang="${ORIG}"`}>${esc(summary)}</p>` : ''}
<pre class="diff"${lang === l ? '' : ` lang="${lang}"`}><code>${html}</code></pre>`;
  const path = url.diff(l, s, a, b);
  write(path, shell({
    lang: l, title: `sukhi-${s.n}: ${t.diffTitle(a, b)} · ${t.site}`, path,
    canonical: l === 'en' ? url.diff('en', s, a, b) : path,
    alternates: [{ lang: 'en', href: url.diff('en', s, a, b) }, { lang: 'ja', href: url.diff('ja', s, a, b) }],
    switchTo: url.diff(l === 'ja' ? 'en' : 'ja', s, a, b), body,
  }));
}

function howto(l) {
  const t = T[l];
  const file = l === 'ja' ? 'how-to-read.md' : 'how-to-read.en.md';
  const { body } = parseFront(readFileSync(join(specDir, file), 'utf8'));
  write(url.howto(l), shell({
    lang: l, title: `${t.howto} · ${t.site}`, path: url.howto(l),
    alternates: [{ lang: 'en', href: url.howto('en') }, { lang: 'ja', href: url.howto('ja') }],
    switchTo: url.howto(l === 'ja' ? 'en' : 'ja'),
    body: `<article class="doc">\n${md.render(body, { lang: l })}</article>`,
  }));
}

// ---- go --------------------------------------------------------------------
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(join(root, 'site/style.css'), join(out, 'style.css'));

for (const l of ['en', 'ja']) {
  indexPage(l);
  howto(l);
  for (const topic of allTopics) topicPage(topic, l);
}
for (const s of sorted) {
  landingPage(s, 'en', url.landing('en', s));
  landingPage(s, 'en', `/en/sukhi-${s.n}-${s.slug}/`);
  landingPage(s, 'ja', url.landing('ja', s));
  for (const v of s.vs) {
    specPage(s, v, v.en ? 'en' : 'ja', url.name(s, v.version));
    specPage(s, v, 'ja', url.readable('ja', s, v.version));
    if (v.en) specPage(s, v, 'en', url.readable('en', s, v.version));
  }
  for (const a of s.vs) {
    for (const b of s.vs) {
      if (a.version < b.version) for (const l of ['en', 'ja']) diffPage(s, a.version, b.version, l);
    }
  }
}
write('404.html', shell({
  lang: 'en', title: `404 · ${T.en.site}`, path: '/404.html',
  body: `<h1>404</h1><p>${T.en.notFound} / ${T.ja.notFound}</p><p><a href="/">${T.en.home}</a> · <a href="/ja/">${T.ja.home}</a></p>`,
}));

const missing = allTopics.filter((t) => !topicNames[t]);
if (missing.length) console.warn(`topics without a name in site/topics.json: ${missing.join(', ')}`);
console.log(`built ${sorted.length} specifications (${sorted.reduce((n, s) => n + s.vs.length, 0)} versions), ${allTopics.length} topics -> dist/`);
