import type * as Account from '../core/Account.js'
import type * as Chain from '../core/Chain.js'
import type * as Client from '../core/Client.js'
import type * as Transport from '../core/Transport.js'
import * as accessKey from './actions/accessKey/index.js'
import * as accounts from './actions/accounts/index.js'
import * as amm from './actions/amm/index.js'
import * as channel from './actions/channel/index.js'
import * as dex from './actions/dex/index.js'
import * as earn from './actions/earn.js'
import * as faucet from './actions/faucet/index.js'
import * as fee from './actions/fee/index.js'
import * as nonce from './actions/nonce/index.js'
import * as policy from './actions/policy/index.js'
import * as propAmmActions from './actions/propAmm.js'
import * as receivePolicy from './actions/receivePolicy/index.js'
import * as token from './actions/token/index.js'
import * as validator from './actions/validator/index.js'
import * as virtualAddress from './actions/virtualAddress/index.js'
import * as wallet from './actions/wallet/index.js'
import * as zone from './actions/zone/index.js'

/**
 * Bag of Tempo actions bound to a {@link Client.Client}. Pass to
 * `Client.create`'s `.extend`.
 *
 * @example
 * ```ts
 * import { Client, http, tempoActions } from 'viem/tempo'
 *
 * const client = Client.create({
 *   transport: http(),
 * }).extend(tempoActions())
 * const metadata = await client.token.getMetadata({
 *   token: '0x20c0000000000000000000000000000000000001',
 * })
 * ```
 */
export function tempoActions() {
  return <
    chain extends Chain.Chain | undefined,
    account extends Account.Account | undefined,
  >(
    client: Client.Client<chain, account, Transport.Transport>,
  ): Decorator<chain, account> => ({
    accessKey: {
      authorize: (options) => accessKey.authorize(client, options),
      authorizeSync: (options) => accessKey.authorizeSync(client, options),
      burnWitness: (options) => accessKey.burnWitness(client, options),
      burnWitnessSync: (options) => accessKey.burnWitnessSync(client, options),
      getMetadata: (options) => accessKey.getMetadata(client, options),
      getRemainingLimit: (options) =>
        accessKey.getRemainingLimit(client, options),
      isWitnessBurned: (options) => accessKey.isWitnessBurned(client, options),
      revoke: (options) => accessKey.revoke(client, options),
      revokeSync: (options) => accessKey.revokeSync(client, options),
      saveAuthorization: (options) =>
        accessKey.saveAuthorization(client, options),
      signAuthorization: ((options: accessKey.signAuthorization.Options) =>
        accessKey.signAuthorization(
          client,
          options as accessKey.signAuthorization.CoordinatedOptions,
        )) as Decorator<chain, account>['accessKey']['signAuthorization'],
      prepareAuthorization: (options) =>
        accessKey.prepareAuthorization(client, options),
      updateLimit: (options) => accessKey.updateLimit(client, options),
      updateLimitSync: (options) => accessKey.updateLimitSync(client, options),
      verifyHash: (options) => accessKey.verifyHash(client, options),
      watchWitness: (options) => accessKey.watchWitness(client, options),
      watchWitnessBurned: (options) =>
        accessKey.watchWitnessBurned(client, options),
    },
    accounts: {
      deriveAccount: (options) => accounts.deriveAccount(client, options),
      getConfig: (options) => accounts.getConfig(client, options),
      getConfigCommitment: (options) =>
        accounts.getConfigCommitment(client, options),
      getOperation: (options) => accounts.getOperation(client, options),
      updateConfig: (options) => accounts.updateConfig(client, options),
      updateConfigSync: (options) => accounts.updateConfigSync(client, options),
      upgrade: (options) => accounts.upgrade(client, options),
      upgradeSync: (options) => accounts.upgradeSync(client, options),
      verifyHash: (options) => accounts.verifyHash(client, options),
    },
    amm: {
      burn: (options) => amm.burn(client, options),
      burnSync: (options) => amm.burnSync(client, options),
      getLiquidityBalance: (options) =>
        amm.getLiquidityBalance(client, options),
      getPool: (options) => amm.getPool(client, options),
      mint: (options) => amm.mint(client, options),
      mintSync: (options) => amm.mintSync(client, options),
      rebalanceSwap: (options) => amm.rebalanceSwap(client, options),
      rebalanceSwapSync: (options) => amm.rebalanceSwapSync(client, options),
      watchBurn: (options) => amm.watchBurn(client, options),
      watchMint: (options) => amm.watchMint(client, options),
      watchRebalanceSwap: (options) => amm.watchRebalanceSwap(client, options),
    },
    channel: {
      close: (options) => channel.close(client, options),
      closeSync: (options) => channel.closeSync(client, options),
      getOpenSalt: (options) => channel.getOpenSalt(client, options),
      getStates: (options) => channel.getStates(client, options),
      open: (options) => channel.open(client, options),
      openSync: (options) => channel.openSync(client, options),
      requestClose: (options) => channel.requestClose(client, options),
      requestCloseSync: (options) => channel.requestCloseSync(client, options),
      settle: (options) => channel.settle(client, options),
      settleSync: (options) => channel.settleSync(client, options),
      signVoucher: (options) => channel.signVoucher(client, options),
      topUp: (options) => channel.topUp(client, options),
      topUpSync: (options) => channel.topUpSync(client, options),
      verifyVoucher: (options) => channel.verifyVoucher(client, options),
      withdraw: (options) => channel.withdraw(client, options),
      withdrawSync: (options) => channel.withdrawSync(client, options),
    },
    dex: {
      buy: (options) => dex.buy(client, options),
      buySync: (options) => dex.buySync(client, options),
      cancel: (options) => dex.cancel(client, options),
      cancelStale: (options) => dex.cancelStale(client, options),
      cancelStaleSync: (options) => dex.cancelStaleSync(client, options),
      cancelSync: (options) => dex.cancelSync(client, options),
      createPair: (options) => dex.createPair(client, options),
      createPairSync: (options) => dex.createPairSync(client, options),
      getBalance: (options) => dex.getBalance(client, options),
      getBuyQuote: (options) => dex.getBuyQuote(client, options),
      getOrder: (options) => dex.getOrder(client, options),
      getOrderbook: (options) => dex.getOrderbook(client, options),
      getSellQuote: (options) => dex.getSellQuote(client, options),
      getTickLevel: (options) => dex.getTickLevel(client, options),
      place: (options) => dex.place(client, options),
      placeFlip: (options) => dex.placeFlip(client, options),
      placeFlipSync: (options) => dex.placeFlipSync(client, options),
      placeSync: (options) => dex.placeSync(client, options),
      sell: (options) => dex.sell(client, options),
      sellSync: (options) => dex.sellSync(client, options),
      watchFlipOrderPlaced: (options) =>
        dex.watchFlipOrderPlaced(client, options),
      watchOrderCancelled: (options) =>
        dex.watchOrderCancelled(client, options),
      watchOrderFilled: (options) => dex.watchOrderFilled(client, options),
      watchOrderPlaced: (options) => dex.watchOrderPlaced(client, options),
      withdraw: (options) => dex.withdraw(client, options),
      withdrawSync: (options) => dex.withdrawSync(client, options),
    },
    earn: {
      bindEngine: Object.assign(
        (options: earn.bindEngine.Parameters) =>
          earn.bindEngine(client, options),
        {
          call: earn.bindEngine.call,
          extractEvent: earn.bindEngine.extractEvent,
        },
      ),
      bindEngineSync: (options) => earn.bindEngineSync(client, options),
      configureExitSafePolicy: (options) =>
        earn.configureExitSafePolicy(client, options),
      createErc4626Engine: Object.assign(
        (options: earn.createErc4626Engine.Parameters) =>
          earn.createErc4626Engine(client, options),
        {
          call: earn.createErc4626Engine.call,
          extractEvent: earn.createErc4626Engine.extractEvent,
          predict: (args: earn.createErc4626Engine.Args) =>
            earn.createErc4626Engine.predict(client, args),
        },
      ),
      createErc4626EngineSync: (options) =>
        earn.createErc4626EngineSync(client, options),
      createStack: Object.assign(
        (options: earn.createStack.Parameters) =>
          earn.createStack(client, options),
        {
          call: earn.createStack.call,
          extractEvent: earn.createStack.extractEvent,
          predict: (args: earn.createStack.Args) =>
            earn.createStack.predict(client, args),
        },
      ),
      createStackSync: (options) => earn.createStackSync(client, options),
      deposit: Object.assign(
        (options: earn.deposit.Options) => earn.deposit(client, options),
        {
          call: (args: earn.deposit.call.Args) =>
            earn.deposit.call(client, args),
          calls: earn.deposit.calls,
          estimateGas: (options: earn.deposit.Options) =>
            earn.deposit.estimateGas(client, options),
          extractEvent: earn.deposit.extractEvent,
          simulate: (options: earn.deposit.Options) =>
            earn.deposit.simulate(client, options),
        },
      ),
      depositShares: Object.assign(
        (options: earn.depositShares.Options) =>
          earn.depositShares(client, options),
        {
          call: (args: earn.depositShares.call.Args) =>
            earn.depositShares.call(client, args),
          calls: earn.depositShares.calls,
          estimateGas: (options: earn.depositShares.Options) =>
            earn.depositShares.estimateGas(client, options),
          extractEvent: earn.depositShares.extractEvent,
          simulate: (options: earn.depositShares.Options) =>
            earn.depositShares.simulate(client, options),
        },
      ),
      depositSharesSync: (options) => earn.depositSharesSync(client, options),
      depositSync: (options) => earn.depositSync(client, options),
      deployErc4626StackSync: (options) =>
        earn.deployErc4626StackSync(client, options),
      getFeeState: (options) => earn.getFeeState(client, options),
      getPosition: (options) => earn.getPosition(client, options),
      getRedeemQuote: Object.assign(
        (options: earn.getRedeemQuote.Options) =>
          earn.getRedeemQuote(client, options),
        { call: earn.getRedeemQuote.call },
      ),
      getVault: Object.assign(
        (options: earn.getVault.Options) => earn.getVault(client, options),
        { calls: earn.getVault.calls },
      ),
      getWithdrawQuote: Object.assign(
        (options: earn.getWithdrawQuote.Options) =>
          earn.getWithdrawQuote(client, options),
        { call: earn.getWithdrawQuote.call },
      ),
      privateDeposit: Object.assign(
        (options: earn.privateDeposit.Options<account>) =>
          earn.privateDeposit(client, options),
        {
          calls: earn.privateDeposit.calls,
          prepare: (options: earn.privateDeposit.prepare.Options) =>
            earn.privateDeposit.prepare(client, options),
        },
      ),
      privateDepositSync: (options) => earn.privateDepositSync(client, options),
      privateRedeem: Object.assign(
        (options: earn.privateRedeem.Options<account>) =>
          earn.privateRedeem(client, options),
        {
          calls: earn.privateRedeem.calls,
          prepare: (options: earn.privateRedeem.prepare.Options) =>
            earn.privateRedeem.prepare(client, options),
        },
      ),
      privateRedeemSync: (options) => earn.privateRedeemSync(client, options),
      redeem: Object.assign(
        (options: earn.redeem.Options) => earn.redeem(client, options),
        {
          call: (args: earn.redeem.call.Args) => earn.redeem.call(client, args),
          calls: earn.redeem.calls,
          estimateGas: (options: earn.redeem.Options) =>
            earn.redeem.estimateGas(client, options),
          extractEvent: earn.redeem.extractEvent,
          simulate: (options: earn.redeem.Options) =>
            earn.redeem.simulate(client, options),
        },
      ),
      redeemSync: (options) => earn.redeemSync(client, options),
      validateExitSafePolicy: (options) =>
        earn.validateExitSafePolicy(client, options),
      waitForPrivateDeposit: (options) =>
        earn.waitForPrivateDeposit(client, options),
      waitForPrivateRedeem: (options) =>
        earn.waitForPrivateRedeem(client, options),
      withdrawExact: Object.assign(
        (options: earn.withdrawExact.Options) =>
          earn.withdrawExact(client, options),
        {
          call: (args: earn.withdrawExact.call.Args) =>
            earn.withdrawExact.call(client, args),
          calls: earn.withdrawExact.calls,
          estimateGas: (options: earn.withdrawExact.Options) =>
            earn.withdrawExact.estimateGas(client, options),
          extractEvent: earn.withdrawExact.extractEvent,
          simulate: (options: earn.withdrawExact.Options) =>
            earn.withdrawExact.simulate(client, options),
        },
      ),
      withdrawExactSync: (options) => earn.withdrawExactSync(client, options),
    },
    faucet: {
      fund: (options) => faucet.fund(client, options),
      fundSync: (options) => faucet.fundSync(client, options),
    },
    fee: {
      getUserToken: (options) => fee.getUserToken(client, options),
      getValidatorToken: (options) => fee.getValidatorToken(client, options),
      setUserToken: (options) => fee.setUserToken(client, options),
      setUserTokenSync: (options) => fee.setUserTokenSync(client, options),
      setValidatorToken: (options) => fee.setValidatorToken(client, options),
      setValidatorTokenSync: (options) =>
        fee.setValidatorTokenSync(client, options),
      validateToken: (options) => fee.validateToken(client, options),
      watchSetUserToken: (options) => fee.watchSetUserToken(client, options),
      watchSetValidatorToken: (options) =>
        fee.watchSetValidatorToken(client, options),
    },
    nonce: {
      get: (options) => nonce.get(client, options),
      watchIncremented: (options) => nonce.watchIncremented(client, options),
    },
    policy: {
      create: (options) => policy.create(client, options),
      createSync: (options) => policy.createSync(client, options),
      getData: (options) => policy.getData(client, options),
      isAuthorized: (options) => policy.isAuthorized(client, options),
      modifyBlacklist: (options) => policy.modifyBlacklist(client, options),
      modifyBlacklistSync: (options) =>
        policy.modifyBlacklistSync(client, options),
      modifyWhitelist: (options) => policy.modifyWhitelist(client, options),
      modifyWhitelistSync: (options) =>
        policy.modifyWhitelistSync(client, options),
      setAdmin: (options) => policy.setAdmin(client, options),
      setAdminSync: (options) => policy.setAdminSync(client, options),
      watchAdminUpdated: (options) => policy.watchAdminUpdated(client, options),
      watchBlacklistUpdated: (options) =>
        policy.watchBlacklistUpdated(client, options),
      watchCreate: (options) => policy.watchCreate(client, options),
      watchWhitelistUpdated: (options) =>
        policy.watchWhitelistUpdated(client, options),
    },
    propAmm: {
      baseToken: (options) => propAmmActions.baseToken(client, options),
      quoteToken: (options) => propAmmActions.quoteToken(client, options),
      paused: (options) => propAmmActions.paused(client, options),
      takerAllowed: (options) => propAmmActions.takerAllowed(client, options),
      recipientAllowed: (options) =>
        propAmmActions.recipientAllowed(client, options),
      resolveRecipient: (options) =>
        propAmmActions.resolveRecipient(client, options),
      getSwapQuote: (options) => propAmmActions.getSwapQuote(client, options),
      swap: (options) => propAmmActions.swap(client, options),
      swapSync: (options) => propAmmActions.swapSync(client, options),
    },
    receivePolicy: {
      burn: (options) => receivePolicy.burn(client, options),
      burnSync: (options) => receivePolicy.burnSync(client, options),
      claim: (options) => receivePolicy.claim(client, options),
      claimSync: (options) => receivePolicy.claimSync(client, options),
      get: (options) => receivePolicy.get(client, options),
      getBlockedBalance: (options) =>
        receivePolicy.getBlockedBalance(client, options),
      set: (options) => receivePolicy.set(client, options),
      setSync: (options) => receivePolicy.setSync(client, options),
      validate: (options) => receivePolicy.validate(client, options),
      watchBlocked: (options) => receivePolicy.watchBlocked(client, options),
      watchBurned: (options) => receivePolicy.watchBurned(client, options),
      watchClaimed: (options) => receivePolicy.watchClaimed(client, options),
      watchUpdated: (options) => receivePolicy.watchUpdated(client, options),
    },
    token: {
      approve: (options) => token.approve(client, options),
      approveSync: (options) => token.approveSync(client, options),
      burn: (options) => token.burn(client, options),
      burnBlocked: (options) => token.burnBlocked(client, options),
      burnBlockedSync: (options) => token.burnBlockedSync(client, options),
      burnSync: (options) => token.burnSync(client, options),
      changeTransferPolicy: (options) =>
        token.changeTransferPolicy(client, options),
      changeTransferPolicySync: (options) =>
        token.changeTransferPolicySync(client, options),
      create: (options) => token.create(client, options),
      createSync: (options) => token.createSync(client, options),
      getAllowance: (options) => token.getAllowance(client, options),
      getBalance: (options) => token.getBalance(client, options),
      getMetadata: (options) => token.getMetadata(client, options),
      getRoleAdmin: (options) => token.getRoleAdmin(client, options),
      getTotalSupply: (options) => token.getTotalSupply(client, options),
      grantRoles: (options) => token.grantRoles(client, options),
      grantRolesSync: (options) => token.grantRolesSync(client, options),
      hasRole: (options) => token.hasRole(client, options),
      mint: (options) => token.mint(client, options),
      mintSync: (options) => token.mintSync(client, options),
      pause: (options) => token.pause(client, options),
      pauseSync: (options) => token.pauseSync(client, options),
      prepareUpdateQuoteToken: (options) =>
        token.prepareUpdateQuoteToken(client, options),
      prepareUpdateQuoteTokenSync: (options) =>
        token.prepareUpdateQuoteTokenSync(client, options),
      renounceRoles: (options) => token.renounceRoles(client, options),
      renounceRolesSync: (options) => token.renounceRolesSync(client, options),
      revokeRoles: (options) => token.revokeRoles(client, options),
      revokeRolesSync: (options) => token.revokeRolesSync(client, options),
      setRoleAdmin: (options) => token.setRoleAdmin(client, options),
      setRoleAdminSync: (options) => token.setRoleAdminSync(client, options),
      setSupplyCap: (options) => token.setSupplyCap(client, options),
      setSupplyCapSync: (options) => token.setSupplyCapSync(client, options),
      transfer: (options) => token.transfer(client, options),
      transferSync: (options) => token.transferSync(client, options),
      unpause: (options) => token.unpause(client, options),
      unpauseSync: (options) => token.unpauseSync(client, options),
      updateQuoteToken: (options) => token.updateQuoteToken(client, options),
      updateQuoteTokenSync: (options) =>
        token.updateQuoteTokenSync(client, options),
      watchAdminRole: (options) => token.watchAdminRole(client, options),
      watchApprove: (options) => token.watchApprove(client, options),
      watchBurn: (options) => token.watchBurn(client, options),
      watchCreate: (options) => token.watchCreate(client, options),
      watchMint: (options) => token.watchMint(client, options),
      watchRole: (options) => token.watchRole(client, options),
      watchTransfer: (options) => token.watchTransfer(client, options),
      watchUpdateQuoteToken: (options) =>
        token.watchUpdateQuoteToken(client, options),
    },
    validator: {
      add: (options) => validator.add(client, options),
      addSync: (options) => validator.addSync(client, options),
      changeOwner: (options) => validator.changeOwner(client, options),
      changeOwnerSync: (options) => validator.changeOwnerSync(client, options),
      changeStatus: (options) => validator.changeStatus(client, options),
      changeStatusSync: (options) =>
        validator.changeStatusSync(client, options),
      get: (options) => validator.get(client, options),
      getByIndex: (options) => validator.getByIndex(client, options),
      getCount: (options) => validator.getCount(client, options),
      getNextFullDkgCeremony: (options) =>
        validator.getNextFullDkgCeremony(client, options),
      getOwner: (options) => validator.getOwner(client, options),
      list: (options) => validator.list(client, options),
      setNextFullDkgCeremony: (options) =>
        validator.setNextFullDkgCeremony(client, options),
      setNextFullDkgCeremonySync: (options) =>
        validator.setNextFullDkgCeremonySync(client, options),
      update: (options) => validator.update(client, options),
      updateSync: (options) => validator.updateSync(client, options),
    },
    virtualAddress: {
      getMasterAddress: (options) =>
        virtualAddress.getMasterAddress(client, options),
      registerMaster: (options) =>
        virtualAddress.registerMaster(client, options),
      registerMasterSync: (options) =>
        virtualAddress.registerMasterSync(client, options),
      resolve: (options) => virtualAddress.resolve(client, options),
    },
    wallet: {
      deposit: (options) => wallet.deposit(client, options),
      swap: (options) => wallet.swap(client, options),
      transfer: (options) => wallet.transfer(client, options),
    },
    zone: {
      deposit: (options) => zone.deposit(client, options),
      depositSync: (options) => zone.depositSync(client, options),
      encryptedDeposit: (options) => zone.encryptedDeposit(client, options),
      encryptedDepositSync: (options) =>
        zone.encryptedDepositSync(client, options),
      getAuthorizationTokenInfo: (options) =>
        zone.getAuthorizationTokenInfo(client, options),
      getPortalInfo: (options) => zone.getPortalInfo(client, options),
      getEncryptionKey: (options) => zone.getEncryptionKey(client, options),
      getWithdrawalFee: (options) => zone.getWithdrawalFee(client, options),
      getZoneInfo: (options) => zone.getZoneInfo(client, options),
      requestVerifiableWithdrawal: (options) =>
        zone.requestVerifiableWithdrawal(client, options),
      requestVerifiableWithdrawalSync: (options) =>
        zone.requestVerifiableWithdrawalSync(client, options),
      requestWithdrawal: (options) => zone.requestWithdrawal(client, options),
      requestWithdrawalSync: (options) =>
        zone.requestWithdrawalSync(client, options),
      signAuthorizationToken: (options) =>
        zone.signAuthorizationToken(client, options),
      waitForTempoBlock: (options) => zone.waitForTempoBlock(client, options),
    },
  })
}

