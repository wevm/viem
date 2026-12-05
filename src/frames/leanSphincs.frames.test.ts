import * as LeanSphincs from 'ox/LeanSphincs'
import { concat, padHex, parseEther } from 'viem'
import {
  generatePrivateKey,
  privateKeyToLeanSphincsAccount,
} from 'viem/accounts'
import { getBalance, sendTransactionSync } from 'viem/actions'
import { Frame } from 'viem/frames'
import { expect, test } from 'vitest'
import {
  LeanSphincsAccount,
  LeanSphincsVerifier,
} from '~contracts/generated.js'
import { accounts, getClient } from '~test/frames/config.js'

const client = getClient({ account: accounts[0] })

async function deploy(data: `0x${string}`) {
  const { contractAddress } = await sendTransactionSync(client, {
    data,
    gas: 10_000_000n,
  })
  return contractAddress!
}

async function setup() {
  const privateKey = generatePrivateKey()
  const { getPublicKey } = await LeanSphincs.wasm()
  const verifier = await deploy(LeanSphincsVerifier.bytecode.object)
  const address = await deploy(
    concat([
      LeanSphincsAccount.bytecode.object,
      getPublicKey({ privateKey }),
      padHex(verifier, { size: 32 }),
    ]),
  )
  await sendTransactionSync(client, { to: address, value: parseEther('1') })
  return privateKeyToLeanSphincsAccount(privateKey, { address })
}

test('sends a transaction approved by a leanSPHINCS signature', async () => {
  const account = await setup()
  const balance = await getBalance(client, { address: accounts[1].address })

  const receipt = await sendTransactionSync(client, {
    account,
    frames: [Frame.calls([{ to: accounts[1].address, value: 7n }])],
  })

  expect(receipt.status).toBe('success')
  expect(receipt.frameReceipts?.map((frame) => frame.status)).toEqual([
    'success',
    'success',
  ])
  expect(await getBalance(client, { address: accounts[1].address })).toBe(
    balance + 7n,
  )
}, 60_000)

test('rejects a tampered leanSPHINCS signature', async () => {
  const account = await setup()
  const tampered = {
    ...account,
    async sign(parameters: { hash: `0x${string}` }) {
      const signature = await account.sign(parameters)
      const last = Number.parseInt(signature.slice(-2), 16) ^ 1
      return `0x${signature.slice(2, -2)}${last.toString(16).padStart(2, '0')}` as const
    },
  }

  await expect(
    sendTransactionSync(client, {
      account: tampered,
      frames: [
        Frame.leanSphincs({ account: tampered }),
        Frame.calls([{ to: accounts[1].address, value: 7n }]),
      ],
    }),
  ).rejects.toThrow()
}, 60_000)
