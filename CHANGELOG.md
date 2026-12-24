# Changelog

## Unreleased

`fewrd-play` 0.2.0 is on npm. It opens the conf of fewrd 1.0 and later; 0.1.0 opened the books of 0.3.0.

Documentation only: [the principles](docs/principles.md) and [the vision](docs/vision.md) now name the fewrd version among the things a cached chart depends on.

## 1.1.0

**Drop every chart you cached with an earlier version.** The chart of a text that holds `…`, `½`, an emoji or an accent typed as a letter and a mark may differ now under the same `conf.version`, and an old one can give a wrong tree or make `dom` throw. Put the fewrd version in the key from now on: see [Cache a chart](docs/how-to/cache-a-chart.md).

The functions of 1.0 keep their signatures. `find` and `dom` are corrected, a conf can say three things more, and a new function, `why`, says what became of each row.

### Fixed

- A row starts and ends where a character of your text does. Before, an edge could fall inside a character that normalisation expands: `dom` threw on `Prot. n. 0018842 del 12/09/2026… - Saldo`, and the amount in `Invoice $1,250.00😀 paid` read as nonsense.
- An accent typed as a letter and a mark is found like the single letter, as the rules promised.
- A role takes the value `find` gave the row. A composed row with two derivations could have one value in `find` and another in `dom`, which then threw.
- A row inside a twin of its own tag is no longer a node, so a tag no longer nests in itself that way.
- The common conf keeps a link whole: no other tag is a node inside one. Folding `ticket` used to leave `https://ci.example.com/browse/`, and folding `number` broke `https://ci.example.com/job/1284`. It also finds a phone number written without spaces.

### New

- `why(text, chart, conf)` answers for every row of the chart: a node, a twin or dropped, by which row, and what a composed row was built from. The playground's popover shows it. The rules are in [Why a row is not in the tree](docs/reference/tree.md#why-a-row-is-not-in-the-tree).
- A search may have only `from`: each row of that tag is a row of this one too. Two searches now say "the code, with its label if there is one", which no conf could say before.
- `opaque` on a tag: its rows are chosen before the others, and no other row gets inside one. The chart still holds the rows inside; the tree does not. The rule is in [The tree](docs/reference/tree.md).
- A `same` atom, `{ "same": "indent" }`: a search asks that what stood before its first row stands here too. The rule is in [The rules of finding](docs/reference/finding.md).
- A schema for the conf, `conf.schema.json`, ships with the package, and a conf may name it in `$schema`.
- `it-pa@5` finds a CIG, a CUP and a chapter without their labels, and a `cig` has a value. `common@4` carries the two corrections above.

### Before you upgrade

- A pattern is matched as you typed it, and the text it meets is composed. Type an accented letter in a pattern as one character: one typed as a letter and a mark used to match such texts and no longer does.
- `/\p{L}+/u` finds nothing in a word whose marks do not compose, as in Devanagari, where it used to find pieces. Write `/[\p{L}\p{M}]+/u`.
- A tag or a role named `__proto__` is a compile error. Such a tag used to vanish without a word.
- If you read codes from the chart of the common conf, skip those inside a `url` row: the tree leaves them out, the chart does not.
- If you fold by `node.tag`, remember that a bare code in `it-pa` is now a `cig` node with `cig-code` in its `also`: a policy that folded `cig-code` alone has to fold `cig`.

### Size and speed

The core grows from 7.0 to 8.1 kB gzipped. Real subjects take a few percent longer; a long list grown by a search from its own tag is far faster, some twenty times on 160 words.

### The project

The rules now have tests of their own: the reference's examples run, and seeded property tests hold random confs and texts to what the reference promises. `lab/markdown` is a test bench: a conf that reads Markdown, checked against commonmark, to see what a conf can say. It is not a feature and is not in the package; `opaque` and `same` came from it. The documents gain two how-to guides, [Cache a chart](docs/how-to/cache-a-chart.md) and [Test a conf](docs/how-to/test-a-conf.md), and [How fewrd works](docs/how-it-works.md) now names the pattern behind the engine.

