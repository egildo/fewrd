// What the reference promises, on random confs and texts. The generator is seeded (mulberry32),
// so every run is the same, and a failure names its seed: `SEED=366 RUNS=1 node --test test/properties.test.ts` replays it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chart, compile, dom, find, gist, type Conf, type Node, type Resolve } from '../src/index.ts';
import { invariants } from './tree.ts';
import { itPa } from '../confs/it-pa.ts';
import { common } from '../confs/common.ts';
import itPaCases from '../cases/it-pa.json' with { type: 'json' };
import commonCases from '../cases/common.json' with { type: 'json' };

const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
type Rand = () => number;
const int = (r: Rand, n: number) => Math.floor(r() * n);
const pick = <T>(r: Rand, xs: readonly T[]): T => xs[int(r, xs.length)]!;

const PIECES = ['a', 'b', 'ab', '1', '12', '#', ' ', ' ', '  ', '-', ' - ', ' – ', ',', ', ', ':', '(', ')', '(a)', '“', '’', 'é', '\u00a0', '\t', '😀', 'ﬁ', '…', '½', 'Ａ', 'e\u0301', '´', '葛\u{E0100}', '\ud83d', '\ude00'];
const RESOLVERS: Record<string, Resolve> = {
  id: (r) => r.value,
  up: (r) => r.value.toUpperCase(),
  roles: (r) => JSON.stringify(r),
  odd: (r) => (r.value.length % 4 === 3 ? null : `${r.x ?? ''}<${r.value}>`),
  x: (r) => r.x ?? r.y ?? null,
};
const text = (r: Rand) => Array.from({ length: int(r, 12) }, () => pick(r, PIECES)).join('');

const ROOTS = ['/[a-z]+/u', '/\\d+/u', '/#\\d*/u', '/a|ab/u', '/a b?/u', '/[ab1]/u', '/\\(.*?\\)/su', '/(?:\\s|[,:](?=\\s|$)|(?<=^|\\s)-(?=\\s|$))+/u', '/ /u', '/[ -]+/u', '/f?i/u'];
const FATES = ['separator', 'connector', 'bracket', undefined, undefined, undefined];
function conf(r: Rand): { data: { version: string; tags: Record<string, object> }; conf: Conf<RegExp, Resolve> } {
  const roots = Array.from({ length: 2 + int(r, 3) }, (_, i) => `r${i}`);
  const composed = Array.from({ length: int(r, 3) }, (_, i) => `c${i}`);
  const names = [...roots, ...composed];
  const tags: Record<string, object> = {};
  const extra = () => {
    const fate = pick(r, FATES);
    return { ...(fate && { fate }), ...(r() < 0.15 && { weak: true }), ...(r() < 0.4 && { resolve: pick(r, Object.keys(RESOLVERS)) }) };
  };
  for (const c of composed) {
    tags[c] = { ...extra(), search: Array.from({ length: 1 + int(r, 2) }, () => {
      if (r() < 0.25) return { from: pick(r, names) };
      const n = 1 + int(r, 3);
      let open = false; // a regex atom no taken atom has pinned yet: a second one would not compile
      const atoms = Array.from({ length: n }, (_, i) => {
        const useRx = !open && r() < 0.2;
        const optional = i < n - 1 && r() < 0.4;
        open = useRx || (open && optional);
        return { ...(useRx ? { rx: pick(r, ['/ ?/u', '/[ -]*/u', '/.+/u']) } : { tag: r() < 0.1 ? '$' : pick(r, names) }), ...(optional && { optional }), ...(r() < 0.4 && { as: pick(r, ['x', 'y']) }) };
      });
      return { from: pick(r, names), [r() < 0.5 ? 'back' : 'forward']: atoms };
    }) };
  }
  for (const n of roots) tags[n] = { ...extra(), rx: pick(r, ROOTS) };
  const data = { version: 'p@1', tags };
  const c = compile(data, { resolvers: RESOLVERS });
  assert.deepEqual(c.errors, []);
  return { data, conf: c.conf };
}

