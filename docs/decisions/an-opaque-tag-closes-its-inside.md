# An opaque tag closes its inside

**Status:** settled in December 2026.

## Context

A link holds what looks like codes: `https://ci.example.com/browse/OPS-1284` has a ticket in it, and folding tickets left half a link. The common conf answered with a pattern that said "not after `https://` in the same address", spliced into nine tags. It still missed `number`, so folding numbers broke `https://ci.example.com/job/1284`, and a quotation could begin inside an address. Each new tag would have needed the splice.

## Decision

`opaque` on a tag says that its inside is not read. Selection walks its rows before the others, weak ones apart, and once one is chosen a row inside it is dropped, unless the opaque row's own derivation took it. This holds for forced rows too: a derivation that reaches inside an opaque row fails like one that crosses it.

Both halves are needed. Were it only closed, a longer row that starts inside the link and ends beyond it would be chosen first and push the link out.

`find` does not read `opaque`, so the chart stays [complete and neutral](chart-complete-and-neutral.md).

Refused: `opaque` as something `find` reads, which would lose the rows for good; and a list of the tags to keep out, since no conf needs one.

## Consequences

- The common conf loses the pattern and its nine splices. Its chart now holds the codes inside links, and its tree has a link as a leaf.
- `why` answers `inside` for a row an opaque one shut out, and names the opaque row.
- The word guard comes first: a link with a letter or a digit right before it is no row, so it closes nothing.
