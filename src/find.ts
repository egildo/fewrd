// find(text, conf) → Chart: root rows, then the passes to the fixpoint.
// Matching runs on the normalised copy; every span is mapped back to the
// original once, at the end.

import { Chart } from './chart.ts';
import type { Conf, Resolve } from './conf.ts';
import { pinned, type Row } from './derive.ts';
import { isBoundary, normalise, type Normal } from './normalise.ts';
import { passes } from './passes.ts';

const INSIDE_WORD = /(?<=[\p{L}\p{N}])(?=[\p{L}\p{N}])/uy;
const ascii = (c: number) => (c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122);
/** The word guard: a match may not have an edge between two letters or digits. */
function cutsWord(s: string, i: number): boolean {
  const a = s.charCodeAt(i - 1); // NaN past either end
  const b = s.charCodeAt(i);
  if (a < 0x80 && b < 0x80) return ascii(a) && ascii(b);
  INSIDE_WORD.lastIndex = i;
  return INSIDE_WORD.test(s);
}

/** Pass zero: every match of every root tag, overlapping ones included. */
function roots({ text, at }: Normal, conf: Conf<RegExp, Resolve>): Row[] {
  const rows: Row[] = [];
  const edge = (i: number) => isBoundary(at, i) && !cutsWord(text, i);
  for (const [tag, def] of Object.entries(conf.tags)) {
    if (!def.rx) continue;
    const re = pinned(def.rx, 'scan');
    re.lastIndex = 0;
    for (let m = re.exec(text); m; m = re.exec(text)) {
      const start = m.index;
      const end = start + m[0].length;
      // Resume one code point after the start, so overlapping matches are found.
      re.lastIndex = start + (text.codePointAt(start)! > 0xffff ? 2 : 1);
      if (end === start || !edge(start) || !edge(end)) continue;
      if (def.resolve && def.resolve({ value: m[0] }) === null) continue;
      rows.push([tag, [start, end]]);
    }
  }
  return rows;
}

/** Every row the chart has for `text` under `conf`: complete, neutral, in original coordinates. */
export function find(text: string, conf: Conf<RegExp, Resolve>): Chart {
  const copy = normalise(text);
  const { rows } = passes(copy, conf, roots(copy, conf));
  return Chart.empty(text.length).with(rows.map(([tag, [a, b]]): Row => [tag, [copy.at[a], copy.at[b]]]));
}
