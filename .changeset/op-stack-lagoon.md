---
"viem": patch
---

pr: #5625

Fixed `viem/op-stack` withdrawals on chains that move to a shared `DisputeGameFactory` in OP Stack Upgrade 22 (Lagoon) by reading the factory from the portal instead of `targetChain`, treated `ZK_DISPUTE_GAME` (game type `10`) as a super-root game in `Game.isSuper`, and decoded the `opGasRefund` field in `TransactionReceipt.fromRpc`.
