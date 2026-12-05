import { type Hex, http, size } from 'viem'
import { simulateBlocks } from 'viem/actions'
import { Frame } from 'viem/frames'
import { Actions } from 'viem/tempo'
import { describe, expect, test } from 'vitest'
import { accounts, getClient } from '~test/frames/config.js'
import { rpcUrl } from '~test/frames/prool.js'
import * as FrameTransaction from '../../frames/internal/transaction.js'

describe('frames: Frame', () => {
  test.each(['core', 'tempo'] as const)(
    'sends protocol-verifier claims without their placeholder proofs: %s',
    async (action) => {
      const data: Hex[] = []
      const client = getClient({
        account: accounts[0].address,
        transport: http(rpcUrl, {
          retryCount: 0,
          async onFetchRequest(request) {
            const body = await request.clone().json()
            if (
              body.method === 'eth_simulateV1' ||
              body.method === 'tempo_simulateV1'
            )
              data.push(
                body.params[0].blockStateCalls[0].calls[0].frames[0].data,
              )
          },
        }),
      })
      const prepared = FrameTransaction.resolve({
        to: undefined,
        account: accounts[0].address,
        blobVersionedHashes: [],
        frames: [
          Frame.verify({
            account: accounts[0],
            executionGas: 50_000n,
            stateGas: 0n,
          }),
          Frame.calls([
            {
              to: accounts[1].address,
              executionGas: 50_000n,
              stateGas: 0n,
            },
          ]),
        ],
      })

      // Check the RPC boundary: Reth rejects claims without proofs and lacks Tempo simulation.
      if (action === 'core')
        await expect(
          simulateBlocks(client, { blocks: [{ calls: [prepared] }] }),
        ).rejects.toThrow('EIP-8141 proof frame failed')
      else
        await expect(
          Actions.simulate.simulateBlocks(client, {
            blocks: [{ calls: [prepared] }],
          }),
        ).rejects.toThrow('Method not found')

      expect(data.map(size)).toMatchInlineSnapshot(`
        [
          64,
        ]
      `)
      expect(size(prepared.proofs![0]!.proof)).toMatchInlineSnapshot(`65`)
    },
  )
})
