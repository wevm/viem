import type { ErrorType } from '../errors/utils.js'

export type StringifyErrorType = ErrorType

export const stringify: typeof JSON.stringify = (value, replacer, space) => {
  if (Array.isArray(replacer)) {
    // Checks for a boxed primitive by its internal slot, so it also works for
    // values from other realms. The tag check skips the throwing brand check
    // for ordinary objects.
    const boxed = (
      value: unknown,
      types: readonly (
        | BooleanConstructor
        | NumberConstructor
        | StringConstructor
      )[],
    ) => {
      const tag = Object.prototype.toString.call(value)
      return types.some((type) => {
        if (tag !== `[object ${type.name}]`) return false
        try {
          ;(type.prototype.valueOf as () => unknown).call(value)
          return true
        } catch {
          return false
        }
      })
    }
    // Same property list as `JSON.stringify`: string and number entries
    // (primitive or boxed), in order, without duplicates.
    const keys = [
      ...new Set(
        replacer.flatMap((key: unknown) =>
          typeof key === 'string' ||
          typeof key === 'number' ||
          boxed(key, [Number, String])
            ? [String(key)]
            : [],
        ),
      ),
    ]
    // Serialize each object as a view that exposes only the listed keys, in
    // list order, read with a property get like `JSON.stringify` does. Each
    // object keeps one view so that `JSON.stringify` still detects cycles.
    const views = new WeakMap<object, object>()
    return stringify(
      value,
      (_, value) => {
        if (
          typeof value !== 'object' ||
          value === null ||
          Array.isArray(value) ||
          boxed(value, [Boolean, Number, String]) ||
          (JSON as { isRawJSON?: (value: unknown) => boolean }).isRawJSON?.(
            value,
          )
        )
          return value
        let view = views.get(value)
        if (!view) {
          view = new Proxy(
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
          views.set(value, view)
        }
        return view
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
