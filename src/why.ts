// why(text, chart, conf) → for every row of the chart, what selection did with
// it and the rows it was built from. Runs the selection `dom` runs, and reads its notes.

import type { Chart, Row } from './chart.ts';
import type { Conf, Resolve } from './conf.ts';
import { select, type Note } from './select.ts';

export type Why = {
  row: Row;
  /** `node` and `twin` are in the tree; the others were dropped. */
  outcome: 'node' | 'twin' | 'crosses' | 'inside' | 'blocked';
  /** The row that decided it: the one whose forcing chose this node (absent when the walk did), the twin's node, the chosen row in the way, or the outer row of its tag. */
  by?: Row;
  /** On `blocked`: the row its last derivation takes that crosses `by`. */
  needs?: Row;
  /** On a composed row: the rows of one derivation, its `from` row first. On a node, the derivation the tree kept; on any other row, its first. */
  took?: Row[];
};

// ponytail: every composed row is derived, dropped ones included, where `dom` derives
// what it takes; derive on demand if a reader needs one row of a long text.
/**
 * What selection did with every row of the chart but `^` and `$`, in the chart's
 * order, spans in the original text. It explains rows, never why there is none.
 */
export function why(text: string, chart: Chart, conf: Conf<RegExp, Resolve>): Why[] {
  const notes = new Map<Row, Note>();
  const { at, all, used, twinOf, derivationsOf } = select(text, chart, conf, notes);
  const out = ([tag, [a, b]]: Row): Row => [tag, [at[a], at[b]]];
  return all.flatMap((row): Why[] => {
    const node = twinOf.get(row);
    const note: Omit<Why, 'row' | 'took'> | undefined = node ? { outcome: 'twin', by: node } : notes.get(row);
    if (!note) return []; // `^` and `$`, which selection does not walk
    const { outcome, by, needs } = note;
    const why: Why = { row: out(row), outcome };
    if (by) why.by = out(by);
    if (needs) why.needs = out(needs);
    if (conf.tags[row[0]].search) why.took = (used.get(row) ?? derivationsOf(row)[0]).steps.flatMap((st) => ('row' in st ? [out(st.row)] : []));
    return [why];
  });
}
