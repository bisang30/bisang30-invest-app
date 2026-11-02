import React, { useMemo, useState } from 'react';
import Card from '../components/ui/Card';
import Select from '../components/ui/Select';
import { MonthlyAccountValue, AccountTransaction, Account, TransactionType } from '../types';
import { 
  ArrowTrendingUpIcon, 
  ArrowTrendingDownIcon, 
  ChartBarIcon, 
  InformationCircleIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  BanknotesIcon,
  CircleStackIcon
} from '../components/Icons';
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, CartesianGrid, Cell } from 'recharts';

interface ReturnAnalysisScreenProps {
  financialSummary: {
    totalAssets: number;
    netExternalDeposits: number;
    profitLoss: number;
    ccr: number;
    mwrr: number;
    twrr: number;
    ytd: number;
    cagrFrom202601?: number;
    [key: string]: any;
  };
  monthlyValues: MonthlyAccountValue[];
  transactions: AccountTransaction[];
  accounts: Account[];
  onBackToHome?: () => void;
}

const formatCurrency = (value: number) => 
  new Intl.NumberFormat('ko-KR', { style: 'currency', currency: 'KRW' }).format(value);

const ReturnAnalysisScreen: React.FC<ReturnAnalysisScreenProps> = ({
  financialSummary,
  monthlyValues,
  transactions,
  accounts,
  onBackToHome
}) => {
  const [selectedYear, setSelectedYear] = useState<number | string>('전체');
  const [isGuideExpanded, setIsGuideExpanded] = useState(true);

  const securityAccountIds = useMemo(() => new Set((accounts || []).map(a => a.id)), [accounts]);

  // 연도 목록 추출
  const availableYears = useMemo(() => {
    const yearsInData: Set<number> = new Set((monthlyValues || []).map(mv => new Date(mv.date).getFullYear()));
    const currentYear = new Date().getFullYear();
    yearsInData.add(currentYear);
    const sortedYears = Array.from(yearsInData).sort((a, b) => b - a);
    return ['전체', ...sortedYears];
  }, [monthlyValues]);

  // 월별 구간 수익률(HPR: Holding Period Return) 및 누적 복리 수익률 계산
  const monthlyCalculations = useMemo(() => {
    if (!monthlyValues || monthlyValues.length < 2) return [];

    const sortedValues = [...monthlyValues].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    const results: Array<{
      dateStr: string;
      year: number;
      month: number;
      startValue: number;
      endValue: number;
      netCashFlow: number;
      gain: number;
      hpr: number;
      cumTwrr: number;
    }> = [];

    let runningCompounded = 1.0;

    for (let i = 1; i < sortedValues.length; i++) {
      const prev = sortedValues[i - 1];
      const curr = sortedValues[i];
      const prevDate = new Date(prev.date);
      const currDate = new Date(curr.date);

      const periodNetCashFlow = (transactions || [])
        .filter(t => {
          const txDate = new Date(t.date);
          if (txDate <= prevDate || txDate > currDate) return false;
          if (t.transactionType === TransactionType.Dividend || t.transactionType === TransactionType.Interest) return false;
          if (t.counterpartyAccountId && securityAccountIds.has(t.counterpartyAccountId)) return false;
          return true;
        })
        .reduce((acc, t) => {
          const amount = Number(t.amount) || 0;
          return t.transactionType === TransactionType.Deposit ? acc + amount : acc - amount;
        }, 0);

      const startValue = Number(prev.totalValue) || 0;
      const endValue = Number(curr.totalValue) || 0;
      const gain = endValue - startValue - periodNetCashFlow;
      const hpr = startValue > 0 ? (gain / startValue) * 100 : 0;

      runningCompounded *= (1 + hpr / 100);
      const cumTwrr = (runningCompounded - 1) * 100;

      results.push({
        dateStr: `${currDate.getFullYear()}.${String(currDate.getMonth() + 1).padStart(2, '0')}`,
        year: currDate.getFullYear(),
        month: currDate.getMonth() + 1,
        startValue,
        endValue,
        netCashFlow: periodNetCashFlow,
        gain,
        hpr,
        cumTwrr
      });
    }

    return results;
  }, [monthlyValues, transactions, securityAccountIds]);

  // 선택된 연도 필터링
  const filteredMonthlyCalculations = useMemo(() => {
    if (selectedYear === '전체') return monthlyCalculations;
    return monthlyCalculations.filter(m => m.year === Number(selectedYear));
  }, [monthlyCalculations, selectedYear]);

  return (
    <div className="space-y-6 pb-8">
      {/* 상단 네비게이션 및 헤더 */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-light-card dark:bg-dark-card p-4 rounded-xl shadow-sm border border-gray-200/80 dark:border-slate-700">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 bg-emerald-100 dark:bg-emerald-900/50 rounded-lg text-emerald-600 dark:text-emerald-400">
              <ChartBarIcon className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold text-light-text dark:text-dark-text">상세 수익률 분석</h1>
          </div>
          <p className="text-xs sm:text-sm text-light-secondary dark:text-dark-secondary mt-1">
            시간가중(TWRR)·금액가중(MWRR)·누적(CCR) 등 다각도 수익률 지표를 정밀 분석합니다.
          </p>
        </div>
        {onBackToHome && (
          <button
            onClick={onBackToHome}
            className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-gray-100 dark:bg-slate-800 text-light-text dark:text-dark-text hover:bg-gray-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            <span>&larr; 홈으로 돌아가기</span>
          </button>
        )}
      </div>

      {/* 기본 자산 요약 배너 */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-light-card dark:bg-dark-card p-4 rounded-xl shadow-sm border border-gray-200/80 dark:border-slate-700 flex items-center gap-3">
          <div className="p-2.5 bg-blue-100 dark:bg-blue-900/50 rounded-lg text-blue-600 dark:text-blue-400">
            <CircleStackIcon className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-light-secondary dark:text-dark-secondary">현재 총 평가자산</p>
            <p className="text-lg font-bold text-light-text dark:text-dark-text tracking-tight">
              {formatCurrency(financialSummary.totalAssets)}
            </p>
          </div>
        </div>

        <div className="bg-light-card dark:bg-dark-card p-4 rounded-xl shadow-sm border border-gray-200/80 dark:border-slate-700 flex items-center gap-3">
          <div className="p-2.5 bg-purple-100 dark:bg-purple-900/50 rounded-lg text-purple-600 dark:text-purple-400">
            <BanknotesIcon className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-light-secondary dark:text-dark-secondary">누적 순입금액(원금)</p>
            <p className="text-lg font-bold text-light-text dark:text-dark-text tracking-tight">
              {formatCurrency(financialSummary.netExternalDeposits)}
            </p>
          </div>
        </div>

        <div className="bg-light-card dark:bg-dark-card p-4 rounded-xl shadow-sm border border-gray-200/80 dark:border-slate-700 flex items-center gap-3">
          <div className={`p-2.5 rounded-lg ${financialSummary.profitLoss >= 0 ? 'bg-green-100 dark:bg-green-900/50 text-profit' : 'bg-red-100 dark:bg-red-900/50 text-loss'}`}>
            {financialSummary.profitLoss >= 0 ? <ArrowTrendingUpIcon className="w-5 h-5" /> : <ArrowTrendingDownIcon className="w-5 h-5" />}
          </div>
          <div>
            <p className="text-xs text-light-secondary dark:text-dark-secondary">누적 평가손익</p>
            <p className={`text-lg font-bold tracking-tight ${financialSummary.profitLoss >= 0 ? 'text-profit' : 'text-loss'}`}>
              {financialSummary.profitLoss >= 0 ? '+' : ''}{formatCurrency(financialSummary.profitLoss)}
            </p>
          </div>
        </div>
      </div>

      {/* 5대 수익률 종합 비교 카드 */}
      <Card title="5대 핵심 수익률 지표 비교">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 mt-2">
          {/* 1. 누적 총 수익률 (CCR) */}
          <div className="p-4 rounded-xl bg-gray-50 dark:bg-slate-800/70 border border-gray-200/70 dark:border-slate-700/60 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-light-secondary dark:text-dark-secondary">누적 총 수익률</span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-gray-200 dark:bg-slate-700 text-gray-700 dark:text-gray-300">CCR</span>
              </div>
              <p className={`text-2xl font-black mt-2 tracking-tight ${financialSummary.ccr >= 0 ? 'text-profit' : 'text-loss'}`}>
                {financialSummary.ccr >= 0 ? '+' : ''}{financialSummary.ccr.toFixed(2)}%
              </p>
            </div>
            <div className="mt-3 pt-2.5 border-t border-gray-200/60 dark:border-slate-700/60 text-[11px] text-light-secondary dark:text-dark-secondary leading-tight">
              <span className="font-medium text-light-text dark:text-dark-text">단순 손익률</span>: 순입금 원금 대비 현재 손익 비율
            </div>
          </div>

          {/* 2. 올해 수익률 (YTD) */}
          <div className="p-4 rounded-xl bg-gray-50 dark:bg-slate-800/70 border border-gray-200/70 dark:border-slate-700/60 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-light-secondary dark:text-dark-secondary">올해 수익률</span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-gray-200 dark:bg-slate-700 text-gray-700 dark:text-gray-300">YTD</span>
              </div>
              <p className={`text-2xl font-black mt-2 tracking-tight ${financialSummary.ytd >= 0 ? 'text-profit' : 'text-loss'}`}>
                {financialSummary.ytd >= 0 ? '+' : ''}{financialSummary.ytd.toFixed(2)}%
              </p>
            </div>
            <div className="mt-3 pt-2.5 border-t border-gray-200/60 dark:border-slate-700/60 text-[11px] text-light-secondary dark:text-dark-secondary leading-tight">
              <span className="font-medium text-light-text dark:text-dark-text">올해 성과</span>: 올해 1월 1일 이후 현재까지의 수익률
            </div>
          </div>

          {/* 3. 시간가중 수익률 (TWRR) */}
          <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 border-2 border-emerald-500/50 dark:border-emerald-500/40 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1">
                  <span>시간가중 수익률</span>
                  <span className="text-xs">⭐</span>
                </span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-200 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200">TWRR</span>
              </div>
              <p className={`text-2xl font-black mt-2 tracking-tight ${financialSummary.twrr >= 0 ? 'text-profit' : 'text-loss'}`}>
                {financialSummary.twrr >= 0 ? '+' : ''}{financialSummary.twrr.toFixed(2)}%
              </p>
            </div>
            <div className="mt-3 pt-2.5 border-t border-emerald-200/60 dark:border-emerald-800/60 text-[11px] text-emerald-900 dark:text-emerald-200 leading-tight">
              <span className="font-semibold">순수 운용 실력</span>: 입출금 타이밍 왜곡을 제거한 연환산 복리
            </div>
          </div>

          {/* 4. 금액가중 수익률 (MWRR) */}
          <div className="p-4 rounded-xl bg-gray-50 dark:bg-slate-800/70 border border-gray-200/70 dark:border-slate-700/60 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-light-secondary dark:text-dark-secondary">금액가중 수익률</span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-gray-200 dark:bg-slate-700 text-gray-700 dark:text-gray-300">MWRR</span>
              </div>
              <p className={`text-2xl font-black mt-2 tracking-tight ${financialSummary.mwrr >= 0 ? 'text-profit' : 'text-loss'}`}>
                {financialSummary.mwrr >= 0 ? '+' : ''}{financialSummary.mwrr.toFixed(2)}%
              </p>
            </div>
            <div className="mt-3 pt-2.5 border-t border-gray-200/60 dark:border-slate-700/60 text-[11px] text-light-secondary dark:text-dark-secondary leading-tight">
              <span className="font-medium text-light-text dark:text-dark-text">내부수익률(IRR)</span>: 입출금 규모와 시점을 반영한 개인 실질 성과
            </div>
          </div>

          {/* 5. 2026.01 이후 CAGR */}
          <div className="p-4 rounded-xl bg-gray-50 dark:bg-slate-800/70 border border-gray-200/70 dark:border-slate-700/60 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-light-secondary dark:text-dark-secondary">2026년 이후</span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-gray-200 dark:bg-slate-700 text-gray-700 dark:text-gray-300">CAGR</span>
              </div>
              <p className={`text-2xl font-black mt-2 tracking-tight ${(financialSummary.cagrFrom202601 ?? 0) >= 0 ? 'text-profit' : 'text-loss'}`}>
                {(financialSummary.cagrFrom202601 ?? 0) >= 0 ? '+' : ''}{(financialSummary.cagrFrom202601 ?? 0).toFixed(2)}%
              </p>
            </div>
            <div className="mt-3 pt-2.5 border-t border-gray-200/60 dark:border-slate-700/60 text-[11px] text-light-secondary dark:text-dark-secondary leading-tight">
              <span className="font-medium text-light-text dark:text-dark-text">목표 기준 연환산</span>: 2026.01.01 기준 XIRR 연평균 복리
            </div>
          </div>
        </div>
      </Card>

      {/* 수익률 해석 가이드 & 왜 TWRR과 MWRR/CCR이 다른지 상세 설명 */}
      <Card className="p-0 overflow-hidden border border-blue-200/80 dark:border-blue-900/50">
        <div 
          className="p-4 bg-blue-50/80 dark:bg-blue-950/30 flex items-center justify-between cursor-pointer hover:bg-blue-100/60 dark:hover:bg-blue-900/30 transition-colors"
          onClick={() => setIsGuideExpanded(!isGuideExpanded)}
        >
          <div className="flex items-center gap-2.5">
            <InformationCircleIcon className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
            <div>
              <h3 className="text-sm sm:text-base font-bold text-blue-950 dark:text-blue-100">
                수익률 비교 가이드: 왜 시간가중(TWRR)은 플러스인데 다른 지표는 마이너스일 수 있나요?
              </h3>
              <p className="text-xs text-blue-800 dark:text-blue-300 mt-0.5">
                현금 흐름(입출금)의 타이밍과 규모가 만드는 착시 현상을 이해하면 자산배분 성과가 명확해집니다.
              </p>
            </div>
          </div>
          {isGuideExpanded ? <ChevronUpIcon className="w-5 h-5 text-blue-700 dark:text-blue-300" /> : <ChevronDownIcon className="w-5 h-5 text-blue-700 dark:text-blue-300" />}
        </div>

        {isGuideExpanded && (
          <div className="p-4 sm:p-5 space-y-4 border-t border-blue-200/70 dark:border-blue-900/40 text-xs sm:text-sm text-light-text dark:text-dark-text">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-3.5 bg-gray-50 dark:bg-slate-800/60 rounded-xl border border-gray-200/70 dark:border-slate-700/60">
                <p className="font-bold text-light-text dark:text-dark-text mb-1.5 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                  시간가중 수익률 (TWRR)의 특징
                </p>
                <p className="text-light-secondary dark:text-dark-secondary leading-relaxed">
                  각 월별 구간의 순수 등락률을 구하여 기하 복리로 곱합니다. <strong>"내가 돈을 언제 얼마 넣었는가"</strong>와 상관없이, <strong>포트폴리오 종목 조합 자체의 순수 자산배분 실력</strong>을 평가할 때 글로벌 펀드 표준으로 사용됩니다.
                </p>
              </div>

              <div className="p-3.5 bg-gray-50 dark:bg-slate-800/60 rounded-xl border border-gray-200/70 dark:border-slate-700/60">
                <p className="font-bold text-light-text dark:text-dark-text mb-1.5 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                  금액가중 수익률 (MWRR / XIRR)의 특징
                </p>
                <p className="text-light-secondary dark:text-dark-secondary leading-relaxed">
                  돈이 많이 투입된 시점의 성과에 더 큰 가중치가 부여됩니다. <strong>"투자자 개인의 실제 통장 잔고가 불어난 속도"</strong>를 평가할 때 적합합니다.
                </p>
              </div>
            </div>

            <div className="p-3.5 bg-amber-50 dark:bg-amber-950/30 rounded-xl border border-amber-200 dark:border-amber-800/50">
              <p className="font-bold text-amber-900 dark:text-amber-200 mb-1">
                💡 TWRR은 +10.96%인데 CCR·MWRR이 마이너스인 대표적 이유:
              </p>
              <ul className="list-disc list-inside space-y-1 text-xs text-amber-800 dark:text-amber-300">
                <li>
                  <strong>자금 규모 효과</strong>: 초기 소액으로 투자할 때 높은 수익률(+30%)을 기록하고, 이후 큰 금액을 추가 입금한 뒤 최근 시장 조정(-5%)을 맞으면 총금액 손익(CCR·MWRR)은 마이너스가 되지만, 복리 포트폴리오 수익률(TWRR)은 플러스로 유지됩니다.
                </li>
                <li>
                  <strong>전략 평가 기준</strong>: 종목 선정과 자산배분 전략이 시장을 이기고 있는지 볼 때는 <strong>TWRR</strong>을, 실제 내 자산의 절대적 부의 증식을 볼 때는 <strong>CCR과 MWRR</strong>을 참고하세요.
                </li>
              </ul>
            </div>
          </div>
        )}
      </Card>

      {/* 월별 성과 추이 차트 및 테이블 */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-light-text dark:text-dark-text flex items-center gap-2">
            <span>📅 월별 손익 및 보유기간 수익률(HPR) 추이</span>
          </h2>
          <div className="w-36">
            <Select
              label=""
              id="return-year-select"
              value={selectedYear}
              onChange={(e) => {
                const val = e.target.value;
                setSelectedYear(val === '전체' ? '전체' : Number(val));
              }}
            >
              {availableYears.map(year => (
                <option key={year} value={year}>{year === '전체' ? '전체 기간' : `${year}년`}</option>
              ))}
            </Select>
          </div>
        </div>

        {filteredMonthlyCalculations.length > 0 ? (
          <>
            {/* 차트 */}
            <Card>
              <div className="h-64 sm:h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={filteredMonthlyCalculations} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="dateStr" tick={{ fontSize: 11 }} />
                    <YAxis 
                      yAxisId="left" 
                      tickFormatter={(v) => new Intl.NumberFormat('ko-KR', { notation: 'compact' }).format(v)}
                      tick={{ fontSize: 11 }}
                    />
                    <YAxis 
                      yAxisId="right" 
                      orientation="right" 
                      tickFormatter={(v) => `${v}%`}
                      tick={{ fontSize: 11 }}
                    />
                    <Tooltip 
                      formatter={(value: any, name: any) => {
                        if (name === '월간 손익') return [formatCurrency(Number(value)), name];
                        if (name === '월간 수익률(HPR)') return [`${Number(value).toFixed(2)}%`, name];
                        if (name === '누적 TWRR') return [`${Number(value).toFixed(2)}%`, name];
                        return [value, name];
                      }}
                    />
                    <Bar yAxisId="left" dataKey="gain" name="월간 손익" radius={[4, 4, 0, 0]}>
                      {filteredMonthlyCalculations.map((entry, index) => (
                        <Cell key={`bar-${index}`} fill={entry.gain >= 0 ? '#22c55e' : '#ef4444'} />
                      ))}
                    </Bar>
                    <Line yAxisId="right" type="monotone" dataKey="hpr" name="월간 수익률(HPR)" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3 }} />
                    <Line yAxisId="right" type="monotone" dataKey="cumTwrr" name="누적 TWRR" stroke="#10b981" strokeWidth={2} strokeDasharray="4 4" dot={{ r: 2 }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </Card>

            {/* 상세 내역 테이블 */}
            <Card className="p-0 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-gray-100 dark:bg-slate-800/90 text-light-secondary dark:text-dark-secondary uppercase border-b border-gray-200 dark:border-slate-700">
                    <tr>
                      <th className="py-3 px-3">기준월</th>
                      <th className="py-3 px-3 text-right">월초 자산</th>
                      <th className="py-3 px-3 text-right">월간 순입금</th>
                      <th className="py-3 px-3 text-right">월말 자산</th>
                      <th className="py-3 px-3 text-right">월간 손익</th>
                      <th className="py-3 px-3 text-right">월간 수익률(HPR)</th>
                      <th className="py-3 px-3 text-right">누적 TWRR</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
                    {filteredMonthlyCalculations.slice().reverse().map((item) => (
                      <tr key={item.dateStr} className="hover:bg-gray-50 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-3 font-semibold text-light-text dark:text-dark-text whitespace-nowrap">
                          {item.dateStr}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap text-light-secondary dark:text-dark-secondary">
                          {formatCurrency(item.startValue)}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap text-light-secondary dark:text-dark-secondary">
                          {item.netCashFlow !== 0 ? formatCurrency(item.netCashFlow) : '-'}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap font-medium text-light-text dark:text-dark-text">
                          {formatCurrency(item.endValue)}
                        </td>
                        <td className={`py-2.5 px-3 text-right whitespace-nowrap font-bold ${item.gain >= 0 ? 'text-profit' : 'text-loss'}`}>
                          {item.gain >= 0 ? '+' : ''}{formatCurrency(item.gain)}
                        </td>
                        <td className={`py-2.5 px-3 text-right whitespace-nowrap font-bold ${item.hpr >= 0 ? 'text-profit' : 'text-loss'}`}>
                          {item.hpr >= 0 ? '+' : ''}{item.hpr.toFixed(2)}%
                        </td>
                        <td className={`py-2.5 px-3 text-right whitespace-nowrap font-semibold ${item.cumTwrr >= 0 ? 'text-profit' : 'text-loss'}`}>
                          {item.cumTwrr >= 0 ? '+' : ''}{item.cumTwrr.toFixed(2)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        ) : (
          <Card className="text-center py-10">
            <p className="text-sm text-light-secondary dark:text-dark-secondary">
              월말 결산 데이터가 2건 이상 입력되어야 월별 구간 수익률이 계산됩니다.
            </p>
          </Card>
        )}
      </div>
    </div>
  );
};

export default ReturnAnalysisScreen;
