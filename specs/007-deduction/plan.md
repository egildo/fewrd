# Finish the deduction

**Round:** 007, December 2026. **Branch:** `round/deduction`. **Target:** 1.1.0.

This is the high-level plan: what the round is for, what was ruled and why. The tasks, and whatever the adversarial review changes, are in [tasks.md](tasks.md).

## The idea

fewrd is already an instance of an established pattern, *parsing as deduction* (Pereira and Warren 1983; Shieber, Schabes and Pereira 1995). Root rows are facts, searches are inference rules, and `find` applies the rules until nothing new follows, as a Datalog program does. `dom` is the other classic half: it explains a fact after the event, by deriving it again.

Seen that way, the engine is missing four standard pieces, and none of them asks for a model, a dependency, a stored derivation or a change to a principle:

1. **Facts that are true of the text.** A row's edge must be an edge of the original. Today it may fall inside a character that normalisation expanded.
2. **The unit rule**, "an A is a B". It closes the open question of optional labels.
3. **The proof.** Why a row is in the chart, and which test of selection kept it out of the tree.
4. **Semi-naive evaluation, per row.** Each pass takes up only what the last one made possible.

A fifth piece belongs to the project and not to the engine: a **conformance suite**. The promise is that the same text and conf give the same chart by documented rules, so the rules' own examples should run, and random confs should try to break them.

## What is broken today

Each of these was reproduced on `main` before this plan was written.

| what | witness |
|---|---|
| `dom` throws on a chart `find` just made, when a character that expands follows a resolved row | `Prot. n. 0018842 del 12/09/2026…` under the Italian conf |
| the same fault, silent: a wrong value | `Invoice $1,250.00😀 paid` gives `125000\ud83d.00 USD` |
| decomposed accents are never found, though the rules promise NFKC | `/perché/iu` on `perche` + U+0301 |
| a row zero characters wide, which becomes a node | `/1/u` on `½` |
| `dom` throws with pure resolvers and plain ASCII: `find` keeps the value of the earliest derivation, `dom` takes the first in search order | a composed row with two derivations of different values |
| a tag nests in itself, through a twin | `ver` and `num` on `1.5` |
| folding `ticket` breaks a link in the shipped common conf | `https://ci.example.com/browse/OPS-1284` |
| a self-grown list costs far more than the rows it makes | 160 words: 1.4 to 2.7 s in `find` |

The first two are in the published 1.0.2.

## Rulings

### Taken

**A row's edge is an edge of the original text.** `normalise` works on a character with the marks on it, and neither a root match nor a composed row may have an edge inside one. This replaces the ceiling on NFKC expansions, which goes away. The rules of finding change, and so does the chart of an affected text while `conf.version` does not: the changelog tells callers to drop cached charts.

**A role takes the value `find` gave it**, that of the row's first derivation, by pass and then by order. `dom` runs the passes again to know it, lazily, at most once and only when a role reads a composed row that resolves. Storing the value or the pass in the chart was refused: the chart is rows and nothing else.

**A search may have only `from`.** At most one of `back` and `forward`; with neither, the search yields a row of its tag on the span of each `from` row. It is used by `cig`, `cup` and `chapter`, and nowhere else: a bare `provvedimento` or `version-ref` would claim any number, because there the label is the evidence. This settles [optional labels](../../docs/decisions/optional-labels.md).

**A twin counts in outer-wins.** A row inside a node that carries its tag in `also` is dropped, as it would be inside a node of that tag. Unit searches make twins common, so the two land together. [Outer wins](../../docs/decisions/outer-wins-same-tag.md) is settled and is not rewritten: a new decision file extends it, and records that a forced row is exempt, which the reference says and that file does not.

**`why(text, chart, conf)`**, pure and exported from the main entry, answers for every row with its derivations, its outcome and the row that decided it. Selection moves to an internal module that `dom` and `why` both run, so an explanation cannot disagree with a tree. It ships only with its first user: the playground, whose popover today can say no more than "not kept by the tree". It explains rows and never absences, and the documents say so.

**Semi-naive on the anchor.** When only a search's `from` tag grew, only the new `from` rows are taken up. One anchor per search is what makes this a few lines. `dom` finds the rows inside a row by bisection and the `from` row by its edge. No output changes.

**A composed tag that can never have a row is a compile error.** It is a grammar's non-productive symbol, decided exactly. Leaving such a tag out changes no chart. A tag named `__proto__`, which vanishes silently today, is an error too.

**A schema for the conf**, `conf.schema.json`, shipped with the package, with `$schema` accepted and ignored by `compile`. A test breaks the domain confs in every single place and holds the schema and `compile` to the same verdict.

**A conformance suite.** Seeded property tests, written by hand, over random confs and texts whose alphabet holds accents, emoji, `…` and `½`; and the reference's own examples run from the page.

**The package tells the truth.** `sideEffects`, `engines`, `prepack`, the retired keyword, the internal types that ship, maintainers' notes out of public doc comments, `Resolve` saying that `value` is always there, and `play/` naming Codeberg.

### Refused

- **Everything from `lab/markdown` but the bisection.** Flags, effects, counted atoms, `skip`, `stop`, `same` and `opaque` have no witness in a line-length text that today's vocabulary cannot express.
- **`rx` and `search` on one tag, an optional outermost atom, optional groups.** Each does worse what a search with only `from` does.
- **An agenda, an Earley parser, a packed forest, a matcher rewrite.** Real subjects have about four derivations. The rewrite was built: it halves an artificial case and slows real ones by a tenth.
- **Memoising the matcher.** It pays only on a contrived conf.
- **A `read()` over `find` and `dom`.** It is a second name, and it hides the chart, the one thing worth caching.
- **Rejecting whole-number tag names.** JavaScript lists them first, so they jump the priority. But such a conf works today, and rejecting it belongs to a major version. The conf reference states it instead.
- **Warnings beside errors, tag names inferred into the types, a version inside the chart.**

### Left to the maintainer

Publishing, of `fewrd` and of `fewrd-play`; whether the [root scan advances by one](../../docs/decisions/root-scan-advances-by-one.md); and any change to the principles, the vision or the constitution. This round needs none.

## The order

1. **Documents.** The decision files, the rules, the architecture and the glossary describe the intended state first.
2. **Truth.** Edges, then values, each with the tests that fail without it.
3. **Speed**, proved to change nothing against the engine the previous step left.
4. **Language.** Unit searches with twins in outer-wins, the compile errors, the two confs and their cases.
5. **Proof.** The selection module, `why`, the playground.
6. **Surface.** Schema, types, package, `play/`.
7. **Prose.** The remaining documents, the changelog, the badges.

## What holds the round to account

- `pnpm typecheck`, `pnpm test` and `pnpm build` pass at every commit that claims to be done.
- Every existing case keeps its gist. The tree of every existing case is unchanged by steps 2, 3 and 5.
- Every fault in the table above has a test that fails on 1.0.2.
- Real cases are no slower in `find` or `dom` than on 1.0.2, within measurement noise.
- The core stays under 8 kB gzip. It is 7.0 now; the prototypes suggest about 7.8.
- No principle is amended, no dependency is added, and `any` and `@ts-ignore` stay out.
