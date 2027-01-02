import {
  encodeDeployData,
  erc6492SignatureValidatorAbi,
  erc6492SignatureValidatorByteCode,
  getContractAddress,
  isAddress,
  publicActions,
  zeroAddress,
} from 'viem'
import {
  call,
  deployContract,
  getTransaction,
  readContract,
  setCode,
} from 'viem/actions'
import { beforeAll, describe, expect, test, vi } from 'vitest'
import {
  Eoa,
  EoaInitializer,
  EoaOptional,
  EoaReverting,
  OffchainLookupSigner,
  SoladyAccount07,
  SoladyAccountFactory07,
} from '~contracts/generated.js'
import { ensPublicResolverConfig, smartAccountConfig } from '~test/abis.js'
import { getSmartAccounts_07 } from '~test/account-abstraction.js'
import { anvilMainnet } from '~test/anvil.js'
import { bundlerMainnet } from '~test/bundler.js'
import { accounts, address } from '~test/constants.js'
import {
  deploy,
  deployErc6492SignatureVerifier,
  deploySoladyAccount_07,
} from '~test/utils.js'
import {
  entryPoint07Abi,
  entryPoint07Address,
  toPackedUserOperation,
} from '../../account-abstraction/index.js'
import { generatePrivateKey } from '../../accounts/generatePrivateKey.js'
import { privateKeyToAccount } from '../../accounts/privateKeyToAccount.js'
import { zksync } from '../../chains/index.js'
import { createClient } from '../../clients/createClient.js'
import { custom } from '../../clients/transports/custom.js'
import { http } from '../../clients/transports/http.js'
import { signMessage as signMessageErc1271 } from '../../experimental/erc7739/actions/signMessage.js'
import type { Hex } from '../../types/misc.js'
import {
  concat,
  encodeFunctionData,
  hashMessage,
  pad,
  serializeErc6492Signature,
  slice,
  toBytes,
} from '../../utils/index.js'
import { parseSignature } from '../../utils/signature/parseSignature.js'
import { serializeErc8010Signature } from '../../utils/signature/serializeErc8010Signature.js'
import { wait } from '../../utils/wait.js'
import { mine } from '../test/mine.js'
import { setNonce } from '../test/setNonce.js'
import { sendTransaction } from '../wallet/sendTransaction.js'
import { signAuthorization } from '../wallet/signAuthorization.js'
import { signMessage } from '../wallet/signMessage.js'
import { writeContract } from '../wallet/writeContract.js'
import { getBlock } from './getBlock.js'
import { getBlockNumber } from './getBlockNumber.js'
import { simulateContract } from './simulateContract.js'
import { verifyHash } from './verifyHash.js'

const client = anvilMainnet.getClient({ account: true })

const localAccount = privateKeyToAccount(accounts[0].privateKey)

describe('local account', async () => {
  test('hex', async () => {
    const signature = await signMessage(client, {
      account: localAccount,
      message: 'hello world',
    })

    await expect(
      verifyHash(client, {
        address: localAccount.address,
        hash: hashMessage('hello world'),
        signature,
      }),
    ).resolves.toBe(true)
  })

  test('bytes', async () => {
    const signature = await signMessage(client, {
      account: localAccount,
      message: 'hello world',
    })

    await expect(
      verifyHash(client, {
        address: localAccount.address,
        hash: hashMessage('hello world'),
        signature: toBytes(signature),
      }),
    ).resolves.toBe(true)
  })

  test('object', async () => {
    const signature = await signMessage(client, {
      account: localAccount,
      message: 'hello world',
    })

    await expect(
      verifyHash(client, {
        address: localAccount.address,
        hash: hashMessage('hello world'),
        signature: parseSignature(signature),
      }),
    ).resolves.toBe(true)
  })
})

