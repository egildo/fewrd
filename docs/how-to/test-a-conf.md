# Test a conf

A conf grows by exceptions, and each one can break a text that used to read well. Keep the texts that taught you something, with the gist each should give, and check them all at every change.

The files are those `fewrd-play` opens, so one folder serves the tests and the [playground](try-a-conf-live.md#open-a-folder-of-your-own): `conf.json`, `cases.json` and, when the conf names resolvers, `resolvers.mjs`.

1. Write the cases in `cases.json`. Each has a name, a text, the tags to fold and the gist you expect:

   ```json
   [
     { "name": "labelled code", "text": "Refund approved - SKU: abc-1234 - customer notified", "fold": ["sku"], "gist": "Refund approved - customer notified" },
     { "name": "not a code", "text": "Room ab-12 is free", "fold": ["sku"], "gist": "Room ab-12 is free" }
   ]
   ```

   Take real texts: one for each way a label is written, and one for each look-alike that must stay.

2. Create `conf.test.mjs` beside it:

   <!-- not run: needs a test runner -->
   ```js
   import { test } from 'node:test';
   import assert from 'node:assert/strict';
   import { compile, find, dom, gist } from 'fewrd';
   import data from './conf.json' with { type: 'json' };
   import cases from './cases.json' with { type: 'json' };
   import { resolvers } from './resolvers.mjs';

   const { conf, errors } = compile(data, { resolvers });

   test('the conf compiles', () => assert.deepEqual(errors, []));

   for (const c of cases) {
     test(c.name, () => {
       const doc = dom(c.text, find(c.text, conf), conf);
       assert.equal(gist(doc, (node) => c.fold.includes(node.tag)), c.gist);
     });
   }
   ```

   The first test matters most: `compile` never throws, and a tag with an error is left out in silence unless you read `errors`.

3. Run it:

   ```bash
   node --test
   ```

4. If your app uses the values, test one of each kind, since a gist does not show them:

   <!-- not run: needs a test runner -->
   ```js
   test('a code reads in capitals', () => {
     const text = 'Refund approved - SKU: abc-1234';
     const sku = dom(text, find(text, conf), conf).children.find((node) => node.tag === 'sku');
     assert.equal(sku.value, 'SKU: ABC-1234');
   });
   ```

When a case fails, open the folder in the playground and read the bands: a thin one says which row was in its way.
