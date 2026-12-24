# Architecture

fewrd is two halves with plain data between them. The **finding half** turns a text and a conf into a chart and chooses nothing. The **DOM half** turns the text, the chart and the conf into one tree, and folds it. The chart and the tree, the two results, are plain data that survive `JSON.stringify`; the compiled conf carries `RegExp`s and resolver functions, the fold is a function, and `hidden` answers with a `Set` of nodes.

## The pipeline

```
conf.json ──compile──▶ Conf (RegExp, Resolve)          errors: { path, tag, message }[]
                         │
text ──normalise──▶ copy + boundary map (at)
                         │
                         ▼
        find:  root scan ─▶ pass ─▶ pass ─▶ … ─▶ fixpoint     (derive on the copy)
                         │   spans mapped back through at, once
                         ▼
                       Chart            JSON; cacheable by (text, conf.version, fewrd version)
                         │
text + Chart + Conf ─────┤
                         ▼
        dom:   normalise again ─▶ map rows into the copy ─▶ select, forcing each composed row
               as it is chosen (derive again) ─▶ values ─▶ tree by containment ─▶ roles ─▶ water
                         │
                         ▼
                   Node (doc)           JSON; carries the text and every fate
                         │
Fold ────────────────────┤
                         ▼
        hidden(doc, fold) ─▶ Set<Node>          gist(doc, fold) ─▶ string
```

`why` takes what `dom` takes and stops after selection: it returns what the walk did with each row, and builds no tree.

## The modules

Each file in `src/` owns one job. Only `Chart` is a class.

- `conf.ts`: The conf's types (`Conf`, `Tag`, `Search`, `Atom`, `Fate`, `Resolve`, `CompileError`) and `compile`. Owns validation, `%{NAME}` splicing, the reserved names and resolver lookup by name. Never throws. The data form and the compiled form are one type with two parameters, `Conf<string, string>` and `Conf<RegExp, Resolve>`.
- `normalise.ts`: The normalised copy: each character with its marks in NFKC, dash variants to `-`, curly quotes to straight, every whitespace run to one space; a code unit under 0x80 with no mark on it takes a fast path, since none of the rules changes it but whitespace. Returns the copy and its boundary map, and owns `isBoundary`, which says whether a boundary of the copy is one of the original. Internal.
- `chart.ts`: `Chart`, `Span`, `Row`, `rel` and the Allen relations, and `edges`. The one owner of row lookups: the chart's queries for one row at a time, `edges` for every row at an edge, which is what the matcher needs.
- `derive.ts`: The matcher, shared by both halves, and `pinned`, the regex variants it needs (scan, back, forward, whole), cached per `RegExp`. Internal.
- `passes.ts`: The pass loop, from the root rows to the fixpoint, and the value of each row. Internal: `find.ts` is re-exported whole, so the loop has a file of its own.
- `find.ts`: `find`: the root scan with its word guard, and the mapping of every row back to the original.
- `select.ts`: Selection: the mapping of the chart into the copy, the walk (indexed, with a trail to undo it), forcing, derivations and values. `dom` and `why` both run it; it takes notes on what it did with each row only when `why` asks. Internal.
- `dom.ts`: `Node` and `dom`: the tree, roles and water, from what selection chose.
- `why.ts`: `Why` and `why`: what selection did with every row, from its notes, in original coordinates.
- `fold.ts`: `Fold`, `hidden` and `gist`. Reads the tree alone: no conf, no chart.
- `playground.ts`: `mount` and its option types: the playground, plain DOM, its CSS injected as a string. Its design is in [playground.md](playground.md).
- `grid.ts`: The playground's pure parts: wrapping, lanes, per-line segments, the tree as lines, the greyed spans, the band palette slots, the popover's lines from a `Why`. Internal; the playground and its tests import it.
- `index.ts`: The main entry: re-exports `conf.ts`, `chart.ts`, `find.ts`, `dom.ts`, `why.ts` and `fold.ts`.

Outside `src/`:

- `conf.schema.json`: The schema of a conf, published with the package. `test/schema.test.ts` holds it to the verdicts of `compile`.
- `confs/` and `cases/`: The two domain confs as JSON, with their resolvers in TypeScript, and their cases. A domain is added there, never by changing `src/`.
- `test/`: What each file proves is in [CONTRIBUTING.md](../CONTRIBUTING.md#tests).
- `lab/markdown/`: A test bench, not a feature: a conf that reads Markdown, checked against commonmark, to see what the conf's vocabulary can and cannot say. It has its own `package.json`, and nothing in it is published.
- `bench.ts`: Times `find` and `dom` apart over a `fewrd-play` conf folder and a file of texts.
- `playground/`: The page `pnpm dev` serves.
- `play/`: The separate `fewrd-play` package: `cli.ts`, the command, and `server.ts`, a localhost server for one conf folder.

## What is public

The package has two entries, and no other module can be imported:

- `fewrd` (`src/index.ts`): `compile`, `find`, `dom`, `why`, `hidden`, `gist`, `Chart`, `rel`, `edges`, and the types `Conf`, `Tag`, `Search`, `Atom`, `Fate`, `Resolve`, `CompileError`, `Span`, `Row`, `Edges`, `AllenRelation`, `Node`, `Why`, `Fold`.
- `fewrd/playground` (`src/playground.ts`): `mount`, `PlaygroundCase`, `PlaygroundConf`.

`derive.ts`, `grid.ts`, `normalise.ts`, `passes.ts` and `select.ts` are internal: bundled where they are used, never exported. `conf.schema.json` is published as a file for editors, not as an entry. The confs, cases and playground page stay in the repository.

## What crosses each boundary

| boundary | data | shape |
|---|---|---|
| author → `compile` | conf as data | JSON: `version`, `patterns`, `tags`; resolvers passed by name |
| `compile` → both halves | compiled conf | same shape, `RegExp`s and functions; tag key order kept |
| `find` → `dom`, caller, cache | `Chart` | tag → sorted, unique spans into the original text; `toJSON` and `Chart.from` |
| `dom` → fold, caller | `Node` | `doc` over the text, carrying it; nodes carry `fate`, `value`, `attrs`, `also` |
| `why` → caller | `Why[]` | one for each row but `^` and `$`, in the chart's order, spans into the original text |
| reader → fold | `Fold` | `(node) => boolean` |
| fold → caller | `Set<Node>`, `string` | the hidden nodes, the gist |

## The shared matcher

`derive(text, edges, valueOf, search, from, emit, whole)` runs one search from one row and calls `emit` for every derivation, with its span, the role values a resolver sees, and the steps it took (each row taken, and the text of each regex atom that has `as`). It is a depth-first enumeration over the atoms: a tag atom tries every row that meets the cursor, an optional atom is tried skipped and taken, and a regex atom stays pending until the next taken atom fixes its span, or until the end, where it is matched sticky going forward or pinned to the cursor going back. A same atom compares the text at the cursor with that of a row that ends where the `from` row starts. That row lies outside the span, so `whole` gives the edges of the whole chart, built only when a same atom asks.

`find` runs it over the whole chart, once per search per `from` row, in each pass that can feed the search. `dom` runs it again inside one chosen row's span, over only the rows inside it, to recover a derivation to force and the roles to bind. One matcher means the two halves cannot disagree about what a search can take.

## The pass loop

Pass zero is the root scan: each root tag's pattern, in its scan variant, over the whole copy, resuming one code point after each match's start, rejecting zero-length matches, matches that cut a word, and matches the tag's resolver refuses. Each later pass runs the searches of every tag (tags in code-unit order of their names, so key order cannot matter) from the rows of the `from` tag, and adds what it found once it is over, in the chart's order, so first derivations come in a fixed order and every resolver sees the same roles. A row already present is ignored, so when a pass adds nothing the loop stops. It always stops: a row is a tag and a span inside the text, so there are finitely many.

The chart grows in place: the rows, each tag's spans and the edge index are sorted lists that a pass's rows are inserted into, so nothing is rebuilt per pass. A pass runs a search only if the pass before added a row of a tag it reads: its `from`, or a tag one of its atoms names (a `*` atom reads them all); pass one counts everything the root scan found. This is the semi-naive step. When a tag its atoms name grew, a search runs from every `from` row, since an old row may now reach a new one; when only its `from` tag grew, it runs from the new rows alone, since the old ones gave all they had. What a same atom repeats is a root tag's row, there before the first pass, so it is not among the tags a search reads. Rows are keyed by number for the duplicate test and the value map. `Chart` is built once, at the end, by `with`, which sorts and drops equal neighbours.

## The normalised copy and the coordinate mapping

Matching runs on the copy, so a conf can say `-` and mean every dash, and one space and mean any run of whitespace. `normalise` returns the copy and `at`, which gives for each boundary of the copy (one per UTF-16 unit, plus the end) the boundary of the original it came from; a character, a code point with the marks on it, maps every boundary inside its normal form to its start. So a boundary of the copy is a boundary of the original when its entry in `at` differs from the one before.

`find` works on the copy throughout and maps every span back through `at` once, at the end, so the chart is in original coordinates. It makes no row with an edge inside a character, so each edge maps back to one place. `dom` receives the original text and the chart, normalises again, and maps each edge to that place. A row that falls on no boundary means the chart belongs to another text, and `dom` throws. Selection, forcing and values work on the copy; nodes are built back in original coordinates. Resolvers therefore always see normalised text.

## Selection

`dom` walks the candidates in one fixed order and keeps a `chosen` set that never holds two rows that cross, nor two on one span (the second is a twin). Every test the walk makes is answered from an index of that set:

- **by span**: one lookup says a row is chosen already, or that it has a twin there;
- **by tag**: the same-tag test scans only that tag's chosen rows and its twins;
- **by edge**: two arrays over the copy's boundaries hold, at each one, the furthest end of the chosen rows starting there and the earliest start of those ending there; a row crosses the set when one of its inner boundaries has a chosen edge reaching outside it, so the test walks the boundaries inside the row;
- **by opaque row**: the chosen rows of opaque tags are a list of their own, and a row strictly inside one is dropped. A row joins it once its own derivation is in, which is how that derivation gets inside.

Forcing chooses rows it may have to give back. Every change to the selection, the indexes included, pushes its inverse on a trail, and giving back is popping to a mark. Rows are the one object `all` holds, so derivations, values and twins are maps by row identity, and there are no string keys.

To derive a composed row again, the rows inside it are found by bisection, since the chart is sorted by start, and a derivation starts only from the `from` rows that share the edge the search keeps: the start going forward, the end going back.

`why` runs the same walk and gives it a map for its notes: the outcome of each row, the row that decided it and, for a row whose derivations all failed, the last crossing met. The last is the one that counts, since a derivation may fail and another recover. `dom` gives no map, and the walk then skips the search for the row in the way.

## Values

Resolvers are asked in both halves. In `find` they filter: a row whose resolver returns `null` is not a row, and the values of accepted rows live in a map for the length of the call, so a role bound to such a row gives the next resolver its value: that of the row's first derivation, by pass and then by order. In `dom` a node's value is that of the derivation the tree kept, and a role takes the value `find` gave. For a root row that is its resolver's answer. For a composed row that resolves, `dom` runs the passes again from the chart's root rows, at most once and only when a role asks. See [resolvers-filter-then-value](decisions/resolvers-filter-then-value.md) and [a-role-takes-the-value-find-gave](decisions/a-role-takes-the-value-find-gave.md).

## Ceilings

Simplifications that are right at subject length and wrong past it. Each is marked in the code with a `ponytail:` comment naming the upgrade; that list is this list.

- **Chart queries** (`chart.ts`): `has` and `before` scan a tag's sorted list and `after` binary-searches it; `*` visits every tag. Index by position if subjects grow.
- **Pinned back regexes** (`derive.ts`, `pinned`): a regex atom going back runs on the whole prefix, rescanning it on every attempt, and a lookahead in it cannot see past the cursor.
- **The matcher** (`derive.ts`, `derive`): exponential in the optional atoms of one search; a `*` atom on a search that grows from its own tag makes the chart quadratic in the text; a regex atom between two atoms scans every row on its far side.
- **Selection** (`select.ts`): the crossing test walks the boundaries inside the row, O(its length), the same-tag test scans the chosen rows and the twins of that tag, the opaque test every chosen opaque row, and every derivation of a composed row is enumerated. An interval tree if subjects grow.
- **Explaining** (`why.ts`): every composed row of the chart is derived, dropped ones included, so a long list costs far more than its tree (80 words: some 130 ms against 8). Derive on demand, a row at a time, if a reader needs one row of a long text.
- **The chart in `find`** (`passes.ts`): each insert into a sorted list is a splice, O(rows); rows come sorted in batches, so most inserts append.
- **The playground** (`playground.ts`): the case is found again on every keystroke, with no debounce; a character outside the BMP takes two positions but one glyph, so bands after it drift by one cell; a newline in a text is not handled; the tree is not keyboard-navigable (the bands are).

## Open and parked

**Open:** whether the root scan should keep advancing by one ([root-scan-advances-by-one](decisions/root-scan-advances-by-one.md)).

**Parked**, decided not to do now and not to be designed around:

- `not` on `*`, any tag but some;
- name globs in tag atoms, such as `cig-*`;
- a twin-rule table, per-pair rules for twins;
- `glued`, a root match allowed to cut a word;
- HTML output from fewrd, which [the vision](vision.md) excludes today: taking it up means amending the vision first;
- publishing `fewrd-play` 0.2.0: npm has 0.1.0, which opens the books of fewrd 0.3.0; replacing it is its own act.
