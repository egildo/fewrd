# Finish the deduction: the tasks

The work of [plan.md](plan.md), in order, for someone who has read the plan and nothing else of the round. Read [CONTRIBUTING.md](../../CONTRIBUTING.md), the [style](../../docs/style.md) and the [glossary](../../docs/glossary.md) first.

## Before you start

**The packages.** Four, and what each may touch:

| package | what | waits for | files |
|---|---|---|---|
| A | the engine: edges, values, speed | nothing | `src/` but `conf.ts`, `why.ts`, `index.ts`, `grid.ts` and `playground.ts`; documents; tests |
| B | the language: a search with only `from`, twins, the two confs | A | `src/conf.ts`, `src/select.ts`; `confs/`; `cases/`; documents; tests |
| C | the proof: `why` and the popover | B | `src/select.ts`, `src/why.ts`, `src/index.ts`, `src/grid.ts`, `src/playground.ts`; `docs/glossary.md`, `docs/architecture.md`, `docs/playground.md`, `docs/reference/tree.md`, one decision file; its two test files |
| D | the surface: schema, property tests, package | B | `conf.schema.json`, `package.json`, `vite.lib.ts`, `play/package.json`, `play/README.md`, `docs/reference/conf.md`; its two test files |

A, then B, then C and D. C and D share no file and can run at the same time, each in its own worktree cut from B's last commit, so that neither sees the other half-done. Nothing else can run in parallel: A, B and C all edit `src/select.ts`, the glossary and the architecture.

**The prototype.** The finished engine, with every test below passing, is in `/private/tmp/claude-501/s/006888795475/scratchpad/review/`. That is a temporary folder: if it is gone, the rules in this file are enough to write the code again.

| folder | holds |
|---|---|
| `stages/1/src/` | `src/` after package A |
| `stages/2/` | `src/`, `confs/`, `cases/` and `test/` after package B |
| `merged/` | everything after C and D, but the documents: there only the examples of `finding.md` and `tree.md` are changed |
| `witness.ts` | prints every witness named here: `node witness.ts <a checkout>` |
| `check.ts` | compares an engine with a naive one written from the rules, `oracle.ts`, on random confs: `node check.ts <src folder, absolute> 60000`. It calls `why`, so it runs from package C on |
| `../engine/diff.ts` | compares two engines on the cases, on shuffled cases and on random confs: `node diff.ts <src> <src> 30000` |
| `../engine/bench2.ts` | times two engines, interleaved: `node bench2.ts <src> <src>` |

Copy the code from there, read it against the rules here, and change it where you can say why. Do not copy a whole test file over one that has changed since: add the tests named.

**In every package.** The documents change first, in their own commit, then the code. `pnpm typecheck`, `pnpm test` and `pnpm build` pass at the end of each task marked with a commit. No `any`, no `@ts-ignore`, no dependency. Never rewrite a settled decision file; an open one changes only its status line. Do not touch `docs/principles.md`, `docs/vision.md`, the version in `package.json`, `CHANGELOG.md` or the branch `lab/markdown`. Do not push, tag or publish.

## Package A: the engine

### A1. The documents

Files: `docs/reference/finding.md`, `docs/reference/tree.md`, `docs/reference/conf.md`, `docs/architecture.md`, `docs/glossary.md`, and two new files in `docs/decisions/`.

**`finding.md`.** In the first paragraph, after "every run of whitespace as one space)", the copy gets its definition of a character. Add after that paragraph:

> A character is normalised with the marks on it, so `e` followed by U+0301 is `é`, however it was typed. A pattern is matched as it is written, against the copy: write `-`, `'`, `...` and `No`, since `–`, `’`, `…` and `№` are never in it, and type an accented letter as one character.

In "Every match of every root tag is a row", after the word guard, add: "a match may not start or end inside a character that normalisation expanded (`½` reads as `1⁄2`, and its `1` is not a row)". In "Searches run from rows", add: "The same holds for the edges of a composed row." In "Atoms meet the cursor", after "it must match exactly the gap up to the row the next atom takes", add: "and it sees that gap alone, so a lookahead in it cannot see the row beyond". Add the example, under `sep`:

```
n: /\d+/        on "ab½"         →  n                          ("½" reads as "1⁄2", and "1" is not the whole of it)
```

