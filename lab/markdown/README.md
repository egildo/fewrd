# The Markdown lab

A test bench, not a feature. fewrd reads subject lines and [is not a parser for documents](../../docs/vision.md#what-it-deliberately-is-not); Markdown is here because it is hard, well specified and has a referee. The lab asks what the conf's vocabulary can say about it. Two words of the conf came from here: [`opaque`](../../docs/decisions/an-opaque-tag-closes-its-inside.md) and [`same`](../../docs/decisions/a-same-atom-repeats-what-stood-before.md). Several more were tried and [left out](../../docs/decisions/a-regex-already-says-it.md).

Nothing here is published with the package.

## What is here

- `gen.ts` writes `markdown.json`, the conf. Edit the first, never the second.
- `markdown.ts` compiles the conf and reads a source with it. Leading spaces become `·` and newlines `¶` first, since fewrd folds every run of whitespace into one space.
- `samples/` holds the texts.
- `check.ts` counts each kind of node in our tree and in commonmark's. It compares counts, not nesting.
- `run.ts` prints a tree.
- `race.ts` times the two, and `size.ts` weighs fewrd against four Markdown libraries.
- `editor/` is a small live editor: the markup shows only on the line with the caret.

## Run it

1. Run `pnpm install` at the root of the repository, for vite.
2. Run `npm ci` in this folder.
3. Run one of these, in this folder:

   ```bash
   npm run check
   node check.ts some.md
   node run.ts samples/nested.md
   npm run race
   npm run size
   npm run editor
   ```

After a change to `gen.ts`, run `npm run gen` and then the check.

## What it reads

Headings of both styles, paragraphs, thematic breaks, block quotes, fenced code with a language, lists of the five markers at any depth, items that hold paragraphs, quotes, headings and rules, bold and italic, code spans, links, images, autolinks, backslash escapes and backslash line breaks.

## What it does not read

- **A bare fence**, ` ``` ` with no language. An opening one looks exactly like a closing one; which it is depends on whether a block is open.
- **A lazy line**, one that carries on a quoted or indented paragraph without its prefix. That too depends on what is open. The line is read as a paragraph of its own, which the counts do not always show.
- **`***both***`**. CommonMark splits the run of stars between two marks once it knows what each one closes.

All three need a notion of an open block or mark, carried from left to right. fewrd has rows and rules and nothing in between, so none is coming.

The conf has smaller gaps too, which nobody has tried to close: a quote inside a quote, a fence or an underlined heading inside a quote or an item, a mark that runs from an item into a lazy line, and a backslash that ends a block, which it reads as a line break. Indented code, link references and HTML were never tried. The samples match commonmark; of random texts that nest all of this at will, about half do.