## 1.0.2

The package now names Codeberg as its repository, and is published by a workflow that runs when a release tag reaches the GitHub mirror, with npm trusted publishing. The code is unchanged.

Documentation only: the API is unchanged, and so is every chart and tree. The README is now a landing page, and the documents are sorted by kind, as a tutorial, how-to guides, reference and explanation, in a map at [docs/README.md](docs/README.md). The rules of finding, selection and the fold move from the README to [docs/reference/](docs/reference/) and stay the single source of truth for `find`, `dom`, `hidden` and `gist`. "Rendering it yourself", which the 1.0.0 entry points to, is now [Render the tree as HTML](docs/how-to/render-html.md). New are a [tutorial](docs/tutorial.md), a guide to [writing a conf](docs/how-to/write-a-conf.md), the [writing style](docs/style.md) and [CONTRIBUTING.md](CONTRIBUTING.md). Every example in the documents now runs in the tests and must print what its page shows. The size badge now reads 7.0 kB, the gzipped size `pnpm build` reports for the core; it read 6.5.

## 1.0.1

Reading is about 2.6 times faster: on a corpus of 26,696 real subjects a read falls from 672 to 261 µs, `find` from 280 to 149 and `dom` from 392 to 112. The API is unchanged and every tree and chart is the same as before. The new `bench` script (`node bench.ts <conf-dir> [texts]`) times `find` and `dom` apart over a `fewrd-play` folder.

## 1.0.0

The rewrite. fewrd keeps its name and its purpose, finding what recurs in a string and letting a reader fold it away, and replaces almost everything else. The old engine found, chose among overlaps and cut the text in one pass; the new one works in two halves with plain data between them. `find` makes a chart of every row the conf can build and chooses nothing; `dom` chooses one reading and returns a tree; `hidden` and `gist` fold the tree. `fewrd-play` moves to 0.2.0 and requires fewrd 1.0.0.

### What replaced what

