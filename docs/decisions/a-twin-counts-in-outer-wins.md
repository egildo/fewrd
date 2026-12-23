# A twin counts in outer-wins

**Status:** settled in December 2026. It extends [outer-wins-same-tag](outer-wins-same-tag.md).

## Context

The outer row wins over its own tag, but only a chosen row counted as the outer one. With `ver` and `num` both on `1.5`, `num (0,3)` is a twin of `ver` and joins its `also`, and the suffix match `num (2,3)` became a node inside a node that already says `num`: the tag nested in itself, through a twin. Searches with only `from` ([a-search-may-have-only-from](a-search-may-have-only-from.md)) make twins common.

## Decision

A row inside a node that carries its tag in `also` is dropped, as it is inside a node of that tag.

## Consequences

- The suffix matches and partial rows of a twin are cleared away like those of a node.
- A forced row is exempt, which the older file does not say. A row chosen by forcing skips the same-tag test, since a composed row is built from it and cannot do without it. So a tag can still sit inside its own tag, when a composed row between the two was built from the inner one: on `(x(y)`, a `(x(y)` bracket holds an `x(y)` that took the `(y)` bracket.
