import React, { useState, useMemo } from 'react';
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  ArrowLeftRight,
  ArrowDownRight,
  ArrowUpRight,
  SlidersHorizontal,
  X,
  ShoppingCart,
  Home,
  Zap,
  Utensils,
  Car,
  Landmark,
} from 'lucide-react';
import { Transaction, TransactionCategory, CurrencyCode } from '../types/finance';
import { formatCurrency, CATEGORY_LABELS } from '../utils/formatters';
import {
  getTodayIST,
  getCurrentMonthKeyIST,
  formatFriendlyDate,
  formatDateLong,
  compareDatesDesc,
  getMonthLabel,
} from '../utils/dates';
import { calculateCashBalances, classifyTransaction } from '../utils/financeEngine';
import { Button, ConfirmDialog, EmptyState, SurfaceCard } from './ui/Primitives';
import { SegmentedTabs, TactileSlider } from './ui/InteractiveControls';
import { StaggerItem, StaggerList } from './ui/MotionPrimitives';

interface TransactionsViewProps {
  transactions: Transaction[];
  openingBalance?: number;
  openingBalances?: Record<string, number>;
  currency: CurrencyCode;
  notation: 'indian' | 'standard';
  isPrivacyMode: boolean;
  onOpenQuickAdd: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
}

type TypeFilter = 'all' | 'income' | 'expense' | 'non_operating';

function getTxCategoryIcon(tx: Transaction, cls: ReturnType<typeof classifyTransaction>) {
  switch (tx.category) {
    case 'groceries':
      return <ShoppingCart className="w-4 h-4" />;
    case 'dining':
      return <Utensils className="w-4 h-4" />;
    case 'rent':
      return <Home className="w-4 h-4" />;
    case 'utility':
    case 'subscription':
      return <Zap className="w-4 h-4" />;
    case 'travel':
      return <Car className="w-4 h-4" />;
    case 'salary':
      return <Landmark className="w-4 h-4" />;
    default:
      return cls.isTransfer ? (
        <ArrowLeftRight className="w-4 h-4" />
      ) : cls.cashDelta >= 0 ? (
        <ArrowDownRight className="w-4 h-4" />
      ) : (
        <ArrowUpRight className="w-4 h-4" />
      );
  }
}

