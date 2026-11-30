import { expect, test } from 'vitest'

import * as Abis from './Abis.js'

test('exports', () => {
  expect(Object.keys(Abis)).toMatchInlineSnapshot(`
    [
      "erc20",
      "erc20_bytes32",
      "erc165",
      "erc721",
      "erc1155",
      "erc2612",
      "erc4626",
      "erc5267",
      "multicall3",
    ]
  `)
})

test('erc20_bytes32', () => {
  expect(Abis.erc20_bytes32).toMatchInlineSnapshot(`
    [
      {
        "inputs": [
          {
            "indexed": true,
            "name": "owner",
            "type": "address",
          },
          {
            "indexed": true,
            "name": "spender",
            "type": "address",
          },
          {
            "indexed": false,
            "name": "value",
            "type": "uint256",
          },
        ],
        "name": "Approval",
        "type": "event",
      },
      {
        "inputs": [
          {
            "indexed": true,
            "name": "from",
            "type": "address",
          },
          {
            "indexed": true,
            "name": "to",
            "type": "address",
          },
          {
            "indexed": false,
            "name": "value",
            "type": "uint256",
          },
        ],
        "name": "Transfer",
        "type": "event",
      },
      {
        "inputs": [
          {
            "name": "owner",
            "type": "address",
          },
          {
            "name": "spender",
            "type": "address",
          },
        ],
        "name": "allowance",
        "outputs": [
          {
            "type": "uint256",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
      {
        "inputs": [
          {
            "name": "spender",
            "type": "address",
          },
          {
            "name": "amount",
            "type": "uint256",
          },
        ],
        "name": "approve",
        "outputs": [
          {
            "type": "bool",
          },
        ],
        "stateMutability": "nonpayable",
        "type": "function",
      },
      {
        "inputs": [
          {
            "name": "account",
            "type": "address",
          },
        ],
        "name": "balanceOf",
        "outputs": [
          {
            "type": "uint256",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
      {
        "inputs": [],
        "name": "decimals",
        "outputs": [
          {
            "type": "uint8",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
      {
        "inputs": [],
        "name": "name",
        "outputs": [
          {
            "type": "bytes32",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
      {
        "inputs": [],
        "name": "symbol",
        "outputs": [
          {
            "type": "bytes32",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
      {
        "inputs": [],
        "name": "totalSupply",
        "outputs": [
          {
            "type": "uint256",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
      {
        "inputs": [
          {
            "name": "recipient",
            "type": "address",
          },
          {
            "name": "amount",
            "type": "uint256",
          },
        ],
        "name": "transfer",
        "outputs": [
          {
            "type": "bool",
          },
        ],
        "stateMutability": "nonpayable",
        "type": "function",
      },
      {
        "inputs": [
          {
            "name": "sender",
            "type": "address",
          },
          {
            "name": "recipient",
            "type": "address",
          },
          {
            "name": "amount",
            "type": "uint256",
          },
        ],
        "name": "transferFrom",
        "outputs": [
          {
            "type": "bool",
          },
        ],
        "stateMutability": "nonpayable",
        "type": "function",
      },
    ]
  `)
})

test('erc165', () => {
  expect(Abis.erc165).toMatchInlineSnapshot(`
    [
      {
        "inputs": [
          {
            "name": "interfaceId",
            "type": "bytes4",
          },
        ],
        "name": "supportsInterface",
        "outputs": [
          {
            "type": "bool",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
    ]
  `)
})

