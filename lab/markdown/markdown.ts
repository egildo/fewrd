// What the check, the race, the runner and the editor share: the conf, compiled, and a Markdown source read with it.
import { compile, dom, find, type Node } from '../../src/index.ts';
import data from './markdown.json' with { type: 'json' };

const { conf, errors } = compile(data);
if (errors.length) throw new Error(JSON.stringify(errors, null, 2));
export { conf };

/** Leading spaces become `·` and newlines `¶`, one for one: normalisation would fold them into one space. Spans stay true to the source. */
export const prep = (src: string) => src.replace(/^ +/gm, (sp) => '·'.repeat(sp.length)).replace(/\n/g, '¶');
export function read(src: string): Node {
  const text = prep(src);
  return dom(text, find(text, conf), conf);
}

/** commonmark's node types, each with the tags that stand for it. */
const KINDS: [kind: string, tags: RegExp][] = [
  ['heading', /^(heading|setext)$/],
  ['list', /^(list_.*|sub)$/],
  ['item', /^item_/],
  ['link', /^(anchor|autolink)$/],
  ['image', /^image$/],
  ['strong', /^bold$/],
  ['emph', /^italic$/],
  ['code', /^code$/],
  ['code_block', /^fenced$/],
  ['block_quote', /^quote$/],
  ['thematic_break', /^hr$/],
  ['linebreak', /^br$/],
];
/**
 * How many nodes of each kind a tree holds. A twin counts too: the one item of a list, a
 * paragraph all in bold. Not these two: a nested list's run has the list as its twin, and a
 * heading's underline has a rule.
 */
const NODE_ONLY = ['list', 'thematic_break'];
export function count(tree: Node): Record<string, number> {
  const out = Object.fromEntries(KINDS.map(([kind]) => [kind, 0]));
  const walk = (n: Node) => {
    for (const [kind, tags] of KINDS) if (tags.test(n.tag) || (!NODE_ONLY.includes(kind) && n.also?.some((t) => tags.test(t)))) out[kind]!++;
    n.children.forEach(walk);
  };
  walk(tree);
  return out;
}