const RUNS = Number(process.env.RUNS ?? 1500);
const FIRST = Number(process.env.SEED ?? 1);
/** Each run gets its own seed, so a failure replays alone. */
const property = (name: string, body: (r: Rand) => void) =>
  test(`property: ${name}`, () => {
    assert.ok(FIRST + RUNS > FIRST, 'SEED and RUNS are numbers, and RUNS is at least 1');
    const fails: string[] = [];
    for (let seed = FIRST; seed < FIRST + RUNS; seed++) {
      try { body(rng(seed)); } catch (e) { fails.push(`seed ${seed}: ${e instanceof Error ? e.message.slice(0, 600) : e}`); }
    }
    assert.equal(fails.length, 0, `${fails.length} of ${RUNS}\n${fails.slice(0, 3).join('\n')}`);
  });

const real = [...itPaCases, ...commonCases];
const sample = (r: Rand) => {
  if (r() < 0.8) return { ...conf(r), text: text(r) };
  const c = pick(r, real); // a real text, cut anywhere and glued to noise
  const from = int(r, c.text.length);
  return { conf: c.conf === 'it-pa' ? itPa : common, text: c.text.slice(from, from + int(r, 80)) + text(r) };
};
const folds = (r: Rand, c: Conf<RegExp, Resolve>) => {
  const on = new Set(Object.keys(c.tags).filter(() => r() < 0.4));
  return (n: Node) => on.has(n.tag);
};
const isSubsequence = (small: string, big: string) => {
  let i = 0;
  for (const ch of big) if (small.startsWith(ch, i)) i += ch.length;
  return i === small.length;
};

property('dom reads every chart find makes, and the tree partitions the text', (r) => {
  const s = sample(r);
  invariants(dom(s.text, find(s.text, s.conf), s.conf), s.text);
});
property('folding nothing gives the text back; folding only ever takes pieces out', (r) => {
  const s = sample(r);
  const doc = dom(s.text, find(s.text, s.conf), s.conf);
  assert.equal(gist(doc, () => false), s.text);
  assert.ok(isSubsequence(gist(doc, folds(r, s.conf)), s.text));
});
property('chart and tree survive JSON', (r) => {
  const s = sample(r);
  const chart = find(s.text, s.conf);
  const back = Chart.from(JSON.parse(JSON.stringify(chart)));
  const doc = dom(s.text, chart, s.conf);
  assert.deepEqual(back.toJSON(), chart.toJSON());
  assert.deepEqual(dom(s.text, back, s.conf), doc);
  const fold = folds(r, s.conf);
  assert.equal(gist(JSON.parse(JSON.stringify(doc)), fold), gist(doc, fold));
});
property('metamorphic: the order of the tags does not change the chart', (r) => {
  const s = sample(r);
  const tags = Object.fromEntries(Object.entries(s.conf.tags).map((e) => ({ e, at: r() })).sort((a, b) => a.at - b.at).map(({ e }) => e));
  assert.equal(JSON.stringify(find(s.text, { ...s.conf, tags })), JSON.stringify(find(s.text, s.conf)));
});
property('metamorphic: a tag nobody names changes no other tag’s rows', (r) => {
  const s = sample(r);
  const plus = { ...s.conf, tags: { zz: { rx: /[a-z]+|\d/u }, ...s.conf.tags } };
  const { zz: _, ...rest } = find(s.text, plus).toJSON();
  assert.deepEqual(rest, find(s.text, s.conf).toJSON());
});
property('metamorphic: any dash for a dash, any quote for a quote, the same chart', (r) => {
  const s = sample(r);
  const swapped = s.text.replace(/[-–]/g, () => pick(r, ['-', '–', '—'])).replace(/[“”"]/g, () => pick(r, ['"', '“', '”'])).replace(/[ \u00a0\t]/g, () => pick(r, [' ', '\u00a0', '\t']));
  assert.deepEqual(find(swapped, s.conf).toJSON(), find(s.text, s.conf).toJSON());
});
