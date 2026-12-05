import { Frame as Frame_ox } from 'ox'
import { type Hex, http, size } from 'viem'
import { createAccessList } from 'viem/actions'
import { Frame } from 'viem/frames'
import { describe, expect, test } from 'vitest'
import { accounts, getClient } from '~test/frames/config.js'
import { rpcUrl } from '~test/frames/prool.js'
import * as FrameTransaction from '../../frames/internal/transaction.js'

const client = getClient({ account: accounts[0].address })

describe('frames: Frame', () => {
  test('sends protocol-verifier claims without their placeholder proofs', async () => {
    const data: Hex[] = []
    const client = getClient({
      account: accounts[0].address,
      transport: http(rpcUrl, {
        async onFetchRequest(request) {
          const body = await request.clone().json()
          if (body.method === 'eth_createAccessList')
            data.push(body.params[0].frames[0].data)
        },
      }),
    })
    const prepared = FrameTransaction.resolve({
      frames: [
        Frame.verify({
          account: accounts[0],
          executionGas: 50_000n,
          stateGas: 0n,
        }),
        Frame.calls([
          {
            to: accounts[1].address,
            value: 1n,
            executionGas: 50_000n,
            stateGas: 0n,
          },
        ]),
      ],
    })

    await createAccessList(client, prepared)

    expect(data.map(size)).toMatchInlineSnapshot(`
      [
        64,
      ]
    `)
    expect(size(prepared.frames[0]!.data!)).toMatchInlineSnapshot(`129`)
  })

  test('resolves call builders', async () => {
    const frame = {
      mode: 'sender' as const,
      to: accounts[1].address,
      value: 1n,
      executionGas: 50_000n,
      stateGas: 0n,
    }
    const verify = {
      mode: 'verify' as const,
      flags: 'approveExecutionAndPayment' as const,
      to: accounts[0].address,
      executionGas: 50_000n,
      stateGas: 0n,
    }
    const explicit = await createAccessList(client, {
      frames: [
        {
          ...Frame_ox.fromProof({
            key: accounts[0].address,
            verifier: 'secp256k1',
          }),
          stateGas: 0n,
        },
        verify,
        frame,
      ],
    })
    expect(
      await createAccessList(client, {
        frames: [
          Frame.verify({
            account: accounts[0],
            executionGas: 50_000n,
            stateGas: 0n,
          }),
          Frame.calls([
            {
              to: frame.to,
              value: frame.value,
              executionGas: frame.executionGas,
              stateGas: frame.stateGas,
            },
          ]),
        ],
      }),
    ).toEqual(explicit)
  })
})
