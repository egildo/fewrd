// Selection: which rows of the chart the tree keeps, and the derivation each
// composed one was forced by. Read by dom.ts, which builds the tree, and by
// why.ts, which reports what the walk did with every row. Internal.

import { edges, rel, type Chart, type Edges, type Row, type Span } from './chart.ts';
import type { Conf, Resolve } from './conf.ts';
import { derive, type Step } from './derive.ts';
import { isBoundary, normalise } from './normalise.ts';
import { passes } from './passes.ts';

export type Derivation = { steps: readonly Step[]; value?: string };
/** What the walk did with a row, and the row that decided it. A twin is told by `twinOf`, not by its note. */
export type Note = { outcome: 'node' | 'crosses' | 'inside' | 'blocked'; by?: Row; needs?: Row };
type Candidate = { row: Row; weak: boolean; opaque: boolean; rank: number };

const isEdge = (row: Row) => row[0] === '^' || row[0] === '$';

// ponytail: the crossing test walks the boundaries inside the row (O(its length))
// and the same-tag test scans the chosen rows and the twins of that tag, the opaque test
// every chosen opaque row; a composed row's derivations are all enumerated, as in `find`.
// An interval tree if subjects grow.
/** With `notes`, the walk also writes there what it did with each row; without, it spends nothing on them. */
export function select(text: string, chart: Chart, conf: Conf<RegExp, Resolve>, notes?: Map<Row, Note>) {
  const copy = normalise(text);
  const { text: s, at } = copy;
  const m = s.length;

  // The chart's spans are original; the matcher works on the copy.
  const place = new Int32Array(text.length + 1).fill(-1);
  for (let j = 0; j <= m; j++) if (isBoundary(at, j)) place[at[j]] = j;
  const rank = new Map(Object.keys(conf.tags).map((t, i) => [t, i]));
  /** In the chart's order: the mapping keeps it. */
  const all: Row[] = [];
  const candidates: Candidate[] = [];
  for (const [tag, [a, b]] of chart.all()) {
    if (tag === '^') all.push(['^', [0, 0]]);
    else if (tag === '$') all.push(['$', [m, m]]);
    else {
      const r = rank.get(tag);
      if (r === undefined) throw new Error(`the chart has rows of "${tag}", which the conf does not declare`);
      const lo = place[a] ?? -1;
      const hi = place[b] ?? -1;
      if (lo < 0 || hi < 0) throw new Error(`${tag} (${a},${b}) is not on a boundary of the text: is this the chart of another text?`);
      const row: Row = [tag, [lo, hi]];
      all.push(row);
      candidates.push({ row, weak: conf.tags[tag].weak === true, opaque: conf.tags[tag].opaque === true, rank: r });
    }
  }
  const span = (row: Row) => `(${at[row[1][0]]},${at[row[1][1]]})`;

  // Values and derivations, computed lazily and memoised, on the copy's text.
  // Every row is the one object `all` holds, so the maps go by identity.
  const derivations = new Map<Row, Derivation[]>();
  const values = new Map<Row, string>();

  /** The rows inside a row, itself left out: `all` is sorted by start, so they lie in one stretch of it. */
  function within(row: Row): Row[] {
    const [lo, hi] = row[1];
    let i = 0;
    for (let j = all.length; i < j; ) {
      const mid = (i + j) >> 1;
      if (all[mid][1][0] < lo) i = mid + 1;
      else j = mid;
    }
    const rows: Row[] = [];
    for (; i < all.length && all[i][1][0] <= hi; i++) if (all[i][1][1] <= hi && all[i] !== row) rows.push(all[i]);
    return rows;
  }

  /** The whole chart by edge, for the row a same atom repeats, built when the first one asks. */
  let edgesOfAll: Edges | undefined;
  const whole = () => (edgesOfAll ??= edges(all));

  function derivationsOf(row: Row): Derivation[] {
    const known = derivations.get(row);
    if (known) return known;
    const [tag, [lo, hi]] = row;
    const def = conf.tags[tag];
    const ix = edges(within(row));
    const out: Derivation[] = [];
    let refused = false;
    for (const search of def.search ?? []) {
      // A search keeps the edge it grows away from, so its `from` row shares that edge with the row.
      for (const from of (search.forward ? ix.starts.get(lo) : ix.ends.get(hi)) ?? []) {
        if (from[0] !== search.from) continue;
        derive(s, ix, valueOf, search, from, (a, b, roles, steps) => {
          if (a !== lo || b !== hi) return;
          if (!def.resolve) return void out.push({ steps });
          const value = def.resolve({ ...roles, value: s.slice(lo, hi) });
          if (value === null) refused = true;
          else out.push({ steps, value });
        }, whole);
      }
    }
    if (!out.length) throw new Error(refused ? `resolver of "${tag}" refused ${span(row)} at dom time` : `no derivation of ${tag} ${span(row)}: is this the chart of this conf?`);
    derivations.set(row, out);
    return out;
  }

  /** The passes `find` made, run again from the chart's root rows the first time a role needs them. */
  let again: ReturnType<typeof passes> | undefined;
  /** What a role takes from a row: the value `find` gave it, or its text. */
  function valueOf(row: Row): string {
    const def = conf.tags[row[0]];
    const own = s.slice(row[1][0], row[1][1]);
    if (!def?.resolve) return own;
    let v = values.get(row);
    if (v === undefined) {
      if (def.search) {
        again ??= passes(copy, conf, all.filter(([tag]) => conf.tags[tag]?.rx));
        // The passes make every row of the chart; one they do not make has no derivation, which throws, or was added by hand.
        v = again.valueOf(row) ?? derivationsOf(row)[0].value!;
      } else {
        const r = def.resolve({ value: own });
        if (r === null) throw new Error(`resolver of "${row[0]}" refused ${span(row)} at dom time`);
        v = r;
      }
      values.set(row, v);
    }
    return v;
  }

  // Selection. Order: non-weak first, then opaque, then longer, then earlier key in `tags`, then earlier start.
  candidates.sort(
    (a, b) =>
      Number(a.weak) - Number(b.weak) ||
      Number(b.opaque) - Number(a.opaque) ||
      b.row[1][1] - b.row[1][0] - (a.row[1][1] - a.row[1][0]) ||
      a.rank - b.rank ||
      a.row[1][0] - b.row[1][0],
  );
  // `chosen` never holds two rows that cross, nor two on one span (the second is a
  // twin), so it is indexed by span, by tag, and by edge for the crossing test.
  const chosen: Row[] = [];
  const bySpan = new Map<number, Row>();
  /** The chosen rows and the twins of each tag: both keep a row of their tag out of their span. */
  const byTag = new Map<string, Row[]>();
  /** The furthest end of the chosen rows starting at each boundary, and the earliest start of those ending there. */
  const reach = new Int32Array(m + 1).fill(-1);
  const root = new Int32Array(m + 1).fill(m + 1);
  const also = new Map<Row, string[]>();
  const used = new Map<Row, Derivation>();
  const twinOf = new Map<Row, Row>();
  /** How to take back every change to the selection, latest last. */
  const trail: (() => void)[] = [];
  const undoTo = (mark: number) => {
    while (trail.length > mark) trail.pop()!();
  };

  const spanKey = ([, [a, b]]: Row) => a * (m + 1) + b;
  /** A chosen row has one edge strictly inside the span and the other strictly outside it. */
  const crosses = ([a, b]: Span) => {
    for (let p = a + 1; p < b; p++) if (reach[p] > b || root[p] < a) return true;
    return false;
  };
  /** The opaque rows chosen, each once its own derivation is in: from then on nothing gets inside. */
  const closed: Row[] = [];
  const shut = ([, [a, b]]: Row) => closed.find(([, [lo, hi]]) => lo <= a && b <= hi && b - a < hi - lo);
  function close(row: Row): true {
    if (conf.tags[row[0]].opaque) {
      closed.push(row);
      trail.push(() => closed.pop());
    }
    return true;
  }
  // For the notes alone.
  /** The chosen row in the way of a row that crosses the set. */
  const crossed = (row: Row) => chosen.find((c) => rel(c[1], row[1]).startsWith('overlap'));
  /** The last crossing a derivation met. When every derivation of a row has failed, it is what stopped the last. */
  let blocked: Pick<Note, 'by' | 'needs'> = {};
  /** The row whose forcing chose each row. Never undone: the last to choose a row that stays chosen is the one that did. */
  const forcedBy = new Map<Row, Row>();
  function index(row: Row) {
    const list = byTag.get(row[0]) ?? [];
    byTag.set(row[0], list);
    list.push(row);
    trail.push(() => list.pop());
  }
  function choose(row: Row) {
    const [, [a, b]] = row;
    const [reached, rooted] = [reach[a], root[b]];
    chosen.push(row);
    bySpan.set(spanKey(row), row);
    if (b > reached) reach[a] = b;
    if (a < rooted) root[b] = a;
    trail.push(() => {
      chosen.pop();
      bySpan.delete(spanKey(row));
      reach[a] = reached;
      root[b] = rooted;
    });
    index(row);
  }
  function twin(row: Row, node: Row): true {
    if (twinOf.has(row)) return true;
    const list = also.get(node) ?? [];
    also.set(node, list);
    list.push(row[0]);
    twinOf.set(row, node);
    trail.push(() => {
      twinOf.delete(row);
      list.pop();
      if (!list.length) also.delete(node);
    });
    index(row);
    return true;
  }

  /**
   * Choose `row`, and force its derivation: every row it took is chosen at
   * once. `owner` is the composed row being forced: a row of its own tag is not a
   * node, its own derivation is forced instead (the outermost row of a
   * self-grown tag absorbs its chain). A derivation any of whose rows crosses a
   * chosen row, or lies inside a chosen opaque one, is skipped for the next; with
   * none left the row is not chosen. A forced row skips the walk's same-tag test
   * and nothing else.
   */
  function take(row: Row, owner?: Row): boolean {
    if (row[0] === owner?.[0]) return force(row, owner);
    const there = bySpan.get(spanKey(row));
    if (there?.[0] === row[0]) return true;
    const over = shut(row);
    if (!over && there) return twin(row, there);
    if (over || crosses(row[1])) {
      if (notes) blocked = { by: over ?? crossed(row), needs: row };
      return false;
    }
    if (notes && owner) forcedBy.set(row, owner);
    const mark = trail.length;
    choose(row);
    if (!conf.tags[row[0]].search || force(row, row)) return close(row);
    undoTo(mark);
    return false;
  }
  function force(row: Row, owner: Row): boolean {
    for (const d of derivationsOf(row)) {
      const mark = trail.length;
      if (d.steps.every((st) => !('row' in st) || isEdge(st.row) || take(st.row, owner))) {
        if (row === owner) {
          used.set(row, d);
          trail.push(() => used.delete(row));
        }
        return true;
      }
      undoTo(mark);
    }
    return false;
  }

  for (const { row } of candidates) {
    if (bySpan.get(spanKey(row))?.[0] === row[0]) continue;
    if (crosses(row[1])) {
      notes?.set(row, { outcome: 'crosses', by: crossed(row) });
      continue;
    }
    const outer = shut(row) ?? byTag.get(row[0])?.find((c) => c[1][0] <= row[1][0] && row[1][1] <= c[1][1]);
    if (outer) {
      notes?.set(row, { outcome: 'inside', by: outer });
      continue;
    }
    const before = chosen.length;
    const taken = take(row);
    if (!notes) continue;
    if (!taken) notes.set(row, { outcome: 'blocked', ...blocked });
    for (const c of chosen.slice(before)) notes.set(c, { outcome: 'node', ...(c !== row && { by: forcedBy.get(c) }) });
  }
  return { s, at, m, all, chosen, used, also, twinOf, derivationsOf, valueOf };
}
