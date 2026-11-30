import { Siwe } from 'viem/utils'
import { expect, test } from 'vitest'

const message = {
  address: '0x0000000000000000000000000000000000000001',
  chainId: 1,
  domain: 'example.com',
  issuedAt: new Date('2026-01-01T00:00:00Z'),
  nonce: 'abcdefgh',
  uri: 'https://example.com',
  version: '1',
} as const

test('rejects a comma in the scheme', () => {
  expect(() => Siwe.createMessage({ ...message, scheme: 'ht,tps' })).toThrow(
    Siwe.InvalidMessageFieldError,
  )
  const text = Siwe.createMessage({ ...message, scheme: 'https' }).replace(
    'https://example.com wants',
    'ht,tps://example.com wants',
  )
  const parsed = Siwe.parseMessage(text)
  expect(parsed).toMatchInlineSnapshot(`{}`)
  expect(Siwe.schemeRegex.test('ht,tps')).toBe(false)
  expect(Siwe.prefixRegex.test(text)).toBe(false)
})

test.each(['https', 'a+b', 'a-b', 'a.b'])(
  'round-trips the scheme %s',
  (scheme) => {
    const parsed = Siwe.parseMessage(Siwe.createMessage({ ...message, scheme }))
    expect(parsed).toEqual({ ...message, scheme })
  },
)

test('round-trips without a scheme', () => {
  expect(Siwe.parseMessage(Siwe.createMessage(message))).toEqual(message)
})

test('reads resources from their field, ignoring Resources: in the statement', () => {
  const value = {
    ...message,
    statement: 'Resources: are listed below',
    resources: ['https://example.com/resource'],
  }
  expect(Siwe.parseMessage(Siwe.createMessage(value))).toEqual(value)
})

test('round-trips a punycode top-level domain', () => {
  const value = { ...message, domain: 'example.xn--p1ai' }
  expect(Siwe.parseMessage(Siwe.createMessage(value))).toEqual(value)
})

test('rejects a top-level domain label longer than 63 characters', () => {
  expect(() =>
    Siwe.createMessage({ ...message, domain: `example.${'a'.repeat(64)}` }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [Siwe.InvalidMessageFieldError: Invalid Sign-In with Ethereum message field "domain".

    - Domain must be an RFC 3986 authority.
    - See https://www.rfc-editor.org/rfc/rfc3986

    Provided value: example.aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa]
  `)
})

test('rejects a missing nonce', () => {
  expect(() => Siwe.createMessage({ ...message, nonce: undefined as never }))
    .toThrowErrorMatchingInlineSnapshot(`
    [Siwe.InvalidMessageFieldError: Invalid Sign-In with Ethereum message field "nonce".

    - Nonce must be at least 8 characters.
    - Nonce must be alphanumeric.

    Provided value: undefined]
  `)
})

test('validateMessage rejects an invalid uri, resource, or issuedAt', () => {
  const messages = [
    { ...message, uri: ':not_a_rfc3986_valid_uri_' },
    {
      ...message,
      resources: [
        'https://example.com/login',
        'https://example.com/login - https://example.com/login/2',
      ],
    },
    { ...message, issuedAt: new Date('never') },
    message,
  ]

  expect(messages.map((message) => Siwe.validateMessage({ message })))
    .toMatchInlineSnapshot(`
    [
      false,
      false,
      false,
      true,
    ]
  `)
})
