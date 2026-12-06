---
"viem": minor
---

Added TIP-1193 ML-DSA-87 support to `viem/tempo` (the `MlDsa87` export, `Account.fromMlDsa87` for standalone senders, `configV0` owners, and Keychain V2 access keys, and `SignatureType::MlDsa87` access keys), added `Actions.accounts.isRootKeyRetired`, and made Tempo `verifyHash` treat any non-delegation account code as retiring the account's own key.
