import { expect, test, vi } from 'vitest'

import { mainnet } from '../../chains/definitions/mainnet.js'
import { createSiweMessage } from './createSiweMessage.js'
import { parseSiweMessage } from './parseSiweMessage.js'
import type { SiweMessage } from './types.js'

const message = {
  address: '0xA0Cf798816D4b9b9866b5330EEa46a18382f251e',
  chainId: mainnet.id,
  domain: 'example.com',
  nonce: 'foobarbaz',
  uri: 'https://example.com/path',
  version: '1',
} satisfies SiweMessage

test('default', () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(Date.UTC(2023, 1, 1)))

  expect(createSiweMessage(message)).toMatchInlineSnapshot(`
    "example.com wants you to sign in with your Ethereum account:
    0xA0Cf798816D4b9b9866b5330EEa46a18382f251e


    URI: https://example.com/path
    Version: 1
    Chain ID: 1
    Nonce: foobarbaz
    Issued At: 2023-02-01T00:00:00.000Z"
  `)

  vi.useRealTimers()
})

test('parameters: domain', () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(Date.UTC(2023, 1, 1)))

  expect(
    createSiweMessage({
      ...message,
      domain: 'foo.example.com',
    }),
  ).toMatchInlineSnapshot(`
    "foo.example.com wants you to sign in with your Ethereum account:
    0xA0Cf798816D4b9b9866b5330EEa46a18382f251e


    URI: https://example.com/path
    Version: 1
    Chain ID: 1
    Nonce: foobarbaz
    Issued At: 2023-02-01T00:00:00.000Z"
  `)

  expect(
    createSiweMessage({
      ...message,
      domain: 'example.co.uk',
    }),
  ).toMatchInlineSnapshot(`
    "example.co.uk wants you to sign in with your Ethereum account:
    0xA0Cf798816D4b9b9866b5330EEa46a18382f251e


    URI: https://example.com/path
    Version: 1
    Chain ID: 1
    Nonce: foobarbaz
    Issued At: 2023-02-01T00:00:00.000Z"
  `)

  expect(
    createSiweMessage({
      ...message,
      domain: 'example.xn--p1ai',
    }),
  ).toMatchInlineSnapshot(`
    "example.xn--p1ai wants you to sign in with your Ethereum account:
    0xA0Cf798816D4b9b9866b5330EEa46a18382f251e


    URI: https://example.com/path
    Version: 1
    Chain ID: 1
    Nonce: foobarbaz
    Issued At: 2023-02-01T00:00:00.000Z"
  `)

  expect(
    createSiweMessage({
      ...message,
      domain: 'example.XN--P1AI',
    }),
  ).toMatchInlineSnapshot(`
    "example.XN--P1AI wants you to sign in with your Ethereum account:
    0xA0Cf798816D4b9b9866b5330EEa46a18382f251e


    URI: https://example.com/path
    Version: 1
    Chain ID: 1
    Nonce: foobarbaz
    Issued At: 2023-02-01T00:00:00.000Z"
  `)

  // RFC 3986 authorities with userinfo or an IP-literal host.
  expect(
    [
      'test@127.0.0.1',
      'test@127.0.0.1:8080',
      'user:p%40ss@example.com',
      '[::cafe]',
      '[2001:db8::192.168.0.1]:8080',
      '[v1.fe]',
    ].map((domain) => createSiweMessage({ ...message, domain }).split('\n')[0]),
  ).toMatchInlineSnapshot(`
    [
      "test@127.0.0.1 wants you to sign in with your Ethereum account:",
      "test@127.0.0.1:8080 wants you to sign in with your Ethereum account:",
      "user:p%40ss@example.com wants you to sign in with your Ethereum account:",
      "[::cafe] wants you to sign in with your Ethereum account:",
      "[2001:db8::192.168.0.1]:8080 wants you to sign in with your Ethereum account:",
      "[v1.fe] wants you to sign in with your Ethereum account:",
    ]
  `)

  vi.useRealTimers()
})

