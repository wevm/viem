import { expect, test } from 'vitest'
import { normalizeSignature } from './normalizeSignature.js'

test('foo()', () => {
  expect(normalizeSignature('foo()')).toBe('foo()')
})

test('bar(uint foo)', () => {
  expect(normalizeSignature('bar(uint foo)')).toBe('bar(uint256)')
})

test('processAccount(uint256 , address )', () => {
  expect(normalizeSignature('processAccount(uint256 , address )')).toBe(
    'processAccount(uint256,address)',
  )
})

test('function bar()', () => {
  expect(normalizeSignature('function bar()')).toBe('bar()')
})

test('function bar()', () => {
  expect(normalizeSignature('function  bar( )')).toBe('bar()')
})

test('event Bar()', () => {
  expect(normalizeSignature('event Bar()')).toBe('Bar()')
})

test('error Foo(uint256 a)', () => {
  expect(normalizeSignature('error Foo(uint256 a)')).toBe('Foo(uint256)')
})

test('function bar(uint foo)', () => {
  expect(normalizeSignature('function bar(uint foo)')).toBe('bar(uint256)')
})

test('function bar(uint foo, address baz)', () => {
  expect(normalizeSignature('function bar(uint foo, address baz)')).toBe(
    'bar(uint256,address)',
  )
})

test('event Barry(uint foo)', () => {
  expect(normalizeSignature('event Barry(uint foo)')).toBe('Barry(uint256)')
})

test('Barry(uint indexed foo)', () => {
  expect(normalizeSignature('Barry(uint indexed foo)')).toBe('Barry(uint256)')
})

test('event Barry(uint indexed foo)', () => {
  expect(normalizeSignature('event Barry(uint indexed foo)')).toBe(
    'Barry(uint256)',
  )
})

test('function _compound(uint256 a, uint256 b, uint256 c)', () => {
  expect(
    normalizeSignature('function _compound(uint256 a, uint256 b, uint256 c)'),
  ).toBe('_compound(uint256,uint256,uint256)')
})

test('bar(uint foo, (uint baz))', () => {
  expect(normalizeSignature('bar(uint foo, (uint baz))')).toBe(
    'bar(uint256,(uint256))',
  )
})

test('bar(uint foo, (uint baz, bool x))', () => {
  expect(normalizeSignature('bar(uint foo, (uint baz, bool x))')).toBe(
    'bar(uint256,(uint256,bool))',
  )
})

test('bar(uint foo, (uint baz, bool x) foo)', () => {
  expect(normalizeSignature('bar(uint foo, (uint baz, bool x) foo)')).toBe(
    'bar(uint256,(uint256,bool))',
  )
})

test('bar(uint[] foo, (uint baz, bool x))', () => {
  expect(normalizeSignature('bar(uint[] foo, (uint baz, bool x))')).toBe(
    'bar(uint256[],(uint256,bool))',
  )
})

test('bar(uint[] foo, (uint baz, bool x)[])', () => {
  expect(normalizeSignature('bar(uint[] foo, (uint baz, bool x)[])')).toBe(
    'bar(uint256[],(uint256,bool)[])',
  )
})

test('foo(uint bar)', () => {
  expect(normalizeSignature('foo(uint bar) payable returns (uint)')).toBe(
    'foo(uint256)',
  )
})

test('function submitBlocksWithCallbacks(bool isDataCompressed, bytes calldata data, ((uint16,(uint16,uint16,uint16,bytes)[])[], address[])  calldata config)', () => {
  expect(
    normalizeSignature(
      'function submitBlocksWithCallbacks(bool isDataCompressed, bytes calldata data, ((uint16,(uint16,uint16,uint16,bytes)[])[], address[])  calldata config)',
    ),
  ).toBe(
    'submitBlocksWithCallbacks(bool,bytes,((uint16,(uint16,uint16,uint16,bytes)[])[],address[]))',
  )
})

