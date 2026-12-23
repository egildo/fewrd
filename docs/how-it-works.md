# How fewrd works

fewrd works in two halves. The first finds everything the conf can build and chooses nothing; the second chooses. Almost everything else follows from keeping the two apart.

## Find everything

`find` keeps every row every pattern can produce, overlapping ones included, in a chart that depends on the text and the conf alone. Where a label may belong to a code, it keeps the code alone and the code with its label. So a chart can be cached, and any number of readings can be built from one.

## Choose one reading

`dom` walks the chart's rows in a fixed order, keeps those that do not cross, runs each composed row's search again to bind its roles, works out the values and fills the gaps with water. The result is a tree in which no two nodes cross and the leaves cover the text exactly once.

## Fold it

A fold is a function from a node to a boolean. What it hides, three fates tidy up: a connector goes with what it introduced, a bracket goes when it empties, and of the separators left side by side only the strongest survives.

## The pattern behind it

The first half is an instance of an established pattern, *parsing as deduction*: a parser written as a small logic, in which some things are given and the rest is proved from them. In fewrd's words:

| in logic | in fewrd |
|---|---|
| a fact, given | a root row: a pattern matched here |
| a rule of inference | a search: a `serial` with a `prot-word` before it is a `protocol` |
| a conclusion | a composed row |
| a proof | a derivation: the rows one search took |
| all that follows from the facts | the chart |

**Why the chart is complete.** `find` applies every search, pass after pass, until a pass adds nothing. A row, once found, is never taken back, so the order in which the rows arrive cannot matter. The passes must end, since a row is a tag and a span and a text has only so many spans. And when they end, no search can build a row that is not already there. That is all *complete* means.

**How `why` follows.** Since finding throws nothing away, a row that is missing from the tree was dropped in one place, selection, by a rule that can be named. `why` runs the selection `dom` runs and writes that rule down, with the row that decided it. Nor does the chart have to store any proof: the rows a composed row was built from lie inside its own span, so running its search again there finds them. The same reasoning sets the limit. A row that is not in the chart has no proof to show, so `why` explains the rows there are, and never why there is none.

The name comes from Fernando Pereira and David Warren, [Parsing as Deduction](https://aclanthology.org/P83-1021/) (1983). Stuart Shieber, Yves Schabes and Fernando Pereira, [Principles and Implementation of Deductive Parsing](https://arxiv.org/abs/cmp-lg/9404008) (1995), show one engine running many parsers written this way.

## Where to go next

The exact rules are in the [reference](README.md#reference), the parts and the boundaries in the [architecture](architecture.md), what fewrd is for in the [vision](vision.md), and every name in the [glossary](glossary.md).
