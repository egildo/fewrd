# A role takes the value find gave

**Status:** settled in December 2026. It extends [resolvers-filter-then-value](resolvers-filter-then-value.md).

## Context

A composed row may have several derivations, and its resolver may give each its own value. When a role reads such a row, the next resolver has to be handed one of them. `find` kept the value of the first derivation it met, by pass; `dom` took the first in the order of the tag's searches. A long derivation written first but found a pass later made the two differ, and a resolver could then refuse in `dom` what it had accepted in `find`: `dom` threw, with pure resolvers and plain ASCII.

## Decision

A role takes the value `find` gave the row: that of its first derivation, by pass and then by order. `dom` runs the passes again, from the chart's root rows, to know it, at most once and only when a role reads a composed row that resolves. The node's own `value` is still that of the derivation the tree kept.

Storing the value in the chart, or the pass each row was found in, was refused: the chart is rows and nothing else.

## Consequences

- `dom` accepts every row `find` accepted, whatever the order of the searches.
- A node's `value` may differ from the value a role took from the same row, when the tree kept another derivation than the first.
- A conf whose roles read only root rows, or tags with no resolver, pays nothing.
