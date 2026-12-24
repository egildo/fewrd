# A same atom repeats what stood before

**Status:** settled in December 2026.

## Context

Two items of a list belong together when their lines start with the same indentation, whatever it is. No atom could compare two stretches of text: the [lab](../../lab/markdown/README.md) needed one set of tags for each depth of a list, and stopped at three. A regex can compare with a backreference, but only inside its own match, and the items are rows.

## Decision

`{ "same": "lead" }` takes, at the cursor, the text of the `lead` row that ends where the search's `from` row starts, or nothing when there is none.

- It names a root tag. Those rows are complete before any search runs, so what an atom repeats cannot change between passes, and a pass that starts only from new rows misses nothing.
- It goes forward only. Then the row a search makes starts where its `from` row does, so what is repeated depends on the row and the chart alone, and `dom` can derive the row again. It reads one row outside the span and takes none: the search still has [one anchor](one-anchor-per-search.md) and one direction.
- It takes neither `as` nor `optional`, since no conf needs them.

## Consequences

- Lists nest to any depth with one set of tags for each kind of marker.
- The row compared with lies outside the span, so the matcher is handed the edges of the whole chart as well.
- No domain conf uses it yet. Its witness is the lab.
