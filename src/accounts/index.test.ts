import { expect, test } from 'vitest'

import * as utils from './index.js'

test('exports utils', () => {
  expect(Object.keys(utils)).toMatchInlineSnapshot(`
    [
      "HDKey",
      "createNonceManager",
      "nonceManager",
      "signatureToHex",
      "serializeSignature",
      "generateMnemonic",
      "generatePrivateKey",
      "hdKeyToAccount",
      "mnemonicToAccount",
      "privateKeyToAccount",
      "privateKeyToLeanSphincsAccount",
      "toAccount",
      "parseAccount",
      "privateKeyToAddress",
      "InvalidPublicKeyError",
      "publicKeyToAddress",
      "setSignEntropy",
      "sign",
      "signAuthorization",
      "signMessage",
      "signTransaction",
      "signTypedData",
      "czech",
      "english",
      "french",
      "italian",
      "japanese",
      "korean",
      "portuguese",
      "simplifiedChinese",
      "spanish",
      "traditionalChinese",
    ]
  `)
})
