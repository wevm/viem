---
"viem": patch
---

`viem/tempo`: Replaced the `upgrade` form of `Account.fromConfig` with `kind: 'upgraded'`, which derives the salt from `address` and accepts the current `version` (default `1`) so upgraded accounts rebuild after config updates.

```diff
  Account.fromConfig({
    address,
-   upgrade: { owners, threshold },
+   kind: 'upgraded',
+   owners,
+   threshold,
  })
```
