---
"viem": patch
---

Fixed `watchEvent` and `watchContractEvent` polling an uninstalled filter forever when re-creating it failed, and skipping logs mined since the filter was installed when falling back to `eth_getLogs`.