test('erc721', () => {
  expect(Abis.erc721).toMatchInlineSnapshot(`
    [
      {
        "inputs": [
          {
            "indexed": true,
            "name": "owner",
            "type": "address",
          },
          {
            "indexed": true,
            "name": "spender",
            "type": "address",
          },
          {
            "indexed": true,
            "name": "tokenId",
            "type": "uint256",
          },
        ],
        "name": "Approval",
        "type": "event",
      },
      {
        "inputs": [
          {
            "indexed": true,
            "name": "owner",
            "type": "address",
          },
          {
            "indexed": true,
            "name": "operator",
            "type": "address",
          },
          {
            "indexed": false,
            "name": "approved",
            "type": "bool",
          },
        ],
        "name": "ApprovalForAll",
        "type": "event",
      },
      {
        "inputs": [
          {
            "indexed": true,
            "name": "from",
            "type": "address",
          },
          {
            "indexed": true,
            "name": "to",
            "type": "address",
          },
          {
            "indexed": true,
            "name": "tokenId",
            "type": "uint256",
          },
        ],
        "name": "Transfer",
        "type": "event",
      },
      {
        "inputs": [
          {
            "name": "spender",
            "type": "address",
          },
          {
            "name": "tokenId",
            "type": "uint256",
          },
        ],
        "name": "approve",
        "outputs": [],
        "stateMutability": "payable",
        "type": "function",
      },
      {
        "inputs": [
          {
            "name": "account",
            "type": "address",
          },
        ],
        "name": "balanceOf",
        "outputs": [
          {
            "type": "uint256",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
      {
        "inputs": [
          {
            "name": "tokenId",
            "type": "uint256",
          },
        ],
        "name": "getApproved",
        "outputs": [
          {
            "type": "address",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
      {
        "inputs": [
          {
            "name": "owner",
            "type": "address",
          },
          {
            "name": "operator",
            "type": "address",
          },
        ],
        "name": "isApprovedForAll",
        "outputs": [
          {
            "type": "bool",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
      {
        "inputs": [],
        "name": "name",
        "outputs": [
          {
            "type": "string",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
      {
        "inputs": [
          {
            "name": "tokenId",
            "type": "uint256",
          },
        ],
        "name": "ownerOf",
        "outputs": [
          {
            "name": "owner",
            "type": "address",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
      {
        "inputs": [
          {
            "name": "from",
            "type": "address",
          },
          {
            "name": "to",
            "type": "address",
          },
          {
            "name": "tokenId",
            "type": "uint256",
          },
        ],
        "name": "safeTransferFrom",
        "outputs": [],
        "stateMutability": "payable",
        "type": "function",
      },
      {
        "inputs": [
          {
            "name": "from",
            "type": "address",
          },
          {
            "name": "to",
            "type": "address",
          },
          {
            "name": "id",
            "type": "uint256",
          },
          {
            "name": "data",
            "type": "bytes",
          },
        ],
        "name": "safeTransferFrom",
        "outputs": [],
        "stateMutability": "nonpayable",
        "type": "function",
      },
      {
        "inputs": [
          {
            "name": "operator",
            "type": "address",
          },
          {
            "name": "approved",
            "type": "bool",
          },
        ],
        "name": "setApprovalForAll",
        "outputs": [],
        "stateMutability": "nonpayable",
        "type": "function",
      },
      {
        "inputs": [
          {
            "name": "interfaceId",
            "type": "bytes4",
          },
        ],
        "name": "supportsInterface",
        "outputs": [
          {
            "type": "bool",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
      {
        "inputs": [],
        "name": "symbol",
        "outputs": [
          {
            "type": "string",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
      {
        "inputs": [
          {
            "name": "index",
            "type": "uint256",
          },
        ],
        "name": "tokenByIndex",
        "outputs": [
          {
            "type": "uint256",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
      {
        "inputs": [
          {
            "name": "owner",
            "type": "address",
          },
          {
            "name": "index",
            "type": "uint256",
          },
        ],
        "name": "tokenOfOwnerByIndex",
        "outputs": [
          {
            "name": "tokenId",
            "type": "uint256",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
      {
        "inputs": [
          {
            "name": "tokenId",
            "type": "uint256",
          },
        ],
        "name": "tokenURI",
        "outputs": [
          {
            "type": "string",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
      {
        "inputs": [],
        "name": "totalSupply",
        "outputs": [
          {
            "type": "uint256",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
      {
        "inputs": [
          {
            "name": "sender",
            "type": "address",
          },
          {
            "name": "recipient",
            "type": "address",
          },
          {
            "name": "tokenId",
            "type": "uint256",
          },
        ],
        "name": "transferFrom",
        "outputs": [],
        "stateMutability": "payable",
        "type": "function",
      },
    ]
  `)
})

test('erc2612', () => {
  expect(Abis.erc2612).toMatchInlineSnapshot(`
    [
      {
        "inputs": [],
        "name": "DOMAIN_SEPARATOR",
        "outputs": [
          {
            "type": "bytes32",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
      {
        "inputs": [
          {
            "name": "owner",
            "type": "address",
          },
        ],
        "name": "nonces",
        "outputs": [
          {
            "type": "uint256",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
      {
        "inputs": [
          {
            "name": "owner",
            "type": "address",
          },
          {
            "name": "spender",
            "type": "address",
          },
          {
            "name": "value",
            "type": "uint256",
          },
          {
            "name": "deadline",
            "type": "uint256",
          },
          {
            "name": "v",
            "type": "uint8",
          },
          {
            "name": "r",
            "type": "bytes32",
          },
          {
            "name": "s",
            "type": "bytes32",
          },
        ],
        "name": "permit",
        "outputs": [],
        "stateMutability": "nonpayable",
        "type": "function",
      },
    ]
  `)
})

