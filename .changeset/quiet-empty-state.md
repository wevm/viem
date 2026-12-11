---
"viem": patch
---

Fixed `stateOverride` dropping an empty `state` (`state: []`), which clears the account storage, and not throwing `StateAssignmentConflictError` when it is set with `stateDiff`.