test('parameters: scheme', () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(Date.UTC(2023, 1, 1)))

  expect(
    createSiweMessage({
      ...message,
      scheme: 'https',
    }),
  ).toMatchInlineSnapshot(`
    "https://example.com wants you to sign in with your Ethereum account:
    0xA0Cf798816D4b9b9866b5330EEa46a18382f251e


    URI: https://example.com/path
    Version: 1
    Chain ID: 1
    Nonce: foobarbaz
    Issued At: 2023-02-01T00:00:00.000Z"
  `)

  vi.useRealTimers()
})

test('parameters: statement', () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(Date.UTC(2023, 1, 1)))

  expect(
    createSiweMessage({
      ...message,
      statement:
        'I accept the ExampleOrg Terms of Service: https://example.com/tos',
    }),
  ).toMatchInlineSnapshot(`
    "example.com wants you to sign in with your Ethereum account:
    0xA0Cf798816D4b9b9866b5330EEa46a18382f251e

    I accept the ExampleOrg Terms of Service: https://example.com/tos

    URI: https://example.com/path
    Version: 1
    Chain ID: 1
    Nonce: foobarbaz
    Issued At: 2023-02-01T00:00:00.000Z"
  `)

  vi.useRealTimers()
})

test('parameters: issuedAt', () => {
  const issuedAt = new Date(Date.UTC(2022, 1, 4))
  expect(createSiweMessage({ ...message, issuedAt })).toMatchInlineSnapshot(`
    "example.com wants you to sign in with your Ethereum account:
    0xA0Cf798816D4b9b9866b5330EEa46a18382f251e


    URI: https://example.com/path
    Version: 1
    Chain ID: 1
    Nonce: foobarbaz
    Issued At: 2022-02-04T00:00:00.000Z"
  `)
})

test('parameters: expirationTime', () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(Date.UTC(2023, 1, 1)))

  expect(
    createSiweMessage({
      ...message,
      expirationTime: new Date(Date.UTC(2022, 1, 4)),
    }),
  ).toMatchInlineSnapshot(`
    "example.com wants you to sign in with your Ethereum account:
    0xA0Cf798816D4b9b9866b5330EEa46a18382f251e


    URI: https://example.com/path
    Version: 1
    Chain ID: 1
    Nonce: foobarbaz
    Issued At: 2023-02-01T00:00:00.000Z
    Expiration Time: 2022-02-04T00:00:00.000Z"
  `)

  vi.useRealTimers()
})

test('parameters: notBefore', () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(Date.UTC(2023, 1, 1)))

  expect(
    createSiweMessage({
      ...message,
      notBefore: new Date(Date.UTC(2022, 1, 4)),
    }),
  ).toMatchInlineSnapshot(`
    "example.com wants you to sign in with your Ethereum account:
    0xA0Cf798816D4b9b9866b5330EEa46a18382f251e


    URI: https://example.com/path
    Version: 1
    Chain ID: 1
    Nonce: foobarbaz
    Issued At: 2023-02-01T00:00:00.000Z
    Not Before: 2022-02-04T00:00:00.000Z"
  `)

  vi.useRealTimers()
})

test('parameters: requestId', () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(Date.UTC(2023, 1, 1)))

  expect(
    createSiweMessage({
      ...message,
      requestId: '123e4567-e89b-12d3-a456-426614174000',
    }),
  ).toMatchInlineSnapshot(`
    "example.com wants you to sign in with your Ethereum account:
    0xA0Cf798816D4b9b9866b5330EEa46a18382f251e


    URI: https://example.com/path
    Version: 1
    Chain ID: 1
    Nonce: foobarbaz
    Issued At: 2023-02-01T00:00:00.000Z
    Request ID: 123e4567-e89b-12d3-a456-426614174000"
  `)

  vi.useRealTimers()
})

test('parameters: resources', () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(Date.UTC(2023, 1, 1)))

  expect(
    createSiweMessage({
      ...message,
      resources: [
        'https://example.com/foo',
        'https://example.com/bar',
        'https://example.com/baz',
      ],
    }),
  ).toMatchInlineSnapshot(`
    "example.com wants you to sign in with your Ethereum account:
    0xA0Cf798816D4b9b9866b5330EEa46a18382f251e


    URI: https://example.com/path
    Version: 1
    Chain ID: 1
    Nonce: foobarbaz
    Issued At: 2023-02-01T00:00:00.000Z
    Resources:
    - https://example.com/foo
    - https://example.com/bar
    - https://example.com/baz"
  `)

  vi.useRealTimers()
})

