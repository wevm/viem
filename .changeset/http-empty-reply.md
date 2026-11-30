---
"viem": patch
---

pr: #5578

Fixed `RpcClient.http` and the `http` transport to throw `RpcClient.HttpError` for an empty or non-JSON-RPC HTTP 200 reply to a single request instead of resolving it as a success.
