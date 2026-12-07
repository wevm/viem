---
"viem": patch
---

Fixed `toFunctionSelector`, `toEventSelector`, `toFunctionSignature`, `toEventSignature`, `toFunctionHash`, and `toEventHash` keeping the `tuple` keyword instead of dropping it, so `toFunctionSelector('function f(tuple(uint256 a))')` returned `0x3c3098e7` instead of `0x3fc03eeb`.
