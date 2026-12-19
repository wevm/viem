import type { ErrorType } from '../errors/utils.js'

export type StringifyErrorType = ErrorType

export const stringify: typeof JSON.stringify = (value, replacer, space) => {
  if (Array.isArray(replacer)) {
    // Drop unlisted object properties first so that bigints are handled and
    // unlisted values (e.g. circular references) are never serialized, then let
    // `JSON.stringify` apply the allowlist's key order and entry rules.
    const allowed = new Set(replacer.map(String))
    const json = stringify(value, function (key, value) {
      return key === '' || Array.isArray(this) || allowed.has(key)
        ? value
        : undefined
    })
    return json === undefined
      ? json
      : JSON.stringify(JSON.parse(json), replacer, space)
  }
  return JSON.stringify(
    value,
    function (key, value_) {
      const value = typeof value_ === 'bigint' ? value_.toString() : value_
      return typeof replacer === 'function'
        ? replacer.call(this, key, value)
        : value
    },
    space,
  )
}
