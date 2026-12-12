import * as Hex from 'ox/Hex'
import * as LeanSphincs from 'ox/LeanSphincs'
import * as Wasm from 'ox/wasm'
import { Account } from 'viem/frames'
import { expect, test } from 'vitest'

const privateKey = `0x${'11'.repeat(32)}` as const
const address = '0x00000000000000000000000000000000000000aa'
const hash = `0x${'22'.repeat(32)}` as const

await Wasm.LeanSphincs.install()

test('default', async () => {
  expect(
    Account.fromLeanSphincs(privateKey, { address }),
  ).toMatchInlineSnapshot(`
    {
      "address": "0x00000000000000000000000000000000000000aa",
      "publicKey": "0xafab9b56e6b60e0bd022251a539abb0431a1934cca1352a970f81f21710b59e0f69046a7",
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
  const account = Account.fromLeanSphincs(privateKey, { address })

  const signature = await account.sign({ hash })

  expect({
    size: (signature.length - 2) / 2,
    valid: LeanSphincs.verify({
      payload: Hex.concat(hash, '0x00000000'),
      publicKey: account.publicKey,
      signature,
    }),
    validForUnpaddedHash: LeanSphincs.verify({
      payload: Hex.concat('0x00000000', hash),
      publicKey: account.publicKey,
      signature,
    }),
  }).toMatchInlineSnapshot(`
    {
      "size": 5646,
      "valid": true,
      "validForUnpaddedHash": false,
    }
  `)
})

test('error: signs only frame transactions', async () => {
  const account = Account.fromLeanSphincs(privateKey, { address })

  await expect(
    account.signTransaction({ chainId: 1, to: address }),
  ).rejects.toThrowErrorMatchingInlineSnapshot(`
    [Account.UnsupportedError: Account.fromLeanSphincs: \`signTransaction\` is not supported. leanSPHINCS accounts sign only frame transactions.

    Version: viem@x.y.z]
  `)
  await expect(
    account.signMessage({ message: 'hello' }),
  ).rejects.toThrowErrorMatchingInlineSnapshot(`
    [Account.UnsupportedError: Account.fromLeanSphincs: \`signMessage\` is not supported. leanSPHINCS accounts sign only frame transactions.

    Version: viem@x.y.z]
  `)
})

test('error: invalid private key size', () => {
  expect(() =>
    Account.fromLeanSphincs('0x1234', { address }),
  ).toThrowErrorMatchingInlineSnapshot(
    `[LeanSphincs.InvalidPrivateKeySizeError: Private key must be exactly 32 bytes. Received 2 bytes.]`,
  )
})
