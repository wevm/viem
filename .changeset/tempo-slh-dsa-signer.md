---
"viem": patch
---

`viem/tempo`: `Account.fromSlhDsa128` accepts a signer from `SlhDsaShake128s.createSigner` in place of a private key, reusing one loaded key across signatures.
