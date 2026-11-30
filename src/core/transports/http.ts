import { RpcResponse } from 'ox'
import type { RpcSchema } from 'ox'

import * as promise from '../internal/promise.js'
import { uid } from '../internal/uid.js'
import * as RpcClient from '../../utils/RpcClient.js'
import * as Transport from '../Transport.js'

/** An HTTP JSON-RPC {@link Transport}. */
export type Http<raw extends boolean = false> = Transport.Transport<
  'http',
  {
    /** Request configuration passed to `fetch`. */
    fetchOptions?: RpcClient.http.Options['fetchOptions'] | undefined
    /** URL of the JSON-RPC endpoint. */
    url: string
  },
  Transport.RequestFn<RpcSchema.Default, raw>
>

/**
 * Creates an HTTP JSON-RPC transport. When no `url` is provided, falls back
 * to the chain's default HTTP RPC URL.
 *
 * @example
 * ```ts
 * import { Client, http } from 'viem'
 * import { mainnet } from 'viem/chains'
 *
 * const client = Client.create({
 *   chain: mainnet,
 *   transport: http('https://eth.merkle.io'),
 * })
 * ```
 */
export function http<raw extends boolean = false>(
  url?: string | undefined,
  options: http.Options<raw> = {},
): Http<raw> {
  const { batch } = options
  // Scopes batches to this `http()` instance, so transports with other
  // headers or request configuration never share a batch.
  const batchId = uid()
  return Transport.from({
    key: options.key ?? 'http',
    name: options.name ?? 'HTTP JSON-RPC',
    type: 'http',
    setup({ chain, retryCount, timeout }) {
      const { batchSize = 1000, wait = 0 } =
        typeof batch === 'object' ? batch : {}
      const urls = chain?.rpcUrls?.http
      const url_ = url ?? (typeof urls === 'string' ? urls : urls?.[0])
      if (!url_) throw new Transport.UrlRequiredError()
      const timeout_ = options.timeout ?? timeout ?? 10_000

      const client = RpcClient.http(url_, {
        fetchFn: options.fetchFn,
        fetchOptions: options.fetchOptions,
        maxResponseBodySize: options.maxResponseBodySize,
        onRequest: options.onFetchRequest,
        onResponse: options.onFetchResponse,
        timeout: timeout_,
      })

      return {
        fetchOptions: options.fetchOptions,
        methods: options.methods,
        retryCount: options.retryCount ?? retryCount,
        retryDelay: options.retryDelay,
        timeout: timeout_,
        url: url_,
        async request({ method, params }, opts) {
          const body: RpcClient.RpcRequest = { method, params }
          const fetchOptions = opts?.signal
            ? { signal: opts.signal }
            : undefined

          const { schedule } = promise.createBatchScheduler({
            id: `${batchId}.${url_}.${getSignalId(opts?.signal)}`,
            wait,
            shouldSplitBatch: (size) => size > batchSize,
            // Give every request its id before the batch goes out. A reply
            // that carries the id of a request goes only to that request.
            // Replies that carry no requested id, such as `id: null` when the
            // server could not read a request, fill the requests left without
            // a reply in order. A request still without a reply gets an error.
            fn: async (requests: RpcClient.RpcRequest[]) => {
              const body = requests.map((request, id) => ({ ...request, id }))
              const replies = await client.request({ body, fetchOptions })
              // Ids are compared as strings, since some servers echo a
              // numeric id back as a string.
              const byId = new Map<string, RpcResponse.RpcResponse | undefined>(
                body.map(({ id }) => [String(id), undefined]),
              )
              const unattributed: RpcResponse.RpcResponse[] = []
              for (const reply of replies) {
                const id = String(reply.id)
                if (byId.has(id)) byId.set(id, reply)
                else unattributed.push(reply)
              }
              return body.map(
                ({ id }): RpcResponse.RpcResponse =>
                  byId.get(String(id)) ??
                  unattributed.shift() ?? {
                    jsonrpc: '2.0',
                    id,
                    error: {
                      code: -32603,
                      message: 'Missing response for request.',
                    },
                  },
              )
            },
          })

          const responses = await (
            batch
              ? schedule(body)
              : client.request({ body, fetchOptions }).then((r) => [r])
          ).catch((error) => {
            // Raw transports also return JSON-RPC errors from non-2xx responses.
            if (
              options.raw &&
              error instanceof RpcClient.HttpError &&
              error.rpcError
            )
              return [{ error: error.rpcError, result: undefined }]
            throw error
          })
          const { error, result } = responses[0] as {
            error?:
              | { code: number; message: string; data?: unknown }
              | undefined
            result?: unknown
          }

          if (options.raw) return { error, result }
          if (error) throw RpcResponse.parseError(error)
          return result
        },
      }
    },
  }) as Http<raw>
}

export declare namespace http {
  type Options<raw extends boolean = boolean> = {
    /**
     * Whether to batch JSON-RPC requests. Requests are batched per `http()`
     * instance. @default false
     */
    batch?:
      | boolean
      | {
          /** Max requests per batch. @default 1_000 */
          batchSize?: number | undefined
          /** Max ms to wait before sending a batch. @default 0 */
          wait?: number | undefined
        }
      | undefined
    /** Override for the `fetch` function. */
    fetchFn?: RpcClient.http.Options['fetchFn'] | undefined
    /** Request configuration passed to `fetch`. */
    fetchOptions?: RpcClient.http.Options['fetchOptions'] | undefined
    /** Transport key. @default 'http' */
    key?: string | undefined
    /** Maximum response body size in bytes. Set to `false` to disable. @default 10_485_760 */
    maxResponseBodySize?:
      | RpcClient.http.Options['maxResponseBodySize']
      | undefined
    /** RPC methods to include or exclude. */
    methods?: { include?: string[] } | { exclude?: string[] } | undefined
    /** Transport name. @default 'HTTP JSON-RPC' */
    name?: string | undefined
    /** Callback invoked before each fetch. */
    onFetchRequest?: RpcClient.http.Options['onRequest'] | undefined
    /** Callback invoked with each raw response. */
    onFetchResponse?: RpcClient.http.Options['onResponse'] | undefined
    /** Return JSON-RPC errors instead of throwing. @default false */
    raw?: raw | undefined
    /** Max retries per request. @default 3 */
    retryCount?: number | undefined
    /** Base delay (ms) between retries. @default 150 */
    retryDelay?: number | undefined
    /** Request timeout (ms). @default 10_000 */
    timeout?: number | undefined
  }
}

// Per-signal batch scoping so abort signals don't share a batch. @internal
let signalId = 0
const signalIds = /*#__PURE__*/ new WeakMap<AbortSignal, number>()
function getSignalId(signal: AbortSignal | undefined): number | string {
  if (!signal) return 'default'
  const existing = signalIds.get(signal)
  if (existing !== undefined) return existing
  const next = signalId++
  signalIds.set(signal, next)
  return next
}
