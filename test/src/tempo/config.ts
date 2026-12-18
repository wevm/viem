import { setTimeout } from 'node:timers/promises'
import { Mnemonic } from 'ox'
import { generateMnemonic } from '../../../src/accounts/generateMnemonic.js'
import { english } from '../../../src/accounts/wordlists.js'
import { sendTransactionSync } from '../../../src/actions/index.js'
import {
  tempo,
  tempoDevnet,
  tempoLocalnet,
  tempoModerato,
} from '../../../src/chains/index.js'
import {
  type Address,
  type Chain,
  type Client,
  type ClientConfig,
  createClient,
  defineChain,
  type HttpTransportConfig,
  isAddressEqual,
  type JsonRpcAccount,
  parseUnits,
  type Transport,
  type Account as viem_Account,
  http as viem_http,
} from '../../../src/index.js'
import * as Actions from '../../../src/tempo/actions/index.js'
import { Account, Addresses, Hardfork, Tick } from '../../../src/tempo/index.js'
import { defineToken } from '../../../src/tokens/index.js'
import { rpcUrl } from './prool.js'

export const nodeEnv = import.meta.env.VITE_TEMPO_ENV || 'localnet'

/** Whether the test chain supports configurable accounts (T14). */
export const configurableAccounts =
  nodeEnv === 'localnet' &&
  !Hardfork.lt(
    (import.meta.env.VITE_TEMPO_HARDFORK ?? 'Tnext').toLowerCase(),
    't14',
  )

/** Whether the local node enables TIP-1190 SLH-DSA owners (dev genesis `slhDsaTime`). */
export const slhDsa =
  configurableAccounts && import.meta.env.VITE_TEMPO_SLH_DSA === 'true'

/** Whether the local node accepts TIP-1193 ML-DSA-65 signatures (T15). */
export const mlDsa =
  nodeEnv === 'localnet' &&
  !Hardfork.lt(
    (import.meta.env.VITE_TEMPO_HARDFORK ?? 'Tnext').toLowerCase(),
    't15',
  )

/** Whether the test chain serves the ValidatorConfig V1 precompile (removed in T15). */
export const validatorConfigV1 =
  nodeEnv !== 'localnet' ||
  Hardfork.lt(
    (import.meta.env.VITE_TEMPO_HARDFORK ?? 'Tnext').toLowerCase(),
    't15',
  )

const accountsMnemonic = (() => {
  if (nodeEnv === 'localnet')
    return 'test test test test test test test test test test test junk'
  return generateMnemonic(english)
})()

export const accounts = Array.from({ length: 21 }, (_, i) => {
  const privateKey = Mnemonic.toPrivateKey(accountsMnemonic, {
    as: 'Hex',
    path: Mnemonic.path({ account: i }),
  })
  return Account.fromSecp256k1(privateKey)
}) as unknown as FixedArray<Account.RootAccount, 21>

export const addresses = {
  pathUsd: '0x20c0000000000000000000000000000000000000',
  alphaUsd: '0x20c0000000000000000000000000000000000001',
  DONOTUSE: '0x20c000000000000000000000033abb6ac7d235e5',
} as const

export const chain = (() => {
  switch (nodeEnv) {
    case 'mainnet':
      return tempo
    case 'testnet':
      return tempoModerato
    case 'devnet':
      return tempoDevnet
    default:
      return defineChain({
        ...tempoLocalnet,
        rpcUrls: { default: { http: [rpcUrl] } },
      })
  }
})()

export const tokens = [
  defineToken({
    addresses: { [chain.id]: addresses.pathUsd },
    currency: 'USD',
    decimals: 6,
    name: 'PathUSD',
    symbol: 'pathUSD',
  }),
  defineToken({
    addresses: { [chain.id]: addresses.alphaUsd },
    currency: 'USD',
    decimals: 6,
    name: 'AlphaUSD',
    symbol: 'alphaUSD',
  }),
]

export function debugOptions({
  rpcUrl,
}: {
  rpcUrl: string
}): HttpTransportConfig | undefined {
  if (import.meta.env.VITE_TEMPO_HTTP_LOG !== 'true') return undefined
  return {
    async onFetchRequest(_, init) {
      console.log(`curl \\
${rpcUrl} \\
-X POST \\
-H "Content-Type: application/json" \\
-d '${JSON.stringify(JSON.parse(init.body as string))}'`)
    },
    async onFetchResponse(response) {
      console.log(`> ${JSON.stringify(await response.clone().json())}`)
    },
  }
}

export const feeToken = (() => {
  if (nodeEnv === 'mainnet') return addresses.DONOTUSE
  return addresses.pathUsd
})()

let nextRequestAt = 0

export const http = (url = rpcUrl) => {
  const debug = debugOptions({ rpcUrl: url })
  return viem_http(url, {
    ...debug,
    async onFetchRequest(request, init) {
      // Deployed RPCs rate-limit bursts, including non-retried transaction submissions.
      if (nodeEnv !== 'localnet' && url === rpcUrl) {
        const now = Date.now()
        const delay = Math.max(0, nextRequestAt - now)
        nextRequestAt = now + delay + 250
        await setTimeout(delay)
      }
      return debug?.onFetchRequest?.(request, init)
    },
    ...(import.meta.env.VITE_TEMPO_CREDENTIALS
      ? {
          fetchOptions: {
            headers: {
              Authorization: `Basic ${btoa(import.meta.env.VITE_TEMPO_CREDENTIALS)}`,
            },
          },
        }
      : {}),
  })
}

