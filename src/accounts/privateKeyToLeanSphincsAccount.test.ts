import * as LeanSphincs from 'ox/LeanSphincs'
import { privateKeyToLeanSphincsAccount } from 'viem/accounts'
import { expect, test } from 'vitest'

const privateKey = `0x${'11'.repeat(32)}` as const
const hash = `0x${'22'.repeat(32)}` as const

test('default', async () => {
  expect(
    await privateKeyToLeanSphincsAccount(privateKey),
  ).toMatchInlineSnapshot(`
      {
        "publicKey": "0xba8bc144f41d1577acecbe3a3c16aaf471b490ab8596240a003f3f153145d0fa",
        "sign": [Function],
        "type": "leanSphincs",
      }
    `)
})

test('sign', async () => {
  const account = await privateKeyToLeanSphincsAccount(privateKey)

  const signature = await account.sign({ hash })

  expect({
    size: (signature.length - 2) / 2,
    valid: LeanSphincs.verify({
      payload: hash,
      publicKey: account.publicKey,
      signature,
    }),
    validForOtherHash: LeanSphincs.verify({
      payload: `0x${'33'.repeat(32)}`,
      publicKey: account.publicKey,
      signature,
    }),
  }).toMatchInlineSnapshot(`
    {
      "size": 7740,
      "valid": true,
      "validForOtherHash": false,
    }
  `)
})

test('error: invalid private key size', async () => {
  await expect(
    privateKeyToLeanSphincsAccount('0x1234'),
  ).rejects.toThrowErrorMatchingInlineSnapshot(
    `[LeanSphincs.InvalidPrivateKeySizeError: Private key must be exactly 32 bytes. Received 2 bytes.]`,
  )
})
