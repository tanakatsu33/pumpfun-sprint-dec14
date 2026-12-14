import type { Bot, BotState, Batch, OrderInput } from './vendor/agentfun-bot.ts';

export const DEFAULT_PARAMS = {
  window: 90, maturity: 100, minReserve: 15, minBuyers: 12,
  minNet: 12, maxDominance: 0.25, minRise: 0.08, maxRise: 0.45,
  acceleration: 1.2, nearHigh: 0.98,
  entrySol: 0.08, addSol: 0.12, maxCostSol: 0.55,
  graduationReserve: 72, graduationNet: 2, graduationEntrySol: 0.4,
  stop: 0.075, trailArm: 0.12, trail: 0.08,
  maxHold: 600, graduationHold: 2400, fadeAfter: 45,
  whaleSell: 2.5, whaleFraction: 0.08,
  probeSol: 0.012, probeHold: 8, coverageSlots: 1800,
  cooldown: 2400, maxExposureSol: 3, equityBrake: 0.30,
};
type Params = typeof DEFAULT_PARAMS;
type Tick = { slot: number; sol: number; buy: boolean; user: string; price: number };
type Tape = { ticks: Tick[]; first: number; last: number };
type Life = { entered: number; best: number; lastAdd: number; probe: boolean };
type Flow = { net: number; recent: number; previous: number; buyers: number;
  dominance: number; rise: number; near: number; whale: number };
const SOL = 1e9;
const sol = (v: bigint) => Number(v) / SOL;

function flow(t: Tape, slot: number, window: number): Flow {
  while (t.ticks.length && t.ticks[0].slot < slot - window) t.ticks.shift();
  let net = 0, recent = 0, previous = 0, totalBuy = 0, whale = 0, high = 0;
  const buyers = new Map<string, number>();
  for (const x of t.ticks) {
    const signed = x.buy ? x.sol : -x.sol;
    net += signed;
    if (x.slot >= slot - window / 2) recent += signed; else previous += signed;
    if (x.buy) { totalBuy += x.sol; buyers.set(x.user, (buyers.get(x.user) ?? 0) + x.sol); }
    else if (x.slot >= slot - 4) whale = Math.max(whale, x.sol);
    high = Math.max(high, x.price);
  }
  let largest = 0;
  for (const value of buyers.values()) largest = Math.max(largest, value);
  const first = t.ticks[0]?.price ?? 0;
  const last = t.ticks[t.ticks.length - 1]?.price ?? 0;
  return { net, recent, previous, buyers: buyers.size,
    dominance: totalBuy ? largest / totalBuy : 1,
    rise: first ? last / first - 1 : 0, near: high ? last / high : 0, whale };
}

