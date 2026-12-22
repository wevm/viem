import { SocketClosedError, TimeoutError } from '../../errors/request.js'
import type { ErrorType } from '../../errors/utils.js'
import type { RpcRequest, RpcResponse } from '../../types/rpc.js'
import {
  type CreateBatchSchedulerErrorType,
  createBatchScheduler,
} from '../promise/createBatchScheduler.js'
import { withTimeout } from '../promise/withTimeout.js'
import { idCache } from './id.js'

type Id = string | number
type CallbackFn = {
  onResponse: (message: any) => void
  onError?: ((error?: Error | Event | undefined) => void) | undefined
  body?: RpcRequest
}
type CallbackMap = Map<Id, CallbackFn>

export type GetSocketParameters = {
  onClose: () => void
  onError: (error?: Error | Event | undefined) => void
  onOpen: () => void
  onResponse: (data: RpcResponse) => void
}

export type Socket<socket extends {}> = socket & {
  close(): void
  ping?: (() => void) | undefined
  request(params: { body: RpcRequest }): void
}

export type SocketRpcClient<socket extends {}> = {
  close(): void
  socket: Socket<socket>
  request(params: {
    body: RpcRequest
    onError?: ((error?: Error | Event | undefined) => void) | undefined
    onResponse: (message: RpcResponse) => void
  }): void
  requestAsync(params: {
    body: RpcRequest
    timeout?: number | undefined
  }): Promise<RpcResponse>
  requests: CallbackMap
  subscriptions: CallbackMap
  url: string
}

export type GetSocketRpcClientParameters<socket extends {} = {}> = {
  getSocket(params: GetSocketParameters): Promise<Socket<socket>>
  /**
   * Whether or not to send keep-alive messages.
   * @default true
   */
  keepAlive?:
    | boolean
    | {
        /**
         * The interval (in ms) to send keep-alive messages.
         * @default 30_000
         */
        interval?: number | undefined
      }
    | undefined
  key?: string
  /**
   * Whether or not to attempt to reconnect on socket failure or closure.
   * @default true
   */
  reconnect?:
    | boolean
    | {
        /**
         * The maximum number of reconnection attempts.
         * @default 5
         */
        attempts?: number | undefined
        /**
         * The delay (in ms) between reconnection attempts.
         * @default 2_000
         */
        delay?: number | undefined
      }
    | undefined
  url: string
}

export type GetSocketRpcClientErrorType =
  | CreateBatchSchedulerErrorType
  | ErrorType

export const socketClientCache = /*#__PURE__*/ new Map<
  string,
  SocketRpcClient<Socket<{}>>
>()

/**
 * Rejection of a request that timed out. Replaced by a `TimeoutError`, which
 * serializes the request body, only once a request actually times out.
 */
const timedOut = /*#__PURE__*/ new Error('timed out')

