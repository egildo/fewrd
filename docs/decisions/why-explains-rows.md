# Why explains rows

**Status:** settled in December 2026.

## Context

The chart keeps every row and the tree keeps one reading of it, so most rows of a chart are not nodes. Which rows are not is plain from the tree; why is not. The playground's popover could say no more than "not kept by the tree", and a conf author had to run the order of selection by hand to learn which row had been in the way.

## Decision

`why(text, chart, conf)` answers for every row of the chart but `^` and `$`, in the chart's order: what selection did with it, the row that decided it and, on a composed row, the rows of one derivation. It runs the selection `dom` runs and reads its notes, so it cannot disagree with the tree.

It explains rows and never absences. "Why is there no row here" would need every derivation that failed, and a chart holds none of them.

It returns one derivation of a composed row, the one the tree kept or else the first, and not all of them: its one reader, the popover, shows one, and a list of all would not say which one the tree kept.

## Consequences

- A `blocked` row names the chosen row that stopped its last derivation. An earlier crossing may have been recovered from by another derivation, so it may have stopped nothing.
- Nothing is stored: the chart is still rows and nothing else, and the tree is still nodes and nothing else.
- `dom` keeps no notes, so it pays nothing for them. `why` derives every composed row, dropped ones included, and costs more than the tree.
