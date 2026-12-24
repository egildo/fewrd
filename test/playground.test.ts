import { test } from 'node:test';
import assert from 'node:assert/strict';
import { greyed, lanes, reasons, segments, slot, treeLines, wrap } from '../src/grid.ts';
import { Chart, type Span } from '../src/index.ts';
import { build, type Tags } from './tree.ts';

const row = (tag: string, a: number, b: number): readonly [string, Span] => [tag, [a, b]];
const names = (l: ReturnType<typeof lanes>) => l.map((lane) => lane.map(([t]) => t));

test('playground-draws-chart: lanes, rows that do not overlap share lane 0', () => {
  assert.deepEqual(names(lanes([row('a', 0, 2), row('b', 3, 5), row('c', 6, 7)])), [['a', 'b', 'c']]);
});
test('playground-draws-chart: lanes, two crossing rows take lanes 0 and 1', () => {
  assert.deepEqual(names(lanes([row('a', 0, 4), row('b', 2, 6)])), [['a'], ['b']]);
});
test('playground-draws-chart: lanes, rows that touch share a lane', () => {
  assert.deepEqual(names(lanes([row('a', 0, 2), row('b', 2, 4)])), [['a', 'b']]);
});
test('playground-draws-chart: lanes, three rows over one span take three lanes', () => {
  assert.deepEqual(names(lanes([row('a', 0, 3), row('b', 0, 3), row('c', 0, 3)])), [['a'], ['b'], ['c']]);
});
test('playground-draws-chart: lanes, a later row falls back to the first lane with room', () => {
  assert.deepEqual(names(lanes([row('a', 0, 6), row('b', 1, 3), row('c', 3, 5), row('d', 6, 8)])), [['a', 'd'], ['b', 'c']]);
});
test('playground-draws-chart: lanes, order within a lane follows all() order', () => {
  const chart = Chart.empty(9).with([row('z', 4, 6), row('y', 0, 2), row('x', 2, 4)]);
  const drawn = lanes([...chart.all()].filter(([, [a, b]]) => b > a));
  assert.deepEqual(names(drawn), [['y', 'x', 'z']]);
});
test('playground-draws-chart: lanes, no rows, no lanes', () => {
  assert.deepEqual(lanes([]), []);
});

const cut = (a: number, b: number) => segments([a, b], [0, 10, 20, 30]).map((s) => [s.line, s.from, s.to]);
test('playground-draws-chart: segments, a row inside one line is one piece', () => {
  assert.deepEqual(cut(2, 7), [[0, 2, 7]]);
});
test('playground-draws-chart: segments, a row that crosses a wrap is one piece per line', () => {
  assert.deepEqual(cut(8, 23), [[0, 8, 10], [1, 0, 10], [2, 0, 3]]);
});
test('playground-draws-chart: segments, a row ending on the wrap stays on its line', () => {
  assert.deepEqual(cut(4, 10), [[0, 4, 10]]);
  assert.deepEqual(cut(10, 12), [[1, 0, 2]]);
});

test('playground-draws-chart: segments, lines that start at uneven offsets', () => {
  assert.deepEqual(segments([3, 12], [0, 8, 16]).map((s) => [s.line, s.from, s.to]), [[0, 3, 8], [1, 0, 4]]);
});
test('playground-draws-chart: wrap breaks after the last space that fits', () => {
  assert.deepEqual(wrap('aaa bbb ccc', 8), [0, 8]);
  assert.deepEqual(wrap('aaa bbb ccc ddd', 8), [0, 8]);
  assert.deepEqual(wrap('aaa bbb ccc', 20), [0]);
});
test('playground-draws-chart: wrap cuts hard when a word does not fit, and keeps every line within cols', () => {
  assert.deepEqual(wrap('abcdefghij', 4), [0, 4, 8]);
  const text = 'Riscontro a nota prot. 0012345 del 03/02/2026 - Liquidazione fattura';
  const starts = wrap(text, 16);
  starts.forEach((from, i) => assert.ok((starts[i + 1] ?? text.length) - from <= 16));
  assert.equal(wrap('', 10).length, 1);
});

test('playground-tree: treeLines of the walk', () => {
  const WALK: Tags = {
    weight: { search: [{ from: 'num', forward: [{ tag: 'sp' }, { tag: 'unit', as: 'unit' }] }] },
    code: { rx: '/[a-z]+ \\d/u' },
    num: { rx: '/\\d+(?:\\.\\d+)?/u' },
    amount: { rx: '/\\d+\\.\\d+/u' },
    unit: { rx: '/kg|g/u', resolve: 'canon' },
    phrase: { rx: '/[a-z]+ [a-z]+/u', weak: true },
    sp: { rx: '/ /u' },
  };
  const text = 'ab 1.5 kg okay';
  const { doc } = build(WALK, text, { canon: (p) => p.value });
  assert.deepEqual(treeLines(doc, text), [
    'text (0, 2) "ab"',
    'sp (2, 3) " "',
    'weight (3, 9) "1.5 kg"',
    '  num (3, 6) also=amount "1.5"',
    '  sp (6, 7) " "',
    '  unit (7, 9) value="kg" "kg"',
    'sp (9, 10) " "',
    'text (10, 14) "okay"',
  ]);
});

test('playground-fold-panel: greyed merges adjacent hidden leaves', () => {
  const T: Tags = {
    ref: { search: [{ from: 'num', back: [{ tag: 'sep', optional: true }, { tag: 'lbl', as: 'label' }] }] },
    num: { rx: '/#\\d+/u' },
    lbl: { rx: '/ref|n\\./iu' },
    sep: { rx: '/(?:\\s|[,;:](?=\\s|$)|(?<=^|\\s)-(?=\\s|$))+/u', fate: 'separator' },
  };
  const { doc } = build(T, 'Nota ref #12 - fine');
  assert.deepEqual(greyed(doc, (n) => n.tag === 'ref'), [[4, 12]]);
  assert.deepEqual(greyed(doc, () => false), []);
});

test('playground-palette: slot keeps neighbours apart and every first-lap tag distinct', () => {
  assert.equal(new Set(Array.from({ length: 12 }, (_, i) => slot(i))).size, 12);
  assert.equal(slot(-1), 0);
  for (let i = 0; i < 40; i++) assert.notEqual(slot(i), slot(i + 1));
});

test('playground-popover: reasons', () => {
  assert.deepEqual(reasons({ row: ['x', [0, 9]], outcome: 'node' }), []);
  assert.deepEqual(reasons({ row: ['x', [0, 9]], outcome: 'twin', by: ['y', [0, 9]] }), ['twin of y']);
  assert.deepEqual(reasons({ row: ['x', [0, 9]], outcome: 'crosses', by: ['y', [5, 12]] }), ['not kept: crosses y (5, 12)']);
  assert.deepEqual(reasons({ row: ['x', [0, 9]], outcome: 'inside', by: ['x', [0, 12]], took: [['a', [0, 4]], ['b', [4, 9]]] }), ['not kept: inside x (0, 12)', 'built from a (0, 4), b (4, 9)']);
  assert.deepEqual(reasons({ row: ['x', [0, 9]], outcome: 'blocked', by: ['y', [5, 12]], needs: ['b', [4, 9]] }), ['not kept: needs b (4, 9), which crosses y (5, 12)']);
  assert.deepEqual(reasons({ row: ['x', [0, 9]], outcome: 'blocked', by: ['y', [2, 12]], needs: ['b', [4, 9]] }), ['not kept: needs b (4, 9), which is inside y (2, 12)']);
});
