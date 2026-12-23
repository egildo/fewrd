# Finish the deduction

**Round:** 007, December 2026. **Branch:** `round/deduction`. **Target:** 1.1.0.

This is the high-level plan: what the round is for, what was ruled and why. The work is in [tasks.md](tasks.md). An adversarial review followed the first version; the rulings below are the corrected ones, and [What the review changed](#what-the-review-changed) lists the corrections with their evidence.

## The idea

fewrd is already an instance of an established pattern, *parsing as deduction* (Pereira and Warren 1983; Shieber, Schabes and Pereira 1995). Root rows are facts, searches are inference rules, and `find` applies the rules until nothing new follows, as a Datalog program does. `dom` is the other classic half: it explains a fact after the event, by deriving it again.

Seen that way, the engine is missing four standard pieces, and none of them asks for a model, a dependency, a stored derivation or a change to a principle:

1. **Facts that are true of the text.** A row's edge must be an edge of the original. Today it may fall inside a character that normalisation expanded.
2. **A search with only `from`**, "an A is a B" (the theory's unit rule). It closes the open question of optional labels.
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
| folding any of nine tags breaks a link in the shipped common conf: `ticket`, `handle`, `version`, `date`, `ip`, `percent`, `email`, `hashtag` and `phone` | `https://ci.example.com/browse/OPS-1284`, `https://medium.com/@bob/post` |
| a self-grown list costs far more than the rows it makes | 160 words: 1.4 to 2.7 s in `find` |

All of them are in the published 1.0.2.

## Rulings

### Taken

**A row's edge is an edge of the original text.** `normalise` works on a character with the marks on it, and neither a root match nor a composed row may have an edge inside one. This replaces the ceiling on NFKC expansions, which goes away. The rules of finding change, and so does the chart of an affected text while `conf.version` does not: the changelog tells callers to drop cached charts.

**A role takes the value `find` gave it**, that of the row's first derivation, by pass and then by order. `dom` runs the passes again to know it, lazily, at most once and only when a role reads a composed row that resolves. Storing the value or the pass in the chart was refused: the chart is rows and nothing else.

**A search may have only `from`.** At most one of `back` and `forward`; with neither, the search yields a row of its tag on the span of each `from` row. It is used by `cig`, `cup` and `chapter`, and nowhere else, and `cig` gains a resolver so that a bare code keeps its value: a bare `provvedimento` or `version-ref` would claim any number, because there the label is the evidence. This settles [optional labels](../../docs/decisions/optional-labels.md).

**A twin counts in outer-wins.** A row inside a node that carries its tag in `also` is dropped, as it would be inside a node of that tag. Searches with only `from` make twins common, so the two land together. [Outer wins](../../docs/decisions/outer-wins-same-tag.md) is settled and is not rewritten: a new decision file extends it, and records that a forced row is exempt, which the reference says and that file does not.

**`why(text, chart, conf)`**, pure and exported from the main entry, answers for every row with its outcome, the row that decided it and, on a composed row, the rows of one derivation: the one the tree kept, or the first. Selection moves to an internal module that `dom` and `why` both run, so an explanation cannot disagree with a tree. It ships only with its first user: the playground, whose popover today can say no more than "not kept by the tree". It explains rows and never absences, and the documents say so.

**Semi-naive on the anchor.** When only a search's `from` tag grew, only the new `from` rows are taken up. One anchor per search is what makes this a few lines. `dom` finds the rows inside a row by bisection and the `from` row by its edge. No output changes.

**`__proto__` is reserved**, as a tag and as a role. A tag of that name vanishes silently today, so the error takes nothing away.

**No code is found inside a link** by the common conf. One named pattern, spliced into the nine tags, says "not after `https://` in the same address".

**A schema for the conf**, `conf.schema.json`, shipped with the package, with `$schema` accepted and ignored by `compile`. A test breaks the domain confs in every single place and holds the schema and `compile` to the same verdict.

**A conformance suite.** Seeded property tests, written by hand, over random confs and texts whose alphabet holds accents, emoji, `…` and `½`; and the reference's own examples run from the page.

**The package tells the truth.** `sideEffects`, `prepack`, the retired keyword, maintainers' notes out of public doc comments, `Resolve` saying that `value` is always there, and `play/` naming Codeberg.

### Refused

- **Everything from `lab/markdown` but the bisection.** Flags, effects, counted atoms, `skip`, `stop`, `same` and `opaque` have no witness in a line-length text that today's vocabulary cannot express.
- **`rx` and `search` on one tag, an optional outermost atom, optional groups.** Each does worse what a search with only `from` does.
- **An agenda, an Earley parser, a packed forest, a matcher rewrite.** Real subjects have about four derivations. The rewrite was built: it halves an artificial case and slows real ones by a tenth.
- **Memoising the matcher.** It pays only on a contrived conf.
- **A `read()` over `find` and `dom`.** It is a second name, and it hides the chart, the one thing worth caching.
- **Rejecting whole-number tag names.** JavaScript lists them first, so they jump the priority. But such a conf works today, and rejecting it belongs to a major version. The conf reference states it instead.
- **An error for a composed tag that can never have a row**, for the same reason. It is a grammar's non-productive symbol and can be decided exactly; it waits for a major version.
- **`engines`, and a list of internal type files to leave out of the package.** See the review.
- **Warnings beside errors, tag names inferred into the types, a version inside the chart.**

### Left to the maintainer

Publishing, of `fewrd` and of `fewrd-play`; whether the [root scan advances by one](../../docs/decisions/root-scan-advances-by-one.md); and any change to the principles, the vision or the constitution. This round needs none.

## The order

1. **Documents.** The decision files, the rules, the architecture and the glossary describe the intended state first.
2. **Truth.** Edges, then values, each with the tests that fail without it.
3. **Speed**, proved to change nothing against the engine the previous step left.
4. **Language.** Searches with only `from`, with twins in outer-wins; the reserved name; the two confs and their cases.
5. **Proof.** The selection module, `why`, the playground.
6. **Surface.** Schema, types, package, `play/`.
7. **Prose.** The remaining documents, the changelog, the badges.

## What holds the round to account

- `pnpm typecheck`, `pnpm test` and `pnpm build` pass at every commit that claims to be done.
- Every existing case keeps its gist. The tree of every existing case is unchanged by steps 2, 3 and 5.
- Every fault in the table above has a test that fails on 1.0.2, but the last, which has a benchmark.
- Real cases are no slower in `find` or `dom` than on 1.0.2, within measurement noise.
- The core stays under 8 kB gzip. It is 7.0 now, and 7.65 in the merged prototype.
- No principle is amended, no dependency is added, and `any` and `@ts-ignore` stay out.

## What the review changed

The three prototypes were merged into one engine and checked against a second, naive reading of the rules, written from the reference alone: 500,000 random confs, every chart, tree, value and `why` answer the same. What did not survive is below.

- **The dead-tag error is dropped.** The plan refuses whole-number tag names because such a conf works today. A conf with a dead tag works today too, and code that throws on any compile error, as both domain confs do, would fail at load after a minor update.
- **`why` answers less.** The list of every derivation had no reader and did not say which one the tree kept. One derivation, the kept one, says it.
- **`why` names the last row in the way, not the first.** The prototype kept the first crossing even when the engine recovered from it by another derivation, so it blamed a row that had stopped nothing. Random confs never showed it; a written one does.
- **`cig` needs a resolver.** A bare `8841203A5F` has its value on `cig-code` today. With `cig` on the same span and no resolver, `cig-code` becomes a twin and the value disappears from the tree. `cup-code` and `chapter-code` resolve nothing, so they lose nothing.
- **The broken link is nine tags, not one.** Folding `ip` turned `http://10.0.0.1/admin` into `http:///admin`. The exclusion comes after each pattern's first rare character or at its end, so it costs nothing measurable; at the front it cost 7% of `find`. Nine splices of one pattern are evidence for a tag whose inside is not read, the lab's `opaque`, and are recorded here for a later round.
- **A phone number without spaces is found.** `+393331234567` is not a `phone` on 1.0.2: the pattern takes eleven of the twelve digits, the word guard rejects that and nothing shorter is tried. `(?!\d)` at the end of the pattern makes it take them all. It is in a line this round rewrites anyway.
- **A character is a little less than the prototype thought.** Its rule threw on a text that starts with half a surrogate pair, and lost `葛` before the variation selectors Japanese names use. The class is now "marks, but not variation selectors", and a mark after a space stays on its own.
- **Patterns are matched as written.** The copy is composed, so a pattern typed with a decomposed accent, which matched decomposed text on 1.0.2, no longer does. Composing patterns too was tried and dropped: it would change what `e` + U+0301 + `?` means, and a pattern typed with `–`, `…` or `№` has never matched either. One sentence in the reference states the rule for all of them.
- **The pass loop has its own file.** `find.ts` is re-exported whole, so exporting the loop from it would have made it public.
- **`engines` is dropped.** Nothing witnesses a floor: the library runs in browsers, and the built package was seen to run on Node 20. A wrong floor breaks strict installs.
- **The internal type files stay in the package.** The `exports` map already makes them unreachable, the public types import some of them, and a list kept by hand would drift.
- **Four sentences of the reference are corrected or added**, with no change of behaviour: "the longer span" is measured on the normalised copy; a regex atom between two atoms sees only the gap between them; a node keeps the roles of its own derivation and not of its twins'; and key order puts whole-number names first.
