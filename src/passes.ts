// The pass loop, on the normalised copy: from the root rows to the fixpoint.
// `find` runs it to make the chart; `select` runs it again, when a role reads a
// composed row that resolves, to know the value `find` gave it. Internal.

import type { Edges, Span } from './chart.ts';
import type { Conf, Resolve, Search } from './conf.ts';
import { derive, type Row } from './derive.ts';
import { isBoundary, type Normal } from './normalise.ts';

const byName = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const bySpan = (a: Span, b: Span) => a[0] - b[0] || a[1] - b[1];
/** The chart's order: start, end, tag name. */
const byRow = (a: Row, b: Row) => bySpan(a[1], b[1]) || byName(a[0], b[0]);

/** Into a sorted list, after what sorts equal. */
function insert<T>(list: T[], item: T, cmp: (a: T, b: T) => number): void {
  if (!list.length || cmp(list[list.length - 1], item) <= 0) return void list.push(item);
  let lo = 0;
  let hi = list.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (cmp(list[mid], item) <= 0) lo = mid + 1;
    else hi = mid;
  }
  list.splice(lo, 0, item);
}

/** The tags whose rows a search's atoms take. A `*` atom reads them all; what a `same` atom repeats is a root tag's, complete before the first pass. */
const deps = new WeakMap<Search<RegExp>, readonly string[]>();
function readsOf(search: Search<RegExp>): readonly string[] {
  let tags = deps.get(search);
  if (!tags) {
    const atoms = search.forward ?? search.back ?? [];
    deps.set(search, (tags = atoms.flatMap((a) => ('tag' in a ? a.tag : []))));
  }
  return tags;
}

/**
 * Every row, in the chart's order, and the value of each composed row that
 * resolves: that of its first derivation, by pass and then by order.
 *
 * The rows grow in place, sorted: a pass adds its rows once it is over. The next
 * one runs a search from every `from` row when a tag its atoms name grew, and only
 * from the new `from` rows when no such tag did: the old ones gave all they had.
 * ponytail: each insert is a splice, O(rows); fine at subject length.
 */
export function passes(
  { text: s, at }: Normal,
  conf: Conf<RegExp, Resolve>,
  roots: Iterable<Row>,
): { rows: Row[]; valueOf: (row: Row) => string | undefined } {
  const m = s.length;
  // Searches run in code-unit order of their tag's name, so "first derivation" does not depend on key order.
  const names = Object.keys(conf.tags).sort();
  const index = new Map(['^', '$', ...names].map((t, i) => [t, i]));
  /** A row as one number, for the value map and the duplicate test. */
  const key = (tag: string, a: number, b: number) => (index.get(tag)! * (m + 1) + a) * (m + 1) + b;
  const values = new Map<number, string>();
  /** What a role takes from a row: its value, or its text. A composed row's value was kept when the row was accepted; a root row's is asked for here. */
  const roleOf = ([tag, [a, b]]: Row) => {
    const text = s.slice(a, b);
    const resolve = conf.tags[tag]?.resolve;
    if (!resolve) return text;
    const k = key(tag, a, b);
    let v = values.get(k);
    if (v === undefined) values.set(k, (v = resolve({ value: text }) ?? text));
    return v;
  };

  const seen = new Set<number>();
  const spans = new Map<string, Span[]>();
  const ix: Edges = { starts: new Map(), ends: new Map(), all: [] };
  const edge = (map: Map<number, Row[]>, pos: number, row: Row) => {
    const list = map.get(pos);
    if (list) insert(list, row, byRow);
    else map.set(pos, [row]);
  };
  /** True when the row is new. Rows come sorted, so the inserts mostly append. */
  const add = (row: Row): boolean => {
    const [tag, [a, b]] = row;
    const k = key(tag, a, b);
    if (seen.has(k)) return false;
    seen.add(k);
    const list = spans.get(tag);
    if (list) insert(list, row[1], bySpan);
    else spans.set(tag, [row[1]]);
    insert(ix.all, row, byRow);
    edge(ix.starts, a, row);
    edge(ix.ends, b, row);
    return true;
  };

  const first: Row[] = [['^', [0, 0]], ['$', [m, m]], ...roots];
  for (const row of first.sort(byRow)) add(row);
  /** The rows the last pass added, by tag. */
  let grew: ReadonlyMap<string, readonly Span[]> = spans;
  while (grew.size) {
    const found: Row[] = [];
    for (const tag of names) {
      const def = conf.tags[tag];
      for (const search of def.search ?? []) {
        const from = readsOf(search).some((t) => t === '*' || grew.has(t)) ? spans : grew;
        for (const span of from.get(search.from) ?? []) {
          derive(s, ix, roleOf, search, [search.from, span], (lo, hi, roles) => {
            if (!isBoundary(at, lo) || !isBoundary(at, hi)) return;
            if (def.resolve) {
              // A row already accepted keeps its first value; no need to ask again.
              if (values.has(key(tag, lo, hi))) return;
              const value = def.resolve({ ...roles, value: s.slice(lo, hi) });
              if (value === null) return;
              values.set(key(tag, lo, hi), value);
            }
            found.push([tag, [lo, hi]]);
          });
        }
      }
    }
    const fresh = new Map<string, Span[]>();
    for (const row of found.sort(byRow)) {
      if (!add(row)) continue;
      const list = fresh.get(row[0]);
      if (list) list.push(row[1]);
      else fresh.set(row[0], [row[1]]);
    }
    grew = fresh;
  }
  return { rows: ix.all, valueOf: ([tag, [a, b]]) => values.get(key(tag, a, b)) };
}
