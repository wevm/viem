import type { ErrorType } from '../errors/utils.js'
import type { MaybePromise } from '../types/utils.js'

type Callback = ((...args: any[]) => any) | undefined
type Callbacks = Record<string, Callback>

export type ObserveErrorType = ErrorType

/** @internal */
export const listenersCache = /*#__PURE__*/ new Map<
  string,
  { current: { id: number; fns: Callbacks }[] }
>()
/** @internal */
export const cleanupCache = /*#__PURE__*/ new Map<
  string,
  () => void | Promise<void>
>()

type EmitFunction<callbacks extends Callbacks> = (
  emit: callbacks,
) => MaybePromise<void | (() => void) | (() => Promise<void>)>

let callbackCount = 0

/**
 * @description Sets up an observer for a given function. If another function
 * is set up under the same observer id, the function will only be called once
 * for both instances of the observer.
 */
export function observe<callbacks extends Callbacks>(
  observerId: string,
  callbacks: callbacks,
  fn: EmitFunction<callbacks>,
) {
  const callbackId = ++callbackCount

  // Each observer lifetime shares one holder. Its list is replaced, not
  // mutated, so delivery iterates a stable list and a late emit from a
  // stopped observer cannot reach a new observer that reuses the id.
  const listeners = listenersCache.get(observerId) ?? { current: [] }
  listeners.current = [...listeners.current, { id: callbackId, fns: callbacks }]

  const unwatch = () => {
    if (!listeners.current.some((cb) => cb.id === callbackId)) return
    listeners.current = listeners.current.filter((cb) => cb.id !== callbackId)
    if (listeners.current.length > 0) return

    const cleanup = cleanupCache.get(observerId)
    listenersCache.delete(observerId)
    cleanupCache.delete(observerId)
    const p = cleanup?.()
    if (p instanceof Promise) p.catch(() => {})
  }

  if (listeners.current.length > 1) return unwatch
  listenersCache.set(observerId, listeners)

  const emit: callbacks = {} as callbacks
  for (const key in callbacks) {
    emit[key] = ((
      ...args: Parameters<NonNullable<callbacks[keyof callbacks]>>
    ) => {
      for (const listener of listeners.current) listener.fns[key]?.(...args)
    }) as callbacks[Extract<keyof callbacks, string>]
  }

  const cleanup = fn(emit)
  if (typeof cleanup === 'function') cleanupCache.set(observerId, cleanup)

  return unwatch
}
