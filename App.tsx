import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Screen, Theme, TradeType, Account, Broker, Stock, Trade, AccountTransaction, BankAccount, InitialPortfolio, MonthlyAccountValue, PortfolioCategory, HistoricalGain, AlertThresholds, TransactionType, InvestmentGoal, RetirementGoal, FeeSettings } from './types';
import HomeScreen from './screens/HomeScreen';
import StockStatusScreen from './screens/StockStatusScreen';
import AccountStatusScreen from './screens/AccountStatusScreen';
import TradeHistoryScreen from './screens/TradeHistoryScreen';
import AccountTransactionsScreen from './screens/AccountTransactionsScreen';
import ProfitManagementScreen from './screens/ProfitManagementScreen';
import MonthlyHistoryScreen from './screens/MonthlyHistoryScreen';
import IndexScreen from './screens/IndexScreen';
import RebalancingScreen from './screens/RebalancingScreen';
import MenuScreen from './screens/MenuScreen';
import HoldingsStatusScreen from './screens/HoldingsStatusScreen';
import AssetAllocationScreen from './screens/AssetAllocationScreen';
import RetirementGoalScreen from './screens/RetirementGoalScreen';
import ReturnAnalysisScreen from './screens/ReturnAnalysisScreen';
import PasswordScreen from './screens/PasswordScreen';
import BottomNav from './components/BottomNav';
import Header from './components/Header';
import Modal from './components/ui/Modal';
import Button from './components/ui/Button';
import { useLocalStorage } from './hooks/useLocalStorage';
import { fetchStockPrices } from './services/stockPriceService';
import { exportAllData } from './services/exportService';
import { calculateAccountCashBalance } from './services/feeService';
import { PORTFOLIO_CATEGORIES, DATA_VERSION } from './constants';
import { auth, db, signInWithGoogle, handleFirestoreError, OperationType } from './firebase';
import { onAuthStateChanged, User, signOut } from 'firebase/auth';
import { doc, getDoc, setDoc, collection, getDocs, writeBatch } from 'firebase/firestore';
import { UserIcon, BellAlertIcon } from './components/Icons';
import {
  COLLECTION_LABELS,
  CollectionComparison,
  SyncConflictSummary,
  evaluateCollectionAction,
  extractLatestDate,
  formatSyncTimestamp,
  getLocalCollectionMeta,
  getUtf8ByteSize,
  setLocalCollectionMeta,
} from './services/cloudSyncService';

// Default Data for initial setup
const defaultBrokerId = 'broker-mirae';
const DEFAULT_BROKERS: Broker[] = [
  { id: defaultBrokerId, name: '미래에셋증권' },
];

const DEFAULT_ACCOUNTS: Account[] = [
  { id: 'acc-mirae-1', name: '개별계좌', brokerId: defaultBrokerId, accountType: '일반', isTaxFree: false },
  { id: 'acc-mirae-2', name: 'CMA', brokerId: defaultBrokerId, accountType: '일반', isTaxFree: false },
  { id: 'acc-mirae-3', name: 'ISA(중개형)', brokerId: defaultBrokerId, accountType: 'ISA', isTaxFree: true },
  { id: 'acc-mirae-4', name: '연금저축1', brokerId: defaultBrokerId, accountType: '연금저축', isTaxFree: true },
  { id: 'acc-mirae-5', name: '연금저축(이전)', brokerId: defaultBrokerId, accountType: '연금저축', isTaxFree: true },
  { id: 'acc-mirae-6', name: '개인IRP', brokerId: defaultBrokerId, accountType: 'IRP', isTaxFree: true },
  { id: 'acc-mirae-7', name: '퇴직DC', brokerId: defaultBrokerId, accountType: '퇴직DC', isTaxFree: true },
];

const DEFAULT_FEE_SETTINGS: FeeSettings = {
  buyFeeRate: 0.0036,
  sellFeeRate: 0.0036,
  stockTaxRate: 0.2,
  etfTaxRate: 0,
  stockDividendTaxRate: 0,
  etfDividendTaxRate: 15.4,
  sameDayTradeOrder: 'buyFirst'
};

const DEFAULT_STOCKS: Stock[] = [
  { id: 'stock-cash-balance', ticker: 'CASH', name: '예수금 (원화/외화)', category: PortfolioCategory.Cash, country: '한국', stockStrategy: '현금', isPortfolio: true, isEtf: false },
  { id: 'stock-0043B0', ticker: '0043B0', name: 'Tiger 머니마켓액티브', category: PortfolioCategory.Cash, country: '한국', stockStrategy: '현금', isPortfolio: true, isEtf: true },
  { id: 'stock-497880', ticker: '497880', name: 'SOL CD금리&머니마켓액티브', category: PortfolioCategory.Cash, country: '한국', stockStrategy: '현금', isPortfolio: true, isEtf: true },
  { id: 'stock-487250', ticker: '487250', name: 'Kodex 머니마켓액티브', category: PortfolioCategory.Cash, country: '한국', stockStrategy: '현금', isPortfolio: true, isEtf: true },
  { id: 'stock-411060', ticker: '411060', name: 'ACE KRX금현물', category: PortfolioCategory.Alternatives, country: '한국', stockStrategy: '금', isPortfolio: true, isEtf: true },
  { id: 'stock-0064K0', ticker: '0064K0', name: 'Kodex 금액티브', category: PortfolioCategory.Alternatives, country: '한국', stockStrategy: '금', isPortfolio: true, isEtf: true },
  { id: 'stock-365780', ticker: '365780', name: 'ACE 국고채10년', category: PortfolioCategory.Cash, country: '한국', stockStrategy: '현금', isPortfolio: true, isEtf: true },
  { id: 'stock-305080', ticker: '305080', name: 'Tiger 미국채10년 선물', category: PortfolioCategory.Cash, country: '미국', stockStrategy: '현금', isPortfolio: true, isEtf: true },
  { id: 'stock-0085P0', ticker: '0085P0', name: 'ACE 미국10년국채액티브', category: PortfolioCategory.Cash, country: '미국', stockStrategy: '현금', isPortfolio: true, isEtf: true },
  { id: 'stock-161510', ticker: '161510', name: 'Plus 고배당주', category: PortfolioCategory.Stock, country: '한국', stockStrategy: '개별/섹터투자', isPortfolio: true, isEtf: true },
  { id: 'stock-0098N0', ticker: '0098N0', name: 'Plus 자사주매입고배당주', category: PortfolioCategory.Stock, country: '한국', stockStrategy: '개별/섹터투자', isPortfolio: true, isEtf: true },
  { id: 'stock-294400', ticker: '294400', name: 'Kiwoom 200TR', category: PortfolioCategory.Stock, country: '한국', stockStrategy: '지수추종형', isPortfolio: true, isEtf: true },
  { id: 'stock-360750', ticker: '360750', name: 'Tiger 미국S&P500', category: PortfolioCategory.Stock, country: '미국', stockStrategy: '지수추종', isPortfolio: true, isEtf: true },
  { id: 'stock-379810', ticker: '379810', name: 'Kodex 미국나스닥100', category: PortfolioCategory.Stock, country: '미국', stockStrategy: '지수추종', isPortfolio: true, isEtf: true },
  { id: 'stock-283580', ticker: '283580', name: 'Kodex 차이나CSI300', category: PortfolioCategory.Stock, country: '기타', stockStrategy: '지수추종형', isPortfolio: true, isEtf: true },
];

const DEFAULT_INITIAL_PORTFOLIO: InitialPortfolio = {
  'stock-0043B0': 6.24,
  'stock-497880': 3.76,
  'stock-411060': 11.96,
  'stock-0064K0': 4,
  'stock-365780': 10.48,
  'stock-305080': 7.14,
  'stock-0085P0': 2.73,
  'stock-161510': 10.85,
  'stock-0098N0': 4.15,
  'stock-294400': 7.49,
  'stock-360750': 18.27,
  'stock-379810': 3.57,
  'stock-283580': 9.38,
};

const DEFAULT_ALERT_THRESHOLDS: AlertThresholds = {
  global: { caution: 20, warning: 30 },
  categories: {},
  groups: {},
  stocks: {}
};

interface AppProps {
  onForceRemount: () => void;
}

const calculateXIRR = (cashflows: { amount: number; date: Date }[]): number => {
    if (cashflows.length < 2) return 0;
    
    const hasPositive = cashflows.some(cf => cf.amount > 0);
    const hasNegative = cashflows.some(cf => cf.amount < 0);
    if (!hasPositive || !hasNegative) return 0;

    cashflows.sort((a, b) => a.date.getTime() - b.date.getTime());
    
    const calculateNPV = (rate: number): number => {
        let npv = 0;
        const firstDate = cashflows[0].date;
        for (const cf of cashflows) {
            const daysDiff = (cf.date.getTime() - firstDate.getTime()) / (1000 * 60 * 60 * 24);
            const yearsDiff = daysDiff / 365.25;
            npv += cf.amount / Math.pow(1 + rate, yearsDiff);
        }
        return npv;
    };

    const MAX_ITERATIONS = 100;
    const PRECISION = 1e-7;
    let low = -0.99; // -99%
    let high = 10.0; // 1000%
    let mid = 0;

    const npvLow = calculateNPV(low);
    const npvHigh = calculateNPV(high);

    if (npvLow * npvHigh > 0) {
        return 0;
    }

    for (let i = 0; i < MAX_ITERATIONS; i++) {
        mid = (low + high) / 2;
        const npvMid = calculateNPV(mid);
        
        if (Math.abs(npvMid) < PRECISION) {
            return mid * 100; // Return as percentage
        }

        if (npvLow * npvMid < 0) {
            high = mid;
        } else {
            low = mid;
        }
    }

    return mid * 100;
};