describe('mode', async () => {
  test('eoa verifies locally without RPC when local recovery succeeds', async () => {
    const request = vi.fn(async () => {
      throw new Error('unexpected rpc request')
    })
    const mockClient = createClient({
      transport: custom({ request }),
    })

    const hash = hashMessage('hello world')
    const signature = await localAccount.sign({ hash })

    await expect(
      verifyHash(mockClient, {
        address: localAccount.address,
        hash,
        signature,
        mode: 'eoa',
      }),
    ).resolves.toBe(true)

    expect(request).not.toHaveBeenCalled()
  })

  test('eoa falls back to universal verification', async () => {
    await expect(
      verifyHash(client, {
        address: smartAccountConfig.address,
        hash: hashMessage('This is a test message for viem!'),
        signature:
          '0xefd5fb29a274ea6682673d8b3caa9263e936d48d486e5df68893003e0a76496439594d12245008c6fba1c8e3ef28241cffe1bef27ff6bca487b167f261f329251c',
        mode: 'eoa',
      }),
    ).resolves.toBe(true)
  })
})

describe('erc6492', async () => {
  test('deployed', async () => {
    const { factoryAddress } = await deploySoladyAccount_07()

    const { request, result: verifier } = await simulateContract(client, {
      account: localAccount,
      abi: SoladyAccountFactory07.abi,
      address: factoryAddress,
      functionName: 'createAccount',
      args: [localAccount.address, pad('0x0')],
    })
    await writeContract(client, request)
    await mine(client, { blocks: 1 })

    const signature = await signMessageErc1271(client, {
      account: localAccount,
      message: 'hello world',
      verifier,
    })

    await expect(
      verifyHash(client, {
        address: verifier,
        hash: hashMessage('hello world'),
        signature,
      }),
    ).resolves.toBe(true)
  })

  test('undeployed', async () => {
    const { factoryAddress } = await deploySoladyAccount_07()

    const { result: verifier } = await simulateContract(client, {
      account: localAccount,
      abi: SoladyAccountFactory07.abi,
      address: factoryAddress,
      functionName: 'createAccount',
      args: [localAccount.address, pad('0x0')],
    })

    const factoryData = encodeFunctionData({
      abi: SoladyAccountFactory07.abi,
      functionName: 'createAccount',
      args: [localAccount.address, pad('0x0')],
    })

    const signature = await signMessageErc1271(client, {
      account: localAccount,
      factory: factoryAddress,
      factoryData,
      message: 'hello world',
      verifier,
    })

    await expect(
      verifyHash(client, {
        address: verifier,
        factory: factoryAddress,
        factoryData,
        hash: hashMessage('hello world'),
        signature,
      }),
    ).resolves.toBe(true)
  })

  test('undeployed: factory with an invalid checksum', async () => {
    const { factoryAddress } = await deploySoladyAccount_07()

    const { result: verifier } = await simulateContract(client, {
      account: localAccount,
      abi: SoladyAccountFactory07.abi,
      address: factoryAddress,
      functionName: 'createAccount',
      args: [localAccount.address, pad('0x2')],
    })

    const factoryData = encodeFunctionData({
      abi: SoladyAccountFactory07.abi,
      functionName: 'createAccount',
      args: [localAccount.address, pad('0x2')],
    })

    const signature = await signMessageErc1271(client, {
      account: localAccount,
      factory: factoryAddress,
      factoryData,
      message: 'hello world',
      verifier,
    })

    // Swaps the case of every letter, which breaks the checksum.
    const factory = `0x${factoryAddress
      .slice(2)
      .replace(/[a-f]/gi, (char) =>
        char === char.toLowerCase() ? char.toUpperCase() : char.toLowerCase(),
      )}` as const
    expect(isAddress(factory)).toBe(false)

    await expect(
      verifyHash(client, {
        address: verifier,
        factory,
        factoryData,
        hash: hashMessage('hello world'),
        signature,
      }),
    ).resolves.toBe(true)
  })

  test('undeployed with predeployed verifier (via arg)', async () => {
    const { factoryAddress } = await deploySoladyAccount_07()
    const { contractAddress: erc6492VerifierAddress } =
      await deployErc6492SignatureVerifier()

    const { result: verifier } = await simulateContract(client, {
      account: localAccount,
      abi: SoladyAccountFactory07.abi,
      address: factoryAddress,
      functionName: 'createAccount',
      args: [localAccount.address, pad('0x0')],
    })

    const factoryData = encodeFunctionData({
      abi: SoladyAccountFactory07.abi,
      functionName: 'createAccount',
      args: [localAccount.address, pad('0x0')],
    })

    const signature = await signMessageErc1271(client, {
      account: localAccount,
      factory: factoryAddress,
      factoryData,
      message: 'hello world',
      verifier,
    })

    await expect(
      verifyHash(client, {
        address: verifier,
        factory: factoryAddress,
        factoryData,
        hash: hashMessage('hello world'),
        signature,
        erc6492VerifierAddress: erc6492VerifierAddress!,
      }),
    ).resolves.toBe(true)
  })

  test('undeployed with predeployed verifier (batched reads)', async () => {
    const batchClient = anvilMainnet.getClient({
      batch: { multicall: { wait: 50 } },
    })
    const { factoryAddress } = await deploySoladyAccount_07()
    const { contractAddress: erc6492VerifierAddress } =
      await deployErc6492SignatureVerifier()

    const { result: verifier } = await simulateContract(client, {
      account: localAccount,
      abi: SoladyAccountFactory07.abi,
      address: factoryAddress,
      functionName: 'createAccount',
      args: [localAccount.address, pad('0x0')],
    })

    const factoryData = encodeFunctionData({
      abi: SoladyAccountFactory07.abi,
      functionName: 'createAccount',
      args: [localAccount.address, pad('0x0')],
    })

    const signature = await signMessageErc1271(client, {
      account: localAccount,
      factory: factoryAddress,
      factoryData,
      message: 'hello world',
      verifier,
    })

    const verified = verifyHash(batchClient, {
      address: verifier,
      factory: factoryAddress,
      factoryData,
      hash: hashMessage('hello world'),
      signature,
      erc6492VerifierAddress: erc6492VerifierAddress!,
    })
    await wait(10)
    const entryPoint = readContract(batchClient, {
      address: verifier,
      abi: SoladyAccount07.abi,
      functionName: 'entryPoint',
    }).catch((error) => error.name)

    expect(await Promise.all([verified, entryPoint])).toMatchInlineSnapshot(`
      [
        true,
        "ContractFunctionExecutionError",
      ]
    `)
  })

  test('undeployed with predeployed verifier (via client)', async () => {
    const { factoryAddress } = await deploySoladyAccount_07()
    const { contractAddress: verifySig } =
      await deployErc6492SignatureVerifier()

    const overrideClient = {
      ...client,
      chain: {
        ...client.chain,
        contracts: {
          ...client.chain.contracts,
          erc6492Verifier: { address: verifySig },
        },
      },
    }

    const { result: verifier } = await simulateContract(overrideClient, {
      account: localAccount,
      abi: SoladyAccountFactory07.abi,
      address: factoryAddress,
      functionName: 'createAccount',
      args: [localAccount.address, pad('0x0')],
    })

    const factoryData = encodeFunctionData({
      abi: SoladyAccountFactory07.abi,
      functionName: 'createAccount',
      args: [localAccount.address, pad('0x0')],
    })

    const signature = await signMessageErc1271(overrideClient, {
      account: localAccount,
      factory: factoryAddress,
      factoryData,
      message: 'hello world',
      verifier,
    })

    await expect(
      verifyHash(overrideClient, {
        address: verifier,
        factory: factoryAddress,
        factoryData,
        hash: hashMessage('hello world'),
        signature,
      }),
    ).resolves.toBe(true)
  })

  test('deployed at block before chain verifier was created', async () => {
    const { factoryAddress } = await deploySoladyAccount_07()

    const { request, result: verifier } = await simulateContract(client, {
      account: localAccount,
      abi: SoladyAccountFactory07.abi,
      address: factoryAddress,
      functionName: 'createAccount',
      args: [localAccount.address, pad('0x0')],
    })
    await writeContract(client, request)
    await mine(client, { blocks: 1 })
    const blockNumber = await getBlockNumber(client, { cacheTime: 0 })

    const { contractAddress: verifySig } =
      await deployErc6492SignatureVerifier()
    const blockCreated = await getBlockNumber(client, { cacheTime: 0 })

    const overrideClient = {
      ...client,
      chain: {
        ...client.chain,
        contracts: {
          ...client.chain.contracts,
          erc6492Verifier: {
            address: verifySig!,
            blockCreated: Number(blockCreated),
          },
        },
      },
    }

    const signature = await signMessageErc1271(overrideClient, {
      account: localAccount,
      message: 'hello world',
      verifier,
    })

    await expect(
      verifyHash(overrideClient, {
        address: verifier,
        blockNumber,
        hash: hashMessage('hello world'),
        signature,
      }),
    ).resolves.toBe(true)
  })

  test('predeployed verifier: signer reverts with OffchainLookup', async () => {
    const { contractAddress: erc6492VerifierAddress } =
      await deployErc6492SignatureVerifier()
    const { contractAddress: signer } = await deploy(client, {
      abi: OffchainLookupSigner.abi,
      bytecode: OffchainLookupSigner.bytecode.object,
    })

    const signature = await signMessage(client, {
      account: localAccount,
      message: 'hello world',
    })

    const parameters = {
      address: signer!,
      erc6492VerifierAddress: erc6492VerifierAddress!,
      hash: hashMessage('hello world'),
      signature,
    }
    const results = [
      await verifyHash(client, parameters),
      await verifyHash(client.extend(publicActions), parameters),
    ]

    expect(results).toMatchInlineSnapshot(`
      [
        false,
        false,
      ]
    `)
  })

  test('deployed w/ factory + factoryData', async () => {
    const { factoryAddress } = await deploySoladyAccount_07()

    const { request, result: verifier } = await simulateContract(client, {
      account: localAccount,
      abi: SoladyAccountFactory07.abi,
      address: factoryAddress,
      functionName: 'createAccount',
      args: [localAccount.address, pad('0x0')],
    })
    await writeContract(client, request)
    await mine(client, { blocks: 1 })

    const factoryData = encodeFunctionData({
      abi: SoladyAccountFactory07.abi,
      functionName: 'createAccount',
      args: [localAccount.address, pad('0x0')],
    })

    const signature = await signMessageErc1271(client, {
      account: localAccount,
      factory: factoryAddress,
      factoryData,
      message: 'hello world',
      verifier,
    })

    await expect(
      verifyHash(client, {
        address: verifier,
        factory: factoryAddress,
        factoryData,
        hash: hashMessage('hello world'),
        signature,
      }),
    ).resolves.toBe(true)
  })

  test.skip('deployed w/ owner update encoded as factory + factoryData', async () => {
    const [account] = await getSmartAccounts_07()

    const newOwner = privateKeyToAccount(accounts[1].privateKey)
    const bundlerClient = bundlerMainnet.getBundlerClient({ client })

    const op = await bundlerClient.prepareUserOperation({
      account,
      calls: [
        {
          to: account.address,
          value: 0n,
          data: encodeFunctionData({
            abi: SoladyAccount07.abi,
            functionName: 'transferOwnership',
            args: [newOwner.address],
          }),
        },
      ],
    })
    const opSignature = await account.signUserOperation(op)
    op.signature = opSignature

    const factory = entryPoint07Address
    const factoryData = encodeFunctionData({
      abi: entryPoint07Abi,
      functionName: 'handleOps',
      args: [[toPackedUserOperation(op)], account.address],
    })

    const signature = await signMessageErc1271(client, {
      account: newOwner,
      factory,
      factoryData,
      message: 'hello world',
      verifier: account.address,
    })

    await expect(
      verifyHash(client, {
        address: account.address,
        factory,
        factoryData,
        hash: hashMessage('hello world'),
        signature,
      }),
    ).resolves.toBe(true)
  })

  test('signature already contains wrapper', async () => {
    const { factoryAddress } = await deploySoladyAccount_07()

    const { result: verifier } = await simulateContract(client, {
      account: localAccount,
      abi: SoladyAccountFactory07.abi,
      address: factoryAddress,
      functionName: 'createAccount',
      args: [localAccount.address, pad('0x0')],
    })

    const factoryData = encodeFunctionData({
      abi: SoladyAccountFactory07.abi,
      functionName: 'createAccount',
      args: [localAccount.address, pad('0x0')],
    })

    const signature = await signMessageErc1271(client, {
      account: localAccount,
      factory: factoryAddress,
      factoryData,
      message: 'hello world',
      verifier,
    })

    await expect(
      verifyHash(client, {
        address: verifier,
        factory: factoryAddress,
        factoryData,
        hash: hashMessage('hello world'),
        signature: serializeErc6492Signature({
          address: factoryAddress,
          data: factoryData,
          signature,
        }),
      }),
    ).resolves.toBe(true)
  })
})

