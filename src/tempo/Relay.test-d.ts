import {
  createClient,
  createClientResolver,
  type EIP1193RequestOptions,
  http,
} from 'viem'
import { tempo, tempoModerato } from 'viem/chains'
import { type Capabilities, Relay, Store } from 'viem/tempo'
import { expectTypeOf, test } from 'vitest'

test('handleRequest contextually types plugins and downstream handlers', () => {
  const handle = Relay.handleRequest(
    async (request, options) => {
      expectTypeOf(request).toEqualTypeOf<Relay.handleRequest.Request>()
      expectTypeOf(options?.chainId).toEqualTypeOf<number | undefined>()
      expectTypeOf(options).toExtend<EIP1193RequestOptions | undefined>()
      return '0x1069'
    },
    {
      plugins: [
        {
          async handleRequest(context, next) {
            const { request, options } = context
            expectTypeOf(next).toEqualTypeOf<() => Promise<void>>()
            expectTypeOf(request.params).toEqualTypeOf<
              readonly unknown[] | undefined
            >()
            expectTypeOf(
              options,
            ).toEqualTypeOf<Relay.handleRequest.RequestOptions>()
            return next()
          },
        },
      ],
    },
  )

  expectTypeOf(handle).toEqualTypeOf<Relay.handleRequest.Handler>()
  expectTypeOf(handle).toEqualTypeOf<
    (
      request: { method: string; params?: readonly unknown[] | undefined },
      options?:
        | (EIP1193RequestOptions & {
            chainId?: number | undefined
            response?: Relay.handleRequest.RequestOptions['response']
          })
        | undefined,
    ) => Promise<unknown>
  >()
  expectTypeOf(handle({ method: 'eth_chainId' })).toEqualTypeOf<
    Promise<unknown>
  >()
})

test('handleRequest accepts readonly plugins and exact optional properties', () => {
  const plugins = [
    {
      async handleRequest(_context, next) {
        await next()
      },
    },
  ] as const satisfies readonly Relay.Plugin[]
  const handle = Relay.handleRequest(async () => null, {
    timeout: 10_000,
    plugins,
    resolveTokens: (chainId) => {
      expectTypeOf(chainId).toEqualTypeOf<number>()
      return []
    },
  })
  Relay.handleRequest(handle, { plugins: undefined })
  handle(
    { method: 'eth_chainId', params: undefined },
    { chainId: undefined, retryCount: 0 },
  )

  // @ts-expect-error Plugins must return a request handler.
  Relay.handleRequest(handle, { plugins: [{ handleRequest: () => 1 }] })
  // @ts-expect-error Chain IDs are numbers.
  handle({ method: 'eth_chainId' }, { chainId: '0x1069' })
})

test('create infers client and resolver chains', () => {
  const client = createClient({ chain: tempo, transport: http() })
  const relay = Relay.create({ client })
  expectTypeOf(relay).toEqualTypeOf<Relay.create.ReturnType<typeof tempo.id>>()
  relay.request({ method: 'eth_chainId' })
  relay.fetch(new Request('https://relay.example'))
  // @ts-expect-error The single client has a different chain.
  relay.request({ method: 'eth_chainId' }, { chainId: tempoModerato.id })
  const resolver = createClientResolver({
    chains: [tempo, tempoModerato],
    transport: () => http(),
  })
  const multichain = Relay.create({ getClient: resolver.getClient })
  expectTypeOf(multichain).toEqualTypeOf<
    Relay.create.ReturnType<typeof tempo.id | typeof tempoModerato.id>
  >()
  multichain.request({ method: 'eth_chainId' }, { chainId: tempoModerato.id })
  // @ts-expect-error The resolver does not configure this chain.
  multichain.fetch(new Request('https://relay.example'), { chainId: 1 })
  // @ts-expect-error Client selection is required.
  Relay.create({})
  // @ts-expect-error Only one client selection strategy is allowed.
  Relay.create({ client, getClient: resolver.getClient })
  // @ts-expect-error Single clients must have a configured chain.
  Relay.create({ client: createClient({ transport: http() }) })
})

test('create contextually types inline client resolvers', () => {
  const relay = Relay.create({
    getClient({ chainId }) {
      expectTypeOf(chainId).toEqualTypeOf<number>()
      return createClient({ chain: tempo, transport: http() })
    },
  })
  expectTypeOf(relay).toEqualTypeOf<Relay.create.ReturnType<number>>()
})

test('transaction plugins expose typed policies and caches', () => {
  const plugins: readonly Relay.Plugin[] = [
    Relay.feeToken(),
    Relay.simulate(),
    Relay.feePayer({
      validate(transaction) {
        expectTypeOf(transaction.from).toEqualTypeOf<
          `0x${string}` | undefined
        >()
        return 'spend_limit_exceeded'
      },
      feeToken({ chainId }) {
        expectTypeOf(chainId).toEqualTypeOf<number>()
        return undefined
      },
      onRejected(event) {
        expectTypeOf(event).toEqualTypeOf<Relay.feePayer.SponsoredEvent>()
      },
      onSponsored(event) {
        expectTypeOf(event).toEqualTypeOf<Relay.feePayer.SponsoredEvent>()
        expectTypeOf(event.feePayer).toEqualTypeOf<`0x${string}`>()
        return { subsidized: false }
      },
    }),
  ]
  Relay.handleRequest(async () => null, {
    plugins,
    resolveTokens: (chainId) => {
      expectTypeOf(chainId).toEqualTypeOf<number>()
      return []
    },
  })
  // @ts-expect-error A policy must return a supported verdict.
  Relay.feePayer({ validate: () => 'allow' })
  // @ts-expect-error A fee-token resolver must return an address.
  Relay.feePayer({ feeToken: () => 'pathUSD' })
  // @ts-expect-error Tokens must be addresses.
  Relay.handleRequest(async () => null, { resolveTokens: () => ['pathUSD'] })
})

test('fill capabilities type the autoSwap capability', () => {
  type ReturnType = Capabilities.Schema['fillTransaction']['ReturnType']

  expectTypeOf<ReturnType['autoSwap']>().toEqualTypeOf<
    Capabilities.AutoSwap | undefined
  >()
  expectTypeOf<Capabilities.AutoSwap>().toEqualTypeOf<{
    calls: readonly { data: `0x${string}`; to: `0x${string}` }[]
    maxIn: Capabilities.AutoSwapAmount
    minOut: Capabilities.AutoSwapAmount
    slippage: number
  }>()
  expectTypeOf<Capabilities.AutoSwapAmount>().toEqualTypeOf<{
    decimals: number
    formatted: string
    name: string
    symbol: string
    token: `0x${string}`
    value: `0x${string}`
  }>()
})

test('handleRequest exposes the resolved chain', async () => {
  const handle = Relay.handleRequest(
    async (_request, options) => {
      expectTypeOf(options?.chainId).toEqualTypeOf<number | undefined>()
    },
    { plugins: [Relay.accounts({ store: Store.memory() })] },
  )

  await handle({ method: 'eth_blockNumber' }, { chainId: 4217 })
})

test('accounts passes the lookup to resolveConfig', () => {
  Relay.accounts({
    resolveConfig(options) {
      expectTypeOf(
        options,
      ).toEqualTypeOf<Relay.accounts.resolveConfig.Options>()
      expectTypeOf(options.chainId).toEqualTypeOf<number>()
      return null
    },
    store: Store.memory(),
  })
})