export const TransactionsView: React.FC<TransactionsViewProps> = ({
  transactions,
  openingBalance = 0,
  openingBalances,
  currency,
  notation,
  isPrivacyMode,
  onOpenQuickAdd,
  onEditTransaction,
  onDeleteTransaction,
}) => {
  const todayIST = getTodayIST();
  const currentMonthKey = getCurrentMonthKeyIST();

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | TransactionCategory>('all');
  const [monthFilter, setMonthFilter] = useState<string>('all');
  const [minAmountFilter, setMinAmountFilter] = useState<number>(0);
  const [showFiltersPanel, setShowFiltersPanel] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Transaction | null>(null);

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    set.add(currentMonthKey);
    transactions.forEach((tx) => {
      if (tx.date && tx.date.length >= 7) set.add(tx.date.slice(0, 7));
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [transactions, currentMonthKey]);

  const maxTxAmount = useMemo(() => {
    const m = transactions.reduce((acc, t) => Math.max(acc, t.amount || 0), 0);
    return Math.max(10000, Math.ceil(m / 10000) * 10000);
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return [...transactions]
      .filter((tx) => {
        if (monthFilter !== 'all' && !tx.date.startsWith(monthFilter)) return false;
        if (categoryFilter !== 'all' && tx.category !== categoryFilter) return false;
        if (minAmountFilter > 0 && tx.amount < minAmountFilter) return false;

        const cls = classifyTransaction(tx);
        if (typeFilter === 'income' && !cls.isIncomeReportable) return false;
        if (typeFilter === 'expense' && !cls.isExpenseReportable) return false;
        if (
          typeFilter === 'non_operating' &&
          !cls.isLoanDisbursement &&
          !cls.isLoanPrincipalReturn &&
          !cls.isBorrowingReceived &&
          !cls.isDebtPrincipalRepayment &&
          !cls.isBusinessCapitalOut &&
          !cls.isBusinessCapitalReturn &&
          !cls.isTransfer
        ) {
          return false;
        }

        if (q) {
          const catLabel = (CATEGORY_LABELS[tx.category] || tx.category).toLowerCase();
          const match =
            tx.title.toLowerCase().includes(q) ||
            catLabel.includes(q) ||
            (tx.notes && tx.notes.toLowerCase().includes(q)) ||
            (tx.salaryPeriod && tx.salaryPeriod.includes(q));
          if (!match) return false;
        }
        return true;
      })
      .sort((a, b) => compareDatesDesc(a.date, b.date, a.createdAt, b.createdAt));
  }, [transactions, monthFilter, categoryFilter, minAmountFilter, typeFilter, searchQuery]);

  const filteredSummary = useMemo(
    () => calculateCashBalances(filteredTransactions, 0),
    [filteredTransactions]
  );

  const groupedByDate = useMemo(() => {
    const groups: Array<{ date: string; netCash: number; items: Transaction[] }> = [];
    const map = new Map<string, { date: string; netCash: number; items: Transaction[] }>();

    for (const tx of filteredTransactions) {
      const cls = classifyTransaction(tx);
      const existing = map.get(tx.date);
      if (existing) {
        existing.items.push(tx);
        existing.netCash += cls.cashDelta;
      } else {
        const group = { date: tx.date, netCash: cls.cashDelta, items: [tx] };
        map.set(tx.date, group);
        groups.push(group);
      }
    }
    return groups;
  }, [filteredTransactions]);

  const fmt = (val: number, compact = false) =>
    isPrivacyMode ? '••••••' : formatCurrency(val, currency, { notation, compact });

  const overallCash = useMemo(
    () =>
      calculateCashBalances(transactions, openingBalance, undefined, openingBalances)
        .availableCash,
    [transactions, openingBalance, openingBalances]
  );

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#111827] dark:text-[#F8FAFC]">
            Transactions
          </h2>
          <p className="text-xs sm:text-sm text-[#6B7280] dark:text-[#94A3B8] mt-0.5">
            <span className="font-mono-numbers font-bold">{filteredTransactions.length}</span> entries · Balance{' '}
            <span className="font-mono-numbers font-bold text-[#0B1F3B] dark:text-[#C9A24E]">
              {fmt(overallCash)}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowFiltersPanel((v) => !v)}
            className={`ft-btn ft-brutal-press h-10 px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 ${
              showFiltersPanel
                ? 'bg-[#0B1F3B] text-white border-[#0B1F3B] dark:bg-[#C9A24E] dark:text-[#0B1F3B]'
                : 'bg-[#FFFFFF] dark:bg-[#111B2E] text-[#111827] dark:text-[#F8FAFC] border-[#0B1F3B]/14 dark:border-white/14'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Filter</span>
          </button>
          <Button variant="gold" size="md" onClick={onOpenQuickAdd}>
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Add</span>
          </Button>
        </div>
      </div>

      {/* Segmented Filter Pills (All | Income | Expense | Transfer) */}
      <div className="overflow-x-auto no-scrollbar">
        <SegmentedTabs
          size="sm"
          value={typeFilter}
          onChange={setTypeFilter}
          options={[
            { value: 'all', label: 'All' },
            { value: 'income', label: 'Income' },
            { value: 'expense', label: 'Expense' },
            { value: 'non_operating', label: 'Transfer & Capital' },
          ]}
        />
      </div>

      {/* Month & Income / Expense Strip (Screen 2 signature card) */}
      <SurfaceCard className="p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <select
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            aria-label="Filter by month"
            className="ft-input h-9 px-3 rounded-xl text-xs sm:text-sm font-bold"
          >
            <option value="all">All Months</option>
            {availableMonths.map((m) => (
              <option key={m} value={m}>
                {getMonthLabel(m, true)}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-4 sm:gap-6">
            <div className="text-right">
              <div className="text-[11px] font-semibold text-[#6B7280] dark:text-[#94A3B8]">
                Income
              </div>
              <div className="text-sm sm:text-base font-bold font-mono-numbers text-[#16A34A] dark:text-[#4ADE80]">
                {fmt(filteredSummary.cashInflows)}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[11px] font-semibold text-[#6B7280] dark:text-[#94A3B8]">
                Expense
              </div>
              <div className="text-sm sm:text-base font-bold font-mono-numbers text-[#DC2626] dark:text-[#FB7185]">
                {fmt(filteredSummary.cashOutflows)}
              </div>
            </div>
          </div>
        </div>

        {/* Expandable Search & Amount Slider Drawer */}
        {showFiltersPanel && (
          <div className="pt-3 border-t border-[#0B1F3B]/8 dark:border-white/10 space-y-3">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1 flex items-center">
                <Search className="w-4 h-4 text-[#6B7280] dark:text-[#94A3B8] absolute left-3.5 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search description, category, or notes..."
                  className="ft-input w-full h-10 pl-10 pr-9 rounded-xl text-sm"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2 min-w-[32px] min-h-[32px] flex items-center justify-center text-[#6B7280] hover:text-[#111827] dark:hover:text-[#F8FAFC]"
                    aria-label="Clear search"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as 'all' | TransactionCategory)}
                aria-label="Filter by category"
                className="ft-input h-10 px-3 rounded-xl text-xs sm:text-sm font-semibold"
              >
                <option value="all">All Categories</option>
                {(Object.keys(CATEGORY_LABELS) as TransactionCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>

            <TactileSlider
              label="Min Amount Filter"
              value={minAmountFilter}
              min={0}
              max={maxTxAmount}
              step={1000}
              onChange={setMinAmountFilter}
              formatValue={(v) => (v === 0 ? 'All amounts' : `>= ${fmt(v, true)}`)}
            />
          </div>
        )}
      </SurfaceCard>

      {/* Date-Grouped White Ledger Cards */}
      {groupedByDate.length === 0 ? (
        <EmptyState
          icon={<ArrowLeftRight className="w-5 h-5" />}
          title="No matching transactions"
          description={
            transactions.length === 0
              ? 'Record your first income, expense, loan, or capital entry.'
              : 'Adjust search or filter selections.'
          }
          actionLabel="Add Transaction"
          onAction={onOpenQuickAdd}
        />
      ) : (
        <StaggerList className="space-y-4">
          {groupedByDate.map((group, gIdx) => (
            <StaggerItem key={group.date} index={gIdx} className="space-y-1.5">
              <div className="px-1 flex items-center justify-between text-xs">
                <span className="font-bold text-[#111827] dark:text-[#F8FAFC]">
                  {formatFriendlyDate(group.date, todayIST)},{' '}
                  <span className="font-medium text-[#6B7280] dark:text-[#94A3B8]">
                    {formatDateLong(group.date)}
                  </span>
                </span>
                <span
                  className={`font-mono-numbers font-bold ${
                    group.netCash >= 0
                      ? 'text-[#16A34A] dark:text-[#4ADE80]'
                      : 'text-[#DC2626] dark:text-[#FB7185]'
                  }`}
                >
                  {group.netCash > 0 && !isPrivacyMode ? '+' : ''}
                  {fmt(group.netCash)}
                </span>
              </div>

              <SurfaceCard className="overflow-hidden divide-y divide-[#0B1F3B]/8 dark:divide-white/8">
                {group.items.map((tx) => {
                  const cls = classifyTransaction(tx);
                  return (
                    <div
                      key={tx.id}
                      className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F4F6F9]/75 dark:hover:bg-[#16233B] transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                            cls.isTransfer
                              ? 'bg-[#E8EDF4] text-[#0B1F3B] dark:bg-[#16233B] dark:text-[#C9A24E]'
                              : cls.cashDelta >= 0
                              ? 'bg-[#DCFCE7] text-[#16A34A] dark:bg-[#16A34A]/20 dark:text-[#4ADE80]'
                              : 'ft-well text-[#4B5563] dark:text-[#CBD5E1]'
                          }`}
                        >
                          {getTxCategoryIcon(tx, cls)}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold text-[#111827] dark:text-[#F8FAFC] truncate">
                            {tx.title}
                          </div>
                          <div className="text-xs text-[#6B7280] dark:text-[#94A3B8] flex flex-wrap items-center gap-1.5 mt-0.5">
                            <span>{CATEGORY_LABELS[tx.category] || tx.category}</span>
                            {tx.salaryPeriod && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono-numbers">Period {tx.salaryPeriod}</span>
                              </>
                            )}
                            {tx.notes && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="truncate max-w-[240px]">{tx.notes}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                        <span
                          className={`text-sm font-mono-numbers font-bold mr-1 ${
                            cls.isTransfer
                              ? 'text-[#0B1F3B] dark:text-[#C9A24E]'
                              : cls.cashDelta >= 0
                              ? 'text-[#16A34A] dark:text-[#4ADE80]'
                              : 'text-[#DC2626] dark:text-[#FB7185]'
                          }`}
                        >
                          {isPrivacyMode
                            ? '••••'
                            : `${cls.isTransfer ? '' : cls.cashDelta >= 0 ? '+' : '-'}${formatCurrency(
                                tx.amount,
                                currency,
                                { notation }
                              )}`}
                        </span>
                        <button
                          type="button"
                          onClick={() => onEditTransaction(tx)}
                          className="ft-btn min-w-[38px] min-h-[38px] sm:min-w-[34px] sm:min-h-[34px] flex items-center justify-center rounded-xl text-[#6B7280] dark:text-[#94A3B8] hover:text-[#0B1F3B] dark:hover:text-[#C9A24E] hover:bg-[#EDF1F7] dark:hover:bg-[#16233B]"
                          aria-label={`Edit ${tx.title}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(tx)}
                          className="ft-btn min-w-[38px] min-h-[38px] sm:min-w-[34px] sm:min-h-[34px] flex items-center justify-center rounded-xl text-[#6B7280] dark:text-[#94A3B8] hover:text-[#DC2626] dark:hover:text-[#FB7185] hover:bg-[#FEE2E2] dark:hover:bg-[#DC2626]/15"
                          aria-label={`Delete ${tx.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </SurfaceCard>
            </StaggerItem>
          ))}
        </StaggerList>
      )}

      <ConfirmDialog
        isOpen={!!confirmDelete}
        title="Delete Transaction"
        message={
          confirmDelete
            ? `Delete "${confirmDelete.title}" (${formatCurrency(confirmDelete.amount, currency, {
                notation,
              })})? All balances will update immediately.`
            : ''
        }
        confirmLabel="Delete"
        onConfirm={() => {
          if (confirmDelete) onDeleteTransaction(confirmDelete.id);
          setConfirmDelete(null);
        }}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
};
