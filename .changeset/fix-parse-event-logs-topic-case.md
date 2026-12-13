---
"viem": patch
---

Fixed `parseEventLogs` matching indexed `string` and `bytes` topic hashes case-insensitively when log topics contain uppercase hex.
