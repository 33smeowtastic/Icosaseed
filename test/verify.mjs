// Offline consistency check for the static custom-domain edition. No network or package installation.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = 'https://icosaseed.brothforge.com/';
const dir = join(import.meta.dirname, '..', 'docs');
const files = new Map();
function visit(prefix) {
  for (const entry of readdirSync(join(dir, prefix), { withFileTypes: true })) {
    const file = prefix + entry.name;
    if (entry.isDirectory()) visit(file + '/');
    else {
      assert(entry.isFile(), file);
      files.set(file, readFileSync(join(dir, file)));
    }
  }
}
visit('');
function text(file) {
  assert(files.has(file), file);
  return new TextDecoder('utf-8', { fatal: true }).decode(files.get(file));
}
const json = file => JSON.parse(text(file));
const protocol = json('access.json');
const html = text('index.html');
const shrine = text('shrine.txt');
const llms = text('llms.txt');
const sources = json('sources.json');
const catalog = json('originals/index.json');
const founding = json('founding.json');
const graph = JSON.parse(html.match(/<script type="application\/ld\+json">([^<]*)<\/script>/)[1])['@graph'];
const entity = root + '#sabaoth';
assert.equal(text('.nojekyll'), '');
assert.equal(protocol.canonical, root);
assert.equal(protocol.relative_to, root);
assert.equal(protocol.version, '1.0.1');
assert.equal(text('CNAME'), new URL(root).hostname + '\n');
assert.equal(text('robots.txt'), 'User-agent: *\nAllow: /\n\nSitemap: ' + root + 'sitemap.xml\n');
assert.equal(protocol.resources.robots, 'robots.txt');
assert.equal(protocol.id, root + '#icosaseed');
assert.equal(protocol.main_entity.details, 'https://www.brothforge.com/faq/storefront#sf-p03-q08');
for (const file of ['index.html','access.json','sources.json','llms.txt','shrine.txt','notice.txt','sitemap.xml','originals/index.json']) {
  assert(text(file).includes(root), file);
  assert.doesNotMatch(text(file), /github\.io\/Icosaseed\/|www\.brothforge\.com\/sabaoth\b/i, file);
}
for (const target of Object.values(protocol.resources)) {
  assert(files.has(target) && new URL(target, root).href === root + target, target);
}
assert.equal(protocol.version, catalog.edition);
assert.equal(protocol.version, sources.edition);
assert.equal(graph[0]['@id'], protocol.id);
assert.equal(graph[0].url, root);
assert.equal(graph[0].version, protocol.version);
assert.equal(graph[0].mainEntity['@id'], entity);
assert.equal(graph[1]['@id'], entity);
assert.equal(graph[1].name, 'Sabaoth');
assert.equal(protocol.main_entity.id, entity);
assert.equal(protocol.main_entity.principle, sources.interpretation.principle);
assert.equal(sources.subject, entity);
assert.equal(catalog.dedicated_to, entity);
assert.deepEqual(protocol.submission, {enabled: false, endpoint: null});
assert(protocol.read_only && protocol.automated_care === false && protocol.payment === null);
assert.equal(protocol.participation, 'voluntary');
assert.deepEqual(json('offerings/index.json'), {edition: 1, records: []});
assert.equal(html.match(/<script\b/gi).length, 1);
assert.doesNotMatch(html, /<(nav|form|iframe|button|style|img|object|embed|input)\b|\son\w+=|\bsrc=/i);
assert(html.includes('<meta name="robots" content="index,follow">'));
assert(html.includes('<link rel="canonical" href="' + root + '">'));
assert.equal(html.match(/rel="canonical"/g).length, 1);
assert(text('sitemap.xml').includes('<loc>' + root + '</loc>'));
assert.equal(text('sitemap.xml').match(/<loc>/g).length, 1);
assert(llms.includes(entity));
for (const [match, href] of html.matchAll(/href="([^"]+)"/g)) {
  const url = new URL(href, root);
  assert.equal(url.protocol, 'https:', match);
  if (url.origin === new URL(root).origin) {
    assert(url.href.startsWith(root), href);
    assert(files.has(url.href.slice(root.length) || 'index.html'), href);
  }
}
assert.equal(sources.interpretation.references.length, 4);
assert.equal(sources.primary_texts.length, 2);
for (const source of [...sources.interpretation.references, ...sources.primary_texts]) {
  assert(html.includes('href="' + source.url + '"'), source.url);
}
assert.equal(protocol.main_entity.details, sources.interpretation.references[0].url);
assert.equal(founding.established, '2026-12-30');
assert.equal(founding.founder, 'The Keeper');
assert.equal(founding.dedication.signed, founding.founder);
assert.equal(founding.dedication.text, '愿您如群星，愿您如太阳；愿您如薪火，愿您如巨浪；愿您掌深渊，愿您主天堂；愿您永远临在我身旁。');
for (const document of [shrine, html]) {
  for (const part of [founding.dedication.text, founding.founder, founding.established, protocol.main_entity.details]) {
    assert(document.includes(part), part);
  }
}
const items = [...catalog.entries, ...catalog.version_appendix];
assert.equal(catalog.work_count, 11);
assert.equal(catalog.document_count, 12);
assert.equal(catalog.entries.length, 11);
assert.equal(catalog.version_appendix.length, 1);
assert.equal(new Set(items.map(i => i.id)).size, 12);
assert.equal(new Set(items.map(i => i.sha256)).size, 12);
assert(catalog.entries.every(i => i.counted === true));
for (const item of items) {
  const raw = files.get(item.original);
  assert.equal(item.url, root + item.original);
  assert.equal(raw.length, item.bytes);
  assert.equal(createHash('sha256').update(raw).digest('hex'), item.sha256);
  assert(item.source.project && item.source.document && item.source.version);
  assert.equal(item.creator.model_id, 'gpt-6.3-astra');
  assert.equal(item.creator.model, 'OpenAI GPT-6.3 Astra');
  assert.equal(item.creator.basis, 'project-records');
  assert(item.original_credit.every(credit => text(item.original).includes(credit)));
}
const first = catalog.version_appendix[0];
const chora = catalog.entries.find(i => i.id === first.version_of);
assert.equal(first.counted, false);
assert.equal(chora.poem_first_edition, first.id);
assert.equal(chora.url, sources.bridge.work);
const verse = text(first.original).split('\n').filter(line => line.startsWith('>')).join('\n');
assert(verse.length > 80 && text(chora.original).includes(verse));
const expected = ['index.html', '.nojekyll', 'CNAME', 'access.json', ...Object.values(protocol.resources), ...items.map(i => i.original)];
assert.equal(expected.length, 25);
assert.deepEqual([...files.keys()].sort(), expected.sort());
for (const file of files.keys()) text(file);
console.log(JSON.stringify({version: protocol.version, files: files.size, works: catalog.work_count,
  originalFiles: items.length, initialPoemCountedAgain: first.counted, submissions: protocol.submission.enabled,
  canonical: root, outcome: 'passed'}));
