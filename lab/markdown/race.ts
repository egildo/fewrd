// node race.ts [1,4,16]: find, dom and commonmark on a text of that many sections, about 0.3 kB each.
import { dom, find } from '../../src/index.ts';
import { conf, count, prep } from './markdown.ts';
import { countTheirs, parse } from './cmark.ts';

const section = (n: number) => `# Section ${n}

Intro paragraph with **bold**, *italic*, \`code\`, and a [link](https://example.com/${n}).
It wraps onto a second line.

- fruit
  - apple with *note*
  - pear
- bread
  - white
    - sliced
- milk

\`\`\`js
const x = 1 * 2;
- not a list
\`\`\`

Closing paragraph ${n}.

`;
function median(f: () => void, budgetMs = 3000): number {
  const times: number[] = [];
  const start = performance.now();
  do {
    const t = performance.now();
    f();
    times.push(performance.now() - t);
  } while (performance.now() - start < budgetMs && times.length < 50);
  return times.sort((a, b) => a - b)[times.length >> 1];
}

for (const k of (process.argv[2] ?? '1,4,16').split(',').map(Number)) {
  const md = Array.from({ length: k }, (_, i) => section(i + 1)).join('');
  const text = prep(md);
  const chart = find(text, conf);
  const tFind = median(() => find(text, conf));
  const tDom = median(() => dom(text, chart, conf));
  const tCm = median(() => parse(md));
  const ours = count(dom(text, chart, conf));
  const same = JSON.stringify(ours) === JSON.stringify(countTheirs(md, Object.keys(ours)));
  console.log(`${k} sections, ${(md.length / 1024).toFixed(1)} kB, ${chart.size()} rows | find ${tFind.toFixed(2)} ms, dom ${tDom.toFixed(2)} ms | commonmark ${tCm.toFixed(3)} ms | ×${((tFind + tDom) / tCm).toFixed(0)} | counts ${same ? 'match' : 'differ'}`);
}
