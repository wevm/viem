---
"viem": patch
---

pr: #5697

Fixed `RpcClient.http` (and so the `http` transport) to reject at the timeout even when a custom `fetchFn` ignores the abort signal.
