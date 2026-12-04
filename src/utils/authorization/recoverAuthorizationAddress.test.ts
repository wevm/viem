import { expect, test } from 'vitest'
import { wagmiContractConfig } from '~test/abis.js'
import { accounts } from '~test/constants.js'
import { signAuthorization } from '../../accounts/utils/signAuthorization.js'
import { getAddress } from '../address/getAddress.js'
import { hexToBigInt } from '../encoding/fromHex.js'
import { numberToHex } from '../encoding/toHex.js'
import { serializeSignature } from '../signature/serializeSignature.js'
import { recoverAuthorizationAddress } from './recoverAuthorizationAddress.js'

const secp256k1N =
  0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n

test('default', async () => {
  const signedAuthorization = await signAuthorization({
    contractAddress: wagmiContractConfig.address,
    chainId: 1,
    nonce: 0,
    privateKey: accounts[0].privateKey,
  })
  expect(
    await recoverAuthorizationAddress({
      authorization: signedAuthorization,
    }),
  ).toBe(getAddress(accounts[0].address))
})

test('args: signature', async () => {
  const authorization = {
    contractAddress: wagmiContractConfig.address,
    chainId: 1,
    nonce: 0,
  } as const
  const signature = await signAuthorization({
    ...authorization,
    privateKey: accounts[0].privateKey,
  })
  expect(
    await recoverAuthorizationAddress({
      authorization,
      signature,
    }),
  ).toBe(getAddress(accounts[0].address))
})

test('args: signature (hex)', async () => {
  const authorization = {
    contractAddress: wagmiContractConfig.address,
    chainId: 1,
    nonce: 0,
  } as const
  const signature = await signAuthorization({
    ...authorization,
    privateKey: accounts[0].privateKey,
    to: 'hex',
  })
  expect(
    await recoverAuthorizationAddress({
      authorization,
      signature,
    }),
  ).toBe(getAddress(accounts[0].address))
})

test('error: yParity not 0 or 1', async () => {
  const authorization = await signAuthorization({
    contractAddress: wagmiContractConfig.address,
    chainId: 1,
    nonce: 0,
    privateKey: accounts[0].privateKey,
  })

  await expect(() =>
    recoverAuthorizationAddress({
      authorization: { ...authorization, v: undefined, yParity: 28 },
    }),
  ).rejects.toThrowErrorMatchingInlineSnapshot(`
    [InvalidYParityError: Invalid \`yParity\` value "28". Expected 0 or 1.

    Version: viem@x.y.z]
  `)
})

test('error: s above secp256k1n / 2', async () => {
  const authorization = await signAuthorization({
    contractAddress: wagmiContractConfig.address,
    chainId: 1,
    nonce: 0,
    privateKey: accounts[0].privateKey,
  })

  // The other signature of the same signer: `s' = n - s`, with the other `yParity`.
  const s = numberToHex(secp256k1N - hexToBigInt(authorization.s), {
    size: 32,
  })
  const yParity = authorization.yParity === 0 ? 1 : 0

  await expect(() =>
    recoverAuthorizationAddress({
      authorization: { ...authorization, v: undefined, s, yParity },
    }),
  ).rejects.toThrowErrorMatchingInlineSnapshot(`
    [InvalidSValueError: Invalid \`s\` value "105301365314481525497776654872472476953557742077983650134634810271264635938084". Expected a value of at most secp256k1n / 2.

    Version: viem@x.y.z]
  `)
  await expect(() =>
    recoverAuthorizationAddress({
      authorization,
      signature: serializeSignature({ r: authorization.r, s, yParity }),
    }),
  ).rejects.toThrowErrorMatchingInlineSnapshot(`
    [InvalidSValueError: Invalid \`s\` value "105301365314481525497776654872472476953557742077983650134634810271264635938084". Expected a value of at most secp256k1n / 2.

    Version: viem@x.y.z]
  `)
})

test('error: invalid signature length', async () => {
  const authorization = await signAuthorization({
    contractAddress: wagmiContractConfig.address,
    chainId: 1,
    nonce: 0,
    privateKey: accounts[0].privateKey,
  })

  // A 64-byte signature whose last 32 bytes would read as an `s` above secp256k1n / 2.
  await expect(() =>
    recoverAuthorizationAddress({
      authorization,
      signature: `0x${authorization.r.slice(2)}${'ff'.repeat(32)}`,
    }),
  ).rejects.toThrowErrorMatchingInlineSnapshot(
    `[Error: invalid signature length]`,
  )
})
