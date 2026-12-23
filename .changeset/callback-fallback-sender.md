---
"viem": patch
---

`viem/tempo`: Defaulted a callback withdrawal's `fallbackRecipient` to the withdrawing account in `Actions.zone.requestWithdrawal`, `Actions.zone.requestVerifiableWithdrawal` and `Actions.earn.privateDeposit`/`privateRedeem`, as T16 requires. `requestWithdrawal.calls` now requires `fallbackRecipient` when `callbackGas` is set.
