---
"viem": patch
---

`viem/experimental/erc7821`: Fixed `execute` and `executeBatches` throwing `ExecuteUnsupportedError` for the lifetime of the client after one failed support check, such as before an EIP-7702 delegation or during an RPC error.
