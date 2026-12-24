import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dom, find, why, type Node, type Why } from '../src/index.ts';
import { common } from '../confs/common.ts';
import { itPa } from '../confs/it-pa.ts';
import commonCases from '../cases/common.json' with { type: 'json' };
import itPaCases from '../cases/it-pa.json' with { type: 'json' };
import { compiled, type Tags } from './tree.ts';

const rx = (source: string, extra: object = {}) => ({ rx: `/${source}/u`, ...extra });
/** What `why` says of one row, the row itself left out. */
function said(tags: Tags, text: string, tag: string, start: number, end: number): Omit<Why, 'row'> {
  const conf = compiled(tags);
  const { row, ...rest } = why(text, find(text, conf), conf).find((w) => w.row[0] === tag && w.row[1][0] === start && w.row[1][1] === end)!;
  assert.deepEqual(row, [tag, [start, end]]);
  return rest;
}

test('why: crosses names the chosen row in the way', () => {
  assert.deepEqual(said({ ab: rx('a b'), bc: rx('b c') }, 'a b c', 'bc', 2, 5), { outcome: 'crosses', by: ['ab', [0, 3]] });
});

test('why: twin, and inside a twin', () => {
  const tags = { ver: rx('\\d+\\.\\d+'), num: rx('\\d+(?:\\.\\d+)?') };
  assert.deepEqual(said(tags, '1.5', 'num', 0, 3), { outcome: 'twin', by: ['ver', [0, 3]] });
  assert.deepEqual(said(tags, '1.5', 'num', 2, 3), { outcome: 'inside', by: ['num', [0, 3]] });
});

test('why: a node says what it was built from, and which row forced it', () => {
  const tags = { b: { search: [{ from: 'n', back: [{ tag: 'sp' }, { tag: 'w' }] }] }, w: rx('[a-z]+'), n: rx('\\d+'), sp: rx(' ') };
  assert.deepEqual(said(tags, 'ab 1', 'b', 0, 4), { outcome: 'node', took: [['n', [3, 4]], ['sp', [2, 3]], ['w', [0, 2]]] });
  assert.deepEqual(said(tags, 'ab 1', 'w', 0, 2), { outcome: 'node', by: ['b', [0, 4]] });
});

test('why: a forced node names the row that took it, not the one the walk chose', () => {
  const tags = {
    pair: { search: [{ from: 'b', back: [{ tag: 'c' }] }] }, b: { search: [{ from: 'n', back: [{ tag: 'sp' }, { tag: 'w' }] }] },
    w: rx('[a-z]+'), n: rx('\\d+'), sp: rx(' '), c: rx(':'),
  };
  assert.deepEqual(said(tags, ':ab 1', 'b', 1, 5).by, ['pair', [0, 5]]);
  assert.deepEqual(said(tags, ':ab 1', 'w', 1, 3).by, ['b', [1, 5]]);
});

// `p` first tries `ab`, which crosses `bc`, and recovers by its second search; `q` then stops `x` for good.
test('why: blocked names the row that stopped it, not a choice that was taken back', () => {
  const tags = {
    x: { weak: true, search: [{ from: 'p', forward: [{ tag: 'sp' }, { tag: 'q' }, { rx: '/ f/u' }] }] },
    p: { weak: true, search: [{ from: 'ab', forward: [{ tag: 'sp' }, { tag: 'c' }] }, { from: 'a', forward: [{ tag: 'sp' }, { tag: 'bc' }] }] },
    ab: rx('a b', { weak: true }), q: rx('d e', { weak: true }), bc: rx('b c'), ef: rx('e f'), a: rx('a'), c: rx('c'), sp: rx(' '),
  };
  assert.deepEqual(said(tags, 'a b c d e f', 'x', 0, 11), {
    outcome: 'blocked', by: ['ef', [8, 11]], needs: ['q', [6, 9]],
    took: [['p', [0, 5]], ['sp', [5, 6]], ['q', [6, 9]]],
  });
});

test('why: it answers for every row, and agrees with the tree, on every case', () => {
  for (const [conf, cases] of [[common, commonCases], [itPa, itPaCases]] as const) {
    for (const { name, text } of cases) {
      const chart = find(text, conf);
      const all = why(text, chart, conf);
      const id = (tag: string, a: number, b: number) => `${tag} ${a} ${b}`;
      assert.deepEqual(all.map((w) => w.row), [...chart.all()].filter(([t]) => t !== '^' && t !== '$'), name);
      const inTree = { node: [] as string[], twin: [] as string[] };
      const walk = (n: Node) => {
        if (n.tag !== 'doc' && n.tag !== 'text') inTree.node.push(id(n.tag, n.start, n.end));
        for (const t of n.also ?? []) inTree.twin.push(id(t, n.start, n.end));
        n.children.forEach(walk);
      };
      walk(dom(text, chart, conf));
      for (const o of ['node', 'twin'] as const) assert.deepEqual(all.filter((w) => w.outcome === o).map((w) => id(w.row[0], ...w.row[1])).sort(), inTree[o].sort(), `${name}: ${o}`);
    }
  }
});

test('why: an opaque row shuts out what is inside it, and stops a derivation that reaches in', () => {
  const tags = { t: { search: [{ from: 'b', forward: [{ tag: 'z' }] }] }, link: rx('h:\\S+ y', { opaque: true }), out: { search: [{ from: 'n', forward: [{ rx: '/.*/u' }, { tag: 'b' }] }] }, n: rx('1'), b: rx('b'), z: rx('b z') };
  assert.deepEqual(said(tags, '1 h:/b y', 'b', 5, 6), { outcome: 'inside', by: ['link', [2, 8]] });
  const holding = { ...tags, out: { search: [{ from: 'n', forward: [{ rx: '/.*/u' }, { tag: 'b' }, { tag: 'y' }] }] }, y: rx(' y') };
  assert.deepEqual(said(holding, '1 h:/b y', 'out', 0, 8), { outcome: 'blocked', by: ['link', [2, 8]], needs: ['b', [5, 6]], took: [['n', [0, 1]], ['b', [5, 6]], ['y', [6, 8]]] });
});
