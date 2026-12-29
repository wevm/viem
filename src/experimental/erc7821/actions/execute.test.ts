import { createClient, http } from 'viem'
import { generatePrivateKey, privateKeyToAddress } from 'viem/accounts'
import { expect, test } from 'vitest'
import { wagmiContractConfig } from '~test/abis.js'
import { anvilMainnet } from '~test/anvil.js'
import { accounts } from '~test/constants.js'
import { createRpcProxy, deploy, deployErrorExample } from '~test/utils.js'
import {
  ERC7821Example,
  ErrorsExample,
} from '../../../../contracts/generated.js'
import { privateKeyToAccount } from '../../../accounts/privateKeyToAccount.js'
import {
  getBalance,
  getTransaction,
  getTransactionReceipt,
  mine,
  readContract,
  sendTransaction,
  setBalance,
  signAuthorization,
} from '../../../actions/index.js'
import { decodeEventLog, parseEther } from '../../../utils/index.js'
import { execute } from './execute.js'

const client = anvilMainnet.getClient({
  account: privateKeyToAccount(accounts[1].privateKey),
})

test('default', async () => {
  const { contractAddress } = await deploy(client, {
    abi: ERC7821Example.abi,
    bytecode: ERC7821Example.bytecode.object,
  })

  const balances_before = await Promise.all([
    getBalance(client, { address: accounts[1].address }),
    getBalance(client, { address: accounts[2].address }),
    getBalance(client, { address: accounts[3].address }),
    readContract(client, {
      abi: wagmiContractConfig.abi,
      address: wagmiContractConfig.address,
      functionName: 'balanceOf',
      args: [accounts[1].address],
    }),
  ])

  const authorization = await signAuthorization(client, {
    contractAddress: contractAddress!,
    executor: 'self',
  })
  await execute(client, {
    authorizationList: [authorization],
    address: client.account.address,
    calls: [
      {
        to: accounts[2].address,
        value: parseEther('1'),
      },
      {
        to: accounts[3].address,
        value: parseEther('2'),
      },
      {
        abi: wagmiContractConfig.abi,
        functionName: 'mint',
        to: wagmiContractConfig.address,
      },
    ],
  })

  await mine(client, { blocks: 1 })

  const balances_after = await Promise.all([
    getBalance(client, { address: accounts[1].address }),
    getBalance(client, { address: accounts[2].address }),
    getBalance(client, { address: accounts[3].address }),
    readContract(client, {
      abi: wagmiContractConfig.abi,
      address: wagmiContractConfig.address,
      functionName: 'balanceOf',
      args: [accounts[1].address],
    }),
  ])

  expect(balances_after[0]).toBeLessThan(balances_before[0] - parseEther('3'))
  expect(balances_after[1]).toBe(balances_before[1] + parseEther('1'))
  expect(balances_after[2]).toBe(balances_before[2] + parseEther('2'))
  expect(balances_after[3]).toBe(balances_before[3] + 1n)
})

test('args: opData', async () => {
  const hash = await execute(client, {
    address: client.account.address,
    calls: [
      {
        dataSuffix: '0xabc',
        to: accounts[2].address,
        value: parseEther('1'),
      },
      {
        dataSuffix: '0xcafebabe',
        to: accounts[3].address,
        value: parseEther('2'),
      },
    ],
    opData: '0xdeadbeef',
  })
  await mine(client, { blocks: 1 })
  const { input } = await getTransaction(client, { hash })
  expect(input).toMatchInlineSnapshot(
    `"0xe9ae5c53010000000000782100010000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000400000000000000000000000000000000000000000000000000000000000000220000000000000000000000000000000000000000000000000000000000000004000000000000000000000000000000000000000000000000000000000000001e00000000000000000000000000000000000000000000000000000000000000002000000000000000000000000000000000000000000000000000000000000004000000000000000000000000000000000000000000000000000000000000000e00000000000000000000000003c44cdddb6a900fa2b585dd299e03d12fa4293bc0000000000000000000000000000000000000000000000000de0b6b3a7640000000000000000000000000000000000000000000000000000000000000000006000000000000000000000000000000000000000000000000000000000000000020abc00000000000000000000000000000000000000000000000000000000000000000000000000000000000090f79bf6eb2c4f870365e785982e1f101e93b9060000000000000000000000000000000000000000000000001bc16d674ec8000000000000000000000000000000000000000000000000000000000000000000600000000000000000000000000000000000000000000000000000000000000004cafebabe000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000004deadbeef00000000000000000000000000000000000000000000000000000000"`,
  )
  const receipt = await getTransactionReceipt(client, { hash })
  const event = decodeEventLog({
    abi: ERC7821Example.abi,
    ...receipt?.logs[0],
  })
  expect(event.args.opData).toBe('0xdeadbeef')
})

test('behavior: execution not supported', async () => {
  await expect(() =>
    execute(client, {
      address: '0x0000000000000000000000000000000000000000',
      calls: [
        {
          to: accounts[2].address,
          value: 0n,
        },
      ],
    }),
  ).rejects.toThrowErrorMatchingInlineSnapshot(`
    [ExecuteUnsupportedError: ERC-7821 execution is not supported.

    Version: viem@x.y.z]
  `)
})

