---
"viem": patch
---

`viem/tempo`: `accounts.upgrade`, `accounts.upgradeSync`, and `accounts.upgrade.call` accept owner accounts or addresses like `Account.fromConfig`, defaulting each owner's weight and the `threshold` to `1`. `accounts.upgradeSync` returns a `config` that `Account.fromConfig` accepts as is, keeping the owner accounts passed in.
