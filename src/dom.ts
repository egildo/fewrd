// dom(text, chart, conf) → Node: from the complete, neutral chart, one tree.
// Selection picks rows that do not cross (order, take or drop, forcing), the
// forced derivations bind roles, resolvers give values, water fills the gaps.
// Matching runs on the normalised copy, as in `find`; nodes are in original
// coordinates. The fold lives in fold.ts and reads the tree alone.

import type { Chart, Row } from './chart.ts';
import type { Conf, Fate, Resolve } from './conf.ts';
import { select } from './select.ts';

export type Node = {
  /** A conf tag, or reserved: 'doc' (the root), 'text' (water). */
  tag: string;
  /** Into the original string. */
  start: number;
  end: number;
  /** The resolver's answer, only on tags that resolve. */
  value?: string;
  /** Roles bound by `as`: a Node for a tag atom, the text for a regex atom (or for a row the node absorbed). */
  attrs: Record<string, Node | string>;
  /** Tags of twins folded into this node, in selection order. */
  also?: string[];
  /** The conf tag's fate, copied here so the fold reads the tree alone. */
  fate?: Fate;
  /** The original string, on `doc` only. */
  text?: string;
  /** By containment, in text order, water included. */
  children: Node[];
};

/**
 * The tree of `text`: a `doc` node over the whole text, one node per chosen
 * row, water as `text` nodes. Throws when the chart holds a row of a tag the
 * conf does not declare, or when a resolver refuses a row it accepted in `find`.
 */
export function dom(text: string, chart: Chart, conf: Conf<RegExp, Resolve>): Node {
  const { s, at, m, chosen, used, also, twinOf, valueOf } = select(text, chart, conf);

  // The tree: sorted by start, then end descending, nested with a stack.
  const doc: Node = { tag: 'doc', start: 0, end: text.length, attrs: {}, text, children: [] };
  const nodeOf = new Map<Row, Node>();
  const stack: { node: Node; lo: number; hi: number }[] = [{ node: doc, lo: 0, hi: m }];
  for (const row of [...chosen].sort((a, b) => a[1][0] - b[1][0] || b[1][1] - a[1][1])) {
    const [tag, [lo, hi]] = row;
    while (stack[stack.length - 1].lo > lo || stack[stack.length - 1].hi < hi) stack.pop();
    const def = conf.tags[tag];
    const value = def.resolve ? (def.search ? used.get(row)!.value : valueOf(row)) : undefined;
    // Built a key at a time, in the documented order, without the spreads a literal would need.
    const node = { tag, start: at[lo], end: at[hi] } as Node;
    if (value !== undefined) node.value = value;
    node.attrs = {};
    const twins = also.get(row);
    if (twins) node.also = twins;
    if (def.fate !== undefined) node.fate = def.fate;
    node.children = [];
    stack[stack.length - 1].node.children.push(node);
    stack.push({ node, lo, hi });
    nodeOf.set(row, node);
  }

  // Roles, from each composed node's forced derivation.
  for (const row of chosen) {
    const d = used.get(row);
    if (!d) continue;
    const node = nodeOf.get(row)!;
    for (const st of d.steps) {
      if (st.as === undefined) continue;
      if ('row' in st) {
        const twinned = twinOf.get(st.row);
        node.attrs[st.as] = nodeOf.get(st.row) ?? (twinned && nodeOf.get(twinned)) ?? s.slice(st.row[1][0], st.row[1][1]);
      } else node.attrs[st.as] = st.text;
    }
  }

  // Water: every non-empty gap inside a node that has children.
  const fill = (n: Node) => {
    // A node with nothing inside it is a leaf, except the root: a text no row covers is one water node.
    if (!n.children.length && (n !== doc || !n.end)) return;
    const out: Node[] = [];
    let pos = n.start;
    const gap = (to: number) => {
      if (to > pos) out.push({ tag: 'text', start: pos, end: to, attrs: {}, children: [] });
    };
    for (const c of n.children) {
      gap(c.start);
      out.push(c);
      pos = c.end;
      fill(c);
    }
    gap(n.end);
    n.children = out;
  };
  fill(doc);
  return doc;
}
