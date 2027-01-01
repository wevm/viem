import { getCode, token as tokenActions } from 'viem/actions'
import { Actions as TempoActions } from 'viem/tempo'
import { describe, expect, test } from 'vitest'
import { client, usdc } from '~test/token.js'
import { formatUnits } from '../../utils/unit/formatUnits.js'
import { getTotalSupply } from './getTotalSupply.js'

describe('getTotalSupply', () => {
  test('default', async () => {
    const totalSupply = await getTotalSupply(client, { token: usdc })
    // `totalSupply.amount` is a live mainnet-fork value.
    expect(typeof totalSupply.amount).toBe('bigint')
    expect(totalSupply.amount).toBeGreaterThan(0n)
    expect(totalSupply.formatted).toBe(formatUnits(totalSupply.amount, 6))
  })

  test('call', () => {
    const call = getTotalSupply.call(client, { token: usdc })
    expect({
      data: call.data,
      functionName: call.functionName,
      to: call.to,
    }).toMatchInlineSnapshot(`
      {
        "data": "0x18160ddd",
        "functionName": "totalSupply",
        "to": "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
      }
    `)
  })

  test('token: resolves total supply from client tokens', async () => {
    const totalSupply = await getTotalSupply(client, { token: 'usdc' })
    // `totalSupply.amount` is a live mainnet-fork value.
    expect(typeof totalSupply.amount).toBe('bigint')
    expect(totalSupply.amount).toBeGreaterThan(0n)
    expect(totalSupply.formatted).toBe(formatUnits(totalSupply.amount, 6))
  })

  test('token: call resolves address from client tokens', () => {
    const call = getTotalSupply.call(client, { token: 'usdc' })
    expect({
      data: call.data,
      functionName: call.functionName,
      to: call.to,
    }).toMatchInlineSnapshot(`
      {
        "data": "0x18160ddd",
        "functionName": "totalSupply",
        "to": "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
      }
    `)
  })
})

test.each(['ERC-20', 'Tempo SDK'] as const)(
  'stateOverride: resolves decimals for %s',
  async (family) => {
    const code = await getCode(client, {
      address: '0x6B175474E89094C44Da98b954EedeAC495271d0F',
    })
    if (!code) throw new Error('DAI runtime code not found')

    const token = '0x20c000000000000000000000000000000000f00d' as const
    const parameters = {
      token,
      stateOverride: [{ address: token, code }],
    }

    const result =
      family === 'ERC-20'
        ? await tokenActions.getTotalSupply(client, parameters)
        : await TempoActions.token.getTotalSupply(client, parameters)

    expect(result).toMatchInlineSnapshot(`
      {
        "amount": 0n,
        "decimals": 18,
        "formatted": "0",
      }
    `)
  },
)
