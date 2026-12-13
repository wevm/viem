---
"viem": patch
---

Fixed `contract.estimateGas` from `getContract` throwing a `TypeError` when the contract has only a Public Client and no `account` is passed.
