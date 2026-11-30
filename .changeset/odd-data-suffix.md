---
"viem": patch
---

pr: #5633

Fixed `Actions.transaction.send`, `Actions.transaction.sendSync`, `Actions.contract.write`, `Actions.contract.writeSync`, `Actions.contract.simulate`, `Actions.contract.estimateGas`, `Actions.wallet.sendCalls`, `Actions.block.simulate`, `Actions.multicall`, the ERC-7821 actions, and the `viem/erc4337` `Actions.userOperation.prepare` producing misaligned calldata when `dataSuffix` has an odd length.
