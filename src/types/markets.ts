export interface GseStock {
  symbol: string;
  name: string | null;
  board: string | null;
  price: number | null;
  change: number | null;
  changePercent: number | null;
  volume: number | null;
}

export interface GseStockList {
  date: string;
  stocks: GseStock[];
}