describe('erc8010', async () => {
  let delegation: `0x${string}`
  let delegation_withInit: `0x${string}`
  let initializer: `0x${string}`

  beforeAll(async () => {
    {
      const { contractAddress } = await deploy(client, {
        abi: EoaOptional.abi,
        bytecode: EoaOptional.bytecode.object,
      })
      delegation = contractAddress!
    }

    {
      const { contractAddress } = await deploy(client, {
        abi: Eoa.abi,
        bytecode: Eoa.bytecode.object,
      })
      delegation_withInit = contractAddress!
    }

    {
      const { contractAddress } = await deploy(client, {
        abi: EoaInitializer.abi,
        bytecode: EoaInitializer.bytecode.object,
      })
      initializer = contractAddress!
    }
  })

  test('delegated', async () => {
    const account = privateKeyToAccount(generatePrivateKey())

    // Delegate.
    const authorization = await signAuthorization(client, {
      account,
      address: delegation,
    })

    await sendTransaction(client, {
      authorizationList: [authorization],
      gas: 1_000_000n,
    })
    await mine(client, { blocks: 1 })

    // Verify (success).
    {
      const hash = hashMessage('hello world')
      const signature = await account.sign({
        hash,
      })
      const valid = await verifyHash(client, {
        address: account.address,
        hash,
        signature,
      })
      expect(valid).toBe(true)
    }

    // Verify (failure).
    {
      const hash = hashMessage('hello world')
      const signature = await account.sign({
        hash,
      })
      const valid = await verifyHash(client, {
        address: account.address,
        hash: hashMessage('world'),
        signature,
      })
      expect(valid).toBe(false)
    }
  })

  test('delegated: with init data, wrapped signature', async () => {
    const account = privateKeyToAccount(generatePrivateKey())

    // Delegate.
    const authorization = await signAuthorization(client, {
      account,
      address: delegation_withInit,
    })
    await sendTransaction(client, {
      authorizationList: [authorization],
      gas: 1_000_000n,
    })
    await mine(client, { blocks: 1 })

    // Verify (failure).
    {
      const hash = hashMessage('hello world')
      const signature = serializeErc8010Signature({
        authorization,
        signature: await account.sign({
          hash,
        }),
      })
      const valid = await verifyHash(client, {
        address: account.address,
        hash,
        signature,
      })
      expect(valid).toBe(false)
    }

    // Initialize.
    await writeContract(client, {
      address: account.address,
      abi: Eoa.abi,
      functionName: 'initialize',
    })
    await mine(client, { blocks: 1 })

    // Verify (success).
    {
      const hash = hashMessage('hello world')
      const signature = serializeErc8010Signature({
        authorization,
        signature: await account.sign({
          hash,
        }),
      })
      const valid = await verifyHash(client, {
        address: account.address,
        hash,
        signature,
      })
      expect(valid).toBe(true)
    }
  })

  test('predelegated', async () => {
    const account = privateKeyToAccount(generatePrivateKey())

    const authorization = await signAuthorization(client, {
      account,
      address: delegation,
    })

    const hash = hashMessage('hello world')

    const signature = serializeErc8010Signature({
      authorization,
      signature: await account.sign({
        hash,
      }),
    })

    const valid = await verifyHash(client, {
      address: account.address,
      hash,
      signature,
    })

    expect(valid).toBe(true)
  })

  test('predelegated: reverting isValidSignature (failure)', async () => {
    const { contractAddress } = await deploy(client, {
      abi: EoaReverting.abi,
      bytecode: EoaReverting.bytecode.object,
    })
    const account = privateKeyToAccount(generatePrivateKey())

    const authorization = await signAuthorization(client, {
      account,
      address: contractAddress!,
    })

    const hash = hashMessage('hello world')

    const signature = serializeErc8010Signature({
      authorization,
      signature: await account.sign({
        hash,
      }),
    })

    const valid = await verifyHash(client, {
      address: account.address,
      hash,
      signature,
    })

    expect(valid).toBe(false)
  })

  test('predelegated: blockHash (EIP-1898)', async () => {
    const account = privateKeyToAccount(generatePrivateKey())

    const authorization = await signAuthorization(client, {
      account,
      address: delegation,
    })

    const hash = hashMessage('hello world')

    const signature = serializeErc8010Signature({
      authorization,
      signature: await account.sign({
        hash,
      }),
    })

    const block = await getBlock(client)

    const valid = await verifyHash(client, {
      address: account.address,
      blockHash: block.hash!,
      hash,
      signature,
    })

    expect(valid).toBe(true)
  })

  test('predelegated: blockTag', async () => {
    const account = privateKeyToAccount(generatePrivateKey())

    // Deploy a delegation contract that only exists in pending state.
    const deployHash = await deployContract(client, {
      abi: EoaOptional.abi,
      bytecode: EoaOptional.bytecode.object,
    })
    const pendingDelegation = getContractAddress({
      from: client.account.address,
      nonce: BigInt((await getTransaction(client, { hash: deployHash })).nonce),
    })

    const authorization = await signAuthorization(client, {
      account,
      address: pendingDelegation,
    })

    const hash = hashMessage('hello world')

    const signature = serializeErc8010Signature({
      authorization,
      signature: await account.sign({
        hash,
      }),
    })

    const results = {
      default: await verifyHash(client, {
        address: account.address,
        hash,
        signature,
      }),
      latest: await verifyHash(client, {
        address: account.address,
        blockTag: 'latest',
        hash,
        signature,
      }),
      pending: await verifyHash(client, {
        address: account.address,
        blockTag: 'pending',
        hash,
        signature,
      }),
    }

    await mine(client, { blocks: 1 })

    expect(results).toMatchInlineSnapshot(`
      {
        "default": true,
        "latest": false,
        "pending": true,
      }
    `)
  })

  test('predelegated: with init data', async () => {
    const account = privateKeyToAccount(generatePrivateKey())

    const authorization = await signAuthorization(client, {
      account,
      address: delegation_withInit,
    })
    const initData = encodeFunctionData({
      abi: Eoa.abi,
      functionName: 'initialize',
    })

    const hash = hashMessage('hello world')

    // Verify (failure).
    {
      const signature = serializeErc8010Signature({
        authorization,
        signature: await account.sign({
          hash,
        }),
      })
      const valid = await verifyHash(client, {
        address: account.address,
        hash,
        signature,
      })
      expect(valid).toBe(false)
    }

    // Verify (success).
    {
      const signature = serializeErc8010Signature({
        authorization,
        data: initData,
        signature: await account.sign({
          hash,
        }),
      })
      const valid = await verifyHash(client, {
        address: account.address,
        hash,
        signature,
      })
      expect(valid).toBe(true)
    }
  })

  test('predelegated: with init data (external initializer)', async () => {
    const account = privateKeyToAccount(generatePrivateKey())

    const authorization = await signAuthorization(client, {
      account,
      address: delegation_withInit,
    })
    const initData = encodeFunctionData({
      abi: EoaInitializer.abi,
      functionName: 'initialize',
      args: [account.address],
    })

    const hash = hashMessage('hello world')

    // Verify (failure).
    {
      const signature = serializeErc8010Signature({
        authorization,
        signature: await account.sign({
          hash,
        }),
      })
      const valid = await verifyHash(client, {
        address: account.address,
        hash,
        signature,
      })
      expect(valid).toBe(false)
    }

    // Verify (success).
    {
      const signature = serializeErc8010Signature({
        address: initializer,
        authorization,
        data: initData,
        signature: await account.sign({
          hash,
        }),
      })
      const valid = await verifyHash(client, {
        address: account.address,
        hash,
        signature,
      })
      expect(valid).toBe(true)
    }
  })

  test('predelegated: invalidate nonce (failure)', async () => {
    const account = privateKeyToAccount(generatePrivateKey())

    const authorization = await signAuthorization(client, {
      account,
      address: delegation,
    })

    const hash = hashMessage('hello world')

    const signature = serializeErc8010Signature({
      authorization,
      signature: await account.sign({
        hash,
      }),
    })

    expect(
      await verifyHash(client, {
        address: account.address,
        hash,
        signature,
      }),
    ).toBe(true)

    // Invalidate nonce.
    await setNonce(client, {
      address: account.address,
      nonce: 69,
    })

    expect(
      await verifyHash(client, {
        address: account.address,
        hash,
        signature,
      }),
    ).toBe(false)
  })

  test('predelegated: invalidate delegation (failure)', async () => {
    const account = privateKeyToAccount(generatePrivateKey())

    const authorization = await signAuthorization(client, {
      account,
      address: delegation,
    })

    const hash = hashMessage('hello world')

    const signature = serializeErc8010Signature({
      authorization,
      signature: await account.sign({
        hash,
      }),
    })

    expect(
      await verifyHash(client, {
        address: account.address,
        hash,
        signature,
      }),
    ).toBe(true)

    // Re-delegate.
    {
      const authorization = await signAuthorization(client, {
        account,
        address: delegation_withInit,
      })
      await sendTransaction(client, {
        authorizationList: [authorization],
        gas: 1_000_000n,
      })
      await mine(client, { blocks: 1 })
    }

    expect(
      await verifyHash(client, {
        address: account.address,
        hash,
        signature,
      }),
    ).toBe(false)
  })
})

