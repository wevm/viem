---
"viem": patch
---

`viem/tempo`: `accounts.upgrade`, `accounts.upgradeSync`, and `accounts.upgrade.call` accept owner accounts or addresses like `Account.fromConfig`, defaulting each owner's weight and the `threshold` to `1`.