test('erc4626', () => {
  expect(Abis.erc4626).toMatchInlineSnapshot(`
    [
      {
        "anonymous": false,
        "inputs": [
          {
            "indexed": true,
            "name": "owner",
            "type": "address",
          },
          {
            "indexed": true,
            "name": "spender",
            "type": "address",
          },
          {
            "indexed": false,
            "name": "value",
            "type": "uint256",
          },
        ],
        "name": "Approval",
        "type": "event",
      },
      {
        "anonymous": false,
        "inputs": [
          {
            "indexed": true,
            "name": "sender",
            "type": "address",
          },
          {
            "indexed": true,
            "name": "receiver",
            "type": "address",
          },
          {
            "indexed": false,
            "name": "assets",
            "type": "uint256",
          },
          {
            "indexed": false,
            "name": "shares",
            "type": "uint256",
          },
        ],
        "name": "Deposit",
        "type": "event",
      },
      {
        "anonymous": false,
        "inputs": [
          {
            "indexed": true,
            "name": "from",
            "type": "address",
          },
          {
            "indexed": true,
            "name": "to",
            "type": "address",
          },
          {
            "indexed": false,
            "name": "value",
            "type": "uint256",
          },
        ],
        "name": "Transfer",
        "type": "event",
      },
      {
        "anonymous": false,
        "inputs": [
          {
            "indexed": true,
            "name": "sender",
            "type": "address",
          },
          {
            "indexed": true,
            "name": "receiver",
            "type": "address",
          },
          {
            "indexed": true,
            "name": "owner",
            "type": "address",
          },
          {
            "indexed": false,
            "name": "assets",
            "type": "uint256",
          },
          {
            "indexed": false,
            "name": "shares",
            "type": "uint256",
          },
        ],
        "name": "Withdraw",
        "type": "event",
      },
      {
        "inputs": [
          {
            "name": "owner",
            "type": "address",
          },
          {
            "name": "spender",
            "type": "address",
          },
        ],
        "name": "allowance",
        "outputs": [
          {
            "type": "uint256",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
      {
        "inputs": [
          {
            "name": "spender",
            "type": "address",
          },
          {
            "name": "amount",
            "type": "uint256",
          },
        ],
        "name": "approve",
        "outputs": [
          {
            "type": "bool",
          },
        ],
        "stateMutability": "nonpayable",
        "type": "function",
      },
      {
        "inputs": [],
        "name": "asset",
        "outputs": [
          {
            "name": "assetTokenAddress",
            "type": "address",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
      {
        "inputs": [
          {
            "name": "account",
            "type": "address",
          },
        ],
        "name": "balanceOf",
        "outputs": [
          {
            "type": "uint256",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
      {
        "inputs": [
          {
            "name": "shares",
            "type": "uint256",
          },
        ],
        "name": "convertToAssets",
        "outputs": [
          {
            "name": "assets",
            "type": "uint256",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
      {
        "inputs": [
          {
            "name": "assets",
            "type": "uint256",
          },
        ],
        "name": "convertToShares",
        "outputs": [
          {
            "name": "shares",
            "type": "uint256",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
      {
        "inputs": [],
        "name": "decimals",
        "outputs": [
          {
            "type": "uint8",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
      {
        "inputs": [
          {
            "name": "assets",
            "type": "uint256",
          },
          {
            "name": "receiver",
            "type": "address",
          },
        ],
        "name": "deposit",
        "outputs": [
          {
            "name": "shares",
            "type": "uint256",
          },
        ],
        "stateMutability": "nonpayable",
        "type": "function",
      },
      {
        "inputs": [
          {
            "name": "caller",
            "type": "address",
          },
        ],
        "name": "maxDeposit",
        "outputs": [
          {
            "name": "maxAssets",
            "type": "uint256",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
      {
        "inputs": [
          {
            "name": "caller",
            "type": "address",
          },
        ],
        "name": "maxMint",
        "outputs": [
          {
            "name": "maxShares",
            "type": "uint256",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
      {
        "inputs": [
          {
            "name": "owner",
            "type": "address",
          },
        ],
        "name": "maxRedeem",
        "outputs": [
          {
            "name": "maxShares",
            "type": "uint256",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
      {
        "inputs": [
          {
            "name": "owner",
            "type": "address",
          },
        ],
        "name": "maxWithdraw",
        "outputs": [
          {
            "name": "maxAssets",
            "type": "uint256",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
      {
        "inputs": [
          {
            "name": "shares",
            "type": "uint256",
          },
          {
            "name": "receiver",
            "type": "address",
          },
        ],
        "name": "mint",
        "outputs": [
          {
            "name": "assets",
            "type": "uint256",
          },
        ],
        "stateMutability": "nonpayable",
        "type": "function",
      },
      {
        "inputs": [],
        "name": "name",
        "outputs": [
          {
            "type": "string",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
      {
        "inputs": [
          {
            "name": "assets",
            "type": "uint256",
          },
        ],
        "name": "previewDeposit",
        "outputs": [
          {
            "name": "shares",
            "type": "uint256",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
      {
        "inputs": [
          {
            "name": "shares",
            "type": "uint256",
          },
        ],
        "name": "previewMint",
        "outputs": [
          {
            "name": "assets",
            "type": "uint256",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
      {
        "inputs": [
          {
            "name": "shares",
            "type": "uint256",
          },
        ],
        "name": "previewRedeem",
        "outputs": [
          {
            "name": "assets",
            "type": "uint256",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
      {
        "inputs": [
          {
            "name": "assets",
            "type": "uint256",
          },
        ],
        "name": "previewWithdraw",
        "outputs": [
          {
            "name": "shares",
            "type": "uint256",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
      {
        "inputs": [
          {
            "name": "shares",
            "type": "uint256",
          },
          {
            "name": "receiver",
            "type": "address",
          },
          {
            "name": "owner",
            "type": "address",
          },
        ],
        "name": "redeem",
        "outputs": [
          {
            "name": "assets",
            "type": "uint256",
          },
        ],
        "stateMutability": "nonpayable",
        "type": "function",
      },
      {
        "inputs": [],
        "name": "symbol",
        "outputs": [
          {
            "type": "string",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
      {
        "inputs": [],
        "name": "totalAssets",
        "outputs": [
          {
            "name": "totalManagedAssets",
            "type": "uint256",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
      {
        "inputs": [],
        "name": "totalSupply",
        "outputs": [
          {
            "type": "uint256",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
      {
        "inputs": [
          {
            "name": "to",
            "type": "address",
          },
          {
            "name": "amount",
            "type": "uint256",
          },
        ],
        "name": "transfer",
        "outputs": [
          {
            "type": "bool",
          },
        ],
        "stateMutability": "nonpayable",
        "type": "function",
      },
      {
        "inputs": [
          {
            "name": "from",
            "type": "address",
          },
          {
            "name": "to",
            "type": "address",
          },
          {
            "name": "amount",
            "type": "uint256",
          },
        ],
        "name": "transferFrom",
        "outputs": [
          {
            "type": "bool",
          },
        ],
        "stateMutability": "nonpayable",
        "type": "function",
      },
      {
        "inputs": [
          {
            "name": "assets",
            "type": "uint256",
          },
          {
            "name": "receiver",
            "type": "address",
          },
          {
            "name": "owner",
            "type": "address",
          },
        ],
        "name": "withdraw",
        "outputs": [
          {
            "name": "shares",
            "type": "uint256",
          },
        ],
        "stateMutability": "nonpayable",
        "type": "function",
      },
    ]
  `)
})