| 0.3.0 | now |
|---|---|
| a book of recipes (`BookData`, `Book`, `Recipe`) | a conf of tags (`Conf`, `Tag`) |
| `defs` | `patterns` |
| `recipes[]`, in priority order, each with an `entity` | `tags`, an object keyed by tag name; key order is the priority |
| a recipe's `anchor` | a root tag's `rx` |
| `left` / `right` neighbours, each with a `part` | a composed tag's `search`: `back` or `forward` from a `from` tag, through atoms, each with an optional `as` |
| `requires` | an atom that is not `optional` |
| `rest` | a regex atom running to `$`: `{ "rx": "/.+/u", "as": "body" }, { "tag": "$" }` |
| `read(text, book)` returning `Cuts` | `find(text, conf)` returning a `Chart`, then `dom(text, chart, conf)` returning a `Node` tree |
| `Mention`, `Leaf` | `Node`; the tree's leaves partition the text as `Cuts.leaves` did |
| the six rules of the old README | the six rules of finding, and the rules of selection and of the fold |
| separator fate on built-in separators | a tag with `"fate": "separator"` |
| a book's `connectors` list (on a branch that never shipped) | a tag with `"fate": "connector"` |
| brackets found by the engine | a tag with `"fate": "bracket"` |
| `gist(cuts, fold)`, `Fold` over mentions | `gist(doc, fold)`, `Fold` over nodes |
| `shown(cuts, fold)`, one boolean per leaf | `hidden(doc, fold)`, the set of nodes the fold drops |
| `html(cuts, fold)` | your own walk of the tree, a few lines (see the README's "Rendering it yourself") |
| compile errors `{ path, recipe, entity, message }` | `{ path, tag, message }` |
| `mount(el, { data, resolvers, cases, fold, save })` or `{ book, … }` | `mount(el, { confs, cases })`, every case naming its conf |
| `fewrd-play` on `book.json`, with a save button | `fewrd-play` on `conf.json`, writing nothing |

### Upgrading from 0.3.0

- Rewrite each book as a conf. Each recipe's anchor becomes a root tag; each neighbour becomes a root tag of its own plus an atom in a search from the anchor's tag; the recipe's entity becomes the composed tag. Put separators, connectors and brackets in the conf as tags with a fate.
- Order alternatives longest-first (`protocollo|prot`): a match the word guard rejects is not retried shorter.
- Replace `read` with `find` and `dom`, and cache the chart by text and `conf.version` if you cached `Cuts`.
- Read values from `node.value` instead of `mention.value`, and parts from `node.attrs[as]`, which holds a node or a string.
- Write your fold over `node.tag` instead of `mention.entity`.
- Make resolvers pure: they are asked in `find` to filter and in `dom` for the value, and see normalised text in both. Their argument is `{ value, ...roles }`.
- Replace `html` with your own renderer over `hidden`, and `shown` with membership in `hidden`.
- Read compile errors as `{ path, tag, message }`.
- Call `mount(el, { confs, cases })`, with each case naming its conf; there is no `save`.
- For `fewrd-play`, rename `book.json` to `conf.json`; the page no longer writes it back.
- Drop `$schema` and `book.schema.json`, and `glued` (parked).

### New

- The chart: an immutable, JSON-round-tripping map from tag to sorted, unique rows, with `has`, `after`, `before`, `spans`, `all`, `size`, `edges` and `with`; `rel` for the Allen relation of two spans.
- Composition to a fixpoint: searches grow from the rows of any tag, their own included, so repetition, and composed tags grown from other composed tags, need no special construct.
- Twins: two tags on one span become one node, the other tags in `also`.
- Roles: `as` binds what an atom took, handed to resolvers and kept on the node.
- The bracket fate, and the four rules of the fold on the tree alone: a tree parsed back from JSON folds the same.
- `doc` and `text` as reserved tag names; unknown keys, reserved roles, an optional outermost atom and two regex atoms that could meet are compile errors.
- Two domain confs as data, `confs/it-pa.json` and `confs/common.json`, with twenty-one cases, each carrying the fold it is read with and the gist expected.
- A redesigned playground: one case at a time on a character grid, every row an underline in lanes, the tree linked to the grid, tag chips that light and fold, the conf as a pane or a drawer, light and dark themes.
- Documents: the vision, the principles, the architecture, the glossary, the decisions and the playground's design, under `docs/`.

## 0.3.0 (2026-09-28, tag `v0.3.0`)

`fewrd-play`, a separate dev-only package under `play/`, opens a local book folder (`book.json`, `cases.json`, an optional `cases.local.json` and `resolvers.ts`) in the playground, served on localhost from the `fewrd` installed next to it, with `.ts` served type-stripped and the book written back on save. `fewrd/playground` gained an optional `save` hook for it.

## 0.2.0 (2026-09-28, tag `v0.2.0`)

Books became data: `compile(data, { resolvers })` turned a book written as JSON into a `Book`, with patterns as `"/source/flags"`, shared `defs` spliced as `%{NAME}`, resolvers by name, and errors reported per recipe without throwing; `book.schema.json` shipped for editor validation. The playground became a public entry, `fewrd/playground`, with `mount` editing the JSON live. A generic demo book for inbox lines joined the Italian one, the package became the minified library alone, and the project took the MIT license.

## 0.1.0 (2026-09-28, tag `v0.1.0`)

The first release: `read` a string with a book of recipes, strict anchors grown greedily through the words around them, into an ordered index, `Cuts`, rendered folded or whole by `gist`, `html` and `shown`. It came with the Italian public-administration book (protocol, CIG, CUP, chapter, amount, date, capitals, quotations) and a playground.
