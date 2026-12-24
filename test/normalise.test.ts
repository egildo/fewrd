import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compile, find } from '../src/index.ts';
import { isBoundary, normalise } from '../src/normalise.ts';

test('normalise-per-utf16-unit: astral', () => {
  const { text, at } = normalise('😀 a');
  assert.equal(text, '😀 a');
  assert.deepEqual(at, [0, 0, 2, 3, 4]);
  const { conf } = compile({ version: 't@1', tags: { w: { rx: '/[a-z]/u' } } });
  assert.deepEqual(find('😀  a', conf).toJSON().w, [[4, 5]]);
});

test('normalise-per-utf16-unit: an expansion maps every boundary inside it to its start', () => {
  const { text, at } = normalise('ﬁ x');
  assert.equal(text, 'fi x');
  assert.deepEqual(at, [0, 0, 1, 2, 3]);
});

/** What a pattern finds in a text, as the original text each row covers. */
const found = (text: string, rx: string) => {
  const { conf, errors } = compile({ version: 't@1', tags: { x: { rx } } });
  assert.deepEqual(errors, []);
  return find(text, conf).spans('x').map(([a, b]) => text.slice(a, b));
};

test('a character is normalised with the marks on it', () => {
  assert.deepEqual(normalise('e\u0301 a'), { text: 'é a', at: [0, 2, 3, 4] });
  assert.deepEqual(found('perche\u0301 no', '/perché/iu'), ['perche\u0301']);
  assert.deepEqual(found('\u1100\u1161\u11A8', '/각/u'), ['\u1100\u1161\u11A8']);
  assert.deepEqual(found('ｶﾞ', '/ガ/u'), ['ｶﾞ']);
  assert.deepEqual(found('x\u0301', '/x/u'), [], 'half a character is no row');
});

test('a mark after a space stays on its own, and the space is still a space', () => {
  assert.deepEqual(normalise('a \u0301b'), { text: 'a \u0301b', at: [0, 1, 2, 3, 4] });
});

test('a variation selector is not part of the character before it', () => {
  assert.deepEqual(found('葛\u{E0100}城', '/葛/u'), ['葛']);
  assert.deepEqual(found('❤\uFE0F a', '/❤/u'), ['❤']);
});

test('no row has an edge inside a character that normalisation expanded', () => {
  assert.deepEqual([0, 1, 2, 3].map((j) => isBoundary(normalise('…').at, j)), [true, false, false, true]);
  assert.deepEqual(found('a ½', '/1/u'), []);
  assert.deepEqual(found('a ½', '/1⁄2/u'), ['½']);
  assert.deepEqual(found('dell´anno 5', '/\\s/u'), [' ']);
  assert.deepEqual(found('😀', '/./'), [], 'nor inside a surrogate pair');
});

test('the word guard sees a letter outside the BMP, and a lone surrogate is no letter', () => {
  assert.deepEqual(found('x𐐨 𐐨x x', '/x/u'), ['x']);
  assert.deepEqual(found('\uDE00abc', '/[a-z]+/u'), ['abc']);
});