const calculateTWRR = (monthlyValues: MonthlyAccountValue[], transactions: AccountTransaction[], securityAccountIds: Set<string>): number => {
    if (!monthlyValues || monthlyValues.length < 2) {
        return 0;
    }
    const sortedValues = [...monthlyValues].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    const firstValuationDate = new Date(sortedValues[0].date);
    const firstPeriodNetCashFlow = (transactions || [])
        .filter(t => {
            if (new Date(t.date) > firstValuationDate) return false;
            if (t.transactionType === TransactionType.Dividend || t.transactionType === TransactionType.Interest) return false;
            if (t.counterpartyAccountId && securityAccountIds.has(t.counterpartyAccountId)) return false;
            return true;
        })
        .reduce((acc, t) => {
            const amount = Number(t.amount) || 0;
            return t.transactionType === TransactionType.Deposit ? acc + amount : acc - amount;
        }, 0);
    
    let subPeriodReturns: number[] = [];
    if (firstPeriodNetCashFlow > 0) {
        const endValue = sortedValues[0].totalValue;
        const hpr = (endValue - firstPeriodNetCashFlow) / firstPeriodNetCashFlow;
        subPeriodReturns.push(1 + hpr);
    }

    for (let i = 1; i < sortedValues.length; i++) {
        const prevValuation = sortedValues[i - 1];
        const currentValuation = sortedValues[i];
        const prevDate = new Date(prevValuation.date);
        const currentDate = new Date(currentValuation.date);
        const periodNetCashFlow = (transactions || [])
            .filter(t => {
                const txDate = new Date(t.date);
                if (txDate <= prevDate || txDate > currentDate) return false;
                if (t.transactionType === TransactionType.Dividend || t.transactionType === TransactionType.Interest) return false;
                if (t.counterpartyAccountId && securityAccountIds.has(t.counterpartyAccountId)) return false;
                return true;
            })
            .reduce((acc, t) => {
                const amount = Number(t.amount) || 0;
                return t.transactionType === TransactionType.Deposit ? acc + amount : acc - amount;
            }, 0);
        const startValue = prevValuation.totalValue;
        const endValue = currentValuation.totalValue;
        if (startValue > 0) {
            const hpr = (endValue - startValue - periodNetCashFlow) / startValue;
            subPeriodReturns.push(1 + hpr);
        }
    }

    if (subPeriodReturns.length === 0) return 0;
    const compoundedReturn = subPeriodReturns.reduce((acc, r) => acc * r, 1);
    const allRelevantDates = (transactions || []).length > 0
      ? transactions.map(t => new Date(t.date))
      : [new Date()];
    const startDate = new Date(Math.min(...allRelevantDates.map(d => d.getTime())));
    const lastDate = new Date(sortedValues[sortedValues.length - 1].date);
    const totalDays = (lastDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24);
    if (totalDays <= 0) return 0;
    const periodInYears = totalDays / 365.25;
    if (compoundedReturn < 0) return -100.0;
    const annualizedTwrr = Math.pow(compoundedReturn, 1 / periodInYears) - 1;
    return annualizedTwrr * 100;
};


// Custom hook for auto-saving data to Firestore with local metadata tracking, no-op skipping, size checks, and explicit failure reporting
const useAutoSave = (
  key: string,
  localKey: string,
  data: any,
  user: User | null,
  isSyncHealthy: boolean,
  lastSyncedJsonMapRef: React.MutableRefObject<Record<string, string>>,
  applyingCloudKeysRef: React.MutableRefObject<Set<string>>,
  pendingFlushesRef: React.MutableRefObject<Record<string, () => Promise<void>>>,
  callbacks: {
    onStart: (key: string) => void;
    onSuccess: (key: string, ts: number) => void;
    onError: (key: string, msg: string) => void;
  }
) => {
  const prevJsonRef = useRef<string | null>(null);
  const callbacksRef = useRef(callbacks);
  callbacksRef.current = callbacks;

  // 1. Always track local edits in metadata even when logged out, paused, or offline
  useEffect(() => {
    const jsonStr = JSON.stringify(data);
    if (prevJsonRef.current === null) {
      prevJsonRef.current = jsonStr;
      return;
    }
    if (applyingCloudKeysRef.current.has(key)) {
      applyingCloudKeysRef.current.delete(key);
      prevJsonRef.current = jsonStr;
      lastSyncedJsonMapRef.current[key] = jsonStr;
      return;
    }
    if (jsonStr !== prevJsonRef.current) {
      prevJsonRef.current = jsonStr;
      setLocalCollectionMeta(localKey, data, Date.now());
    }
  }, [data, key, localKey, applyingCloudKeysRef, lastSyncedJsonMapRef]);

  // 2. Cloud auto-save (ONLY active when logged in AND initial/manual sync succeeded without conflicts)
  useEffect(() => {
    if (!user || !isSyncHealthy) {
      delete pendingFlushesRef.current[key];
      return;
    }

    const jsonStr = JSON.stringify(data);
    if (lastSyncedJsonMapRef.current[key] === jsonStr) {
      delete pendingFlushesRef.current[key];
      return;
    }

    const byteSize = getUtf8ByteSize(jsonStr);
    if (byteSize >= 950_000) {
      callbacksRef.current.onError(
        key,
        `${COLLECTION_LABELS[key] || key} 데이터 용량(${Math.round(byteSize / 1024)}KB)이 클라우드 문서 한도(1MB)에 근접해 자동 저장이 중단되었습니다. 엑셀 내보내기로 백업해 주세요.`
      );
      delete pendingFlushesRef.current[key];
      return;
    }

    const performSave = async () => {
      delete pendingFlushesRef.current[key];
      const path = `users/${user.uid}/appData/${key}`;
      const now = Date.now();
      const latestDate = extractLatestDate(data) || '';
      callbacksRef.current.onStart(key);
      try {
        await setDoc(doc(db, path), {
          data: jsonStr,
          updatedAt: now,
          itemCount: Array.isArray(data) ? data.length : 0,
          latestDate,
        });
        lastSyncedJsonMapRef.current[key] = jsonStr;
        setLocalCollectionMeta(localKey, data, now);
        callbacksRef.current.onSuccess(key, now);
      } catch (e: unknown) {
        console.warn(`[AutoSave] Error saving ${key} to Firestore:`, e);
        const rawMsg = e instanceof Error ? e.message : String(e);
        let friendlyMsg = `${COLLECTION_LABELS[key] || key} 클라우드 자동 저장 실패: ${rawMsg}`;
        if (rawMsg.includes('Quota') || rawMsg.includes('resource-exhausted')) {
          friendlyMsg = '클라우드 일일 쓰기 한도가 초과되어 자동 저장에 실패했습니다. 엑셀 백업을 진행해 주세요.';
        } else if (rawMsg.includes('permission-denied') || rawMsg.includes('insufficient permissions')) {
          friendlyMsg = '클라우드 저장 권한이 만료되었습니다. 다시 로그인해 주세요.';
        } else if (rawMsg.includes('offline') || rawMsg.includes('unavailable')) {
          friendlyMsg = '네트워크가 오프라인이거나 불안정해 클라우드 자동 저장에 실패했습니다.';
        }
        callbacksRef.current.onError(key, friendlyMsg);
      }
    };

    pendingFlushesRef.current[key] = performSave;
    const timeout = setTimeout(() => {
      void performSave();
    }, 1500);

    return () => clearTimeout(timeout);
  }, [data, user, isSyncHealthy, key, localKey, lastSyncedJsonMapRef, pendingFlushesRef]);
};

