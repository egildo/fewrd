# Documentation

fewrd's documents, sorted by what you need from them. The kinds are those of [Diátaxis](https://diataxis.fr/): every page is a tutorial, a how-to guide, reference or explanation, never two at once.

## Tutorial

A lesson: follow it from start to end.

- [Your first conf](tutorial.md): write a conf for help-desk subjects, one tag at a time, and fold one down to its gist

## How-to guides

For a task you already have in mind.

- [Write a conf](how-to/write-a-conf.md): find codes with or without their labels, tidy the cuts, give rows values
- [Render the tree as HTML](how-to/render-html.md)
- [Try a conf live](how-to/try-a-conf-live.md), in the playground or with `fewrd-play`
- [Test a conf](how-to/test-a-conf.md): keep your texts as cases, and check their gists at every change
- [Cache a chart](how-to/cache-a-chart.md): what to key it by, and when to drop it

## Reference

What each part does, exactly.

- [The conf](reference/conf.md): what a conf holds, its schema, its reserved names and its compile errors
- [The rules of finding](reference/finding.md): what `find` does, and the chart it returns
- [The tree](reference/tree.md): the `Node` type, how selection makes one reading of the chart, and `why` a row is not in it
- [The rules of the fold](reference/fold.md): what `hidden` and `gist` drop, and how the fates tidy the cuts
- [`mount`](reference/mount.md): the playground in a page of your own, and what it draws
- [Glossary](glossary.md): every name fewrd uses, one name per thing
- [Writing style](style.md): how these documents are written

## Explanation

Why fewrd is the way it is.

- [How fewrd works](how-it-works.md): the two halves, and the established pattern behind them
- [Vision](vision.md): what fewrd is for, and what it deliberately is not
- [Design principles](principles.md): how fewrd decides things
- [Architecture](architecture.md): the modules, what crosses each boundary, the ceilings
- [Decisions](decisions/): one file for each design decision, settled or open
- [The playground's design](playground.md)

## Working on fewrd

[CONTRIBUTING.md](../CONTRIBUTING.md) has the loop, the tests, how to change the engine and how to add a domain. The rounds that built fewrd are recorded in [specs/](../specs/).
