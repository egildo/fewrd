// node check.ts [file.md …]: our tree and commonmark's, counted kind by kind. With no file, every sample and the editor's text.
import { readdirSync, readFileSync } from 'node:fs';
import { count, read } from './markdown.ts';
import { countTheirs } from './cmark.ts';

const here = (path: string) => new URL(path, import.meta.url);
const given = process.argv.slice(2).map((path): [string, string] => [path, readFileSync(path, 'utf8')]);
const texts = given.length ? given : [
  ...readdirSync(here('samples/')).map((name): [string, string] => [name, readFileSync(here(`samples/${name}`), 'utf8')]),
  ['the editor’s text', /<textarea[^>]*>\n?([\s\S]*?)<\/textarea>/.exec(readFileSync(here('editor/index.html'), 'utf8'))![1]!] as [string, string],
];
for (const [name, src] of texts) {
  const ours = count(read(src));
  const theirs = countTheirs(src, Object.keys(ours));
  const off = Object.keys(ours).filter((kind) => ours[kind] !== theirs[kind]);
  const total = Object.values(theirs).reduce((a, b) => a + b, 0);
  console.log(off.length ? `✗ ${name}: ${off.map((kind) => `${kind} ${ours[kind]}, commonmark ${theirs[kind]}`).join('; ')}` : `  ${name}: all ${total} nodes match`);
  if (off.length) process.exitCode = 1;
}
