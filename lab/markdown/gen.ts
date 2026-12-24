// Writes markdown.json. The conf is data; what repeats in it (the five kinds of list) is written once here.
import { writeFileSync } from 'node:fs';

const tags: Record<string, object> = {};

// Fenced code and the blocks that win over a paragraph. The underline is a row
// that the heading takes, so a rule on the same line can only be its twin.
tags.fenced = { opaque: true, search: [{ from: 'fopen', forward: [{ tag: 'nl' }, { rx: '/%{CODE}/u', as: 'code' }, { tag: 'fclose' }] }] };
tags.setext = { search: [{ from: 'para', forward: [{ tag: 'nl' }, { tag: 'sxu', as: 'underline' }] }] };
tags.hr = { rx: '/%{TEXT}%{RULE}(?=¶|$)/u' };
tags.sxu = { rx: '/%{TEXT}(?:=+|-+)(?=¶|$)/u' };

// Lists: one set of tags for each kind of marker, at any depth. A sibling has the
// lead of the row the search starts from, a child the same lead and one step more.
// A nested list is a `sub`, the list with the last space of its step in front, so
// that it is never the twin of its one item.
const KINDS: [kind: string, marker: string, step: number][] = [
  ['dash', '- ', 2],
  ['star', '\\* ', 2],
  ['plus', '\\+ ', 2],
  ['dot', '\\d{1,9}\\. ', 3],
  ['paren', '\\d{1,9}\\) ', 3],
];
const between = { tag: ['nl', 'blank'] };
tags.sub = { search: KINDS.flatMap(([k]) => [`run_${k}`, `item_${k}`].map((from) => ({ from, back: [{ tag: 'pad1' }] }))) };
for (const [k, , step] of KINDS) {
  const [list, run, item] = [`list_${k}`, `run_${k}`, `item_${k}`];
  const line = { from: `mark_${k}`, forward: [{ rx: '/[^¶]*/u', as: 'body' }] };
  const siblings = (own: string) => [item, own].map((from) => ({ from, forward: [between, { same: 'lead' }, { tag: item }] }));
  const children = (own: string) => [
    { from: own, forward: [between, { same: 'lead' }, { tag: `pad${step - 1}` }, { tag: 'sub' }] },
    { from: own, forward: [between, { same: 'lead' }, { tag: `pad${step}` }, { tag: ['para', 'quote', 'heading', 'hr'] }] },
  ];
  // A list of one item has the item's span, so the item is its twin and is not forced: the list builds it itself.
  tags[list] = { search: [...siblings(list), line, ...children(list)] };
  tags[run] = { search: siblings(run) };
  tags[item] = { search: [line, ...children(item)] };
}

tags.heading = { search: [{ from: 'hmark', forward: [{ rx: '/[^¶]*/u', as: 'title' }] }] };
// A quote is its quoted lines; what they hold is found by the other tags, inside it by containment.
tags.quote = { search: [{ from: 'qmark', forward: [{ rx: '/[^¶]*/u' }] }, { from: 'quote', forward: [{ tag: 'nl' }, { tag: 'qmark' }, { rx: '/[^¶]*/u' }] }] };
tags.para = { search: [{ from: 'line' }, { from: 'para', forward: [{ tag: 'nl' }, { same: 'lead' }, { tag: 'line' }] }] };
tags.line = { rx: '/%{TEXT}(?!%{OPENER})[^¶]+/u' };

