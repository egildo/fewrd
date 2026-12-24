// What the reference promises, on random confs and texts. The generator is seeded (mulberry32),
// so every run is the same, and a failure names its seed: `SEED=366 RUNS=1 node --test test/properties.test.ts` replays it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chart, compile, dom, find, gist, why, type Conf, type Node, type Resolve, type Row } from '../src/index.ts';
import { normalise } from '../src/normalise.ts';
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
/** Pieces most root patterns match, so that rows meet, nest and repeat. */
const PLAIN = ['a ', 'b ', 'ab', '1', '#', '#1', ' ', '-', '(a)', '(b #1)'];
const text = (r: Rand) => {
  const pieces = r() < 0.5 ? PLAIN : PIECES;
  return Array.from({ length: int(r, 12) }, () => pick(r, pieces)).join('');
};

const ROOTS = ['/[a-z]+/u', '/\\d+/u', '/#\\d*/u', '/a|ab/u', '/a b?/u', '/[ab1]/u', '/\\(.*?\\)/su', '/(?:\\s|[,:](?=\\s|$)|(?<=^|\\s)-(?=\\s|$))+/u', '/ /u', '/[ -]+/u', '/f?i/u'];
const FATES = ['separator', 'connector', 'bracket', undefined, undefined, undefined];
function conf(r: Rand): { data: { version: string; tags: Record<string, object> }; conf: Conf<RegExp, Resolve> } {
  const roots = Array.from({ length: 2 + int(r, 3) }, (_, i) => `r${i}`);
  const composed = Array.from({ length: int(r, 3) }, (_, i) => `c${i}`);
  const names = [...roots, ...composed];
  const tags: Record<string, object> = {};
  const extra = () => {
    const fate = pick(r, FATES);
    return { ...(fate && { fate }), ...(r() < 0.15 && { weak: true }), ...(r() < 0.3 && { opaque: true }), ...(r() < 0.4 && { resolve: pick(r, Object.keys(RESOLVERS)) }) };
  };
  for (const c of composed) {
    tags[c] = { ...extra(), search: Array.from({ length: 1 + int(r, 2) }, () => {
      if (r() < 0.25) return { from: pick(r, names) };
      const n = 1 + int(r, 3);
      const forward = r() < 0.5;
      let open = false; // a regex atom no taken atom has pinned yet: a second one would not compile
      const atoms = Array.from({ length: n }, (_, i): object => {
        if (forward && !open && r() < 0.3) return { same: pick(r, roots) };
        const useRx = !open && r() < 0.2;
        const optional = i < n - 1 && r() < 0.4;
        open = useRx || (open && optional);
        return { ...(useRx ? { rx: pick(r, ['/ ?/u', '/[ -]*/u', '/.+/u']) } : { tag: r() < 0.1 ? '$' : pick(r, names) }), ...(optional && { optional }), ...(r() < 0.4 && { as: pick(r, ['x', 'y']) }) };
      });
      return { from: pick(r, names), [forward ? 'forward' : 'back']: atoms };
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
  for (let k = 0; k < big.length; k++) if (i < small.length && small[i] === big[k]) i++; // by code unit: a text may hold half a pair before a whole one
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

/**
 * The rules of finding read literally, with no index and nothing remembered: every search from
 * every row, over every row, until a round adds none. Matches on the copy; `find` must agree.
 */
function naive(text: string, conf: Conf<RegExp, Resolve>): string[] {
  const { text: s, at } = normalise(text);
  const m = s.length;
  const sound = (i: number) => at[i] !== at[i - 1];
  const key = ([tag, [a, b]]: Row) => `${tag} ${a} ${b}`;
  const span = (a: number, b: number) => s.slice(a, b);
  const letter = (i: number) => /^[\p{L}\p{N}]/u.test(s.slice(i));
  const before = (i: number) => /[\p{L}\p{N}]$/u.test(s.slice(0, i));
  const chart = new Map<string, Row>([['^', ['^', [0, 0]]], ['$', ['$', [m, m]]]]);
  const values = new Map<string, string>();
  const order = (rows: Iterable<Row>) => [...rows].sort((a, b) => a[1][0] - b[1][0] || a[1][1] - b[1][1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const flags = (rx: RegExp) => rx.flags.replace(/[gy]/g, '');
  for (const [tag, def] of Object.entries(conf.tags)) {
    if (!def.rx) continue;
    for (let i = 0; i < m; i++) {
      if (/^[\udc00-\udfff]/.test(s.slice(i)) && /[\ud800-\udbff]$/.test(s.slice(0, i))) continue; // half a pair
      const re = new RegExp(def.rx.source, `${flags(def.rx)}y`);
      re.lastIndex = i;
      const hit = re.exec(s)?.[0];
      if (!hit) continue;
      const end = i + hit.length;
      if ([i, end].some((e) => !sound(e) || (before(e) && letter(e)))) continue;
      const value = def.resolve ? def.resolve({ value: hit }) : hit;
      if (value === null) continue;
      chart.set(key([tag, [i, end]]), [tag, [i, end]]);
      values.set(key([tag, [i, end]]), value);
    }
  }
  for (let grew = true; grew; ) {
    grew = false;
    const rows = order(chart.values());
    const found: [Row, string][] = [];
    for (const tag of Object.keys(conf.tags).sort()) for (const search of conf.tags[tag]!.search ?? []) for (const from of rows) {
      if (from[0] !== search.from) continue;
      const atoms = search.forward ?? search.back ?? [];
      const right = search.forward !== undefined;
      type Roles = Record<string, string>;
      const end = (a: number, b: number, roles: Roles) => {
        if (!sound(a) || !sound(b)) return;
        const value = conf.tags[tag]!.resolve ? conf.tags[tag]!.resolve!({ ...roles, value: span(a, b) }) : span(a, b);
        if (value !== null) found.push([[tag, [a, b]], value]);
      };
      const step = (i: number, a: number, b: number, roles: Roles, open?: { rx: RegExp; as?: string }): void => {
        const cursor = right ? b : a;
        const bound = (as: string | undefined, v: string) => (as === undefined ? roles : { ...roles, [as]: v });
        const atom = atoms[i];
        if (!atom) {
          if (!open) return end(a, b, roles);
          const hit = right ? new RegExp(open.rx.source, `${flags(open.rx)}y`) : new RegExp(`(?:${open.rx.source})$`, flags(open.rx));
          if (right) hit.lastIndex = cursor;
          const got = hit.exec(right ? s : s.slice(0, cursor))?.[0];
          if (got !== undefined) end(right ? a : a - got.length, right ? b + got.length : b, bound(open.as, got));
          return;
        }
        if ('same' in atom) {
          const row = rows.find(([t, [, e]]) => t === atom.same && e === from[1][0]);
          const want = row ? span(...row[1]) : '';
          if (span(b, b + want.length) === want) step(i + 1, a, b + want.length, roles);
          return;
        }
        if (atom.optional) step(i + 1, a, b, roles, open);
        if ('rx' in atom) return step(i + 1, a, b, roles, atom);
        for (const row of rows) {
          const [t, [ra, rb]] = row;
          if (![atom.tag].flat().some((x) => x === t || x === '*')) continue;
          const gap = right ? [cursor, ra] as const : [rb, cursor] as const;
          if (open ? gap[0] > gap[1] || !new RegExp(`^(?:${open.rx.source})$`, flags(open.rx)).test(span(...gap)) : gap[0] !== gap[1]) continue;
          const roled = open?.as === undefined ? roles : { ...roles, [open.as]: span(...gap) };
          step(i + 1, right ? a : ra, right ? rb : b, atom.as === undefined ? roled : { ...roled, [atom.as]: values.get(key(row)) ?? '' });
        }
      };
      step(0, from[1][0], from[1][1], {});
    }
    for (const [row, value] of found) {
      if (chart.has(key(row))) continue;
      chart.set(key(row), row);
      values.set(key(row), value);
      grew = true;
    }
  }
  return order([...chart.values()].map(([t, [a, b]]): Row => [t, [at[a]!, at[b]!]])).map(key);
}
property('find gives what the rules give, read literally', (r) => {
  const s = sample(r);
  assert.deepEqual([...find(s.text, s.conf).all()].map(([t, [a, b]]) => `${t} ${a} ${b}`), naive(s.text, s.conf));
});
property('nothing is inside an opaque node but what its own derivation took', (r) => {
  const s = sample(r);
  const nodes = why(s.text, find(s.text, s.conf), s.conf).filter((w) => w.outcome === 'node');
  const at = (row: Row) => row.flat(2).join(' ');
  const of = new Map(nodes.map((w) => [at(w.row), w]));
  for (const o of nodes) {
    const tag = s.conf.tags[o.row[0]]!;
    if (!tag.opaque || tag.weak) continue; // a weak one may be chosen around what is there already
    const [lo, hi] = o.row[1];
    for (const w of nodes) {
      const [a, b] = w.row[1];
      if (a < lo || hi < b || b - a === hi - lo) continue;
      let up = w;
      while (up.by && up !== o) up = of.get(at(up.by))!;
      assert.equal(up, o, `${at(w.row)} is inside ${at(o.row)}`);
    }
  }
});