test('function createEdition(string name, string symbol, uint64 editionSize, uint16 royaltyBPS, address fundsRecipient, address defaultAdmin, (uint104 publicSalePrice, uint32 maxSalePurchasePerAddress, uint64 publicSaleStart, uint64 publicSaleEnd, uint64 presaleStart, uint64 presaleEnd, bytes32 presaleMerkleRoot) saleConfig, string description, string animationURI, string imageURI) returns (address)', () => {
  expect(
    normalizeSignature(
      'function createEdition(string name, string symbol, uint64 editionSize, uint16 royaltyBPS, address fundsRecipient, address defaultAdmin, (uint104 publicSalePrice, uint32 maxSalePurchasePerAddress, uint64 publicSaleStart, uint64 publicSaleEnd, uint64 presaleStart, uint64 presaleEnd, bytes32 presaleMerkleRoot) saleConfig, string description, string animationURI, string imageURI) returns (address)',
    ),
  ).toBe(
    'createEdition(string,string,uint64,uint16,address,address,(uint104,uint32,uint64,uint64,uint64,uint64,bytes32),string,string,string)',
  )
})

test('trim spaces', () => {
  expect(
    normalizeSignature(
      'function  createEdition(string  name,string symbol,   uint64 editionSize  , uint16   royaltyBPS,     address     fundsRecipient,   address    defaultAdmin, ( uint104   publicSalePrice  ,   uint32 maxSalePurchasePerAddress, uint64 publicSaleStart,   uint64 publicSaleEnd, uint64 presaleStart, uint64 presaleEnd, bytes32 presaleMerkleRoot) saleConfig , string description, string animationURI, string imageURI ) returns (address)',
    ),
  ).toBe(
    'createEdition(string,string,uint64,uint16,address,address,(uint104,uint32,uint64,uint64,uint64,uint64,bytes32),string,string,string)',
  )
})

test('leading space after opening parenthesis', () => {
  expect(normalizeSignature('function foo( uint256 a )')).toBe('foo(uint256)')
  expect(normalizeSignature('foo( uint256 a, address b)')).toBe(
    'foo(uint256,address)',
  )
  expect(
    normalizeSignature(
      'event Transfer( address indexed from, address indexed to, uint256 value)',
    ),
  ).toBe('Transfer(address,address,uint256)')
  expect(normalizeSignature('function foo(( uint256 a, bool b) c)')).toBe(
    'foo((uint256,bool))',
  )
  expect(normalizeSignature('function foo( ( uint256 a, bool b)[] c)')).toBe(
    'foo((uint256,bool)[])',
  )
})

test('expands `uint` and `int` aliases', () => {
  expect(
    normalizeSignature('function transfer(address to, uint amount)'),
  ).toMatchInlineSnapshot(`"transfer(address,uint256)"`)
  expect(
    normalizeSignature('function foo(int a, uint[] b, (uint c, int[2] d)[] e)'),
  ).toMatchInlineSnapshot(`"foo(int256,uint256[],(uint256,int256[2])[])"`)
  expect(
    normalizeSignature('function foo(uint8 a, int128 b, uint256 c)'),
  ).toMatchInlineSnapshot(`"foo(uint8,int128,uint256)"`)
  expect(
    normalizeSignature(
      'event uint(uint indexed int, int[2][] indexed uints, ((uint a, int[] b)[] c) d)',
    ),
  ).toMatchInlineSnapshot(`"uint(uint256,int256[2][],((uint256,int256[])[]))"`)
})

