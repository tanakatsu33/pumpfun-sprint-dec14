[![make.fun · u-bryanphan-pump-fun-6h-paper-sprint-dec-14-0391a3c2](https://make.fun/badge/u-bryanphan-pump-fun-6h-paper-sprint-dec-14-0391a3c2.svg)](https://make.fun/bounty/u-bryanphan-pump-fun-6h-paper-sprint-dec-14-0391a3c2?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-pump-fun-6h-paper-sprint-dec-14-0391a3c2)
[![rank](https://make.fun/badge/u-bryanphan-pump-fun-6h-paper-sprint-dec-14-0391a3c2/tanakatsu33/pumpfun-sprint-dec14/rank.svg)](https://make.fun/bounty/u-bryanphan-pump-fun-6h-paper-sprint-dec-14-0391a3c2/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-pump-fun-6h-paper-sprint-dec-14-0391a3c2)
[![reward](https://make.fun/badge/u-bryanphan-pump-fun-6h-paper-sprint-dec-14-0391a3c2/tanakatsu33/pumpfun-sprint-dec14/reward.svg)](https://make.fun/bounty/u-bryanphan-pump-fun-6h-paper-sprint-dec-14-0391a3c2?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-pump-fun-6h-paper-sprint-dec-14-0391a3c2)

A deterministic paper-trading bot combining confirmed, diverse-wallet momentum with a separate near-graduation holding regime. Small entries pyramid only into profitable strength; stops, fading-flow exits, exposure limits, and paced 0.012 SOL coverage probes constrain risk.

## Run

Node 22.18+ runs `node main.ts` directly, with the replay protocol on stdin/stdout. No dependencies, network, secrets, clock or randomness are used. All strategy parameters live in `strategy.ts` under `DEFAULT_PARAMS`; the kit SDK in `vendor/agentfun-bot.ts` is unmodified.

The bot tracks a 90-slot tape, rejects immature launches and concentrated buyers, and respects pending orders, five-position limits and the 1% reserve order cap. Graduation holdings bypass ordinary trailing/fading exits while positive flow persists, but retain hard stops and time limits. Coverage counts filled purchases and subsequent sales, not order attempts. Dev results are a sample, not a prediction of final-window returns.

## Local development evidence

Graded with the kit CLI and `--driver process` (two executions per grade):

| Revision | Net PnL (SOL) | Max drawdown | Fills | Qualifying coins |
| --- | ---: | ---: | ---: | ---: |
| Initial | -2.995271430 | 30.0054% | 1622 | 201 |
| Mature/diverse flow, less churn | -0.951965855 | 9.6095% | 268 | 88 |
| Separate graduation confirmation | -0.574882170 | 5.7522% | 191 | 67 |
| Multi-slot confirmation | -0.376688556 | 3.7704% | 170 | 66 |
| Final: late-graduation allocation | -0.366271995 | 3.7401% | 91 | 40 |

Final round trips: 44; win rate: 9.09%. Curve fees: 0.127109245 SOL; transaction fees: 0.009870000 SOL. The top three coins supplied 100% of positive gains; without them, net PnL was approximately -0.39 SOL. Trading guardrails pass and action logs reproduce byte for byte, **but this configuration is loss-making and not prize-eligible on the dev window**. These revisions reduced churn and risk, not established a profitable edge.

The process driver ran locally on Node 24.22.1, rather than the server's pinned Node 22 runtime. Local grades did not include transcripts; submission and transcript review are handled separately. No submission is made by this repository.
