import { privateKeyToAccount } from 'viem/accounts'
import { recoverAuthorizationAddress } from 'viem/utils'
import { expect, test } from 'vitest'

import { accounts } from '~test/constants.js'
import { formatUserOperationRequest } from './userOperationRequest.js'

test('default', () => {
  expect(
    formatUserOperationRequest({
      callData: '0xdeadbeef',
      callGasLimit: 69420n,
      factory: '0x0000000000000000000000000000000000000000',
      factoryData: '0xdeadbeef',
      maxFeePerGas: 69420n,
      maxPriorityFeePerGas: 10n,
      nonce: 69n,
      paymaster: '0x0000000000000000000000000000000000000000',
      paymasterData: '0xdeadbeef',
      paymasterPostOpGasLimit: 69420n,
      paymasterVerificationGasLimit: 69420n,
      preVerificationGas: 69420n,
      verificationGasLimit: 69420n,
      sender: '0x0000000000000000000000000000000000000000',
      signature: '0xdeadbeef',
    }),
  ).toMatchInlineSnapshot(`
    {
      "callData": "0xdeadbeef",
      "callGasLimit": "0x10f2c",
      "factory": "0x0000000000000000000000000000000000000000",
      "factoryData": "0xdeadbeef",
      "maxFeePerGas": "0x10f2c",
      "maxPriorityFeePerGas": "0xa",
      "nonce": "0x45",
      "paymaster": "0x0000000000000000000000000000000000000000",
      "paymasterData": "0xdeadbeef",
      "paymasterPostOpGasLimit": "0x10f2c",
      "paymasterVerificationGasLimit": "0x10f2c",
      "preVerificationGas": "0x10f2c",
      "sender": "0x0000000000000000000000000000000000000000",
      "signature": "0xdeadbeef",
      "verificationGasLimit": "0x10f2c",
    }
  `)

  expect(
    formatUserOperationRequest({
      callData: '0xdeadbeef',
      callGasLimit: 69420n,
      initCode: '0x0000000000000000000000000000000000000000deadbeef',
      maxFeePerGas: 69420n,
      maxPriorityFeePerGas: 10n,
      nonce: 69n,
      paymasterAndData: '0x0000000000000000000000000000000000000000deadbeef',
      preVerificationGas: 69420n,
      verificationGasLimit: 69420n,
      sender: '0x0000000000000000000000000000000000000000',
      signature: '0xdeadbeef',
    }),
  ).toMatchInlineSnapshot(`
    {
      "callData": "0xdeadbeef",
      "callGasLimit": "0x10f2c",
      "initCode": "0x0000000000000000000000000000000000000000deadbeef",
      "maxFeePerGas": "0x10f2c",
      "maxPriorityFeePerGas": "0xa",
      "nonce": "0x45",
      "paymasterAndData": "0x0000000000000000000000000000000000000000deadbeef",
      "preVerificationGas": "0x10f2c",
      "sender": "0x0000000000000000000000000000000000000000",
      "signature": "0xdeadbeef",
      "verificationGasLimit": "0x10f2c",
    }
  `)
})

test('behavior: eip7702 authorization (yParity: 0)', () => {
  const request = formatUserOperationRequest({
    callData: '0xdeadbeef',
    callGasLimit: 69420n,
    maxFeePerGas: 69420n,
    maxPriorityFeePerGas: 10n,
    nonce: 69n,
    preVerificationGas: 69420n,
    verificationGasLimit: 69420n,
    sender: '0x0000000000000000000000000000000000000000',
    signature: '0xdeadbeef',
    authorization: {
      address: '0x0000000000000000000000000000000000000000',
      chainId: 1,
      nonce: 0,
      r: '0x0000000000000000000000000000000000000000000000000000000000000001',
      s: '0x0000000000000000000000000000000000000000000000000000000000000002',
      yParity: 0,
    },
  })

  // `yParity` of `0` must be encoded as the 1-byte `0x00`, not a 32-byte zero.
  expect(request.eip7702Auth?.yParity).toBe('0x00')
  expect(request.eip7702Auth).toMatchInlineSnapshot(`
    {
      "address": "0x0000000000000000000000000000000000000000",
      "chainId": "0x1",
      "nonce": "0x0",
      "r": "0x0000000000000000000000000000000000000000000000000000000000000001",
      "s": "0x0000000000000000000000000000000000000000000000000000000000000002",
      "yParity": "0x00",
    }
  `)
})

test('behavior: eip7702 authorization (yParity: 1)', () => {
  const request = formatUserOperationRequest({
    callData: '0xdeadbeef',
    callGasLimit: 69420n,
    maxFeePerGas: 69420n,
    maxPriorityFeePerGas: 10n,
    nonce: 69n,
    preVerificationGas: 69420n,
    verificationGasLimit: 69420n,
    sender: '0x0000000000000000000000000000000000000000',
    signature: '0xdeadbeef',
    authorization: {
      address: '0x0000000000000000000000000000000000000000',
      chainId: 1,
      nonce: 0,
      r: '0x0000000000000000000000000000000000000000000000000000000000000001',
      s: '0x0000000000000000000000000000000000000000000000000000000000000002',
      yParity: 1,
    },
  })

  expect(request.eip7702Auth?.yParity).toBe('0x01')
})

test('behavior: eip7702 authorization (`v` without `yParity`)', () => {
  const authorization = {
    address: '0x0000000000000000000000000000000000000000',
    chainId: 1,
    nonce: 0,
    r: '0x0000000000000000000000000000000000000000000000000000000000000001',
    s: '0x0000000000000000000000000000000000000000000000000000000000000002',
  } as const

  expect(
    [0n, 1n, 27n, 28n].map((v) => [
      v,
      formatUserOperationRequest({ authorization: { ...authorization, v } })
        .eip7702Auth?.yParity,
    ]),
  ).toMatchInlineSnapshot(`
    [
      [
        0n,
        "0x00",
      ],
      [
        1n,
        "0x01",
      ],
      [
        27n,
        "0x00",
      ],
      [
        28n,
        "0x01",
      ],
    ]
  `)
})

test('behavior: eip7702 authorization (`v` without `yParity`) recovers the signer', async () => {
  const account = privateKeyToAccount(accounts[0].privateKey)
  const { address, chainId, nonce, r, s, v } = await account.signAuthorization({
    address: '0x0000000000000000000000000000000000000001',
    chainId: 1,
    nonce: 0,
  })
  // A signature with a `yParity` of 1, so a dropped `v` recovers another address.
  expect(v).toBe(28n)

  const { eip7702Auth } = formatUserOperationRequest({
    authorization: { address, chainId, nonce, r, s, v: v! },
  })

  expect(
    await recoverAuthorizationAddress({
      authorization: {
        address: eip7702Auth!.address,
        chainId: Number(eip7702Auth!.chainId),
        nonce: Number(eip7702Auth!.nonce),
        r: eip7702Auth!.r,
        s: eip7702Auth!.s,
        yParity: Number(eip7702Auth!.yParity),
      },
    }),
  ).toBe(account.address)
})
