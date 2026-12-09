---
"viem": minor
---

Added TIP-1190 SLH-DSA-SHAKE-128s support to `viem/tempo`: the `SlhDsaShake128s` export, `Account.fromSlhDsa128` (standalone senders, `configV0` owners, and Keychain V2 access keys, each signing its role's 32-byte digest with pure-mode FIPS 205), and `SignatureType::SlhDsa128` access keys.