const App: React.FC<AppProps> = ({ onForceRemount }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [isInitialSyncDone, setIsInitialSyncDone] = useState(false);
  const [isSyncHealthy, setIsSyncHealthy] = useState(false);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'idle' | 'saving' | 'saved' | 'error' | 'paused'>('idle');
  const [lastCloudSaveTime, setLastCloudSaveTime] = useState<number | null>(null);
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);
  const [syncConflict, setSyncConflict] = useState<SyncConflictSummary | null>(null);
  const [isConflictModalOpen, setIsConflictModalOpen] = useState(false);
  const [backupOverwriteWarning, setBackupOverwriteWarning] = useState<{ details: string[] } | null>(null);

  const [theme, setTheme] = useLocalStorage<Theme>('theme', Theme.Light);
  const [password, setPassword] = useLocalStorage<string | null>('app-password', '9635');
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(!password);
  const [currentScreen, setCurrentScreen] = useState<Screen>(Screen.Home);
  const [isDataOperationInProgress, setIsDataOperationInProgress] = useState(false);
  const [isExitModalOpen, setIsExitModalOpen] = useState(false);
  const [appVersion, setAppVersion] = useState('');
  const [rebalancingStockId, setRebalancingStockId] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [brokers, setBrokers] = useLocalStorage<Broker[]>('brokers', DEFAULT_BROKERS);
  const [accounts, setAccounts] = useLocalStorage<Account[]>('accounts', DEFAULT_ACCOUNTS);
  const [stocks, setStocks] = useLocalStorage<Stock[]>('stocks', DEFAULT_STOCKS);
  const [trades, setTrades] = useLocalStorage<Trade[]>('trades', []);
  const [transactions, setTransactions] = useLocalStorage<AccountTransaction[]>('transactions', []);
  const [bankAccounts, setBankAccounts] = useLocalStorage<BankAccount[]>('bankAccounts', []);
  const [initialPortfolio, setInitialPortfolio] = useLocalStorage<InitialPortfolio>('initialPortfolio', DEFAULT_INITIAL_PORTFOLIO);
  const [monthlyValues, setMonthlyValues] = useLocalStorage<MonthlyAccountValue[]>('monthlyValues', []);
  const [stockPrices, setStockPrices] = useLocalStorage<{ [key: string]: number }>('stockPrices', {});
  const [foregroundFetchInterval, setForegroundFetchInterval] = useLocalStorage<number>('foregroundFetchInterval', 10);
  const [backgroundFetchInterval, setBackgroundFetchInterval] = useLocalStorage<number>('backgroundFetchInterval', 5);
  const [showSummary, setShowSummary] = useLocalStorage<boolean>('showSummary', true);
  const [historicalGains, setHistoricalGains] = useLocalStorage<HistoricalGain[]>('historicalGains', []);
  const [alertThresholds, setAlertThresholds] = useLocalStorage<AlertThresholds>('alertThresholds', DEFAULT_ALERT_THRESHOLDS);
  const [homeScreenPreference, setHomeScreenPreference] = useLocalStorage<'HOME' | 'HOLDINGS_STATUS' | 'GOAL_INVESTING'>('homeScreenPreference', Screen.HoldingsStatus);
  const [investmentGoals, setInvestmentGoals] = useLocalStorage<InvestmentGoal[]>('investmentGoals', []);
  const [retirementGoal, setRetirementGoal] = useLocalStorage<RetirementGoal | null>('retirementGoal', null);
  const [feeSettings, setFeeSettings] = useLocalStorage<FeeSettings>('feeSettings', DEFAULT_FEE_SETTINGS);

  const [animationClass, setAnimationClass] = useState('');
  const isSyncingRef = useRef(false);
  const syncedUserUidRef = useRef<string | null>(null);
  const lastSyncedJsonMapRef = useRef<Record<string, string>>({});
  const applyingCloudKeysRef = useRef<Set<string>>(new Set());
  const pendingFlushesRef = useRef<Record<string, () => Promise<void>>>({});

  const autoSaveCallbacks = useMemo(() => ({
    onStart: () => {
      setCloudSyncStatus('saving');
    },
    onSuccess: (_key: string, ts: number) => {
      setCloudSyncStatus('saved');
      setLastCloudSaveTime(ts);
      setCloudSyncError(null);
    },
    onError: (_key: string, msg: string) => {
      setCloudSyncStatus('error');
      setCloudSyncError(msg);
    },
  }), []);

  // Flush pending auto-saves immediately when the app goes to background or closes (critical on mobile)
  useEffect(() => {
    const flushPending = () => {
      const flushes = Object.values(pendingFlushesRef.current) as Array<() => Promise<void>>;
      if (flushes.length > 0) {
        flushes.forEach(fn => { void fn(); });
      }
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        flushPending();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', flushPending);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', flushPending);
    };
  }, []);

  const collectionSpecs = useMemo(() => [
    { colName: 'brokers', localKey: 'brokers', setter: setBrokers },
    { colName: 'accounts', localKey: 'accounts', setter: setAccounts },
    { colName: 'bankAccounts', localKey: 'bankAccounts', setter: setBankAccounts },
    { colName: 'stocks', localKey: 'stocks', setter: setStocks },
    { colName: 'trades', localKey: 'trades', setter: setTrades },
    { colName: 'transactions', localKey: 'transactions', setter: setTransactions },
    { colName: 'goals', localKey: 'investmentGoals', altLocalKey: 'goals', setter: setInvestmentGoals },
    { colName: 'monthlyValues', localKey: 'monthlyValues', setter: setMonthlyValues },
    { colName: 'historicalGains', localKey: 'historicalGains', setter: setHistoricalGains },
  ], [setBrokers, setAccounts, setBankAccounts, setStocks, setTrades, setTransactions, setInvestmentGoals, setMonthlyValues, setHistoricalGains]);

  const applyCloudSettings = useCallback((settings: Record<string, any> | null) => {
    if (!settings) return;
    if (settings.initialPortfolio) setInitialPortfolio(settings.initialPortfolio);
    if (settings.alertThresholds) setAlertThresholds(settings.alertThresholds);
    if (settings.foregroundFetchInterval) setForegroundFetchInterval(settings.foregroundFetchInterval);
    if (settings.backgroundFetchInterval) setBackgroundFetchInterval(settings.backgroundFetchInterval);
    if (settings.showSummary !== undefined) setShowSummary(settings.showSummary);
    if (settings.theme) setTheme(settings.theme);
    if (settings.homeScreenPreference) setHomeScreenPreference(settings.homeScreenPreference);
    if (settings.retirementGoal) setRetirementGoal(settings.retirementGoal);
    if (settings.password) setPassword(settings.password);
    if (settings.feeSettings) setFeeSettings(settings.feeSettings);
  }, [setInitialPortfolio, setAlertThresholds, setForegroundFetchInterval, setBackgroundFetchInterval, setShowSummary, setTheme, setHomeScreenPreference, setRetirementGoal, setPassword, setFeeSettings]);

  const saveEmergencyLocalBackup = useCallback((comparisons: CollectionComparison[]) => {
    try {
      const snapshot: Record<string, any> = { savedAt: Date.now() };
      let hasAnyData = false;
      for (const comp of comparisons) {
        if (comp.localItems.length > 0) {
          snapshot[comp.colName] = comp.localItems;
          hasAnyData = true;
        }
      }
      if (hasAnyData) {
        localStorage.setItem('emergency_pre_sync_backup', JSON.stringify(snapshot));
      }
    } catch (e) {
      console.warn('[Sync] Failed to write emergency pre-sync backup:', e);
    }
  }, []);

  // Comprehensive Firestore <-> Local data synchronization with conflict & failure guards
  const syncDataWithFirestore = useCallback(async (currentUser: User, isManualTrigger = false) => {
    if (isSyncingRef.current) {
      console.log("[Sync] Sync already in progress, skipping duplicate call.");
      return;
    }
    isSyncingRef.current = true;
    setIsDataOperationInProgress(true);
    setIsSyncHealthy(false);

    const withTimeout = <T,>(p: Promise<T>, ms = 15000): Promise<T> =>
      Promise.race([
        p,
        new Promise<T>((_, reject) => setTimeout(() => reject(new Error('Fetch timeout')), ms))
      ]);

    try {
      console.log(`[Sync] Starting safe sync for user: ${currentUser.uid} (${currentUser.email})`);

      // 1. Load User Settings (do NOT apply yet if collection conflicts occur)
      let cloudSettings: Record<string, any> | null = null;
      let settingsReadFailed = false;
      try {
        const userRef = doc(db, 'users', currentUser.uid);
        const userSnap = await withTimeout(getDoc(userRef), 15000);
        if (userSnap.exists()) {
          cloudSettings = userSnap.data();
        }
      } catch (err) {
        settingsReadFailed = true;
        console.warn("[Sync] Error loading user settings document:", err);
      }

      // 2. Inspect every collection WITHOUT mutating local or cloud first
      const inspectCollection = async (spec: typeof collectionSpecs[number]): Promise<CollectionComparison> => {
        const { colName, localKey, altLocalKey } = spec;
        const label = COLLECTION_LABELS[colName] || colName;

        // Read local items
        const rawLocal = localStorage.getItem(localKey) || (altLocalKey ? localStorage.getItem(altLocalKey) : null);
        let localItems: any[] = [];
        try {
          if (rawLocal) {
            const parsedLocal = JSON.parse(rawLocal);
            if (Array.isArray(parsedLocal)) localItems = parsedLocal;
          }
        } catch {
          // ignore malformed local JSON
        }

        let cloudItems: any[] | null = null;
        let cloudUpdatedAt = 0;
        let cloudLatestDate: string | null = null;
        let cloudDocExists = false;
        let readFailed = false;
        let readError: string | undefined;

        // Step A: Try appData document schema (canonical)
        try {
          const appDataRef = doc(db, 'users', currentUser.uid, 'appData', colName);
          const appDataSnap = await withTimeout(getDoc(appDataRef), 15000);
          if (appDataSnap.exists()) {
            cloudDocExists = true;
            const docData = appDataSnap.data();
            cloudUpdatedAt = Number(docData?.updatedAt) || 0;
            cloudLatestDate = typeof docData?.latestDate === 'string' && docData.latestDate ? docData.latestDate : null;
            if (docData?.data) {
              const parsed = JSON.parse(docData.data);
              if (Array.isArray(parsed)) {
                cloudItems = parsed;
              }
            } else {
              cloudItems = [];
            }
          }
        } catch (e: unknown) {
          readFailed = true;
          readError = e instanceof Error ? e.message : String(e);
          console.warn(`[Sync] Failed to read appData/${colName}:`, e);
        }

        // Step B: Legacy subcollection fallback ONLY if appData read succeeded AND document truly does not exist yet
        if (!readFailed && !cloudDocExists) {
          try {
            const colRef = collection(db, 'users', currentUser.uid, colName);
            const snap = await withTimeout(getDocs(colRef), 15000);
            if (!snap.empty) {
              cloudItems = snap.docs.map(d => ({ id: d.id, ...d.data() }));
              cloudDocExists = true;
              console.log(`[Sync] Found ${cloudItems.length} legacy items in subcollection '${colName}'`);
            }
          } catch (e: unknown) {
            readFailed = true;
            readError = e instanceof Error ? e.message : String(e);
            console.warn(`[Sync] Failed to read subcollection '${colName}':`, e);
          }

          if (!readFailed && !cloudDocExists && colName === 'goals') {
            try {
              const colRef = collection(db, 'users', currentUser.uid, 'investmentGoals');
              const snap = await withTimeout(getDocs(colRef), 15000);
              if (!snap.empty) {
                cloudItems = snap.docs.map(d => ({ id: d.id, ...d.data() }));
                cloudDocExists = true;
              }
            } catch (e: unknown) {
              readFailed = true;
              readError = e instanceof Error ? e.message : String(e);
            }
          }
        }

        const evalResult = evaluateCollectionAction({
          colName,
          localKey,
          localItems,
          cloudItems,
          cloudUpdatedAt,
          cloudLatestDate,
          cloudDocExists,
          readFailed,
          readError,
        });

        return { ...evalResult, label };
      };

      const comparisons = await Promise.all(collectionSpecs.map(inspectCollection));
      const failedReads = comparisons.filter(c => c.readFailed);

      // Guard 1: If ANY read failed or timed out, NEVER upload local data or enable AutoSave!
      if (failedReads.length > 0 || settingsReadFailed) {
        const msg = '클라우드 데이터를 안전하게 불러오지 못했습니다 (네트워크 지연 또는 오류). 기존 클라우드 데이터를 보호하기 위해 자동 저장이 일시 중지되었습니다.';
        setIsSyncHealthy(false);
        setCloudSyncStatus('error');
        setCloudSyncError(msg);
        if (isManualTrigger) {
          alert(`${msg}\n\n인터넷 연결을 확인한 뒤 다시 시도해 주세요.`);
        }
        return;
      }

      const conflictingCollections = comparisons.filter(c => c.action === 'conflict');
      const safeApplyCloudCollections = comparisons.filter(c => c.action === 'apply_cloud');
      const safeUploadLocalCollections = comparisons.filter(c => c.action === 'upload_local');

      // Guard 2: If ANY conflict is detected (e.g., local has newer/more data than cloud), pause & ask the user!
      if (conflictingCollections.length > 0) {
        setIsSyncHealthy(false);
        setCloudSyncStatus('paused');
        setCloudSyncError('현재 기기(로컬)와 클라우드의 데이터가 서로 다릅니다. 데이터 유실 방지를 위해 확인 전까지 자동 저장이 일시 중지되었습니다.');
        setSyncConflict({
          comparisons,
          conflictingCollections,
          safeApplyCloudCollections,
          safeUploadLocalCollections,
          cloudSettings,
        });
        setIsConflictModalOpen(true);
        return;
      }

      // 3. Clean sync: apply cloud updates, upload first-time local collections, and sync metadata
      if (safeApplyCloudCollections.length > 0) {
        saveEmergencyLocalBackup(comparisons);
      }

      const specMap = new Map(collectionSpecs.map(s => [s.colName, s]));
      for (const comp of comparisons) {
        const spec = specMap.get(comp.colName);
        if (!spec) continue;

        if (comp.action === 'apply_cloud' && comp.cloudItems) {
          const jsonStr = JSON.stringify(comp.cloudItems);
          applyingCloudKeysRef.current.add(comp.colName);
          lastSyncedJsonMapRef.current[comp.colName] = jsonStr;
          setLocalCollectionMeta(comp.localKey, comp.cloudItems, comp.cloudMeta.updatedAt || Date.now());
          spec.setter(comp.cloudItems);
        } else if (comp.action === 'upload_local') {
          const jsonStr = JSON.stringify(comp.localItems);
          const ts = comp.localMeta.updatedAt || Date.now();
          await setDoc(doc(db, 'users', currentUser.uid, 'appData', comp.colName), {
            data: jsonStr,
            updatedAt: ts,
            itemCount: comp.localItems.length,
            latestDate: comp.localMeta.latestDate || '',
          });
          lastSyncedJsonMapRef.current[comp.colName] = jsonStr;
          setLocalCollectionMeta(comp.localKey, comp.localItems, ts);
        } else if (comp.action === 'noop') {
          lastSyncedJsonMapRef.current[comp.colName] = JSON.stringify(comp.localItems);
          if (comp.cloudMeta.updatedAt > 0 && comp.localMeta.updatedAt === 0) {
            setLocalCollectionMeta(comp.localKey, comp.localItems, comp.cloudMeta.updatedAt);
          }
        }
      }

      if (cloudSettings) {
        applyCloudSettings(cloudSettings);
      }

      setSyncConflict(null);
      setIsConflictModalOpen(false);
      setIsSyncHealthy(true);
      setCloudSyncStatus('saved');
      setCloudSyncError(null);
      setLastCloudSaveTime(Date.now());

      if (isManualTrigger) {
        const countMap: Record<string, number> = {};
        comparisons.forEach(c => {
          countMap[c.colName] = c.action === 'apply_cloud' ? c.cloudMeta.count : c.localMeta.count;
        });
        alert(`클라우드 동기화 완료!\n- 보유종목: ${countMap['stocks'] || 0}건\n- 매매기록: ${countMap['trades'] || 0}건\n- 증권계좌: ${countMap['accounts'] || 0}건\n- 입출금: ${countMap['transactions'] || 0}건\n- 확정손익: ${countMap['historicalGains'] || 0}건`);
      }
    } catch (error) {
      console.error("[Sync] Error syncing from Firestore:", error);
      setIsSyncHealthy(false);
      setCloudSyncStatus('error');
      setCloudSyncError('클라우드 동기화 중 오류가 발생했습니다. 기존 데이터 보호를 위해 자동 저장이 일시 중지되었습니다.');
      if (isManualTrigger) {
        alert("클라우드 동기화 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.");
      }
    } finally {
      setIsDataOperationInProgress(false);
      setIsInitialSyncDone(true);
      isSyncingRef.current = false;
    }
  }, [collectionSpecs, applyCloudSettings, saveEmergencyLocalBackup]);

  const syncRef = useRef(syncDataWithFirestore);
  useEffect(() => {
    syncRef.current = syncDataWithFirestore;
  }, [syncDataWithFirestore]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setIsAuthLoading(false);
      
      if (currentUser) {
        if (syncedUserUidRef.current !== currentUser.uid) {
          syncedUserUidRef.current = currentUser.uid;
          await syncRef.current(currentUser);
        }
      } else {
        syncedUserUidRef.current = null;
        setIsInitialSyncDone(false);
        setIsSyncHealthy(false);
        setCloudSyncStatus('idle');
        setCloudSyncError(null);
        setSyncConflict(null);
        setIsConflictModalOpen(false);
      }
    });
    return () => unsubscribe();
  }, []);

  // Auto-save hooks (guarded by isSyncHealthy)
  useAutoSave('brokers', 'brokers', brokers, user, isSyncHealthy, lastSyncedJsonMapRef, applyingCloudKeysRef, pendingFlushesRef, autoSaveCallbacks);
  useAutoSave('accounts', 'accounts', accounts, user, isSyncHealthy, lastSyncedJsonMapRef, applyingCloudKeysRef, pendingFlushesRef, autoSaveCallbacks);
  useAutoSave('bankAccounts', 'bankAccounts', bankAccounts, user, isSyncHealthy, lastSyncedJsonMapRef, applyingCloudKeysRef, pendingFlushesRef, autoSaveCallbacks);
  useAutoSave('stocks', 'stocks', stocks, user, isSyncHealthy, lastSyncedJsonMapRef, applyingCloudKeysRef, pendingFlushesRef, autoSaveCallbacks);
  useAutoSave('trades', 'trades', trades, user, isSyncHealthy, lastSyncedJsonMapRef, applyingCloudKeysRef, pendingFlushesRef, autoSaveCallbacks);
  useAutoSave('transactions', 'transactions', transactions, user, isSyncHealthy, lastSyncedJsonMapRef, applyingCloudKeysRef, pendingFlushesRef, autoSaveCallbacks);
  useAutoSave('goals', 'investmentGoals', investmentGoals, user, isSyncHealthy, lastSyncedJsonMapRef, applyingCloudKeysRef, pendingFlushesRef, autoSaveCallbacks);
  useAutoSave('monthlyValues', 'monthlyValues', monthlyValues, user, isSyncHealthy, lastSyncedJsonMapRef, applyingCloudKeysRef, pendingFlushesRef, autoSaveCallbacks);
  useAutoSave('historicalGains', 'historicalGains', historicalGains, user, isSyncHealthy, lastSyncedJsonMapRef, applyingCloudKeysRef, pendingFlushesRef, autoSaveCallbacks);

  // Auto-save settings (also guarded by isSyncHealthy & skips no-op writes)
  const lastSyncedSettingsRef = useRef<string | null>(null);
  useEffect(() => {
    if (!user || !isSyncHealthy) return;
    const settingsPayload = {
      email: user.email,
      initialPortfolio,
      alertThresholds,
      foregroundFetchInterval,
      backgroundFetchInterval,
      showSummary,
      theme,
      homeScreenPreference,
      retirementGoal,
      password,
      feeSettings,
    };
    const serialized = JSON.stringify(settingsPayload);
    if (lastSyncedSettingsRef.current === null) {
      lastSyncedSettingsRef.current = serialized;
      return;
    }
    if (lastSyncedSettingsRef.current === serialized) return;

    const timeout = setTimeout(async () => {
      const path = `users/${user.uid}`;
      try {
        await setDoc(doc(db, path), { ...settingsPayload, updatedAt: Date.now() }, { merge: true });
        lastSyncedSettingsRef.current = serialized;
      } catch (e) {
        console.warn(`[AutoSave] Error saving settings to Firestore:`, e);
      }
    }, 1500);
    return () => clearTimeout(timeout);
  }, [initialPortfolio, alertThresholds, foregroundFetchInterval, backgroundFetchInterval, showSummary, theme, homeScreenPreference, retirementGoal, password, feeSettings, user, isSyncHealthy]);

  const handleGoogleLogin = async () => {
    try {
      await signInWithGoogle();
    } catch (error: any) {
      console.error("Login Error:", error);
      let message = '로그인에 실패했습니다.';
      if (error?.code === 'auth/popup-blocked') {
        message = '팝업이 차단되었습니다. 브라우저 설정에서 팝업을 허용해주세요.';
      } else if (error?.code === 'auth/popup-closed-by-user') {
        message = '로그인 창이 닫혔습니다. 다시 시도해주세요.';
      }
      alert(message);
    }
  };

  const handleLogout = useCallback(async () => {
    try {
      await signOut(auth);
      setUser(null);
      syncedUserUidRef.current = null;
      setIsInitialSyncDone(false);
      setIsSyncHealthy(false);
      setCloudSyncStatus('idle');
      setCloudSyncError(null);
      setSyncConflict(null);
      setIsConflictModalOpen(false);
      alert("로그아웃되었습니다.");
    } catch (error) {
      console.error("Logout Error:", error);
    }
  }, []);

  const handleManualSyncFromCloud = useCallback(async () => {
    if (!user) {
      alert("로그인이 필요합니다.");
      return;
    }
    await syncDataWithFirestore(user, true);
  }, [user, syncDataWithFirestore]);

  const executeBackupToCloud = useCallback(async (forceOverwrite = false) => {
    if (!user) {
      alert("로그인이 필요합니다.");
      return;
    }
    setIsDataOperationInProgress(true);
    try {
      const collectionsToBackup = [
        { name: 'brokers', localKey: 'brokers', data: brokers },
        { name: 'accounts', localKey: 'accounts', data: accounts },
        { name: 'bankAccounts', localKey: 'bankAccounts', data: bankAccounts },
        { name: 'stocks', localKey: 'stocks', data: stocks },
        { name: 'trades', localKey: 'trades', data: trades },
        { name: 'transactions', localKey: 'transactions', data: transactions },
        { name: 'goals', localKey: 'investmentGoals', data: investmentGoals },
        { name: 'monthlyValues', localKey: 'monthlyValues', data: monthlyValues },
        { name: 'historicalGains', localKey: 'historicalGains', data: historicalGains },
      ];

      // Guard against overwriting newer cloud data when manually clicking Backup
      if (!forceOverwrite) {
        const warningDetails: string[] = [];
        const checkKeys = ['trades', 'transactions', 'monthlyValues', 'stocks'];
        await Promise.all(
          checkKeys.map(async (keyName) => {
            const target = collectionsToBackup.find(c => c.name === keyName);
            if (!target) return;
            try {
              const snap = await getDoc(doc(db, 'users', user.uid, 'appData', keyName));
              if (snap.exists() && snap.data()?.data) {
                const parsed = JSON.parse(snap.data().data);
                if (Array.isArray(parsed)) {
                  const cloudCount = parsed.length;
                  const cloudUpdatedAt = Number(snap.data()?.updatedAt) || 0;
                  const cloudLatestDate = (typeof snap.data()?.latestDate === 'string' && snap.data().latestDate) || extractLatestDate(parsed);
                  const localCount = (target.data || []).length;
                  const localMeta = getLocalCollectionMeta(target.localKey, target.data || []);

                  const cloudHasMore = cloudCount > localCount;
                  const cloudHasNewerDate = Boolean(cloudLatestDate && (!localMeta.latestDate || cloudLatestDate > localMeta.latestDate));
                  const cloudHasNewerTs = cloudUpdatedAt > 0 && localMeta.updatedAt > 0 && cloudUpdatedAt > localMeta.updatedAt + 5000;

                  if (cloudHasMore || cloudHasNewerDate || cloudHasNewerTs) {
                    const label = COLLECTION_LABELS[keyName] || keyName;
                    warningDetails.push(
                      `${label}: 클라우드(${cloudCount}건${cloudLatestDate ? `, 최근 ${cloudLatestDate}` : ''}) vs 현재 기기(${localCount}건${localMeta.latestDate ? `, 최근 ${localMeta.latestDate}` : ''})`
                    );
                  }
                }
              }
            } catch {
              // ignore pre-check network error
            }
          })
        );

        if (warningDetails.length > 0) {
          setBackupOverwriteWarning({ details: warningDetails });
          return;
        }
      }

      const now = Date.now();
      await Promise.all(
        collectionsToBackup.map(async (item) => {
          const payload = JSON.stringify(item.data || []);
          const byteSize = getUtf8ByteSize(payload);
          if (byteSize >= 980_000) {
            throw new Error(`${COLLECTION_LABELS[item.name] || item.name} 용량(${Math.round(byteSize / 1024)}KB)이 1MB 제한에 근접하여 백업할 수 없습니다.`);
          }
          await setDoc(doc(db, 'users', user.uid, 'appData', item.name), {
            data: payload,
            updatedAt: now,
            itemCount: Array.isArray(item.data) ? item.data.length : 0,
            latestDate: extractLatestDate(item.data || []) || '',
          });
          lastSyncedJsonMapRef.current[item.name] = payload;
          setLocalCollectionMeta(item.localKey, item.data || [], now);
        })
      );

      await setDoc(doc(db, 'users', user.uid), {
        email: user.email,
        initialPortfolio,
        alertThresholds,
        foregroundFetchInterval,
        backgroundFetchInterval,
        showSummary,
        theme,
        homeScreenPreference,
        retirementGoal,
        password,
        feeSettings,
        updatedAt: now,
      }, { merge: true });

      setBackupOverwriteWarning(null);
      setSyncConflict(null);
      setIsConflictModalOpen(false);
      setIsSyncHealthy(true);
      setCloudSyncStatus('saved');
      setCloudSyncError(null);
      setLastCloudSaveTime(now);
      alert("현재 데이터가 클라우드에 안전하게 백업되었습니다.");
    } catch (e: unknown) {
      console.error("[Backup] Error backing up data:", e);
      const msg = e instanceof Error ? e.message : String(e);
      setCloudSyncStatus('error');
      setCloudSyncError(`클라우드 백업 실패: ${msg}`);
      alert(`클라우드 백업 중 오류가 발생했습니다: ${msg}`);
    } finally {
      setIsDataOperationInProgress(false);
    }
  }, [user, brokers, accounts, bankAccounts, stocks, trades, transactions, investmentGoals, monthlyValues, historicalGains, initialPortfolio, alertThresholds, foregroundFetchInterval, backgroundFetchInterval, showSummary, theme, homeScreenPreference, retirementGoal, password, feeSettings]);

  const handleManualBackupToCloud = useCallback(async () => {
    await executeBackupToCloud(false);
  }, [executeBackupToCloud]);

  const handleExportEmergencyExcel = useCallback(() => {
    exportAllData(
      brokers,
      accounts,
      bankAccounts,
      stocks,
      initialPortfolio,
      trades,
      transactions,
      monthlyValues,
      historicalGains,
      alertThresholds,
      backgroundFetchInterval,
      showSummary,
      investmentGoals,
      `투자_데이터_안전백업_${new Date().toISOString().split('T')[0]}`,
      retirementGoal,
      feeSettings,
      homeScreenPreference,
      foregroundFetchInterval
    );
  }, [brokers, accounts, bankAccounts, stocks, initialPortfolio, trades, transactions, monthlyValues, historicalGains, alertThresholds, backgroundFetchInterval, showSummary, investmentGoals, retirementGoal, feeSettings, homeScreenPreference, foregroundFetchInterval]);

  const resolveConflictUseLocal = useCallback(async () => {
    await executeBackupToCloud(true);
  }, [executeBackupToCloud]);

  const resolveConflictUseCloud = useCallback(() => {
    if (!syncConflict) return;
    saveEmergencyLocalBackup(syncConflict.comparisons);
    const specMap = new Map(collectionSpecs.map(s => [s.colName, s]));

    for (const comp of syncConflict.comparisons) {
      const spec = specMap.get(comp.colName);
      if (!spec || !comp.cloudItems) continue;
      if (comp.cloudDocExists || comp.cloudItems.length > 0) {
        const jsonStr = JSON.stringify(comp.cloudItems);
        applyingCloudKeysRef.current.add(comp.colName);
        lastSyncedJsonMapRef.current[comp.colName] = jsonStr;
        setLocalCollectionMeta(comp.localKey, comp.cloudItems, comp.cloudMeta.updatedAt || Date.now());
        spec.setter(comp.cloudItems);
      }
    }
    if (syncConflict.cloudSettings) {
      applyCloudSettings(syncConflict.cloudSettings);
    }

    setSyncConflict(null);
    setIsConflictModalOpen(false);
    setIsSyncHealthy(true);
    setCloudSyncStatus('saved');
    setCloudSyncError(null);
    setLastCloudSaveTime(Date.now());
  }, [syncConflict, collectionSpecs, applyCloudSettings, saveEmergencyLocalBackup]);

  const resolveConflictDefer = useCallback(() => {
    setIsConflictModalOpen(false);
    setIsSyncHealthy(false);
    setCloudSyncStatus('paused');
  }, []);

  const handleManualRefresh = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    await fetchAndSetPrices();
    setIsRefreshing(false);
  };

  const swipeNavOrder = useMemo(() => {
    if (homeScreenPreference === Screen.Home) {
      return [
        Screen.Menu,
        Screen.StockStatus,
        Screen.Home,
        Screen.HoldingsStatus,
        Screen.AccountStatus,
      ];
    } else { // HOLDINGS_STATUS is home
      return [
        Screen.Menu,
        Screen.StockStatus,
        Screen.HoldingsStatus,
        Screen.Home,
        Screen.AccountStatus,
      ];
    }
  }, [homeScreenPreference]);

  const screenIndexRef = useRef(swipeNavOrder.findIndex(s => s === currentScreen));
  const notifiedWarningsRef = useRef(new Set<string>());
  
  useEffect(() => {
    fetch('/metadata.json')
        .then(response => response.json())
        .then(data => {
            if (data?.name) {
                const versionMatch = data.name.match(/V\d+\.\d+\.\d+/);
                if (versionMatch) {
                    setAppVersion(versionMatch[0]);
                }
            }
        })
        .catch(error => console.error("Failed to load app version:", error));
  }, []);
  
  useEffect(() => {
    if (homeScreenPreference) {
      setCurrentScreen(homeScreenPreference);
    }
  }, [homeScreenPreference]);

  const navigateToScreen = useCallback((newScreen: Screen) => {
      if (rebalancingStockId) {
        setRebalancingStockId(null);
      }
      const newIndex = swipeNavOrder.findIndex(s => s === newScreen);
      const oldIndex = screenIndexRef.current;
      
      if (newIndex === oldIndex) return;

      if (newIndex > oldIndex) {
          setAnimationClass('slide-in-from-right');
      } else if (newIndex < oldIndex) {
          setAnimationClass('slide-in-from-left');
      } else {
          setAnimationClass('');
      }
      
      screenIndexRef.current = newIndex;
      setCurrentScreen(newScreen);
  }, [swipeNavOrder, rebalancingStockId]);

  const navigateToRebalancing = useCallback((stockId: string) => {
    setRebalancingStockId(stockId);
    setAnimationClass('slide-in-from-right');
    screenIndexRef.current = -1;
    setCurrentScreen(Screen.Rebalancing);
  }, []);

  const SWIPE_THRESHOLD = 80;
  const touchStartX = useRef<number | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
      if (currentScreen === Screen.Rebalancing) return;
      touchStartX.current = e.targetTouches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
      if (currentScreen === Screen.Rebalancing || !touchStartX.current) return;
      
      const touchEndX = e.changedTouches[0].clientX;
      const distance = touchStartX.current - touchEndX;
      const isLeftSwipe = distance > SWIPE_THRESHOLD;
      const isRightSwipe = distance < -SWIPE_THRESHOLD;

      if (isLeftSwipe || isRightSwipe) {
          const currentIndex = swipeNavOrder.findIndex(s => s === currentScreen);
          if (currentIndex === -1) return;

          let nextIndex;
          if (isLeftSwipe) {
              nextIndex = currentIndex + 1;
          } else {
              nextIndex = currentIndex - 1;
          }

          if (nextIndex >= 0 && nextIndex < swipeNavOrder.length) {
              navigateToScreen(swipeNavOrder[nextIndex]);
          }
      }
      touchStartX.current = null;
  };

  useEffect(() => {
    const hasLaunchedBefore = localStorage.getItem('has_launched_before');
    if (!hasLaunchedBefore) {
      const existingTrades = localStorage.getItem('trades');
      const existingAccounts = localStorage.getItem('accounts');
      const existingStocks = localStorage.getItem('stocks');
      const existingTransactions = localStorage.getItem('transactions');
      
      const hasData = (existingTrades && existingTrades !== '[]') ||
                      (existingAccounts && existingAccounts !== '[]') ||
                      (existingStocks && existingStocks !== '[]') ||
                      (existingTransactions && existingTransactions !== '[]');

      if (!hasData) {
        console.log("First launch detected with no existing data. Clearing default template data.");
        setBrokers([]);
        setAccounts([]);
        setStocks([]);
        setInitialPortfolio({});
        setBankAccounts([]);
        setTrades([]);
        setTransactions([]);
        setMonthlyValues([]);
        setHistoricalGains([]);
        setInvestmentGoals([]);
      } else {
        console.log("Existing local data detected on initial launch. Preserving user data.");
      }
      localStorage.setItem('has_launched_before', 'true');
    }
  }, [setBrokers, setAccounts, setStocks, setInitialPortfolio, setBankAccounts, setTrades, setTransactions, setMonthlyValues, setHistoricalGains, setInvestmentGoals]);

  const stockMap = useMemo(() => new Map((stocks || []).map(s => [s.id, s])), [stocks]);
  const securityAccountIds = useMemo(() => new Set((accounts || []).map(a => a.id)), [accounts]);

  const tickersToFetch = useMemo(() => {
    const holdingsMap: { [stockId: string]: { quantity: number } } = {};
    (trades || []).forEach(trade => {
      if (!trade || !trade.stockId) return;
      if (!holdingsMap[trade.stockId]) {
        holdingsMap[trade.stockId] = { quantity: 0 };
      }
      const quantity = Number(trade.quantity) || 0;
      if (trade.tradeType === TradeType.Buy) {
        holdingsMap[trade.stockId].quantity += quantity;
      } else {
        holdingsMap[trade.stockId].quantity -= quantity;
      }
    });

    const stockIdsInHoldings = Object.entries(holdingsMap)
      .filter(([, data]) => data.quantity > 0.00001)
      .map(([stockId]) => stockId);
    
    const tickers = stockIdsInHoldings
      .map(stockId => stockMap.get(stockId)?.ticker)
      .filter((ticker): ticker is string => !!ticker);
      
    return [...new Set(tickers)];
  }, [trades, stockMap]);

  const isFetchingPricesRef = useRef(false);

  const fetchAndSetPrices = useCallback(async (): Promise<boolean> => {
    if (tickersToFetch.length === 0) {
      console.log('No stocks to fetch prices for.');
      return true;
    }

    if (isFetchingPricesRef.current) {
      console.log('Price fetch already in progress, skipping duplicate poll.');
      return true;
    }
    isFetchingPricesRef.current = true;
  
    try {
      console.log(`Fetching prices for ${tickersToFetch.length} tickers...`);
      const { prices: newPrices, errors } = await fetchStockPrices(tickersToFetch);
      
      if (Object.keys(newPrices).length > 0) {
        setStockPrices(prevPrices => ({
          ...prevPrices,
          ...newPrices,
        }));
      }
      
      const hasErrors = Object.keys(errors).length > 0;
      if (hasErrors) {
        console.warn('Some tickers failed to fetch (will be retried):', errors);
      }
      
      const isSuccess = Object.keys(newPrices).length > 0 || !hasErrors;
      return isSuccess;
    } catch (error) {
      console.warn('An unexpected error occurred during price fetch (will be retried):', error);
      return false;
    } finally {
      isFetchingPricesRef.current = false;
    }
  }, [tickersToFetch, setStockPrices]);

  const timeoutIdRef = useRef<number | null>(null);

  useEffect(() => {
    const FOREGROUND_INTERVAL = Math.max(3, Number(foregroundFetchInterval) || 10) * 1000;
    const BACKGROUND_INTERVAL = Math.max(1, Number(backgroundFetchInterval) || 5) * 60 * 1000;
    const FAILURE_RETRY_INTERVAL = Math.max(10, Number(foregroundFetchInterval) || 10) * 1000;

    const clearExistingTimeout = () => {
        if (timeoutIdRef.current) {
            clearTimeout(timeoutIdRef.current);
            timeoutIdRef.current = null;
        }
    };

    const poll = async () => {
        const wasSuccessful = await fetchAndSetPrices();
        
        let interval: number;
        if (wasSuccessful) {
            interval = document.visibilityState === 'visible'
                ? FOREGROUND_INTERVAL
                : BACKGROUND_INTERVAL;
            const unit = document.visibilityState === 'visible' ? `${interval / 1000}s` : `${interval / 60000}m`;
            console.log(`Fetch successful. Next poll scheduled in ${unit}.`);
        } else {
            interval = FAILURE_RETRY_INTERVAL;
            console.log(`Fetch failed. Retrying in ${interval / 1000}s.`);
        }
        
        clearExistingTimeout();
        timeoutIdRef.current = window.setTimeout(poll, interval);
    };
    
    const scheduleNextPoll = () => {
        clearExistingTimeout();
        const interval = document.visibilityState === 'visible'
            ? FOREGROUND_INTERVAL
            : BACKGROUND_INTERVAL;
        
        const unit = document.visibilityState === 'visible' ? `${interval / 1000}s` : `${interval / 60000}m`;
        console.log(`Next price fetch scheduled in ${unit}.`);
        timeoutIdRef.current = window.setTimeout(poll, interval);
    };

    const handleVisibilityChange = () => {
        clearExistingTimeout();
        if (document.visibilityState === 'visible') {
            console.log("App is active. Fetching immediately and resetting poll interval to foreground settings.");
            poll();
        } else {
            console.log(`App is inactive. Scheduling next fetch in ${backgroundFetchInterval} minutes.`);
            scheduleNextPoll();
        }
    };

    poll();

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
        clearExistingTimeout();
        document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [fetchAndSetPrices, foregroundFetchInterval, backgroundFetchInterval]);


  useEffect(() => {
    if (theme === Theme.Dark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);
  
  const toggleTheme = useCallback(() => {
    setTheme(prevTheme => prevTheme === Theme.Light ? Theme.Dark : Theme.Light);
  }, [setTheme]);

  const handleLogin = (pw: string) => {
    if (pw === '0000') {
      setPassword(null);
      setIsAuthenticated(true);
      alert("비밀번호가 초기화되었습니다. 환경설정에서 새로운 비밀번호를 설정해주세요.");
      return;
    }
    if (password && pw === password) {
      setIsAuthenticated(true);
    } else {
        alert("비밀번호가 틀렸습니다.");
    }
  };

  const handleAppExit = (shouldExport: boolean) => {
    setIsExitModalOpen(false);
    if (shouldExport) {
        exportAllData(
            brokers,
            accounts,
            bankAccounts,
            stocks,
            initialPortfolio,
            trades,
            transactions,
            monthlyValues,
            historicalGains,
            alertThresholds,
            backgroundFetchInterval,
            showSummary,
            investmentGoals,
            `투자 관리 앱 전체 데이터_${new Date().toISOString().split('T')[0]}`,
            retirementGoal,
            feeSettings,
            homeScreenPreference
        );
    }
    setTimeout(() => {
        document.body.innerHTML = '<div style="display:flex; justify-content:center; align-items:center; height:100vh; font-size:20px; color: #333; background-color: #f0f0f0; text-align: center; padding: 20px;">앱이 종료되었습니다.<br/>이 탭을 닫으셔도 좋습니다.</div>';
    }, 500);
  };
  
  const mainPortfolioTrades = useMemo(() => (trades || []).filter(t => !t.goalId), [trades]);
  const mainPortfolioTransactions = useMemo(() => (transactions || []).filter(t => !t.goalId), [transactions]);

  const totalCashBalance = useMemo(() => {
    let totalCash = 0;
    (accounts || []).forEach(account => {
        const cashBalance = calculateAccountCashBalance(
          account,
          mainPortfolioTrades,
          mainPortfolioTransactions,
          historicalGains,
          feeSettings,
          stockMap
        );
        totalCash += cashBalance;
    });
    return totalCash;
  }, [accounts, mainPortfolioTrades, mainPortfolioTransactions, historicalGains, feeSettings, stockMap]);


  const netExternalDeposits = useMemo(() => {
    return mainPortfolioTransactions.reduce((acc, t) => {
        if (t.transactionType === TransactionType.Dividend || t.transactionType === TransactionType.Interest) {
            return acc;
        }
        if (t.counterpartyAccountId && securityAccountIds.has(t.counterpartyAccountId)) {
            return acc;
        }
        const amount = Number(t.amount) || 0;
        if (t.transactionType === TransactionType.Deposit) {
            return acc + amount;
        }
        if (t.transactionType === TransactionType.Withdrawal) {
            return acc - amount;
        }
        return acc;
    }, 0);
  }, [mainPortfolioTransactions, securityAccountIds]);
  
  const financialSummary = useMemo(() => {
    const holdings: { [stockId: string]: { quantity: number } } = {};
    for (const trade of mainPortfolioTrades) {
      if (!trade || !trade.stockId) continue;
      const quantity = Number(trade.quantity) || 0;
      if (!holdings[trade.stockId]) holdings[trade.stockId] = { quantity: 0 };
      if (trade.tradeType === TradeType.Buy) {
        holdings[trade.stockId].quantity += quantity;
      } else {
        holdings[trade.stockId].quantity -= quantity;
      }
    }

    let currentStockValue = 0;
    const valueByStock: { [stockId: string]: number } = {};
    for (const stockId in holdings) {
        if (holdings[stockId].quantity > 0) {
            const stock = stockMap.get(stockId);
            const ticker = stock?.ticker;
            const currentPrice = ticker ? stockPrices[ticker] ?? 0 : 0;
            const value = holdings[stockId].quantity * currentPrice;
            currentStockValue += value;
            valueByStock[stockId] = value;
        }
    }
    
    const totalAssets = currentStockValue + totalCashBalance;
    const profitLoss = totalAssets - netExternalDeposits;
    const ccr = netExternalDeposits > 0 ? (profitLoss / netExternalDeposits) * 100 : 0;
    
    const cashFlows: { amount: number; date: Date }[] = [];
    mainPortfolioTransactions.forEach(t => {
        if (t.transactionType === TransactionType.Dividend || t.transactionType === TransactionType.Interest) return;
        if (t.counterpartyAccountId && securityAccountIds.has(t.counterpartyAccountId)) return;
        const amount = Number(t.amount) || 0;
        const date = new Date(t.date);
        if (t.transactionType === TransactionType.Deposit) {
            cashFlows.push({ amount: -amount, date });
        } else if (t.transactionType === TransactionType.Withdrawal) {
            cashFlows.push({ amount: amount, date });
        }
    });

    if (totalAssets > 0 || cashFlows.length > 0) {
        cashFlows.push({ amount: totalAssets, date: new Date() });
    }
    const mwrr = calculateXIRR(cashFlows);

    // Calculate CAGR from 2026-01-01
    const startDate202601 = new Date('2026-01-01');
    const cashFlowsFrom202601: { amount: number; date: Date }[] = [];
    
    const valueAtStart2026 = (monthlyValues || [])
        .filter(mv => new Date(mv.date).getTime() <= startDate202601.getTime())
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0]?.totalValue || 0;
    
    if (valueAtStart2026 > 0) {
        cashFlowsFrom202601.push({ amount: -valueAtStart2026, date: startDate202601 });
    }

    mainPortfolioTransactions.forEach(t => {
        const date = new Date(t.date);
        if (date < startDate202601) return;
        if (t.transactionType === TransactionType.Dividend || t.transactionType === TransactionType.Interest) return;
        if (t.counterpartyAccountId && securityAccountIds.has(t.counterpartyAccountId)) return;
        
        const amount = Number(t.amount) || 0;
        if (t.transactionType === TransactionType.Deposit) {
            cashFlowsFrom202601.push({ amount: -amount, date });
        } else if (t.transactionType === TransactionType.Withdrawal) {
            cashFlowsFrom202601.push({ amount: amount, date });
        }
    });

    if (totalAssets > 0) {
        cashFlowsFrom202601.push({ amount: totalAssets, date: new Date() });
    }
    const cagrFrom202601 = calculateXIRR(cashFlowsFrom202601);

    const currentYear = new Date().getFullYear();
    const startOfCurrentYear = new Date(currentYear, 0, 1);
    const lastYearValues = (monthlyValues || [])
        .filter(mv => new Date(mv.date).getTime() < startOfCurrentYear.getTime())
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    
    let startOfYearAssets;
    if (lastYearValues.length > 0) {
        startOfYearAssets = Number(lastYearValues[0].totalValue) || 0;
    } else {
        startOfYearAssets = mainPortfolioTransactions
            .filter(t => {
                if (new Date(t.date) >= startOfCurrentYear) return false;
                if (t.transactionType === TransactionType.Dividend || t.transactionType === TransactionType.Interest) return false;
                if (t.counterpartyAccountId && securityAccountIds.has(t.counterpartyAccountId)) return false;
                return true;
            })
            .reduce((acc, t) => {
                const amount = Number(t.amount) || 0;
                if (t.transactionType === TransactionType.Deposit) return acc + amount;
                if (t.transactionType === TransactionType.Withdrawal) return acc - amount;
                return acc;
            }, 0);
    }
    
    const netInflowThisYear = mainPortfolioTransactions
        .filter(t => {
            if (new Date(t.date).getFullYear() !== currentYear) return false;
            if (t.transactionType === TransactionType.Dividend || t.transactionType === TransactionType.Interest) return false;
            if (t.counterpartyAccountId && securityAccountIds.has(t.counterpartyAccountId)) return false;
            return true;
        })
        .reduce((acc, t) => {
          const amount = (Number(t.amount) || 0);
          if (t.transactionType === TransactionType.Deposit) return acc + amount;
          if (t.transactionType === TransactionType.Withdrawal) return acc - amount;
          return acc;
        }, 0);

    const ytdProfit = totalAssets - startOfYearAssets - netInflowThisYear;
    const ytdBase = startOfYearAssets + netInflowThisYear;
    const ytd = ytdBase > 0 ? (ytdProfit / ytdBase) * 100 : 0;
    const twrr = calculateTWRR(monthlyValues, mainPortfolioTransactions, securityAccountIds);
    const effectiveStocks = [...(stocks || [])];
    if (!effectiveStocks.some(s => s.id === 'stock-cash-balance' || s.ticker === 'CASH')) {
      effectiveStocks.push({
        id: 'stock-cash-balance',
        ticker: 'CASH',
        name: '예수금 (원화/외화)',
        category: PortfolioCategory.Cash,
        country: '한국',
        stockStrategy: '현금',
        isPortfolio: true,
        isEtf: false,
      });
    }

    const portfolioStockIds = new Set(effectiveStocks.filter(s => s.isPortfolio).map(s => s.id));
    
    let totalPortfolioStockValue = 0;
    for (const stockId in valueByStock) {
        if (portfolioStockIds.has(stockId)) {
            totalPortfolioStockValue += valueByStock[stockId];
        }
    }
    // Include total cash deposit balance in total portfolio value
    totalPortfolioStockValue += totalCashBalance;

    const targetPercentagesByCategory: { [key in PortfolioCategory]?: number } = {};
    const individualStocksWithDetails = effectiveStocks
      .filter(stock => stock.isPortfolio)
      .map(stock => {
        let currentValue = valueByStock[stock.id] || 0;
        if (stock.id === 'stock-cash-balance' || stock.ticker === 'CASH') {
          currentValue = totalCashBalance;
        }
        const currentWeight = totalPortfolioStockValue > 0 ? (currentValue / totalPortfolioStockValue) * 100 : 0;
        const targetWeight = (initialPortfolio || {})[stock.id] || 0;
        const requiredPurchase = (totalPortfolioStockValue * (targetWeight / 100)) - currentValue;
        const disparityRatio = targetWeight > 0 ? ((currentWeight - targetWeight) / targetWeight) * 100 : (currentWeight > 0 ? Infinity : 0);
        
        const category = (stock.category === '현금성자산' || stock.category === '현금형' || stock.category === '현금' ? PortfolioCategory.Cash : (stock.category === '대체' || stock.category === '금' ? PortfolioCategory.Alternatives : (stock.category || PortfolioCategory.Stock))) as PortfolioCategory;
        
        if (targetWeight > 0) {
            targetPercentagesByCategory[category] = (targetPercentagesByCategory[category] || 0) + targetWeight;
        }
        
        return {
            ...stock,
            category,
            currentValue,
            currentWeight,
            targetWeight,
            deviation: currentWeight - targetWeight,
            requiredPurchase,
            disparityRatio,
        };
      }).filter(s => s.currentValue > 0 || s.targetWeight > 0);


    const portfolioChartData = PORTFOLIO_CATEGORIES.map(category => {
      const stocksInCategory = individualStocksWithDetails.filter(s => s.category === category);
      const currentValue = stocksInCategory.reduce((sum, s) => sum + s.currentValue, 0);
      const currentPercentage = totalPortfolioStockValue > 0 ? (currentValue / totalPortfolioStockValue) * 100 : 0;
      const targetPercentage = targetPercentagesByCategory[category] || 0;
      
      return {
        name: category,
        value: currentValue,
        percentage: currentPercentage,
        targetPercentage: targetPercentage,
        difference: currentPercentage - targetPercentage,
        stocks: stocksInCategory.sort((a,b) => b.currentValue - a.currentValue),
      };
    }).filter(d => d.value > 0 || d.targetPercentage > 0);

    return {
      totalAssets,
      netExternalDeposits,
      profitLoss,
      ccr,
      mwrr,
      cagrFrom202601,
      ytd,
      twrr,
      chartData: portfolioChartData,
      allStocks: individualStocksWithDetails,
      totalPortfolioValue: totalPortfolioStockValue,
    };
  }, [mainPortfolioTrades, mainPortfolioTransactions, stocks, stockPrices, stockMap, initialPortfolio, totalCashBalance, netExternalDeposits, monthlyValues, securityAccountIds, accounts, historicalGains]);

  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'granted' && financialSummary) {
      const { allStocks } = financialSummary;
      const { global: globalThresholds, stocks: stockThresholds } = alertThresholds;

      const newWarnings: { name: string; disparityRatio: number }[] = [];

      allStocks.forEach((stock: any) => {
        if (stock.targetWeight > 0) {
          const stockThresh = stockThresholds[stock.id] || {};
          const warningThreshold = stockThresh.warning ?? globalThresholds.warning;
          const disparityDeviation = Math.abs(stock.disparityRatio);

          if (disparityDeviation > warningThreshold && !notifiedWarningsRef.current.has(stock.id)) {
            newWarnings.push({ name: stock.name, disparityRatio: stock.disparityRatio });
            notifiedWarningsRef.current.add(stock.id);
          } else if (disparityDeviation <= warningThreshold && notifiedWarningsRef.current.has(stock.id)) {
            // Clear notification status if it's back in range
            notifiedWarningsRef.current.delete(stock.id);
          }
        }
      });

      if (newWarnings.length > 0) {
        const notificationBody = newWarnings
          .map(w => `${w.name} (이격률 ${w.disparityRatio > 0 ? '+' : ''}${w.disparityRatio.toFixed(0)}%)`)
          .join(', ');
        
        if ('serviceWorker' in navigator && Notification.permission === 'granted') {
          navigator.serviceWorker.ready.then(registration => {
            registration.showNotification('리밸런싱 경고', {
              body: `목표 비중과 차이가 큰 종목이 있습니다: ${notificationBody}`,
              icon: '/icon.svg',
              tag: 'rebalancing-warning' // 동일한 경고가 중복되지 않도록 태그를 사용합니다.
            });
          });
        }
      }
    }
  }, [financialSummary, alertThresholds]);

  const renderScreen = () => {
    if (isAuthLoading) {
      return (
        <div className="flex flex-col items-center justify-center h-full">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-light-primary dark:border-dark-primary mb-4"></div>
          <p>사용자 정보를 확인하는 중...</p>
        </div>
      );
    }

    switch (currentScreen) {
      case Screen.Home:
        return <HomeScreen 
          navigateToRebalancing={navigateToRebalancing}
          financialSummary={financialSummary}
          alertThresholds={alertThresholds}
          showSummary={showSummary}
          monthlyValues={monthlyValues}
          transactions={mainPortfolioTransactions}
          accounts={accounts}
        />;
      case Screen.StockStatus:
        return <StockStatusScreen 
          trades={mainPortfolioTrades} 
          stocks={stocks} 
          stockPrices={stockPrices} 
          initialPortfolio={initialPortfolio} 
          feeSettings={feeSettings}
          totalCashBalance={totalCashBalance}
          accounts={accounts}
          brokers={brokers}
          transactions={mainPortfolioTransactions}
          historicalGains={historicalGains}
        />;
      case Screen.AccountStatus:
        return <AccountStatusScreen 
          accounts={accounts} 
          setAccounts={setAccounts}
          brokers={brokers} 
          trades={mainPortfolioTrades} 
          transactions={mainPortfolioTransactions} 
          setTransactions={setTransactions}
          setCurrentScreen={navigateToScreen}
          bankAccounts={bankAccounts}
          stocks={stocks}
          stockPrices={stockPrices}
          historicalGains={historicalGains}
          feeSettings={feeSettings}
        />;
      case Screen.HoldingsStatus:
        return <HoldingsStatusScreen
          trades={mainPortfolioTrades} 
          stocks={stocks} 
          stockPrices={stockPrices} 
          initialPortfolio={initialPortfolio} 
          alertThresholds={alertThresholds}
        />;
      case Screen.TradeHistory:
        return <TradeHistoryScreen trades={trades} setTrades={setTrades} accounts={accounts} stocks={stocks} investmentGoals={investmentGoals} feeSettings={feeSettings} />;
      case Screen.AccountTransactions:
        return <AccountTransactionsScreen 
          transactions={transactions} 
          setTransactions={setTransactions} 
          accounts={accounts}
          bankAccounts={bankAccounts}
          investmentGoals={investmentGoals}
        />;
      case Screen.ProfitManagement:
        return <ProfitManagementScreen
          trades={mainPortfolioTrades}
          stocks={stocks}
          accounts={accounts}
          transactions={mainPortfolioTransactions}
          setTransactions={setTransactions}
          setCurrentScreen={navigateToScreen}
          historicalGains={historicalGains}
          setHistoricalGains={setHistoricalGains}
          feeSettings={feeSettings}
        />;
      case Screen.MonthlyHistory:
        return <MonthlyHistoryScreen
          monthlyValues={monthlyValues}
          setMonthlyValues={setMonthlyValues}
          transactions={mainPortfolioTransactions}
        />;
      case Screen.GoalInvesting:
        return <RetirementGoalScreen
          retirementGoal={retirementGoal}
          setRetirementGoal={setRetirementGoal}
          currentTotalAssets={financialSummary.totalAssets}
          currentMwrr={financialSummary.cagrFrom202601}
          monthlyValues={monthlyValues}
        />;
      case Screen.Index:
        return <IndexScreen 
            appVersion={appVersion}
            brokers={brokers} setBrokers={setBrokers}
            accounts={accounts} setAccounts={setAccounts}
            bankAccounts={bankAccounts} setBankAccounts={setBankAccounts}
            stocks={stocks} setStocks={setStocks}
            initialPortfolio={initialPortfolio} setInitialPortfolio={setInitialPortfolio}
            password={password} setPassword={setPassword}
            trades={trades}
            transactions={transactions}
            monthlyValues={monthlyValues} setMonthlyValues={setMonthlyValues}
            historicalGains={historicalGains}
            investmentGoals={investmentGoals} setInvestmentGoals={setInvestmentGoals}
            setIsDataOperationInProgress={setIsDataOperationInProgress}
            onForceRemount={onForceRemount}
            foregroundFetchInterval={foregroundFetchInterval}
            setForegroundFetchInterval={setForegroundFetchInterval}
            backgroundFetchInterval={backgroundFetchInterval}
            setBackgroundFetchInterval={setBackgroundFetchInterval}
            showSummary={showSummary}
            setShowSummary={setShowSummary}
            alertThresholds={alertThresholds}
            setAlertThresholds={setAlertThresholds}
            homeScreenPreference={homeScreenPreference}
            setHomeScreenPreference={setHomeScreenPreference}
            user={user}
            feeSettings={feeSettings}
            setFeeSettings={setFeeSettings}
            onSyncFromCloud={handleManualSyncFromCloud}
            onBackupToCloud={handleManualBackupToCloud}
            onLogin={handleGoogleLogin}
          />;
      case Screen.Menu:
        return <MenuScreen setCurrentScreen={navigateToScreen} />;
      case Screen.AssetAllocation:
        return <AssetAllocationScreen
          accounts={accounts}
          brokers={brokers}
          trades={mainPortfolioTrades}
          transactions={mainPortfolioTransactions}
          stocks={stocks}
          setStocks={setStocks}
          stockPrices={stockPrices}
          historicalGains={historicalGains}
          feeSettings={feeSettings}
        />;
      case Screen.Rebalancing:
        return <RebalancingScreen
          stockId={rebalancingStockId!}
          setCurrentScreen={navigateToScreen}
          financialSummary={financialSummary}
          alertThresholds={alertThresholds}
        />;
      case Screen.ReturnAnalysis:
        return <ReturnAnalysisScreen
          financialSummary={financialSummary}
          monthlyValues={monthlyValues}
          transactions={mainPortfolioTransactions}
          accounts={accounts}
          onBackToHome={() => navigateToScreen(Screen.Home)}
        />;
      default:
        return <HomeScreen 
          navigateToRebalancing={navigateToRebalancing}
          navigateToReturnAnalysis={() => navigateToScreen(Screen.ReturnAnalysis)}
          financialSummary={financialSummary}
          alertThresholds={alertThresholds}
          showSummary={showSummary}
          monthlyValues={monthlyValues}
          transactions={transactions}
          accounts={accounts}
        />;
    }
  };

  if (!isAuthenticated) {
    return <PasswordScreen onLogin={handleLogin} />;
  }

  return (
    <div 
      className="min-h-screen bg-light-bg dark:bg-dark-bg text-light-text dark:text-dark-text font-sans"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div className="container mx-auto max-w-4xl px-2 sm:px-4 pt-4 pb-24">
        <Header 
          theme={theme} 
          toggleTheme={toggleTheme} 
          currentScreen={currentScreen} 
          onOpenExitModal={() => setIsExitModalOpen(true)}
          user={user}
          onLogin={handleGoogleLogin}
          onRefresh={handleManualRefresh}
          isRefreshing={isRefreshing}
          onSyncFromCloud={handleManualSyncFromCloud}
          onBackupToCloud={handleManualBackupToCloud}
          onLogout={handleLogout}
          cloudSyncStatus={cloudSyncStatus}
          lastCloudSaveTime={lastCloudSaveTime}
          cloudSyncError={cloudSyncError}
        />

        {user && (cloudSyncStatus === 'error' || cloudSyncStatus === 'paused') && (
          <div className={`mb-4 p-3.5 rounded-xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs shadow-sm ${
            cloudSyncStatus === 'error'
              ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800/60 text-red-900 dark:text-red-200'
              : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200'
          }`}>
            <div className="flex items-start gap-2.5">
              <BellAlertIcon className={`w-5 h-5 shrink-0 mt-0.5 ${cloudSyncStatus === 'error' ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400'}`} />
              <div>
                <p className="font-bold text-sm">
                  {cloudSyncStatus === 'error' ? '클라우드 자동 저장 오류 (데이터 보호 중)' : '클라우드 동기화 충돌 대기 (자동 저장 일시 중지)'}
                </p>
                <p className="mt-0.5 opacity-90">
                  {cloudSyncError || '기존 클라우드/로컬 데이터가 덮어씌워지지 않도록 자동 저장을 멈췄습니다.'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 self-end sm:self-auto shrink-0">
              {syncConflict ? (
                <button
                  onClick={() => setIsConflictModalOpen(true)}
                  className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-semibold rounded-lg text-xs shadow-sm transition-colors cursor-pointer"
                >
                  충돌 해결하기
                </button>
              ) : (
                <button
                  onClick={handleManualSyncFromCloud}
                  className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-lg text-xs shadow-sm transition-colors cursor-pointer"
                >
                  동기화 재시도
                </button>
              )}
              <button
                onClick={handleExportEmergencyExcel}
                className="px-3 py-1.5 bg-white dark:bg-slate-800 border border-gray-300 dark:border-slate-600 text-light-text dark:text-dark-text font-semibold rounded-lg text-xs shadow-sm hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                엑셀 백업
              </button>
            </div>
          </div>
        )}

        {!user && !isAuthLoading && (
          <div className="mb-4 p-3.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200 shadow-sm">
            <div className="flex items-start sm:items-center gap-2.5">
              <UserIcon className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
              <div>
                <p className="font-semibold text-amber-950 dark:text-amber-100 text-sm">현재 비로그인(게스트) 상태입니다</p>
                <p className="text-amber-800 dark:text-amber-300 mt-0.5">
                  다른 PC에서 클라우드에 백업한 자료를 휴대폰으로 불러오려면 PC와 <strong>동일한 구글 계정으로 로그인</strong>해 주세요.
                </p>
              </div>
            </div>
            <button
              onClick={handleGoogleLogin}
              className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-semibold rounded-lg text-xs shrink-0 shadow-sm transition-colors cursor-pointer self-end sm:self-auto"
            >
              구글 로그인
            </button>
          </div>
        )}

        <main key={currentScreen} className={animationClass}>
          {renderScreen()}
        </main>

        {isDataOperationInProgress && (
          <div className="absolute inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-2xl flex flex-col items-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-light-primary dark:border-dark-primary mb-4"></div>
              <p className="text-light-text dark:text-dark-text font-semibold">데이터 처리 중...</p>
              <p className="text-sm text-light-secondary dark:text-dark-secondary mt-2">잠시만 기다려 주세요.</p>
              <button
                type="button"
                onClick={() => setIsDataOperationInProgress(false)}
                className="mt-4 px-3 py-1 text-xs text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 border border-gray-300 dark:border-gray-600 rounded-md transition-colors"
              >
                닫기
              </button>
            </div>
          </div>
        )}
      </div>
      <BottomNav 
        currentScreen={currentScreen} 
        setCurrentScreen={navigateToScreen} 
        appVersion={appVersion}
        homeScreenPreference={homeScreenPreference}
      />

      <Modal isOpen={isExitModalOpen} onClose={() => setIsExitModalOpen(false)} title="앱 종료 확인">
        <p>앱을 종료하기 전에 현재 데이터를 엑셀 파일로 백업하시겠습니까?</p>
        <div className="flex justify-end mt-6 space-x-2">
            <Button onClick={() => setIsExitModalOpen(false)} variant="secondary">취소</Button>
            <Button onClick={() => handleAppExit(false)} variant="secondary">그냥 종료</Button>
            <Button onClick={() => handleAppExit(true)} className="bg-loss text-white hover:bg-red-700 focus:ring-red-500">내보내고 종료</Button>
        </div>
      </Modal>

      <Modal
        isOpen={isConflictModalOpen && Boolean(syncConflict)}
        onClose={resolveConflictDefer}
        title="⚠️ 클라우드 동기화 충돌 확인"
      >
        {syncConflict && (
          <div className="space-y-4 text-sm">
            <p className="text-light-text dark:text-dark-text leading-relaxed">
              현재 기기(로컬)와 클라우드에 저장된 데이터가 서로 다릅니다. <strong>오래된 데이터로 최신 데이터가 덮어씌워지는 것을 막기 위해</strong> 자동 동기화를 잠시 멈췄습니다.
            </p>

            <div className="max-h-60 overflow-y-auto border border-gray-200 dark:border-slate-700 rounded-lg divide-y divide-gray-200 dark:divide-slate-700 text-xs">
              {syncConflict.conflictingCollections.map((c) => (
                <div key={c.colName} className="p-3 bg-gray-50/70 dark:bg-slate-800/50 space-y-1.5">
                  <div className="font-bold text-light-text dark:text-dark-text">{c.label}</div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="p-2 rounded bg-blue-50 dark:bg-blue-950/40 border border-blue-200/70 dark:border-blue-800/50">
                      <div className="font-semibold text-blue-800 dark:text-blue-300">현재 기기 (로컬)</div>
                      <div className="mt-0.5 text-light-text dark:text-dark-text font-bold">{c.localMeta.count}건</div>
                      {c.localMeta.latestDate && <div className="text-[11px] opacity-80">최근일: {c.localMeta.latestDate}</div>}
                      <div className="text-[11px] opacity-75">수정: {formatSyncTimestamp(c.localMeta.updatedAt)}</div>
                    </div>
                    <div className="p-2 rounded bg-purple-50 dark:bg-purple-950/40 border border-purple-200/70 dark:border-purple-800/50">
                      <div className="font-semibold text-purple-800 dark:text-purple-300">클라우드</div>
                      <div className="mt-0.5 text-light-text dark:text-dark-text font-bold">{c.cloudMeta.count}건</div>
                      {c.cloudMeta.latestDate && <div className="text-[11px] opacity-80">최근일: {c.cloudMeta.latestDate}</div>}
                      <div className="text-[11px] opacity-75">저장: {formatSyncTimestamp(c.cloudMeta.updatedAt)}</div>
                    </div>
                  </div>
                  {c.conflictReason && (
                    <p className="text-[11px] text-amber-700 dark:text-amber-300">{c.conflictReason}</p>
                  )}
                </div>
              ))}
            </div>

            <div className="p-2.5 bg-gray-100 dark:bg-slate-800 rounded-lg flex items-center justify-between gap-2 text-xs">
              <span className="text-light-secondary dark:text-dark-secondary">선택 전 현재 기기 데이터를 파일로 보관하려면:</span>
              <Button onClick={handleExportEmergencyExcel} variant="secondary" className="text-xs py-1 px-2.5 shrink-0">
                엑셀로 먼저 백업
              </Button>
            </div>

            <div className="flex flex-col gap-2 pt-2">
              <Button onClick={resolveConflictUseLocal} className="w-full justify-center">
                현재 기기(로컬) 데이터 유지 &amp; 클라우드 덮어쓰기
              </Button>
              <Button onClick={resolveConflictUseCloud} variant="secondary" className="w-full justify-center">
                클라우드 데이터 불러오기 (현재 기기 덮어쓰기)
              </Button>
              <Button onClick={resolveConflictDefer} variant="secondary" className="w-full justify-center text-xs">
                보류 (자동 저장 일시 중지 상태로 계속 보기)
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={Boolean(backupOverwriteWarning)}
        onClose={() => setBackupOverwriteWarning(null)}
        title="⚠️ 클라우드에 더 최신 데이터가 있습니다"
      >
        {backupOverwriteWarning && (
          <div className="space-y-4 text-sm">
            <p className="text-light-text dark:text-dark-text leading-relaxed">
              클라우드에 현재 기기보다 <strong>더 많거나 더 최신 날짜의 데이터</strong>가 저장되어 있습니다. 그래도 현재 기기 데이터로 클라우드를 덮어쓰시겠습니까?
            </p>
            <ul className="list-disc list-inside space-y-1 text-xs bg-amber-50 dark:bg-amber-950/30 p-3 rounded-lg border border-amber-200 dark:border-amber-800/50 text-amber-900 dark:text-amber-200">
              {backupOverwriteWarning.details.map((d, i) => (
                <li key={i}>{d}</li>
              ))}
            </ul>
            <div className="flex flex-col sm:flex-row justify-end gap-2 pt-2">
              <Button onClick={() => setBackupOverwriteWarning(null)} variant="secondary">
                취소
              </Button>
              <Button
                onClick={() => {
                  setBackupOverwriteWarning(null);
                  void handleManualSyncFromCloud();
                }}
              >
                클라우드 데이터 확인/불러오기
              </Button>
              <Button
                onClick={() => { void executeBackupToCloud(true); }}
                className="bg-loss text-white hover:bg-red-700 focus:ring-red-500"
              >
                그래도 클라우드 덮어쓰기
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default App;