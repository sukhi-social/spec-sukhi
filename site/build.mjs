// Builds spec.sukhi.social into dist/ from specs/*.md. No script runs in the pages.
//
//   /                                   index (English)        /ja/             index (Japanese)
//   /sukhi-<n>/<version>/               the identifier         (English text; this is the name)
//   /<lang>/sukhi-<n>-<slug>/<version>/ the readable URL
//   /topics/<topic>/                    one topic              /ja/topics/<topic>/
//   /how-to-read/                       terms, MUST/SHOULD/MAY /ja/how-to-read/

import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync, cpSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import MarkdownIt from 'markdown-it';
import anchor from 'markdown-it-anchor';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'dist');
const ORIGIN = 'https://spec.sukhi.social';
const topicNames = JSON.parse(readFileSync(join(root, 'site/topics.json'), 'utf8'));

const T = {
  en: {
    site: 'sukhi specifications', lang: 'English', other: '日本語',
    intro: 'Specifications for what a server does on the wire, where no listed standard says it.',
    howto: 'How to read', topics: 'Topics', allTopics: 'All specifications', draft: 'Draft',
    id: 'Identifier', status: 'Status', authors: 'Authors', translators: 'Translators',
    assisted: 'Assisted by', licence: 'Licence', skip: 'Skip to the text', version: 'Version',
    translation: (v, href) => `This is a translation. The normative text is the <a href="${href}">English text</a> (version ${v}).`,
    footer: 'The text is licensed under', source: 'Source on GitHub', notFound: 'This page does not exist.', home: 'Back to the list',
    specsOn: (t) => `Specifications on “${t}”`,
  },
  ja: {
    site: 'sukhi の仕様', lang: '日本語', other: 'English',
    intro: '標準にまだ書かれていない、サーバがネットの上でしていることを書いた仕様です。',
    howto: '読み方', topics: '題材', allTopics: '仕様の一覧', draft: '草案',
    id: '識別子', status: '状態', authors: '書いた人', translators: '訳した人',
    assisted: '手伝ったAI', licence: 'ライセンス', skip: '本文へ', version: '版',
    translation: (v, href) => `これは翻訳です。規範は<a href="${href}">英語の本文</a>(版 ${v})です。`,
    footer: '文章のライセンス:', source: 'GitHub のソース', notFound: 'このページは、ありません。', home: '一覧にもどる',
    specsOn: (t) => `「${t}」の仕様`,
  },
};

