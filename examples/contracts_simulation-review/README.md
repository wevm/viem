# Review a proposed contract call at a known block

This example uses a public client only. A successful simulation is neither
authorization nor proof that a later execution succeeds. Use a provider that
supports the hash-based EIP-1898 block parameter and canonicality checking.

```ts
import { type Address, type PublicClient, parseAbi } from 'viem'

const abi = parseAbi(['function approve(address spender, uint256 amount) returns (bool)'])

export async function review(
  client: PublicClient,
  proposal: { expectedChainId: number; token: Address; sender: Address; spender: Address; amount: bigint },
) {
  const chainId = await client.getChainId()
  if (chainId !== proposal.expectedChainId) throw new Error('unexpected chain')
  const block = await client.getBlock({ blockTag: 'latest' })
  if (block.hash == null || block.number == null) throw new Error('block provenance unavailable')

  // Do not fall back silently to latest if the provider rejects blockHash.
  // Preserve the original typed simulation error for the caller to handle.
  const result = await client.simulateContract({
    abi,
    address: proposal.token,
    functionName: 'approve',
    args: [proposal.spender, proposal.amount],
    account: proposal.sender,
    blockHash: block.hash,
    requireCanonical: true,
  })
  const currentChain = await client.getChainId()
  const latest = await client.getBlock({ blockTag: 'latest' })
  const atHeight = await client.getBlock({ blockNumber: block.number })
  const stale = currentChain !== chainId || latest.hash !== block.hash || atHeight.hash !== block.hash
  return {
    observation: {
      chainId,
      blockNumber: block.number.toString(),
      blockHash: block.hash,
      contract: proposal.token,
      functionName: 'approve',
      args: [proposal.spender, proposal.amount.toString()],
      sender: proposal.sender,
      stateOverridesUsed: false,
      result: result.result,
      stale,
    },
    // Keep this typed request in memory. Do not serialize account functions or
    // call a wallet action here; a separate human-controlled step is required.
    request: result.request,
  }
}
```

For state overrides, record the exact override configuration in the review and
label the result hypothetical; this minimal example deliberately does not allow
overrides. Do not present a hypothetical state as the observed chain.

## Local fixture checklist

- Mock getChainId and getBlock to return a known canonical block; assert that
  simulateContract receives the exact hash and requireCanonical.
- Reject an unsupported block reference or a revert without replacing the
  original error or retrying at latest.
- Advance the head or replace the block at the same height after simulation;
  stale must be true. Check that the bigint argument is preserved in the
  request and represented as a decimal string in the observation.
- The example takes no wallet client, signer object or submission function.
  A caller must not treat stale=false as approval; recheck the actual request
  and chain state before any separate user-driven operation.

The example has not been exercised against a live RPC provider.
