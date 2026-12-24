---
"viem": patch
---

`viem/tempo`: Defaulted a callback withdrawal's `fallbackRecipient` to the withdrawing account instead of `to` in `Actions.zone.requestWithdrawal` and `Actions.zone.requestVerifiableWithdrawal`, and made their `.calls` builders require `fallbackRecipient` when `callbackGas` is set.