describe('args: blockHash (EIP-1898)', async () => {
  let blockHashBeforeDeploy: `0x${string}`
  let blockHashAfterDeploy: `0x${string}`
  let signature: Hex
  let verifier: `0x${string}`

  beforeAll(async () => {
    blockHashBeforeDeploy = (await getBlock(client)).hash!

    const { factoryAddress } = await deploySoladyAccount_07()
    const { request, result } = await simulateContract(client, {
      account: localAccount,
      abi: SoladyAccountFactory07.abi,
      address: factoryAddress,
      functionName: 'createAccount',
      args: [localAccount.address, pad('0x0')],
    })
    verifier = result
    await writeContract(client, request)
    await mine(client, { blocks: 1 })

    signature = await signMessageErc1271(client, {
      account: localAccount,
      message: 'hello world',
      verifier,
    })

    blockHashAfterDeploy = (await getBlock(client)).hash!
  })

  test('blockHash', async () => {
    await expect(
      verifyHash(client, {
        address: verifier,
        hash: hashMessage('hello world'),
        signature,
        blockHash: blockHashAfterDeploy,
      }),
    ).resolves.toBe(true)
  })

  test('blockHash + requireCanonical', async () => {
    await expect(
      verifyHash(client, {
        address: verifier,
        hash: hashMessage('hello world'),
        signature,
        blockHash: blockHashAfterDeploy,
        requireCanonical: true,
      }),
    ).resolves.toBe(true)
  })

  test('blockHash: pre-deployment block', async () => {
    await expect(
      verifyHash(client, {
        address: verifier,
        hash: hashMessage('hello world'),
        signature,
        blockHash: blockHashBeforeDeploy,
      }),
    ).resolves.toBe(false)
  })
})

