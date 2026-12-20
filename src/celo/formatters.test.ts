import { describe, expect, test } from 'vitest'

import { getBlock } from '../actions/public/getBlock.js'
import { getTransaction } from '../actions/public/getTransaction.js'
import { getTransactionReceipt } from '../actions/public/getTransactionReceipt.js'
import { celo } from '../chains/index.js'
import { createPublicClient } from '../clients/createPublicClient.js'
import { http } from '../clients/transports/http.js'
import type { RpcTransactionReceipt } from '../types/rpc.js'

describe('block', () => {
  test('formatter', () => {
    const { block } = celo.formatters!

    expect(
      block.format({
        baseFeePerGas: '0x0',
        blobGasUsed: '0x0',
        difficulty: '0x0',
        excessBlobGas: '0x0',
        gasLimit: '0x0',
        nonce: '0x1',
        sealFields: ['0x0'],
        sha3Uncles: '0x0',
        mixHash: '0x0',
        uncles: [],
        extraData:
          '0xd983010700846765746889676f312e31372e3133856c696e7578000000000000f8ccc0c080b84169807e4d7934803decfde330167e444ec323431e1ff4cd70f40f2e79f24ce91f60340b99f97e3562ee57389e2c72343a74379e0b8b7ca5237ec141e84278bb3e00f8418e3e8af95497b7f6ffe7d3c4cbfbbdb06b26f6f3e913ca2cb7dff23532eaf3eb9f3b06ae75498c88353d279cf58fb0570736e2aa20cf53381722b6485f0f3c8180f8418e3fffffffffffffffffffffffffffb0005d23be939b9f8135e6b1ff283baff985c1b6ccacf2b6aa7fbd8939c4b6178b1d242b574a614b6347182a3b3195258080',
        gasUsed: '0x1',
        hash: '0xac8c9bc3b84e103dc321bbe83b670e425ff68bfc9a333a4f1b1b204ad11c583d',
        logsBloom:
          '0x02004000004200000000000000800020000000000000400002040000002020000000802000000000000180000001000020800000000000000000000000000000000000000022000260000008000800000000000000000000000000000000000000000008000410002100000140000800000044c00200000000400010000800008800000080000000000010000040000000000000000000000000000000800020028000000100000000000000000000002002881000000000000800020000040020900402020000180000000000000040000800000011020090002000400000200010002000001000000000000080000000000000000000000000000004000000',
        miner: '0xe267d978037b89db06c6a5fcf82fad8297e290ff',
        number: '0x2',
        parentHash:
          '0xf6e57c99be5a81167bcb7bdf8d55572235384182c71635857ace2c04d25294ed',
        receiptsRoot:
          '0xca8aabc507534e45c982aa43e38118fc6f9cf222800e3d703a6e299a2e661f2a',
        size: '0x3',
        stateRoot:
          '0x051c8e40ed3d8afabbad5321a4bb6b9d686a8a62d9b696b3e5a5c769c3623d48',
        timestamp: '0x4',
        totalDifficulty: '0x5',
        transactions: [
          '0x487efb864b308ee85afd7ed5954e968457cfe84e71726114b0a44f31fb876e85',
        ],
        transactionsRoot:
          '0xb293e2c4ce20a9eac253241e750a5592c9d3c1b27bf090d0fc2fa4756a038866',
      }),
    ).toMatchInlineSnapshot(`
      {
        "baseFeePerGas": 0n,
        "blobGasUsed": 0n,
        "difficulty": 0n,
        "excessBlobGas": 0n,
        "extraData": "0xd983010700846765746889676f312e31372e3133856c696e7578000000000000f8ccc0c080b84169807e4d7934803decfde330167e444ec323431e1ff4cd70f40f2e79f24ce91f60340b99f97e3562ee57389e2c72343a74379e0b8b7ca5237ec141e84278bb3e00f8418e3e8af95497b7f6ffe7d3c4cbfbbdb06b26f6f3e913ca2cb7dff23532eaf3eb9f3b06ae75498c88353d279cf58fb0570736e2aa20cf53381722b6485f0f3c8180f8418e3fffffffffffffffffffffffffffb0005d23be939b9f8135e6b1ff283baff985c1b6ccacf2b6aa7fbd8939c4b6178b1d242b574a614b6347182a3b3195258080",
        "gasLimit": 0n,
        "gasUsed": 1n,
        "hash": "0xac8c9bc3b84e103dc321bbe83b670e425ff68bfc9a333a4f1b1b204ad11c583d",
        "logsBloom": "0x02004000004200000000000000800020000000000000400002040000002020000000802000000000000180000001000020800000000000000000000000000000000000000022000260000008000800000000000000000000000000000000000000000008000410002100000140000800000044c00200000000400010000800008800000080000000000010000040000000000000000000000000000000800020028000000100000000000000000000002002881000000000000800020000040020900402020000180000000000000040000800000011020090002000400000200010002000001000000000000080000000000000000000000000000004000000",
        "miner": "0xe267d978037b89db06c6a5fcf82fad8297e290ff",
        "mixHash": "0x0",
        "nonce": "0x1",
        "number": 2n,
        "parentHash": "0xf6e57c99be5a81167bcb7bdf8d55572235384182c71635857ace2c04d25294ed",
        "receiptsRoot": "0xca8aabc507534e45c982aa43e38118fc6f9cf222800e3d703a6e299a2e661f2a",
        "sealFields": [
          "0x0",
        ],
        "sha3Uncles": "0x0",
        "size": 3n,
        "stateRoot": "0x051c8e40ed3d8afabbad5321a4bb6b9d686a8a62d9b696b3e5a5c769c3623d48",
        "timestamp": 4n,
        "totalDifficulty": 5n,
        "transactions": [
          "0x487efb864b308ee85afd7ed5954e968457cfe84e71726114b0a44f31fb876e85",
        ],
        "transactionsRoot": "0xb293e2c4ce20a9eac253241e750a5592c9d3c1b27bf090d0fc2fa4756a038866",
        "uncles": [],
      }
    `)

    expect(
      block.format({
        baseFeePerGas: '0x0',
        blobGasUsed: '0x0',
        difficulty: '0x0',
        excessBlobGas: '0x0',
        gasLimit: '0x0',
        mixHash: '0x0',
        nonce: '0x1',
        sealFields: ['0x0'],
        sha3Uncles: '0x0',
        uncles: [],
        extraData:
          '0xd983010700846765746889676f312e31372e3133856c696e7578000000000000f8ccc0c080b84169807e4d7934803decfde330167e444ec323431e1ff4cd70f40f2e79f24ce91f60340b99f97e3562ee57389e2c72343a74379e0b8b7ca5237ec141e84278bb3e00f8418e3e8af95497b7f6ffe7d3c4cbfbbdb06b26f6f3e913ca2cb7dff23532eaf3eb9f3b06ae75498c88353d279cf58fb0570736e2aa20cf53381722b6485f0f3c8180f8418e3fffffffffffffffffffffffffffb0005d23be939b9f8135e6b1ff283baff985c1b6ccacf2b6aa7fbd8939c4b6178b1d242b574a614b6347182a3b3195258080',
        gasUsed: '0x1',
        hash: '0xac8c9bc3b84e103dc321bbe83b670e425ff68bfc9a333a4f1b1b204ad11c583d',
        logsBloom:
          '0x02004000004200000000000000800020000000000000400002040000002020000000802000000000000180000001000020800000000000000000000000000000000000000022000260000008000800000000000000000000000000000000000000000008000410002100000140000800000044c00200000000400010000800008800000080000000000010000040000000000000000000000000000000800020028000000100000000000000000000002002881000000000000800020000040020900402020000180000000000000040000800000011020090002000400000200010002000001000000000000080000000000000000000000000000004000000',
        miner: '0xe267d978037b89db06c6a5fcf82fad8297e290ff',
        number: '0x2',
        parentHash:
          '0xf6e57c99be5a81167bcb7bdf8d55572235384182c71635857ace2c04d25294ed',
        receiptsRoot:
          '0xca8aabc507534e45c982aa43e38118fc6f9cf222800e3d703a6e299a2e661f2a',
        size: '0x3',
        stateRoot:
          '0x051c8e40ed3d8afabbad5321a4bb6b9d686a8a62d9b696b3e5a5c769c3623d48',
        timestamp: '0x4',
        totalDifficulty: '0x5',
        transactions: [
          {
            accessList: [],
            blockHash:
              '0xac8c9bc3b84e103dc321bbe83b670e425ff68bfc9a333a4f1b1b204ad11c583d',
            blockNumber: '0x1',
            chainId: '0x1',
            feeCurrency: null,
            from: '0x045d685d23e8aa34dc408a66fb408f20dc84d785',
            gas: '0x69420',
            maxFeePerGas: '0x0',
            maxPriorityFeePerGas: '0x0',
            gatewayFee: '0x0',
            gatewayFeeRecipient: null,
            hash: '0x487efb864b308ee85afd7ed5954e968457cfe84e71726114b0a44f31fb876e85',
            input: '0x389ec778',
            nonce: '0x1',
            r: '0x1c0c8776e2e9d97b9a95435d2c2439d5f634e1afc35a5a0f0bd02093dd4724e0',
            s: '0xde418ff749f2430a85e60a4b3f81af9f8e2117cffbe32c719b9b784c01be774',
            to: '0xb86d682b1b6bf20d8d54f55c48f848b9487dec37',
            transactionIndex: '0x0',
            type: '0x2',
            v: '0x0',
            value: '0x0',
            yParity: '0x0',
          },
          {
            accessList: [],
            blockHash:
              '0xac8c9bc3b84e103dc321bbe83b670e425ff68bfc9a333a4f1b1b204ad11c583d',
            blockNumber: '0x1',
            chainId: '0x1',
            feeCurrency: null,
            from: '0x045d685d23e8aa34dc408a66fb408f20dc84d785',
            gas: '0x69420',
            maxFeePerGas: '0x0',
            maxPriorityFeePerGas: '0x0',
            gatewayFee: null,
            gatewayFeeRecipient: null,
            hash: '0x487efb864b308ee85afd7ed5954e968457cfe84e71726114b0a44f31fb876e85',
            input: '0x389ec778',
            nonce: '0x1',
            r: '0x1c0c8776e2e9d97b9a95435d2c2439d5f634e1afc35a5a0f0bd02093dd4724e0',
            s: '0xde418ff749f2430a85e60a4b3f81af9f8e2117cffbe32c719b9b784c01be774',
            to: '0xb86d682b1b6bf20d8d54f55c48f848b9487dec37',
            transactionIndex: '0x0',
            type: '0x2',
            v: '0x0',
            value: '0x0',
            yParity: '0x0',
          },
        ],
        transactionsRoot:
          '0xb293e2c4ce20a9eac253241e750a5592c9d3c1b27bf090d0fc2fa4756a038866',
      }),
    ).toMatchInlineSnapshot(`
      {
        "baseFeePerGas": 0n,
        "blobGasUsed": 0n,
        "difficulty": 0n,
        "excessBlobGas": 0n,
        "extraData": "0xd983010700846765746889676f312e31372e3133856c696e7578000000000000f8ccc0c080b84169807e4d7934803decfde330167e444ec323431e1ff4cd70f40f2e79f24ce91f60340b99f97e3562ee57389e2c72343a74379e0b8b7ca5237ec141e84278bb3e00f8418e3e8af95497b7f6ffe7d3c4cbfbbdb06b26f6f3e913ca2cb7dff23532eaf3eb9f3b06ae75498c88353d279cf58fb0570736e2aa20cf53381722b6485f0f3c8180f8418e3fffffffffffffffffffffffffffb0005d23be939b9f8135e6b1ff283baff985c1b6ccacf2b6aa7fbd8939c4b6178b1d242b574a614b6347182a3b3195258080",
        "gasLimit": 0n,
        "gasUsed": 1n,
        "hash": "0xac8c9bc3b84e103dc321bbe83b670e425ff68bfc9a333a4f1b1b204ad11c583d",
        "logsBloom": "0x02004000004200000000000000800020000000000000400002040000002020000000802000000000000180000001000020800000000000000000000000000000000000000022000260000008000800000000000000000000000000000000000000000008000410002100000140000800000044c00200000000400010000800008800000080000000000010000040000000000000000000000000000000800020028000000100000000000000000000002002881000000000000800020000040020900402020000180000000000000040000800000011020090002000400000200010002000001000000000000080000000000000000000000000000004000000",
        "miner": "0xe267d978037b89db06c6a5fcf82fad8297e290ff",
        "mixHash": "0x0",
        "nonce": "0x1",
        "number": 2n,
        "parentHash": "0xf6e57c99be5a81167bcb7bdf8d55572235384182c71635857ace2c04d25294ed",
        "receiptsRoot": "0xca8aabc507534e45c982aa43e38118fc6f9cf222800e3d703a6e299a2e661f2a",
        "sealFields": [
          "0x0",
        ],
        "sha3Uncles": "0x0",
        "size": 3n,
        "stateRoot": "0x051c8e40ed3d8afabbad5321a4bb6b9d686a8a62d9b696b3e5a5c769c3623d48",
        "timestamp": 4n,
        "totalDifficulty": 5n,
        "transactions": [
          {
            "accessList": [],
            "blockHash": "0xac8c9bc3b84e103dc321bbe83b670e425ff68bfc9a333a4f1b1b204ad11c583d",
            "blockNumber": 1n,
            "chainId": 1,
            "feeCurrency": null,
            "from": "0x045d685d23e8aa34dc408a66fb408f20dc84d785",
            "gas": 431136n,
            "gasPrice": undefined,
            "gatewayFee": 0n,
            "gatewayFeeRecipient": null,
            "hash": "0x487efb864b308ee85afd7ed5954e968457cfe84e71726114b0a44f31fb876e85",
            "input": "0x389ec778",
            "maxFeePerGas": 0n,
            "maxPriorityFeePerGas": 0n,
            "nonce": 1,
            "r": "0x1c0c8776e2e9d97b9a95435d2c2439d5f634e1afc35a5a0f0bd02093dd4724e0",
            "s": "0xde418ff749f2430a85e60a4b3f81af9f8e2117cffbe32c719b9b784c01be774",
            "to": "0xb86d682b1b6bf20d8d54f55c48f848b9487dec37",
            "transactionIndex": 0,
            "type": "eip1559",
            "typeHex": "0x2",
            "v": 0n,
            "value": 0n,
            "yParity": 0,
          },
          {
            "accessList": [],
            "blockHash": "0xac8c9bc3b84e103dc321bbe83b670e425ff68bfc9a333a4f1b1b204ad11c583d",
            "blockNumber": 1n,
            "chainId": 1,
            "feeCurrency": null,
            "from": "0x045d685d23e8aa34dc408a66fb408f20dc84d785",
            "gas": 431136n,
            "gasPrice": undefined,
            "gatewayFee": null,
            "gatewayFeeRecipient": null,
            "hash": "0x487efb864b308ee85afd7ed5954e968457cfe84e71726114b0a44f31fb876e85",
            "input": "0x389ec778",
            "maxFeePerGas": 0n,
            "maxPriorityFeePerGas": 0n,
            "nonce": 1,
            "r": "0x1c0c8776e2e9d97b9a95435d2c2439d5f634e1afc35a5a0f0bd02093dd4724e0",
            "s": "0xde418ff749f2430a85e60a4b3f81af9f8e2117cffbe32c719b9b784c01be774",
            "to": "0xb86d682b1b6bf20d8d54f55c48f848b9487dec37",
            "transactionIndex": 0,
            "type": "eip1559",
            "typeHex": "0x2",
            "v": 0n,
            "value": 0n,
            "yParity": 0,
          },
        ],
        "transactionsRoot": "0xb293e2c4ce20a9eac253241e750a5592c9d3c1b27bf090d0fc2fa4756a038866",
        "uncles": [],
      }
    `)
  })

  test('formatter: cip64 and deposit transactions', () => {
    const { block, transaction } = celo.formatters!

    const transactions = [
      {
        type: '0x7e',
        sourceHash:
          '0xdfaaf997184dd9adae5478b83703d8e38bc1528ba5f0be929bc2c53a1b440b4c',
        from: '0xdeaddeaddeaddeaddeaddeaddeaddeaddead0001',
        to: '0x4200000000000000000000000000000000000015',
        mint: '0x0',
        value: '0x0',
        gas: '0xf4240',
        input: '0x3db6be2b',
        hash: '0x5868a16a908690c6335033294fa5ac41717c78c7eca79f1fa15541861eac2c15',
        r: '0x0',
        s: '0x0',
        yParity: '0x0',
        v: '0x0',
        blockHash:
          '0x238fabc2c784585097a24629c020b071dcdbf761cd54cfae087aba870517000f',
        blockNumber: '0x4f1e433',
        transactionIndex: '0x0',
        gasPrice: '0x0',
        nonce: '0x31801c0',
      },
      {
        type: '0x7b',
        chainId: '0xa4ec',
        nonce: '0x2dc',
        gas: '0x3ed5d',
        maxFeePerGas: '0x2dc3ed3dd',
        maxPriorityFeePerGas: '0x105f6',
        to: '0xbedaccbd65230ea441e7955c0f5344acfc2a45e5',
        value: '0x0',
        accessList: [],
        feeCurrency: '0x0e2a3e05bc9a16f5292a6170456a710cb89c6f72',
        input: '0xb5b27b7e',
        r: '0xed141b3bbfc9f7e9fa58c6f185e9436f95e0278010e4253a8d23b84fbf6063b6',
        s: '0x22f2dfd8612f76dbe24769f17133cb9a0a226f36242fe3fe93aa046d9cf10ed3',
        yParity: '0x0',
        v: '0x0',
        hash: '0xa0d6cc6dfda680bf5354d5b3bdf3d579b0e28db9c3bf83d712e0803d568b36ed',
        blockHash:
          '0x238fabc2c784585097a24629c020b071dcdbf761cd54cfae087aba870517000f',
        blockNumber: '0x4f1e433',
        transactionIndex: '0x1',
        from: '0x0756abb4662a05140afa075d3cc3a2cbed763ff0',
        gasPrice: '0x2d6c7eca6',
      },
    ] as const

    const formatted = block.format({
      hash: '0x238fabc2c784585097a24629c020b071dcdbf761cd54cfae087aba870517000f',
      number: '0x4f1e433',
      transactions,
    } as any)

    expect(formatted.transactions).toMatchInlineSnapshot(`
      [
        {
          "blockHash": "0x238fabc2c784585097a24629c020b071dcdbf761cd54cfae087aba870517000f",
          "blockNumber": 82961459n,
          "chainId": undefined,
          "from": "0xdeaddeaddeaddeaddeaddeaddeaddeaddead0001",
          "gas": 1000000n,
          "gasPrice": 0n,
          "hash": "0x5868a16a908690c6335033294fa5ac41717c78c7eca79f1fa15541861eac2c15",
          "input": "0x3db6be2b",
          "isSystemTx": undefined,
          "maxFeePerBlobGas": undefined,
          "maxFeePerGas": undefined,
          "maxPriorityFeePerGas": undefined,
          "mint": 0n,
          "nonce": 51904960,
          "r": "0x0",
          "s": "0x0",
          "sourceHash": "0xdfaaf997184dd9adae5478b83703d8e38bc1528ba5f0be929bc2c53a1b440b4c",
          "to": "0x4200000000000000000000000000000000000015",
          "transactionIndex": 0,
          "type": "deposit",
          "typeHex": "0x7e",
          "v": 0n,
          "value": 0n,
          "yParity": 0,
        },
        {
          "accessList": [],
          "blockHash": "0x238fabc2c784585097a24629c020b071dcdbf761cd54cfae087aba870517000f",
          "blockNumber": 82961459n,
          "chainId": 42220,
          "feeCurrency": "0x0e2a3e05bc9a16f5292a6170456a710cb89c6f72",
          "from": "0x0756abb4662a05140afa075d3cc3a2cbed763ff0",
          "gas": 257373n,
          "gasPrice": 12193361062n,
          "hash": "0xa0d6cc6dfda680bf5354d5b3bdf3d579b0e28db9c3bf83d712e0803d568b36ed",
          "input": "0xb5b27b7e",
          "maxFeePerBlobGas": undefined,
          "maxFeePerGas": 12285039581n,
          "maxPriorityFeePerGas": 67062n,
          "nonce": 732,
          "r": "0xed141b3bbfc9f7e9fa58c6f185e9436f95e0278010e4253a8d23b84fbf6063b6",
          "s": "0x22f2dfd8612f76dbe24769f17133cb9a0a226f36242fe3fe93aa046d9cf10ed3",
          "to": "0xbedaccbd65230ea441e7955c0f5344acfc2a45e5",
          "transactionIndex": 1,
          "type": "cip64",
          "typeHex": "0x7b",
          "v": 0n,
          "value": 0n,
          "yParity": 0,
        },
      ]
    `)
    expect(
      formatted.transactions.map((x: any) => [x.type, x.mint]),
    ).toStrictEqual(
      transactions.map((x) => {
        const { type, mint } = transaction.format(x as any) as any
        return [type, mint]
      }),
    )
  })

  test('action', async () => {
    const client = createPublicClient({
      chain: celo,
      transport: http(),
    })

    const block = await getBlock(client, {
      blockNumber: 16645775n,
      includeTransactions: true,
    })

    expect(block.transactions[0]).toMatchObject({
      blockHash:
        '0xac8c9bc3b84e103dc321bbe83b670e425ff68bfc9a333a4f1b1b204ad11c583d',
      blockNumber: 16645775n,
      ethCompatible: false,
      feeCurrency: undefined,
      from: '0x045d685d23e8aa34dc408a66fb408f20dc84d785',
      gas: 1527520n,
      gasPrice: 562129081n,
      gatewayFee: 0n,
      hash: '0x487efb864b308ee85afd7ed5954e968457cfe84e71726114b0a44f31fb876e85',
      nonce: 714820,
      type: 'legacy',
      value: 0n,
    })
    expect(block).toMatchObject({
      baseFeePerGas: 100000000n,
      gasLimit: 20000000n,
      gasUsed: 5045322n,
      hash: '0xac8c9bc3b84e103dc321bbe83b670e425ff68bfc9a333a4f1b1b204ad11c583d',
      number: 16645775n,
      stateRoot:
        '0x051c8e40ed3d8afabbad5321a4bb6b9d686a8a62d9b696b3e5a5c769c3623d48',
      timestamp: 1670896907n,
      transactionsRoot:
        '0xb293e2c4ce20a9eac253241e750a5592c9d3c1b27bf090d0fc2fa4756a038866',
    })
  })
})