export function getClient<
  chain_ extends Chain | undefined = typeof tempoLocalnet,
  accountOrAddress extends viem_Account | Address | undefined = undefined,
>(
  parameters: Partial<
    Pick<
      ClientConfig<Transport, chain_, accountOrAddress>,
      'account' | 'batch' | 'chain' | 'tokens' | 'transport'
    >
  > = {},
): Client<
  Transport,
  chain_,
  accountOrAddress extends Address
    ? JsonRpcAccount<accountOrAddress>
    : accountOrAddress
> {
  return createClient({
    pollingInterval: nodeEnv === 'localnet' ? 100 : 1_000,
    chain,
    tokens,
    transport: http(rpcUrl),
    ...parameters,
  }) as never
}

export async function setupToken(
  client: Client<Transport, Chain, viem_Account>,
  parameters: Partial<
    Awaited<ReturnType<typeof Actions.token.createSync>>
  > = {},
) {
  const token = await Actions.token.createSync(client, {
    currency: 'USD',
    name: 'Test Token',
    symbol: 'TST',
    ...parameters,
  })

  await Actions.token.grantRolesSync(client, {
    roles: ['issuer'],
    to: client.account.address,
    token: token.token,
  })

  await Actions.token.mintSync(client, {
    amount: parseUnits('10000', 6),
    to: client.account.address,
    token: token.token,
  })

  return token
}

export async function setupPoolWithLiquidity(
  client: Client<Transport, Chain, viem_Account>,
) {
  // Create a new token for testing
  const { token } = await Actions.token.createSync(client, {
    name: 'Test Token',
    symbol: 'TEST',
    currency: 'USD',
  })

  // Grant issuer role to mint tokens
  await Actions.token.grantRolesSync(client, {
    token,
    roles: ['issuer'],
    to: client.account.address,
  })

  // Mint some tokens to account
  await Actions.token.mintSync(client, {
    to: client.account.address,
    amount: parseUnits('1000', 6),
    token,
  })

  // Add liquidity to pool
  await Actions.amm.mintSync(client, {
    userTokenAddress: token,
    validatorTokenAddress: addresses.alphaUsd,
    validatorTokenAmount: parseUnits('100', 6),
    to: client.account.address,
  })

  return { tokenAddress: token }
}

export async function setupTokenPair(
  client: Client<Transport, typeof tempoLocalnet, viem_Account>,
) {
  // Create quote token
  const { token: quoteToken } = await Actions.token.createSync(client, {
    name: 'Test Quote Token',
    symbol: 'QUOTE',
    currency: 'USD',
  })

  // Create base token
  const { token: baseToken } = await Actions.token.createSync(client, {
    name: 'Test Base Token',
    symbol: 'BASE',
    currency: 'USD',
    quoteToken,
  })

  await sendTransactionSync(client, {
    calls: [
      Actions.token.grantRoles.call(client, {
        token: baseToken,
        role: 'issuer',
        to: client.account.address,
      }),
      Actions.token.grantRoles.call(client, {
        token: quoteToken,
        role: 'issuer',
        to: client.account.address,
      }),
      Actions.token.mint.call(client, {
        token: baseToken,
        to: client.account.address,
        amount: parseUnits('10000', 6),
      }),
      Actions.token.mint.call(client, {
        token: quoteToken,
        to: client.account.address,
        amount: parseUnits('10000', 6),
      }),
      Actions.token.approve.call(client, {
        token: baseToken,
        spender: Addresses.stablecoinDex,
        amount: { decimals: 6, formatted: '10000' },
      }),
      Actions.token.approve.call(client, {
        token: quoteToken,
        spender: Addresses.stablecoinDex,
        amount: { decimals: 6, formatted: '10000' },
      }),
    ],
  })

  // Create the pair on the DEX
  return await Actions.dex.createPairSync(client, {
    base: baseToken,
  })
}

export async function setupOrders(
  client: Client<Transport, typeof tempoLocalnet, viem_Account>,
) {
  const { base: base1 } = await setupTokenPair(client)
  const { base: base2 } = await setupTokenPair(client)

  const bases = [base1, base2]

  // Create 50 orders with varying amounts, ticks, and tokens
  const calls = []
  for (let i = 0; i < 50; i++) {
    const token = bases[i % bases.length]!
    const amount = parseUnits(String(50 + i * 10), 6)
    const isBuy = i % 2 === 0
    const tickPrice = 1.0 + ((i % 20) - 10) * 0.001
    const tick = Tick.fromPrice(String(tickPrice))

    calls.push(
      Actions.dex.place.call({
        token,
        amount,
        type: isBuy ? 'buy' : 'sell',
        tick,
      }),
    )
  }

  await sendTransactionSync(client, { calls } as never)

  return { bases }
}

export async function setupFeeToken(
  client: Client<Transport, Chain>,
  parameters: setupFeeToken.Parameters,
) {
  const { account: targetAccount } = parameters

  const account = accounts.at(0)!

  if (!isAddressEqual(account.address, targetAccount.address)) {
    await Actions.token.transferSync(client, {
      account,
      amount: { formatted: '10000' },
      to: targetAccount.address,
      token: feeToken,
    })
  }

  if (nodeEnv === 'mainnet')
    await Actions.fee.setUserTokenSync(client, {
      account: targetAccount,
      feeToken,
      token: feeToken,
    })
}

export declare namespace setupFeeToken {
  export type Parameters = {
    /** Account to fund. */
    account: Account.Account
  }
}

type FixedArray<
  type,
  count extends number,
  result extends readonly type[] = [],
> = result['length'] extends count
  ? result
  : FixedArray<type, count, readonly [...result, type]>
