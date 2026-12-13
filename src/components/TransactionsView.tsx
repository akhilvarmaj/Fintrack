import React, { useState, useMemo } from 'react';
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  ArrowLeftRight,
  X,
} from 'lucide-react';
import { Transaction, TransactionCategory, CurrencyCode } from '../types/finance';
import { formatCurrency, CATEGORY_LABELS } from '../utils/formatters';
import {
  getTodayIST,
  getCurrentMonthKeyIST,
  formatFriendlyDate,
  formatDateLong,
  compareDatesDesc,
} from '../utils/dates';
import { calculateCashBalances, classifyTransaction } from '../utils/financeEngine';
import { ConfirmDialog, EmptyState, SurfaceCard } from './ui/Primitives';

interface TransactionsViewProps {
  transactions: Transaction[];
  openingBalance?: number;
  currency: CurrencyCode;
  notation: 'indian' | 'standard';
  isPrivacyMode: boolean;
  onOpenQuickAdd: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
}

type TypeFilter = 'all' | 'income' | 'expense' | 'non_operating';

export const TransactionsView: React.FC<TransactionsViewProps> = ({
  transactions,
  openingBalance = 0,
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
  const [monthFilter, setMonthFilter] = useState<string>('all'); // 'all' | 'YYYY-MM'
  const [confirmDelete, setConfirmDelete] = useState<Transaction | null>(null);

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    set.add(currentMonthKey);
    transactions.forEach((tx) => {
      if (tx.date && tx.date.length >= 7) set.add(tx.date.slice(0, 7));
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [transactions, currentMonthKey]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return [...transactions]
      .filter((tx) => {
        if (monthFilter !== 'all' && !tx.date.startsWith(monthFilter)) return false;
        if (categoryFilter !== 'all' && tx.category !== categoryFilter) return false;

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
  }, [transactions, monthFilter, categoryFilter, typeFilter, searchQuery]);

  const filteredSummary = useMemo(
    () => calculateCashBalances(filteredTransactions, 0),
    [filteredTransactions]
  );

  // Group chronologically by date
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

  const fmt = (val: number) =>
    isPrivacyMode ? '••••••' : formatCurrency(val, currency, { notation });

  const overallCash = useMemo(
    () => calculateCashBalances(transactions, openingBalance).availableCash,
    [transactions, openingBalance]
  );

  return (
    <div className="space-y-5 pb-24 lg:pb-10">
      {/* Summary Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-semibold text-[#172033] dark:text-white">
            Transaction Ledger
          </h2>
          <p className="text-xs sm:text-sm text-[#667085] dark:text-slate-400">
            {filteredTransactions.length} entries · Available cash {fmt(overallCash)}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenQuickAdd}
          className="ft-btn ft-btn-primary h-10 px-4 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add Transaction</span>
        </button>
      </div>

      {/* Filter Summary Strip */}
      <SurfaceCard className="p-4 grid grid-cols-3 gap-3 text-center sm:text-left">
        <div>
          <div className="text-[11px] sm:text-xs text-[#667085] dark:text-slate-400">
            Filtered Inflows
          </div>
          <div className="text-sm sm:text-base font-semibold font-mono-numbers text-[#159A72] mt-0.5">
            {fmt(filteredSummary.cashInflows)}
          </div>
        </div>
        <div>
          <div className="text-[11px] sm:text-xs text-[#667085] dark:text-slate-400">
            Filtered Outflows
          </div>
          <div className="text-sm sm:text-base font-semibold font-mono-numbers text-[#DC5555] mt-0.5">
            {fmt(filteredSummary.cashOutflows)}
          </div>
        </div>
        <div>
          <div className="text-[11px] sm:text-xs text-[#667085] dark:text-slate-400">
            Net Change
          </div>
          <div
            className={`text-sm sm:text-base font-semibold font-mono-numbers mt-0.5 ${
              filteredSummary.netCashChange >= 0
                ? 'text-[#172033] dark:text-white'
                : 'text-[#DC5555]'
            }`}
          >
            {filteredSummary.netCashChange > 0 && !isPrivacyMode ? '+' : ''}
            {fmt(filteredSummary.netCashChange)}
          </div>
        </div>
      </SurfaceCard>

      {/* Search & Filters */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1 flex items-center">
            <Search className="w-4 h-4 text-[#667085] absolute left-3.5 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search description, category, or notes..."
              className="w-full h-11 pl-10 pr-9 bg-white dark:bg-[#111827] border border-[#E7EBF0] dark:border-slate-800 rounded-xl text-sm text-[#172033] dark:text-white focus:outline-none focus:border-[#3B82F6]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 text-[#667085] hover:text-[#172033] dark:hover:text-white"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <select
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            aria-label="Filter by month"
            className="h-11 px-3 bg-white dark:bg-[#111827] border border-[#E7EBF0] dark:border-slate-800 rounded-xl text-xs sm:text-sm font-medium text-[#172033] dark:text-white focus:outline-none focus:border-[#3B82F6]"
          >
            <option value="all">All Months</option>
            {availableMonths.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | TransactionCategory)}
            aria-label="Filter by category"
            className="h-11 px-3 bg-white dark:bg-[#111827] border border-[#E7EBF0] dark:border-slate-800 rounded-xl text-xs sm:text-sm font-medium text-[#172033] dark:text-white focus:outline-none focus:border-[#3B82F6]"
          >
            <option value="all">All Categories</option>
            {(Object.keys(CATEGORY_LABELS) as TransactionCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>
        </div>

        {/* Segmented Type Filter */}
        <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] dark:bg-slate-800/80 rounded-xl overflow-x-auto no-scrollbar">
          {[
            { key: 'all', label: 'All' },
            { key: 'income', label: 'Income' },
            { key: 'expense', label: 'Expenses' },
            { key: 'non_operating', label: 'Loans, Debt & Capital' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setTypeFilter(tab.key as TypeFilter)}
              className={`flex-1 min-w-max px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                typeFilter === tab.key
                  ? 'bg-white dark:bg-[#111827] text-[#172033] dark:text-white shadow-xs'
                  : 'text-[#667085] dark:text-slate-400 hover:text-[#172033] dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Chronological Date-Grouped Timeline */}
      {groupedByDate.length === 0 ? (
        <EmptyState
          icon={<ArrowLeftRight className="w-6 h-6" />}
          title="No matching transactions"
          description={
            transactions.length === 0
              ? 'Record your first income, expense, loan, or capital movement.'
              : 'Try adjusting your search or filter selections.'
          }
          actionLabel="Add Transaction"
          onAction={onOpenQuickAdd}
        />
      ) : (
        <div className="space-y-4">
          {groupedByDate.map((group) => (
            <div key={group.date} className="space-y-1.5">
              <div className="flex items-center justify-between px-1 text-xs">
                <span className="font-semibold text-[#667085] dark:text-slate-400">
                  {formatFriendlyDate(group.date, todayIST)} · {formatDateLong(group.date)}
                </span>
                <span
                  className={`font-mono-numbers font-medium ${
                    group.netCash >= 0 ? 'text-[#159A72]' : 'text-[#DC5555]'
                  }`}
                >
                  {group.netCash > 0 && !isPrivacyMode ? '+' : ''}
                  {fmt(group.netCash)}
                </span>
              </div>

              <SurfaceCard className="divide-y divide-[#E7EBF0] dark:divide-slate-800 overflow-hidden">
                {group.items.map((tx) => {
                  const cls = classifyTransaction(tx);
                  return (
                    <div
                      key={tx.id}
                      className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F6F8FB]/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#172033] dark:text-slate-100 truncate">
                          {tx.title}
                        </div>
                        <div className="text-xs text-[#667085] dark:text-slate-400 flex flex-wrap items-center gap-1.5 mt-0.5">
                          <span>{CATEGORY_LABELS[tx.category] || tx.category}</span>
                          {tx.salaryPeriod && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>Salary Period {tx.salaryPeriod}</span>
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

                      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                        <span
                          className={`text-sm font-mono-numbers font-semibold ${
                            cls.isTransfer
                              ? 'text-[#667085] dark:text-slate-400'
                              : cls.cashDelta >= 0
                              ? 'text-[#159A72]'
                              : 'text-[#172033] dark:text-slate-100'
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
                          className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#667085] hover:text-[#3B82F6] hover:bg-[#F1F5F9] dark:hover:bg-slate-800 transition-colors"
                          aria-label={`Edit ${tx.title}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(tx)}
                          className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#667085] hover:text-[#DC5555] hover:bg-[#F1F5F9] dark:hover:bg-slate-800 transition-colors"
                          aria-label={`Delete ${tx.title}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </SurfaceCard>
            </div>
          ))}
        </div>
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
