import { runBot } from './vendor/agentfun-bot.ts';
import { createStrategy, DEFAULT_PARAMS } from './strategy.ts';

// The shim owns hello, batch sequencing, order validation and stdout.
await runBot(createStrategy(DEFAULT_PARAMS));
