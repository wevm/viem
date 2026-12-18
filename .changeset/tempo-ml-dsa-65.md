---
"viem": minor
---

`viem/tempo`: Added TIP-1193 ML-DSA-65 support: the `MlDsa65` export, `Account.fromMlDsa65` (standalone senders, configurable account owners, Keychain V2 access keys, key authorization roots, and Tempo authorization list entries, each signing its role's 32-byte digest with pure-mode FIPS 204), and `SignatureType::MlDsa65` access keys.
