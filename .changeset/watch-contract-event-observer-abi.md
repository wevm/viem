---
"viem": patch
---

Fixed `watchContractEvent` delivering the logs of another watcher when two watchers on one client differed only in their `abi`.
