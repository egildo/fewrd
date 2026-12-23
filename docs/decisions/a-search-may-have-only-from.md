# A search may have only from

**Status:** settled in December 2026. It closes [optional-labels](optional-labels.md).

## Context

No conf could say "the code, with its label if there is one". A `cig` was a labelled code, so folding `cig` left every bare code in place, and a tag could not be both the code's own pattern and the code grown back to its label. The witnesses are in [optional-labels](optional-labels.md): the Italian codes, and the versions of the common conf.

## Decision

A search has at most one of `back` and `forward`. With neither, it yields a row of its tag on the span of each `from` row: "an A is a B", the unit rule of a grammar. A labelled code or a bare one is a tag with two searches, one that grows back to the label and one with only `from`.

Refused, since each does worse what this does: `rx` and `search` on one tag, an optional outermost atom, and optional groups.

## Consequences

- The matcher does not change: a search with no atoms has one derivation, on the `from` row's own span.
- The bare row is a twin of its code, and the tag whose key comes first in `tags` makes the node.
- A node keeps the roles and the value of its own derivation, not of its twins'. So the tag that carries the detail goes first, and needs a resolver of its own if the code had a value.
- A labelled code has its bare row in the chart too; selection drops it inside the labelled one.
- It fits where the code is evidence enough, as with `cig`, `cup` and `chapter`. Where the label is the evidence, as with `provvedimento` and `version-ref`, a bare row would claim any number, so the label stays required.
