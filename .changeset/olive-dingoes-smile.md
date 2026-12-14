---
"viem": patch
---

Fixed `parseEventLogs` silently dropping every log when `args` filtered on a `tuple` or array parameter, indexed or not.
