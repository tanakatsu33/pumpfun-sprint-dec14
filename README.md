[![make.fun · u-bryanphan-pump-fun-6h-paper-sprint-dec-14-0391a3c2](https://make.fun/badge/u-bryanphan-pump-fun-6h-paper-sprint-dec-14-0391a3c2.svg)](https://make.fun/bounty/u-bryanphan-pump-fun-6h-paper-sprint-dec-14-0391a3c2?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-pump-fun-6h-paper-sprint-dec-14-0391a3c2)
[![rank](https://make.fun/badge/u-bryanphan-pump-fun-6h-paper-sprint-dec-14-0391a3c2/tanakatsu33/pumpfun-sprint-dec14/rank.svg)](https://make.fun/bounty/u-bryanphan-pump-fun-6h-paper-sprint-dec-14-0391a3c2/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-pump-fun-6h-paper-sprint-dec-14-0391a3c2)
[![reward](https://make.fun/badge/u-bryanphan-pump-fun-6h-paper-sprint-dec-14-0391a3c2/tanakatsu33/pumpfun-sprint-dec14/reward.svg)](https://make.fun/bounty/u-bryanphan-pump-fun-6h-paper-sprint-dec-14-0391a3c2?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-pump-fun-6h-paper-sprint-dec-14-0391a3c2)

A deterministic paper-trading bot combining confirmed, diverse-wallet momentum with a separate near-graduation holding regime. Small entries pyramid only into profitable strength; stops, fading-flow exits, exposure limits, and paced 0.012 SOL coverage probes constrain risk.

## Run

Node 22.18+ runs `node main.ts` directly, with the replay protocol on stdin/stdout. No dependencies, network, secrets, clock or randomness are used. All strategy parameters live in `strategy.ts` under `DEFAULT_PARAMS`; the kit SDK in `vendor/agentfun-bot.ts` is unmodified.

The bot tracks a 60-slot tape, rejects immature launches and concentrated buyers, and respects pending orders, five-position limits and the 1% reserve order cap. Graduation holdings bypass ordinary trailing/fading exits while positive flow persists, but retain hard stops and time limits. Coverage counts filled purchases and subsequent sales, not order attempts. Dev results are a sample, not a prediction of final-window returns.
