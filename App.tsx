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
import { UserIcon } from './components/Icons';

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


// Custom hook for auto-saving data to Firestore
const useAutoSave = (key: string, data: any, user: any, isInitialSyncDone: boolean) => {
  useEffect(() => {
    if (!user || !isInitialSyncDone) return;
    
    const timeout = setTimeout(async () => {
      const path = `users/${user.uid}/appData/${key}`;
      try {
        await setDoc(doc(db, path), { data: JSON.stringify(data) });
      } catch (e) {
        console.warn(`[AutoSave] Error saving ${key} to Firestore:`, e);
      }
    }, 2000);
    
    return () => clearTimeout(timeout);
  }, [data, user, isInitialSyncDone, key]);
};

const App: React.FC<AppProps> = ({ onForceRemount }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [isInitialSyncDone, setIsInitialSyncDone] = useState(false);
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

  // Comprehensive Firestore <-> Local data synchronization
  const syncDataWithFirestore = useCallback(async (currentUser: User, isManualTrigger = false) => {
    if (isSyncingRef.current) {
      console.log("[Sync] Sync already in progress, skipping duplicate call.");
      return;
    }
    isSyncingRef.current = true;
    setIsDataOperationInProgress(true);

    const withTimeout = <T,>(p: Promise<T>, ms = 12000): Promise<T> =>
      Promise.race([
        p,
        new Promise<T>((_, reject) => setTimeout(() => reject(new Error('Fetch timeout')), ms))
      ]);

    try {
      console.log(`[Sync] Starting sync for user: ${currentUser.uid} (${currentUser.email})`);

      // 1. Sync User Settings
      try {
        const userRef = doc(db, 'users', currentUser.uid);
        const userSnap = await withTimeout(getDoc(userRef), 12000);
        if (userSnap.exists()) {
          const settings = userSnap.data();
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
        }
      } catch (err) {
        console.warn("[Sync] Error loading user settings document:", err);
      }

      // Helper to sync an individual collection
      const syncCollection = async (
        colName: string,
        setter: (items: any) => void,
        localKey: string,
        altLocalKey?: string
      ): Promise<{ name: string; count: number; source: string }> => {
        let cloudItems: any[] | null = null;

        // Step A: Try appData document schema (JSON stringified payload)
        try {
          const appDataRef = doc(db, 'users', currentUser.uid, 'appData', colName);
          const appDataSnap = await withTimeout(getDoc(appDataRef), 12000);
          if (appDataSnap.exists() && appDataSnap.data()?.data) {
            const parsed = JSON.parse(appDataSnap.data().data);
            if (Array.isArray(parsed) && parsed.length > 0) {
              cloudItems = parsed;
              console.log(`[Sync] Found ${cloudItems.length} items in appData/${colName}`);
            }
          }
        } catch (e) {
          console.warn(`[Sync] Failed to read appData/${colName}:`, e);
        }

        // Step B: If appData had 0 items, check subcollection schema
        if (!cloudItems || cloudItems.length === 0) {
          try {
            const colRef = collection(db, 'users', currentUser.uid, colName);
            const snap = await withTimeout(getDocs(colRef), 12000);
            if (!snap.empty) {
              cloudItems = snap.docs.map(d => ({ id: d.id, ...d.data() }));
              console.log(`[Sync] Found ${cloudItems.length} items in subcollection '${colName}'`);
              
              // Cache to appData for faster future reads
              try {
                const appDataRef = doc(db, 'users', currentUser.uid, 'appData', colName);
                await setDoc(appDataRef, { data: JSON.stringify(cloudItems) });
              } catch (cacheErr) {
                console.warn(`[Sync] Failed to cache '${colName}' to appData:`, cacheErr);
              }
            }
          } catch (e) {
            console.warn(`[Sync] Failed to read subcollection '${colName}':`, e);
          }
        }

        // Step C: If 'goals', also check 'investmentGoals' subcollection
        if (colName === 'goals' && (!cloudItems || cloudItems.length === 0)) {
          try {
            const colRef = collection(db, 'users', currentUser.uid, 'investmentGoals');
            const snap = await withTimeout(getDocs(colRef), 12000);
            if (!snap.empty) {
              cloudItems = snap.docs.map(d => ({ id: d.id, ...d.data() }));
              console.log(`[Sync] Found ${cloudItems.length} items in subcollection 'investmentGoals'`);
            }
          } catch (e) { /* ignore */ }
        }

        // Step D: Local fallback & safety check against overwriting with empty array
        const rawLocal = localStorage.getItem(localKey) || (altLocalKey ? localStorage.getItem(altLocalKey) : null);
        let localItems: any[] = [];
        try {
          if (rawLocal) {
            const parsedLocal = JSON.parse(rawLocal);
            if (Array.isArray(parsedLocal)) localItems = parsedLocal;
          }
        } catch (e) { /* ignore */ }

        if (cloudItems && cloudItems.length > 0) {
          setter(cloudItems);
          return { name: colName, count: cloudItems.length, source: 'cloud' };
        } else if (localItems.length > 0) {
          // Cloud has no data for this collection, but local storage has data!
          // NEVER wipe local data! Upload local data to cloud so it's safely backed up:
          console.log(`[Sync] Cloud empty for '${colName}', preserving ${localItems.length} local items & uploading to cloud`);
          try {
            const appDataRef = doc(db, 'users', currentUser.uid, 'appData', colName);
            await setDoc(appDataRef, { data: JSON.stringify(localItems) });
          } catch (uploadErr) {
            console.warn(`[Sync] Failed to upload local '${colName}' to cloud:`, uploadErr);
          }
          return { name: colName, count: localItems.length, source: 'local' };
        }

        return { name: colName, count: 0, source: 'empty' };
      };

      const results = await Promise.allSettled([
        syncCollection('brokers', setBrokers, 'brokers'),
        syncCollection('accounts', setAccounts, 'accounts'),
        syncCollection('bankAccounts', setBankAccounts, 'bankAccounts'),
        syncCollection('stocks', setStocks, 'stocks'),
        syncCollection('trades', setTrades, 'trades'),
        syncCollection('transactions', setTransactions, 'transactions'),
        syncCollection('goals', setInvestmentGoals, 'investmentGoals', 'goals'),
        syncCollection('monthlyValues', setMonthlyValues, 'monthlyValues'),
        syncCollection('historicalGains', setHistoricalGains, 'historicalGains'),
      ]);

      if (isManualTrigger) {
        const counts: Record<string, number> = {};
        results.forEach(res => {
          if (res.status === 'fulfilled') {
            counts[res.value.name] = res.value.count;
          }
        });
        alert(`클라우드 동기화 완료!\n- 보유종목: ${counts['stocks'] || 0}건\n- 매매기록: ${counts['trades'] || 0}건\n- 증권계좌: ${counts['accounts'] || 0}건\n- 입출금: ${counts['transactions'] || 0}건\n- 확정손익: ${counts['historicalGains'] || 0}건`);
      }
    } catch (error) {
      console.error("[Sync] Error syncing from Firestore:", error);
      if (isManualTrigger) {
        alert("클라우드 동기화 중 오류가 발생했습니다. 콘솔 로그를 확인해 주세요.");
      }
    } finally {
      setIsDataOperationInProgress(false);
      setIsInitialSyncDone(true);
      isSyncingRef.current = false;
    }
  }, [setBrokers, setAccounts, setBankAccounts, setStocks, setTrades, setTransactions, setInvestmentGoals, setMonthlyValues, setHistoricalGains, setInitialPortfolio, setAlertThresholds, setForegroundFetchInterval, setBackgroundFetchInterval, setShowSummary, setTheme, setHomeScreenPreference, setRetirementGoal, setPassword, setFeeSettings]);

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
      }
    });
    return () => unsubscribe();
  }, []);

  // Auto-save hooks
  useAutoSave('brokers', brokers, user, isInitialSyncDone);
  useAutoSave('accounts', accounts, user, isInitialSyncDone);
  useAutoSave('bankAccounts', bankAccounts, user, isInitialSyncDone);
  useAutoSave('stocks', stocks, user, isInitialSyncDone);
  useAutoSave('trades', trades, user, isInitialSyncDone);
  useAutoSave('transactions', transactions, user, isInitialSyncDone);
  useAutoSave('goals', investmentGoals, user, isInitialSyncDone);
  useAutoSave('monthlyValues', monthlyValues, user, isInitialSyncDone);
  useAutoSave('historicalGains', historicalGains, user, isInitialSyncDone);

  // Auto-save settings
  useEffect(() => {
    if (!user || !isInitialSyncDone) return;
    const timeout = setTimeout(async () => {
      const path = `users/${user.uid}`;
      try {
        await setDoc(doc(db, path), {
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
          feeSettings
        }, { merge: true });
      } catch (e) {
        console.warn(`[AutoSave] Error saving settings to Firestore:`, e);
      }
    }, 2000);
    return () => clearTimeout(timeout);
  }, [initialPortfolio, alertThresholds, foregroundFetchInterval, backgroundFetchInterval, showSummary, theme, homeScreenPreference, retirementGoal, password, feeSettings, user, isInitialSyncDone]);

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

  const handleManualBackupToCloud = useCallback(async () => {
    if (!user) {
      alert("로그인이 필요합니다.");
      return;
    }
    setIsDataOperationInProgress(true);
    try {
      const collectionsToBackup = [
        { name: 'brokers', data: brokers },
        { name: 'accounts', data: accounts },
        { name: 'bankAccounts', data: bankAccounts },
        { name: 'stocks', data: stocks },
        { name: 'trades', data: trades },
        { name: 'transactions', data: transactions },
        { name: 'goals', data: investmentGoals },
        { name: 'monthlyValues', data: monthlyValues },
        { name: 'historicalGains', data: historicalGains },
      ];

      await Promise.all(
        collectionsToBackup.map(item =>
          setDoc(doc(db, 'users', user.uid, 'appData', item.name), {
            data: JSON.stringify(item.data || [])
          })
        )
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
        feeSettings
      }, { merge: true });

      alert("현재 데이터가 클라우드에 안전하게 백업되었습니다.");
    } catch (e) {
      console.error("[Backup] Error backing up data:", e);
      alert("클라우드 백업 중 오류가 발생했습니다.");
    } finally {
      setIsDataOperationInProgress(false);
    }
  }, [user, brokers, accounts, bankAccounts, stocks, trades, transactions, investmentGoals, monthlyValues, historicalGains, initialPortfolio, alertThresholds, foregroundFetchInterval, backgroundFetchInterval, showSummary, theme, homeScreenPreference, retirementGoal, password, feeSettings]);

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
        />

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
    </div>
  );
};

export default App;