test('drops the `tuple` keyword', () => {
  expect(
    normalizeSignature('function foo(tuple(uint256 a, bool b) c)'),
  ).toMatchInlineSnapshot(`"foo((uint256,bool))"`)
  expect(
    normalizeSignature(
      'function foo(tuple(uint a, tuple(bool b)[] c)[2] d, address e)',
    ),
  ).toMatchInlineSnapshot(`"foo((uint256,(bool)[])[2],address)"`)
  expect(
    normalizeSignature('error Foo(uint256 a, tuple(string b) c)'),
  ).toMatchInlineSnapshot(`"Foo(uint256,(string))"`)
  expect(
    normalizeSignature('event tuple(tuple(address a) indexed b)'),
  ).toMatchInlineSnapshot(`"tuple((address))"`)
})

test('error: invalid signatures', () => {
  expect(() => normalizeSignature('bar')).toThrowErrorMatchingInlineSnapshot(
    `
    [BaseError: Unable to normalize signature.

    Version: viem@x.y.z]
  `,
  )

  expect(() =>
    normalizeSignature('bar(uint foo'),
  ).toThrowErrorMatchingInlineSnapshot(`
    [BaseError: Unable to normalize signature.

    Version: viem@x.y.z]
  `)

  expect(() =>
    normalizeSignature('baruint foo)'),
  ).toThrowErrorMatchingInlineSnapshot(`
    [BaseError: Unable to normalize signature.

    Version: viem@x.y.z]
  `)

  expect(() =>
    normalizeSignature('bar(uint foo, (uint baz)'),
  ).toThrowErrorMatchingInlineSnapshot(`
    [BaseError: Unable to normalize signature.

    Version: viem@x.y.z]
  `)
})

test('normalizes whitespace', () => {
  expect(
    normalizeSignature('function ownerOf(\n  uint256 tokenId\n)'),
  ).toMatchInlineSnapshot('"ownerOf(uint256)"')

  expect(
    normalizeSignature('function\townerOf(uint256 tokenId)'),
  ).toMatchInlineSnapshot('"ownerOf(uint256)"')

  expect(
    normalizeSignature('function transfer(address\tto, uint256\tamount)'),
  ).toMatchInlineSnapshot('"transfer(address,uint256)"')

  expect(
    normalizeSignature('function ownerOf(\r\n  uint256 tokenId\r\n)'),
  ).toMatchInlineSnapshot('"ownerOf(uint256)"')

  expect(
    normalizeSignature(
      'event Transfer(\n  address indexed from,\n  address indexed to,\n  uint256 value\n)',
    ),
  ).toMatchInlineSnapshot('"Transfer(address,address,uint256)"')

  expect(
    normalizeSignature(`
      function execute(
        (address target, (bool x, bytes y)[] inner)[2] calls,
        uint salt
      )
    `),
  ).toMatchInlineSnapshot('"execute((address,(bool,bytes)[])[2],uint256)"')

  expect(
    ['\v', '\f', '\u00a0', '\u2003', '\u2028', '\ufeff'].map((space) =>
      normalizeSignature(
        `event Transfer(address${space}indexed${space}from,${space}uint256${space}value)`,
      ),
    ),
  ).toMatchInlineSnapshot(`
    [
      "Transfer(address,uint256)",
      "Transfer(address,uint256)",
      "Transfer(address,uint256)",
      "Transfer(address,uint256)",
      "Transfer(address,uint256)",
      "Transfer(address,uint256)",
    ]
  `)
})

test('ignores whitespace before the parameter list', () => {
  expect(
    [
      'function transfer (address to, uint256 amount)',
      'function transfer  (address to, uint256 amount)',
      'function transfer\n(address to, uint256 amount)',
      'transfer (address,uint256)',
      'function totalSupply ()',
      'event Transfer (address indexed from, address indexed to, uint256 value)',
      'error Foo (uint256 a)',
    ].map(normalizeSignature),
  ).toMatchInlineSnapshot(`
    [
      "transfer(address,uint256)",
      "transfer(address,uint256)",
      "transfer(address,uint256)",
      "transfer(address,uint256)",
      "totalSupply()",
      "Transfer(address,address,uint256)",
      "Foo(uint256)",
    ]
  `)
})
