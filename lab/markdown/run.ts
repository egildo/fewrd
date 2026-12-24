// node run.ts file.md: the tree, one node to a line.
import { readFileSync } from 'node:fs';
import { treeLines } from '../../src/grid.ts';
import { prep, read } from './markdown.ts';

const src = readFileSync(process.argv[2]!, 'utf8');
console.log(treeLines(read(src), prep(src)).join('\n'));
