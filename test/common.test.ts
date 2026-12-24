import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compile, dom, find, type Node } from '../src/index.ts';
import { common, commonResolvers } from '../confs/common.ts';
import data from '../confs/common.json' with { type: 'json' };
import cases from '../cases/common.json' with { type: 'json' };

const rows = (name: string, tag: string) => {
  const { text } = cases.find((c) => c.name === name)!;
  return find(text, common).spans(tag).map(([a, b]) => text.slice(a, b));
};

test('common-conf: compiles with its resolvers, no errors', () => {
  assert.deepEqual(compile(data, { resolvers: commonResolvers }).errors, []);
});

test('common-conf: every case says which conf it uses, and it is this one', () => {
  assert.ok(cases.every((c) => c.conf === 'common'));
});

test('common-conf: the reply chain, invoice case', () => {
  const name = 'Reply chain, invoice';
  assert.deepEqual(rows(name, 'reply-chain'), ['Re: Fwd:']);
  assert.deepEqual(rows(name, 'ticket'), ['INV-2026-0042']);
  assert.deepEqual(rows(name, 'money'), ['$1,250.00']);
  assert.deepEqual(rows(name, 'deadline'), ['due 2026-10-15']);
});

test('common-conf: look-alikes resolve to nothing', () => {
  const name = 'Look-alikes';
  for (const tag of ['version', 'version-ref', 'ip', 'date', 'phone']) assert.deepEqual(rows(name, tag), [], tag);
});

test('common-conf: contacts and versions', () => {
  assert.deepEqual(rows('Contacts', 'email'), ['Dana.Reyes@Example.org']);
  assert.deepEqual(rows('Contacts', 'phone'), ['+44 20 7946 0958']);
  assert.deepEqual(rows('CI alert', 'version'), ['v2.4.1']);
});

test('common-conf: an amount before an expanded character keeps its value', () => {
  const text = 'Invoice $1,250.00😀 paid';
  const money = dom(text, find(text, common), common).children.filter((n) => n.tag === 'money');
  assert.deepEqual(money.map((n) => n.value), ['1250.00 USD']);
});

test('common-conf: a phone number written without spaces', () => {
  const phones = (text: string) => find(text, common).spans('phone').map(([a, b]) => text.slice(a, b));
  assert.deepEqual(phones('call +393331234567 or +39 333 123 4567'), ['+393331234567', '+39 333 123 4567']);
  assert.deepEqual(phones('+12345678901234567890'), []);
});

test('common-conf: a link is one leaf, and a code after it is a node', () => {
  const text = '(https://x.com/@bob/OPS-1284/v1.2.3/2026-10-15/+44-20-7946-0958?p=50%25#top) http://10.0.0.1/a https://u.n@host.com/x OPS-1284 @bob';
  const nodes = (s: string) => {
    const outer = (n: Node): Node[] => (n.tag === 'doc' || n.tag === 'paren' ? n.children.flatMap(outer) : [n]);
    const all = outer(dom(s, find(s, common), common)).filter((n) => !['text', 'sep'].includes(n.tag));
    assert.ok(all.every((n) => n.tag !== 'url' || !n.children.length));
    return all.map((n) => `${n.tag} ${s.slice(n.start, n.end)}`);
  };
  assert.deepEqual(nodes(text), [
    'url https://x.com/@bob/OPS-1284/v1.2.3/2026-10-15/+44-20-7946-0958?p=50%25#top', 'url http://10.0.0.1/a', 'url https://u.n@host.com/x', 'ticket OPS-1284', 'handle @bob',
  ]);
  assert.deepEqual(nodes('HTTPS://CI.EXAMPLE.COM/BROWSE/OPS-1284'), ['url HTTPS://CI.EXAMPLE.COM/BROWSE/OPS-1284'], 'a scheme in capitals');
});