test('behavior: supported after delegation', async () => {
  const { contractAddress } = await deploy(client, {
    abi: ERC7821Example.abi,
    bytecode: ERC7821Example.bytecode.object,
  })
  const account = privateKeyToAccount(generatePrivateKey())
  const recipient = privateKeyToAddress(generatePrivateKey())
  await setBalance(client, {
    address: account.address,
    value: parseEther('10'),
  })
  const parameters = {
    account,
    address: account.address,
    calls: [{ to: recipient, value: parseEther('1') }],
  }

  await expect(() =>
    execute(client, parameters),
  ).rejects.toThrowErrorMatchingInlineSnapshot(`
    [ExecuteUnsupportedError: ERC-7821 execution is not supported.

    Version: viem@x.y.z]
  `)

  const authorization = await signAuthorization(client, {
    account,
    contractAddress: contractAddress!,
    executor: 'self',
  })
  await sendTransaction(client, {
    account,
    authorizationList: [authorization],
    to: account.address,
  })
  await mine(client, { blocks: 1 })

  await execute(client, parameters)
  await mine(client, { blocks: 1 })

  expect(
    await getBalance(client, { address: recipient }),
  ).toMatchInlineSnapshot(`1000000000000000000n`)
})

test('behavior: supported after RPC error', async () => {
  const { contractAddress } = await deploy(client, {
    abi: ERC7821Example.abi,
    bytecode: ERC7821Example.bytecode.object,
  })
  const account = privateKeyToAccount(generatePrivateKey())
  const recipient = privateKeyToAddress(generatePrivateKey())
  await setBalance(client, {
    address: account.address,
    value: parseEther('10'),
  })
  const authorization = await signAuthorization(client, {
    account,
    contractAddress: contractAddress!,
    executor: 'self',
  })
  await sendTransaction(client, {
    account,
    authorizationList: [authorization],
    to: account.address,
  })
  await mine(client, { blocks: 1 })

  let failing = true
  const url = await createRpcProxy(anvilMainnet.rpcUrl.http, ({ method }) => {
    if (method === 'eth_call' && failing)
      return { error: { code: -32602, message: 'state unavailable' } }
    return undefined
  })
  const client_ = createClient({
    ...anvilMainnet.clientConfig,
    account,
    transport: http(url),
  })
  const parameters = {
    address: account.address,
    calls: [{ to: recipient, value: parseEther('1') }],
  }

  await expect(() =>
    execute(client_, parameters),
  ).rejects.toThrowErrorMatchingInlineSnapshot(`
    [ExecuteUnsupportedError: ERC-7821 execution is not supported.

    Version: viem@x.y.z]
  `)

  failing = false
  await execute(client_, parameters)
  await mine(client, { blocks: 1 })

  expect(
    await getBalance(client, { address: recipient }),
  ).toMatchInlineSnapshot(`1000000000000000000n`)
})

test('behavior: insufficient funds', async () => {
  await expect(() =>
    execute(client, {
      address: client.account.address,
      calls: [
        {
          to: accounts[2].address,
          value: parseEther('999999'),
        },
      ],
    }),
  ).rejects.toThrowErrorMatchingInlineSnapshot(`
    [TransactionExecutionError: Execution reverted for an unknown reason.

    Request Arguments:
      from:  0x70997970C51812dc3A010C7d01b50e0d17dc79C8
      to:    0x70997970C51812dc3A010C7d01b50e0d17dc79C8
      data:  0xe9ae5c530100000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000004000000000000000000000000000000000000000000000000000000000000000e00000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000000200000000000000000000000003c44cdddb6a900fa2b585dd299e03d12fa4293bc00000000000000000000000000000000000000000000d3c20dee1639f99c000000000000000000000000000000000000000000000000000000000000000000600000000000000000000000000000000000000000000000000000000000000000

    Details: execution reverted
    Version: viem@x.y.z]
  `)
})

test('behavior: unknown selector', async () => {
  await expect(() =>
    execute(client, {
      address: client.account.address,
      calls: [
        {
          to: accounts[2].address,
          value: parseEther('1'),
        },
        {
          to: accounts[3].address,
          value: parseEther('2'),
        },
        {
          abi: ErrorsExample.abi,
          functionName: 'simpleCustomRead',
          to: '0x0000000000000000000000000000000000000000',
        },
      ],
    }),
  ).rejects.toThrowErrorMatchingInlineSnapshot(`
    [FunctionSelectorNotRecognizedError: Function is not recognized.

    This could be due to any of the following:
      - The contract does not have the function,
      - The address is not a contract.

    Version: viem@x.y.z]
  `)
})

test('behavior: revert', async () => {
  const { contractAddress: errorExampleAddress } = await deployErrorExample()

  await expect(() =>
    execute(client, {
      address: client.account.address,
      calls: [
        {
          to: accounts[2].address,
          value: parseEther('1'),
        },
        {
          to: accounts[3].address,
          value: parseEther('2'),
        },
        {
          abi: ErrorsExample.abi,
          functionName: 'complexCustomWrite',
          to: errorExampleAddress!,
        },
      ],
    }),
  ).rejects.toThrowErrorMatchingInlineSnapshot(`
    [ContractFunctionExecutionError: The contract function "complexCustomWrite" reverted.

    Error: ComplexError((address sender, uint256 bar), string message, uint256 number)
                       ({"sender":"0x0000000000000000000000000000000000000000","bar":"69"}, bugger, 69)
     
    Contract Call:
      address:   0x0000000000000000000000000000000000000000
      function:  complexCustomWrite()

    Details: execution reverted: custom error 0xdb731cf4: 000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000450000000000000000000000000000000000000000000000000000000000000080000000000000000000000000000000000000000000000000000000000000004500000000000000000000000000000000000000000000000000000000000000066275676765720000000000000000000000000000000000000000000000000000
    Version: viem@x.y.z]
  `)
})
