---
"viem": patch
---

Fixed `getContractEvents`, `watchContractEvent` polling, and `ContractFunctionExecutionError` to resolve ABI items by type when functions, events, and errors share names, and made `getContractEvents` throw `AbiEventNotFoundError` for an `eventName` that is not on the ABI instead of requesting every log.
