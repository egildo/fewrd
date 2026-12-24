// commonmark, the referee: a source read by it, counted the way `count` counts ours.
import { Parser } from 'commonmark';

const parser = new Parser();
export const parse = (src: string) => parser.parse(src);
export function countTheirs(src: string, kinds: readonly string[]): Record<string, number> {
  const out = Object.fromEntries(kinds.map((kind) => [kind, 0]));
  const walker = parse(src).walker();
  for (let e = walker.next(); e; e = walker.next()) if (e.entering && e.node.type in out) out[e.node.type]!++;
  return out;
}
