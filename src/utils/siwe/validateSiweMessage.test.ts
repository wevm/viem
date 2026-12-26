import type { Address } from 'abitype'
import { expect, test, vi } from 'vitest'

import { parseSiweMessage } from './parseSiweMessage.js'
import type { SiweMessage } from './types.js'
import { validateSiweMessage } from './validateSiweMessage.js'

const message = {
  address: '0xA0Cf798816D4b9b9866b5330EEa46a18382f251e',
  chainId: 1,
  domain: 'example.com',
  nonce: 'foobarbaz',
  uri: 'https://example.com/path',
  version: '1',
} satisfies SiweMessage

test('default', () => {
  expect(
    validateSiweMessage({
      message,
    }),
  ).toBeTruthy()
})

test('behavior: invalid address', () => {
  expect(
    validateSiweMessage({
      message: {
        ...message,
        address: undefined,
      },
    }),
  ).toBeFalsy()
})

test('behavior: address mismatch', () => {
  expect(
    validateSiweMessage({
      address: '0xd2135CfB216b74109775236E36d4b433F1DF507B',
      message,
    }),
  ).toBeFalsy()
})

test('behavior: invalid address', () => {
  expect(
    validateSiweMessage({
      address: '0xfoobarbaz',
      message,
    }),
  ).toBeFalsy()
})

test('behavior: invalid address', () => {
  expect(
    validateSiweMessage({
      message: {
        address: '0xfoobarbaz',
      },
    }),
  ).toBeFalsy()
})

test('behavior: chainId', () => {
  expect([
    validateSiweMessage({ chainId: 1, message }),
    validateSiweMessage({ chainId: 10, message }),
    validateSiweMessage({ chainId: 0, message }),
    validateSiweMessage({ chainId: 0, message: { ...message, chainId: 0 } }),
    validateSiweMessage({
      chainId: 1,
      message: { ...message, chainId: undefined },
    }),
  ]).toMatchInlineSnapshot(`
    [
      true,
      false,
      false,
      true,
      false,
    ]
  `)
})

test('behavior: domain mismatch', () => {
  expect(
    validateSiweMessage({
      domain: 'viem.sh',
      message,
    }),
  ).toBeFalsy()
})

test('behavior: domain rejected by URL parser', () => {
  for (const domain of [
    '[::::]',
    '[x]@[v1.fe]',
    'example.com:99999',
    'https://evil.localhost://victim.localhost:3000/../..',
  ]) {
    expect(
      validateSiweMessage({
        domain,
        message: { ...message, domain },
      }),
    ).toBeFalsy()
    expect(
      validateSiweMessage({
        message: { ...message, domain },
      }),
    ).toBeFalsy()
  }
})

test('behavior: domain compared by URL authority', () => {
  expect([
    validateSiweMessage({
      domain: 'example.xn--p1ai',
      message: { ...message, domain: 'example.XN--P1AI' },
    }),
    validateSiweMessage({
      domain: 'example.com',
      message: { ...message, domain: 'example.com:443' },
    }),
    validateSiweMessage({
      domain: 'example.com:443',
      message: { ...message, domain: 'example.com' },
    }),
    validateSiweMessage({
      domain: 'example.com',
      message: { ...message, domain: 'example.com:80', scheme: 'http' },
    }),
    validateSiweMessage({
      domain: 'user:p%40ss@example.com',
      message: { ...message, domain: 'user:p%40ss@example.com' },
    }),
    validateSiweMessage({
      domain: 'evil.localhost',
      message: {
        ...message,
        domain: 'evil.localhost://victim.localhost:3000/../..',
      },
    }),
    validateSiweMessage({
      domain: 'victim.localhost:3000',
      message: {
        ...message,
        domain: 'evil.localhost://victim.localhost:3000/../..',
      },
    }),
    validateSiweMessage({
      domain: 'evil.localhost://victim.localhost:3000/../..',
      message: {
        ...message,
        domain: 'evil.localhost://victim.localhost:3000/../..',
      },
    }),
    validateSiweMessage({
      domain: 'a@b@example.com',
      message: { ...message, domain: 'a@b@example.com' },
    }),
  ]).toMatchInlineSnapshot(`
    [
      true,
      true,
      false,
      true,
      true,
      true,
      false,
      false,
      false,
    ]
  `)
})