export async function getSocketRpcClient<socket extends {}>(
  parameters: GetSocketRpcClientParameters<socket>,
): Promise<SocketRpcClient<socket>> {
  const {
    getSocket,
    keepAlive = true,
    key = 'socket',
    reconnect = true,
    url,
  } = parameters
  const { interval: keepAliveInterval = 30_000 } =
    typeof keepAlive === 'object' ? keepAlive : {}
  const { attempts = 5, delay = 2_000 } =
    typeof reconnect === 'object' ? reconnect : {}

  const id = JSON.stringify({ keepAlive, key, url, reconnect })
  let socketClient = socketClientCache.get(id)

  // If the socket already exists, return it.
  if (socketClient) return socketClient as {} as SocketRpcClient<socket>

  let reconnectCount = 0
  const { schedule } = createBatchScheduler<
    undefined,
    [SocketRpcClient<socket>]
  >({
    id,
    fn: async () => {
      // Set up a cache for incoming "synchronous" requests.
      const requests = new Map<Id, CallbackFn>()

      // Set up a cache for subscriptions (eth_subscribe).
      const subscriptions = new Map<Id, CallbackFn>()

      let error: Error | Event | undefined
      let socket: Socket<{}>
      let keepAliveTimer: ReturnType<typeof setInterval> | undefined
      let reconnectTimer: ReturnType<typeof setTimeout> | undefined

      let reconnectInProgress = false
      let intentionallyClosed = false
      function attemptReconnect() {
        // Attempt to reconnect.
        if (reconnect && !intentionallyClosed && reconnectCount < attempts) {
          if (reconnectInProgress) return
          reconnectInProgress = true
          reconnectCount++

          // Make sure the previous socket is definitely closed.
          socket?.close()

          reconnectTimer = setTimeout(async () => {
            reconnectTimer = undefined
            // Bail if the client was intentionally closed during the delay.
            if (intentionallyClosed) {
              reconnectInProgress = false
              return
            }
            try {
              await setup()
              reconnectInProgress = false
            } catch (error) {
              // biome-ignore lint/suspicious/noConsole: _
              console.error(error)
              // The failed socket's error and close events arrived while this
              // attempt was in progress, so schedule the next attempt here.
              reconnectInProgress = false
              attemptReconnect()
            }
          }, delay)
        }
        // The last attempt is still running. If it fails, it calls this again.
        else if (reconnectInProgress && !intentionallyClosed) return
        // Otherwise, clear all requests and subscriptions, and drop the client
        // and close its socket so the next request for this url opens a new one.
        else {
          requests.clear()
          subscriptions.clear()
          keepAliveTimer && clearInterval(keepAliveTimer)
          if (socketClientCache.get(id) === socketClient)
            socketClientCache.delete(id)
          // Closing calls this again, so mark the client closed first.
          if (intentionallyClosed) return
          intentionallyClosed = true
          socket?.close()
        }
      }

      // Set up socket implementation.
      async function setup() {
        const result = await getSocket({
          onClose() {
            // Notify all requests and subscriptions of the closure error.
            for (const request of requests.values())
              request.onError?.(new SocketClosedError({ url }))
            requests.clear()
            for (const subscription of subscriptions.values())
              subscription.onError?.(new SocketClosedError({ url }))

            attemptReconnect()
          },
          onError(error_) {
            error = error_

            // Notify all requests and subscriptions of the error.
            for (const request of requests.values()) request.onError?.(error)
            requests.clear()
            for (const subscription of subscriptions.values())
              subscription.onError?.(error)

            attemptReconnect()
          },
          onOpen() {
            error = undefined
            reconnectCount = 0
          },
          onResponse(data) {
            const isSubscription = data.method === 'eth_subscription'
            const id = isSubscription ? data.params.subscription : data.id
            const cache = isSubscription ? subscriptions : requests
            const callback = isSubscription
              ? cache.get(id)
              : getRequest(cache, id)
            if (callback) callback.onResponse(data)
            if (!isSubscription) deleteRequest(requests, id)
          },
        })

        if (intentionallyClosed) {
          result.close()
          return result
        }

        socket = result

        if (keepAlive) {
          if (keepAliveTimer) clearInterval(keepAliveTimer)
          keepAliveTimer = setInterval(() => socket.ping?.(), keepAliveInterval)
        }

        if (reconnect && subscriptions.size > 0) {
          for (const subscription of [...subscriptions.values()]) {
            const { body } = subscription
            if (!body) continue

            // Keep the subscription under its old id until the node answers, so
            // it is sent again if this socket fails first. Failures are reported
            // through the subscription, so the request has no `onError`.
            const id = body.id ?? idCache.take()
            requests.set(id, {
              onResponse(response) {
                // Drop the old id, or the key it was moved to below.
                for (const [key, value] of subscriptions)
                  if (value === subscription) subscriptions.delete(key)
                if (typeof response.result === 'string') {
                  // A node hands out an id once per connection, so another
                  // subscription under this id still waits for its answer under
                  // its old id. Move it to a numeric key, which no subscription id
                  // can equal, so the next reconnect sends it again.
                  const other = subscriptions.get(response.result)
                  if (other) subscriptions.set(idCache.take(), other)
                  subscriptions.set(response.result, subscription)
                }
                subscription.onResponse(response)
              },
            })
            try {
              socket.request({ body: { jsonrpc: '2.0', id, ...body } })
            } catch {
              // The socket is closing, and its close event reports the failure.
            }
          }
        }

        return result
      }
      try {
        await setup()
      } catch (error) {
        // The caller receives this error and no client is cached, so stop the
        // reconnects that the failed socket's error and close events schedule.
        intentionallyClosed = true
        clearTimeout(reconnectTimer)
        throw error
      }
      error = undefined

      // Create a new socket instance.
      socketClient = {
        close() {
          intentionallyClosed = true
          keepAliveTimer && clearInterval(keepAliveTimer)
          if (reconnectTimer) {
            clearTimeout(reconnectTimer)
            reconnectTimer = undefined
            reconnectInProgress = false
          }
          socket.close()
          // An evicted client must not evict the client that replaced it.
          if (socketClientCache.get(id) === socketClient)
            socketClientCache.delete(id)
        },
        get socket() {
          return socket
        },
        request({ body, onError, onResponse }) {
          if (error && onError) onError(error)

          const id = body.id ?? idCache.take()

          const callback = (response: RpcResponse) => {
            if (response.id != null && String(id) !== String(response.id))
              return

            // If we are subscribing to a topic, we want to set up a listener for incoming
            // messages.
            if (
              body.method === 'eth_subscribe' &&
              typeof response.result === 'string'
            )
              // Store `onResponse` rather than `callback` (which filters by this request's
              // id) so the re-subscribe on reconnect delivers the new id to the subscriber.
              subscriptions.set(response.result, {
                onResponse,
                onError,
                body,
              })

            onResponse(response)
          }

          // If we are unsubscribing from a topic, remove the listener immediately
          // to prevent it from being re-subscribed on reconnect.
          if (body.method === 'eth_unsubscribe')
            subscriptions.delete(body.params?.[0])

          requests.set(id, { onResponse: callback, onError })
          try {
            socket.request({
              body: {
                jsonrpc: '2.0',
                id,
                ...body,
              },
            })
          } catch (error) {
            onError?.(error as Error)
          }
        },
        async requestAsync({ body, timeout = 10_000 }) {
          const id = body.id ?? idCache.take()
          try {
            return await withTimeout(
              () =>
                new Promise<RpcResponse>((onResponse, onError) =>
                  this.request({
                    body: { ...body, id },
                    onError,
                    onResponse,
                  }),
                ),
              {
                errorInstance: timedOut,
                timeout,
              },
            )
          } catch (error) {
            if (error === timedOut) throw new TimeoutError({ body, url })
            throw error
          } finally {
            requests.delete(id)
          }
        },
        requests,
        subscriptions,
        url,
      }
      socketClientCache.set(id, socketClient)

      return [socketClient as {} as SocketRpcClient<socket>]
    },
  })

  const [_, [socketClient_]] = await schedule()
  return socketClient_
}

function getRequest(requests: CallbackMap, id: Id | null | undefined) {
  if (id == null) return
  const request = requests.get(id)
  if (request) return request
  // Some servers echo a numeric id as a string, and the reverse.
  if (typeof id === 'string') {
    const numeric = Number(id)
    if (String(numeric) === id) return requests.get(numeric)
    return
  }
  return requests.get(String(id))
}

function deleteRequest(requests: CallbackMap, id: Id | null | undefined) {
  if (id == null) return
  if (requests.delete(id)) return
  if (typeof id === 'string') {
    const numeric = Number(id)
    if (String(numeric) === id) requests.delete(numeric)
    return
  }
  requests.delete(String(id))
}
