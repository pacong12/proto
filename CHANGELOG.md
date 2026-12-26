# Changelog

## [0.32.0](https://github.com/pacong12/proto/compare/v0.31.0...v0.32.0) (2026-12-26)


### Features

* **frontoffice:** store launch logos as https URLs aggregators can open ([#421](https://github.com/pacong12/proto/issues/421)) ([dc757ef](https://github.com/pacong12/proto/commit/dc757efccdcbf2d1df5afcbb79f2096dc743609f))

## [0.31.0](https://github.com/pacong12/proto/compare/v0.30.0...v0.31.0) (2026-12-26)


### Features

* **contracts:** aggregator-readable token metadata and a tax locked at launch ([#416](https://github.com/pacong12/proto/issues/416)) ([38169bd](https://github.com/pacong12/proto/commit/38169bd9aff863ad8c82e83a86bfcf36093290ce))
* **shared-types:** move Ink launches to the second stack and keep first-stack tokens on their hook ([#419](https://github.com/pacong12/proto/issues/419)) ([8e46535](https://github.com/pacong12/proto/commit/8e465350602e19e1ddbea8459e00a4a7b2e1944a))


### Bug Fixes

* **api:** keep hidden tokens in the scans indexers and keepers use ([#418](https://github.com/pacong12/proto/issues/418)) ([55ca07b](https://github.com/pacong12/proto/commit/55ca07b06e8807fa125cec80383b29ab868a1b67))

## [0.30.0](https://github.com/pacong12/proto/compare/v0.29.0...v0.30.0) (2026-12-26)


### Features

* **api:** hide tokens listed in HIDDEN_TOKENS from listings and token pages ([#415](https://github.com/pacong12/proto/issues/415)) ([dbdfcd0](https://github.com/pacong12/proto/commit/dbdfcd0b31fb0abb093a020b77282ec86bedacfa))


### Bug Fixes

* **api:** price untraded in-pool v4 tokens at their opening price ([#414](https://github.com/pacong12/proto/issues/414)) ([b63cd14](https://github.com/pacong12/proto/commit/b63cd149011ed548ec8c93e68324cc3e353a5bab))

## [0.29.0](https://github.com/pacong12/proto/compare/v0.28.0...v0.29.0) (2026-12-26)


### Features

* **contracts:** add the Ink in-pool v4 launch factory ([#408](https://github.com/pacong12/proto/issues/408)) ([38eac0d](https://github.com/pacong12/proto/commit/38eac0d7af23a81b42a245ce445772fbc1683acb))
* **shared-types:** add the Ink network, disabled until its factory is set ([#409](https://github.com/pacong12/proto/issues/409)) ([d7fd2ec](https://github.com/pacong12/proto/commit/d7fd2ec753f479a6c47e9c6754b94468a30a1d71))
* **shared-types:** default the Ink mainnet contract addresses ([#411](https://github.com/pacong12/proto/issues/411)) ([9685664](https://github.com/pacong12/proto/commit/968566416c802b281ad7b90d9b6672b7ca64032f))

## [0.28.0](https://github.com/pacong12/proto/compare/v0.27.0...v0.28.0) (2026-12-15)


### Features

* **contracts:** add referral rewards claims with a cumulative Merkle root ([#405](https://github.com/pacong12/proto/issues/405)) ([913ae0c](https://github.com/pacong12/proto/commit/913ae0cf3dfc7310769f8d377eafdfda1b0107fb))
* **frontoffice:** add a referrals page with earnings, claims and race standings ([#404](https://github.com/pacong12/proto/issues/404)) ([d7adb08](https://github.com/pacong12/proto/commit/d7adb0850361f3dc73e5e6957150488f0857b9eb))


### Bug Fixes

* **api:** pin uploads as CIDv1 and warn when IPFS pinning is off ([#403](https://github.com/pacong12/proto/issues/403)) ([005ba34](https://github.com/pacong12/proto/commit/005ba34e243ed97678d95b4210b949d89bb17d29))

## [0.27.0](https://github.com/pacong12/proto/compare/v0.26.0...v0.27.0) (2026-12-15)


### Features

* **api:** add a share card for every token and use it as the link preview ([#401](https://github.com/pacong12/proto/issues/401)) ([73b77a6](https://github.com/pacong12/proto/commit/73b77a6f83b54526587a1cb5c5fc133c2c163770))
* **api:** add a weekly and monthly leaderboard of traders, creators and referrers ([#400](https://github.com/pacong12/proto/issues/400)) ([5632abd](https://github.com/pacong12/proto/commit/5632abdcc6c52098614724449fbb12e634446c68))
* **api:** let creator groups track goton tokens with the Telegram bot ([#398](https://github.com/pacong12/proto/issues/398)) ([3778078](https://github.com/pacong12/proto/commit/3778078ffeb83396f44e2fa31decf7329f2604d9))
* **frontoffice:** mark the official $GOTON and warn on copycat GOTON tokens ([#399](https://github.com/pacong12/proto/issues/399)) ([5edfcca](https://github.com/pacong12/proto/commit/5edfcca8d76cf89820afa829563ee1f917d49a65))

## [0.26.0](https://github.com/pacong12/proto/compare/v0.25.1...v0.26.0) (2026-12-14)


### Features

* **api:** add referral rewards accrual and show earnings on the profile ([#394](https://github.com/pacong12/proto/issues/394)) ([6cd7750](https://github.com/pacong12/proto/commit/6cd7750c4bec0176bd805b7bf1c5ddddb6f2e691))


### Bug Fixes

* **infra:** pass the referral reward settings to the api container ([#396](https://github.com/pacong12/proto/issues/396)) ([a0a8573](https://github.com/pacong12/proto/commit/a0a857343dcc30200dde61e8a1aed5ba8e49fe18))

## [0.25.1](https://github.com/pacong12/proto/compare/v0.25.0...v0.25.1) (2026-12-13)


### Bug Fixes

* **api:** never skip an indexer range on rate limits or timeouts ([#391](https://github.com/pacong12/proto/issues/391)) ([a60f7e4](https://github.com/pacong12/proto/commit/a60f7e443eab7aba6673c83246b8ad3fdf597b67))

## [0.25.0](https://github.com/pacong12/proto/compare/v0.24.0...v0.25.0) (2026-12-13)


### Features

* **frontoffice:** add the goton Telegram Mini App ([#389](https://github.com/pacong12/proto/issues/389)) ([1b2924b](https://github.com/pacong12/proto/commit/1b2924b96a48794646d263ab227b76445153f976))


### Bug Fixes

* **api:** set follows from an explicit intent so an unfollow sticks ([#388](https://github.com/pacong12/proto/issues/388)) ([fcfcd5e](https://github.com/pacong12/proto/commit/fcfcd5e2e3bc566c27389ea5d04380b48a12f42b))

## [0.24.0](https://github.com/pacong12/proto/compare/v0.23.0...v0.24.0) (2026-12-13)


### ⚠ BREAKING CHANGES

* **contracts:** emergencyWithdrawFromCurve(address curve) drops the recipient argument. Takes effect with the next factory deployment; the ABI packages keep the live signature until then.

### Features

* **api:** copy encrypted database backups to Cloudflare R2 ([#380](https://github.com/pacong12/proto/issues/380)) ([c38865b](https://github.com/pacong12/proto/commit/c38865b56d1a4628ba9b3cb5e9d4785bfa3882f1)), closes [#367](https://github.com/pacong12/proto/issues/367)
* **api:** mark the Robinhood Chain GOTON as the main token in the bot and docs ([#385](https://github.com/pacong12/proto/issues/385)) ([7ff7ae1](https://github.com/pacong12/proto/commit/7ff7ae1a5444c3b57954590602fbb7e0768fd26e))
* **security:** EIP-4361 sign-in with a server nonce, and session-bound referrals ([#381](https://github.com/pacong12/proto/issues/381)) ([b70f283](https://github.com/pacong12/proto/commit/b70f283b1f30b8f8f7467da02ba78b4d822d1e23))


### Bug Fixes

* **contracts:** restrict emergency withdrawals, check int128 casts and add hook invariants ([#383](https://github.com/pacong12/proto/issues/383)) ([9c8c87d](https://github.com/pacong12/proto/commit/9c8c87d9712b498dc26fec0e2471fe7d7b3b7ec2))
* **security:** require a wallet session and daily quotas for IPFS uploads ([#378](https://github.com/pacong12/proto/issues/378)) ([cf08317](https://github.com/pacong12/proto/commit/cf08317909f924fb38ceb79ffe9dafbf4754e95e)), closes [#364](https://github.com/pacong12/proto/issues/364)

## [0.23.0](https://github.com/pacong12/proto/compare/v0.22.0...v0.23.0) (2026-12-12)


### Features

* **api:** add a daily digest, topic alerts and /token to the Telegram bot ([#360](https://github.com/pacong12/proto/issues/360)) ([2901515](https://github.com/pacong12/proto/commit/2901515cb56aa846048f43ad9b2e32087a8ad0a5))

## [0.22.0](https://github.com/pacong12/proto/compare/v0.21.0...v0.22.0) (2026-12-11)


### Features

* **api:** add the goton Telegram community bot ([#355](https://github.com/pacong12/proto/issues/355)) ([b3b6d59](https://github.com/pacong12/proto/commit/b3b6d5930e4b2d6a2c901c90718485c87a0b63ba))
* **frontoffice:** link the goton Telegram community ([#356](https://github.com/pacong12/proto/issues/356)) ([9d9014c](https://github.com/pacong12/proto/commit/9d9014c87c591b9cfc3ee2462ed11ae3bed112be))

## [0.21.0](https://github.com/pacong12/proto/compare/v0.20.0...v0.21.0) (2026-12-11)


### Features

* **frontoffice:** add a community chat and discussion board ([#354](https://github.com/pacong12/proto/issues/354)) ([db79779](https://github.com/pacong12/proto/commit/db79779d5a0f5a631a932e1f2493e3faed66f471))

## [0.20.0](https://github.com/pacong12/proto/compare/v0.19.3...v0.20.0) (2026-12-11)


### Features

* **frontoffice:** link the public Goton-Labs repository from the site and docs ([#349](https://github.com/pacong12/proto/issues/349)) ([7967aa9](https://github.com/pacong12/proto/commit/7967aa9a217201311d514fea570c5e6fb230db75))

## [0.19.3](https://github.com/pacong12/proto/compare/v0.19.2...v0.19.3) (2026-12-11)


### Documentation

* **docs:** list Elysium and the official $GOTON tokens in the public README ([#347](https://github.com/pacong12/proto/issues/347)) ([a6c06b4](https://github.com/pacong12/proto/commit/a6c06b41502bd9b189ac9ac1f1ac602a5ff962c2))

## [0.19.2](https://github.com/pacong12/proto/compare/v0.19.1...v0.19.2) (2026-12-10)


### Bug Fixes

* **infra:** pass the Uniswap swap settings to the API container ([#345](https://github.com/pacong12/proto/issues/345)) ([6cf1820](https://github.com/pacong12/proto/commit/6cf182001ba2a0889737317400f0d0f1c5908597))

## [0.19.1](https://github.com/pacong12/proto/compare/v0.19.0...v0.19.1) (2026-12-10)


### Bug Fixes

* **worker:** serve /swap as an app page and update the home smoke check ([#343](https://github.com/pacong12/proto/issues/343)) ([3e8f462](https://github.com/pacong12/proto/commit/3e8f462da63ff2a69d82fa1da58e152ae956e220))

## [0.19.0](https://github.com/pacong12/proto/compare/v0.18.1...v0.19.0) (2026-12-10)


### Features

* **trade:** swap routed by Uniswap ([#340](https://github.com/pacong12/proto/issues/340)) ([3da3ff7](https://github.com/pacong12/proto/commit/3da3ff7f7ef2e473d35da5c6922b2f4d36cd1d51))

## [0.18.1](https://github.com/pacong12/proto/compare/v0.18.0...v0.18.1) (2026-12-09)


### Miscellaneous Chores

* **release:** release the GeckoTerminal docs section as 0.18.1 ([#338](https://github.com/pacong12/proto/issues/338)) ([cc40507](https://github.com/pacong12/proto/commit/cc4050771f4eb1a759d43d1b81d1960a79652673))

## [0.18.0](https://github.com/pacong12/proto/compare/v0.17.0...v0.18.0) (2026-12-09)


### Features

* **frontoffice:** say the token page is still looking while it retries ([#334](https://github.com/pacong12/proto/issues/334)) ([cba70d0](https://github.com/pacong12/proto/commit/cba70d06d54f87aa3e83ad9b4e1b18f3873b5ab3))
* **observability:** structured API logs and frontoffice error reports ([#335](https://github.com/pacong12/proto/issues/335)) ([d029448](https://github.com/pacong12/proto/commit/d0294487be5ceec0a594216a29f986333bcf6e17))

## [0.17.0](https://github.com/pacong12/proto/compare/v0.16.0...v0.17.0) (2026-12-08)


### Features

* **frontoffice:** show the 404 page for a token that does not exist ([#333](https://github.com/pacong12/proto/issues/333)) ([b8f0f06](https://github.com/pacong12/proto/commit/b8f0f0681ba8aaadd776b414af643faa4e946fcf))


### Bug Fixes

* **frontoffice:** show card images on X and finish the username rollout ([#331](https://github.com/pacong12/proto/issues/331)) ([b70b6d3](https://github.com/pacong12/proto/commit/b70b6d34a576bf07bd249862629eaee23768b341))

## [0.16.0](https://github.com/pacong12/proto/compare/v0.15.0...v0.16.0) (2026-12-08)


### Features

* **frontoffice:** show and link custom usernames everywhere ([#329](https://github.com/pacong12/proto/issues/329)) ([84af9c4](https://github.com/pacong12/proto/commit/84af9c48214c4b48a2fa63c900022f7d8fe6d5d8))

## [0.15.0](https://github.com/pacong12/proto/compare/v0.14.0...v0.15.0) (2026-12-08)


### Features

* **api:** let wallets claim a custom username ([#326](https://github.com/pacong12/proto/issues/326)) ([ddb73f9](https://github.com/pacong12/proto/commit/ddb73f901fb98572568a29dc32403bec57802d1c))
* **sdk:** add @goton/sdk for launching, trading and reading Goton tokens ([#323](https://github.com/pacong12/proto/issues/323)) ([0adbde5](https://github.com/pacong12/proto/commit/0adbde51b2cdc7d045744338e5c7e4bc6d557675))


### Bug Fixes

* **infra:** pass BRAND_HANDLE_OWNERS to the API container ([#328](https://github.com/pacong12/proto/issues/328)) ([f438913](https://github.com/pacong12/proto/commit/f43891320f4b9c0d9e85543a33487b6a57306e6f))

## [0.14.0](https://github.com/pacong12/proto/compare/v0.13.0...v0.14.0) (2026-12-07)


### Features

* **scripts:** batch several calls into one Safe transaction in safe-tx.sh ([#319](https://github.com/pacong12/proto/issues/319)) ([490aa05](https://github.com/pacong12/proto/commit/490aa058dff615f7ed31ce4560a3c8ea3509f09e))
* **shared-types:** point every chain at the contracts redeployed behind the Safe ([#320](https://github.com/pacong12/proto/issues/320)) ([c71512b](https://github.com/pacong12/proto/commit/c71512b3e3ba5d415c4c086b84db6cc5ce64b5e6))


### Bug Fixes

* **contracts:** make the Safe the hook admin in the Robinhood and Arc deploy scripts ([#318](https://github.com/pacong12/proto/issues/318)) ([83d0d12](https://github.com/pacong12/proto/commit/83d0d128cc3913ae96fef0bc85e85a45620e6d25))

## [0.13.0](https://github.com/pacong12/proto/compare/v0.12.0...v0.13.0) (2026-12-07)


### Features

* **contracts:** add the Elysium in-pool v4 launch factory ([#296](https://github.com/pacong12/proto/issues/296)) ([4324a57](https://github.com/pacong12/proto/commit/4324a571958193a41475ca70b16ef97aaaa53974))
* **frontoffice:** redesign the app pages, add a landing page and live launches ([#300](https://github.com/pacong12/proto/issues/300)) ([3b8369e](https://github.com/pacong12/proto/commit/3b8369e94fdc6e315ed6d0a074079f2841be70c9))
* **frontoffice:** show where creator fees go and their totals on the token page ([#307](https://github.com/pacong12/proto/issues/307)) ([0f59c14](https://github.com/pacong12/proto/commit/0f59c1437d436cbc22e3c46cd6779a4f26cbe40b))
* **infra:** hand the keeper key to the api as a Docker secret ([#310](https://github.com/pacong12/proto/issues/310)) ([bc71527](https://github.com/pacong12/proto/commit/bc715277368d9cd8ed1caed365ec12651c79f106))
* **scripts:** publish an allowlisted export to the public repository ([#301](https://github.com/pacong12/proto/issues/301)) ([d8c7782](https://github.com/pacong12/proto/commit/d8c77820c7fdce3fa4b78e04650631c929308b88))
* **shared-types:** add the Elysium network and an ENABLED_CHAINS switch ([#297](https://github.com/pacong12/proto/issues/297)) ([dbdc196](https://github.com/pacong12/proto/commit/dbdc1961032fab3e1ea6e396384a2fee4f85be24))
* **shared-types:** default Elysium mainnet to Goton's deployed contracts ([#303](https://github.com/pacong12/proto/issues/303)) ([1c8c099](https://github.com/pacong12/proto/commit/1c8c099b4669ad8874617f9615fa86d4593f4e4f))
* **shared-types:** fail Elysium mainnet over to a second public RPC ([#306](https://github.com/pacong12/proto/issues/306)) ([710c0db](https://github.com/pacong12/proto/commit/710c0dbfdc5bdaa6e9e19416efa7061425d43bae))
* **worker:** add a coming-soon mode that gates the app before launch ([#315](https://github.com/pacong12/proto/issues/315)) ([20b5eda](https://github.com/pacong12/proto/commit/20b5edaa645e8e0654ceaf32803242a9fb22c84b))
* **worker:** proxy Robinhood RPC reads through the site's own origin ([#312](https://github.com/pacong12/proto/issues/312)) ([52ec569](https://github.com/pacong12/proto/commit/52ec56984b7888f6618564e8da70df06b68d5667))


### Bug Fixes

* **contracts:** close the Elysium audit findings that code can fix ([#305](https://github.com/pacong12/proto/issues/305)) ([8692fd8](https://github.com/pacong12/proto/commit/8692fd83847b8c3565c31f2f35a85256318d6f27))
* **frontoffice:** raise body copy and form fields to a readable size ([#308](https://github.com/pacong12/proto/issues/308)) ([4d664eb](https://github.com/pacong12/proto/commit/4d664eb44255f2b92204002d0bb5bd29af84ff2e))
* **frontoffice:** use the [@gotonfun](https://github.com/gotonfun) X account in links, meta tags and share text ([#316](https://github.com/pacong12/proto/issues/316)) ([368b312](https://github.com/pacong12/proto/commit/368b31212a8f7a61a13060d80d598d12c8487448))
* **scripts:** allow public EVM addresses in the public export secret scan ([#302](https://github.com/pacong12/proto/issues/302)) ([891ffb5](https://github.com/pacong12/proto/commit/891ffb5a142c0e1cc443ac0441c591b07a22fbd0))

## [0.12.0](https://github.com/pacong12/proto/compare/v0.11.0...v0.12.0) (2026-12-01)


### Features

* **frontoffice:** add a motion toolkit and animate the app ([#298](https://github.com/pacong12/proto/issues/298)) ([b19f32b](https://github.com/pacong12/proto/commit/b19f32b5c5005ef223e04c6f89c7f7ea3e1bd44c))

## [0.11.0](https://github.com/pacong12/proto/compare/v0.10.0...v0.11.0) (2026-12-01)


### Features

* analytics report ranges, referral invite card, profile sync and UI polish ([#294](https://github.com/pacong12/proto/issues/294)) ([63e6b67](https://github.com/pacong12/proto/commit/63e6b67384cdcd7d08e8c430463ea0a6824d267b))
* browser push notifications for price & market-cap alerts ([#293](https://github.com/pacong12/proto/issues/293)) ([c23c62d](https://github.com/pacong12/proto/commit/c23c62d688b66e05b0ced304ac1ef10a1aed00c4))
* referral links on shares + username refs; docs for profile features ([#291](https://github.com/pacong12/proto/issues/291)) ([96ff9d3](https://github.com/pacong12/proto/commit/96ff9d33f38fac15d887fc235613c39abc99856f))

## [0.10.0](https://github.com/pacong12/proto/compare/v0.9.1...v0.10.0) (2026-11-12)


### Features

* creator reputation — launch track record on the profile ([#285](https://github.com/pacong12/proto/issues/285)) ([dd4136f](https://github.com/pacong12/proto/commit/dd4136f0f11c58ade7a2fff50244f75d8661e9a5))
* **frontoffice:** portfolio dashboard summary on the profile ([#287](https://github.com/pacong12/proto/issues/287)) ([2d2b2dd](https://github.com/pacong12/proto/commit/2d2b2ddd729964162d5118a533f3e6f65950f030))
* price and market-cap alerts ([#288](https://github.com/pacong12/proto/issues/288)) ([6111c77](https://github.com/pacong12/proto/commit/6111c77755cea607d21020dd11575026b8bb6831))
* referral attribution and invite links ([#289](https://github.com/pacong12/proto/issues/289)) ([ae5c55d](https://github.com/pacong12/proto/commit/ae5c55de2161c377267e54c98b7d519bbae20c13))


### Bug Fixes

* bug-hunt round — PnL, market cap, keeper attribution, dividend checkpoint ([#281](https://github.com/pacong12/proto/issues/281)) ([c11125f](https://github.com/pacong12/proto/commit/c11125f6c49820016c5b298c45068f9773bfd810))
* **frontoffice:** align the nginx CSP fallback with the enforced worker CSP ([#282](https://github.com/pacong12/proto/issues/282)) ([f6e35d2](https://github.com/pacong12/proto/commit/f6e35d2853b2e9fc2d9a35a62f2ba3993ecdb881))
* **frontoffice:** dormant tokens show a 'no transactions' chart state with the goton mark ([#284](https://github.com/pacong12/proto/issues/284)) ([69bcc18](https://github.com/pacong12/proto/commit/69bcc18c85a51c937c068c251c9de9b2f2a31fc3))
* **frontoffice:** internal token links use the canonical /token path ([#286](https://github.com/pacong12/proto/issues/286)) ([4393565](https://github.com/pacong12/proto/commit/43935652612615273025a13451777bc416d23eb6))

## [0.9.1](https://github.com/pacong12/proto/compare/v0.9.0...v0.9.1) (2026-11-09)


### Bug Fixes

* **deploy:** pass CORS_ALLOWED_ORIGINS to the api container ([#279](https://github.com/pacong12/proto/issues/279)) ([41db68a](https://github.com/pacong12/proto/commit/41db68acacd860197e8d7ce2731c18884c3fa79a))

## [0.9.0](https://github.com/pacong12/proto/compare/v0.8.1...v0.9.0) (2026-11-09)


### Features

* **api:** keeper collects pool LP fees into each token's splitter ([#235](https://github.com/pacong12/proto/issues/235)) ([71af410](https://github.com/pacong12/proto/commit/71af410a4000b0460aeca5e6a942b050d2949062))
* **contracts:** hook v2, creator vesting and fee recipient lock; analytics per network ([#240](https://github.com/pacong12/proto/issues/240)) ([7e1a194](https://github.com/pacong12/proto/commit/7e1a1947758bb190aa9ccbba740fe672f05ac379))
* **frontoffice:** a calmer launchpad page ([#259](https://github.com/pacong12/proto/issues/259)) ([4971e16](https://github.com/pacong12/proto/commit/4971e1630c7eb0a9d0aff21608addab21af3e83c))
* **frontoffice:** cleaner monochrome feed; fix callout positions ([#236](https://github.com/pacong12/proto/issues/236)) ([217de89](https://github.com/pacong12/proto/commit/217de89a4d7b11dfed3232c0f1ffd50895fe2f05))
* **frontoffice:** live list pages, no refresh buttons ([#263](https://github.com/pacong12/proto/issues/263)) ([a186a56](https://github.com/pacong12/proto/commit/a186a56d39dc7726e08a65b5e34c9898ec467822))
* **frontoffice:** lock the launch buy with vesting and claim it from the profile ([#241](https://github.com/pacong12/proto/issues/241)) ([3e2273b](https://github.com/pacong12/proto/commit/3e2273bd51efa7217bde502b56d89e429aec2d18))
* share a wallet's PnL on a token as a card and a page ([#230](https://github.com/pacong12/proto/issues/230)) ([d3521ac](https://github.com/pacong12/proto/commit/d3521ac53248ba3ec206ce2ec1811a14642933b0))


### Bug Fixes

* **api:** answer an IPFS CID no gateway has with a 404 before the idle timeout ([#228](https://github.com/pacong12/proto/issues/228)) ([c326b60](https://github.com/pacong12/proto/commit/c326b60deae008747cd9cd5fa1f5b627c7e20e26))
* **api:** Arc tokens priced and backfilled correctly; Arc testnet config ([#237](https://github.com/pacong12/proto/issues/237)) ([597be3a](https://github.com/pacong12/proto/commit/597be3ae0867ea961bf18a03a5db515d58c46d5a))
* **api:** file feed tokens by chain and cache profile name lookups ([#251](https://github.com/pacong12/proto/issues/251)) ([d5127b0](https://github.com/pacong12/proto/commit/d5127b0efe16fefa9d08d46983024863791f7d94))
* **api:** keep feed, wallet and block queries from stalling at scale ([#250](https://github.com/pacong12/proto/issues/250)) ([3b4cf65](https://github.com/pacong12/proto/commit/3b4cf657831e0d26898e78ad31760b6705d847c1))
* **api:** keep RPC URLs out of errors, count callout views once ([#277](https://github.com/pacong12/proto/issues/277)) ([822e10c](https://github.com/pacong12/proto/commit/822e10c6458648f29d2e144b3b33b71360bd7aa5))
* **api:** keepers sign their own transactions ([#239](https://github.com/pacong12/proto/issues/239)) ([02e1e2c](https://github.com/pacong12/proto/commit/02e1e2ccd846c7a05e1a9aec90e8e9f5cb443582))
* **api:** retry a swap's range when its signer cannot be read ([#253](https://github.com/pacong12/proto/issues/253)) ([d0dd980](https://github.com/pacong12/proto/commit/d0dd980cf9ec0bcdd4145f74662ccbdcd84a7bb7))
* **api:** token streams stay open; sync and bad input no longer 500; one poll at a time ([#272](https://github.com/pacong12/proto/issues/272)) ([48f73e4](https://github.com/pacong12/proto/commit/48f73e4ceb3e79463f23a55b200a7b9d50880ec2))
* **api:** verify sync receipts, sign every comment field, sign data erasure ([#275](https://github.com/pacong12/proto/issues/275)) ([ab01007](https://github.com/pacong12/proto/commit/ab010070d7bb1c0a2a43fc12aca38cd24f7324d3))
* **chart:** continuous candles that follow the live price, drawn once ([#267](https://github.com/pacong12/proto/issues/267)) ([6bca21c](https://github.com/pacong12/proto/commit/6bca21cc171845e412f3b78dcdc9ea4a68bcd257))
* **ci:** read the indexed block from latest-block's DEX Screener shape ([#219](https://github.com/pacong12/proto/issues/219)) ([8e65d7f](https://github.com/pacong12/proto/commit/8e65d7f6f0ccaafb5b02d9c9572417757d873a87))
* **contracts:** pool stop-losses need spot and TWAP below the trigger ([#233](https://github.com/pacong12/proto/issues/233)) ([fa8b8cc](https://github.com/pacong12/proto/commit/fa8b8cc9c6c0d0e9796042df3056aa3ae8a71936))
* **frontoffice:** a calmer token page ([#262](https://github.com/pacong12/proto/issues/262)) ([7940e74](https://github.com/pacong12/proto/commit/7940e74946aa65d79086f270e238d5a177bb62f8))
* **frontoffice:** a coin chart that says what it shows ([#264](https://github.com/pacong12/proto/issues/264)) ([7ca45d0](https://github.com/pacong12/proto/commit/7ca45d049ad5aff9950aef31e47fce4d28a4ed7b))
* **frontoffice:** a profile loads once per visit ([#273](https://github.com/pacong12/proto/issues/273)) ([75516c4](https://github.com/pacong12/proto/commit/75516c42a02eb67aef09079f3eefa46b34341d9c))
* **frontoffice:** calmer memestock, feed, profile and analytics; no negative chart dip ([#260](https://github.com/pacong12/proto/issues/260)) ([dc14179](https://github.com/pacong12/proto/commit/dc14179fc2cad292a7c45641806a7b2488aeecbe))
* **frontoffice:** chart legend names the symbol, interval and unit ([#265](https://github.com/pacong12/proto/issues/265)) ([272bd29](https://github.com/pacong12/proto/commit/272bd29c693cf9e2a902ae479873160238d3fb6b))
* **frontoffice:** coin chart shows the last real moves ([#266](https://github.com/pacong12/proto/issues/266)) ([43fe937](https://github.com/pacong12/proto/commit/43fe937ea288a6c993650ec41c6b075c70bd80cc))
* **frontoffice:** floor pool swaps on the simulated output, net of tax ([#248](https://github.com/pacong12/proto/issues/248)) ([dbe20c0](https://github.com/pacong12/proto/commit/dbe20c0b3b56f18a1ae02754ee965286f8fe4e59))
* **frontoffice:** holders can post calls again, plus page checks from a full UI run ([#256](https://github.com/pacong12/proto/issues/256)) ([e990657](https://github.com/pacong12/proto/commit/e9906575d9745f964241f9f787b1bfd33e5da88e))
* **frontoffice:** new and unknown token pages: found, titled and bounded ([#268](https://github.com/pacong12/proto/issues/268)) ([43743bd](https://github.com/pacong12/proto/commit/43743bd704e2ec507dacf0c5878d23e936a1f8ae))
* **frontoffice:** readable text sizes, a heading on every page, profile titles ([#261](https://github.com/pacong12/proto/issues/261)) ([d8fc5e8](https://github.com/pacong12/proto/commit/d8fc5e804e0315365ad71901e284cbca8ec50f5f))
* **frontoffice:** real 404s for posts and profiles, truthful holder and trade figures ([#252](https://github.com/pacong12/proto/issues/252)) ([b19458d](https://github.com/pacong12/proto/commit/b19458d243057ce82b879bfd6bf95dbeb8771e67))
* **frontoffice:** show a pool's real tax and keep unknown fees apart from zero ([#254](https://github.com/pacong12/proto/issues/254)) ([570eb33](https://github.com/pacong12/proto/commit/570eb3380ebfa2ab64617d97245620cd3e48f694))
* **frontoffice:** sign with the wallet the user chose, also after a reload ([#242](https://github.com/pacong12/proto/issues/242)) ([7bae5a6](https://github.com/pacong12/proto/commit/7bae5a6e24bab0fb173db655d4b445390a6db496))
* **frontoffice:** tidy layouts, right chain badges, no fake curve progress ([#258](https://github.com/pacong12/proto/issues/258)) ([2665669](https://github.com/pacong12/proto/commit/2665669bd90a316d87fb28a65f5e4c019bb5e05c))
* **frontoffice:** truthful figures, labels and not-found pages ([#249](https://github.com/pacong12/proto/issues/249)) ([be349ca](https://github.com/pacong12/proto/commit/be349ca19bba9927e15a65fa36d98a1bd0b44684))
* **frontoffice:** vesting tab, tiny dividends, pool token stats and CTO feedback ([#244](https://github.com/pacong12/proto/issues/244)) ([f920d63](https://github.com/pacong12/proto/commit/f920d632b21ff1b45fab9bf14ee9bdfa14dbcc45))
* **frontoffice:** WalletConnect row, OKX wallet id and tiny dividends ([#245](https://github.com/pacong12/proto/issues/245)) ([d7d736c](https://github.com/pacong12/proto/commit/d7d736c2dc3d5af273bdcde8b575b183093f9a5c))
* indexer backs off a rate-limited RPC; clearer pre-buy notice ([#257](https://github.com/pacong12/proto/issues/257)) ([51f7c7b](https://github.com/pacong12/proto/commit/51f7c7b1d6a6914093a30aeec8bfdbcd75247999))
* keep charts and the token page in sync with trades ([#231](https://github.com/pacong12/proto/issues/231)) ([77b1eb5](https://github.com/pacong12/proto/commit/77b1eb557f98193bab0fb9cc2a2130119e433eea))
* keeper and indexer under rate limits, PnL card clock, feed translations, small-order warning ([#238](https://github.com/pacong12/proto/issues/238)) ([86c4849](https://github.com/pacong12/proto/commit/86c4849dc6fc3c6db9019213c832fabfb739e04f))
* limit-order safeguards (keeper fee, TP/SL floors with impact, stop-loss status) ([#232](https://github.com/pacong12/proto/issues/232)) ([825293a](https://github.com/pacong12/proto/commit/825293ae8b4c33e517d2adfed69a6972b67adb2e))
* list pool tokens with their real tax; correct creator labels ([#243](https://github.com/pacong12/proto/issues/243)) ([7429f63](https://github.com/pacong12/proto/commit/7429f633779c1601bbdc672d8549fe5ff23b2e96))
* **trade:** balances stay right after trades and orders ([#269](https://github.com/pacong12/proto/issues/269)) ([26a7b7c](https://github.com/pacong12/proto/commit/26a7b7c3dd6c2821eec451cbd45a167ff07045e6))
* **trade:** limit and TP/SL forms refuse targets that fill at once, and show the balance ([#270](https://github.com/pacong12/proto/issues/270)) ([76c9232](https://github.com/pacong12/proto/commit/76c92322e0fa682f9b346215ff9891a7c48205c2))
* **trade:** transaction errors read as a sentence ([#271](https://github.com/pacong12/proto/issues/271)) ([ef51981](https://github.com/pacong12/proto/commit/ef51981dc7ef9e76bafc52e78b6484be2488ad06))


### Performance Improvements

* faster charts, a realistic sell estimate before approval, historical roadmap notes ([#255](https://github.com/pacong12/proto/issues/255)) ([181a6a8](https://github.com/pacong12/proto/commit/181a6a86b8278cd21c1fe903d5a46051f8db7e0e))

## [0.8.1](https://github.com/pacong12/proto/compare/v0.8.0...v0.8.1) (2026-10-30)


### Bug Fixes

* **api:** stop Arc holder backfills from skipping indexer ranges ([#217](https://github.com/pacong12/proto/issues/217)) ([499e7df](https://github.com/pacong12/proto/commit/499e7df2976c19d68b5831bba820b91df163bbca))

## [0.8.0](https://github.com/pacong12/proto/compare/v0.7.3...v0.8.0) (2026-10-30)


### Features

* **api:** verify every launched token and curve on Sourcify ([#215](https://github.com/pacong12/proto/issues/215)) ([b48f9b8](https://github.com/pacong12/proto/commit/b48f9b8bb34e5e1ffc6123c4baf9ebb2997c7319))

## [0.7.3](https://github.com/pacong12/proto/compare/v0.7.2...v0.7.3) (2026-10-30)


### Bug Fixes

* **frontoffice:** launch on the deployed Robinhood factory again ([#212](https://github.com/pacong12/proto/issues/212)) ([53654e4](https://github.com/pacong12/proto/commit/53654e412eae990313a26c1610707fa8e438ac7b))

## [0.7.2](https://github.com/pacong12/proto/compare/v0.7.1...v0.7.2) (2026-10-30)


### Bug Fixes

* **api:** accurate prices, traders, holders, 24h stats and DEX feed ([#207](https://github.com/pacong12/proto/issues/207)) ([8c2c12f](https://github.com/pacong12/proto/commit/8c2c12fe1192c2eb6e2fc584de367710817da96b))
* **api:** DEX Screener adapter per spec v1.1, v4 pool ids after graduation ([#208](https://github.com/pacong12/proto/issues/208)) ([cddc36e](https://github.com/pacong12/proto/commit/cddc36e4fe813ac430b4be6f2b9839a71003fe95))
* **frontoffice:** check the wallet's chain before every transaction ([#206](https://github.com/pacong12/proto/issues/206)) ([663fc56](https://github.com/pacong12/proto/commit/663fc561cffa03e5d2821a39667b97b3b2d96f1d))
* launch readiness for contracts, keepers, uploads and trading flows ([#204](https://github.com/pacong12/proto/issues/204)) ([d32416b](https://github.com/pacong12/proto/commit/d32416b301a6f97f6b49aeb6dd49fac341bb11e9))
* **worker:** keep thin token pages and crawler files out of search ([#209](https://github.com/pacong12/proto/issues/209)) ([f47c255](https://github.com/pacong12/proto/commit/f47c2550ff6947cda5c7318aeacb5820fbe18d5a))

## [0.7.1](https://github.com/pacong12/proto/compare/v0.7.0...v0.7.1) (2026-10-24)


### Bug Fixes

* flaky API and analytics tests ([#198](https://github.com/pacong12/proto/issues/198)) ([a69f118](https://github.com/pacong12/proto/commit/a69f118d19b052e8ede5ec96898e435b4a82eb6a))
* real redirects and 404s, one canonical per page (GSC) ([#202](https://github.com/pacong12/proto/issues/202)) ([8bfd859](https://github.com/pacong12/proto/commit/8bfd859766250f71fc1dc98fc32b382dbdd86e06))

## [0.7.0](https://github.com/pacong12/proto/compare/v0.6.2...v0.7.0) (2026-10-23)


### Features

* page text and structured data for search and AI answers ([#196](https://github.com/pacong12/proto/issues/196)) ([6cce319](https://github.com/pacong12/proto/commit/6cce319b36d6166bdf67db693be347892c9382f6))

## [0.6.2](https://github.com/pacong12/proto/compare/v0.6.1...v0.6.2) (2026-10-23)


### Bug Fixes

* **deps:** override transitive packages with known vulnerabilities ([#193](https://github.com/pacong12/proto/issues/193)) ([94e0cd6](https://github.com/pacong12/proto/commit/94e0cd674724da3d5ae7623539865062581843e6))

## [0.6.1](https://github.com/pacong12/proto/compare/v0.6.0...v0.6.1) (2026-10-23)


### Bug Fixes

* **worker:** redirect www to the apex domain ([#188](https://github.com/pacong12/proto/issues/188)) ([933d039](https://github.com/pacong12/proto/commit/933d039083a9de75e3ee6fc55a166227f012844e))

## [0.6.0](https://github.com/pacong12/proto/compare/v0.5.0...v0.6.0) (2026-10-23)


### Features

* enable team fee recipients with the deployed splitter factory ([#185](https://github.com/pacong12/proto/issues/185)) ([0c3bbb8](https://github.com/pacong12/proto/commit/0c3bbb891eec3c759758619529604b865c831f1e))

## [0.5.0](https://github.com/pacong12/proto/compare/v0.4.2...v0.5.0) (2026-10-23)


### Features

* Memestock curation, follows, audit and layout fixes ([#183](https://github.com/pacong12/proto/issues/183)) ([2109f54](https://github.com/pacong12/proto/commit/2109f54d8e4513289cb00de64748c270c0519c39))

## [0.4.2](https://github.com/pacong12/proto/compare/v0.4.1...v0.4.2) (2026-10-19)


### Bug Fixes

* chart polish and page audit fixes ([#181](https://github.com/pacong12/proto/issues/181)) ([268c3b2](https://github.com/pacong12/proto/commit/268c3b2e98a6bc9bbdb76969b519e76e3ba310c9))

## [0.4.1](https://github.com/pacong12/proto/compare/v0.4.0...v0.4.1) (2026-10-18)


### Bug Fixes

* **api:** let the indexer catch up with Robinhood Chain ([#179](https://github.com/pacong12/proto/issues/179)) ([a7ba0a7](https://github.com/pacong12/proto/commit/a7ba0a78a8dbcf88a4d7f84065f87b8f907049df))

## [0.4.0](https://github.com/pacong12/proto/compare/v0.3.1...v0.4.0) (2026-10-18)


### Features

* Arc v4 stack, auto-graduation keeper, test fixes ([#177](https://github.com/pacong12/proto/issues/177)) ([127d8f3](https://github.com/pacong12/proto/commit/127d8f31241e72b7c99ffea14ce241364abc8919))
* **contracts:** escrowed limit, take-profit and stop-loss orders ([#173](https://github.com/pacong12/proto/issues/173)) ([87b1e49](https://github.com/pacong12/proto/commit/87b1e49af9bee1b6dd986259cf241fcdd8e5c582))
* fee keeper, 20% Arc cut, Safe custody, restored DB backups ([#171](https://github.com/pacong12/proto/issues/171)) ([4a48106](https://github.com/pacong12/proto/commit/4a48106b4ecf165674781491929f38f028c4aff2))
* limit orders and the Robinhood v4 graduation stack ([#174](https://github.com/pacong12/proto/issues/174)) ([a8169b9](https://github.com/pacong12/proto/commit/a8169b98a16c6d2077ce708097fdc39f673bce5c))
* **scripts:** monitor indexer lag and keeper gas ([#169](https://github.com/pacong12/proto/issues/169)) ([e74d350](https://github.com/pacong12/proto/commit/e74d35060a11e3b31bcedc3330321ee4d00f77a6))
* **trade:** Binance-style buy/sell pressure; fix 24h price change ([#172](https://github.com/pacong12/proto/issues/172)) ([c6ebb69](https://github.com/pacong12/proto/commit/c6ebb694ec2a14c3a32aae9f5827775de30a1d7b))


### Bug Fixes

* **api:** data accuracy for list prices and trade history ([#167](https://github.com/pacong12/proto/issues/167)) ([41bbb05](https://github.com/pacong12/proto/commit/41bbb05c435dde63a52ce85d1f509ffdefcc8317))
* **api:** remove the non-functional Arc launch relayer ([#163](https://github.com/pacong12/proto/issues/163)) ([fcfd42b](https://github.com/pacong12/proto/commit/fcfd42bb8c51d3c75067aa09c301ac7c483a4086))
* **contracts:** pull-based protocol fees and hard fee caps ([#164](https://github.com/pacong12/proto/issues/164)) ([736bdd8](https://github.com/pacong12/proto/commit/736bdd8bfb4328259b879b497a96c813aa540112))
* **docs:** dead locale links and missing security headers ([#168](https://github.com/pacong12/proto/issues/168)) ([858c7ff](https://github.com/pacong12/proto/commit/858c7ff58a5cea2e3bf60635afda58b60ef8d424))
* **frontoffice:** honest revenue split on the create page ([#165](https://github.com/pacong12/proto/issues/165)) ([d1467f7](https://github.com/pacong12/proto/commit/d1467f7e8a9893967af4f0b1c9b08a54cee0050f))
* **frontoffice:** UI audit fixes ([#166](https://github.com/pacong12/proto/issues/166)) ([cac96ca](https://github.com/pacong12/proto/commit/cac96ca22da2ad1edb32cdd7521a15333e32780c))

## [0.3.1](https://github.com/pacong12/proto/compare/v0.3.0...v0.3.1) (2026-10-17)


### Bug Fixes

* **api:** finish the Goton rename in the X handle, DEX metadata and service name ([#158](https://github.com/pacong12/proto/issues/158)) ([2988ab0](https://github.com/pacong12/proto/commit/2988ab0c5a902ea55dc58f4bf82ada5444726e1b))
* **contracts:** round curve reserves up so trades never shrink k ([#160](https://github.com/pacong12/proto/issues/160)) ([19e50ee](https://github.com/pacong12/proto/commit/19e50eec68e1ab4b0ca5f425b13602d43b919879))
* **frontoffice:** enforce terms acceptance and make cookie consent revocable ([#161](https://github.com/pacong12/proto/issues/161)) ([674300c](https://github.com/pacong12/proto/commit/674300c6b23812c8c3a3776414460513153a8ce0))


### Performance Improvements

* **frontoffice:** cut the entry chunk from 610 KB to 172 KB ([#159](https://github.com/pacong12/proto/issues/159)) ([e6746f2](https://github.com/pacong12/proto/commit/e6746f27532717c43d551b01a9f1db02a9bc79d5))

## [0.3.0](https://github.com/pacong12/proto/compare/v0.2.0...v0.3.0) (2026-10-17)


### Features

* **frontoffice:** move to goton.fun with 404 and maintenance pages ([#141](https://github.com/pacong12/proto/issues/141)) ([4bf44ed](https://github.com/pacong12/proto/commit/4bf44ed7568d7791a69f13bee97ddc327c18b60b))
* **frontoffice:** serve legal documents from the docs site only ([#148](https://github.com/pacong12/proto/issues/148)) ([b4e9765](https://github.com/pacong12/proto/commit/b4e976501ead6afa2e658d1706284cc9f86ba02a))
* **infra:** add VPS security audit and hardening scripts ([#145](https://github.com/pacong12/proto/issues/145)) ([8496551](https://github.com/pacong12/proto/commit/84965515546e689eb69e72227ccb72ae310ba27c))
* rebrand Proto to Goton ([#142](https://github.com/pacong12/proto/issues/142)) ([5eb8630](https://github.com/pacong12/proto/commit/5eb8630e6a33f34bfe9aca01bf3b2c7c36fc3fd6))
* **security:** publish security.txt for the app and the docs ([#149](https://github.com/pacong12/proto/issues/149)) ([f31643e](https://github.com/pacong12/proto/commit/f31643eb27d6a7a23acb9c34de0a9aaaf0ab31bc))


### Bug Fixes

* **contracts:** triage the 42 Slither medium code scanning alerts ([#147](https://github.com/pacong12/proto/issues/147)) ([da96d75](https://github.com/pacong12/proto/commit/da96d759bf1a38397008fa00ee0341f7560b2704))
* **scripts:** read the ufw default policy from verbose status ([#156](https://github.com/pacong12/proto/issues/156)) ([1046b24](https://github.com/pacong12/proto/commit/1046b24ce571aa7056fd9b7728fc8433f5ccc050))
* **worker:** run the edge worker for every request ([#154](https://github.com/pacong12/proto/issues/154)) ([335b3cf](https://github.com/pacong12/proto/commit/335b3cffd651cf0dd53f65c90dbfee7499688ea2))


### Performance Improvements

* **api:** fix unknown-token lookups and run the load test in CI ([#153](https://github.com/pacong12/proto/issues/153)) ([45eceb3](https://github.com/pacong12/proto/commit/45eceb360bfb7787cd4c28d457239152645f16b9))
* **frontoffice:** lazy-load AppKit, gate analytics on consent and add per-page SEO ([#143](https://github.com/pacong12/proto/issues/143)) ([e01d884](https://github.com/pacong12/proto/commit/e01d884b647aa1da8bbde6a3049c31b6144f52bf))

## [0.2.0](https://github.com/pacong12/proto/compare/v0.1.0...v0.2.0) (2026-10-16)


### ⚠ BREAKING CHANGES

* **contracts:** new Arc factory ABI and Robinhood factory constructor (feeRecipient, graduator); docker compose requires REDIS_PASSWORD; contract env vars use the v4 names.

### Features

* **api:** add deployer address query filter to listTokens endpoint ([522f940](https://github.com/pacong12/proto/commit/522f9400cba9c1f1a0ec946c0e0c373f31c74acf))
* **api:** add devops structured logging, request tracking, and openapi spec ([e108cc3](https://github.com/pacong12/proto/commit/e108cc38a889d402411f965f920d35e654a9597e))
* **api:** add dex screener partner api and geckoterminal endpoints ([f29326b](https://github.com/pacong12/proto/commit/f29326b0d479b1e2259697d96fc3bbc6d03023da))
* **api:** add live devops dashboard, telemetry ring buffer, and prometheus metrics ([2e11399](https://github.com/pacong12/proto/commit/2e113999f10db08cdbf25bb91e03fc1dd04bb98f))
* **api:** add top-traders ranking and dev-activity tracking endpoints ([b2d2224](https://github.com/pacong12/proto/commit/b2d222466fecb575d8736b43d3ee03b6211c8db9))
* **api:** aggregate real trading volume, token counts, and buybacks for analytics ([f02e6b0](https://github.com/pacong12/proto/commit/f02e6b0b76490a73da1a793727393074ae3ddceb))
* **api:** compute and persist priceChange24h from 24h trade history anchor ([#90](https://github.com/pacong12/proto/issues/90)) ([8f0e578](https://github.com/pacong12/proto/commit/8f0e57808c81f31682cd391b3d329c53917e90f9))
* **api:** EventPollerService, trade indexing, and OHLCV candlestick aggregation ([975a962](https://github.com/pacong12/proto/commit/975a9628fb2b4b3e21d68e0370b18e58e2231bca))
* **api:** export CoinGeckoPriceFeedAdapter and PriceFeedPort in index ([e629908](https://github.com/pacong12/proto/commit/e629908089073862304bf871e7bd9b0110175eb7))
* **api:** gate devops endpoints with DEVOPS_AUTH_TOKEN and interactive login ([b0716a5](https://github.com/pacong12/proto/commit/b0716a5023950eb874bdacda5b5ceb8262b835ab))
* **api:** implement token management, IPFS storage, SQLite repository, and event indexing ([07bc2b0](https://github.com/pacong12/proto/commit/07bc2b0fa03499a5b557f40f5eccfc5f23aeddc5))
* **api:** include first buy timestamp, average cost, and position status in top traders ([f8a62d5](https://github.com/pacong12/proto/commit/f8a62d59fc31fb9a018d07fff9cfb8bfc402ba22))
* **api:** setup high-performance redis caching for read-heavy endpoints ([a8f08c9](https://github.com/pacong12/proto/commit/a8f08c930ec0fbe24b214d474712618d83cde72d))
* **api:** support filtering tokens by launch version v1 and v2 ([a5f1101](https://github.com/pacong12/proto/commit/a5f1101bdf7daa431aef509357f8567d2e093447))
* **backend:** implement shared-types, Clean Architecture API, security gate, and vitest suites ([02009fb](https://github.com/pacong12/proto/commit/02009fba722683512daef08138400e8219025db3))
* **chart:** complete professional tradingview charting suite with volume histogram and controls ([61f2fd4](https://github.com/pacong12/proto/commit/61f2fd4ec0add905744eb0195bb573615b69a1db))
* **chart:** implement continuous timeline generation across all timeframes from release to now ([c383773](https://github.com/pacong12/proto/commit/c383773a61d76e7af1004a8d939db00a33999535))
* **contracts:** add LaunchpadV2FactoryArc with correct Arc Standard constants ([e0c3dde](https://github.com/pacong12/proto/commit/e0c3ddeb4b6d869888b5eafaa97762a5845122c7))
* **contracts:** bind deployed Robinhood LaunchpadV2Factory to 0x094858C1C9721506D3384eC8f6a97b61A34a5896 ([#118](https://github.com/pacong12/proto/issues/118)) ([5326f01](https://github.com/pacong12/proto/commit/5326f015f122e4bdf5b753a7f103809cf0b47c36))
* **contracts:** BuybackBurner TWAP contract and Robinhood Testnet configuration ([8ac7bc5](https://github.com/pacong12/proto/commit/8ac7bc5818a033e198a6f890071155d244941c44))
* **contracts:** configure proto owner treasury in arc deployer script ([ed90a4d](https://github.com/pacong12/proto/commit/ed90a4d9926573750090eb79308baf348b09e483))
* **contracts:** deploy and bind fresh Robinhood LaunchpadFactory v1 and LiquidityLocker ([#119](https://github.com/pacong12/proto/issues/119)) ([b98f304](https://github.com/pacong12/proto/commit/b98f304b99c8707618261a5e6ea840fd9838c2c7))
* **contracts:** deploy token and curve via CREATE2 with salt in all factories ([0261e88](https://github.com/pacong12/proto/commit/0261e88709b3c7fc83f8af2e75615d0a2dbb394f))
* **contracts:** Foundry deployment script and project task tracker with dynamic env loading ([a330e27](https://github.com/pacong12/proto/commit/a330e27dfa0c0cca865f76643f442bfc05fc54bd))
* **contracts:** implement HolderFeeDistributor pro-rata rewards and linear VestingVault ([d54c662](https://github.com/pacong12/proto/commit/d54c6625b1575ff0313ee1d4174be652065e201c))
* **contracts:** implement LaunchpadFactory, LiquidityLocker, and anti-snipe fixed-supply LaunchpadToken ([1c505bd](https://github.com/pacong12/proto/commit/1c505bde4b0a7525751d4fe375700d54c7d1b24f))
* **contracts:** implement LaunchpadToken, LiquidityLocker, LaunchpadFactory, and Foundry tests ([541277a](https://github.com/pacong12/proto/commit/541277a30371b84a56e2663e00d142f179fee827))
* **contracts:** implement LaunchpadV2Factory and BondingCurve with decaying snipe tax ([15d5874](https://github.com/pacong12/proto/commit/15d58745d02607c70193bb6ee6519398f11114dd))
* **contracts:** launch on Uniswap v4 across chains and remediate internal audits ([#133](https://github.com/pacong12/proto/issues/133)) ([bfaf215](https://github.com/pacong12/proto/commit/bfaf215e267b2e1284224c527f8f0b2ec930a975))
* **contracts:** prepare independent Robinhood LaunchpadV2Factory deployment and adapter ([#117](https://github.com/pacong12/proto/issues/117)) ([5e2ff5b](https://github.com/pacong12/proto/commit/5e2ff5b80fade2c601b217af121b3a7512434411))
* **contracts:** replace constructor args with initialize() on token and curve ([7f27563](https://github.com/pacong12/proto/commit/7f27563f5d20b0a20cf8fe0c4d9d792bbda10f80))
* **contracts:** upgrade v2 bonding curve graduation to uniswap v4 hook architecture ([94083ff](https://github.com/pacong12/proto/commit/94083ffb1590506499c67a8232cc73b880df4f6c))
* **deploy:** configure Cloudflare Worker and static assets routing ([4529f5f](https://github.com/pacong12/proto/commit/4529f5fd1e6830f391c899ab77aa08bd4cd9f7b5))
* **docs:** add comprehensive seo metadata sitemap robots and open graph card ([#61](https://github.com/pacong12/proto/issues/61)) ([4239f97](https://github.com/pacong12/proto/commit/4239f97dea723503d3487808061c41ad0b3ab4dd))
* **docs:** add native multilanguage support for all 11 global languages ([#76](https://github.com/pacong12/proto/issues/76)) ([3711c95](https://github.com/pacong12/proto/commit/3711c958c0496e3d64b6045fc82ba8e4c7036b23))
* **ecosystem:** integrate multi-chain support for Robinhood Chain and Arc Network ([d029e4b](https://github.com/pacong12/proto/commit/d029e4b69d00c5b86989716c3d42ad8f292c9c33))
* **ecosystem:** seo metadata reactive charts and security audit remediation ([#57](https://github.com/pacong12/proto/issues/57)) ([34c6552](https://github.com/pacong12/proto/commit/34c655214642f7dc00951b629ee9cea4eedf545c))
* **frontoffice:** add GMGN bot, DexScreener, GeckoTerminal shortcuts and vesting tabs ([f11f297](https://github.com/pacong12/proto/commit/f11f29777196c6ecce616772db3e730a1273581f))
* **frontoffice:** add GMGN-style Top Traders tab and Dev Holding badge in swap view ([11995c7](https://github.com/pacong12/proto/commit/11995c7398a2899daac81424d63c9eba6e4b7ba4))
* **frontoffice:** add lifecycle status tabs (all, on curve, graduated) in explore view ([b367abb](https://github.com/pacong12/proto/commit/b367abbcbea2b7a011971fe12f3c423c04cd1c2e))
* **frontoffice:** add quick buy presets for 0.01, 0.05, 0.1, and 0.5 ETH in swap view ([0c3eaf8](https://github.com/pacong12/proto/commit/0c3eaf8375af6ee8fb4fdc408294ed6568d1c6e1))
* **frontoffice:** add uniswap v4 dex badge, bonding progress card, and testnet simulation ([72d859c](https://github.com/pacong12/proto/commit/72d859c1305617221604a2934332d8887c20c13c))
* **frontoffice:** add v1/v2 architecture tabs, sorting options, and analytics wiring ([74727bd](https://github.com/pacong12/proto/commit/74727bd8efda050e5c42d4db18057a4a2a346dc3))
* **frontoffice:** adopt strict 3-color professional monochrome design system ([510d6b1](https://github.com/pacong12/proto/commit/510d6b13dcbb4508c290bfb0bce8f5b12ed315c8))
* **frontoffice:** adopt ubi.fun layout for coin explore list and token chart ([#111](https://github.com/pacong12/proto/issues/111)) ([96be55b](https://github.com/pacong12/proto/commit/96be55beeb0f517ff3d98d86ee96d868451d8348))
* **frontoffice:** audit and complete i18n localization across all views and modals ([b48e658](https://github.com/pacong12/proto/commit/b48e65821954661561ddb7c052f2395d32c9f4dd))
* **frontoffice:** complete i18n translations, fonts, and client config ([1cac139](https://github.com/pacong12/proto/commit/1cac139acc8f6f2e42dad981460e682c7bb1856c))
* **frontoffice:** connect creator trading tax config on launch and enable onchain tax updates ([#121](https://github.com/pacong12/proto/issues/121)) ([f13566b](https://github.com/pacong12/proto/commit/f13566b83bb2c8c2677414717981ae841cbf5cac))
* **frontoffice:** distinguish 4 allocation colors for revenue split donut chart ([7100d03](https://github.com/pacong12/proto/commit/7100d03a4ddc6e871500c56d47eb4bbde9d107fb))
* **frontoffice:** enable email and social login providers in reown appkit ([#75](https://github.com/pacong12/proto/issues/75)) ([bc60617](https://github.com/pacong12/proto/commit/bc6061792fbd8427d69c01d02ee93f1682edd301))
* **frontoffice:** extend useSwap to support v2 bonding curve execution ([55706a3](https://github.com/pacong12/proto/commit/55706a35b90437d5e540dbbe0c393de57ae461f8))
* **frontoffice:** implement dark mode support and complete multi-language in footer and modals ([ba5a169](https://github.com/pacong12/proto/commit/ba5a1692431489b97e50a7f58b8d9c082d1ad0e5))
* **frontoffice:** implement international language switcher with 11 global languages ([c01f847](https://github.com/pacong12/proto/commit/c01f847b696a5af80f4c6d7065b0a6cdb65e2dc7))
* **frontoffice:** implement launchpad UI, swap interface, AppKit wallet integration, and Jazzicon avatars ([397e8c4](https://github.com/pacong12/proto/commit/397e8c4f1a296b5c59e33fdb4619765725958477))
* **frontoffice:** implement persistent Cookie and Storage consent banner ([686cc97](https://github.com/pacong12/proto/commit/686cc9727bb4473b020cee56e83cb7a2d7d11e4c))
* **frontoffice:** implement ponsfamily-aligned launch form and dual version engine ([3443c48](https://github.com/pacong12/proto/commit/3443c48bc57594cb98075b491fc13c78f904299a))
* **frontoffice:** implement profile edit modal, share, portfolio positions, and activity tabs ([9271770](https://github.com/pacong12/proto/commit/9271770f94b4b824c1e3f1a131c5c7db7caac049))
* **frontoffice:** implement shadcn select for multi-chain network switching ([#80](https://github.com/pacong12/proto/issues/80)) ([f834876](https://github.com/pacong12/proto/commit/f834876967260205e6d4db81c9b563bdad2b8f85))
* **frontoffice:** implement social feed, modular profile, GMGN trader tables, and deterministic usernames ([#129](https://github.com/pacong12/proto/issues/129)) ([4b60495](https://github.com/pacong12/proto/commit/4b60495f2d54ade7b67ca7c784e1212948d6a913))
* **frontoffice:** implement ubi.fun chart layout with mkt cap price and volume modes ([#112](https://github.com/pacong12/proto/issues/112)) ([92d4ac6](https://github.com/pacong12/proto/commit/92d4ac6bbfa61f355ba1dc7cacca7aa5ba3c762b))
* **frontoffice:** implement Vue 3 explore, create token, and swap trading interface on Robinhood Chain ([dc8fad9](https://github.com/pacong12/proto/commit/dc8fad967d1248458ecbe0e2f68bb92d088e46dd))
* **frontoffice:** improve responsive layout, lighthouse performance, and api security hardening ([a6f10c3](https://github.com/pacong12/proto/commit/a6f10c38086008c2b8c0b8c757fc9b657f588ba4))
* **frontoffice:** integrate PrimeVue 5, Aura theme, auto-resolver, and Lucide icons ([04dd08a](https://github.com/pacong12/proto/commit/04dd08a6a4d88b0812325c0c1c72961c4e5f4e77))
* **frontoffice:** prepare terminal trading and worker edge proxy for production ([#93](https://github.com/pacong12/proto/issues/93)) ([9844f1f](https://github.com/pacong12/proto/commit/9844f1fb63305cb14540ed7128cb612dd1ef5452))
* **frontoffice:** ProfileView, creator fee claim, and Community Takeover delegation ([e9a13f5](https://github.com/pacong12/proto/commit/e9a13f5a0e528d3e0e99c5e62659be87c2252eb2))
* **frontoffice:** render First Buy, Avg Cost, Clean All badges, and &gt;80% grad filter ([8350a8d](https://github.com/pacong12/proto/commit/8350a8dcfd0efc7a833def9275bb954f3bf3863b))
* **frontoffice:** support transaction hash search and live protocol trades feed ([#74](https://github.com/pacong12/proto/issues/74)) ([6498828](https://github.com/pacong12/proto/commit/6498828eb4011199cc4933d1805e7e257237182e))
* **frontoffice:** useWallet composable with auto-switch to Robinhood Chain ([0620f75](https://github.com/pacong12/proto/commit/0620f7500159dcf95fb887750a86d37c63e925b7))
* **frontoffice:** wire creator profile to dynamically query deployed tokens and fees ([3241293](https://github.com/pacong12/proto/commit/3241293e00537b8a23940522ff88411999479c90))
* **frontoffice:** wire footer legal links to Terms of Service, Privacy, and Cookie Policy ([328c735](https://github.com/pacong12/proto/commit/328c735ba0bed4419f51c701104db0a12b7d629e))
* **infra:** docker-compose.yml, multi-stage Dockerfiles, and API server entrypoint ([9ebbb62](https://github.com/pacong12/proto/commit/9ebbb622e9320d906a8f1c7c6500636fee1b2dcd))
* **launchpad:** add step-by-step loading modal, error recovery, and arc deploy script ([db08bab](https://github.com/pacong12/proto/commit/db08babd434032b8c45abe16cd7fd55ff62cc55b))
* **multichain:** isolate arc and robinhood logic via active chain button selector ([f9d1e0e](https://github.com/pacong12/proto/commit/f9d1e0ec5a5fae579e99bb8dfdd6501502678613))
* **network:** align Arc Network parameters with official Circle Arc docs ([#88](https://github.com/pacong12/proto/issues/88)) ([8cc8fbb](https://github.com/pacong12/proto/commit/8cc8fbbebfbd75d9fd33dbf6876ab3f24bf40e2d))
* **network:** support Arc Mainnet chain id 5042 with verified production contracts ([384e246](https://github.com/pacong12/proto/commit/384e246561ca99eb3fbdfea662753f03fd9fffc9))
* **sandbox:** deploy V2 Factory to Robinhood Testnet and update network configuration ([025d173](https://github.com/pacong12/proto/commit/025d173c1b0f0cd77857800f293c67711b2fdde4))
* **security:** implement 24h tax timelock, anti-snipe activation, and holder fee claim UI ([#122](https://github.com/pacong12/proto/issues/122)) ([9fad546](https://github.com/pacong12/proto/commit/9fad546fa8c950d736948871bdb48ba0663b06ed))
* **seo:** add OpenGraph metadata, twitter cards, robots.txt, sitemap.xml, and llms.txt ([900d139](https://github.com/pacong12/proto/commit/900d139b459d7b3ae21146344b4c044418b6524c))
* **shared-types:** add LaunchVersion type and Robinhood Chain V2 launch parameters ([e3e4cd8](https://github.com/pacong12/proto/commit/e3e4cd879a7c82629a2e6dcf597694baa2ac4871))
* **shared-types:** add priceChange24h to TokenMarketData and update network constants ([5938739](https://github.com/pacong12/proto/commit/59387394a332392594b42c728d09577e243944c0))
* **shared-types:** define token domain models, intents, and Robinhood Chain contract registry ([936ef75](https://github.com/pacong12/proto/commit/936ef75552ebd6d3ea8122d90a97b26ef4a200c9))
* **tokens:** implement discussion comments and sentiment voting api endpoints ([5035bfd](https://github.com/pacong12/proto/commit/5035bfd4c3a52c0a0d6923c1d678aaa18d623ddd))
* **trade:** complete terminal-grade ui/ux overhaul for token trading room ([488567f](https://github.com/pacong12/proto/commit/488567ffb7ab809c325fefdce9a1cc00c625edff))
* **ui:** add chain and quote asset sublogos and gmgn trenches mode ([#78](https://github.com/pacong12/proto/issues/78)) ([e7c5174](https://github.com/pacong12/proto/commit/e7c51744dd437176f26d1ac2c634444f37911aae))
* **ui:** update X handle, enlarge search modal, and integrate chain logos ([#77](https://github.com/pacong12/proto/issues/77)) ([a63981e](https://github.com/pacong12/proto/commit/a63981e9b70604fe07f223057924260dfed926e8))
* **worker:** configure vars and build env for reown and vps api in wrangler ([#96](https://github.com/pacong12/proto/issues/96)) ([66bbb5f](https://github.com/pacong12/proto/commit/66bbb5f21fe8fd9a60b61841f6e7f5415877c8c7))


### Bug Fixes

* **api:** add entrypoint script and ensure sqlite data directory permissions ([#94](https://github.com/pacong12/proto/issues/94)) ([9a055a5](https://github.com/pacong12/proto/commit/9a055a58e1c36b587b0345c7c8b64fa5b87d6122))
* **api:** compute volume24hUsd from trades in token detail and event poller ([#124](https://github.com/pacong12/proto/issues/124)) ([c7a8833](https://github.com/pacong12/proto/commit/c7a883302ca0c7d84a1ee43fd98a455a8bb4dd15))
* **api:** configure SQLite WAL mode and sync test expectations ([40599f5](https://github.com/pacong12/proto/commit/40599f5ce2735fa74345902d4095bd701ceb3992))
* **api:** resolve codeql polynomial regex in svg scanner and fix workflow secrets syntax ([097f811](https://github.com/pacong12/proto/commit/097f8116bf14497e603a7d5b6dd739fc501975a7))
* **chart:** eliminate artificial wicks, implement autoscaleInfoProvider and add TradingView embed mode ([b80f94c](https://github.com/pacong12/proto/commit/b80f94c4472770bde0ad9c8687b0c314700128d0))
* **chart:** rewrite TradingChart per lightweight-charts docs, add autoscaleInfoProvider, add TradingView embed mode ([9b0c3d6](https://github.com/pacong12/proto/commit/9b0c3d681c30d23daf0e63ce3eae1ee56d02a4d1))
* **ci:** lockfile and forge-std setup for quality gate ([77f4162](https://github.com/pacong12/proto/commit/77f41622435f414f15aee4cfe3f7dbea20eac990))
* **contracts:** deploy verified LaunchpadV2Factory on Robinhood Chain ([d934120](https://github.com/pacong12/proto/commit/d934120eb6c5237e4f39f53dc4e1328b21ed38d3))
* **contracts:** enforce buyback onlyOwner, restrict fee redirects, and refund excess launch eth ([f2a7dc9](https://github.com/pacong12/proto/commit/f2a7dc9527df575959eb11eb90aaf5f9a2fe0ec3))
* **contracts:** remediate security audit findings for reserve accounting and permissions ([#59](https://github.com/pacong12/proto/issues/59)) ([065d6a4](https://github.com/pacong12/proto/commit/065d6a403c573f67d0725a8d4fab1a0ef9aa6288))
* **contracts:** resolve slither code scanning alerts and enforce cei pattern ([be24aed](https://github.com/pacong12/proto/commit/be24aeddc6b94796f1ae3e6fdf5f536d9ab75581))
* **deps:** bump vitest to 4.1.11 to resolve cve-2026-84373 ([0b7d590](https://github.com/pacong12/proto/commit/0b7d5903d31bc8daaee97db9c1617c6f1f73e281))
* **docs:** configure @ alias in vitepress config for relative component imports ([dc6974b](https://github.com/pacong12/proto/commit/dc6974bf42fc962b7c6305bee514133d9f57928a))
* **ecosystem:** comprehensive security audit remediation and scalability hardening ([#92](https://github.com/pacong12/proto/issues/92)) ([8cb6804](https://github.com/pacong12/proto/commit/8cb6804ba932aa41ef906ade326c45ffad590172))
* **ecosystem:** harden smart contracts api security and frontoffice trade safety ([#68](https://github.com/pacong12/proto/issues/68)) ([374b217](https://github.com/pacong12/proto/commit/374b217d9fac09a0d61edaa844c6e8e0a83a2505))
* **frontoffice:** dual-chain on-chain hydration and update docker arc factory ([#108](https://github.com/pacong12/proto/issues/108)) ([70cb4d2](https://github.com/pacong12/proto/commit/70cb4d22ead87c1792cbf18bb581f16c40e1e0a9))
* **frontoffice:** eliminate all synthetic dummy data in candlestick and sparklines ([#116](https://github.com/pacong12/proto/issues/116)) ([6350ab3](https://github.com/pacong12/proto/commit/6350ab3c220f5a2b9e3d5d1e9e0ee04b8859bf4e))
* **frontoffice:** fix analytics volume slot aggregation, buyback currency and contract explorer links ([04f426f](https://github.com/pacong12/proto/commit/04f426fd4d9cb7097c226aeea0d656b829b6f697))
* **frontoffice:** fix arc token launch contract signature and enhance theme contrast ([9ac2e39](https://github.com/pacong12/proto/commit/9ac2e394917dadbb26542464cd0e32f7b3aa6359))
* **frontoffice:** fix memestock network filtering and launch initial buy string conversion ([31e3ddc](https://github.com/pacong12/proto/commit/31e3ddccd6287a276797896cceba9ccbaed31d87))
* **frontoffice:** fix profile performance, permissions, fee claims and route address support ([9ab7d64](https://github.com/pacong12/proto/commit/9ab7d64af7579348efd3cd61254d2d81acda357f))
* **frontoffice:** fix profile tabs responsive layout and ensure dynamic reactivity in useI18n ([feebe5e](https://github.com/pacong12/proto/commit/feebe5ee4f16445efd88348f51fa85ec28417441))
* **frontoffice:** lock Arc Network token creation to V2 Bonding Curve ([#109](https://github.com/pacong12/proto/issues/109)) ([d8d33a9](https://github.com/pacong12/proto/commit/d8d33a9d299070af4b8c0229d06f74eb58b041bb))
* **frontoffice:** optimize launchpad explore view and navbar responsiveness across mobile and tablet ([#97](https://github.com/pacong12/proto/issues/97)) ([effdb9f](https://github.com/pacong12/proto/commit/effdb9fae93b19c8bb98b11846eb1dd6c3604700))
* **frontoffice:** prevent form expansion on long avatar and token image filenames ([#84](https://github.com/pacong12/proto/issues/84)) ([d5d3561](https://github.com/pacong12/proto/commit/d5d3561cc41489338ffc22c30129ecf5e0a573c5))
* **frontoffice:** remediate ui ux safety and contract audit findings ([#60](https://github.com/pacong12/proto/issues/60)) ([0f71a36](https://github.com/pacong12/proto/commit/0f71a3641d8109fe54e9d637d631deeb525ca0f9))
* **frontoffice:** resolve ipfs image upload uri and display status ([#128](https://github.com/pacong12/proto/issues/128)) ([301b92e](https://github.com/pacong12/proto/commit/301b92e03773ca69f1f2273c3e73b1a3e408d17e))
* **frontoffice:** restore and fix professional TradingView chart with active price action ([#115](https://github.com/pacong12/proto/issues/115)) ([987de04](https://github.com/pacong12/proto/commit/987de04f45d2e282b268895caf9949c36245e346))
* **frontoffice:** retain essential functional badges while removing visual clutter ([#114](https://github.com/pacong12/proto/issues/114)) ([9b7e225](https://github.com/pacong12/proto/commit/9b7e225151b3ce539d19ce624a5e416a2f496ac1))
* **frontoffice:** round profile avatar, remove chain badge, and enable cross-tab wallet sync ([#81](https://github.com/pacong12/proto/issues/81)) ([d7465af](https://github.com/pacong12/proto/commit/d7465afbb37285faf02b0f9f4a5c0df77f8757b6))
* **frontoffice:** support robinhood chain v2 launchToken struct signature ([351ef28](https://github.com/pacong12/proto/commit/351ef2824c4515b732f9699b1485a6fe6e3b1e18))
* full security audit hardening -- BigInt cache, CORS, HTTP status, event poller, frontend UX ([a9995c0](https://github.com/pacong12/proto/commit/a9995c0c85d65f7303bfe92ec0d209cab5c75454))
* **multichain:** harden contracts, api indexer, and deployment pipelines ([04e7c13](https://github.com/pacong12/proto/commit/04e7c133f7ca3dc7ac90a7b69c7d16f0b4500e77))
* **network:** bind authentic proto v2 factory on arc network mainnet ([5418413](https://github.com/pacong12/proto/commit/5418413ae23ad4506a1e94e8636d5b817db22bc0))
* **network:** persist active chain selection across page navigation and prevent reown network overwrite ([044daef](https://github.com/pacong12/proto/commit/044daef641c96edd2dc875a1ae8f4a8b5d8957a4))
* **pricing:** standardize arc token launch metrics and compact currency formatting ([e710508](https://github.com/pacong12/proto/commit/e710508969d03160609e13a3968be7bcd25f101f))
* **quality:** resolve lint empty blocks, unused variables, and prettier formatting ([e38b2f1](https://github.com/pacong12/proto/commit/e38b2f1f202a8ec1e43f8f75ddc933c92d6c5452))
* **security:** cap earned rewards by min snapshot and live balance ([#123](https://github.com/pacong12/proto/issues/123)) ([c1c89a3](https://github.com/pacong12/proto/commit/c1c89a3afeae89cd99f0b307fb2959b83cb91dac))
* **security:** rename privacy localstorage key and update gitleaks allowlist ([e275173](https://github.com/pacong12/proto/commit/e275173e7e0d3e0954d9017ccdbd3c75bb0182f7))
* **tokens:** eliminate mock data and fallback assumptions across api and frontoffice ([#69](https://github.com/pacong12/proto/issues/69)) ([84aa968](https://github.com/pacong12/proto/commit/84aa9680a5dc9fa5bab66c7ccdf5b1348cde9496))
* **tokens:** enable on-demand on-chain hydration and fallback for unindexed tokens ([#107](https://github.com/pacong12/proto/issues/107)) ([484a5f8](https://github.com/pacong12/proto/commit/484a5f86df80d9df98edbe5f46773e569cff5e38))
* **trade:** bind trading view dynamically to token chain and enable reown wallet client ([d71841f](https://github.com/pacong12/proto/commit/d71841f9e19419bfaa96bfa452aad9129257bf00))
* **trade:** clean up trading room ui/ux and fix candlestick chart precision rendering ([d9d5da2](https://github.com/pacong12/proto/commit/d9d5da2a359cc25be724678f7b0baa7eb4edc1ba))
* **trade:** streamline trading room ui/ux and resolve candlestick rendering lifecycle ([f43cb77](https://github.com/pacong12/proto/commit/f43cb77c1f2f0e6ac9fe09a5324b49e5ff0335ff))
* **wallet:** isolate bitget provider from okx collision in viem client ([c3efa1c](https://github.com/pacong12/proto/commit/c3efa1c453d28c7a4cc8189abf2f29da6ec1d9ba))