test.each([
  {
    _name: 'deployed, supports ERC1271, valid signature, plaintext',
    address: smartAccountConfig.address,
    hash: hashMessage('This is a test message for viem!'),
    signature:
      '0xefd5fb29a274ea6682673d8b3caa9263e936d48d486e5df68893003e0a76496439594d12245008c6fba1c8e3ef28241cffe1bef27ff6bca487b167f261f329251c',
    expectedResult: true,
  },
  {
    _name: 'deployed, supports ERC1271, valid signature, plaintext',
    address: smartAccountConfig.address,
    hash: hashMessage('This is a test message for viem!'),
    signature: parseSignature(
      '0xefd5fb29a274ea6682673d8b3caa9263e936d48d486e5df68893003e0a76496439594d12245008c6fba1c8e3ef28241cffe1bef27ff6bca487b167f261f329251c',
    ),
    expectedResult: true,
  },
  {
    _name: 'deployed, supports ERC1271, invalid signature',
    address: smartAccountConfig.address,
    hash: hashMessage('This is a test message for viem!'),
    signature: '0xdead',
    expectedResult: false,
  },
  {
    _name: 'deployed, does not support ERC1271',
    address: ensPublicResolverConfig.address,
    hash: hashMessage('0xdead'),
    signature: '0xdead',
    expectedResult: false,
  },
  {
    _name: 'undeployed, with correct signature',
    address: accounts[0].address,
    hash: hashMessage('hello world'),
    signature:
      '0xa461f509887bd19e312c0c58467ce8ff8e300d3c1a90b608a760c5b80318eaf15fe57c96f9175d6cd4daad4663763baa7e78836e067d0163e9a2ccf2ff753f5b1b',
    expectedResult: true,
  },
  {
    _name: 'undeployed, with correct signature',
    address: accounts[0].address,
    hash: hashMessage('hello world'),
    signature: parseSignature(
      '0xa461f509887bd19e312c0c58467ce8ff8e300d3c1a90b608a760c5b80318eaf15fe57c96f9175d6cd4daad4663763baa7e78836e067d0163e9a2ccf2ff753f5b1b',
    ),
    expectedResult: true,
  },
  {
    _name: 'undeployed, with wrong signature',
    address: address.notDeployed,
    hash: hashMessage('0xdead'),
    signature: '0xdead',
    expectedResult: false,
  },
  {
    _name: 'zero address, zeroed r and s, v = 27',
    address: zeroAddress,
    hash: hashMessage('hello world'),
    signature: concat([pad('0x', { size: 64 }), '0x1b']),
    expectedResult: false,
  },
  {
    _name: 'zero address, zeroed r and s, v = 28',
    address: zeroAddress,
    hash: hashMessage('hello world'),
    signature: concat([pad('0x', { size: 64 }), '0x1c']),
    expectedResult: false,
  },
] as {
  _name: string
  address: Hex
  hash: Hex
  signature: Hex
  expectedResult: boolean
}[])('$_name', async ({ address, hash, signature, expectedResult }) => {
  expect(
    await verifyHash(client, {
      address,
      hash,
      signature,
    }),
  ).toBe(expectedResult)
})

