---
"viem": patch
---

Fixed `getTransactionDetails`, `getBlockDetails` and `getL1BatchDetails` in `viem/zksync` returning raw hex and ISO strings instead of `bigint` and `Date`. `PublicZksyncRpcSchema` now types these `zks_*` methods with the raw wire format.
