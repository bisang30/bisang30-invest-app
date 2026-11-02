export const Theme = {
  Light: 'light',
  Dark: 'dark',
} as const;
export type Theme = typeof Theme[keyof typeof Theme];


export const Screen = {
  Home: 'HOME',
  StockStatus: 'STOCK_STATUS',
  AccountStatus: 'ACCOUNT_STATUS',
  TradeHistory: 'TRADE_HISTORY',
  AccountTransactions: 'ACCOUNT_TRANSACTIONS',
  Index: 'INDEX',
  ProfitManagement: 'PROFIT_MANAGEMENT',
  MonthlyHistory: 'MONTHLY_HISTORY',
  Rebalancing: 'REBALANCING',
  Menu: 'MENU',
  GoalInvesting: 'GOAL_INVESTING',
  HoldingsStatus: 'HOLDINGS_STATUS',
  AssetAllocation: 'ASSET_ALLOCATION',
  ReturnAnalysis: 'RETURN_ANALYSIS',
} as const;
export type Screen = typeof Screen[keyof typeof Screen];

export const TradeType = {
  Buy: 'BUY',
  Sell: 'SELL',
} as const;
export type TradeType = typeof TradeType[keyof typeof TradeType];

export const TransactionType = {
  Deposit: 'DEPOSIT',
  Withdrawal: 'WITHDRAWAL',
  Dividend: 'DIVIDEND',
  Interest: 'INTEREST',
} as const;
export type TransactionType = typeof TransactionType[keyof typeof TransactionType];

export const PortfolioCategory = {
  Stock: '주식형',
  Cash: '현금성',
  Alternatives: '대체(금)',
} as const;
export type PortfolioCategory = typeof PortfolioCategory[keyof typeof PortfolioCategory];


export interface Broker {
  id: string;
  name: string;
}

export interface Account {
  id: string;
  name: string;
  brokerId: string;
  accountType?: '일반' | '연금저축' | 'IRP' | 'ISA' | '퇴직DC';
  isTaxFree?: boolean;
  order?: number;
}

export interface BankAccount {
  id: string;
  name: string;
  bankName: string;
}

export interface Stock {
  id: string;
  ticker: string;
  name: string;
  category: PortfolioCategory | string;
  isPortfolio: boolean;
  isEtf?: boolean;
  expenseRatio?: number;
  country?: '한국' | '미국' | '기타';
  subCategory?: '금' | '채권' | '현금' | '머니마켓액티브' | '주식';
  etfType?: '배당' | '지수추종' | '섹터추종' | '없음';
  stockStrategy?: '지수추종형' | '개별/섹터투자' | '지수추종' | string;
}

export interface Trade {
  id:string;
  accountId: string;
  date: string;
  stockId: string;
  quantity: number;
  price: number;
  tradeType: TradeType;
  tradeMethod: string; // e.g. 'Online', 'Mobile'
  goalId?: string;
  customFeeAndTax?: number;
}

export interface AccountTransaction {
  id: string;
  date: string;
  accountId: string;
  amount: number;
  transactionType: TransactionType;
  counterpartyAccountId?: string;
  stockId?: string;
  goalId?: string;
  memo?: string;
}

export interface RetirementGoal {
  targetAmount: number;
  targetYear: number;
  targetMonth?: number;
  currentYear: number;
  initialAssets?: number;
  initialRequiredCagr?: number;
  intermediateExpenses: { amount: number; year: number; name: string; isRecurring?: boolean }[];
}

export interface InvestmentGoal {
  id: string;
  name: string;
  creationDate: string; // YYYY-MM-DD
  targetDate?: string;   // YYYY-MM-DD (달성 목표일)
  goalType: 'amount' | 'shares';
  targetAmount?: number;
  targetShares?: { [stockId: string]: number };
}

export interface InitialPortfolio {
  [stockId: string]: number; // Maps stock ID to its percentage
}

export interface MonthlyAccountValue {
  id: string;
  date: string; // YYYY-MM-DD
  totalValue: number;
}

export interface HistoricalGain {
  id: string;
  accountId: string;
  date: string;
  stockName: string;
  realizedPnl: number;
  note?: string;
}

export interface Thresholds {
  caution: number;
  warning: number;
}

export interface AlertThresholds {
  global: Thresholds;
  categories?: { [key: string]: Partial<Thresholds> };
  groups?: { [key: string]: Partial<Thresholds> };
  stocks: { [stockId: string]: Partial<Thresholds> };
}

export interface FeeSettings {
  buyFeeRate: number;            // 매수 수수료 % (예: 0.0036)
  sellFeeRate: number;           // 매도 수수료 % (예: 0.0036)
  stockTaxRate: number;          // 일반주식 거래세 % (예: 0.2)
  etfTaxRate: number;            // ETF 거래세 % (기본값: 0)
  stockDividendTaxRate: number;  // 일반주식 배당소득세 % (기본값: 0)
  etfDividendTaxRate: number;    // ETF 배당소득세 % (예: 15.4)
  sameDayTradeOrder?: 'buyFirst' | 'sellFirst' | 'inputOrder'; // 동일 일자 매매 처리 순서
}