describe('transaction', () => {
  test('formatter', () => {
    const { transaction } = celo.formatters!

    expect(
      transaction.format({
        accessList: [],
        blockHash:
          '0x89644bbd5c8d682a2e9611170e6c1f02573d866d286f006cbf517eec7254ec2d',
        blockNumber: '0x1',
        chainId: '0x1',
        feeCurrency: null,
        from: '0xa152f8bb749c55e9943a3a0a3111d18ee2b3f94e',
        gas: '0x2',
        gasPrice: undefined,
        gatewayFee: '0x3',
        gatewayFeeRecipient: null,
        hash: '0xa4b1f606b66105fa45cb5db23d2f6597075701e7f0e2367f4e6a39d17a8cf98b',
        input:
          '0x23b872dd000000000000000000000000a00f99bc38b1ecda1fd70eaa1cd31d576a9f46b0000000000000000000000000f16e9b0d03470827a95cdfd0cb8a8a3b46969b910000000000000000000000000000000000000000000000000000002b3b6fb3d0',
        maxFeePerGas: '0x4',
        maxPriorityFeePerGas: '0x5',
        nonce: '0x6',
        r: '0x5e49a7bd0534c6b6d3bbe581659424d3747f920d40ce56e48d26e5d94aac32ca',
        s: '0x1746abe27b7c4f00bda1ec714ac1f7083e9025b6ca3b2248e439a173e4ab55e0',
        to: '0x15d4c048f83bd7e37d49ea4c83a07267ec4203da',
        transactionIndex: '0x7',
        type: '0x2',
        v: '0x1',
        value: '0x0',
        yParity: '0x1',
      }),
    ).toMatchInlineSnapshot(`
      {
        "accessList": [],
        "blockHash": "0x89644bbd5c8d682a2e9611170e6c1f02573d866d286f006cbf517eec7254ec2d",
        "blockNumber": 1n,
        "chainId": 1,
        "feeCurrency": null,
        "from": "0xa152f8bb749c55e9943a3a0a3111d18ee2b3f94e",
        "gas": 2n,
        "gasPrice": undefined,
        "gatewayFee": 3n,
        "gatewayFeeRecipient": null,
        "hash": "0xa4b1f606b66105fa45cb5db23d2f6597075701e7f0e2367f4e6a39d17a8cf98b",
        "input": "0x23b872dd000000000000000000000000a00f99bc38b1ecda1fd70eaa1cd31d576a9f46b0000000000000000000000000f16e9b0d03470827a95cdfd0cb8a8a3b46969b910000000000000000000000000000000000000000000000000000002b3b6fb3d0",
        "maxFeePerGas": 4n,
        "maxPriorityFeePerGas": 5n,
        "nonce": 6,
        "r": "0x5e49a7bd0534c6b6d3bbe581659424d3747f920d40ce56e48d26e5d94aac32ca",
        "s": "0x1746abe27b7c4f00bda1ec714ac1f7083e9025b6ca3b2248e439a173e4ab55e0",
        "to": "0x15d4c048f83bd7e37d49ea4c83a07267ec4203da",
        "transactionIndex": 7,
        "type": "eip1559",
        "typeHex": "0x2",
        "v": 1n,
        "value": 0n,
        "yParity": 1,
      }
    `)

    expect(
      transaction.format({
        accessList: [],
        blockHash:
          '0x89644bbd5c8d682a2e9611170e6c1f02573d866d286f006cbf517eec7254ec2d',
        blockNumber: '0x1',
        chainId: '0x1',
        feeCurrency: null,
        from: '0xa152f8bb749c55e9943a3a0a3111d18ee2b3f94e',
        gas: '0x2',
        gasPrice: undefined,
        gatewayFee: null,
        gatewayFeeRecipient: null,
        hash: '0xa4b1f606b66105fa45cb5db23d2f6597075701e7f0e2367f4e6a39d17a8cf98b',
        input:
          '0x23b872dd000000000000000000000000a00f99bc38b1ecda1fd70eaa1cd31d576a9f46b0000000000000000000000000f16e9b0d03470827a95cdfd0cb8a8a3b46969b910000000000000000000000000000000000000000000000000000002b3b6fb3d0',
        maxFeePerGas: '0x4',
        maxPriorityFeePerGas: '0x5',
        nonce: '0x6',
        r: '0x5e49a7bd0534c6b6d3bbe581659424d3747f920d40ce56e48d26e5d94aac32ca',
        s: '0x1746abe27b7c4f00bda1ec714ac1f7083e9025b6ca3b2248e439a173e4ab55e0',
        to: '0x15d4c048f83bd7e37d49ea4c83a07267ec4203da',
        transactionIndex: '0x7',
        type: '0x2',
        v: '0x1',
        value: '0x0',
        yParity: '0x1',
      }),
    ).toMatchInlineSnapshot(`
      {
        "accessList": [],
        "blockHash": "0x89644bbd5c8d682a2e9611170e6c1f02573d866d286f006cbf517eec7254ec2d",
        "blockNumber": 1n,
        "chainId": 1,
        "feeCurrency": null,
        "from": "0xa152f8bb749c55e9943a3a0a3111d18ee2b3f94e",
        "gas": 2n,
        "gasPrice": undefined,
        "gatewayFee": null,
        "gatewayFeeRecipient": null,
        "hash": "0xa4b1f606b66105fa45cb5db23d2f6597075701e7f0e2367f4e6a39d17a8cf98b",
        "input": "0x23b872dd000000000000000000000000a00f99bc38b1ecda1fd70eaa1cd31d576a9f46b0000000000000000000000000f16e9b0d03470827a95cdfd0cb8a8a3b46969b910000000000000000000000000000000000000000000000000000002b3b6fb3d0",
        "maxFeePerGas": 4n,
        "maxPriorityFeePerGas": 5n,
        "nonce": 6,
        "r": "0x5e49a7bd0534c6b6d3bbe581659424d3747f920d40ce56e48d26e5d94aac32ca",
        "s": "0x1746abe27b7c4f00bda1ec714ac1f7083e9025b6ca3b2248e439a173e4ab55e0",
        "to": "0x15d4c048f83bd7e37d49ea4c83a07267ec4203da",
        "transactionIndex": 7,
        "type": "eip1559",
        "typeHex": "0x2",
        "v": 1n,
        "value": 0n,
        "yParity": 1,
      }
    `)

    expect(
      transaction.format({
        accessList: [],
        blockHash:
          '0x89644bbd5c8d682a2e9611170e6c1f02573d866d286f006cbf517eec7254ec2d',
        blockNumber: '0x1',
        chainId: '0x1',
        feeCurrency: '0x0f16e9b0d03470827a95cdfd0cb8a8a3b46969b9',
        from: '0xa152f8bb749c55e9943a3a0a3111d18ee2b3f94e',
        gas: '0x2',
        gasPrice: undefined,
        gatewayFee: '0x3',
        gatewayFeeRecipient: null,
        hash: '0xa4b1f606b66105fa45cb5db23d2f6597075701e7f0e2367f4e6a39d17a8cf98b',
        input:
          '0x23b872dd000000000000000000000000a00f99bc38b1ecda1fd70eaa1cd31d576a9f46b0000000000000000000000000f16e9b0d03470827a95cdfd0cb8a8a3b46969b910000000000000000000000000000000000000000000000000000002b3b6fb3d0',
        maxFeePerGas: '0x4',
        maxPriorityFeePerGas: '0x5',
        nonce: '0x6',
        r: '0x5e49a7bd0534c6b6d3bbe581659424d3747f920d40ce56e48d26e5d94aac32ca',
        s: '0x1746abe27b7c4f00bda1ec714ac1f7083e9025b6ca3b2248e439a173e4ab55e0',
        to: '0x15d4c048f83bd7e37d49ea4c83a07267ec4203da',
        transactionIndex: '0x7',
        type: '0x7c',
        v: '0x1',
        value: '0x0',
        yParity: '0x1',
      }),
    ).toMatchInlineSnapshot(`
      {
        "accessList": [],
        "blockHash": "0x89644bbd5c8d682a2e9611170e6c1f02573d866d286f006cbf517eec7254ec2d",
        "blockNumber": 1n,
        "chainId": 1,
        "feeCurrency": "0x0f16e9b0d03470827a95cdfd0cb8a8a3b46969b9",
        "from": "0xa152f8bb749c55e9943a3a0a3111d18ee2b3f94e",
        "gas": 2n,
        "gasPrice": undefined,
        "gatewayFee": 3n,
        "gatewayFeeRecipient": null,
        "hash": "0xa4b1f606b66105fa45cb5db23d2f6597075701e7f0e2367f4e6a39d17a8cf98b",
        "input": "0x23b872dd000000000000000000000000a00f99bc38b1ecda1fd70eaa1cd31d576a9f46b0000000000000000000000000f16e9b0d03470827a95cdfd0cb8a8a3b46969b910000000000000000000000000000000000000000000000000000002b3b6fb3d0",
        "maxFeePerBlobGas": undefined,
        "maxFeePerGas": 4n,
        "maxPriorityFeePerGas": 5n,
        "nonce": 6,
        "r": "0x5e49a7bd0534c6b6d3bbe581659424d3747f920d40ce56e48d26e5d94aac32ca",
        "s": "0x1746abe27b7c4f00bda1ec714ac1f7083e9025b6ca3b2248e439a173e4ab55e0",
        "to": "0x15d4c048f83bd7e37d49ea4c83a07267ec4203da",
        "transactionIndex": 7,
        "type": "cip42",
        "typeHex": "0x7c",
        "v": 1n,
        "value": 0n,
        "yParity": 1,
      }
    `)

    expect(
      transaction.format({
        accessList: [],
        blockHash:
          '0x89644bbd5c8d682a2e9611170e6c1f02573d866d286f006cbf517eec7254ec2d',
        blockNumber: '0x1',
        chainId: '0x1',
        feeCurrency: '0x0f16e9b0d03470827a95cdfd0cb8a8a3b46969b9',
        from: '0xa152f8bb749c55e9943a3a0a3111d18ee2b3f94e',
        gas: '0x2',
        gasPrice: undefined,
        hash: '0xa4b1f606b66105fa45cb5db23d2f6597075701e7f0e2367f4e6a39d17a8cf98b',
        input:
          '0x23b872dd000000000000000000000000a00f99bc38b1ecda1fd70eaa1cd31d576a9f46b0000000000000000000000000f16e9b0d03470827a95cdfd0cb8a8a3b46969b910000000000000000000000000000000000000000000000000000002b3b6fb3d0',
        maxFeePerGas: '0x4',
        maxPriorityFeePerGas: '0x5',
        nonce: '0x6',
        r: '0x5e49a7bd0534c6b6d3bbe581659424d3747f920d40ce56e48d26e5d94aac32ca',
        s: '0x1746abe27b7c4f00bda1ec714ac1f7083e9025b6ca3b2248e439a173e4ab55e0',
        to: '0x15d4c048f83bd7e37d49ea4c83a07267ec4203da',
        transactionIndex: '0x7',
        type: '0x7b',
        v: '0x1',
        value: '0x0',
        yParity: '0x1',
      }),
    ).toMatchInlineSnapshot(`
      {
        "accessList": [],
        "blockHash": "0x89644bbd5c8d682a2e9611170e6c1f02573d866d286f006cbf517eec7254ec2d",
        "blockNumber": 1n,
        "chainId": 1,
        "feeCurrency": "0x0f16e9b0d03470827a95cdfd0cb8a8a3b46969b9",
        "from": "0xa152f8bb749c55e9943a3a0a3111d18ee2b3f94e",
        "gas": 2n,
        "gasPrice": undefined,
        "hash": "0xa4b1f606b66105fa45cb5db23d2f6597075701e7f0e2367f4e6a39d17a8cf98b",
        "input": "0x23b872dd000000000000000000000000a00f99bc38b1ecda1fd70eaa1cd31d576a9f46b0000000000000000000000000f16e9b0d03470827a95cdfd0cb8a8a3b46969b910000000000000000000000000000000000000000000000000000002b3b6fb3d0",
        "maxFeePerBlobGas": undefined,
        "maxFeePerGas": 4n,
        "maxPriorityFeePerGas": 5n,
        "nonce": 6,
        "r": "0x5e49a7bd0534c6b6d3bbe581659424d3747f920d40ce56e48d26e5d94aac32ca",
        "s": "0x1746abe27b7c4f00bda1ec714ac1f7083e9025b6ca3b2248e439a173e4ab55e0",
        "to": "0x15d4c048f83bd7e37d49ea4c83a07267ec4203da",
        "transactionIndex": 7,
        "type": "cip64",
        "typeHex": "0x7b",
        "v": 1n,
        "value": 0n,
        "yParity": 1,
      }
    `)

    expect(
      transaction.format({
        blockHash:
          '0xd981071322be9757dc3b5479a84d61b4f1f5dd2d44ecb66463be6cfc8246f574',
        blockNumber: '0x1',
        from: '0xacd03d601e5bb1b275bb94076ff46ed9d753435a',
        gas: '0x69',
        hash: '0x64241d12d64bb6106a9e818d83d4c9f5d49ebef3c6180e58979bf5894461f822',
        input: '0x',
        maxFeePerGas: '0x1',
        maxPriorityFeePerGas: '0x2',
        nonce: '0x3',
        r: '0xf5272819865bb23110822bedd12b4f14a9b89ca113e280d40ec06c83d126090e',
        s: '0xaaa4249c6b174d714cd6d1eaf1a15a9549769addfcc6d846524f1f8ce38178a',
        sourceHash: '0x',
        mint: '0x12f',
        isSystemTx: false,
        to: '0xeb610a69341aace81ed810ed42428249512378cd',
        transactionIndex: '0x4',
        type: '0x7e',
        v: '0x1',
        value: '0x69',
        yParity: '0x1',
      }),
    ).toMatchInlineSnapshot(`
      {
        "blockHash": "0xd981071322be9757dc3b5479a84d61b4f1f5dd2d44ecb66463be6cfc8246f574",
        "blockNumber": 1n,
        "chainId": undefined,
        "from": "0xacd03d601e5bb1b275bb94076ff46ed9d753435a",
        "gas": 105n,
        "gasPrice": undefined,
        "hash": "0x64241d12d64bb6106a9e818d83d4c9f5d49ebef3c6180e58979bf5894461f822",
        "input": "0x",
        "isSystemTx": false,
        "maxFeePerBlobGas": undefined,
        "maxFeePerGas": 1n,
        "maxPriorityFeePerGas": 2n,
        "mint": 303n,
        "nonce": 3,
        "r": "0xf5272819865bb23110822bedd12b4f14a9b89ca113e280d40ec06c83d126090e",
        "s": "0xaaa4249c6b174d714cd6d1eaf1a15a9549769addfcc6d846524f1f8ce38178a",
        "sourceHash": "0x",
        "to": "0xeb610a69341aace81ed810ed42428249512378cd",
        "transactionIndex": 4,
        "type": "deposit",
        "typeHex": "0x7e",
        "v": 1n,
        "value": 105n,
        "yParity": 1,
      }
    `)
  })

  test('action', async () => {
    const client = createPublicClient({
      chain: celo,
      transport: http(),
    })

    const transaction = await getTransaction(client, {
      blockNumber: 16628100n,
      index: 0,
    })

    expect(transaction).toMatchInlineSnapshot(`
      {
        "blockHash": "0x740371d30b3cee9d687f72e3409ba6447eceda7de86bc38b0fa84493114b510b",
        "blockNumber": 16628100n,
        "chainId": 42220,
        "ethCompatible": false,
        "feeCurrency": undefined,
        "from": "0x045d685d23e8aa34dc408a66fb408f20dc84d785",
        "gas": 1527520n,
        "gasPrice": 2999683966n,
        "gatewayFee": 0n,
        "gatewayFeeRecipient": undefined,
        "hash": "0x55678b68cc086d5b9739bb28748b492db030d001d9eb59001cc2d1f7a3305d17",
        "input": "0x389ec778",
        "nonce": 697201,
        "r": "0xf507fb8fa33ffd05a7f26c980bbb8271aa113affc8f192feba87abe26549bda1",
        "s": "0x7971c7b15ab4475ce6256da0bdf62ca1d1e491be8a03fe7637289f98c166f521",
        "to": "0xb86d682b1b6bf20d8d54f55c48f848b9487dec37",
        "transactionIndex": 0,
        "type": "legacy",
        "typeHex": "0x0",
        "v": 84475n,
        "value": 0n,
      }
    `)
  })
})

