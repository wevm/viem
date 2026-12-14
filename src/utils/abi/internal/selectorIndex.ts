import type { Abi } from 'abitype'

import type { Hex } from '../../../types/misc.js'

/** ABI items by selector, and the ABI items they were indexed from. */
export type SelectorIndex = {
  abi: readonly Abi[number][]
  items: Map<Hex, Abi[number][]> | undefined
}

/**
 * Returns the items of an ABI by selector, in ABI order, computing each
 * selector once per ABI instead of once per lookup.
 *
 * Returns `undefined` when a selector cannot be computed for an item, so the
 * caller scans the ABI and throws (or not) exactly as the scan does.
 *
 * @internal
 */
export function getSelectorIndex(
  abi: Abi,
  cache: WeakMap<Abi, SelectorIndex>,
  toSelector: (item: Abi[number]) => Hex | undefined,
): ReadonlyMap<Hex, readonly Abi[number][]> | undefined {
  const cached = cache.get(abi)
  // An ABI whose items were added, removed, replaced, or reordered since it
  // was indexed is indexed again.
  if (
    cached &&
    cached.abi.length === abi.length &&
    cached.abi.every((item, i) => item === abi[i])
  )
    return cached.items

  const items = (() => {
    try {
      const items = new Map<Hex, Abi[number][]>()
      for (const item of abi) {
        const selector = toSelector(item)
        if (!selector) continue
        const list = items.get(selector)
        if (list) list.push(item)
        else items.set(selector, [item])
      }
      return items
    } catch {
      return undefined
    }
  })()
  cache.set(abi, { abi: [...abi], items })
  return items
}
