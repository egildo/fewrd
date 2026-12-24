# Contributing

## The loop

```bash
pnpm install
pnpm typecheck   # tsc --strict, no emit
pnpm test        # node --test, TypeScript type-stripped: no build
pnpm dev         # the playground, on http://localhost:5577
pnpm bench <conf-dir> [texts]   # times find and dom apart over a fewrd-play conf folder
```

The loop has no build step and needs a Node that runs TypeScript files directly; fewrd is developed on Node 25 and pnpm 10. The gate for any change is `pnpm typecheck` and `pnpm test`, and you run it yourself: nothing checks a branch for you. One file runs on its own with `node --test test/fold.test.ts`.

`pnpm build` bundles the two public entries with vite into `dist/` and writes their types with `tsc`. You need it before running `fewrd-play` from a checkout; `dist/` is never committed.

## Tests

- **The rules.** `test/find.test.ts`, `test/dom.test.ts`, `test/fold.test.ts` and their neighbours test the engine with small synthetic confs, one test per rule. `test/rules.test.ts` runs the examples of the [reference](docs/reference/): each conf fragment is written out in the test, and the page must show what the engine gives.
- **The cases.** `test/gist.test.ts` checks that every case gives the gist it carries, and `test/it-pa.test.ts` and `test/common.test.ts` check the rows and values behind it.
- **The properties.** `test/properties.test.ts` makes 1,500 random confs and texts and holds them to what the reference promises: the tree partitions the text, folding only takes pieces out, the order of the tags does not change the chart, and `find` gives what a literal reading of its rules gives. The generator is seeded, so every run is the same. A failure prints its seed; to replay seed 366 alone:

  ```bash
  SEED=366 RUNS=1 node --test test/properties.test.ts
  ```

  To look further than the usual runs, start elsewhere and run longer: `SEED=100000 RUNS=50000`.
- **The schema.** `test/schema.test.ts` breaks both domain confs in every single place and holds `conf.schema.json` and `compile` to the same verdict.
- **The documents.** `test/docs.test.ts` runs the examples in the README and under `docs/`. A page's `ts` and `js` blocks run in order, sharing their variables, and what they print must equal the page's `output` blocks, in order.

## A change to the engine

The rules of finding, selection and the fold in the [reference](docs/reference/) are the single source of truth for `find`, `dom`, `hidden` and `gist`: a change to what those return changes those pages in the same branch. A change that should alter nothing, such as a faster loop, passes every test untouched, the property tests over a longer run too.

A change to what a conf may say changes `src/conf.ts`, `conf.schema.json` and [the conf reference](docs/reference/conf.md) together.

If the chart of any text can differ under the same `conf.version`, the changelog tells callers to drop their cached charts.

## A domain

A domain is a conf as data, `confs/<name>.json`; its resolvers, `confs/<name>.ts`, which compiles the conf and throws on any compile error; its cases, `cases/<name>.json`, each `{ name, conf, text, fold, gist }`; a test that reads them; and a line in `playground/main.ts`. Adding one never changes `src/`. A change to a conf that can change a chart raises its `version` and lands with a case.

A conf names its resolvers as strings, so a call-graph tool sees every resolver in `confs/*.ts` as never called. `compile` checks those names.

## Documents

Every page is one of the four kinds the [map](docs/README.md) lists, and follows the [writing style](docs/style.md). An example that prints is followed by an `output` block; one that cannot run in the test, such as one that needs a browser, sits under a `<!-- not run -->` comment.

Work goes in rounds in which [the documents move first](docs/principles.md#docs-move-first). A round's plan and tasks are committed under `specs/`, starting from the [rewrite brief](specs/rewrite-brief.md). The maintainer may draft them with the speckit skills, which are local to one machine and not in git: you do not need them.

Before changing the design, read the [vision](docs/vision.md), the [principles](docs/principles.md), the [architecture](docs/architecture.md) and the [decisions](docs/decisions/). A settled decision file is not rewritten: a new one extends or replaces it.

## Releases

The maintainer releases. Pushing a tag `vX.Y.Z` to Codeberg reaches the GitHub mirror, where `.github/workflows/publish.yml` typechecks, tests and publishes that version to npm. It is the only automation there is, and it runs on release tags alone.

Two README badges are kept by hand: the test count from `pnpm test`, and the size from the gzip figure `pnpm build` prints for `dist/index.js`.
