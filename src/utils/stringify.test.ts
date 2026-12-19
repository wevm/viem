import { runInNewContext } from 'node:vm'
import { expect, test } from 'vitest'

import { stringify } from './stringify.js'

test('default', () => {
  expect(
    stringify({
      foo: 'bar',
      baz: {
        value: 69n,
      },
    }),
  ).toEqual('{"foo":"bar","baz":{"value":"69"}}')
})

test('args: replacer', () => {
  expect(
    stringify(
      {
        foo: 'bar',
        baz: {
          value: 69n,
        },
      },
      (key, value) => {
        if (key === 'value') {
          return `${value}!`
        }
        return value
      },
    ),
  ).toEqual('{"foo":"bar","baz":{"value":"69!"}}')
})

test('args: space', () => {
  expect(
    stringify(
      {
        foo: 'bar',
        baz: {
          value: 69n,
        },
      },
      null,
      2,
    ),
  ).toMatchInlineSnapshot(`
    "{
      "foo": "bar",
      "baz": {
        "value": "69"
      }
    }"
  `)
})

test('args: replacer (array)', () => {
  expect(
    stringify(
      {
        foo: 'bar',
        baz: {
          value: 69n,
          secret: 'should-be-omitted',
        },
        extra: 123,
      },
      ['foo', 'baz', 'value'],
    ),
  ).toMatchInlineSnapshot(`"{"foo":"bar","baz":{"value":"69"}}"`)

  expect(
    stringify(
      [
        { a: 1n, b: 2 },
        { a: 3, c: 4 },
      ],
      ['a'],
    ),
  ).toMatchInlineSnapshot(`"[{"a":"1"},{"a":3}]"`)

  expect(
    stringify({ 1: 'one', 2: 'two', 3: 'three' }, [1, 3]),
  ).toMatchInlineSnapshot(`"{"1":"one","3":"three"}"`)
})

test('args: replacer (array, matches JSON.stringify)', () => {
  const circular: Record<string, unknown> = { a: 1, b: 2 }
  circular.self = circular

  expect([
    stringify({ a: 1, b: 2n, 1: 3 }, ['b', '1', 'a', 'b'], 1),
    stringify({ a: 1, null: 2, true: 3 }, [null, true, {}, 'a'] as never),
    stringify(circular, ['b', 'a']),
    stringify(undefined, ['a']),
    stringify({ a: 1 }, ['a', Object.create(null)] as never),
    stringify(
      {
        a: (JSON as unknown as { rawJSON: (text: string) => unknown }).rawJSON(
          '9007199254740993',
        ),
      },
      ['a'],
    ),
    stringify({ inherited: Object.create({ a: 1 }) }, ['inherited', 'a']),
    stringify(
      {
        get b() {
          throw new Error('unlisted getter read')
        },
        a: 1,
      },
      ['a'],
    ),
    stringify(
      runInNewContext(
        '({ n: new Number(42), s: new String("hi"), b: new Boolean(false) })',
      ),
      ['n', 's', 'b'],
    ),
  ]).toMatchInlineSnapshot(`
    [
      "{
     "b": "2",
     "1": 3,
     "a": 1
    }",
      "{"a":1}",
      "{"b":2,"a":1}",
      undefined,
      "{"a":1}",
      "{"a":9007199254740993}",
      "{"inherited":{"a":1}}",
      "{"a":1}",
      "{"n":42,"s":"hi","b":false}",
    ]
  `)
})

test('args: replacer (array, circular listed key)', () => {
  const value: Record<string, unknown> = {}
  value.self = value

  expect(() => stringify(value, ['self'])).toThrowErrorMatchingInlineSnapshot(`
    [TypeError: Converting circular structure to JSON
        --> starting at object with constructor 'Object'
        --- property 'self' closes the circle]
  `)
})

test('args: replacer (preserves `this` binding)', () => {
  expect(
    stringify({ a: 1n, b: 2 }, function (key, value) {
      if (key === 'b') return `${value}-${this.a.toString()}`
      return value
    }),
  ).toMatchInlineSnapshot(`"{"a":"1","b":"2-1"}"`)
})
