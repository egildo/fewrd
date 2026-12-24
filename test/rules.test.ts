import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compile, dom, find, gist, type Node, type Resolve } from '../src/index.ts';

/**
 * The examples of the reference, run. The conf fragments on a page are shorthand, so each is
 * written out here; the text and the result are not: this file works the result out,
 * and the page must show it, spacing and the remark in brackets aside.
 */

const page = (name: string) => readFileSync(new URL(`../docs/reference/${name}.md`, import.meta.url), 'utf8');
const flat = (s: string) => s.replace(/\s+/g, ' ');
const finding = flat(page('finding'));
const tree = flat(page('tree'));

type Tags = Record<string, unknown>;
const make = (tags: Tags, resolvers?: Record<string, Resolve>) => {
  const { conf, errors } = compile({ version: 'x', tags }, { resolvers });
  assert.deepEqual(errors, []);
  return conf;
};

/** `tag (a,b) (c,d)  tag (e,f)`, for the tags the example shows. */
function rows(text: string, shown: string[], tags: Tags, resolvers?: Record<string, Resolve>) {
  test(`rules of finding: ${shown} on ${JSON.stringify(text)}`, () => {
    const chart = find(text, make(tags, resolvers));
    const got = shown.map((t) => [t, ...chart.spans(t).map(([a, b]) => `(${a},${b})`)].join(' ')).join(' ');
    assert.ok(finding.includes(`on "${text}" → ${got}`), `finding.md does not show: on "${text}" → ${got}`);
  });
}

function nodes(text: string, tags: Tags) {
  test(`rules of the tree: ${Object.keys(tags)[0]} on ${JSON.stringify(text)}`, () => {
    const conf = make(tags);
    const show = (n: Node): string =>
      n.tag === 'text' ? `text ${JSON.stringify(text.slice(n.start, n.end))}`
      : `${n.tag} (${n.start},${n.end})${n.also ? ` also=${n.also}` : ''}` +
        Object.entries(n.attrs).map(([k, v]) => ` ${k}=${typeof v === 'string' ? JSON.stringify(v) : `${v.tag}(${v.start},${v.end})`}`).join('') +
        (n.children.length ? ` › ${n.children.map(show).join(', ')}` : '');
    const got = dom(text, find(text, conf), conf).children.map(show).join(', ');
    assert.ok(tree.includes(`on "${text}" → ${got}`), `tree.md does not show: on "${text}" → ${got}`);
  });
}

const n = { rx: '/\\d+/u' };
const w = { rx: '/[a-z]+/u' };
const sp = { rx: '/ /u' };
const num = { rx: '/#\\d+/u' };
const lbl = { rx: '/ref/u' };
const opt = { tag: 'sp', optional: true };
const euro: Resolve = (p) => (p.cur === '€' ? p.value : null);

rows('12 345 x9', ['n'], { n });
rows('a - b', ['sep'], { sep: { rx: '/[ -]+/u' } });
rows('ab½', ['n'], { n });
rows('€ 5 and €7', ['price'], { n, sp, cur: { rx: '/€/u' }, price: { search: [{ from: 'n', back: [opt, { tag: 'cur' }] }] } });
rows('ref #1 #2', ['ref'], { num, sp, lbl, ref: { search: [{ from: 'num', back: [opt, { tag: 'lbl' }] }, { from: 'num' }] } });
rows('Ann said: see you', ['quote'], { said: { rx: '/said:/u' }, quote: { search: [{ from: 'said', forward: [{ rx: '/.+/u', as: 'body' }, { tag: '$' }] }] } });
rows('ref #1 ref#2', ['ref'], { num, sp, lbl, ref: { search: [{ from: 'num', back: [opt, { tag: 'lbl' }] }] } });
const runs = { n, sp, cur: { rx: '/[€$]/u' }, run: { search: [{ from: 'n', forward: [{ tag: 'sp' }, { same: 'cur' }, { tag: 'n' }] }] } };
rows('€5 €6 $7', ['run'], runs);
rows('5 6 €7', ['run'], runs);
rows('€5 $6', ['price'], { n, cur: { rx: '/[€$]/u' }, price: { resolve: 'euro', search: [{ from: 'n', back: [{ tag: 'cur', as: 'cur' }] }] } }, { euro });
rows('1 2 3', ['list'], { n, sp, list: { search: [{ from: 'n', forward: [{ tag: 'sp' }, { tag: 'n' }] }, { from: 'list', forward: [{ tag: 'sp' }, { tag: 'n' }] }] } });
rows('a b c A123', ['ab', 'bc', 'code', 'ref'], { ab: { rx: '/a b/u' }, bc: { rx: '/b c/u' }, code: { rx: '/[A-Z]\\d{3}/u' }, ref: { rx: '/[A-Z]\\d+/u' } });

nodes('a b c d', { ab: { rx: '/a b/u' }, bcd: { rx: '/b c d/u' } });
nodes('a b c', { ab: { rx: '/a b/u' }, bc: { rx: '/b c/u' } });
nodes('a b c d e', { cde: { rx: '/c d e/u', weak: true }, bc: { rx: '/b c/u' } });
nodes("'b c' de", { q: { rx: "/'[^']*'/u", opaque: true }, cde: { rx: "/c' de/u" } });
nodes('h:a/12 34', { url: { rx: '/h:\\S+/u', opaque: true }, num: { rx: '/\\d+/u' } });
nodes('1.5', { num: { rx: '/\\d+(?:\\.\\d+)?/u' }, digit: { rx: '/\\d/u' } });
nodes('1.5', { ver: { rx: '/\\d+\\.\\d+/u' }, num: { rx: '/\\d+(?:\\.\\d+)?/u' } });
nodes('A123', { code: { rx: '/[A-Z]\\d{3}/u' }, ref: { rx: '/[A-Z]\\d+/u' } });
nodes('a b c', { list: { search: [{ from: 'w', forward: [{ tag: 'sp' }, { tag: 'w' }] }, { from: 'list', forward: [{ tag: 'sp' }, { tag: 'w', as: 'last' }] }] }, w, sp });
nodes('€ 5', { price: { search: [{ from: 'n', back: [{ rx: '/€ ?/u', as: 'currency' }] }] }, n });

test('rules of the fold: every example on the page', () => {
  const md = page('fold');
  const conf = make(JSON.parse(/```json\n([\s\S]*?)```/.exec(md)![1]).tags);
  const examples = [...md.matchAll(/"([^"]*)"\s+fold (\w+)\s+→\s+"([^"]*)"/g)];
  assert.equal(examples.length, (md.match(/→/g) ?? []).length, 'an example the pattern does not read');
  for (const [, text, tag, shown] of examples) assert.equal(gist(dom(text, find(text, conf), conf), (x) => x.tag === tag), shown, `${text}, fold ${tag}`);
});
