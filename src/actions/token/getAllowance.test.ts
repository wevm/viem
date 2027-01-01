import { getCode, token as tokenActions } from 'viem/actions'
import { Actions as TempoActions } from 'viem/tempo'
import { describe, expect, test } from 'vitest'
import { accounts, client, holder, usdc } from '~test/token.js'
import { getAllowance } from './getAllowance.js'

const spender = accounts[0].address

describe('getAllowance', () => {
  test('default', async () => {
    const result = await getAllowance(client, {
      token: usdc,
      account: holder,
      spender,
    })
    expect(result).toMatchInlineSnapshot(`
      {
        "amount": 0n,
        "decimals": 6,
        "formatted": "0",
      }
    `)
  })

  test('call', () => {
    const call = getAllowance.call(client, {
      token: usdc,
      account: holder,
      spender,
    })
    expect({
      data: call.data,
      functionName: call.functionName,
      to: call.to,
    }).toMatchInlineSnapshot(`
      {
        "data": "0xdd62ed3e0000000000000000000000005414d89a8bf7e99d732bc52f3e6a3ef461c0c078000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266",
        "functionName": "allowance",
        "to": "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
      }
    `)
  })

  test('token: resolves address from client tokens', async () => {
    const result = await getAllowance(client, {
      token: 'usdc',
      account: holder,
      spender,
    })
    expect(result).toMatchInlineSnapshot(`
      {
        "amount": 0n,
        "decimals": 6,
        "formatted": "0",
      }
    `)
  })

  test('token: call resolves address from client tokens', () => {
    const call = getAllowance.call(client, {
      token: 'usdc',
      account: holder,
      spender,
    })
    expect({
      data: call.data,
      functionName: call.functionName,
      to: call.to,
    }).toMatchInlineSnapshot(`
      {
        "data": "0xdd62ed3e0000000000000000000000005414d89a8bf7e99d732bc52f3e6a3ef461c0c078000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266",
        "functionName": "allowance",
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
      account: '0x0000000000000000000000000000000000000101' as const,
      spender: '0x0000000000000000000000000000000000000102' as const,
      stateOverride: [{ address: token, code }],
    }

    const result =
      family === 'ERC-20'
        ? await tokenActions.getAllowance(client, parameters)
        : await TempoActions.token.getAllowance(client, parameters)

    expect(result).toMatchInlineSnapshot(`
      {
        "amount": 0n,
        "decimals": 18,
        "formatted": "0",
      }
    `)
  },
)
