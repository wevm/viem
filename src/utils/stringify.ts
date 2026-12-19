import type { ErrorType } from '../errors/utils.js'

export type StringifyErrorType = ErrorType

export const stringify: typeof JSON.stringify = (value, replacer, space) => {
  if (Array.isArray(replacer)) {
    // Same property list as `JSON.stringify`: string and number entries
    // (primitive or boxed), in order, without duplicates.
    const keys = [
      ...new Set(
        replacer.flatMap((key: unknown) =>
          typeof key === 'string' ||
          typeof key === 'number' ||
          key instanceof String ||
          key instanceof Number
            ? [String(key)]
            : [],
        ),
      ),
    ]
    // Serialize each object as a view that exposes only the listed keys, in
    // list order, read with a property get like `JSON.stringify` does.
    return stringify(
      value,
      (_, value) => {
        if (
          typeof value !== 'object' ||
          value === null ||
          Array.isArray(value) ||
          value instanceof Boolean ||
          value instanceof Number ||
          value instanceof String ||
          (JSON as { isRawJSON?: (value: unknown) => boolean }).isRawJSON?.(
            value,
          )
        )
          return value
        return new Proxy(
          {},
          {
            get: (_, key) => value[key],
            getOwnPropertyDescriptor: () => ({
              configurable: true,
              enumerable: true,
            }),
            ownKeys: () => keys,
          },
        )
      },
      space,
    )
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
