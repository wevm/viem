import * as Signature from 'ox/Signature'
import { privateKeyToAccount } from '../../../src/accounts/privateKeyToAccount.js'
import {
  type Account,
  type Address,
  type ClientConfig,
  concat,
  createClient,
  defineChain,
  type Hex,
  http,
  slice,
  type Transport,
} from '../../../src/index.js'
import * as constants from '../constants.js'
import { rpcUrl } from './prool.js'

export const accounts = [
  privateKeyToAccount(constants.accounts[0].privateKey),
  privateKeyToAccount(constants.accounts[1].privateKey),
] as const

export const chain = defineChain({
  id: 8141,
  name: 'Frame Transactions',
  nativeCurrency: { decimals: 18, name: 'Ether', symbol: 'ETH' },
  rpcUrls: { default: { http: [rpcUrl] } },
})

export function getClient<
  account extends Account | Address | undefined = undefined,
>(
  options: Partial<
    Pick<
      ClientConfig<Transport, typeof chain, account>,
      'account' | 'transport'
    >
  > = {},
) {
  return createClient({
    cacheTime: 0,
    chain,
    pollingInterval: 100,
    transport: http(rpcUrl),
    ...options,
  })
}

/** A proof that `account` signed the transaction's signature hash with secp256k1. */
export function secp256k1Proof(account: (typeof accounts)[number]) {
  return {
    key: account.address,
    verifier: 'secp256k1',
    async sign(parameters: { hash: Hex }) {
      const signature = await account.sign(parameters)
      // Protocol secp256k1 proofs are `yParity || r || s`.
      return concat([
        Signature.fromHex(signature).yParity ? '0x01' : '0x00',
        slice(signature, 0, 64),
      ])
    },
  } as const
}