// Inline. A literal stretch is opaque, chosen first and closed inside.
tags.esc = { rx: '/\\\\[!-\\/:-@\\[-`{-~]/u', opaque: true };
tags.autolink = { rx: '/<[A-Za-z][A-Za-z0-9+.-]{1,31}:[^\\s<>]*>/u', opaque: true };
tags.code = { opaque: true, search: [{ from: 'tick', forward: [{ rx: '/[^`¶]*/u', as: 'code' }, { tag: 'tick' }] }] };
tags.image = { opaque: true, search: [{ from: 'bang', forward: [{ rx: '/%{LABEL}/u', as: 'alt' }, { tag: 'mid' }, { tag: 'dest', as: 'src' }, { tag: 'rp' }] }] };
tags.anchor = { search: [{ from: 'lb', forward: [{ rx: '/%{LABEL}/u', as: 'label' }, { tag: 'mid' }, { tag: 'dest', as: 'href' }, { tag: 'rp' }] }] };
// What a mark holds runs to the nearest closer, never over a blank line. In a gap, ^ is where the opener ended.
const held = (closer: string) => ({ rx: `/(?:(?!¶¶|(?<=^|%{INK})${closer})[\\s\\S])*/u`, as: 'body' });
tags.bold = {
  search: [
    { from: 'bo', forward: [held('\\*\\*'), { tag: 'bc' }] },
    { from: 'ubo', forward: [held('__(?![\\p{L}\\p{N}])'), { tag: 'ubc' }] },
  ],
};
tags.italic = {
  search: [
    { from: 'io', forward: [held('%{I}'), { tag: 'ic' }] },
    { from: 'uio', forward: [held('%{U}(?![\\p{L}\\p{N}_])'), { tag: 'uic' }] },
  ],
};
tags.br = { rx: '/\\\\(?=¶)/u' };

Object.assign(tags, {
  hmark: { rx: '/%{TEXT}#{1,6}(?: |(?=¶|$))/u' },
  ...Object.fromEntries(KINDS.map(([k, rx]) => [`mark_${k}`, { rx: `/%{TEXT}(?!%{RULE}(?:¶|$))${rx}/u` }])),
  lead: { rx: '/(?<=^|¶)(?:·|> ?)+/u' },
  qmark: { rx: '/(?<=(?:^|¶)·*)> ?/u' },
  pad1: { rx: '/·/u' },
  pad2: { rx: '/··/u' },
  pad3: { rx: '/···/u' },
  fopen: { rx: '/(?<=^|¶)```\\w+/u' },
  fclose: { rx: '/(?<=^|¶)```(?=¶|$)/u' },
  dest: { rx: '/(?<=\\]\\()[^\\s()]+(?=\\))/u', opaque: true },
  tick: { rx: '/`/u' },
  bang: { rx: '/!\\[/u' },
  lb: { rx: '/\\[/u' },
  mid: { rx: '/\\]\\(/u' },
  rp: { rx: '/\\)/u' },
  bo: { rx: '/\\*\\*(?=%{INK})/u' },
  bc: { rx: '/(?<=%{INK})\\*\\*/u' },
  io: { rx: '/%{I}(?=%{INK})/u' },
  ic: { rx: '/(?<=%{INK})%{I}/u' },
  ubo: { rx: '/(?<![\\p{L}\\p{N}])__(?=%{INK})/u' },
  ubc: { rx: '/(?<=%{INK})__(?![\\p{L}\\p{N}])/u' },
  uio: { rx: '/(?<![\\p{L}\\p{N}_])%{U}(?=%{INK})/u' },
  uic: { rx: '/(?<=%{INK})%{U}(?![\\p{L}\\p{N}_])/u' },
  nl: { rx: '/¶/u' },
  blank: { rx: '/¶¶/u' },
});

const patterns = {
  // Where a line's text starts: after its lead, all of it.
  TEXT: '(?<=(?:^|¶)(?:·|> ?)*)(?![·>]|(?<=>) )',
  RULE: '(?:\\* *){3,}|(?:- *){3,}|(?:_ *){3,}',
  OPENER: '#{1,6}(?: |¶|$)|(?:[-*+]|\\d{1,9}[.)]) |```|>|(?:%{RULE})(?:¶|$)',
  INK: '[^\\s¶]',
  CODE: '(?:(?!(?<=^|¶)```(?:¶|$))[\\s\\S])*',
  LABEL: '(?:(?!\\]\\()[^¶])*',
  I: '(?<!\\*)\\*(?!\\*)',
  U: '(?<!_)_(?!_)',
};

writeFileSync(new URL('./markdown.json', import.meta.url), JSON.stringify({ version: 'markdown@1', patterns, tags }, null, 2) + '\n');
console.log(`markdown.json: ${Object.keys(tags).length} tags`);
