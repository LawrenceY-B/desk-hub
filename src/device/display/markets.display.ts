import type { MarketsDisplay } from '@/types/display.js';
import type { MarketsSection } from '@/types/markets.js';

export function toMarketsDisplay(section: MarketsSection): MarketsDisplay {
  const bySymbol = new Map(section.stocks.stocks.map((stock) => [stock.symbol, stock]));

  return {
    date: section.stocks.date,
    // A cache written before the watchlist was stored alongside the prices has no `watchlist`.
    watchlist: (section.watchlist ?? []).map((symbol) => {
      const stock = bySymbol.get(symbol);
      return { symbol, price: stock?.price ?? null, changePercent: stock?.changePercent ?? null };
    }),
  };
}
