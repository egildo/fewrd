# Cache a chart

Finding in a subject line takes some tens of microseconds, so most lists need no cache. Keep charts when you read very many texts again and again, or when a server finds and a browser folds.

A chart depends on the text, the conf and the rules of the fewrd that made it, so those three are its key. The example uses this conf:

```json
{
  "version": "tickets@1",
  "tags": {
    "number": { "rx": "/#\\d+/u" },
    "sep": { "rx": "/[\\s-]+/u", "fate": "separator" }
  }
}
```

1. Make the key from the fewrd version, `conf.version` and the text:

   ```ts
   import { compile, find, dom, gist, Chart } from 'fewrd';
   import data from './tickets.json' with { type: 'json' };

   const { conf } = compile(data);
   const FEWRD = '1.1.0'; // the version you have installed
   const keyOf = (text: string) => JSON.stringify([FEWRD, conf.version, text]);
   ```

2. Store the chart as JSON, and bring it back with `Chart.from`:

   ```ts
   const store = new Map<string, string>(); // or a table, a file, localStorage

   function chartOf(text: string): Chart {
     const kept = store.get(keyOf(text));
     if (kept) return Chart.from(JSON.parse(kept));
     const chart = find(text, conf);
     store.set(keyOf(text), JSON.stringify(chart));
     return chart;
   }
   ```

3. Build the tree from it as from any chart:

   ```ts
   const text = 'Printer jammed again #4521';
   const read = () => gist(dom(text, chartOf(text), conf), (node) => node.tag === 'number');
   console.log(read());
   console.log(read(), store.size);
   ```

   The second reading takes the chart from the store and gives the same gist:

   ```output
   Printer jammed again
   Printer jammed again 1
   ```

4. Change the key when the chart may change:

   - Raise the conf's `version` when you change a pattern, a search or a resolver, since a resolver decides which rows there are.
   - Raise `FEWRD` when you update fewrd. A release may correct the rules of finding, and the [changelog](../../CHANGELOG.md) says when one does.

Do not count on `dom` to catch an old chart. It throws when a row cannot belong to the text or the conf, but a chart that merely lacks a row gives a tree without it.