describe('transactionReceipt', () => {
  test('formatter', () => {
    const { transactionReceipt } = celo.formatters!

    const receipt: RpcTransactionReceipt = {
      blockHash:
        '0x1d0310d832216ea97341447e1418f5089239f5012e894c7babbbccc8ef5aa079',
      blockNumber: '0x51e8fe9',
      contractAddress: null,
      cumulativeGasUsed: '0x7af72',
      effectiveGasPrice: '0x25355af36',
      from: '0xf5acf81120077d59e34038dfc2aacff182c79cc3',
      gasUsed: '0x2eee3',
      logs: [],
      logsBloom: '0x0',
      status: '0x1',
      to: '0xbedaccbd65230ea441e7955c0f5344acfc2a45e5',
      transactionHash:
        '0xcb5b74044ee9980c18e2c269a45640b6552ef3262114b439fe4613916aa91fc5',
      transactionIndex: '0x3',
      type: '0x7b',
    }

    expect(transactionReceipt.format(receipt)).toMatchInlineSnapshot(`
      {
        "blockHash": "0x1d0310d832216ea97341447e1418f5089239f5012e894c7babbbccc8ef5aa079",
        "blockNumber": 85889001n,
        "contractAddress": null,
        "cumulativeGasUsed": 503666n,
        "effectiveGasPrice": 9988058934n,
        "from": "0xf5acf81120077d59e34038dfc2aacff182c79cc3",
        "gasUsed": 192227n,
        "logs": [],
        "logsBloom": "0x0",
        "status": "success",
        "to": "0xbedaccbd65230ea441e7955c0f5344acfc2a45e5",
        "transactionHash": "0xcb5b74044ee9980c18e2c269a45640b6552ef3262114b439fe4613916aa91fc5",
        "transactionIndex": 3,
        "type": "cip64",
      }
    `)
    expect(
      (['0x0', '0x2', '0x7b', '0x7c', '0x7e'] as const).map(
        (type) => transactionReceipt.format({ ...receipt, type }).type,
      ),
    ).toMatchInlineSnapshot(`
      [
        "legacy",
        "eip1559",
        "cip64",
        "cip42",
        "deposit",
      ]
    `)
  })

  test('action', async () => {
    const client = createPublicClient({
      chain: celo,
      transport: http(),
    })

    const receipts = await Promise.all(
      (
        [
          '0xcb5b74044ee9980c18e2c269a45640b6552ef3262114b439fe4613916aa91fc5',
          '0x7a29beb6ae37ea357d184db6f9a780d2acaa4ba33c3d6ecc8544a8fdf69fed3f',
        ] as const
      ).map((hash) => getTransactionReceipt(client, { hash })),
    )

    expect(receipts.map(({ type }) => type)).toMatchInlineSnapshot(`
      [
        "cip64",
        "deposit",
      ]
    `)
  })
})

