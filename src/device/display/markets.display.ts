import type { MarketsDisplay, MarketsDisplayIndex, MarketsDisplayTBill } from '@/types/display.js';
import type { GseIndex, MarketsSection, TBillRate, TBillTenor } from '@/types/markets.js';

const TENORS: TBillTenor[] = [91, 182, 364];

// A cache written by an older version may lack the fields added since: watchlist, market, tbills.
export function toMarketsDisplay(section: MarketsSection): MarketsDisplay {
  const bySymbol = new Map(section.stocks.stocks.map((stock) => [stock.symbol, stock]));

  return {
    date: section.stocks.date,
    gseCI: toIndex(section.market?.gseCI),
    gseFSI: toIndex(section.market?.gseFSI),
    watchlist: (section.watchlist ?? []).map((symbol) => {
      const stock = bySymbol.get(symbol);
      return { symbol, price: stock?.price ?? null, changePercent: stock?.changePercent ?? null };
    }),
    tbills: toTBills(section.tbills ?? []),
  };
}

function toIndex(index: GseIndex | undefined): MarketsDisplayIndex | null {
  return index ? { value: index.value, changePercent: index.changePercent } : null;
}

function toTBills(rates: TBillRate[]): MarketsDisplayTBill[] {
  return TENORS.flatMap((tenor) => {
    const [latest, previous] = rates
      .filter((rate) => rate.tenor === tenor)
      .sort((a, b) => b.auctionDate.localeCompare(a.auctionDate));
    if (!latest) return [];

    const change =
      latest.interestRate !== null && previous?.interestRate != null
        ? Math.round((latest.interestRate - previous.interestRate) * 100) / 100
        : null;
    return [{ tenor, rate: latest.interestRate, change, auctionDate: latest.auctionDate }];
  });
}