test('erc5267', () => {
  expect(Abis.erc5267).toMatchInlineSnapshot(`
    [
      {
        "inputs": [],
        "name": "eip712Domain",
        "outputs": [
          {
            "name": "fields",
            "type": "bytes1",
          },
          {
            "name": "name",
            "type": "string",
          },
          {
            "name": "version",
            "type": "string",
          },
          {
            "name": "chainId",
            "type": "uint256",
          },
          {
            "name": "verifyingContract",
            "type": "address",
          },
          {
            "name": "salt",
            "type": "bytes32",
          },
          {
            "name": "extensions",
            "type": "uint256[]",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
    ]
  `)
})

test('multicall3', () => {
  expect(Abis.multicall3).toMatchInlineSnapshot(`
    [
      {
        "inputs": [
          {
            "components": [
              {
                "name": "target",
                "type": "address",
              },
              {
                "name": "allowFailure",
                "type": "bool",
              },
              {
                "name": "callData",
                "type": "bytes",
              },
            ],
            "name": "calls",
            "type": "tuple[]",
          },
        ],
        "name": "aggregate3",
        "outputs": [
          {
            "components": [
              {
                "name": "success",
                "type": "bool",
              },
              {
                "name": "returnData",
                "type": "bytes",
              },
            ],
            "name": "returnData",
            "type": "tuple[]",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
      {
        "inputs": [
          {
            "name": "addr",
            "type": "address",
          },
        ],
        "name": "getEthBalance",
        "outputs": [
          {
            "name": "balance",
            "type": "uint256",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
      {
        "inputs": [],
        "name": "getCurrentBlockTimestamp",
        "outputs": [
          {
            "internalType": "uint256",
            "name": "timestamp",
            "type": "uint256",
          },
        ],
        "stateMutability": "view",
        "type": "function",
      },
    ]
  `)
})