describe('transactionRequest', () => {
  const { transactionRequest } = celo.formatters!

  test('formatter CIP-42 (removed, should produce CIP-64 when feeCurrency specified, EIP-1559 otherwise)', () => {
    expect(
      transactionRequest.format({
        feeCurrency: '0x0f16e9b0d03470827a95cdfd0cb8a8a3b46969b9',
        from: '0x0f16e9b0d03470827a95cdfd0cb8a8a3b46969b9',
        gas: 1n,
        // @ts-expect-error
        gatewayFee: 4n,
        gatewayFeeRecipient: '0x0f16e9b0d03470827a95cdfd0cb8a8a3b46969b9',
        maxFeePerGas: 2n,
        maxPriorityFeePerGas: 1n,
        nonce: 1,
        value: 1n,
      }),
    ).toMatchInlineSnapshot(`
      {
        "feeCurrency": "0x0f16e9b0d03470827a95cdfd0cb8a8a3b46969b9",
        "from": "0x0f16e9b0d03470827a95cdfd0cb8a8a3b46969b9",
        "gas": "0x1",
        "maxFeePerGas": "0x2",
        "maxPriorityFeePerGas": "0x1",
        "nonce": "0x1",
        "type": "0x7b",
        "value": "0x1",
      }
    `)

    expect(
      transactionRequest.format({
        feeCurrency: '0x0f16e9b0d03470827a95cdfd0cb8a8a3b46969b9',
        from: '0x0f16e9b0d03470827a95cdfd0cb8a8a3b46969b9',
        gas: 1n,
        // @ts-expect-error
        gatewayFeeRecipient: '0x0f16e9b0d03470827a95cdfd0cb8a8a3b46969b9',
        maxFeePerGas: 2n,
        maxPriorityFeePerGas: 1n,
        nonce: 1,
        value: 1n,
      }),
    ).toMatchInlineSnapshot(`
      {
        "feeCurrency": "0x0f16e9b0d03470827a95cdfd0cb8a8a3b46969b9",
        "from": "0x0f16e9b0d03470827a95cdfd0cb8a8a3b46969b9",
        "gas": "0x1",
        "maxFeePerGas": "0x2",
        "maxPriorityFeePerGas": "0x1",
        "nonce": "0x1",
        "type": "0x7b",
        "value": "0x1",
      }
    `)

    expect(
      transactionRequest.format({
        feeCurrency: '0x0f16e9b0d03470827a95cdfd0cb8a8a3b46969b9',
        from: '0x0f16e9b0d03470827a95cdfd0cb8a8a3b46969b9',
        gas: 1n,
        // @ts-expect-error
        gatewayFee: 4n,
        gatewayFeeRecipient: '0x0f16e9b0d03470827a95cdfd0cb8a8a3b46969b9',
        maxFeePerGas: 2n,
        maxPriorityFeePerGas: 1n,
        nonce: 1,
        value: 1n,
      }),
    ).toMatchInlineSnapshot(`
      {
        "feeCurrency": "0x0f16e9b0d03470827a95cdfd0cb8a8a3b46969b9",
        "from": "0x0f16e9b0d03470827a95cdfd0cb8a8a3b46969b9",
        "gas": "0x1",
        "maxFeePerGas": "0x2",
        "maxPriorityFeePerGas": "0x1",
        "nonce": "0x1",
        "type": "0x7b",
        "value": "0x1",
      }
    `)

    expect(
      transactionRequest.format({
        feeCurrency: '0x0f16e9b0d03470827a95cdfd0cb8a8a3b46969b9',
        from: '0x0f16e9b0d03470827a95cdfd0cb8a8a3b46969b9',
        gas: 1n,
        // @ts-expect-error
        gatewayFee: 4n,
        gatewayFeeRecipient: '0x0f16e9b0d03470827a95cdfd0cb8a8a3b46969b9',
        maxFeePerGas: 2n,
        maxPriorityFeePerGas: 1n,
        nonce: 1,
        value: 1n,
      }),
    ).toMatchInlineSnapshot(`
      {
        "feeCurrency": "0x0f16e9b0d03470827a95cdfd0cb8a8a3b46969b9",
        "from": "0x0f16e9b0d03470827a95cdfd0cb8a8a3b46969b9",
        "gas": "0x1",
        "maxFeePerGas": "0x2",
        "maxPriorityFeePerGas": "0x1",
        "nonce": "0x1",
        "type": "0x7b",
        "value": "0x1",
      }
    `)

    expect(
      transactionRequest.format({
        feeCurrency: '0x0f16e9b0d03470827a95cdfd0cb8a8a3b46969b9',
        from: '0x0f16e9b0d03470827a95cdfd0cb8a8a3b46969b9',
        gas: 1n,
        // @ts-expect-error
        gatewayFee: 4n,
        gatewayFeeRecipient: '0x0f16e9b0d03470827a95cdfd0cb8a8a3b46969b9',
        maxFeePerGas: 2n,
        maxPriorityFeePerGas: 4n,
        nonce: 1,
        value: 1n,
      }),
    ).toMatchInlineSnapshot(`
      {
        "feeCurrency": "0x0f16e9b0d03470827a95cdfd0cb8a8a3b46969b9",
        "from": "0x0f16e9b0d03470827a95cdfd0cb8a8a3b46969b9",
        "gas": "0x1",
        "maxFeePerGas": "0x2",
        "maxPriorityFeePerGas": "0x4",
        "nonce": "0x1",
        "type": "0x7b",
        "value": "0x1",
      }
    `)
  })
  test('formatter cip64', () => {
    expect(
      transactionRequest.format({
        feeCurrency: '0x0f16e9b0d03470827a95cdfd0cb8a8a3b46969b9',
        from: '0x0f16e9b0d03470827a95cdfd0cb8a8a3b46969b9',
        gas: 1n,
        maxFeePerGas: 2n,
        maxPriorityFeePerGas: 1n,
        nonce: 1,
        value: 1n,
      }),
    ).toMatchInlineSnapshot(`
      {
        "feeCurrency": "0x0f16e9b0d03470827a95cdfd0cb8a8a3b46969b9",
        "from": "0x0f16e9b0d03470827a95cdfd0cb8a8a3b46969b9",
        "gas": "0x1",
        "maxFeePerGas": "0x2",
        "maxPriorityFeePerGas": "0x1",
        "nonce": "0x1",
        "type": "0x7b",
        "value": "0x1",
      }
    `)

    expect(
      transactionRequest.format({
        from: '0x0f16e9b0d03470827a95cdfd0cb8a8a3b46969b9',
        to: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8', // Recipient (illustrative address)
        value: 1n,
        feeCurrency: '0x874069Fa1Eb16D44d622F2e0Ca25eeA172369bC1', // cUSD fee currency
        maxFeePerGas: 2n, // Special field for dynamic fee transaction type (EIP-1559)
        maxPriorityFeePerGas: 2n, // Special field for dynamic fee transaction type (EIP-1559)
      }),
    ).toMatchInlineSnapshot(`
      {
        "feeCurrency": "0x874069Fa1Eb16D44d622F2e0Ca25eeA172369bC1",
        "from": "0x0f16e9b0d03470827a95cdfd0cb8a8a3b46969b9",
        "maxFeePerGas": "0x2",
        "maxPriorityFeePerGas": "0x2",
        "to": "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
        "type": "0x7b",
        "value": "0x1",
      }
    `)
  })
})
