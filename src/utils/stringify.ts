import type { ErrorType } from '../errors/utils.js'

export type StringifyErrorType = ErrorType

/**
 * `JSON.stringify` that serializes bigints as decimal strings.
 *
 * An array replacer keeps only the listed object keys, in the object's own key
 * order (`JSON.stringify` uses the list's order).
 */
export const stringify: typeof JSON.stringify = (value, replacer, space) => {
  const allowed = Array.isArray(replacer)
    ? new Set(replacer.map(String))
    : undefined
  // `JSON.stringify` calls the replacer for the root value first. Tracking it
  // keeps the root while still filtering properties named `''`.
  let root = true
  return JSON.stringify(
    value,
    function (key, value_) {
      if (allowed) {
        if (root) root = false
        else if (!Array.isArray(this) && !allowed.has(key)) return undefined
      }
      const value = typeof value_ === 'bigint' ? value_.toString() : value_
      return typeof replacer === 'function'
        ? replacer.call(this, key, value)
        : value
    },
    space,
  )
}