test('behavior: nonce mismatch', () => {
  expect(
    validateSiweMessage({
      nonce: 'f0obarbaz',
      message,
    }),
  ).toBeFalsy()
})

test('behavior: empty address, domain, nonce or scheme', () => {
  expect([
    validateSiweMessage({ address: '' as Address, message }),
    validateSiweMessage({ domain: '', message }),
    validateSiweMessage({ nonce: '', message }),
    validateSiweMessage({ scheme: '', message }),
    validateSiweMessage({
      address: undefined,
      domain: undefined,
      nonce: undefined,
      scheme: undefined,
      message,
    }),
  ]).toMatchInlineSnapshot(`
    [
      false,
      false,
      false,
      false,
      true,
    ]
  `)
})

test('behavior: nonce shorter than 8 characters', () => {
  const parsed =
    parseSiweMessage(`example.com wants you to sign in with your Ethereum account:
0xA0Cf798816D4b9b9866b5330EEa46a18382f251e

URI: https://example.com/path
Version: 1
Chain ID: 1
Nonce: foobar
Issued At: 2023-02-01T00:00:00.000Z`)

  expect(validateSiweMessage({ message: parsed })).toBeFalsy()
})

test('behavior: version other than 1', () => {
  const parsed =
    parseSiweMessage(`example.com wants you to sign in with your Ethereum account:
0xA0Cf798816D4b9b9866b5330EEa46a18382f251e

URI: https://example.com/path
Version: 2
Chain ID: 1
Nonce: foobarbaz
Issued At: 2023-02-01T00:00:00.000Z`)

  expect(validateSiweMessage({ message: parsed })).toBeFalsy()
})

test('behavior: uri or resource is not an RFC 3986 URI', () => {
  expect(
    validateSiweMessage({
      message: { ...message, uri: ':not_a_rfc3986_valid_uri_' },
    }),
  ).toBeFalsy()
  expect(
    validateSiweMessage({
      message: {
        ...message,
        resources: [
          'https://example.com/login',
          'https://example.com/login - https://example.com/login/2',
        ],
      },
    }),
  ).toBeFalsy()
})

test('behavior: scheme mismatch', () => {
  expect(
    validateSiweMessage({
      scheme: 'http',
      message: {
        ...message,
        scheme: 'https',
      },
    }),
  ).toBeFalsy()
})

test('behavior: scheme defaults to https when omitted', () => {
  expect(validateSiweMessage({ scheme: 'https', message })).toBeTruthy()
  expect(validateSiweMessage({ scheme: 'http', message })).toBeFalsy()
})

test('behavior: time is after expirationTime', () => {
  expect(
    validateSiweMessage({
      message: {
        ...message,
        expirationTime: new Date(Date.UTC(2024, 1, 1)),
      },
      time: new Date(Date.UTC(2025, 1, 1)),
    }),
  ).toBeFalsy()
})

test('behavior: unparseable issuedAt', () => {
  expect(
    validateSiweMessage({
      message: {
        ...message,
        issuedAt: new Date('never'),
      },
    }),
  ).toBeFalsy()
})

test('behavior: unparseable expirationTime', () => {
  expect(
    validateSiweMessage({
      message: {
        ...message,
        expirationTime: new Date('never'),
      },
      time: new Date(Date.UTC(2020, 1, 1)),
    }),
  ).toBeFalsy()
})

test('behavior: time is before notBefore', () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(Date.UTC(2023, 1, 1)))

  expect(
    validateSiweMessage({
      message: {
        ...message,
        notBefore: new Date(Date.UTC(2024, 1, 1)),
      },
      time: new Date(Date.UTC(2023, 1, 1)),
    }),
  ).toBeFalsy()

  vi.useRealTimers()
})

test('behavior: unparseable notBefore', () => {
  expect(
    validateSiweMessage({
      message: {
        ...message,
        notBefore: new Date('not-a-date'),
      },
      time: new Date(Date.UTC(2025, 1, 1)),
    }),
  ).toBeFalsy()
})

test('behavior: invalid time rejects before lifetime checks', () => {
  expect(
    validateSiweMessage({
      message: {
        ...message,
        expirationTime: new Date(Date.UTC(2030, 1, 1)),
      },
      time: new Date('never'),
    }),
  ).toBeFalsy()
})
