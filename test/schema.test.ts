// conf.schema.json and compile must not drift: the same confs, good and broken, go through both.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compile } from '../src/index.ts';
import itPa from '../confs/it-pa.json' with { type: 'json' };
import common from '../confs/common.json' with { type: 'json' };

type S = { [k: string]: unknown };
const schema: S = JSON.parse(readFileSync(new URL('../conf.schema.json', import.meta.url), 'utf8'));
const obj = (v: unknown): v is S => typeof v === 'object' && v !== null && !Array.isArray(v);
const TYPES: Record<string, (v: unknown) => boolean> = { object: obj, array: Array.isArray, string: (v) => typeof v === 'string', boolean: (v) => typeof v === 'boolean' };
const SKIP = ['$schema', 'title', 'description', 'definitions', '$ref'];

/** The keywords the schema uses, and no others: an unknown one throws, so the schema cannot outgrow its check. */
function valid(s: S, v: unknown): boolean {
  if (typeof s.$ref === 'string') return valid((schema.definitions as Record<string, S>)[s.$ref.split('/').pop()!]!, v);
  return Object.entries(s).every(([k, a]) => {
    if (SKIP.includes(k)) return true;
    if (k === 'type') return TYPES[a as string]!(v);
    if (k === 'enum') return (a as unknown[]).includes(v);
    if (k === 'not') return !valid(a as S, v);
    if (k === 'oneOf') return (a as S[]).filter((o) => valid(o, v)).length === 1;
    if (k === 'minLength') return typeof v !== 'string' || v.length >= (a as number);
    if (k === 'pattern') return typeof v !== 'string' || new RegExp(a as string, 'u').test(v);
    if (k === 'minItems') return !Array.isArray(v) || v.length >= (a as number);
    if (k === 'items') return !Array.isArray(v) || v.every((x) => valid(a as S, x));
    if (k === 'required') return !obj(v) || (a as string[]).every((r) => r in v);
    if (k === 'properties') return !obj(v) || Object.entries(a as Record<string, S>).every(([p, x]) => !(p in v) || valid(x, v[p]));
    if (k === 'propertyNames') return !obj(v) || Object.keys(v).every((p) => valid(a as S, p));
    if (k === 'additionalProperties') return !obj(v) || Object.keys(v).every((p) => (obj(s.properties) && Object.hasOwn(s.properties, p)) || (a !== false && valid(a as S, v[p])));
    throw new Error(`the schema uses ${k}, which this test does not check`);
  });
}

/** What only compile can know: names, the regex engine, and the order of atoms. */
const BEYOND = /unknown tag|unknown resolver|unknown pattern|circular pattern|Invalid (?:regular expression|flags)|outermost atom|two regex atoms|not a root tag|same atom after a regex/;
const resolvers = Object.fromEntries(['protocol', 'cig', 'amount', 'date', 'lower', 'phone', 'ipv4', 'datetime', 'money'].map((n) => [n, () => '']));

/** Every way of breaking one place of a conf: a key gone, a key too many, a value of another type or out of its set. */
function* mutants(v: unknown, put: (x: unknown) => unknown): Generator<unknown> {
  for (const x of [null, 1, true, '', 'zz', '/a/u', '^', 'value', [], {}, ['zz']]) yield put(x);
  if (Array.isArray(v)) for (const [i, x] of v.entries()) yield* mutants(x, (y) => put(v.with(i, y)));
  if (!obj(v)) return;
  for (const k of ['zz', 'doc', 'rx', 'tag', 'search', 'back', 'forward', 'as', 'optional', 'same', 'weak', 'opaque', 'fate', 'resolve']) if (!(k in v)) yield put({ ...v, [k]: 'zz' });
  for (const [k, x] of Object.entries(v)) {
    const { [k]: _, ...rest } = v;
    yield put(rest);
    for (const as of ['zz', '9', '', '^', 'doc']) yield put({ ...rest, [as]: x });
    yield* mutants(x, (y) => put({ ...v, [k]: y }));
  }
}

function agree(conf: unknown, what: string) {
  const { errors } = compile(conf, { resolvers });
  const said = valid(schema, conf);
  if (said !== errors.every((e) => BEYOND.test(e.message))) assert.fail(`${what}: the schema says ${said}, compile says ${JSON.stringify(errors.slice(0, 3))}`);
}

for (const [name, conf] of Object.entries({ itPa, common })) {
  test(`schema: ${name}, whole and broken in every single place: the schema and compile agree`, () => {
    assert.ok(valid(schema, conf));
    let n = 0;
    for (const m of mutants(conf, (x) => x)) agree(m, `mutant ${n++}`);
  });
}

test('schema: every reserved name, as a tag and as a role: the schema and compile agree', () => {
  for (const name of ['^', '$', '*', 'doc', 'text', '__proto__', 'value', 'a']) {
    agree({ version: 't@1', tags: { a: { rx: '/a/u' }, [name]: { rx: '/b/u' } } }, `tag ${name}`);
    agree({ version: 't@1', tags: { a: { rx: '/a/u' }, b: { search: [{ from: 'a', back: [{ tag: 'a', as: name }] }] } } }, `role ${name}`);
  }
});

test('schema: what the domain confs do not hold: $schema, only from, a list of tags, both directions, a same atom, opaque', () => {
  const atoms = [{ tag: ['a', '^'] }];
  const holding = (search: object) => ({ $schema: './conf.schema.json', version: 't@1', tags: { a: { rx: '/a/u' }, b: { search: [search] } } });
  for (const search of [{ from: 'a' }, { from: 'a', back: atoms }, { from: 'a', forward: atoms }, { from: 'a', forward: [{ same: 'a' }, ...atoms] }]) {
    assert.ok(valid(schema, holding(search)));
    for (const m of mutants(holding(search), (x) => x)) agree(m, JSON.stringify(m));
  }
  const backward = holding({ from: 'a', back: [{ same: 'a' }, ...atoms] });
  assert.equal(valid(schema, backward), false);
  agree(backward, 'a same atom going back');
  for (const opaque of [true, false, 'yes', 1, null]) agree({ version: 't@1', tags: { a: { rx: '/a/u', opaque } } }, `opaque ${opaque}`);
  const both = holding({ from: 'a', back: atoms, forward: atoms });
  assert.equal(valid(schema, both), false);
  agree(both, 'both directions');
});