const LICENCES = {
  'CC-BY-4.0': ['CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'],
};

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
const specs = new Map(); // n -> { n, slug, version, topics, en, ja }
const specDir = join(root, 'specs');
for (const file of readdirSync(specDir).sort()) {
  const m = file.match(/^sukhi-(\d+)-([a-z0-9-]+?)(\.ja)?\.md$/);
  if (!m) continue;
  const n = Number(m[1]);
  const lang = m[3] ? 'ja' : 'en';
  const { data, body } = parseFront(readFileSync(join(specDir, file), 'utf8'));
  if (data.id !== `sukhi-${n}`) throw new Error(`${file}: front matter id must be sukhi-${n}`);
  const title = (body.match(/^# (.+)$/m)?.[1] ?? '').replace(/^sukhi-\d+:\s*/, '');
  const status = body.match(/^- (?:Status|状態): ([^.。]+)/m)?.[1]?.trim() ?? '';
  const para = body.match(/^## (?:In one paragraph|一言で)\s*\n+([\s\S]*?)(?:\n\s*\n|$)/m)?.[1] ?? '';
  const description = para.replace(/\*\*|`/g, '').replace(/\s+/g, ' ').trim();
  const s = specs.get(n) ?? { n, slug: m[2], version: Number(data.version ?? 1) };
  s[lang] = { data, body, title, status, description, file };
  specs.set(n, s);
}
for (const s of specs.values()) {
  if (!s.en) throw new Error(`sukhi-${s.n}: no English file (the normative text)`);
  s.topics = (s.en.data.topics ?? '').split(',').map((t) => t.trim()).filter(Boolean);
}
const sorted = [...specs.values()].sort((a, b) => a.n - b.n);
const allTopics = [...new Set(sorted.flatMap((s) => s.topics))].sort();

// ---- URLs ------------------------------------------------------------------
const prefix = (lang) => (lang === 'ja' ? '/ja' : '');
const url = {
  index: (l) => (l === 'ja' ? '/ja/' : '/'),
  name: (s) => `/sukhi-${s.n}/${s.version}/`,
  readable: (l, s) => `/${l}/sukhi-${s.n}-${s.slug}/${s.version}/`,
  topic: (l, t) => `${prefix(l)}/topics/${t}/`,
  howto: (l) => `${prefix(l)}/how-to-read/`,
  // where a reader of `lang` should land on a spec
  spec: (l, s) => (l === 'ja' && s.ja ? url.readable('ja', s) : url.name(s)),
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
      if ((m = href.match(/^(?:\.\/)?how-to-read(\.ja)?\.md(#.*)?$/))) {
        tok.attrSet('href', url.howto(m[1] ? 'ja' : 'en') + (m[2] ?? ''));
        // a link whose visible text is the file name gets a name a reader can use
        const label = blk.children[blk.children.indexOf(tok) + 1];
        if (label?.type === 'text' && /^how-to-read(\.ja)?\.md$/.test(label.content)) {
          label.content = m[1] && lang !== 'ja' ? '日本語' : T[lang].howto;
        }
      } else if ((m = href.match(/^(?:\.\/)?sukhi-(\d+)-[a-z0-9-]+?(\.ja)?\.md(#.*)?$/))) {
        const s = specs.get(Number(m[1]));
        if (s) tok.attrSet('href', url.spec(m[2] ? 'ja' : lang, s) + (m[3] ?? ''));
      }
    }
  }
});

// ---- page shell ------------------------------------------------------------
function chips(topics, l) {
  if (!topics.length) return '';
  return `<ul class="chips">${topics.map((t) => `<li><a href="${url.topic(l, t)}">${esc(topicLabel(t, l))}</a></li>`).join('')}</ul>`;
}

function shell({ lang, title, description, path, canonical, alternates = [], switchTo, body }) {
  const t = T[lang];
  const alts = alternates.map((a) => `<link rel="alternate" hreflang="${a.lang}" href="${ORIGIN}${a.href}">`).join('\n');
  const sw = switchTo ? `<a class="switch" href="${switchTo}" hreflang="${lang === 'ja' ? 'en' : 'ja'}" lang="${lang === 'ja' ? 'en' : 'ja'}">${t.other}</a>` : '';
  return `<!doctype html>
<html lang="${lang}">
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
  <p>${t.footer} <a href="${LICENCES['CC-BY-4.0'][1]}">CC BY 4.0</a>. <a href="https://github.com/sukhi-social/spec-sukhi">${t.source}</a></p>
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
  const v = s[l] ?? s.en;
  return `<li class="spec">
  <a class="spec-id" href="${url.spec(l, s)}">sukhi-${s.n}</a>
  <div>
    <a class="spec-title" href="${url.spec(l, s)}">${esc(v.title)}</a>
    <p>${esc(v.description)}</p>
    <p class="row-meta">${v.status ? `<span class="badge">${esc(v.status)}</span>` : ''}${chips(s.topics, l)}</p>
  </div>
</li>`;
}

function indexPage(l) {
  const t = T[l];
  const body = `<h1>${esc(t.site)}</h1>
<p class="lead">${esc(t.intro)}</p>
<nav aria-label="${t.topics}" class="topics"><h2>${t.topics}</h2>${chips(allTopics, l)}</nav>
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
  const body = `<p class="crumb"><a href="${url.index(l)}">← ${t.allTopics}</a></p>
<h1>${esc(t.specsOn(label))}</h1>
<ol class="specs">
${list.map((s) => specRow(s, l)).join('\n')}
</ol>`;
  write(url.topic(l, topic), shell({
    lang: l, title: `${t.specsOn(label)} · ${t.site}`, path: url.topic(l, topic),
    alternates: [{ lang: 'en', href: url.topic('en', topic) }, { lang: 'ja', href: url.topic('ja', topic) }],
    switchTo: url.topic(l === 'ja' ? 'en' : 'ja', topic), body,
  }));
}

function metaBox(s, l, v) {
  const t = T[l];
  const d = v.data;
  const rows = [];
  rows.push(`<dt>${t.id}</dt><dd><code>${ORIGIN}${url.name(s).replace(/\/$/, '')}</code></dd>`);
  if (v.status) rows.push(`<dt>${t.status}</dt><dd>${esc(v.status)}</dd>`);
  if (d.authors) rows.push(`<dt>${t.authors}</dt><dd>${esc(d.authors)}</dd>`);
  if (d.translators) rows.push(`<dt>${t.translators}</dt><dd>${esc(d.translators)}</dd>`);
  if (d['assisted-by']) rows.push(`<dt>${t.assisted}</dt><dd>${esc(d['assisted-by'])}</dd>`);
  if (s.topics.length) rows.push(`<dt>${t.topics}</dt><dd>${chips(s.topics, l)}</dd>`);
  const lic = LICENCES[d.license];
  if (lic) rows.push(`<dt>${t.licence}</dt><dd><a href="${lic[1]}">${lic[0]}</a></dd>`);
  return `<aside class="meta" aria-label="${t.id}"><dl>${rows.join('')}</dl></aside>`;
}

function specPage(s, l, path) {
  const v = s[l];
  const t = T[l];
  const note = l === 'ja'
    ? `<p class="notice" role="note">${t.translation(s.en.data.version ?? s.version, url.name(s))}</p>` : '';
  const body = `<p class="crumb"><a href="${url.index(l)}">← ${t.allTopics}</a></p>
<article class="doc">
${note}
${md.render(v.body.replace(/^- (?:Identifier|識別子): .*\n/m, ''), { lang: l }).replace('</h1>', `</h1>\n${metaBox(s, l, v)}`)}
</article>`;
  const alternates = [{ lang: 'en', href: url.name(s) }];
  if (s.ja) alternates.push({ lang: 'ja', href: url.readable('ja', s) });
  const other = l === 'ja' ? url.name(s) : s.ja ? url.readable('ja', s) : null;
  write(path, shell({
    lang: l, title: `sukhi-${s.n}: ${v.title} · ${t.site}`, description: v.description, path,
    // the English readable page and the identifier page are one text; the identifier is canonical
    canonical: l === 'en' ? url.name(s) : path,
    alternates, switchTo: other, body,
  }));
}

function howto(l) {
  const t = T[l];
  const file = l === 'ja' ? 'how-to-read.ja.md' : 'how-to-read.md';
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
  specPage(s, 'en', url.name(s));
  specPage(s, 'en', url.readable('en', s));
  if (s.ja) specPage(s, 'ja', url.readable('ja', s));
}
write('404.html', shell({
  lang: 'en', title: `404 · ${T.en.site}`, path: '/404.html',
  body: `<h1>404</h1><p>${T.en.notFound} / ${T.ja.notFound}</p><p><a href="/">${T.en.home}</a> · <a href="/ja/">${T.ja.home}</a></p>`,
}));

const missing = allTopics.filter((t) => !topicNames[t]);
if (missing.length) console.warn(`topics without a name in site/topics.json: ${missing.join(', ')}`);
console.log(`built ${sorted.length} specifications, ${allTopics.length} topics -> dist/`);
