---
"viem": patch
---

Fixed `getLogs` and `getContractEvents` dropping matching logs when an `args` object filtered on named inputs of an event that also had an unnamed input.
