---
"viem": patch
---

Updated `ox` to `0.16.7`, which derives SLH-DSA-SHAKE-128s (`0x06`) Tempo addresses with the [TIP-1190](https://tips.sh/1190) Keccak-256 derivation the Tempo node now uses, so every `Account.fromSlhDsa128` address changes, and allows direct SLH-DSA-SHAKE-128s signers in Tempo authorization lists.