**`tree.md`.** Under **Order**, "the longer span first" becomes "the longer span first, counted on the normalised copy, where a run of spaces is one". Under **Roles and values**, add: "The value a role hands to a resolver is the one `find` gave it: that of the row's first derivation, by pass and then by order." Write the children of the `list` example like the others, so that one format covers the page: `list (0,5) last=w(4,5) › w (0,1), sp (1,2), w (2,3), sp (3,4), w (4,5)`.

**`conf.md`.** Under **Key order is priority**, add: "JavaScript lists a key that is a whole number, such as `"7"`, before all others, so do not name a tag that way."

**`docs/decisions/rows-end-where-characters-do.md`**, settled, December 2026. Context: `…`, `½` and an emoji take several positions in the copy and one in the original; a row could end between them, and mapping it back gave it another span, or none, so `dom` threw on a chart `find` had just made. Decision: `normalise` works on a character with its marks; neither a root match nor a composed row may have an edge inside one. Consequences: decomposed accents are found; a digit inside `½` is not; the chart of such a text changes though `conf.version` does not, so a chart cached by an earlier fewrd must be dropped; a pattern is not normalised, since composing `e` + U+0301 + `?` would change its meaning.

**`docs/decisions/a-role-takes-the-value-find-gave.md`**, settled, December 2026. It extends [resolvers-filter-then-value](../../docs/decisions/resolvers-filter-then-value.md), which stays as it is. Context: a row with two derivations may have two values; `find` kept the first by pass, `dom` took the first in the order of the searches, and a resolver could refuse in `dom` what it had accepted. Decision: a role takes the value `find` gave; `dom` runs the passes again to know it, at most once, and only when a role reads a composed row that resolves. The node's own `value` is still that of the derivation the tree kept. Refused: storing the value, or the pass, in the chart.

**`architecture.md`.** The modules: `normalise.ts` also owns `isBoundary`; new `passes.ts` ("The pass loop, from the root rows to the fixpoint, and the value of each row. Internal: `find.ts` is re-exported whole, so the loop has a file of its own."); `find.ts` is the root scan, its word guard and the mapping back; new `select.ts` ("Selection: the mapping of the chart into the copy, the walk, forcing, derivations and values. Internal."); `dom.ts` is `Node`, the tree, roles and water. Add both to the list of internal files. **The pass loop:** replace the sentences from "This is the semi-naive step" to "through an atom" with: "This is the semi-naive step. When a tag its atoms name grew, a search runs from every `from` row, since an old row may now reach a new one; when only its `from` tag grew, it runs from the new rows alone, since the old ones gave all they had." **The mapping:** a copy boundary is a boundary of the original when its entry in `at` differs from the one before; `find` makes no row with an edge elsewhere, so each edge maps back to one place. **Selection:** the rows inside a row are found by bisection, and a derivation starts only from `from` rows that share the edge the search keeps. **Values:** say what the decision says. **Ceilings:** delete "The coordinate mapping"; the chart in `find` moves to `passes.ts` and loses its last sentence; selection moves to `select.ts`.

**`glossary.md`.** *normalised copy*: "The text as the engine matches it: each character with its marks in NFKC, dashes as `-`, straight quotes, whitespace runs as one space, with a boundary map back to the original." *word guard*: `cutsWord` in `src/find.ts`. *pass*: "One round of `find`: every search that the round before gave something new to take. Pass zero is the root scan. `passes` in `src/passes.ts`." *selection* and *forcing* point to `src/select.ts`.

Commit: `docs: rows end where characters do, a role takes the value find gave`.

### A2. The code

Start from `stages/1/src/`: `normalise.ts`, `passes.ts`, `find.ts`, `derive.ts`, `select.ts`, `dom.ts`. No other source file changes, but `chart.ts`, where the `ponytail:` note leaves the doc comment of the class for a `//` comment.

The semantics, exactly:

1. **A character** is `/\s|[^](?:(?!\p{Variation_Selector})[\p{M}\u1160-\u11FF\uFF9E\uFF9F])*/uy`: one whitespace, or one code point and the marks, Hangul vowels and finals, and half-width voicing that follow it. A variation selector is left out, so `葛` before U+E0100 is still `葛`. A mark after a space stays on its own. The ASCII fast path is taken only when the next code unit is below U+0300. A whole character is normalised at once, and every copy boundary inside it maps to its start.
2. **`isBoundary(at, j)`** is `at[j] !== at[j - 1]`. A root match and a composed row are dropped when either edge fails it.
3. **The word guard** rejects an edge between two letters or digits, `(?<=[\p{L}\p{N}])(?=[\p{L}\p{N}])` with the `u` flag at that position. Half a surrogate pair is not a letter, and must not throw.
4. **`passes(copy, conf, roots)`** returns the rows and `valueOf(row)`. A search runs from every `from` row when a tag its atoms name grew (`*` names them all), and from the new `from` rows otherwise. A row already accepted keeps its first value.
5. **A role's value** in `select`: for a root row, its resolver's answer; for a composed row that resolves, `passes` run again from the chart's root rows, once and only when asked. The matcher asks for a value only when the atom has `as`.

