import { createPublicClient, http } from 'viem'
import { getImplementation } from 'viem/actions'
import { expect, test } from 'vitest'

import { usdcContractConfig } from '~test/abis.js'
import { anvilMainnet } from '~test/anvil.js'
import { accounts } from '~test/constants.js'

const client = anvilMainnet.getClient()

// Aave V3 Pool, an EIP-1967 proxy.
const pool = '0x87870Bca3F3fD6335C3F4ce8392D69350B4fA4E2'

test('default', async () => {
  expect(
    await getImplementation(client, { address: pool }),
  ).toMatchInlineSnapshot(`"0x9aEb8aAA1cA38634Aa8C0c8933E7fB4D61091327"`)
})

test('behavior: not an EIP-1967 proxy', async () => {
  // USDC is a proxy, but stores its implementation in the older ZeppelinOS slot.
  expect(
    await getImplementation(client, {
      address: usdcContractConfig.address,
    }),
  ).toMatchInlineSnapshot(`undefined`)
  expect(
    await getImplementation(client, { address: accounts[0].address }),
  ).toMatchInlineSnapshot(`undefined`)
})

test('args: blockNumber', async () => {
  expect(
    await getImplementation(client, {
      address: pool,
      blockNumber: 21_000_000n,
    }),
  ).toMatchInlineSnapshot(`"0xeF434E4573b90b6ECd4a00f4888381e4D0CC5Ccd"`)
})

test('args: blockHash', async () => {
  expect(
    await getImplementation(client, {
      address: pool,
      // Block 21,000,000.
      blockHash:
        '0xf5e1d15a3e380006bd271e73c8eeed75fafc3ae6942b16f63c21361079bba709',
      requireCanonical: true,
    }),
  ).toMatchInlineSnapshot(`"0xeF434E4573b90b6ECd4a00f4888381e4D0CC5Ccd"`)
})

test('behavior: client default block tag', async () => {
  const earliestClient = createPublicClient({
    experimental_blockTag: 'earliest',
    transport: http(anvilMainnet.rpcUrl.http),
  })

  expect(
    await getImplementation(earliestClient, { address: pool }),
  ).toMatchInlineSnapshot(`undefined`)
})
