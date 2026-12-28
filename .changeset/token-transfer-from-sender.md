---
"viem": patch
---

Fixed `token.transfer` and `token.transferSync` using `from` instead of the account as the transaction sender on chains with a transaction request formatter, such as Celo, Tempo, and ZKsync.