test('zero address with a verifier that accepts any signature', async () => {
  // Verifier that returns `true` for every call.
  const verifier = '0x0000000000000000000000000000000000006492'
  await setCode(client, {
    address: verifier,
    bytecode: '0x600160005260206000f3',
  })
  const parameters = {
    erc6492VerifierAddress: verifier,
    hash: hashMessage('hello world'),
    signature: concat([pad('0x', { size: 64 }), '0x1b']),
  } as const

  const results = await Promise.all([
    verifyHash(client, { ...parameters, address: address.notDeployed }),
    verifyHash(client, { ...parameters, address: zeroAddress }),
  ])

  expect(results).toMatchInlineSnapshot(`
    [
      true,
      false,
    ]
  `)
})

test('deployless verifier rejects zero address', async () => {
  const { data } = await call(client, {
    data: encodeDeployData({
      abi: erc6492SignatureValidatorAbi,
      args: [
        zeroAddress,
        hashMessage('hello world'),
        concat([pad('0x', { size: 64 }), '0x1b']),
      ],
      bytecode: erc6492SignatureValidatorByteCode,
    }),
  })

  expect(data).toMatchInlineSnapshot(`"0x00"`)
})

test('unexpected errors still get thrown', async () => {
  await expect(
    verifyHash(client, {
      address: '0x0', // invalid address
      hash: hashMessage('0xdead'),
      signature: '0xdead',
    }),
  ).rejects.toThrow()
})

test('https://github.com/wevm/viem/issues/2484', async () => {
  const client = createClient({
    chain: zksync,
    transport: http(),
  })

  const signature = await signMessage(client, {
    account: localAccount,
    message: 'hello world',
  })

  await expect(
    verifyHash(client, {
      address: localAccount.address,
      hash: hashMessage('hello world'),
      signature,
    }),
  ).resolves.toBe(true)
})

test('https://github.com/wevm/viem/issues/3593', async () => {
  const signature = await signMessage(client, {
    account: localAccount,
    message: 'hello world',
  })

  await expect(
    verifyHash(client, {
      address: localAccount.address,
      hash: hashMessage('hello world'),
      signature: concat([slice(signature, 0, 64), '0x001b']),
    }),
  ).resolves.toBe(false)
})
