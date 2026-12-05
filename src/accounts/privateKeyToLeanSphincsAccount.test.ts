import * as LeanSphincs from 'ox/LeanSphincs'
import { privateKeyToLeanSphincsAccount } from 'viem/accounts'
import { expect, test } from 'vitest'

const privateKey = `0x${'11'.repeat(32)}` as const
const address = '0x00000000000000000000000000000000000000aa'
const hash = `0x${'22'.repeat(32)}` as const

test('default', async () => {
  expect(
    await privateKeyToLeanSphincsAccount(privateKey, { address }),
  ).toMatchInlineSnapshot(`
      {
        "address": "0x00000000000000000000000000000000000000aa",
        "publicKey": "0xba8bc144f41d1577acecbe3a3c16aaf471b490ab8596240a003f3f153145d0fa",
        "sign": [Function],
        "signMessage": [Function],
        "signTransaction": [Function],
        "signTypedData": [Function],
        "source": "leanSphincs",
        "type": "local",
      }
    `)
})

test('sign', async () => {
  const account = await privateKeyToLeanSphincsAccount(privateKey, { address })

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

test('error: signs only frame transactions', async () => {
  const account = await privateKeyToLeanSphincsAccount(privateKey, { address })

  await expect(
    account.signTransaction({ chainId: 1, to: address }),
  ).rejects.toThrowErrorMatchingInlineSnapshot(`
    [PrivateKeyToLeanSphincsAccount.UnsupportedError: \`signTransaction\` is not supported: leanSPHINCS accounts sign only frame transactions.

    Version: viem@x.y.z]
  `)
  await expect(
    account.signMessage({ message: 'hello' }),
  ).rejects.toThrowErrorMatchingInlineSnapshot(`
    [PrivateKeyToLeanSphincsAccount.UnsupportedError: \`signMessage\` is not supported: leanSPHINCS accounts sign only frame transactions.

    Version: viem@x.y.z]
  `)
})

test('error: invalid private key size', async () => {
  await expect(
    privateKeyToLeanSphincsAccount('0x1234', { address }),
  ).rejects.toThrowErrorMatchingInlineSnapshot(
    `[LeanSphincs.InvalidPrivateKeySizeError: Private key must be exactly 32 bytes. Received 2 bytes.]`,
  )
})
