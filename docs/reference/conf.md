# The conf

A conf is JSON, so it diffs, reviews and validates like any config. Its top level has four keys:

| key | holds |
|---|---|
| `version` | Required. Keys a cached chart: change it whenever a change to the conf, or to a resolver, can change what `find` returns. |
| `patterns` | Named regular-expression sources, spliced into other patterns as `%{NAME}`. |
| `tags` | Required. A map from tag name to tag. Its key order is a priority, read in one place only (below). |
| `$schema` | Where the conf's schema is, for the editor. `compile` ignores it. |

**The schema** ships with the package. With `"$schema": "./node_modules/fewrd/conf.schema.json"` in the conf, a path relative to the conf's own folder, an editor that reads JSON Schema completes the keys and marks a wrong one as you type. It cannot see an unknown tag, resolver or pattern name, a pattern that does not compile or atoms in an order that cannot work: `compile` does, and has the last word.

**Patterns** are regex literals in a string, `"/source/flags"`, and JSON doubles the backslashes. `%{NAME}` splices in a named pattern as one group, so an `a|b` inside never leaks out, and named patterns may use each other. `%\{` is a literal `%{`. A named pattern inside a `[…]` character class is not supported.

**A tag** has exactly one of `rx` and `search`. With `rx` it is a root tag, found by that pattern. With `search`, a list of searches, it is composed, as `protocol` is in the Italian conf (`confs/it-pa.json`):

```json
"serial":    { "rx": "/\\d{7}(?:\\/\\d{4})?/u" },
"prot-word": { "rx": "/numero\\s+protocollo|protocollo|prot\\.?|rif\\.?/iu" },
"protocol":  { "resolve": "protocol", "search": [
  { "from": "serial", "back": [
    { "tag": "sep", "optional": true }, { "tag": "num-word", "optional": true }, { "tag": "sep", "optional": true },
    { "tag": "prot-word", "as": "label" }
  ] },
  { "from": "protocol", "back": [ { "tag": "sep", "optional": true }, { "tag": "channel", "as": "channel" } ] }
] }
```

**A search** starts from each row of its `from` tag and walks outward through a list of **atoms**, either `back` (leftward from the row's start, nearest atom first) or `forward` (rightward from its end), never both. With neither, each `from` row is a row of this tag too: that is how a tag says "the code, with its label if there is one", in two searches. The second search above grows a `protocol` from a `protocol`: that is how a channel in front of an already labelled number joins it, and how repetition is written in general.

**An atom** is one of:

| atom | takes |
|---|---|
| `{ "tag": "sep" }` | a row of that tag |
| `{ "tag": ["w", "n"] }` | a row of any tag in the list |
| `{ "rx": "/…/u" }` | a stretch of the text itself |
| `{ "same": "indent" }` | the same text as the `indent` row in front of the search's `from` row, once more |

The first two may carry `"as": "name"`, which binds what the atom took to a **role** of that name, and `"optional": true`, which lets the search try the sequence with and without the atom. The outermost atom (the last in the list) may not be optional, and two regex atoms may not meet (merge them into one pattern).

A **same** atom compares: it asks that what stood before the row stands here too, as the indentation of one item of a list does before the next. It names one root tag, takes neither `as` nor `optional`, goes only `forward` and may not follow a regex atom, whose stretch only a row can end. Where no row of its tag ends at the start of the `from` row, it takes nothing.

**Reserved names.** `^` is the start of the text, a row at `(0,0)`; `$` is its end, a row at `(n,n)`; `*` is any tag. All three are usable in atoms and none can be declared. `doc` and `text` are the tree's own tags (its root, and the text no row covers): they cannot be declared either, nor used in atoms. A role may not be called `value`, `^`, `$` or `*`. `__proto__` is no tag and no role either, since a JavaScript object loses that key.

**`resolve`** names a function you pass to `compile`, the only code a conf ever reaches. A **resolver** gets `{ value, ...roles }`, where `value` is the row's own text and each role is what its atom took: the value of the row if its tag resolves, the text otherwise. It returns a string, the row's value, or `null` for "not this tag after all". Resolvers see the [normalised text](finding.md), and they must be pure, since both halves ask them. Nothing in the JSON is evaluated.

**`weak`**, **`opaque`** and **`fate`** are read only when `dom` chooses. A `weak` tag's rows fill only what the others leave. An `opaque` tag, such as a link, is chosen before the others, and no other row gets inside it: a ticket number in an address is part of the address. A tag that is both waits as a weak one, then goes first among those. `fate` marks a tag the fold treats specially:

| fate | what it marks | what the fold does |
|---|---|---|
| `separator` | glue between words: spaces, dashes, commas | keeps the strongest one where it cut |
| `connector` | a word that joins what follows it on: `del`, `sul`, `per il` | folds it when what it joins folds |
| `bracket` | a pair of delimiters and what they hold, `"paren": { "rx": "/\\(.*?\\)/su", "fate": "bracket" }` | empties it when everything inside goes |

**Key order is priority.** When two rows tie in `dom`, the tag whose key comes earlier in `tags` wins. `find` never reads the order: reorder the keys and the chart is the same. JavaScript lists a key that is a whole number, such as `"7"`, before all others, so do not name a tag that way.

**Alternatives go longest-first.** The scan offers one match per start position, and a match the word guard rejects (one that would start or end inside a word, see [the rules of finding](finding.md)) is not retried shorter, so write `protocollo|prot`, never `prot|protocollo`.

**Compile errors** come back as a list of `{ path, tag, message }`, and `compile` never throws. A tag with any error is left out, every other tag keeps working, and a reference to a left-out tag finds nothing.

<details>
<summary>What the errors look like</summary>

```ts
import { compile } from 'fewrd';

const { conf, errors } = compile({
  version: 'shop@2',
  tags: {
    sku: { rx: '/%{SKU}/iu', resolve: 'uper' },
    price: { search: [{ from: 'amount', forward: [{ tag: 'cur', optinal: true }] }] },
    cur: { rx: '/€/u' },
  },
});
for (const e of errors) console.log(`${e.path} (${e.tag}): ${e.message}`);
console.log(Object.keys(conf.tags));
```

```output
tags.sku.rx (sku): unknown pattern %{SKU}
tags.sku.resolve (sku): unknown resolver "uper"
tags.price.search[0].from (price): unknown tag "amount"
tags.price.search[0].forward[0].optinal (price): unknown key "optinal"
[ 'cur' ]
```

The other errors it reports: a missing `version` or `tags`, a pattern name that is not letters, digits and `_`, a tag with both or neither of `rx` and `search`, a search with both `back` and `forward`, a pattern that is not `/source/flags` or that the regex engine rejects, a circular `%{NAME}`, a reserved name declared as a tag or used as a role, a `fate` that is none of the three, a wrong type, an optional outermost atom, two regex atoms that could meet, and a `same` atom that goes back, follows a regex atom or names a tag without `rx`.

</details>