test('behavior: invalid address', () => {
  expect(() =>
    createSiweMessage({ ...message, address: '0xfoobarbaz' }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [InvalidAddressError: Address "0xfoobarbaz" is invalid.

    - Address must be a hex value of 20 bytes (40 hex characters).
    - Address must match its checksum counterpart.

    Version: viem@x.y.z]
  `)
})

test('behavior: invalid chainId', () => {
  expect(() =>
    createSiweMessage({ ...message, chainId: 1.1 }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [SiweInvalidMessageFieldError: Invalid Sign-In with Ethereum message field "chainId".

    - Chain ID must be a EIP-155 chain ID.
    - See https://eips.ethereum.org/EIPS/eip-155

    Provided value: 1.1

    Version: viem@x.y.z]
  `)
})

test('behavior: chainId the message cannot hold', () => {
  expect(() =>
    createSiweMessage({ ...message, chainId: -1 }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [SiweInvalidMessageFieldError: Invalid Sign-In with Ethereum message field "chainId".

    - Chain ID must be a EIP-155 chain ID.
    - See https://eips.ethereum.org/EIPS/eip-155

    Provided value: -1

    Version: viem@x.y.z]
  `)

  expect(() =>
    createSiweMessage({ ...message, chainId: Number.POSITIVE_INFINITY }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [SiweInvalidMessageFieldError: Invalid Sign-In with Ethereum message field "chainId".

    - Chain ID must be a EIP-155 chain ID.
    - See https://eips.ethereum.org/EIPS/eip-155

    Provided value: Infinity

    Version: viem@x.y.z]
  `)

  expect(() =>
    createSiweMessage({ ...message, chainId: 1e21 }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [SiweInvalidMessageFieldError: Invalid Sign-In with Ethereum message field "chainId".

    - Chain ID must be a EIP-155 chain ID.
    - See https://eips.ethereum.org/EIPS/eip-155

    Provided value: 1e+21

    Version: viem@x.y.z]
  `)
})

test('behavior: invalid domain', () => {
  expect(() =>
    createSiweMessage({ ...message, domain: '#foo' }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [SiweInvalidMessageFieldError: Invalid Sign-In with Ethereum message field "domain".

    - Domain must be an RFC 3986 authority.
    - See https://www.rfc-editor.org/rfc/rfc3986

    Provided value: #foo

    Version: viem@x.y.z]
  `)

  for (const domain of [
    'test@',
    'te st@example.com',
    '[::cafe',
    '[::1:2:3:4:5:6:7:8]',
    '[::0.0.0.256]',
  ])
    expect(() => createSiweMessage({ ...message, domain })).toThrow(
      'Invalid Sign-In with Ethereum message field "domain".',
    )
})

test('behavior: invalid nonce', () => {
  expect(() =>
    createSiweMessage({ ...message, nonce: '#foo' }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [SiweInvalidMessageFieldError: Invalid Sign-In with Ethereum message field "nonce".

    - Nonce must be at least 8 characters.
    - Nonce must be alphanumeric.

    Provided value: #foo

    Version: viem@x.y.z]
  `)

  expect(() =>
    createSiweMessage({ ...message, nonce: undefined as never }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [SiweInvalidMessageFieldError: Invalid Sign-In with Ethereum message field "nonce".

    - Nonce must be at least 8 characters.
    - Nonce must be alphanumeric.

    Provided value: undefined

    Version: viem@x.y.z]
  `)
})

test('behavior: invalid uri', () => {
  expect(() =>
    createSiweMessage({ ...message, uri: '#foo' }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [SiweInvalidMessageFieldError: Invalid Sign-In with Ethereum message field "uri".

    - URI must be a RFC 3986 URI referring to the resource that is the subject of the signing.
    - See https://www.rfc-editor.org/rfc/rfc3986

    Provided value: #foo

    Version: viem@x.y.z]
  `)
})

test('behavior: invalid version', () => {
  expect(() =>
    // @ts-expect-error
    createSiweMessage({ ...message, version: '2' }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [SiweInvalidMessageFieldError: Invalid Sign-In with Ethereum message field "version".

    - Version must be '1'.

    Provided value: 2

    Version: viem@x.y.z]
  `)
})

test('behavior: invalid scheme', () => {
  expect(() =>
    createSiweMessage({ ...message, scheme: 'foo_bar' }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [SiweInvalidMessageFieldError: Invalid Sign-In with Ethereum message field "scheme".

    - Scheme must be an RFC 3986 URI scheme.
    - See https://www.rfc-editor.org/rfc/rfc3986#section-3.1

    Provided value: foo_bar

    Version: viem@x.y.z]
  `)
})

test('behavior: invalid scheme (comma)', () => {
  // `[a-zA-Z0-9+-.]` reads `+-.` as a range (+ , - .), so a comma slipped past the
  // RFC 3986 scheme check this error is about.
  expect(() =>
    createSiweMessage({ ...message, scheme: 'ht,tps' }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [SiweInvalidMessageFieldError: Invalid Sign-In with Ethereum message field "scheme".

    - Scheme must be an RFC 3986 URI scheme.
    - See https://www.rfc-editor.org/rfc/rfc3986#section-3.1

    Provided value: ht,tps

    Version: viem@x.y.z]
  `)
})

test('behavior: valid scheme punctuation is still accepted', () => {
  // RFC 3986 §3.1: ALPHA *( ALPHA / DIGIT / "+" / "-" / "." )
  for (const scheme of ['https', 'a+b', 'a-b', 'a.b']) {
    expect(() => createSiweMessage({ ...message, scheme })).not.toThrow()
  }
})

test('behavior: invalid statement', () => {
  expect(() =>
    createSiweMessage({ ...message, statement: 'foo\nbar' }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [SiweInvalidMessageFieldError: Invalid Sign-In with Ethereum message field "statement".

    - Statement must not include a line break.

    Provided value: foo
    bar

    Version: viem@x.y.z]
  `)

  for (const statement of ['foo\rbar', 'foo\u2028bar', 'foo\u2029bar'])
    expect(() => createSiweMessage({ ...message, statement })).toThrow(
      'Statement must not include a line break.',
    )
})

test('behavior: invalid requestId', () => {
  // A line break would start a new field: this one appends a `Resources`
  // section that `parseSiweMessage` reads back as part of the signed message.
  const requestId = 'foo\nResources:\n- https://example.com/admin'
  expect(() =>
    createSiweMessage({ ...message, requestId }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [SiweInvalidMessageFieldError: Invalid Sign-In with Ethereum message field "requestId".

    - Request ID must not include a line break.

    Provided value: foo
    Resources:
    - https://example.com/admin

    Version: viem@x.y.z]
  `)

  expect(() =>
    createSiweMessage({ ...message, requestId: 'foo\rbar' }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [SiweInvalidMessageFieldError: Invalid Sign-In with Ethereum message field "requestId".

    - Request ID must not include a line break.

    Provided value: foo
    bar

    Version: viem@x.y.z]
  `)
})

test('behavior: invalid resources', () => {
  expect(() =>
    createSiweMessage({
      ...message,
      resources: ['https://example.com', 'foo'],
    }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [SiweInvalidMessageFieldError: Invalid Sign-In with Ethereum message field "resources".

    - Every resource must be a RFC 3986 URI.
    - See https://www.rfc-editor.org/rfc/rfc3986

    Provided value: foo

    Version: viem@x.y.z]
  `)
})

test('behavior: empty statement', () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(Date.UTC(2023, 1, 1)))

  // EIP-4361 `statement = *( reserved / unreserved / " " )`, so an empty
  // statement is still a statement line: one line feed more than omitting it.
  const message_ = createSiweMessage({ ...message, statement: '' })

  expect(message_).toMatchInlineSnapshot(`
    "example.com wants you to sign in with your Ethereum account:
    0xA0Cf798816D4b9b9866b5330EEa46a18382f251e



    URI: https://example.com/path
    Version: 1
    Chain ID: 1
    Nonce: foobarbaz
    Issued At: 2023-02-01T00:00:00.000Z"
  `)
  expect(createSiweMessage(parseSiweMessage(message_) as SiweMessage)).toBe(
    message_,
  )

  vi.useRealTimers()
})

test('behavior: invalid requestId (unicode line separators)', () => {
  // `parseSiweMessage` cannot read back a `Request ID` with `U+2028`/`U+2029`,
  // as `.` does not match them, so they are rejected like `statement` does.
  for (const requestId of ['foo\u2028bar', 'foo\u2029bar'])
    expect(() => createSiweMessage({ ...message, requestId })).toThrow(
      'Request ID must not include a line break.',
    )
})

test('behavior: empty requestId', () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(Date.UTC(2023, 1, 1)))

  // EIP-4361 `request-id = *pchar`, so an empty request id is still a
  // `Request ID` line, which is a different message from omitting it.
  const message_ = createSiweMessage({ ...message, requestId: '' })

  expect(message_).toMatchInlineSnapshot(`
    "example.com wants you to sign in with your Ethereum account:
    0xA0Cf798816D4b9b9866b5330EEa46a18382f251e


    URI: https://example.com/path
    Version: 1
    Chain ID: 1
    Nonce: foobarbaz
    Issued At: 2023-02-01T00:00:00.000Z
    Request ID: "
  `)
  expect(createSiweMessage(parseSiweMessage(message_) as SiweMessage)).toBe(
    message_,
  )

  vi.useRealTimers()
})

test.each([
  'example.com',
  'localhost',
  '127.0.0.1',
  'example.com:3000',
  'localhost:3000',
  '127.0.0.1:3000',
  'example.xN--p1ai',
  'example.xn--p1ai:443',
  'example.xn--vermgensberater-ctb',
  // 63 octets: "xn--" plus 59 LDH characters.
  `example.xn--${'a'.repeat(59)}`,
  `example.${'a'.repeat(63)}`,
])('valid domain `%s`', (domain) => {
  expect(
    createSiweMessage({
      ...message,
      domain,
    }),
  ).toBeTypeOf('string')
})

test.each([
  'http://example.com',
  'http://localhost',
  'http://127.0.0.1',
  'http://example.com:3000',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'foobarbaz',
  '-example.com',
  'example.xn--',
  'example.xn--p1ai-',
  'example.xx--p1ai',
  'xn--p1ai',
  // 64 octets: one past the maximum label length.
  `example.xn--${'a'.repeat(60)}`,
  `example.${'a'.repeat(64)}`,
])('invalid domain `%s`', (domain) => {
  expect(() =>
    createSiweMessage({
      ...message,
      domain,
    }),
  ).toThrowError()
})

test('behavior: invalid issuedAt, expirationTime or notBefore', () => {
  // `Date#toISOString` writes these as `±YYYYYY` and not as an RFC 3339 `date-time`.
  for (const field of ['issuedAt', 'expirationTime', 'notBefore'] as const) {
    for (const date of [
      new Date(Date.UTC(10000, 0, 1)),
      new Date(Date.UTC(-1, 0, 1)),
      new Date('foo'),
    ])
      expect(() =>
        createSiweMessage({ ...message, [field]: date }),
      ).toThrowError(`Invalid Sign-In with Ethereum message field "${field}".`)
  }

  expect(() =>
    createSiweMessage({
      ...message,
      expirationTime: new Date(Date.UTC(10000, 0, 1)),
    }),
  ).toThrowErrorMatchingInlineSnapshot(`
    [SiweInvalidMessageFieldError: Invalid Sign-In with Ethereum message field "expirationTime".

    - Date must be a valid date between the years 0000 and 9999.

    Provided value: +010000-01-01T00:00:00.000Z

    Version: viem@x.y.z]
  `)
})

test('behavior: boundary years', () => {
  const issuedAt = new Date(Date.UTC(9999, 11, 31, 23, 59, 59, 999))
  expect(createSiweMessage({ ...message, issuedAt })).toContain(
    'Issued At: 9999-12-31T23:59:59.999Z',
  )
  const notBefore = new Date('0000-01-01T00:00:00.000Z')
  expect(createSiweMessage({ ...message, issuedAt, notBefore })).toContain(
    'Not Before: 0000-01-01T00:00:00.000Z',
  )
})
