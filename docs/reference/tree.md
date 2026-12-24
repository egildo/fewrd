# The tree

`dom(text, chart, conf)` takes the chart and returns one reading of it, a tree of plain objects:

```ts
type Node = {
  tag: string;                                    // a conf tag, or 'doc' (the root) or 'text' (water)
  start: number; end: number;                     // into your original string
  value?: string;                                 // the resolver's answer, only on tags that resolve
  attrs: Record<string, Node | string>;           // roles bound by `as`
  also?: string[];                                // tags of twins folded into this node
  fate?: 'separator' | 'connector' | 'bracket';   // the tag's fate, copied from the conf
  text?: string;                                  // your original string, on `doc` only
  children: Node[];                               // by containment, in text order, water included
};
```

The tree of the [quick start](../../README.md#quick-start), printed one node per line:

```output
doc (0,51) "Refund approved - SKU: abc-1234 - customer notified"
  text (0,6) "Refund"
  sep (6,7) " "
  text (7,15) "approved"
  sep (15,18) " - "
  sku (18,31) "SKU: abc-1234" value="SKU: ABC-1234" label=sku-word(18,21)
    sku-word (18,21) "SKU"
    sep (21,23) ": "
    sku-code (23,31) "abc-1234"
  sep (31,34) " - "
  text (34,42) "customer"
  sep (42,43) " "
  text (43,51) "notified"
```

<details>
<summary>The few lines that printed it</summary>

The quick start's conf and text, found and read:

```json
{
  "version": "shop@1",
  "patterns": {
    "SKU": "[A-Z]{3}-\\d{4}",
    "SEP": "(?:\\s|[,;:](?=\\s|$)|(?<=^|\\s)-(?=\\s|$))+"
  },
  "tags": {
    "sku": {
      "resolve": "upper",
      "search": [
        { "from": "sku-code", "back": [{ "tag": "sep", "optional": true }, { "tag": "sku-word", "as": "label" }] }
      ]
    },
    "sku-code": { "rx": "/%{SKU}/iu" },
    "sku-word": { "rx": "/sku|code/iu" },
    "sep": { "rx": "/%{SEP}/u", "fate": "separator" }
  }
}
```

```ts
import { compile, find, dom } from 'fewrd';
import data from './shop.json' with { type: 'json' };

const { conf } = compile(data, { resolvers: { upper: (p) => p.value.toUpperCase() } });
const text = 'Refund approved - SKU: abc-1234 - customer notified';
const doc = dom(text, find(text, conf), conf);
```

Then:

```ts
import type { Node } from 'fewrd';

const show = (n: Node, depth = 0): string[] => [
  `${'  '.repeat(depth)}${n.tag} (${n.start},${n.end}) ${JSON.stringify(text.slice(n.start, n.end))}` +
    (n.value !== undefined ? ` value=${JSON.stringify(n.value)}` : '') +
    (n.also ? ` also=${n.also}` : '') +
    Object.entries(n.attrs).map(([as, v]) => ` ${as}=${typeof v === 'string' ? JSON.stringify(v) : `${v.tag}(${v.start},${v.end})`}`).join(''),
  ...n.children.flatMap((c) => show(c, depth + 1)),
];
console.log(show(doc).join('\n'));
```

</details>

The `text` nodes are **water**, the stretches of text that no node of the conf's tags covers.

**Selection** turns the chart's many readings into one. It walks the rows (all but `^` and `$`) in one fixed order and takes or drops each, and it depends on the chart, the conf and the key order of `tags`, nothing else. The examples below give a conf fragment and a text, then the children of `doc`: `›` opens a node's own children, `last=w(4,5)` is a role holding a node, and `currency="€ "` one holding text.

**Order.** Every non-weak row comes before every weak one; within each, the rows of `opaque` tags first; then the longer span first, counted on the normalised copy, where a run of spaces is one, then the tag whose key comes earlier in `tags`, then the earlier start.

```
ab: /a b/, bcd: /b c d/            on "a b c d"     →  text "a ", bcd (2,7)            (longer wins)
ab: /a b/, bc: /b c/               on "a b c"       →  ab (0,3), text " c"             (key order breaks the tie)
cde: /c d e/ weak, bc: /b c/       on "a b c d e"   →  text "a ", bc (2,5), text " d e" (weak waits)
q: /'[^']*'/ opaque, cde: /c' de/  on "'b c' de"   →  q (0,5), text " de"            (opaque goes first)
```

**Take or drop.** A row that **crosses** a chosen row (overlaps it without either containing the other) is dropped. A row inside a chosen row of the same tag, or inside a node that has the tag in `also`, is dropped too: the outer wins, which is what clears away the suffix matches of the scan (`num` on `1.5` has rows `(0,3)` and `(2,3)`) and the partial rows of a self-grown search. A row inside a chosen row of an `opaque` tag is dropped whatever its tag, unless the opaque row's own derivation took it. A row with exactly a chosen row's span is a twin: its tag joins that node's `also`. Any other row is chosen.

```
num: /\d+(?:\.\d+)?/, digit: /\d/          on "1.5"    →  num (0,3) › digit (0,1), text ".", digit (2,3)
code: /[A-Z]\d{3}/, ref: /[A-Z]\d+/        on "A123"   →  code (0,4) also=ref
ver: /\d+\.\d+/, num: /\d+(?:\.\d+)?/     on "1.5"    →  ver (0,3) also=num
url: /h:\S+/ opaque, num: /\d+/          on "h:a/12 34" →  url (0,6), text " ", num (7,9)
```

**Forcing.** When a composed row is chosen, its search is run again inside its own span with the same matcher `find` used, and every row that derivation took is chosen with it, at once. The derivation kept is the first, in the order `find` enumerates them (the tag's searches in order, `from` rows by position, an optional atom tried skipped before taken), that spans the row exactly, that its resolver accepts, and none of whose rows crosses a chosen row or lies inside a chosen opaque one; with none, the composed row is dropped. Forced composed rows are forced the same way, down the tree. A forced row skips the same-tag test and no other.

A forced row of the composed row's own tag is not a node: its own derivation is forced in its place, so the outermost row of a self-grown tag absorbs its chain.

```
list: from w, forward [sp, w]; from list, forward [sp, w as last]     on "a b c"
  →  list (0,5) last=w(4,5) › w (0,1), sp (1,2), w (2,3), sp (3,4), w (4,5)
```

**Roles and values.** A composed node's `attrs[as]` is the node its kept derivation took for that atom, or the text a regex atom matched, or the text of an absorbed row. A node keeps the roles and the value of its own tag, not of its twins', so put the tag that carries the detail first. `value` is on nodes whose tag resolves, worked out bottom-up with the same resolvers on the same normalised text. The value a role hands to a resolver is the one `find` gave it: that of the row's first derivation, by pass and then by order. A resolver that refuses in `dom` what it accepted in `find` is a bug, and `dom` throws naming the tag and the span.

```
price: from n, back [rx /€ ?/ as currency]     on "€ 5"   →  price (0,3) currency="€ " › text "€ ", n (2,3)
```

**Water.** The chosen rows nest by containment, and every stretch of text no chosen row covers becomes water. So the **leaves** (nodes with no children) cover the text exactly once, in order, and joining them gives the text back; no two nodes cross. The root is `doc`, spanning the whole text and carrying it in `text`, and each node carries its tag's `fate`, so the tree is all the fold needs: a tree that went through `JSON.stringify` and back folds the same.

`dom` throws when the chart holds a tag the conf does not declare (a chart of another conf) or a row that does not fall on a boundary of the text (a chart of another text). The decisions behind forcing are in [forcing-absorbs-own-tag](../decisions/forcing-absorbs-own-tag.md), [outer-wins-same-tag](../decisions/outer-wins-same-tag.md) and [a-twin-counts-in-outer-wins](../decisions/a-twin-counts-in-outer-wins.md); the one behind opaque tags is in [an-opaque-tag-closes-its-inside](../decisions/an-opaque-tag-closes-its-inside.md), and the one behind the value of a role is in [a-role-takes-the-value-find-gave](../decisions/a-role-takes-the-value-find-gave.md).

## Why a row is not in the tree

`why(text, chart, conf)` says what selection did with every row of the chart but `^` and `$`, in the chart's order. It runs the selection `dom` runs, so the two always agree, and like `dom` it throws on the chart of another text or conf. All spans are in your original string.

```ts
type Why = {
  row: Row;
  outcome: 'node' | 'twin' | 'crosses' | 'inside' | 'blocked';
  by?: Row;      // the row that decided it
  needs?: Row;   // on `blocked` only
  took?: Row[];  // on a composed row only
};
```

| outcome | the row | `by` |
|---|---|---|
| `node` | is a node | the row whose forcing chose it; absent when the walk did |
| `twin` | is in a node's `also` | that node's row |
| `crosses` | crosses a chosen row | that row |
| `inside` | is inside a row of its tag, a twin of its tag or an opaque row | that row |
| `blocked` | is composed, and each of its derivations takes a row that crosses a chosen one or is inside an opaque one | the chosen row that stopped the last one; `needs` is the row it stopped |

`took` is the rows of one derivation, its `from` row first: on a node, the derivation the tree kept; on any other row, its first.

With `ver` and `num` both on `1.5`, as above:

```ts
import { compile, find, why } from 'fewrd';

const { conf: numbers } = compile({ version: 'numbers@1', tags: { ver: { rx: '/\\d+\\.\\d+/' }, num: { rx: '/\\d+(?:\\.\\d+)?/' } } });
for (const { row, outcome, by } of why('1.5', find('1.5', numbers), numbers)) {
  console.log(`${row[0]} (${row[1]}) ${outcome}${by ? ` ${by[0]} (${by[1]})` : ''}`);
}
```

```output
num (0,3) twin ver (0,3)
ver (0,3) node
num (2,3) inside num (0,3)
```

`why` explains rows, and never why there is no row somewhere; the reason is in [why-explains-rows](../decisions/why-explains-rows.md). It derives dropped rows too, so a composed row that was added to a chart by hand and has no derivation makes it throw, even where `dom` dropped the row unread.