export type Decorator<
  chain extends Chain.Chain | undefined = Chain.Chain | undefined,
  account extends Account.Account | undefined = Account.Account | undefined,
> = {
  accessKey: {
    /**
     * Authorizes an access key by signing a key authorization and sending a
     * transaction.
     *
     * @example
     * ```ts
     * import { P256 } from 'viem/utils'
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const account = Account.fromSecp256k1('0x…')
     * const client = Client.create({
     *   account,
     *   transport: http(),
     * })
     *
     * const accessKey = Account.fromP256(P256.randomPrivateKey(), {
     *   access: account,
     * })
     *
     * const hash = await client.accessKey.authorize({
     *   accessKey,
     *   expiry: Math.floor((Date.now() + 30_000) / 1000),
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    authorize: (
      options: accessKey.authorize.Options,
    ) => Promise<accessKey.authorize.ReturnType>
    /**
     * Authorizes an access key and waits for the transaction receipt.
     *
     * @example
     * ```ts
     * import { P256 } from 'viem/utils'
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const account = Account.fromSecp256k1('0x…')
     * const client = Client.create({
     *   account,
     *   transport: http(),
     * })
     *
     * const accessKey = Account.fromP256(P256.randomPrivateKey(), {
     *   access: account,
     * })
     *
     * const { receipt, ...event } = await client.accessKey.authorizeSync({
     *   accessKey,
     *   expiry: Math.floor((Date.now() + 30_000) / 1000),
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    authorizeSync: (
      options: accessKey.authorizeSync.Options,
    ) => Promise<accessKey.authorizeSync.ReturnType>
    /**
     * Burns a key-authorization witness, invalidating any authorization bound
     * to it before it is submitted onchain.
     *
     * Once burned, an `authorizeKey` call carrying the same `witness` will
     * revert. This lets applications issue a signed authorization offchain
     * while retaining the ability to revoke it.
     *
     * [TIP-1053](https://tips.sh/1053)
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.accessKey.burnWitness({
     *   witness: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    burnWitness: (
      options: accessKey.burnWitness.Options,
    ) => Promise<accessKey.burnWitness.ReturnType>
    /**
     * Burns a key-authorization witness, and waits for the transaction to be
     * confirmed.
     *
     * [TIP-1053](https://tips.sh/1053)
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { witness } = await client.accessKey.burnWitnessSync({
     *   witness: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    burnWitnessSync: (
      options: accessKey.burnWitnessSync.Options,
    ) => Promise<accessKey.burnWitnessSync.ReturnType>
    /**
     * Gets the metadata for an access key.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const metadata = await client.accessKey.getMetadata({
     *   accessKey: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The access key metadata.
     */
    getMetadata: (
      options: accessKey.getMetadata.Options,
    ) => Promise<accessKey.getMetadata.ReturnType>
    /**
     * Gets the remaining spending limit for a key-token pair.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const { remaining, periodEnd } = await client.accessKey.getRemainingLimit({
     *   account: '0x…',
     *   accessKey: '0x…',
     *   token: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The remaining spending amount and period end timestamp.
     */
    getRemainingLimit: (
      options: accessKey.getRemainingLimit.Options,
    ) => Promise<accessKey.getRemainingLimit.ReturnType>
    /**
     * Checks whether a key-authorization witness has been burned for an
     * account.
     *
     * [TIP-1053](https://tips.sh/1053)
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const isBurned = await client.accessKey.isWitnessBurned({
     *   account: '0x…',
     *   witness: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns Whether the witness has been burned.
     */
    isWitnessBurned: (
      options: accessKey.isWitnessBurned.Options,
    ) => Promise<accessKey.isWitnessBurned.ReturnType>
    /**
     * Revokes an authorized access key.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.accessKey.revoke({
     *   accessKey: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    revoke: (
      options: accessKey.revoke.Options,
    ) => Promise<accessKey.revoke.ReturnType>
    /**
     * Revokes an authorized access key, and waits for the transaction to be
     * confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { publicKey } = await client.accessKey.revokeSync({
     *   accessKey: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    revokeSync: (
      options: accessKey.revokeSync.Options,
    ) => Promise<accessKey.revokeSync.ReturnType>
    /**
     * Saves a signed key authorization to a relay with key authorization storage.
     *
     * The relay attaches the authorization to the access key's next transaction
     * until the key is active onchain. Requires a relay running the
     * `Relay.keyAuthorization` plugin.
     *
     * @example
     * ```ts
     * import { Client, http, withRelay } from 'viem/tempo'
     *
     * const client = Client.create({
     *   transport: withRelay(http(), http('https://relay.example.com'), {
     *     keyAuthorization: true,
     *   }),
     * })
     *
     * await client.accessKey.saveAuthorization({ keyAuthorization })
     * ```
     *
     * @param options - Options.
     */
    saveAuthorization: (
      options: accessKey.saveAuthorization.Options,
    ) => Promise<accessKey.saveAuthorization.ReturnType>
    /**
     * Signs a key authorization for an access key.
     *
     * The signed authorization can be attached to a transaction via the
     * `keyAuthorization` field to authorize the key onchain.
     *
     * @example
     * ```ts
     * import { P256 } from 'viem/utils'
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const account = Account.fromSecp256k1('0x…')
     * const client = Client.create({
     *   account,
     *   transport: http(),
     * })
     *
     * const accessKey = Account.fromP256(P256.randomPrivateKey(), {
     *   access: account,
     * })
     *
     * const keyAuthorization = await client.accessKey.signAuthorization({
     *   accessKey,
     *   expiry: Math.floor((Date.now() + 30_000) / 1000),
     * })
     * ```
     *
     * @param options - Options.
     * @returns The signed key authorization.
     */
    signAuthorization: {
      (
        options: accessKey.signAuthorization.CoordinatedOptions,
      ): Promise<accessKey.signAuthorization.CoordinatedReturnType>
      (
        options: accessKey.signAuthorization.LocalOptions<account>,
      ): Promise<accessKey.signAuthorization.ReturnType>
    }
    /** Prepares a key authorization for local or configurable account signing. */
    prepareAuthorization: (
      options: accessKey.prepareAuthorization.Options<account>,
    ) => Promise<accessKey.prepareAuthorization.ReturnType>
    /**
     * Updates the spending limit for a specific token on an authorized access
     * key.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.accessKey.updateLimit({
     *   accessKey: '0x…',
     *   token: '0x…',
     *   limit: 1000000000000000000n,
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    updateLimit: (
      options: accessKey.updateLimit.Options,
    ) => Promise<accessKey.updateLimit.ReturnType>
    /**
     * Updates the spending limit for a specific token on an authorized access
     * key, and waits for the transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { limit } = await client.accessKey.updateLimitSync({
     *   accessKey: '0x…',
     *   token: '0x…',
     *   limit: 1000000000000000000n,
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    updateLimitSync: (
      options: accessKey.updateLimitSync.Options,
    ) => Promise<accessKey.updateLimitSync.ReturnType>
    /**
     * Verifies that a keychain signature was produced by an active access key
     * for the expected account.
     *
     * By default (`admin: true`), returns `true` only if the signature was
     * produced by the account's root key. Set `admin: false` to accept any
     * active access key.
     *
     * Returns `false` for account mismatches, unknown, revoked, or expired
     * access keys. [TIP-1049](https://tips.sh/1049)
     *
     * The key of an account with a config commitment (a configurable or
     * upgraded account) passes neither mode, and an inner signature type other
     * than the stored key type returns `false`. Configurable access keys
     * (TIP-1111) revert as an invalid format; verify them with
     * `client.verifyHash` instead.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const valid = await client.accessKey.verifyHash({
     *   account: '0x…',
     *   hash: '0x…',
     *   signature: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns Whether the keychain signature is valid for the account.
     */
    verifyHash: (
      options: accessKey.verifyHash.Options,
    ) => Promise<accessKey.verifyHash.ReturnType>
    /**
     * Watches `KeyAuthorizationWitness` events on the account keychain.
     *
     * Emitted when a key is authorized with a `witness`.
     *
     * [TIP-1053](https://tips.sh/1053)
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const watcher = client.accessKey.watchWitness()
     * watcher.onLogs((logs) => console.log(logs))
     * ```
     *
     * @param options - Options.
     * @returns A watcher handle.
     */
    watchWitness: (
      options?: accessKey.watchWitness.Options,
    ) => accessKey.watchWitness.ReturnType
    /**
     * Watches `KeyAuthorizationWitnessBurned` events on the account keychain.
     *
     * Emitted when a witness is burned.
     *
     * [TIP-1053](https://tips.sh/1053)
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const watcher = client.accessKey.watchWitnessBurned()
     * watcher.onLogs((logs) => console.log(logs))
     * ```
     *
     * @param options - Options.
     * @returns A watcher handle.
     */
    watchWitnessBurned: (
      options?: accessKey.watchWitnessBurned.Options,
    ) => accessKey.watchWitnessBurned.ReturnType
  }
  /** Configurable account configuration and coordinated operations. */
  accounts: {
    /**
     * Derives a configurable account address from an initial config with the
     * configurable account precompile.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const address = await client.accounts.deriveAccount({
     *   owners: [{ owner: '0x…', weight: 1 }],
     *   threshold: 1,
     * })
     * ```
     *
     * @param options - Owners, threshold, and optional salt.
     * @returns The configurable account address.
     */
    deriveAccount: (
      options: accounts.deriveAccount.Options,
    ) => Promise<accounts.deriveAccount.ReturnType>
    getConfig: (
      options: accounts.getConfig.Options,
    ) => Promise<accounts.getConfig.ReturnType>
    getConfigCommitment: (
      options: accounts.getConfigCommitment.Options,
    ) => Promise<accounts.getConfigCommitment.ReturnType>
    getOperation: (
      options: accounts.getOperation.Options,
    ) => Promise<accounts.getOperation.ReturnType>
    updateConfig: (
      options: accounts.updateConfig.Options,
    ) => Promise<accounts.updateConfig.ReturnType>
    updateConfigSync: (
      options: accounts.updateConfigSync.Options,
    ) => Promise<accounts.updateConfigSync.ReturnType>
    /**
     * Upgrades an existing account to a configurable account in place.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.accounts.upgrade({
     *   owners: [{ owner: '0x…', weight: 1 }],
     *   threshold: 1,
     * })
     * ```
     *
     * @param options - Owners, threshold, and transaction options.
     * @returns The transaction hash.
     */
    upgrade: (
      options: accounts.upgrade.Options,
    ) => Promise<accounts.upgrade.ReturnType>
    /**
     * Upgrades an existing account to a configurable account in place and
     * waits for confirmation.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { config } = await client.accounts.upgradeSync({
     *   owners: [{ owner: '0x…', weight: 1 }],
     *   threshold: 1,
     * })
     * ```
     *
     * @param options - Owners, threshold, and transaction options.
     * @returns The installed configuration, its commitment, and the transaction receipt.
     */
    upgradeSync: (
      options: accounts.upgradeSync.Options,
    ) => Promise<accounts.upgradeSync.ReturnType>
    /**
     * Verifies a configurable account signature against the account's
     * current configuration.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const valid = await client.accounts.verifyHash({
     *   account: '0x…',
     *   hash: '0x…',
     *   signature: '0x…',
     * })
     * ```
     *
     * @param options - Account, hash, and signature.
     * @returns Whether the signature is valid for the account.
     */
    verifyHash: (
      options: accounts.verifyHash.Options,
    ) => Promise<accounts.verifyHash.ReturnType>
  }
  amm: {
    /**
     * Removes liquidity from a pool.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.amm.burn({
     *   userToken: '0x20c0000000000000000000000000000000000001',
     *   validatorToken: '0x20c0000000000000000000000000000000000002',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    burn: (options: amm.burn.Options) => Promise<amm.burn.ReturnType>
    /**
     * Removes liquidity from a pool, and waits for the transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { receipt, ...event } = await client.amm.burnSync({
     *   userToken: '0x20c0000000000000000000000000000000000001',
     *   validatorToken: '0x20c0000000000000000000000000000000000002',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    burnSync: (
      options: amm.burnSync.Options,
    ) => Promise<amm.burnSync.ReturnType>
    /**
     * Gets the LP token balance for an account in a specific pool.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const balance = await client.amm.getLiquidityBalance({
     *   poolId: 1n,
     *   address: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The LP token balance.
     */
    getLiquidityBalance: (
      options: amm.getLiquidityBalance.Options,
    ) => Promise<amm.getLiquidityBalance.ReturnType>
    /**
     * Gets the reserves for a liquidity pool.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const pool = await client.amm.getPool({
     *   userToken: '0x20c0000000000000000000000000000000000001',
     *   validatorToken: '0x20c0000000000000000000000000000000000002',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The pool reserves.
     */
    getPool: (options: amm.getPool.Options) => Promise<amm.getPool.ReturnType>
    /**
     * Adds liquidity to a pool.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.amm.mint({
     *   userToken: '0x20c0000000000000000000000000000000000001',
     *   validatorToken: '0x20c0000000000000000000000000000000000002',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    mint: (options: amm.mint.Options) => Promise<amm.mint.ReturnType>
    /**
     * Adds liquidity to a pool, and waits for the transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { receipt, ...event } = await client.amm.mintSync({
     *   userToken: '0x20c0000000000000000000000000000000000001',
     *   validatorToken: '0x20c0000000000000000000000000000000000002',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    mintSync: (
      options: amm.mintSync.Options,
    ) => Promise<amm.mintSync.ReturnType>
    /**
     * Performs a rebalance swap from validator token to user token.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.amm.rebalanceSwap({
     *   userToken: '0x20c0000000000000000000000000000000000001',
     *   validatorToken: '0x20c0000000000000000000000000000000000002',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    rebalanceSwap: (
      options: amm.rebalanceSwap.Options,
    ) => Promise<amm.rebalanceSwap.ReturnType>
    /**
     * Performs a rebalance swap from validator token to user token, and waits for the transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { receipt, ...event } = await client.amm.rebalanceSwapSync({
     *   userToken: '0x20c0000000000000000000000000000000000001',
     *   validatorToken: '0x20c0000000000000000000000000000000000002',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    rebalanceSwapSync: (
      options: amm.rebalanceSwapSync.Options,
    ) => Promise<amm.rebalanceSwapSync.ReturnType>
    /**
     * Watches `Burn` events on the fee AMM.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const watcher = client.amm.watchBurn()
     * watcher.onLogs((logs) => console.log(logs))
     * ```
     *
     * @param options - Options.
     * @returns A watcher handle.
     */
    watchBurn: (options?: amm.watchBurn.Options) => amm.watchBurn.ReturnType
    /**
     * Watches `Mint` events on the fee AMM.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const watcher = client.amm.watchMint()
     * watcher.onLogs((logs) => console.log(logs))
     * ```
     *
     * @param options - Options.
     * @returns A watcher handle.
     */
    watchMint: (options?: amm.watchMint.Options) => amm.watchMint.ReturnType
    /**
     * Watches `RebalanceSwap` events on the fee AMM.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const watcher = client.amm.watchRebalanceSwap()
     * watcher.onLogs((logs) => console.log(logs))
     * ```
     *
     * @param options - Options.
     * @returns A watcher handle.
     */
    watchRebalanceSwap: (
      options?: amm.watchRebalanceSwap.Options,
    ) => amm.watchRebalanceSwap.ReturnType
  }
  channel: {
    /**
     * Closes a TIP-20 channel reserve channel from the payee or operator side.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.channel.close({
     *   captureAmount: 100n,
     *   cumulativeAmount: 100n,
     *   channel,
     *   signature: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    close: (options: channel.close.Options) => Promise<channel.close.ReturnType>
    /**
     * Closes a TIP-20 channel reserve channel and waits for the transaction receipt.
     *
     * @example
     * ```ts
     * import { parseUnits } from 'viem'
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { receipt, ...event } = await client.channel.closeSync({
     *   captureAmount: parseUnits('40', 6),
     *   cumulativeAmount: parseUnits('80', 6),
     *   channel,
     *   signature: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    closeSync: (
      options: channel.closeSync.Options,
    ) => Promise<channel.closeSync.ReturnType>
    /**
     * Gets the salt to open a TIP-20 channel reserve channel with for a voucher
     * signer.
     *
     * From T15 (TIP-1166), a channel whose voucher signer is a configurable account
     * (TIP-1107) with a nonzero configuration commitment must use that commitment as
     * its salt. This returns the signer's commitment when it is nonzero, else a
     * random 32-byte salt. Pass the result as `salt` to `client.channel.open` or
     * `Actions.channel.open.call`.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const salt = await client.channel.getOpenSalt({
     *   signer: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The signer's nonzero configuration commitment, else a random 32-byte salt.
     */
    getOpenSalt: (
      options: channel.getOpenSalt.Options,
    ) => Promise<channel.getOpenSalt.ReturnType>
    /**
     * Gets TIP-20 channel reserve state for a channel ID or channel.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const state = await client.channel.getStates({
     *   channel: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns Channel state for a single channel, or channel states for multiple channels.
     */
    getStates: <
      const channel_ extends
        | channel.getStates.Channel
        | readonly channel.getStates.Channel[],
    >(
      options: channel.getStates.Options<channel_>,
    ) => Promise<channel.getStates.ReturnType<channel_>>
    /**
     * Opens and funds a TIP-20 channel reserve channel.
     *
     * When `salt` is omitted and the voucher signer (`authorizedSigner`, else the
     * account) is a configurable account (TIP-1107), or an access key of one, with
     * a nonzero configuration commitment, the salt defaults to that commitment, as
     * the channel reserve requires from T15 (TIP-1166). Otherwise it defaults to a
     * random salt. Pass `salt` from `client.channel.getOpenSalt` when the signer is
     * a configurable account known only by address.
     *
     * An unregistered configurable account that sends the open and signs its own
     * vouchers registers (TIP-1107) in the same transaction, before the channel
     * reserve runs, so the salt then defaults to the commitment of its local
     * version-zero config instead.
     *
     * @example
     * ```ts
     * import { parseUnits } from 'viem'
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.channel.open({
     *   deposit: parseUnits('100', 6),
     *   payee: '0x…',
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    open: (options: channel.open.Options) => Promise<channel.open.ReturnType>
    /**
     * Opens and funds a TIP-20 channel reserve channel and waits for the transaction receipt.
     *
     * `salt` defaults as in `client.channel.open`: to the voucher signer's nonzero
     * configuration commitment (TIP-1166) when the signer is a configurable
     * account or an access key of one, else to a random salt.
     *
     * @example
     * ```ts
     * import { parseUnits } from 'viem'
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { receipt, ...event } = await client.channel.openSync({
     *   deposit: parseUnits('100', 6),
     *   payee: '0x…',
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    openSync: (
      options: channel.openSync.Options,
    ) => Promise<channel.openSync.ReturnType>
    /**
     * Starts the payer close timer for a TIP-20 channel reserve channel.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.channel.requestClose({
     *   channel,
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    requestClose: (
      options: channel.requestClose.Options,
    ) => Promise<channel.requestClose.ReturnType>
    /**
     * Starts the payer close timer and waits for the transaction receipt.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { receipt, ...event } = await client.channel.requestCloseSync({
     *   channel,
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    requestCloseSync: (
      options: channel.requestCloseSync.Options,
    ) => Promise<channel.requestCloseSync.ReturnType>
    /**
     * Settles a TIP-20 channel reserve voucher.
     *
     * @example
     * ```ts
     * import { parseUnits } from 'viem'
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.channel.settle({
     *   cumulativeAmount: parseUnits('40', 6),
     *   channel,
     *   signature: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    settle: (
      options: channel.settle.Options,
    ) => Promise<channel.settle.ReturnType>
    /**
     * Settles a TIP-20 channel reserve voucher and waits for the transaction receipt.
     *
     * @example
     * ```ts
     * import { parseUnits } from 'viem'
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { receipt, ...event } = await client.channel.settleSync({
     *   cumulativeAmount: parseUnits('40', 6),
     *   channel,
     *   signature: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    settleSync: (
      options: channel.settleSync.Options,
    ) => Promise<channel.settleSync.ReturnType>
    /**
     * Signs a TIP-20 channel reserve voucher.
     *
     * @example
     * ```ts
     * import { parseUnits } from 'viem'
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const signature = await client.channel.signVoucher({
     *   channel,
     *   cumulativeAmount: parseUnits('40', 6),
     * })
     * ```
     *
     * @param options - Options.
     * @returns The voucher signature.
     */
    signVoucher: (
      options: channel.signVoucher.Options,
    ) => Promise<channel.signVoucher.ReturnType>
    /**
     * Adds deposit to a TIP-20 channel reserve channel.
     *
     * @example
     * ```ts
     * import { parseUnits } from 'viem'
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.channel.topUp({
     *   additionalDeposit: parseUnits('50', 6),
     *   channel,
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    topUp: (options: channel.topUp.Options) => Promise<channel.topUp.ReturnType>
    /**
     * Adds deposit to a TIP-20 channel reserve channel and waits for the transaction receipt.
     *
     * @example
     * ```ts
     * import { parseUnits } from 'viem'
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { receipt, ...event } = await client.channel.topUpSync({
     *   additionalDeposit: parseUnits('50', 6),
     *   channel,
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    topUpSync: (
      options: channel.topUpSync.Options,
    ) => Promise<channel.topUpSync.ReturnType>
    /**
     * Verifies a TIP-20 channel reserve voucher signature.
     *
     * Returns whether `signature` is a valid voucher for `cumulativeAmount` from the
     * channel's voucher signer (`authorizedSigner` if set, else the payer). It does
     * not check `cumulativeAmount` against the channel's deposit or settled amount.
     * Throws `ChannelNotFoundError` when the channel does not exist.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     * import { Value } from 'viem/utils'
     *
     * const client = Client.create({
     *   transport: http(),
     * })
     *
     * const valid = await client.channel.verifyVoucher({
     *   channel,
     *   cumulativeAmount: Value.from('40', 6),
     *   signature: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns Whether the voucher signature is valid.
     */
    verifyVoucher: (
      options: channel.verifyVoucher.Options,
    ) => Promise<channel.verifyVoucher.ReturnType>
    /**
     * Withdraws payer funds after the close grace period elapses.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.channel.withdraw({
     *   channel,
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    withdraw: (
      options: channel.withdraw.Options,
    ) => Promise<channel.withdraw.ReturnType>
    /**
     * Withdraws payer funds after the close grace period elapses and waits for the transaction receipt.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { receipt, ...event } = await client.channel.withdrawSync({
     *   channel,
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    withdrawSync: (
      options: channel.withdrawSync.Options,
    ) => Promise<channel.withdrawSync.ReturnType>
  }
  dex: {
    /**
     * Buys a specific amount of tokens.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.dex.buy({
     *   tokenIn: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    buy: (options: dex.buy.Options) => Promise<dex.buy.ReturnType>
    /**
     * Buys a specific amount of tokens, and waits for the transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const result = await client.dex.buySync({
     *   tokenIn: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt.
     */
    buySync: (options: dex.buySync.Options) => Promise<dex.buySync.ReturnType>
    /**
     * Cancels an order from the orderbook.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.dex.cancel({
     *   orderId: 100n,
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    cancel: (options: dex.cancel.Options) => Promise<dex.cancel.ReturnType>
    /**
     * Cancels a stale order from the orderbook.
     *
     * A stale order is one where the owner's balance or allowance has dropped
     * below the order amount.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.dex.cancelStale({
     *   orderId: 100n,
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    cancelStale: (
      options: dex.cancelStale.Options,
    ) => Promise<dex.cancelStale.ReturnType>
    /**
     * Cancels a stale order from the orderbook, and waits for the transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const result = await client.dex.cancelStaleSync({
     *   orderId: 100n,
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    cancelStaleSync: (
      options: dex.cancelStaleSync.Options,
    ) => Promise<dex.cancelStaleSync.ReturnType>
    /**
     * Cancels an order from the orderbook, and waits for the transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const result = await client.dex.cancelSync({
     *   orderId: 100n,
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    cancelSync: (
      options: dex.cancelSync.Options,
    ) => Promise<dex.cancelSync.ReturnType>
    /**
     * Creates a new trading pair on the DEX.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.dex.createPair({
     *   base: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    createPair: (
      options: dex.createPair.Options,
    ) => Promise<dex.createPair.ReturnType>
    /**
     * Creates a new trading pair on the DEX, and waits for the transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const result = await client.dex.createPairSync({
     *   base: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    createPairSync: (
      options: dex.createPairSync.Options,
    ) => Promise<dex.createPairSync.ReturnType>
    /**
     * Gets a user's token balance on the DEX.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const balance = await client.dex.getBalance({
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The user's token balance on the DEX.
     */
    getBalance: (
      options: dex.getBalance.Options,
    ) => Promise<dex.getBalance.ReturnType>
    /**
     * Gets the quote for buying a specific amount of tokens.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const amountIn = await client.dex.getBuyQuote({
     *   amountOut: 100_000000n,
     *   tokenIn: 1n,
     *   tokenOut: 2n,
     * })
     * ```
     *
     * @param options - Options.
     * @returns The amount of tokenIn needed to buy the specified amountOut.
     */
    getBuyQuote: (
      options: dex.getBuyQuote.Options,
    ) => Promise<dex.getBuyQuote.ReturnType>
    /**
     * Gets an order's details from the orderbook.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const order = await client.dex.getOrder({
     *   orderId: 123n,
     * })
     * ```
     *
     * @param options - Options.
     * @returns The order details.
     */
    getOrder: (
      options: dex.getOrder.Options,
    ) => Promise<dex.getOrder.ReturnType>
    /**
     * Gets orderbook information for a trading pair.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const orderbook = await client.dex.getOrderbook({
     *   base: '0x20c0000000000000000000000000000000000001',
     *   quote: '0x20c0000000000000000000000000000000000002',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The orderbook information.
     */
    getOrderbook: (
      options: dex.getOrderbook.Options,
    ) => Promise<dex.getOrderbook.ReturnType>
    /**
     * Gets the quote for selling a specific amount of tokens.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const amountOut = await client.dex.getSellQuote({
     *   amountIn: 100_000000n,
     *   tokenIn: 1n,
     *   tokenOut: 2n,
     * })
     * ```
     *
     * @param options - Options.
     * @returns The amount of tokenOut received for selling the specified amountIn.
     */
    getSellQuote: (
      options: dex.getSellQuote.Options,
    ) => Promise<dex.getSellQuote.ReturnType>
    /**
     * Gets the price level information at a specific tick.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const level = await client.dex.getTickLevel({
     *   base: 1n,
     *   quote: 2n,
     *   tick: 100,
     * })
     * ```
     *
     * @param options - Options.
     * @returns The price level information.
     */
    getTickLevel: (
      options: dex.getTickLevel.Options,
    ) => Promise<dex.getTickLevel.ReturnType>
    /**
     * Places a limit order on the orderbook.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.dex.place({
     *   amount: 100n,
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    place: (options: dex.place.Options) => Promise<dex.place.ReturnType>
    /**
     * Places a flip order that automatically flips when filled.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.dex.placeFlip({
     *   amount: 100n,
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    placeFlip: (
      options: dex.placeFlip.Options,
    ) => Promise<dex.placeFlip.ReturnType>
    /**
     * Places a flip order that automatically flips when filled, and waits for the transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const result = await client.dex.placeFlipSync({
     *   amount: 100n,
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    placeFlipSync: (
      options: dex.placeFlipSync.Options,
    ) => Promise<dex.placeFlipSync.ReturnType>
    /**
     * Places a limit order on the orderbook, and waits for the transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const result = await client.dex.placeSync({
     *   amount: 100n,
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    placeSync: (
      options: dex.placeSync.Options,
    ) => Promise<dex.placeSync.ReturnType>
    /**
     * Sells a specific amount of tokens.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.dex.sell({
     *   tokenIn: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    sell: (options: dex.sell.Options) => Promise<dex.sell.ReturnType>
    /**
     * Sells a specific amount of tokens, and waits for the transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const result = await client.dex.sellSync({
     *   tokenIn: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt.
     */
    sellSync: (
      options: dex.sellSync.Options,
    ) => Promise<dex.sellSync.ReturnType>
    /**
     * Watches for flip order placed events.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const watcher = client.dex.watchFlipOrderPlaced()
     * watcher.onLogs((logs) => console.log(logs))
     * ```
     *
     * @param options - Options.
     * @returns A watcher handle.
     */
    watchFlipOrderPlaced: (
      options?: dex.watchFlipOrderPlaced.Options,
    ) => dex.watchFlipOrderPlaced.ReturnType
    /**
     * Watches for order cancelled events.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const watcher = client.dex.watchOrderCancelled()
     * watcher.onLogs((logs) => console.log(logs))
     * ```
     *
     * @param options - Options.
     * @returns A watcher handle.
     */
    watchOrderCancelled: (
      options?: dex.watchOrderCancelled.Options,
    ) => dex.watchOrderCancelled.ReturnType
    /**
     * Watches for order filled events.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const watcher = client.dex.watchOrderFilled()
     * watcher.onLogs((logs) => console.log(logs))
     * ```
     *
     * @param options - Options.
     * @returns A watcher handle.
     */
    watchOrderFilled: (
      options?: dex.watchOrderFilled.Options,
    ) => dex.watchOrderFilled.ReturnType
    /**
     * Watches for order placed events.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const watcher = client.dex.watchOrderPlaced()
     * watcher.onLogs((logs) => console.log(logs))
     * ```
     *
     * @param options - Options.
     * @returns A watcher handle.
     */
    watchOrderPlaced: (
      options?: dex.watchOrderPlaced.Options,
    ) => dex.watchOrderPlaced.ReturnType
    /**
     * Withdraws tokens from the DEX to the caller's wallet.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.dex.withdraw({
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    withdraw: (
      options: dex.withdraw.Options,
    ) => Promise<dex.withdraw.ReturnType>
    /**
     * Withdraws tokens from the DEX to the caller's wallet, and waits for the transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const result = await client.dex.withdrawSync({
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt.
     */
    withdrawSync: (
      options: dex.withdrawSync.Options,
    ) => Promise<dex.withdrawSync.ReturnType>
  }
  earn: {
    /** Deploys an ERC-4626 engine. */
    createErc4626Engine: ((
      options: earn.createErc4626Engine.Parameters,
    ) => Promise<earn.createErc4626Engine.ReturnValue>) & {
      call: typeof earn.createErc4626Engine.call
      extractEvent: typeof earn.createErc4626Engine.extractEvent
      predict: (
        args: earn.createErc4626Engine.Args,
      ) => ReturnType<typeof earn.createErc4626Engine.predict>
    }
    /** Deploys an ERC-4626 engine and waits for confirmation. */
    createErc4626EngineSync: (
      options: earn.createErc4626EngineSync.Parameters,
    ) => Promise<earn.createErc4626EngineSync.ReturnValue>
    /** Creates an Earn core stack. */
    createStack: ((
      options: earn.createStack.Parameters,
    ) => Promise<earn.createStack.ReturnValue>) & {
      call: typeof earn.createStack.call
      extractEvent: typeof earn.createStack.extractEvent
      predict: (
        args: earn.createStack.Args,
      ) => ReturnType<typeof earn.createStack.predict>
    }
    /** Creates an Earn core stack and waits for confirmation. */
    createStackSync: (
      options: earn.createStackSync.Parameters,
    ) => Promise<earn.createStackSync.ReturnValue>
    /** Binds an ERC-4626 engine to an Earn vault. */
    bindEngine: ((
      options: earn.bindEngine.Parameters,
    ) => Promise<earn.bindEngine.ReturnValue>) & {
      call: typeof earn.bindEngine.call
      extractEvent: typeof earn.bindEngine.extractEvent
    }
    /** Binds an ERC-4626 engine and waits for confirmation. */
    bindEngineSync: (
      options: earn.bindEngineSync.Parameters,
    ) => Promise<earn.bindEngineSync.ReturnValue>
    /** Deploys and binds a complete ERC-4626 Earn stack. */
    deployErc4626StackSync: (
      options: earn.deployErc4626StackSync.Parameters,
    ) => Promise<earn.deployErc4626StackSync.ReturnValue>
    /**
     * Creates and attaches an admission-only TIP-403 policy to an Earn share
     * token. Existing holders remain able to send shares while
     * recipients and mint recipients must belong to the same whitelist.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     * const result = await client.earn.configureExitSafePolicy({
     *   accessAdministrator: '0x…',
     *   initialMembers: ['0x…'],
     *   shareToken: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The configured policy and transaction receipts.
     */
    configureExitSafePolicy: (
      options: earn.configureExitSafePolicy.Options<account>,
    ) => Promise<earn.configureExitSafePolicy.ReturnType>
    /**
     * Deposits assets into a vault and mints Earn shares to `recipient`. The
     * transaction includes the required asset approval.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     * const hash = await client.earn.deposit({
     *   assetAmount: 100_000_000n,
     *   shareAmount: 99_900_000n,
     *   slippageBps: 50,
     *   vault: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    deposit: ((
      options: earn.deposit.Options,
    ) => Promise<earn.deposit.ReturnType>) & {
      /** Defines a deposit contract call. */
      call: (
        args: earn.deposit.call.Args,
      ) => ReturnType<typeof earn.deposit.call>
      /** Defines the approval and deposit calls. */
      calls: typeof earn.deposit.calls
      /** Estimates the gas required for a deposit. */
      estimateGas: (options: earn.deposit.Options) => Promise<bigint>
      /** Extracts the `Deposited` event from logs. */
      extractEvent: typeof earn.deposit.extractEvent
      /** Simulates a deposit. */
      simulate: (
        options: earn.deposit.Options,
      ) => ReturnType<typeof earn.deposit.simulate>
    }
    /**
     * Deposits venue shares into a vault and mints Earn shares to
     * `recipient`. The transaction includes the required venue share approval.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     * const hash = await client.earn.depositShares({
     *   earnShareAmount: 499_000_000n,
     *   slippageBps: 30,
     *   vault: '0x…',
     *   venueShareAmount: 500_000_000n,
     *   venueShareToken: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    depositShares: ((
      options: earn.depositShares.Options,
    ) => Promise<earn.depositShares.ReturnType>) & {
      /** Defines a venue share deposit call. */
      call: (
        args: earn.depositShares.call.Args,
      ) => ReturnType<typeof earn.depositShares.call>
      /** Defines the approval and venue share deposit calls. */
      calls: typeof earn.depositShares.calls
      /** Estimates the gas required for a venue share deposit. */
      estimateGas: (options: earn.depositShares.Options) => Promise<bigint>
      /** Extracts the `VenueSharesDeposited` event from logs. */
      extractEvent: typeof earn.depositShares.extractEvent
      /** Simulates a venue share deposit. */
      simulate: (
        options: earn.depositShares.Options,
      ) => ReturnType<typeof earn.depositShares.simulate>
    }
    /**
     * Deposits venue shares and waits for the transaction receipt.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     * const result = await client.earn.depositSharesSync({
     *   earnShareAmount: 499_000_000n,
     *   slippageBps: 30,
     *   vault: '0x…',
     *   venueShareAmount: 500_000_000n,
     *   venueShareToken: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    depositSharesSync: (
      options: earn.depositSharesSync.Options,
    ) => Promise<earn.depositSharesSync.ReturnType>
    /**
     * Deposits assets and waits for the transaction receipt.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     * const result = await client.earn.depositSync({
     *   assetAmount: 100_000_000n,
     *   shareAmountMin: 99_500_000n,
     *   vault: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    depositSync: (
      options: earn.depositSync.Options,
    ) => Promise<earn.depositSync.ReturnType>
    /**
     * Gets the vault's active fee configuration and pending fees.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     * const feeState = await client.earn.getFeeState({
     *   vault: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The active fee state.
     */
    getFeeState: (
      options: earn.getFeeState.Options,
    ) => Promise<earn.getFeeState.ReturnType>
    /**
     * Gets an account's asset and Earn share balances, allowances, and
     * current share value. The value includes fees.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     * const position = await client.earn.getPosition({
     *   account: '0x…',
     *   vault: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The asset and Earn share balances, allowances, and value.
     */
    getPosition: (
      options: earn.getPosition.Options<account>,
    ) => Promise<earn.getPosition.ReturnType>
    /**
     * Gets the asset output for an exact Earn share input, including fees.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     * const assetAmount = await client.earn.getRedeemQuote({
     *   shareAmount: 100_000_000n,
     *   vault: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The quoted asset output.
     */
    getRedeemQuote: ((
      options: earn.getRedeemQuote.Options,
    ) => Promise<earn.getRedeemQuote.ReturnType>) & {
      /** Defines a `previewRedeem` contract call. */
      call: typeof earn.getRedeemQuote.call
    }
    /**
     * Gets a vault's configuration, accounting state, and capabilities.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     * const vault = await client.earn.getVault({ vault: '0x…' })
     * ```
     *
     * @param options - Options.
     * @returns The vault state.
     */
    getVault: ((
      options: earn.getVault.Options,
    ) => Promise<earn.getVault.ReturnType>) & {
      /** Defines the reads used to get the vault state. */
      calls: typeof earn.getVault.calls
    }
    /**
     * Gets the Earn shares required for an exact asset output, including fees
     * and ceiling rounding.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     * const shareAmount = await client.earn.getWithdrawQuote({
     *   assetAmount: 250_000_000n,
     *   vault: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The required Earn share input, ceiling-rounded.
     */
    getWithdrawQuote: ((
      options: earn.getWithdrawQuote.Options,
    ) => Promise<earn.getWithdrawQuote.ReturnType>) & {
      /** Defines a `previewWithdraw` contract call. */
      call: typeof earn.getWithdrawQuote.call
    }
    /**
     * Withdraws assets from a Zone and deposits them into a parent-chain vault.
     *
     * @example
     * ```ts
     * const prepared = await parentClient.earn.privateDeposit.prepare({
     *   assetAmount: 100_000_000n,
     *   gateway: '0x…',
     *   recipient: '0x…',
     *   tempoRefundRecipient: '0x…',
     *   shareAmountMin: 99_500_000n,
     *   vault: '0x…',
     *   vaultAssetAmountMin: 99_000_000n,
     *   zoneId: 7,
     * })
     * const hash = await zoneClient.earn.privateDeposit(prepared)
     * ```
     *
     * @param options - Options.
     * @returns The Zone transaction hash.
     */
    privateDeposit: ((
      options: earn.privateDeposit.Options<account>,
    ) => Promise<earn.privateDeposit.ReturnType>) & {
      /** Defines the prepared Zone withdrawal calls. */
      calls: typeof earn.privateDeposit.calls
      /** Prepares an encrypted private deposit. */
      prepare: (
        options: earn.privateDeposit.prepare.Options,
      ) => ReturnType<typeof earn.privateDeposit.prepare>
    }
    /**
     * Requests a private deposit and waits for the Zone transaction receipt.
     *
     * @example
     * ```ts
     * const result = await zoneClient.earn.privateDepositSync(prepared)
     * ```
     *
     * @param options - Options.
     * @returns The receipt and withdrawal sender tag.
     */
    privateDepositSync: (
      options: earn.privateDepositSync.Options<account>,
    ) => Promise<earn.privateDepositSync.ReturnType>
    /**
     * Withdraws Earn shares from a Zone and redeems them on the parent chain.
     *
     * @example
     * ```ts
     * const prepared = await parentClient.earn.privateRedeem.prepare({
     *   gateway: '0x…',
     *   recipient: '0x…',
     *   tempoRefundRecipient: '0x…',
     *   shareAmount: 100_000_000n,
     *   slippageBps: 50,
     *   vault: '0x…',
     *   zoneId: 7,
     * })
     * const hash = await zoneClient.earn.privateRedeem(prepared)
     * ```
     *
     * @param options - Options.
     * @returns The Zone transaction hash.
     */
    privateRedeem: ((
      options: earn.privateRedeem.Options<account>,
    ) => Promise<earn.privateRedeem.ReturnType>) & {
      /** Defines the prepared Zone withdrawal calls. */
      calls: typeof earn.privateRedeem.calls
      /** Prepares an encrypted private redemption. */
      prepare: (
        options: earn.privateRedeem.prepare.Options,
      ) => ReturnType<typeof earn.privateRedeem.prepare>
    }
    /**
     * Requests a private redemption and waits for the Zone receipt.
     *
     * @example
     * ```ts
     * const result = await zoneClient.earn.privateRedeemSync(prepared)
     * ```
     *
     * @param options - Options.
     * @returns The receipt and withdrawal sender tag.
     */
    privateRedeemSync: (
      options: earn.privateRedeemSync.Options<account>,
    ) => Promise<earn.privateRedeemSync.ReturnType>
    /**
     * Redeems Earn shares for assets sent to `recipient`. The transaction
     * includes the required Earn share approval.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     * const hash = await client.earn.redeem({
     *   shareAmount: 100_000_000n,
     *   slippageBps: 50,
     *   vault: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    redeem: ((
      options: earn.redeem.Options,
    ) => Promise<earn.redeem.ReturnType>) & {
      /** Defines a redeem contract call. */
      call: (args: earn.redeem.call.Args) => ReturnType<typeof earn.redeem.call>
      /** Defines the approval and redeem calls. */
      calls: typeof earn.redeem.calls
      /** Estimates the gas required for a redemption. */
      estimateGas: (options: earn.redeem.Options) => Promise<bigint>
      /** Extracts the `Redeemed` event from logs. */
      extractEvent: typeof earn.redeem.extractEvent
      /** Simulates a redemption. */
      simulate: (
        options: earn.redeem.Options,
      ) => ReturnType<typeof earn.redeem.simulate>
    }
    /**
     * Redeems Earn shares and returns the confirmed receipt and event data.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     * const result = await client.earn.redeemSync({
     *   assetAmountMin: 99_500_000n,
     *   shareAmount: 100_000_000n,
     *   vault: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    redeemSync: (
      options: earn.redeemSync.Options,
    ) => Promise<earn.redeemSync.ReturnType>
    /**
     * Verifies that an Earn share token uses the expected exit-safe TIP-403
     * policy and that every required member can receive transfers and mints.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     * await client.earn.validateExitSafePolicy({
     *   accessAdministrator: '0x…',
     *   policy: {
     *     mintRecipientPolicyId: 2n,
     *     recipientPolicyId: 2n,
     *     senderPolicyId: 1n,
     *     transferPolicyId: 3n,
     *   },
     *   requiredMembers: ['0x…'],
     *   shareToken: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns Nothing when the policy is valid.
     */
    validateExitSafePolicy: (
      options: earn.validateExitSafePolicy.Options,
    ) => Promise<earn.validateExitSafePolicy.ReturnType>
    /**
     * Waits for a private deposit to complete on the parent chain.
     *
     * @example
     * ```ts
     * const result = await parentClient.earn.waitForPrivateDeposit({
     *   actionId: prepared.actionId,
     *   fromBlock: prepared.fromBlock,
     *   gateway: '0x…',
     *   vault: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The completed gateway deposit.
     */
    waitForPrivateDeposit: (
      options: earn.waitForPrivateDeposit.Options,
    ) => Promise<earn.waitForPrivateDeposit.ReturnType>
    /**
     * Waits for a private redemption to complete on the parent chain.
     *
     * @example
     * ```ts
     * const result = await parentClient.earn.waitForPrivateRedeem({
     *   actionId: prepared.actionId,
     *   fromBlock: prepared.fromBlock,
     *   gateway: '0x…',
     *   vault: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The completed gateway redemption.
     */
    waitForPrivateRedeem: (
      options: earn.waitForPrivateRedeem.Options,
    ) => Promise<earn.waitForPrivateRedeem.ReturnType>
    /**
     * Withdraws an exact asset amount to `recipient`, up to the specified Earn
     * share limit. The transaction includes the required Earn share approval;
     * use `redeem` for a full exit.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     * const hash = await client.earn.withdrawExact({
     *   assetAmount: 40_000_000n,
     *   slippageBps: 50,
     *   vault: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    withdrawExact: ((
      options: earn.withdrawExact.Options,
    ) => Promise<earn.withdrawExact.ReturnType>) & {
      /** Defines an exact withdrawal contract call. */
      call: (
        args: earn.withdrawExact.call.Args,
      ) => ReturnType<typeof earn.withdrawExact.call>
      /** Defines the approval and exact withdrawal calls. */
      calls: typeof earn.withdrawExact.calls
      /** Estimates the gas required for an exact withdrawal. */
      estimateGas: (options: earn.withdrawExact.Options) => Promise<bigint>
      /** Extracts the `WithdrewExact` event from logs. */
      extractEvent: typeof earn.withdrawExact.extractEvent
      /** Simulates an exact withdrawal. */
      simulate: (
        options: earn.withdrawExact.Options,
      ) => ReturnType<typeof earn.withdrawExact.simulate>
    }
    /**
     * Withdraws an exact asset amount and waits for the transaction receipt.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     * const result = await client.earn.withdrawExactSync({
     *   assetAmount: 40_000_000n,
     *   shareAmountMax: 40_200_000n,
     *   vault: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    withdrawExactSync: (
      options: earn.withdrawExactSync.Options,
    ) => Promise<earn.withdrawExactSync.ReturnType>
  }
  faucet: {
    /**
     * Funds an account with an initial amount of set tokens on Tempo's
     * testnet.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const hashes = await client.faucet.fund({
     *   account: '0xdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hashes.
     */
    fund: (options: faucet.fund.Options) => Promise<faucet.fund.ReturnType>
    /**
     * Funds an account with an initial amount of set tokens on Tempo's
     * testnet, and waits for the transactions to be confirmed.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const receipts = await client.faucet.fundSync({
     *   account: '0xdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipts.
     */
    fundSync: (
      options: faucet.fundSync.Options,
    ) => Promise<faucet.fundSync.ReturnType<chain>>
  }
  fee: {
    /**
     * Gets an account's default fee token.
     *
     * Returns `null` when the account has no fee token preference set.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const token = await client.fee.getUserToken()
     * ```
     *
     * @param options - Options.
     * @returns The account's fee token address, or `null` if unset.
     */
    getUserToken: (
      options?: fee.getUserToken.Options,
    ) => Promise<fee.getUserToken.ReturnType>
    /**
     * Gets a validator's preferred fee token.
     *
     * Returns `null` when the validator has no fee token preference set.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const token = await client.fee.getValidatorToken({
     *   validator: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The validator's fee token address, or `null` if unset.
     */
    getValidatorToken: (
      options: fee.getValidatorToken.Options,
    ) => Promise<fee.getValidatorToken.ReturnType>
    /**
     * Sets the calling account's default fee token.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.fee.setUserToken({
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    setUserToken: (
      options: fee.setUserToken.Options,
    ) => Promise<fee.setUserToken.ReturnType>
    /**
     * Sets the calling account's default fee token, and waits for the
     * transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { receipt, ...event } = await client.fee.setUserTokenSync({
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    setUserTokenSync: (
      options: fee.setUserTokenSync.Options,
    ) => Promise<fee.setUserTokenSync.ReturnType>
    /**
     * Sets the calling validator's preferred fee token.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.fee.setValidatorToken({
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    setValidatorToken: (
      options: fee.setValidatorToken.Options,
    ) => Promise<fee.setValidatorToken.ReturnType>
    /**
     * Sets the calling validator's preferred fee token, and waits for the
     * transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { receipt, ...event } = await client.fee.setValidatorTokenSync({
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    setValidatorTokenSync: (
      options: fee.setValidatorTokenSync.Options,
    ) => Promise<fee.setValidatorTokenSync.ReturnType>
    /**
     * Validates that a token can be used as a Tempo fee token.
     *
     * Fee tokens must be unpaused USD-denominated TIP-20 tokens.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const { address, metadata } = await client.fee.validateToken({
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The fee token address and metadata.
     */
    validateToken: (
      options: fee.validateToken.Options,
    ) => Promise<fee.validateToken.ReturnType>
    /**
     * Watches `UserTokenSet` events on the fee manager.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const watcher = client.fee.watchSetUserToken()
     * watcher.onLogs((logs) => console.log(logs))
     * ```
     *
     * @param options - Options.
     * @returns A watcher handle.
     */
    watchSetUserToken: (
      options?: fee.watchSetUserToken.Options,
    ) => fee.watchSetUserToken.ReturnType
    /**
     * Watches `ValidatorTokenSet` events on the fee manager.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const watcher = client.fee.watchSetValidatorToken()
     * watcher.onLogs((logs) => console.log(logs))
     * ```
     *
     * @param options - Options.
     * @returns A watcher handle.
     */
    watchSetValidatorToken: (
      options?: fee.watchSetValidatorToken.Options,
    ) => fee.watchSetValidatorToken.ReturnType
  }
  nonce: {
    /**
     * Gets the nonce for an account and nonce key (2D nonces, TIP-1009).
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const nonce = await client.nonce.get({ nonceKey: 1n })
     * ```
     *
     * @param options - Options.
     * @returns The nonce value.
     */
    get: (options: nonce.get.Options) => Promise<nonce.get.ReturnType>
    /**
     * Watches `NonceIncremented` events on the nonce manager (2D nonces,
     * TIP-1009).
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const watcher = client.nonce.watchIncremented()
     * watcher.onLogs((logs) => console.log(logs))
     * ```
     *
     * @param options - Options.
     * @returns A watcher handle.
     */
    watchIncremented: (
      options?: nonce.watchIncremented.Options,
    ) => nonce.watchIncremented.ReturnType
  }

  policy: {
    /**
     * Creates a TIP-403 transfer policy.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.policy.create({
     *   admin: '0x…',
     *   type: 'whitelist',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    create: (
      options: policy.create.Options<account>,
    ) => Promise<policy.create.ReturnType>
    /**
     * Creates a TIP-403 transfer policy, and waits for the transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { receipt, ...event } = await client.policy.createSync({
     *   admin: '0x…',
     *   type: 'whitelist',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    createSync: (
      options: policy.createSync.Options<account>,
    ) => Promise<policy.createSync.ReturnType>
    /**
     * Gets TIP-403 transfer policy data.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const data = await client.policy.getData({
     *   policyId: 2n,
     * })
     * ```
     *
     * @param options - Options.
     * @returns The result.
     */
    getData: (
      options: policy.getData.Options,
    ) => Promise<policy.getData.ReturnType>
    /**
     * Checks if a user is authorized by a TIP-403 transfer policy.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const result = await client.policy.isAuthorized({
     *   policyId: 2n,
     *   user: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The result.
     */
    isAuthorized: (
      options: policy.isAuthorized.Options,
    ) => Promise<policy.isAuthorized.ReturnType>
    /**
     * modifies a TIP-403 transfer policy blacklist.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.policy.modifyBlacklist({
     *   policyId: 2n,
     *   address: '0x…',
     *   restricted: true,
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    modifyBlacklist: (
      options: policy.modifyBlacklist.Options,
    ) => Promise<policy.modifyBlacklist.ReturnType>
    /**
     * Modifies a TIP-403 transfer policy blacklist, and waits for the transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { receipt, ...event } = await client.policy.modifyBlacklistSync({
     *   policyId: 2n,
     *   address: '0x…',
     *   restricted: true,
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    modifyBlacklistSync: (
      options: policy.modifyBlacklistSync.Options,
    ) => Promise<policy.modifyBlacklistSync.ReturnType>
    /**
     * modifies a TIP-403 transfer policy whitelist.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.policy.modifyWhitelist({
     *   policyId: 2n,
     *   address: '0x…',
     *   allowed: true,
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    modifyWhitelist: (
      options: policy.modifyWhitelist.Options,
    ) => Promise<policy.modifyWhitelist.ReturnType>
    /**
     * Modifies a TIP-403 transfer policy whitelist, and waits for the transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { receipt, ...event } = await client.policy.modifyWhitelistSync({
     *   policyId: 2n,
     *   address: '0x…',
     *   allowed: true,
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    modifyWhitelistSync: (
      options: policy.modifyWhitelistSync.Options,
    ) => Promise<policy.modifyWhitelistSync.ReturnType>
    /**
     * sets the admin for a TIP-403 transfer policy.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.policy.setAdmin({
     *   policyId: 2n,
     *   admin: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    setAdmin: (
      options: policy.setAdmin.Options,
    ) => Promise<policy.setAdmin.ReturnType>
    /**
     * Sets the admin for a TIP-403 transfer policy, and waits for the transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { receipt, ...event } = await client.policy.setAdminSync({
     *   policyId: 2n,
     *   admin: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    setAdminSync: (
      options: policy.setAdminSync.Options,
    ) => Promise<policy.setAdminSync.ReturnType>
    /**
     * Watches `PolicyAdminUpdated` events on the TIP-403 registry.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const watcher = client.policy.watchAdminUpdated()
     * watcher.onLogs((logs) => console.log(logs))
     * ```
     *
     * @param options - Options.
     * @returns A watcher handle.
     */
    watchAdminUpdated: (
      options?: policy.watchAdminUpdated.Options,
    ) => policy.watchAdminUpdated.ReturnType
    /**
     * Watches `BlacklistUpdated` events on the TIP-403 registry.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const watcher = client.policy.watchBlacklistUpdated()
     * watcher.onLogs((logs) => console.log(logs))
     * ```
     *
     * @param options - Options.
     * @returns A watcher handle.
     */
    watchBlacklistUpdated: (
      options?: policy.watchBlacklistUpdated.Options,
    ) => policy.watchBlacklistUpdated.ReturnType
    /**
     * Watches `PolicyCreated` events on the TIP-403 registry.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const watcher = client.policy.watchCreate()
     * watcher.onLogs((logs) => console.log(logs))
     * ```
     *
     * @param options - Options.
     * @returns A watcher handle.
     */
    watchCreate: (
      options?: policy.watchCreate.Options,
    ) => policy.watchCreate.ReturnType
    /**
     * Watches `WhitelistUpdated` events on the TIP-403 registry.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const watcher = client.policy.watchWhitelistUpdated()
     * watcher.onLogs((logs) => console.log(logs))
     * ```
     *
     * @param options - Options.
     * @returns A watcher handle.
     */
    watchWhitelistUpdated: (
      options?: policy.watchWhitelistUpdated.Options,
    ) => policy.watchWhitelistUpdated.ReturnType
  }
  propAmm: {
    /**
     * Reads the base token of a propAMM pool.
     *
     * @example
     * ```ts
     * import { createClient, http } from 'viem'
     * import { tempo } from 'viem/chains'
     * import { tempoActions } from 'viem/tempo'
     *
     * const client = createClient({ chain: tempo, transport: http() }).extend(tempoActions())
     *
     * const base = await client.propAmm.baseToken({ pool: '0x...' })
     * ```
     *
     * @param parameters - Pool and read options.
     * @returns The base token address.
     */
    baseToken: (
      parameters: propAmmActions.baseToken.Parameters,
    ) => Promise<propAmmActions.baseToken.ReturnValue>
    /**
     * Quotes an exact input or output for a caller, recipient, and customer route.
     *
     * @example
     * ```ts
     * import { createClient, http } from 'viem'
     * import { tempo } from 'viem/chains'
     * import { tempoActions } from 'viem/tempo'
     *
     * const client = createClient({ chain: tempo, transport: http() }).extend(tempoActions())
     *
     * const { amountOut, price, updatedAt } = await client.propAmm.getSwapQuote({
     *   amountIn: 1_000_000n,
     *   mode: 'exactInput',
     *   pool: '0x...',
     *   recipient: '0x...',
     *   taker: '0x...',
     * })
     * ```
     *
     * @param parameters - Route, swap mode, amount, and read options.
     * @returns Quoted amount, oracle observation, rounding credit, and swap request.
     */
    getSwapQuote: <
      const parameters extends propAmmActions.getSwapQuote.Parameters,
    >(
      parameters: parameters,
    ) => Promise<propAmmActions.getSwapQuote.ReturnValue<parameters>>
    /**
     * Reads whether a propAMM pool is paused.
     *
     * @example
     * ```ts
     * import { createClient, http } from 'viem'
     * import { tempo } from 'viem/chains'
     * import { tempoActions } from 'viem/tempo'
     *
     * const client = createClient({ chain: tempo, transport: http() }).extend(tempoActions())
     *
     * const paused = await client.propAmm.paused({ pool: '0x...' })
     * ```
     *
     * @param parameters - Pool and read options.
     * @returns Whether swaps are paused.
     */
    paused: (
      parameters: propAmmActions.paused.Parameters,
    ) => Promise<propAmmActions.paused.ReturnValue>
    /**
     * Reads whether a resolved address may receive swap output.
     *
     * @example
     * ```ts
     * import { createClient, http } from 'viem'
     * import { tempo } from 'viem/chains'
     * import { tempoActions } from 'viem/tempo'
     *
     * const client = createClient({ chain: tempo, transport: http() }).extend(tempoActions())
     *
     * const allowed = await client.propAmm.recipientAllowed({
     *   pool: '0x...',
     *   recipient: '0x...',
     * })
     * ```
     *
     * @param parameters - Pool, resolved recipient, and read options.
     * @returns Whether the recipient is allowed.
     */
    recipientAllowed: (
      parameters: propAmmActions.recipientAllowed.Parameters,
    ) => Promise<propAmmActions.recipientAllowed.ReturnValue>
    /**
     * Resolves a Tempo recipient to the address checked by the pool's allowlist.
     *
     * @example
     * ```ts
     * import { createClient, http } from 'viem'
     * import { tempo } from 'viem/chains'
     * import { tempoActions } from 'viem/tempo'
     *
     * const client = createClient({ chain: tempo, transport: http() }).extend(tempoActions())
     *
     * const resolved = await client.propAmm.resolveRecipient({
     *   pool: '0x...',
     *   recipient: '0x...',
     * })
     * ```
     *
     * @param parameters - Pool, recipient, and read options.
     * @returns The resolved recipient address.
     */
    resolveRecipient: (
      parameters: propAmmActions.resolveRecipient.Parameters,
    ) => Promise<propAmmActions.resolveRecipient.ReturnValue>
    /**
     * Reads the quote token of a propAMM pool.
     *
     * @example
     * ```ts
     * import { createClient, http } from 'viem'
     * import { tempo } from 'viem/chains'
     * import { tempoActions } from 'viem/tempo'
     *
     * const client = createClient({ chain: tempo, transport: http() }).extend(tempoActions())
     *
     * const quote = await client.propAmm.quoteToken({ pool: '0x...' })
     * ```
     *
     * @param parameters - Pool and read options.
     * @returns The quote token address.
     */
    quoteToken: (
      parameters: propAmmActions.quoteToken.Parameters,
    ) => Promise<propAmmActions.quoteToken.ReturnValue>
    /**
     * Approves the input token and swaps an exact input or output in one transaction.
     *
     * @example
     * ```ts
     * import { createClient, http } from 'viem'
     * import { privateKeyToAccount } from 'viem/accounts'
     * import { tempo } from 'viem/chains'
     * import { tempoActions } from 'viem/tempo'
     *
     * const client = createClient({
     *   account: privateKeyToAccount('0x...'),
     *   chain: tempo,
     *   transport: http(),
     * }).extend(tempoActions())
     * const hash = await client.propAmm.swap({
     *   amountIn: 1_000_000n,
     *   expectedOraclePrice: 1_000_000_000_000_000_000n,
     *   minAmountOut: 1_000_000n,
     *   minimumOracleUpdatedAt: 1_799_999_000n,
     *   mode: 'exactInput',
     *   pool: '0x...',
     * })
     * ```
     *
     * @param parameters - Swap and transaction options.
     * @returns The transaction hash.
     */
    swap: (
      parameters: propAmmActions.swap.Parameters<chain, account>,
    ) => Promise<propAmmActions.swap.ReturnValue>
    /**
     * Approves the input token, swaps, and returns the confirmed trade and receipt.
     *
     * @example
     * ```ts
     * import { createClient, http } from 'viem'
     * import { privateKeyToAccount } from 'viem/accounts'
     * import { tempo } from 'viem/chains'
     * import { tempoActions } from 'viem/tempo'
     *
     * const client = createClient({
     *   account: privateKeyToAccount('0x...'),
     *   chain: tempo,
     *   transport: http(),
     * }).extend(tempoActions())
     * const trade = await client.propAmm.swapSync({
     *   amountOut: 1_000_000n,
     *   baseToQuote: false,
     *   expectedOraclePrice: 1_000_000_000_000_000_000n,
     *   maxAmountIn: 1_010_000n,
     *   minimumOracleUpdatedAt: 1_799_999_000n,
     *   mode: 'exactOutput',
     *   pool: '0x...',
     * })
     * ```
     *
     * @param parameters - Swap and transaction options.
     * @returns Confirmed trade data and receipt.
     */
    swapSync: (
      parameters: propAmmActions.swapSync.Parameters<chain, account>,
    ) => Promise<propAmmActions.swapSync.ReturnValue>
    /**
     * Reads whether an address may call swaps on a propAMM pool.
     *
     * @example
     * ```ts
     * import { createClient, http } from 'viem'
     * import { tempo } from 'viem/chains'
     * import { tempoActions } from 'viem/tempo'
     *
     * const client = createClient({ chain: tempo, transport: http() }).extend(tempoActions())
     *
     * const allowed = await client.propAmm.takerAllowed({
     *   pool: '0x...',
     *   taker: '0x...',
     * })
     * ```
     *
     * @param parameters - Pool, taker, and read options.
     * @returns Whether the taker is allowed.
     */
    takerAllowed: (
      parameters: propAmmActions.takerAllowed.Parameters,
    ) => Promise<propAmmActions.takerAllowed.ReturnValue>
  }
  receivePolicy: {
    /**
     * Burns the funds backing a blocked receipt.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.receivePolicy.burn({
     *   receipt: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    burn: (
      options: receivePolicy.burn.Options,
    ) => Promise<receivePolicy.burn.ReturnType>
    /**
     * Burns the funds backing a blocked receipt and waits for the transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { receipt, ...event } = await client.receivePolicy.burnSync({
     *   receipt: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    burnSync: (
      options: receivePolicy.burnSync.Options,
    ) => Promise<receivePolicy.burnSync.ReturnType>
    /**
     * Claims blocked funds for a receipt.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.receivePolicy.claim({
     *   receipt: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    claim: (
      options: receivePolicy.claim.Options,
    ) => Promise<receivePolicy.claim.ReturnType>
    /**
     * Claims blocked funds for a receipt and waits for the transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { receipt, ...event } = await client.receivePolicy.claimSync({
     *   receipt: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    claimSync: (
      options: receivePolicy.claimSync.Options,
    ) => Promise<receivePolicy.claimSync.ReturnType>
    /**
     * Gets the receive policy configured for an account.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const policy = await client.receivePolicy.get({
     *   account: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The result.
     */
    get: (
      options: receivePolicy.get.Options,
    ) => Promise<receivePolicy.get.ReturnType>
    /**
     * Gets the blocked balance for an encoded receipt.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const blockedBalance = await client.receivePolicy.getBlockedBalance({
     *   receipt: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The result.
     */
    getBlockedBalance: (
      options: receivePolicy.getBlockedBalance.Options,
    ) => Promise<receivePolicy.getBlockedBalance.ReturnType>
    /**
     * Sets the receive policy for the calling account.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.receivePolicy.set({
     *   policy: 1,
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    set: (
      options: receivePolicy.set.Options,
    ) => Promise<receivePolicy.set.ReturnType>
    /**
     * Sets the receive policy for the calling account and waits for the transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { receipt, ...event } = await client.receivePolicy.setSync({
     *   policy: 1,
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    setSync: (
      options: receivePolicy.setSync.Options,
    ) => Promise<receivePolicy.setSync.ReturnType>
    /**
     * Checks whether a transfer or mint to a receiver is allowed by the receiver's receive policy.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const result = await client.receivePolicy.validate({
     *   from: '0x…',
     *   to: '0x…',
     *   token: '0x20c0000000000000000000000000000000000001',
     *   amount: 100n,
     * })
     * ```
     *
     * @param options - Options.
     * @returns The result.
     */
    validate: (
      options: receivePolicy.validate.Options,
    ) => Promise<receivePolicy.validate.ReturnType>
    /**
     * Watches for blocked transfer events.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const watcher = client.receivePolicy.watchBlocked()
     * watcher.onLogs((logs) => console.log(logs))
     * ```
     *
     * @param options - Options.
     * @returns A watcher handle.
     */
    watchBlocked: (
      options?: receivePolicy.watchBlocked.Options,
    ) => receivePolicy.watchBlocked.ReturnType
    /**
     * Watches for receipt burned events.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const watcher = client.receivePolicy.watchBurned()
     * watcher.onLogs((logs) => console.log(logs))
     * ```
     *
     * @param options - Options.
     * @returns A watcher handle.
     */
    watchBurned: (
      options?: receivePolicy.watchBurned.Options,
    ) => receivePolicy.watchBurned.ReturnType
    /**
     * Watches for receipt claimed events.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const watcher = client.receivePolicy.watchClaimed()
     * watcher.onLogs((logs) => console.log(logs))
     * ```
     *
     * @param options - Options.
     * @returns A watcher handle.
     */
    watchClaimed: (
      options?: receivePolicy.watchClaimed.Options,
    ) => receivePolicy.watchClaimed.ReturnType
    /**
     * Watches for receive policy update events.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const watcher = client.receivePolicy.watchUpdated()
     * watcher.onLogs((logs) => console.log(logs))
     * ```
     *
     * @param options - Options.
     * @returns A watcher handle.
     */
    watchUpdated: (
      options?: receivePolicy.watchUpdated.Options,
    ) => receivePolicy.watchUpdated.ReturnType
  }
  token: {
    /**
     * Approves a spender to transfer TIP-20 tokens on behalf of the caller.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.token.approve({
     *   amount: 100n,
     *   spender: '0x…',
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    approve: (
      options: token.approve.Options,
    ) => Promise<token.approve.ReturnType>
    /**
     * Approves a spender to transfer TIP-20 tokens on behalf of the caller, and
     * waits for the transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { receipt, ...event } = await client.token.approveSync({
     *   amount: 100n,
     *   spender: '0x…',
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    approveSync: (
      options: token.approveSync.Options,
    ) => Promise<token.approveSync.ReturnType>
    /**
     * Burns TIP-20 tokens from the caller's balance.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.token.burn({
     *   amount: 100n,
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    burn: (options: token.burn.Options) => Promise<token.burn.ReturnType>
    /**
     * Burns TIP-20 tokens from a blocked address.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.token.burnBlocked({
     *   amount: 100n,
     *   from: '0x…',
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    burnBlocked: (
      options: token.burnBlocked.Options,
    ) => Promise<token.burnBlocked.ReturnType>
    /**
     * Burns TIP-20 tokens from a blocked address, and waits for the transaction to
     * be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { receipt, ...event } = await client.token.burnBlockedSync({
     *   amount: 100n,
     *   from: '0x…',
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    burnBlockedSync: (
      options: token.burnBlockedSync.Options,
    ) => Promise<token.burnBlockedSync.ReturnType>
    /**
     * Burns TIP-20 tokens from the caller's balance, and waits for the transaction
     * to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { receipt, ...event } = await client.token.burnSync({
     *   amount: 100n,
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    burnSync: (
      options: token.burnSync.Options,
    ) => Promise<token.burnSync.ReturnType>
    /**
     * Changes the transfer policy ID for a TIP-20 token.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.token.changeTransferPolicy({
     *   policyId: 1n,
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    changeTransferPolicy: (
      options: token.changeTransferPolicy.Options,
    ) => Promise<token.changeTransferPolicy.ReturnType>
    /**
     * Changes the transfer policy ID for a TIP-20 token, and waits for the
     * transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { receipt, ...event } = await client.token.changeTransferPolicySync({
     *   policyId: 1n,
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    changeTransferPolicySync: (
      options: token.changeTransferPolicySync.Options,
    ) => Promise<token.changeTransferPolicySync.ReturnType>
    /**
     * Creates a new TIP-20 token.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.token.create({
     *   currency: 'USD',
     *   logoURI: 'https://example.com/token.svg',
     *   name: 'My Token',
     *   symbol: 'MTK',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    create: (
      options: token.create.Options<account>,
    ) => Promise<token.create.ReturnType>
    /**
     * Creates a new TIP-20 token, and waits for the transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { receipt, ...event } = await client.token.createSync({
     *   currency: 'USD',
     *   logoURI: 'https://example.com/token.svg',
     *   name: 'My Token',
     *   symbol: 'MTK',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    createSync: (
      options: token.createSync.Options<account>,
    ) => Promise<token.createSync.ReturnType>
    /**
     * Gets the TIP-20 allowance a spender has over an account's tokens.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   transport: http(),
     * })
     *
     * const allowance = await client.token.getAllowance({
     *   account: '0x…',
     *   spender: '0x…',
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The allowance, in base units and human-readable form.
     */
    getAllowance: (
      options: token.getAllowance.Options,
    ) => Promise<token.getAllowance.ReturnType>
    /**
     * Gets the TIP-20 token balance of an account.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const balance = await client.token.getBalance({
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The token balance, in base units and human-readable form.
     */
    getBalance: (
      options: token.getBalance.Options,
    ) => Promise<token.getBalance.ReturnType>
    /**
     * Gets TIP-20 token metadata including name, symbol, logo URI, currency,
     * decimals, and total supply.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   transport: http(),
     * })
     *
     * const metadata = await client.token.getMetadata({
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The token metadata.
     */
    getMetadata: (
      options: token.getMetadata.Options,
    ) => Promise<token.getMetadata.ReturnType>
    /**
     * Gets the admin role for a specific role in a TIP-20 token.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   transport: http(),
     * })
     *
     * const adminRole = await client.token.getRoleAdmin({
     *   role: 'issuer',
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The admin role hash.
     */
    getRoleAdmin: (
      options: token.getRoleAdmin.Options,
    ) => Promise<token.getRoleAdmin.ReturnType>
    /**
     * Gets the total supply of a TIP-20 token.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   transport: http(),
     * })
     *
     * const totalSupply = await client.token.getTotalSupply({
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The token total supply, in base units and human-readable form.
     */
    getTotalSupply: (
      options: token.getTotalSupply.Options,
    ) => Promise<token.getTotalSupply.ReturnType>
    /**
     * Grants roles for a TIP-20 token.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.token.grantRoles({
     *   roles: ['issuer'],
     *   to: '0x…',
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    grantRoles: (
      options: token.grantRoles.Options,
    ) => Promise<token.grantRoles.ReturnType>
    /**
     * Grants roles for a TIP-20 token, and waits for the transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { receipt, value } = await client.token.grantRolesSync({
     *   roles: ['issuer'],
     *   to: '0x…',
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    grantRolesSync: (
      options: token.grantRolesSync.Options,
    ) => Promise<token.grantRolesSync.ReturnType>
    /**
     * Checks if an account has a specific role for a TIP-20 token.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hasRole = await client.token.hasRole({
     *   role: 'issuer',
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns Whether the account has the role.
     */
    hasRole: (
      options: token.hasRole.Options,
    ) => Promise<token.hasRole.ReturnType>
    /**
     * Mints TIP-20 tokens to an address.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.token.mint({
     *   amount: 100n,
     *   to: '0x…',
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    mint: (options: token.mint.Options) => Promise<token.mint.ReturnType>
    /**
     * Mints TIP-20 tokens to an address, and waits for the transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { receipt, ...event } = await client.token.mintSync({
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    mintSync: (
      options: token.mintSync.Options,
    ) => Promise<token.mintSync.ReturnType>
    /**
     * Pauses a TIP-20 token.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.token.pause({
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    pause: (options: token.pause.Options) => Promise<token.pause.ReturnType>
    /**
     * Pauses a TIP-20 token, and waits for the transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { receipt, ...event } = await client.token.pauseSync({
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    pauseSync: (
      options: token.pauseSync.Options,
    ) => Promise<token.pauseSync.ReturnType>
    /**
     * Prepares a quote token update for a TIP-20 token.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.token.prepareUpdateQuoteToken({
     *   quoteToken: '0x20c0000000000000000000000000000000000002',
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    prepareUpdateQuoteToken: (
      options: token.prepareUpdateQuoteToken.Options,
    ) => Promise<token.prepareUpdateQuoteToken.ReturnType>
    /**
     * Prepares a quote token update for a TIP-20 token, and waits for the
     * transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { receipt, ...event } = await client.token.prepareUpdateQuoteTokenSync({
     *   quoteToken: '0x20c0000000000000000000000000000000000002',
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    prepareUpdateQuoteTokenSync: (
      options: token.prepareUpdateQuoteTokenSync.Options,
    ) => Promise<token.prepareUpdateQuoteTokenSync.ReturnType>
    /**
     * Renounces roles for a TIP-20 token.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.token.renounceRoles({
     *   roles: ['issuer'],
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    renounceRoles: (
      options: token.renounceRoles.Options,
    ) => Promise<token.renounceRoles.ReturnType>
    /**
     * Renounces roles for a TIP-20 token, and waits for the transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { receipt, value } = await client.token.renounceRolesSync({
     *   roles: ['issuer'],
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    renounceRolesSync: (
      options: token.renounceRolesSync.Options,
    ) => Promise<token.renounceRolesSync.ReturnType>
    /**
     * Revokes roles for a TIP-20 token.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.token.revokeRoles({
     *   roles: ['issuer'],
     *   from: '0x…',
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    revokeRoles: (
      options: token.revokeRoles.Options,
    ) => Promise<token.revokeRoles.ReturnType>
    /**
     * Revokes roles for a TIP-20 token, and waits for the transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { receipt, value } = await client.token.revokeRolesSync({
     *   roles: ['issuer'],
     *   from: '0x…',
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    revokeRolesSync: (
      options: token.revokeRolesSync.Options,
    ) => Promise<token.revokeRolesSync.ReturnType>
    /**
     * Sets the admin role for a specific role in a TIP-20 token.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.token.setRoleAdmin({
     *   adminRole: 'admin',
     *   role: 'issuer',
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    setRoleAdmin: (
      options: token.setRoleAdmin.Options,
    ) => Promise<token.setRoleAdmin.ReturnType>
    /**
     * Sets the admin role for a specific role in a TIP-20 token, and waits for the transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { receipt, ...event } = await client.token.setRoleAdminSync({
     *   adminRole: 'admin',
     *   role: 'issuer',
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    setRoleAdminSync: (
      options: token.setRoleAdminSync.Options,
    ) => Promise<token.setRoleAdminSync.ReturnType>
    /**
     * Sets the supply cap for a TIP-20 token.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.token.setSupplyCap({
     *   supplyCap: 1_000_000n,
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    setSupplyCap: (
      options: token.setSupplyCap.Options,
    ) => Promise<token.setSupplyCap.ReturnType>
    /**
     * Sets the supply cap for a TIP-20 token, and waits for the transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { receipt, ...event } = await client.token.setSupplyCapSync({
     *   supplyCap: 1_000_000n,
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    setSupplyCapSync: (
      options: token.setSupplyCapSync.Options,
    ) => Promise<token.setSupplyCapSync.ReturnType>
    /**
     * Transfers TIP-20 tokens to another address.
     *
     * Pass `from` to transfer on behalf of another address using an allowance
     * (calls `transferFrom`); otherwise transfers from the caller (calls
     * `transfer`). Pass `memo` to use the memo-carrying transfer function.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.token.transfer({
     *   amount: 100n,
     *   to: '0x…',
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    transfer: (
      options: token.transfer.Options,
    ) => Promise<token.transfer.ReturnType>
    /**
     * Transfers TIP-20 tokens to another address, and waits for the transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { receipt, ...event } = await client.token.transferSync({
     *   amount: 100n,
     *   to: '0x…',
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    transferSync: (
      options: token.transferSync.Options,
    ) => Promise<token.transferSync.ReturnType>
    /**
     * Unpauses a TIP-20 token.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.token.unpause({
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    unpause: (
      options: token.unpause.Options,
    ) => Promise<token.unpause.ReturnType>
    /**
     * Unpauses a TIP-20 token, and waits for the transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { receipt, ...event } = await client.token.unpauseSync({
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    unpauseSync: (
      options: token.unpauseSync.Options,
    ) => Promise<token.unpauseSync.ReturnType>
    /**
     * Completes a prepared quote token update for a TIP-20 token.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.token.updateQuoteToken({
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    updateQuoteToken: (
      options: token.updateQuoteToken.Options,
    ) => Promise<token.updateQuoteToken.ReturnType>
    /**
     * Completes a prepared quote token update for a TIP-20 token, and waits for
     * the transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { receipt, ...event } = await client.token.updateQuoteTokenSync({
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    updateQuoteTokenSync: (
      options: token.updateQuoteTokenSync.Options,
    ) => Promise<token.updateQuoteTokenSync.ReturnType>
    /**
     * Watches TIP-20 `RoleAdminUpdated` events for a token.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const watcher = client.token.watchAdminRole({
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * watcher.onLogs((logs) => console.log(logs))
     * ```
     *
     * @param options - Options.
     * @returns A watcher handle.
     */
    watchAdminRole: (
      options: token.watchAdminRole.Options,
    ) => token.watchAdminRole.ReturnType
    /**
     * Watches TIP-20 `Approval` events for a token.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const watcher = client.token.watchApprove({
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * watcher.onLogs((logs) => console.log(logs))
     * ```
     *
     * @param options - Options.
     * @returns A watcher handle.
     */
    watchApprove: (
      options: token.watchApprove.Options,
    ) => token.watchApprove.ReturnType
    /**
     * Watches TIP-20 `Burn` events for a token.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const watcher = client.token.watchBurn({
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * watcher.onLogs((logs) => console.log(logs))
     * ```
     *
     * @param options - Options.
     * @returns A watcher handle.
     */
    watchBurn: (options: token.watchBurn.Options) => token.watchBurn.ReturnType
    /**
     * Watches TIP-20 `TokenCreated` events from the token factory.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const watcher = client.token.watchCreate({})
     * watcher.onLogs((logs) => console.log(logs))
     * ```
     *
     * @param options - Options.
     * @returns A watcher handle.
     */
    watchCreate: (
      options: token.watchCreate.Options,
    ) => token.watchCreate.ReturnType
    /**
     * Watches TIP-20 `Mint` events for a token.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const watcher = client.token.watchMint({
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * watcher.onLogs((logs) => console.log(logs))
     * ```
     *
     * @param options - Options.
     * @returns A watcher handle.
     */
    watchMint: (options: token.watchMint.Options) => token.watchMint.ReturnType
    /**
     * Watches TIP-20 `RoleMembershipUpdated` events for a token.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const watcher = client.token.watchRole({
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * watcher.onLogs((logs) => console.log(logs))
     * ```
     *
     * @param options - Options.
     * @returns A watcher handle.
     */
    watchRole: (options: token.watchRole.Options) => token.watchRole.ReturnType
    /**
     * Watches TIP-20 `Transfer` events for a token.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const watcher = client.token.watchTransfer({
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * watcher.onLogs((logs) => console.log(logs))
     * ```
     *
     * @param options - Options.
     * @returns A watcher handle.
     */
    watchTransfer: (
      options: token.watchTransfer.Options,
    ) => token.watchTransfer.ReturnType
    /**
     * Watches TIP-20 quote token update events for a token.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const watcher = client.token.watchUpdateQuoteToken({
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * watcher.onLogs((logs) => console.log(logs))
     * ```
     *
     * @param options - Options.
     * @returns A watcher handle.
     */
    watchUpdateQuoteToken: (
      options: token.watchUpdateQuoteToken.Options,
    ) => token.watchUpdateQuoteToken.ReturnType
  }
  validator: {
    /**
     * add
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.validator.add({
     *   newValidatorAddress: '0x…',
     *   publicKey: '0x…',
     *   active: true,
     *   inboundAddress: '192.168.1.1:8080',
     *   outboundAddress: '192.168.1.1:8080',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    add: (options: validator.add.Options) => Promise<validator.add.ReturnType>
    /**
     * Adds a new validator, and waits for the transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { receipt, ...event } = await client.validator.addSync({
     *   newValidatorAddress: '0x…',
     *   publicKey: '0x…',
     *   active: true,
     *   inboundAddress: '192.168.1.1:8080',
     *   outboundAddress: '192.168.1.1:8080',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    addSync: (
      options: validator.addSync.Options,
    ) => Promise<validator.addSync.ReturnType>
    /**
     * changeOwner
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.validator.changeOwner({
     *   newOwner: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    changeOwner: (
      options: validator.changeOwner.Options,
    ) => Promise<validator.changeOwner.ReturnType>
    /**
     * Changes the owner of the validator config precompile, and waits for the transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { receipt, ...event } = await client.validator.changeOwnerSync({
     *   newOwner: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    changeOwnerSync: (
      options: validator.changeOwnerSync.Options,
    ) => Promise<validator.changeOwnerSync.ReturnType>
    /**
     * changeStatus
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.validator.changeStatus({
     *   validator: '0x…',
     *   active: false,
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    changeStatus: (
      options: validator.changeStatus.Options,
    ) => Promise<validator.changeStatus.ReturnType>
    /**
     * Changes validator active status, and waits for the transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { receipt, ...event } = await client.validator.changeStatusSync({
     *   validator: '0x…',
     *   active: false,
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    changeStatusSync: (
      options: validator.changeStatusSync.Options,
    ) => Promise<validator.changeStatusSync.ReturnType>
    /**
     * Gets validator information by address.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const policy = await client.validator.get({
     *   account: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The result.
     */
    get: (options: validator.get.Options) => Promise<validator.get.ReturnType>
    /**
     * Gets a validator address by index.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const byIndex = await client.validator.getByIndex({
     *   index: 0n,
     * })
     * ```
     *
     * @param options - Options.
     * @returns The result.
     */
    getByIndex: (
      options: validator.getByIndex.Options,
    ) => Promise<validator.getByIndex.ReturnType>
    /**
     * Gets the total number of validators.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const count = await client.validator.getCount()
     * ```
     *
     * @param options - Options.
     * @returns The result.
     */
    getCount: (
      options?: validator.getCount.Options,
    ) => Promise<validator.getCount.ReturnType>
    /**
     * Gets the next epoch for a full DKG ceremony.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const nextFullDkgCeremony = await client.validator.getNextFullDkgCeremony()
     * ```
     *
     * @param options - Options.
     * @returns The result.
     */
    getNextFullDkgCeremony: (
      options?: validator.getNextFullDkgCeremony.Options,
    ) => Promise<validator.getNextFullDkgCeremony.ReturnType>
    /**
     * Gets the validator config owner.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const owner = await client.validator.getOwner()
     * ```
     *
     * @param options - Options.
     * @returns The result.
     */
    getOwner: (
      options?: validator.getOwner.Options,
    ) => Promise<validator.getOwner.ReturnType>
    /**
     * Gets the complete set of validators.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const result = await client.validator.list()
     * ```
     *
     * @param options - Options.
     * @returns The result.
     */
    list: (
      options?: validator.list.Options,
    ) => Promise<validator.list.ReturnType>
    /**
     * setNextFullDkgCeremony
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.validator.setNextFullDkgCeremony({
     *   epoch: 10n,
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    setNextFullDkgCeremony: (
      options: validator.setNextFullDkgCeremony.Options,
    ) => Promise<validator.setNextFullDkgCeremony.ReturnType>
    /**
     * Sets the next epoch for a full DKG ceremony, and waits for the transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { receipt, ...event } = await client.validator.setNextFullDkgCeremonySync({
     *   epoch: 10n,
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    setNextFullDkgCeremonySync: (
      options: validator.setNextFullDkgCeremonySync.Options,
    ) => Promise<validator.setNextFullDkgCeremonySync.ReturnType>
    /**
     * update
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.validator.update({
     *   validator: '0x…',
     *   publicKey: '0x…',
     *   inboundAddress: '192.168.1.1:8080',
     *   outboundAddress: '192.168.1.1:8080',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    update: (
      options: validator.update.Options,
    ) => Promise<validator.update.ReturnType>
    /**
     * Updates validator information, and waits for the transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { receipt, ...event } = await client.validator.updateSync({
     *   validator: '0x…',
     *   publicKey: '0x…',
     *   inboundAddress: '192.168.1.1:8080',
     *   outboundAddress: '192.168.1.1:8080',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and event data.
     */
    updateSync: (
      options: validator.updateSync.Options,
    ) => Promise<validator.updateSync.ReturnType>
  }
  virtualAddress: {
    /**
     * Gets the master address for a given master ID.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const address = await client.virtualAddress.getMasterAddress({
     *   masterId: '0xdeadbeef',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The master address, or null if unregistered.
     */
    getMasterAddress: (
      options: virtualAddress.getMasterAddress.Options,
    ) => Promise<virtualAddress.getMasterAddress.ReturnType>
    /**
     * Registers a virtual master address.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.virtualAddress.registerMaster({
     *   salt: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    registerMaster: (
      options: virtualAddress.registerMaster.Options,
    ) => Promise<virtualAddress.registerMaster.ReturnType>
    /**
     * Registers a virtual master address, and waits for the transaction to be
     * confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const { receipt, masterAddress, masterId } =
     *   await client.virtualAddress.registerMasterSync({
     *     salt: '0x…',
     *   })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt and extracted event data.
     */
    registerMasterSync: (
      options: virtualAddress.registerMasterSync.Options,
    ) => Promise<virtualAddress.registerMasterSync.ReturnType>
    /**
     * Resolves a virtual address to its master address.
     *
     * - Non-virtual addresses are returned unchanged.
     * - Virtual addresses with a registered master return the master address.
     * - Virtual addresses with an unregistered master return null.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const recipient = await client.virtualAddress.resolve({
     *   address: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The resolved address, or null if virtual and unregistered.
     */
    resolve: (
      options: virtualAddress.resolve.Options,
    ) => Promise<virtualAddress.resolve.ReturnType>
  }
  wallet: {
    /**
     * Opens the wallet deposit flow with optional pre-filled deposit fields.
     *
     * @example
     * ```ts
     * import { Client, custom } from 'viem/tempo'
     *
     * const client = Client.create({
     *   transport: custom(window.ethereum!),
     * })
     *
     * const result = await client.wallet.deposit({
     *   amount: '1.5',
     *   token: 'pathusd',
     * })
     * ```
     *
     * @param options - Options.
     * @returns Receipts for onchain deposit operations, when applicable.
     */
    deposit: (
      options?: wallet.deposit.Options,
    ) => Promise<wallet.deposit.ReturnType>
    /**
     * Opens the wallet swap flow with optional pre-filled swap fields.
     *
     * @example
     * ```ts
     * import { Client, custom } from 'viem/tempo'
     *
     * const client = Client.create({
     *   transport: custom(window.ethereum!),
     * })
     *
     * const { receipt } = await client.wallet.swap({
     *   amount: '1.5',
     *   token: '0x…',
     *   type: 'sell',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The submitted swap receipt.
     */
    swap: (options?: wallet.swap.Options) => Promise<wallet.swap.ReturnType>
    /**
     * Transfers a TIP-20 token. Discriminated on `editable`:
     *
     * - omitted or `false` (default): read-only. Uses an access key when one
     *   matches, otherwise falls back to a confirm dialog.
     * - `true`: editable. Opens the wallet send UI with the supplied fields
     *   pre-filled for the user to confirm or edit before signing.
     *
     * @example
     * ```ts
     * import { Client, custom } from 'viem/tempo'
     *
     * const client = Client.create({
     *   transport: custom(window.ethereum!),
     * })
     *
     * const { receipt } = await client.wallet.transfer({
     *   amount: '1.5',
     *   to: '0x…',
     *   token: '0x…',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The submitted transfer receipt and chain ID.
     */
    transfer: (
      options: wallet.transfer.Options,
    ) => Promise<wallet.transfer.ReturnType>
  }
  zone: {
    /**
     * Deposits tokens into a zone on the parent Tempo chain.
     *
     * Batches approve and deposit into a single transaction.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.zone.deposit({
     *   amount: 100n,
     *   token: '0x20c0000000000000000000000000000000000001',
     *   zoneId: 7,
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    deposit: (
      options: zone.deposit.Options<account>,
    ) => Promise<zone.deposit.ReturnType>
    /**
     * Deposits tokens into a zone on the parent Tempo chain, and waits for
     * the transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const result = await client.zone.depositSync({
     *   amount: 100n,
     *   token: '0x20c0000000000000000000000000000000000001',
     *   zoneId: 7,
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt.
     */
    depositSync: (
      options: zone.depositSync.Options<account>,
    ) => Promise<zone.depositSync.ReturnType>
    /**
     * Deposits tokens into a zone on the parent Tempo chain with encrypted
     * recipient and memo.
     *
     * Batches approve and depositEncrypted into a single transaction.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.zone.encryptedDeposit({
     *   amount: 100n,
     *   token: '0x20c0000000000000000000000000000000000001',
     *   zoneId: 7,
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    encryptedDeposit: (
      options: zone.encryptedDeposit.Options<account>,
    ) => Promise<zone.encryptedDeposit.ReturnType>
    /**
     * Deposits tokens into a zone on the parent Tempo chain with encrypted
     * recipient and memo, and waits for the transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const result = await client.zone.encryptedDepositSync({
     *   amount: 100n,
     *   token: '0x20c0000000000000000000000000000000000001',
     *   zoneId: 7,
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt.
     */
    encryptedDepositSync: (
      options: zone.encryptedDepositSync.Options<account>,
    ) => Promise<zone.encryptedDepositSync.ReturnType>
    /**
     * Gets the active sequencer encryption key for a zone.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const { keyIndex, publicKey } = await client.zone.getEncryptionKey({
     *   zoneId: 7,
     * })
     * ```
     *
     * @param options - Options.
     * @returns The active encryption key and its zero-based index.
     */
    /** Gets a Zone portal's configuration and metadata. */
    getPortalInfo: (
      options: zone.getPortalInfo.Options,
    ) => Promise<zone.getPortalInfo.ReturnType>
    getEncryptionKey: (
      options: zone.getEncryptionKey.Options,
    ) => Promise<zone.getEncryptionKey.ReturnType>
    /**
     * Returns the authenticated account address and authorization token
     * expiry.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const info = await client.zone.getAuthorizationTokenInfo()
     * ```
     *
     * @param options - Options.
     * @returns Authorization token info.
     */
    getAuthorizationTokenInfo: (
      options?: zone.getAuthorizationTokenInfo.Options,
    ) => Promise<zone.getAuthorizationTokenInfo.ReturnType>
    /**
     * Returns the fee required for a withdrawal from a zone, given a callback
     * gas limit.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const fee = await client.zone.getWithdrawalFee()
     * ```
     *
     * @param options - Options.
     * @returns The withdrawal fee.
     */
    getWithdrawalFee: (
      options?: zone.getWithdrawalFee.Options,
    ) => Promise<zone.getWithdrawalFee.ReturnType>
    /**
     * Returns the current zone metadata.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const info = await client.zone.getZoneInfo()
     * ```
     *
     * @param options - Options.
     * @returns Zone metadata.
     */
    getZoneInfo: (
      options?: zone.getZoneInfo.Options,
    ) => Promise<zone.getZoneInfo.ReturnType>
    /**
     * Requests a verifiable withdrawal from a zone to the parent Tempo chain
     * via the ZoneOutbox contract.
     *
     * Includes a `revealTo` public key so the sequencer can encrypt the
     * withdrawal details.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.zone.requestVerifiableWithdrawal({
     *   amount: 100n,
     *   revealTo: '0x02…',
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    requestVerifiableWithdrawal: (
      options: zone.requestVerifiableWithdrawal.Options<account>,
    ) => Promise<zone.requestVerifiableWithdrawal.ReturnType>
    /**
     * Requests a verifiable withdrawal from a zone to the parent Tempo chain,
     * and waits for the transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const result = await client.zone.requestVerifiableWithdrawalSync({
     *   amount: 100n,
     *   revealTo: '0x02…',
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt.
     */
    requestVerifiableWithdrawalSync: (
      options: zone.requestVerifiableWithdrawalSync.Options<account>,
    ) => Promise<zone.requestVerifiableWithdrawalSync.ReturnType>
    /**
     * Requests a withdrawal from a zone to the parent Tempo chain via the
     * ZoneOutbox contract.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const hash = await client.zone.requestWithdrawal({
     *   amount: 100n,
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction hash.
     */
    requestWithdrawal: (
      options: zone.requestWithdrawal.Options<account>,
    ) => Promise<zone.requestWithdrawal.ReturnType>
    /**
     * Requests a withdrawal from a zone to the parent Tempo chain, and waits
     * for the transaction to be confirmed.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const result = await client.zone.requestWithdrawalSync({
     *   amount: 100n,
     *   token: '0x20c0000000000000000000000000000000000001',
     * })
     * ```
     *
     * @param options - Options.
     * @returns The transaction receipt.
     */
    requestWithdrawalSync: (
      options: zone.requestWithdrawalSync.Options<account>,
    ) => Promise<zone.requestWithdrawalSync.ReturnType>
    /**
     * Signs a zone authorization token and stores it for the zone HTTP
     * transport.
     *
     * @example
     * ```ts
     * import { Account, Client, http } from 'viem/tempo'
     *
     * const client = Client.create({
     *   account: Account.fromSecp256k1('0x…'),
     *   transport: http(),
     * })
     *
     * const result = await client.zone.signAuthorizationToken()
     * ```
     *
     * @param options - Options.
     * @returns The authentication object and serialized token.
     */
    signAuthorizationToken: (
      options?: zone.signAuthorizationToken.Options<account>,
    ) => Promise<zone.signAuthorizationToken.ReturnType>
    /**
     * Waits for a zone to import a Tempo block.
     *
     * @example
     * ```ts
     * import { Client, http } from 'viem/tempo'
     *
     * const client = Client.create({ transport: http() })
     *
     * const info = await client.zone.waitForTempoBlock({
     *   tempoBlockNumber: 42n,
     * })
     * ```
     *
     * @param options - Tempo block number and polling options.
     * @returns Zone metadata after the block has been imported.
     */
    waitForTempoBlock: (
      options: zone.waitForTempoBlock.Options,
    ) => Promise<zone.waitForTempoBlock.ReturnType>
  }
} & ([chain, account] extends [unknown, unknown] ? unknown : never)