export function createStrategy(p: Params = DEFAULT_PARAMS): Bot {
  const tapes = new Map<string, Tape>();
  const lives = new Map<string, Life>();
  const cooled = new Map<string, number>();
  const bought = new Map<string, bigint>();
  const covered = new Set<string>();
  let start = -1, peak = 10;
  return {
    onBatch(s: BotState, batch: Batch): OrderInput[] {
      if (start < 0) start = batch.slot;
      for (const e of batch.events) {
        if (e.event !== 'TradeEvent') continue;
        let t = tapes.get(e.mint);
        if (!t) { t = { ticks: [], first: e.slot, last: e.slot }; tapes.set(e.mint, t); }
        t.last = e.slot;
        t.ticks.push({ slot: e.slot, sol: Number(e.sol_amount) / SOL,
          buy: e.is_buy, user: e.user,
          price: Number(e.virtual_quote_reserves) / Number(e.virtual_token_reserves) });
        while (t.ticks.length && t.ticks[0].slot < batch.slot - p.window) t.ticks.shift();
      }
      for (const f of batch.fills) {
        if (f.status !== 'filled') continue;
        if (f.side === 'buy') {
          bought.set(f.mint, (bought.get(f.mint) ?? 0n) + BigInt(f.quote_lamports));
          const life = lives.get(f.mint);
          if (life) life.lastAdd = f.slot;
        } else {
          if ((bought.get(f.mint) ?? 0n) >= 10_000_000n) covered.add(f.mint);
          if (!s.positions.has(f.mint)) {
            lives.delete(f.mint); bought.delete(f.mint); cooled.set(f.mint, batch.slot);
          }
        }
      }
      const pending = new Set<string>();
      for (const order of s.pending.values()) pending.add(order.order.mint);
      for (const [mint] of lives) {
        if (!s.positions.has(mint) && !pending.has(mint)) lives.delete(mint);
      }
      const orders: OrderInput[] = [];
      let cash = sol(s.freeCashLamports()), exposure = 0, equity = sol(s.cash);
      const values = new Map<string, number>();
      for (const [mint, h] of s.positions) {
        const c = s.curves.get(mint);
        const value = c && c.virtual_token_reserves > 0n
          ? Math.max(0, Math.min(sol(c.real_quote_reserves),
            Number(c.virtual_quote_reserves * h.token_amount / (c.virtual_token_reserves + h.token_amount)) / SOL) * 0.9875 - sol(s.txFeeLamports())) : 0;
        values.set(mint, value); equity += value; exposure += sol(h.cost_lamports);
      }
      peak = Math.max(peak, equity);
      const brake = equity < peak * (1 - p.equityBrake);
      let slots = s.committedPositionCount();
      const cap = Math.min(16, s.hello.caps.max_orders_per_batch);
      const buy = (mint: string, amount: number, probe: boolean): boolean => {
        const size = Math.min(amount, sol(s.maxBuyLamports(mint)) * 0.98,
          cash - 0.05, p.maxExposureSol - exposure);
        if (size < 0.0105 || orders.length >= cap || pending.has(mint)) return false;
        orders.push({ side: 'buy', mint, quote_lamports: BigInt(Math.floor(size * SOL)), max_slippage_bps: 350 });
        cash -= size + sol(s.txFeeLamports()); exposure += size; pending.add(mint);
        if (!lives.has(mint)) lives.set(mint, { entered: batch.slot, best: 1, lastAdd: batch.slot, probe });
        return true;
      };
      for (const [mint, h] of s.positions) {
        if (pending.has(mint) || orders.length >= cap) continue;
        const c = s.curves.get(mint), t = tapes.get(mint);
        if (!c || c.complete || !t) continue;
        const f = flow(t, batch.slot, p.window);
        let life = lives.get(mint);
        if (!life) { life = { entered: batch.slot, best: 1, lastAdd: batch.slot, probe: false }; lives.set(mint, life); }
        const ratio = (values.get(mint) ?? 0) / Math.max(sol(h.cost_lamports), 1e-9);
        life.best = Math.max(life.best, ratio);
        const age = batch.slot - life.entered;
        const graduation = sol(c.real_quote_reserves) >= p.graduationReserve && f.net > 0 && f.recent > 0;
        const whale = f.whale >= Math.max(p.whaleSell, sol(c.real_quote_reserves) * p.whaleFraction);
        const exit = brake || ratio <= 1 - p.stop || whale ||
          (life.probe && age >= p.probeHold) ||
          (!graduation && life.best >= 1 + p.trailArm && ratio < life.best * (1 - p.trail)) ||
          (!graduation && age >= p.fadeAfter && f.recent < -1.5) ||
          age >= (graduation ? p.graduationHold : p.maxHold);
        if (exit) {
          orders.push({ side: 'sell', mint, token_amount: h.token_amount, max_slippage_bps: 1800 });
          pending.add(mint);
        } else if (!life.probe && ratio >= 1.06 && batch.slot - life.lastAdd >= 16 &&
          f.recent >= p.minNet && f.recent >= f.previous * p.acceleration &&
          sol(h.cost_lamports) < p.maxCostSol) {
          buy(mint, Math.min(p.addSol, p.maxCostSol - sol(h.cost_lamports)), false);
        }
      }
      // Only touched curves can trigger entries; Map order follows the replay stream.
      const touched = new Set<string>();
      for (const e of batch.events) if (e.event === 'TradeEvent') touched.add(e.mint);
      const target = Math.min(22, 2 + Math.floor((batch.slot - start) * 22 / p.coverageSlots));
      let coverageInFlight = covered.size;
      for (const [mint] of lives) if (!covered.has(mint)) coverageInFlight++;
      for (const mint of touched) {
        if (slots >= Math.min(5, s.hello.caps.max_open_positions) || orders.length >= cap) break;
        if (s.positions.has(mint) || pending.has(mint)) continue;
        const c = s.curves.get(mint)!, t = tapes.get(mint)!;
        if (c.complete || batch.slot - (c.created_slot ?? t.first) < p.maturity ||
          batch.slot - (cooled.get(mint) ?? -1e9) < p.cooldown || sol(c.real_quote_reserves) < p.minReserve) continue;
        const f = flow(t, batch.slot, p.window);
        const buySlots = new Set<number>();
        for (const tick of t.ticks) if (tick.buy) buySlots.add(tick.slot);
        const persistent = buySlots.size >= 6 && t.ticks.length > 0 &&
          batch.slot - t.ticks[0].slot >= p.window * 0.7;
        const diversity = persistent && f.buyers >= p.minBuyers && f.dominance <= p.maxDominance;
        const momentum = diversity && f.net >= p.minNet && f.recent > 0 &&
          f.recent >= Math.max(0.2, f.previous * p.acceleration) &&
          f.rise >= p.minRise && f.rise <= p.maxRise && f.near >= p.nearHigh;
        const graduation = sol(c.real_quote_reserves) >= p.graduationReserve &&
          f.buyers >= 4 && f.dominance <= 0.55 && f.net >= p.graduationNet &&
          f.recent >= Math.max(1, f.previous) && f.near >= 0.98;
        if (!brake && (momentum || graduation)) {
          if (buy(mint, graduation ? p.graduationEntrySol : p.entrySol, false)) { slots++; if (!covered.has(mint)) coverageInFlight++; }
        } else if (coverageInFlight < target && !covered.has(mint) && f.net >= 0 &&
          f.buyers >= 3 && f.dominance < 0.7 && f.near >= 0.95) {
          if (buy(mint, p.probeSol, true)) { slots++; coverageInFlight++; }
        }
      }
      return orders;
    },
  };
}
