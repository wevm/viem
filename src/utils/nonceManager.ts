import type { Address } from 'abitype'

import { getTransactionCount } from '../actions/public/getTransactionCount.js'
import type { Client } from '../clients/createClient.js'
import type { MaybePromise } from '../types/utils.js'
import { LruMap } from './lru.js'

export type CreateNonceManagerParameters = {
  source: NonceManagerSource
}

type FunctionParameters = {
  address: Address
  chainId: number
}

type ResetParameters = FunctionParameters & {
  /**
   * The nonce that `consume` returned for the send being reset.
   *
   * Set when a prepare or send fails after `consume` returned a nonce, and
   * omitted when `consume` threw or `reset` is called outside of a send.
   * Managers that track a nonce per send can use it to release that nonce
   * only.
   *
   * A failed send does not prove the nonce is unused: the node may have
   * accepted the transaction before the request failed (e.g. a timeout).
   * Check the account's pending nonce before reusing a released nonce.
   */
  nonce?: number | undefined
}

export type NonceManager = {
  /** Get and increment a nonce. */
  consume: (
    parameters: FunctionParameters & { client: Client },
  ) => Promise<number>
  /** Increment a nonce. */
  increment: (chainId: FunctionParameters) => void
  /** Get a nonce. */
  get: (chainId: FunctionParameters & { client: Client }) => Promise<number>
  /** Reset a nonce. */
  reset: (chainId: ResetParameters) => void
}

/**
 * Creates a nonce manager for auto-incrementing transaction nonces.
 *
 * - Docs: https://viem.sh/docs/accounts/createNonceManager
 *
 * @example
 * ```ts
 * const nonceManager = createNonceManager({
 *   source: jsonRpc(),
 * })
 * ```
 */
export function createNonceManager(
  parameters: CreateNonceManagerParameters,
): NonceManager {
  const { source } = parameters

  const deltaMap = new Map()
  const nonceMap = new LruMap<number>(8192)
  const promiseMap = new Map<string, Promise<number>>()

  const getKey = ({ address, chainId }: FunctionParameters) =>
    `${address.toLowerCase()}.${chainId}`
  const resetCache = (key: string) => {
    deltaMap.delete(key)
    promiseMap.delete(key)
  }

  const get = async (
    key: string,
    { address, chainId, client }: FunctionParameters & { client: Client },
  ) => {
    let promise = promiseMap.get(key)
    if (!promise) {
      promise = (async () => {
        try {
          const nonce = await source.get({ address, chainId, client })
          const previousNonce = nonceMap.get(key)
          if (previousNonce !== undefined && nonce <= previousNonce)
            return previousNonce + 1
          nonceMap.delete(key)
          return nonce
        } finally {
          resetCache(key)
        }
      })()
      promiseMap.set(key, promise)
    }

    const delta = deltaMap.get(key) ?? 0
    return delta + (await promise)
  }
  const increment = (key: string) => {
    deltaMap.set(key, (deltaMap.get(key) ?? 0) + 1)
  }

  return {
    async consume(parameters) {
      const { address, chainId } = parameters
      const key = getKey(parameters)
      const promise = get(key, parameters)

      increment(key)
      const nonce = await promise

      await source.set({ address, chainId }, nonce)
      nonceMap.set(key, nonce)

      return nonce
    },
    async increment(parameters) {
      increment(getKey(parameters))
    },
    async get(parameters) {
      return get(getKey(parameters), parameters)
    },
    reset(parameters) {
      const key = getKey(parameters)
      // Releasing the latest consumed nonce hands it out again, and keeps
      // the nonces that were consumed before it.
      if (
        parameters.nonce !== undefined &&
        parameters.nonce === nonceMap.get(key) &&
        !promiseMap.has(key)
      ) {
        nonceMap.set(key, parameters.nonce - 1)
        return
      }
      nonceMap.delete(key)
      resetCache(key)
    },
  }
}

////////////////////////////////////////////////////////////////////////////////////////////
// Sources

export type NonceManagerSource = {
  /** Get a nonce. */
  get(parameters: FunctionParameters & { client: Client }): MaybePromise<number>
  /** Set a nonce. */
  set(parameters: FunctionParameters, nonce: number): MaybePromise<void>
}

/** JSON-RPC source for a nonce manager. */
export function jsonRpc(): NonceManagerSource {
  return {
    async get(parameters) {
      const { address, client } = parameters
      return getTransactionCount(client, {
        address,
        blockTag: 'pending',
      })
    },
    set() {},
  }
}

////////////////////////////////////////////////////////////////////////////////////////////
// Default

/** Default Nonce Manager with a JSON-RPC source. */
export const nonceManager = /*#__PURE__*/ createNonceManager({
  source: jsonRpc(),
})