As built: `valueOf` of `passes` answers only for a composed row that resolves and that the passes made; for any other `select` derives the row, so that a refusal in `dom` names the tag that refused, where the prototype handed on the text. Package C starts from the `select.ts` of B and keeps this.

Tests, from `merged/test/`, each failing on 1.0.2 unless marked:

- `normalise.test.ts`: the five tests from "a character is normalised with the marks on it" on. Witnesses: `perche` + U+0301; `a ½`; `dell´anno 5`; `x` + U+0301; `葛` + U+E0100 (passes on 1.0.2; the first prototype lost it); `x𐐨 𐐨x x`; `\uDE00abc` (the same).
- `find.test.ts`: "no composed row has an edge inside an expanded character" (`a…`); "a row that only an atom can reach is found when the from row is old" (passes on 1.0.2; it fails if rule 4 runs from the new rows alone).
- `dom.test.ts`: "a role takes the value find gave the row"; "dom reads the chart find made when an expanded character follows a resolved row" (`12… 34😀 56½`).
- `it-pa.test.ts` and `common.test.ts`: `dom` on `Prot. n. 0018842 del 12/09/2026… - Saldo` does not throw and gives a `date` of `2026-09-12`; `Invoice $1,250.00😀 paid` gives a `money` of `1250.00 USD`. These two are not in the prototype's tests; write them.
- `rules.test.ts`, new: the examples of the reference, run. Leave out the row `ref #1 #2` and the second `1.5`, which are B's.

**Done when** all 265 existing tests pass unchanged; `diff.ts` between 1.0.2 and the new `src/` shows no chart that differs and only trees whose value differs; `bench2.ts` shows the real cases level with 1.0.2, within noise. The prototype: common 25.6 → 25.7 µs in `find` and 18.9 → 17.7 in `dom`; Italian 39.7 → 39.8 and 29.8 → 28.1; a list of 160 words 3,300 → 38 ms and 475 → 53 ms.

Commits: `fix: a row's edge is an edge of the original`, `fix: a role takes the value find gave it`, `perf: only the new rows, and bisection in selection`, `test(docs): the reference's rules run`. One commit is fine if the parts do not separate cleanly.

## Package B: the language

### B1. The documents

**`docs/decisions/a-search-may-have-only-from.md`**, settled, December 2026. Context: the witnesses of [optional-labels](../../docs/decisions/optional-labels.md). Decision: a search has at most one of `back` and `forward`; with neither, it yields a row of its tag on the span of each `from` row. Consequences: `cig` is a labelled code or a bare one, written as two searches; the bare one is a twin of its code, and the tag whose key comes first makes the node; a node keeps the roles of its own derivation and not of its twins', and its own value, so the tag that carries the detail goes first and needs a resolver of its own if the code had a value; used where the code is evidence enough, and not where the label is (`provvedimento`, `version-ref`). Refused: `rx` and `search` on one tag, an optional outermost atom, optional groups.

**`docs/decisions/a-twin-counts-in-outer-wins.md`**, settled, December 2026. It extends [outer-wins-same-tag](../../docs/decisions/outer-wins-same-tag.md), which stays as it is. Context: `ver` and `num` on `1.5`: `num (0,3)` is a twin of `ver`, and `num (2,3)` became a node inside a node that already says `num`. Decision: a row inside a node that carries its tag in `also` is dropped, as inside a node of that tag. It also records what the older file does not say: a row chosen by forcing skips this test, so a tag can still sit inside its own tag when a composed row between them was built from it (`(x(y)`, in the tests).

**`docs/decisions/optional-labels.md`**: the status line only: "**Status:** settled in December 2026 by [a-search-may-have-only-from](a-search-may-have-only-from.md)."

**`conf.md`.** Replace the first sentence of "A search" with:

> **A search** starts from each row of its `from` tag and walks outward through a list of **atoms**, either `back` (leftward from the row's start, nearest atom first) or `forward` (rightward from its end), never both. With neither, each `from` row is a row of this tag too: that is how a tag says "the code, with its label if there is one", in two searches.

In **Reserved names**, `__proto__` is no tag and no role either, since a JavaScript object loses that key. In the list of errors, "a search with both or neither of `back` and `forward`" becomes "a search with both `back` and `forward`".

**`finding.md`.** In "Searches run from rows", add: "A search with only `from` takes nothing more, and yields its own tag on the same span." And the example:

```
ref: from num, back [sp optional, lbl]; from num     on "ref #1 #2"
                                             →  ref (0,6) (4,6) (7,9)
```

**`tree.md`.** Under **Take or drop**: "A row inside a chosen row of the same tag, or inside a node that has the tag in `also`, is dropped too: the outer wins". Under **Forcing**: "A forced row skips the same-tag test and no other." Under **Roles and values**: "A node keeps the roles and the value of its own tag, not of its twins', so put the tag that carries the detail first." Link the new decision at the foot, and add under the `code` example:

```
ver: /\d+\.\d+/, num: /\d+(?:\.\d+)?/     on "1.5"    →  ver (0,3) also=num
```

**`glossary.md`.** *search*: "One way of building a composed tag: a `from` tag, and at most one list of atoms, walked `back` or `forward` from each of its rows. With only `from`, each of its rows is a row of the composed tag too." *the reserved names*: add `__proto__`, neither a tag nor a role. *version*: the example is `it-pa@5`.

**`architecture.md`.** Selection, "by tag": the index holds the chosen rows and the twins of the tag. Under "Open and parked", optional labels are no longer open.

Commit: `docs: a search may have only from, a twin counts in outer-wins`.

### B2. The code

Start from `stages/2/src/conf.ts` and `stages/2/src/select.ts`.

- `conf.ts`: with both `back` and `forward`, the error at the search's path is `must have at most one of back and forward`. With neither, no error. The matcher needs no change: no atoms means one derivation, on the `from` row's own span.
- `conf.ts`: a tag `__proto__` gives `"__proto__" is reserved and cannot be declared as a tag`, a role of that name `"__proto__" is reserved and cannot name a role`: the messages the other reserved names have.
- `conf.ts`: the top-level key `$schema` is accepted and ignored.
- `conf.ts`: `export type Resolve = (row: { readonly value: string } & Readonly<Record<string, string>>) => string | null;`
- `select.ts`: `twin` also puts the row in the by-tag index, and takes it out when the choice is given back.

Tests, from `stages/2/test/`:

- `conf.test.ts`: the test "both back and forward" expects the new message; "neither back nor forward" is replaced by "a search with only from compiles"; "$schema is accepted and ignored"; "__proto__ is no tag and no role".
- `find.test.ts`: the two tests "a search with only from: …" (`cig A123 B456`; a resolver that refuses; a cycle of two tags on `xy`).
- `dom.test.ts`: "a twin counts" (`1.5`), "a forced row is exempt" (`(x(y)`), "a labelled code keeps its label, a bare one is a twin".
- `rules.test.ts`: the two rows left out in A.

Commit: `feat: a search may have only from, and a twin counts in outer-wins`.

### B3. The confs

Start from `stages/2/confs/` and `stages/2/cases/`.

**`it-pa.json`**, version `it-pa@5`. `cig`, `cup` and `chapter` each gain a last search with only `from`: `cig-code`, `cup-code`, `chapter-code`. `cig` gains `"resolve": "cig"`, and the resolver in `it-pa.ts` answers with the last ten characters of its value when they hold a letter and a digit, and refuses otherwise, so it serves the code and the labelled code. Without it a bare `8841203A5F` loses the value it has today. Every existing gist stays, and every existing tree but for the new value on `cig` nodes.

**`common.json`**, version `common@3`. A new named pattern:

```json
"NOT_IN_URL": "(?<!https?:\\/\\/[^\\s<>\"'()\\[\\]]*)"
```

As built, the scheme is matched in any case, `[Hh][Tt][Tt][Pp][Ss]?`: `url` is found in any case, and folding `ticket` still broke `HTTPS://CI.EXAMPLE.COM/BROWSE/OPS-1284`.

It is spliced into nine tags as `%{NOT_IN_URL}`: right after the `v` of `version`, the `@` of `email` and `handle`, the `+` of `phone` and the `#` of `hashtag`, which are rare; at the end of `ip`, `percent` and `ticket`; after `%{ISO_DATE}` in `date`. Not at the front of any: there it is tried at every position and costs 7% of `find`. `phone` also ends with `(?!\\d)`, so that `+393331234567` is found.

Cases, one more in each file: "Codes without a label" and "Links that hold codes", as the prototype has them.

Tests: `it-pa.test.ts` takes the new version, the bare codes in its table (each labelled code now has its bare row in the chart too) and "a code has its value with or without its label". Delete "the spec shows the same conf as confs/it-pa.json": it held the live conf to the text of a finished round, and could stay only by undoing each later change in the test. `common.test.ts` gains "a phone number written without spaces" and "no code is found inside a link, and one after it is". `gist.test.ts` stops counting to 21: every case has a fold and a gist.

**Done when** all tests pass, and `diff.ts` between A and B, on A's confs, differs only in random trees where a twin is involved.

Commit: `feat(confs): bare codes, and no code inside a link`.

## Package C: the proof

### C1. The documents

**`docs/decisions/why-explains-rows.md`**, settled, December 2026. Decision: `why(text, chart, conf)` answers for every row of the chart but `^` and `$`, in the chart's order, with what selection did and the row that decided it. It runs the selection `dom` runs, so it cannot disagree with the tree. It explains rows and never absences: "why is there no row here" would need every derivation that failed. It returns one derivation of a composed row and not all, since its one reader, the popover, shows one.

**`tree.md`**, a new section at the end, "Why a row is not in the tree", with the type below and this table:

| outcome | the row | `by` |
|---|---|---|
| `node` | is a node | the row whose forcing chose it; absent when the walk did |
| `twin` | is in a node's `also` | that node's row |
| `crosses` | crosses a chosen row | that row |
| `inside` | is inside a row of its tag, or a twin of its tag | that row |
| `blocked` | is composed, and each of its derivations takes a row that crosses a chosen one | the chosen row that stopped the last one; `needs` is the row it stopped |

Follow it with a short example that runs, on `1.5` or on the quick start's conf.

**`glossary.md`**, first: *why*: "What selection did with each row of a chart, and the rows a composed one was built from. `why` in `src/why.ts`." *outcome*: "What `why` says became of a row: `node`, `twin`, `crosses`, `inside` or `blocked`." *popover*: "… tag, span, value, why the row was not kept and what it was built from."

**`architecture.md`**: `why.ts` in the modules and `why` and `Why` in the public list; `select.ts` serves both. In the ceilings, `why` derives every composed row of the chart, dropped ones included, so a long list costs far more than its tree (80 words: 154 ms against 9).

**`docs/playground.md`**, "The popover": the note is one of "twin of x", "not kept: crosses x (a, b)", "not kept: inside x (a, b)" and "not kept: needs x (a, b), which crosses y (c, d)"; a composed row adds "built from x (a, b), y (c, d)".

Commit: `docs: why explains rows`.

### C2. The code

Start from `merged/src/`: `select.ts`, `why.ts`, `index.ts`, `grid.ts`, `playground.ts`.

```ts
export type Why = {
  row: Row;
  outcome: 'node' | 'twin' | 'crosses' | 'inside' | 'blocked';
  by?: Row;
  needs?: Row;
  took?: Row[];
};
export function why(text: string, chart: Chart, conf: Conf<RegExp, Resolve>): Why[];
```

- `select` takes an optional map for its notes and writes to it only when it is given, so `dom` pays nothing.
- **`blocked` keeps the last crossing, not the first.** A derivation may fail and another recover; the first crossing then names a row that stopped nothing.
- `took` is on composed rows only: the rows one derivation took, its `from` row first. On a node, the derivation the tree kept; on any other row, its first.
- All spans are in the original text.
- `reasons` in `grid.ts` turns a `Why` into the popover's lines. The playground computes `why` where it computes the tree, inside the same `try`.
- The `ponytail:` note in the doc comment of `mount` becomes a `//` comment.

Tests: `why.test.ts`, new, whole. Its fourth test is the one that fails if the first crossing is kept: `a b c d e f`, where `x (0,11)` is blocked by `ef (8,11)` through `q (6,9)`, and not by `bc (2,5)` through `ab (0,3)`. `playground.test.ts` gains "playground-popover: reasons".

**Done when** `check.ts` on the new `src/` reports no mismatch over 60,000 confs; `diff.ts` between B and C shows no difference at all; `pnpm build` leaves `dist/` with two scripts, `index.js` and `playground.js`, and `index.js` under 8 kB gzip (7.65 in the prototype); and the popover has been read in a browser with `pnpm dev`: on the first case, the thin band `dated (6, 37)` says "not kept: crosses protocol (0, 22)". A third script in `dist/` means that the playground no longer imports `why`: the bundler then splits the core, and the size on the badge measures nothing.

Commit: `feat: why, and a popover that says it`.

## Package D: the surface

### D1. The schema

Files: `conf.schema.json`, `test/schema.test.ts`, `docs/reference/conf.md`, all but the last from `merged/`.

The schema is draft-07. A search has `"not": { "required": ["back", "forward"] }`; the names no tag may have and no role may have include `__proto__`; `$schema` is allowed and unconstrained, since `compile` ignores it. The test breaks both domain confs in every single place, some 6,200 confs, and holds the schema and `compile` to the same verdict but for what only `compile` can know: unknown names, circular patterns, what the regex engine rejects and the order of atoms.

`conf.md`: the top level may have `$schema`, for the editor, and `compile` ignores it: `"$schema": "./node_modules/fewrd/conf.schema.json"`. A schema cannot see an unknown tag or a pattern that does not compile; `compile` does.

Commit: `feat: a schema for the conf`.

### D2. The property tests

`test/properties.test.ts`, from `merged/`. Six properties over 1,500 seeded confs and texts each; a failure prints its seed, and `SEED=366 RUNS=1` replays it. On 1.0.2, with the searches with only `from` taken out, the first three fail in 18 of 1,500 runs. Keep in the alphabet a decomposed accent, `´`, `½`, `…`, an emoji, a variation selector and two half surrogate pairs, and in the confs a search with only `from` and resolvers: each found a defect.

Commit: `test: the rules hold on random confs`.

### D3. The package

- `package.json`: `"sideEffects": false`; `conf.schema.json` in `files`; `prepublishOnly` becomes `prepack`; the keyword `recipes` goes. No `engines`, and no list of internal types.
- `play/package.json`: `repository`, `homepage` and `bugs` name Codeberg as the main package does (`https://codeberg.org/egildo/fewrd/src/branch/main/play#readme` for the page); `prepublishOnly` becomes `prepack`. `play/README.md`: the same, in the link and in the paragraph that names `prepublishOnly`.
- `vite.lib.ts`: the comment says "demo books"; they are the confs and the cases.

**Done when** `npm pack --dry-run` lists `conf.schema.json`, `dist/index.js`, `dist/playground.js` and `dist/types/`, and nothing of `confs/`, `cases/` or `test/`.

Commit: `chore: the package says what it is`.

## After the packages

Merge C and D, run everything once more (324 tests in the prototype and the two to write in A), then `check.ts`, `diff.ts` and `bench2.ts`.

The rewrite of the prose is a later step, and none of it belongs to a package:

- `README.md`: the size on the badge and its label; `why` where the functions are listed; the schema.
- `docs/how-to/write-a-conf.md`: the label step gets its second search, `{ "from": "cig-code" }`, and the paragraph "A code with no label is a `cig-code` but not a `cig`" goes, with its output; `$schema` in the first step; a word on how a pattern is matched against the copy.
- `docs/how-to/try-a-conf-live.md`: "twenty-one cases" are twenty-three; what the popover says.
- `docs/playground.md` and `docs/reference/mount.md`: `n / 21`. `playground/main.ts`: its comment counts the cases.
- `docs/tutorial.md` and `docs/how-it-works.md`: read against the new rules; the name of the pattern, parsing as deduction, belongs in the second.
- `docs/README.md`: the map, if a page is added.
- `CONTRIBUTING.md`: the schema and the property tests in what a change to the conf must keep; how to replay a seed.
- `CHANGELOG.md`, 1.1.0. It must say: drop every chart cached by an earlier version, since the chart of a text with `…`, `½`, an emoji or a decomposed accent may differ under the same `conf.version`, and an old one gives a wrong tree or makes `dom` throw; `it-pa@5` and `common@3`; a pattern typed with a decomposed accent must be typed composed; `/\p{L}+/u` finds nothing in a word whose marks do not compose, as in Devanagari, where it used to find pieces: write `/[\p{L}\p{M}]+/u`; a tag or a role named `__proto__` is an error; a row inside a twin of its tag is no longer a node.
- `CLAUDE.md`, which is not in git: the module list, the new files, the commands.
- The version, the tag and the publishing are the maintainer's.
