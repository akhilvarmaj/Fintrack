import React, { useState, useEffect } from 'react';
import {
  ArrowDownLeft,
  Calendar,
  CheckCircle2,
  History,
  Phone,
  Plus,
  Trash2,
  Edit2,
  X,
  AlertTriangle,
  Clock,
  Wallet,
  Receipt,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { DebtRecord, DebtRepayment, CurrencyCode } from '../types/finance';
import { formatCurrency, formatFriendlyDate } from '../utils/formatters';

interface DebtTrackerSectionProps {
  debts: DebtRecord[];
  currency: CurrencyCode;
  isPrivacyMode: boolean;
  onAddDebt: (debt: Omit<DebtRecord, 'id' | 'repaymentHistory'>, syncToWallet?: boolean) => void;
  onUpdateDebt: (id: string, updates: Partial<DebtRecord>) => void;
  onDeleteDebt: (id: string) => void;
  onLogDebtRepayment: (
    debtId: string,
    repayment: Omit<DebtRepayment, 'id'>,
    syncToWallet?: boolean
  ) => void;
  externalAddTrigger?: number;
}

export const DebtTrackerSection: React.FC<DebtTrackerSectionProps> = ({
  debts,
  currency,
  isPrivacyMode,
  onAddDebt,
  onUpdateDebt,
  onDeleteDebt,
  onLogDebtRepayment,
  externalAddTrigger,
}) => {
  // Modals
  const [isDebtModalOpen, setIsDebtModalOpen] = useState(false);
  const [editingDebt, setEditingDebt] = useState<DebtRecord | null>(null);
  const [isRepaymentModalOpen, setIsRepaymentModalOpen] = useState(false);
  const [selectedDebtForRepayment, setSelectedDebtForRepayment] = useState<DebtRecord | null>(null);
  const [viewHistoryDebt, setViewHistoryDebt] = useState<DebtRecord | null>(null);

  // Form states - Create/Edit Debt
  const [lenderName, setLenderName] = useState('');
  const [phone, setPhone] = useState('');
  const [principalAmount, setPrincipalAmount] = useState('');
  const [borrowDate, setBorrowDate] = useState(new Date().toISOString().split('T')[0]);
  const [dueDate, setDueDate] = useState('');
  const [interestRatePercent, setInterestRatePercent] = useState('0');
  const [debtNotes, setDebtNotes] = useState('');
  const [syncToWalletOnBorrow, setSyncToWalletOnBorrow] = useState(true);
  const [debtFormError, setDebtFormError] = useState('');

  // Form states - Repayment
  const [repaymentAmount, setRepaymentAmount] = useState('');
  const [repaymentDate, setRepaymentDate] = useState(new Date().toISOString().split('T')[0]);
  const [repaymentMode, setRepaymentMode] = useState<'cash' | 'upi' | 'bank_transfer' | 'other'>('upi');
  const [repaymentNotes, setRepaymentNotes] = useState('');
  const [syncToWalletOnRepay, setSyncToWalletOnRepay] = useState(true);
  const [repayFormError, setRepayFormError] = useState('');

  // Filter state
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'settled'>('active');

  // Trigger from top navbar or bottom (+) button
  useEffect(() => {
    if (externalAddTrigger && externalAddTrigger > 0) {
      openNewDebtModal();
    }
  }, [externalAddTrigger]);

  const openNewDebtModal = () => {
    setEditingDebt(null);
    setLenderName('');
    setPhone('');
    setPrincipalAmount('');
    setBorrowDate(new Date().toISOString().split('T')[0]);
    // Default return date: 30 days ahead
    const defDue = new Date();
    defDue.setDate(defDue.getDate() + 30);
    setDueDate(defDue.toISOString().split('T')[0]);
    setInterestRatePercent('0');
    setDebtNotes('');
    setSyncToWalletOnBorrow(true);
    setDebtFormError('');
    setIsDebtModalOpen(true);
  };

  const openEditDebtModal = (debt: DebtRecord) => {
    setEditingDebt(debt);
    setLenderName(debt.lenderName);
    setPhone(debt.phone || '');
    setPrincipalAmount(String(debt.principalAmount));
    setBorrowDate(debt.borrowDate);
    setDueDate(debt.dueDate);
    setInterestRatePercent(String(debt.interestRatePercent ?? 0));
    setDebtNotes(debt.notes || '');
    setSyncToWalletOnBorrow(false); // don't re-sync wallet on edit
    setDebtFormError('');
    setIsDebtModalOpen(true);
  };

  const handleDebtSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const principal = parseFloat(principalAmount);
    const rate = parseFloat(interestRatePercent) || 0;

    if (!lenderName.trim()) {
      setDebtFormError('Please enter lender or creditor name');
      return;
    }
    if (isNaN(principal) || principal <= 0) {
      setDebtFormError('Please enter a valid borrowed amount');
      return;
    }
    if (!dueDate) {
      setDebtFormError('Please select agreed return date');
      return;
    }

    if (editingDebt) {
      // Calculate remaining balance adjustments if principal changed
      const returnedSoFar = editingDebt.principalAmount - editingDebt.remainingBalance;
      const newRemaining = Math.max(0, principal - returnedSoFar);
      onUpdateDebt(editingDebt.id, {
        lenderName: lenderName.trim(),
        phone: phone.trim() || undefined,
        principalAmount: principal,
        remainingBalance: newRemaining,
        borrowDate,
        dueDate,
        interestRatePercent: rate,
        notes: debtNotes.trim() || undefined,
        status: newRemaining === 0 ? 'settled' : 'active',
      });
    } else {
      onAddDebt(
        {
          lenderName: lenderName.trim(),
          phone: phone.trim() || undefined,
          principalAmount: principal,
          remainingBalance: principal,
          borrowDate,
          dueDate,
          interestRatePercent: rate,
          status: 'active',
          notes: debtNotes.trim() || undefined,
        },
        syncToWalletOnBorrow
      );
    }

    try {
      confetti({ particleCount: 30, spread: 50, colors: ['#E11D48', '#F59E0B'] });
    } catch {}

    setIsDebtModalOpen(false);
  };

  const openRepaymentModal = (debt: DebtRecord) => {
    setSelectedDebtForRepayment(debt);
    setRepaymentAmount(String(debt.remainingBalance));
    setRepaymentDate(new Date().toISOString().split('T')[0]);
    setRepaymentMode('upi');
    setRepaymentNotes('');
    setSyncToWalletOnRepay(true);
    setRepayFormError('');
    setIsRepaymentModalOpen(true);
  };

  const handleRepaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDebtForRepayment) return;
    const amount = parseFloat(repaymentAmount);

    if (isNaN(amount) || amount <= 0) {
      setRepayFormError('Please enter a valid return payment amount');
      return;
    }
    if (amount > selectedDebtForRepayment.remainingBalance) {
      setRepayFormError(
        `Amount cannot exceed remaining debt balance of ${formatCurrency(
          selectedDebtForRepayment.remainingBalance,
          currency
        )}`
      );
      return;
    }

    onLogDebtRepayment(
      selectedDebtForRepayment.id,
      {
        date: repaymentDate,
        amount,
        paymentMode: repaymentMode,
        notes: repaymentNotes.trim() || undefined,
      },
      syncToWalletOnRepay
    );

    const isFullSettlement = amount >= selectedDebtForRepayment.remainingBalance;
    try {
      confetti({
        particleCount: isFullSettlement ? 80 : 35,
        spread: isFullSettlement ? 90 : 50,
        colors: isFullSettlement ? ['#10B981', '#F59E0B', '#3B82F6'] : ['#E11D48', '#F59E0B'],
      });
    } catch {}

    setIsRepaymentModalOpen(false);
  };

  // Helper: Return Date status calculation
  const getDebtDueInfo = (dueDateStr: string, remainingBalance: number) => {
    if (remainingBalance === 0) {
      return {
        label: 'Fully Settled',
        daysDiff: 0,
        badgeClass: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800',
        isOverdue: false,
        isDueToday: false,
        isUrgent: false,
      };
    }

    const todayStr = new Date().toISOString().split('T')[0];
    const today = new Date(todayStr);
    const target = new Date(dueDateStr);
    const diffMs = target.getTime() - today.getTime();
    const daysDiff = Math.round(diffMs / (1000 * 60 * 60 * 24));

    if (daysDiff < 0) {
      const overdueDays = Math.abs(daysDiff);
      return {
        label: `Overdue by ${overdueDays} day${overdueDays === 1 ? '' : 's'}`,
        daysDiff,
        badgeClass: 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300 border border-rose-300 dark:border-rose-700 font-bold animate-pulse',
        isOverdue: true,
        isDueToday: false,
        isUrgent: true,
      };
    }
    if (daysDiff === 0) {
      return {
        label: 'Return Due Today!',
        daysDiff: 0,
        badgeClass: 'bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-300 dark:border-amber-700 font-bold',
        isOverdue: false,
        isDueToday: true,
        isUrgent: true,
      };
    }
    if (daysDiff <= 3) {
      return {
        label: `Due in ${daysDiff} day${daysDiff === 1 ? '' : 's'} (Soon)`,
        daysDiff,
        badgeClass: 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200 dark:border-amber-800 font-semibold',
        isOverdue: false,
        isDueToday: false,
        isUrgent: true,
      };
    }
    return {
      label: `Due in ${daysDiff} days`,
      daysDiff,
      badgeClass: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700',
      isOverdue: false,
      isDueToday: false,
      isUrgent: false,
    };
  };

  // Helper: Elapsed time since borrow date
  const getElapsedBorrowTime = (borrowDateStr: string) => {
    if (!borrowDateStr) return '';
    const today = new Date();
    const borrowed = new Date(borrowDateStr);
    const diffDays = Math.max(0, Math.floor((today.getTime() - borrowed.getTime()) / (1000 * 60 * 60 * 24)));
    if (diffDays === 0) return 'Borrowed today';
    if (diffDays < 30) return `Borrowed ${diffDays} day${diffDays === 1 ? '' : 's'} ago`;
    const months = Math.floor(diffDays / 30);
    const rem = diffDays % 30;
    return rem > 0 ? `Borrowed ${months}m ${rem}d ago` : `Borrowed ${months}m ago`;
  };

  // Aggregates
  const totalPrincipalBorrowed = debts.reduce((sum, d) => sum + d.principalAmount, 0);
  const totalDebtRemaining = debts.reduce((sum, d) => sum + (d.status === 'settled' ? 0 : d.remainingBalance), 0);
  const totalDebtReturned = totalPrincipalBorrowed - totalDebtRemaining;

  // Filtered list
  const filteredDebts = debts.filter((d) => {
    if (statusFilter === 'active') return d.remainingBalance > 0 && d.status !== 'settled';
    if (statusFilter === 'settled') return d.remainingBalance === 0 || d.status === 'settled';
    return true;
  });

  return (
    <div className="space-y-4">
      {/* Debts Overview Card */}
      <div className="app-card rounded-3xl p-6 relative overflow-hidden border border-rose-200 dark:border-rose-900/40 bg-gradient-to-br from-white to-rose-50/30 dark:from-slate-900 dark:to-rose-950/20">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                Total Outstanding Debt (Money You Owe)
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300">
                Payables
              </span>
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold font-mono text-slate-900 dark:text-white mt-1">
              {isPrivacyMode ? '••••••' : formatCurrency(totalDebtRemaining, currency)}
            </div>
            <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-semibold mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>
                Total Borrowed: <strong className="text-slate-700 dark:text-slate-200">{isPrivacyMode ? '•••' : formatCurrency(totalPrincipalBorrowed, currency)}</strong>
              </span>
              <span>•</span>
              <span className="text-emerald-600 dark:text-emerald-400">
                Total Returned: <strong className="font-mono">{isPrivacyMode ? '•••' : formatCurrency(totalDebtReturned, currency)}</strong>
              </span>
            </div>
          </div>

          <button
            onClick={openNewDebtModal}
            className="btn-3d btn-3d-rose px-4 py-3 rounded-2xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 shrink-0 shadow-sm"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Record Borrowed Money</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs font-semibold">
          <button
            onClick={() => setStatusFilter('active')}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              statusFilter === 'active'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs font-bold'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Active Debts ({debts.filter((d) => d.remainingBalance > 0 && d.status !== 'settled').length})
          </button>
          <button
            onClick={() => setStatusFilter('settled')}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              statusFilter === 'settled'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs font-bold'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Settled ({debts.filter((d) => d.remainingBalance === 0 || d.status === 'settled').length})
          </button>
          <button
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              statusFilter === 'all'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs font-bold'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            All ({debts.length})
          </button>
        </div>

        <span className="text-xs text-slate-400">
          {filteredDebts.length} record{filteredDebts.length === 1 ? '' : 's'}
        </span>
      </div>

      {/* Debts List */}
      <div className="space-y-3">
        {filteredDebts.length === 0 ? (
          <div className="app-card p-10 rounded-3xl text-center space-y-4 border border-dashed border-slate-300 dark:border-slate-800">
            <div className="w-14 h-14 rounded-2xl bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
              <ArrowDownLeft className="w-7 h-7" />
            </div>
            <div>
              <h4 className="text-base font-bold text-slate-900 dark:text-white">
                {statusFilter === 'settled'
                  ? 'No Settled Debts Found'
                  : 'No Borrowed Money Logged'}
              </h4>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                {statusFilter === 'settled'
                  ? 'Debts that have been fully returned will appear here.'
                  : 'Track money you borrow from friends, family, or lenders, set promised return dates, and get proactive alerts.'}
              </p>
            </div>
            {statusFilter !== 'settled' && (
              <button
                onClick={openNewDebtModal}
                className="btn-3d btn-3d-rose px-5 py-3 rounded-2xl text-sm font-bold inline-flex items-center gap-2"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>Record First Borrowed Debt</span>
              </button>
            )}
          </div>
        ) : (
          filteredDebts.map((debt) => {
            const dueInfo = getDebtDueInfo(debt.dueDate, debt.remainingBalance);
            const elapsed = getElapsedBorrowTime(debt.borrowDate);
            const returnedAmount = debt.principalAmount - debt.remainingBalance;
            const progressPercent = Math.min(
              100,
              Math.round((returnedAmount / (debt.principalAmount || 1)) * 100)
            );

            return (
              <div
                key={debt.id}
                className={`app-card p-5 rounded-2xl space-y-3.5 transition border ${
                  dueInfo.isOverdue
                    ? 'border-rose-400 dark:border-rose-800 shadow-rose-500/10 shadow-lg'
                    : dueInfo.isDueToday
                    ? 'border-amber-400 dark:border-amber-800 shadow-amber-500/10 shadow-lg'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                {/* Header Row: Lender, Badges, Balances */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400 flex items-center justify-center shrink-0">
                      <ArrowDownLeft className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-base font-bold text-slate-900 dark:text-white">
                          {debt.lenderName}
                        </h4>
                        <span className={`text-[11px] px-2 py-0.5 rounded-md font-semibold ${dueInfo.badgeClass}`}>
                          {dueInfo.label}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 mt-1 flex-wrap">
                        {debt.phone && (
                          <a
                            href={`tel:${debt.phone}`}
                            className="flex items-center gap-1 hover:text-rose-600 dark:hover:text-rose-400"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            <span>{debt.phone}</span>
                          </a>
                        )}
                        <span>{elapsed}</span>
                      </div>
                    </div>
                  </div>

                  {/* Balance Display */}
                  <div className="text-right shrink-0">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Remaining
                    </span>
                    <div className="text-lg sm:text-xl font-bold font-mono text-rose-600 dark:text-rose-400">
                      {isPrivacyMode ? '••••••' : formatCurrency(debt.remainingBalance, currency)}
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono">
                      of {isPrivacyMode ? '••••' : formatCurrency(debt.principalAmount, currency)}
                    </div>
                  </div>
                </div>

                {/* Progress bar of repayment */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    <span>Repayment Progress</span>
                    <span>
                      {progressPercent}% returned ({formatCurrency(returnedAmount, currency)})
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-500 rounded-full ${
                        progressPercent === 100
                          ? 'bg-emerald-500'
                          : progressPercent > 50
                          ? 'bg-amber-500'
                          : 'bg-rose-500'
                      }`}
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                </div>

                {/* Dates & Details Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 py-2 px-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl text-xs">
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-semibold">
                      Date Taken
                    </span>
                    <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1 mt-0.5">
                      <Calendar className="w-3 h-3 text-slate-400" />
                      {formatFriendlyDate(debt.borrowDate)}
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-semibold">
                      Agreed Return Date
                    </span>
                    <span
                      className={`font-semibold flex items-center gap-1 mt-0.5 ${
                        dueInfo.isOverdue
                          ? 'text-rose-600 dark:text-rose-400 font-bold'
                          : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <Clock className="w-3 h-3" />
                      {formatFriendlyDate(debt.dueDate)}
                    </span>
                  </div>

                  <div className="col-span-2 sm:col-span-1">
                    <span className="text-slate-400 block text-[10px] uppercase font-semibold">
                      Interest Terms
                    </span>
                    <span className="font-semibold text-slate-700 dark:text-slate-300 mt-0.5 block">
                      {debt.interestRatePercent && debt.interestRatePercent > 0
                        ? `${debt.interestRatePercent}% interest`
                        : '0% (Interest-Free)'}
                    </span>
                  </div>
                </div>

                {debt.notes && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 italic bg-amber-50/50 dark:bg-amber-950/20 px-3 py-1.5 rounded-lg border border-amber-100 dark:border-amber-900/30">
                    &ldquo;{debt.notes}&rdquo;
                  </p>
                )}

                {/* Bottom Actions Bar */}
                <div className="pt-2 flex items-center justify-between border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    {debt.remainingBalance > 0 && debt.status !== 'settled' && (
                      <button
                        onClick={() => openRepaymentModal(debt)}
                        className="btn-3d btn-3d-rose px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow-xs"
                      >
                        <Receipt className="w-3.5 h-3.5" />
                        <span>Return Money</span>
                      </button>
                    )}

                    <button
                      onClick={() => setViewHistoryDebt(debt)}
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 inline-flex items-center gap-1.5 transition"
                    >
                      <History className="w-3.5 h-3.5" />
                      <span>History ({debt.repaymentHistory?.length || 0})</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1 text-slate-400">
                    <button
                      onClick={() => openEditDebtModal(debt)}
                      title="Edit Debt Record"
                      className="p-1.5 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => {
                        if (confirm(`Delete debt record from ${debt.lenderName}?`)) {
                          onDeleteDebt(debt.id);
                        }
                      }}
                      title="Delete Record"
                      className="p-1.5 hover:text-rose-600 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* MODAL: Record Borrowed Money (Debt) */}
      {isDebtModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
          <div className="w-full max-w-md app-card rounded-3xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400 flex items-center justify-center">
                  <ArrowDownLeft className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {editingDebt ? 'Edit Borrowed Money' : 'Record Money Borrowed'}
                </h3>
              </div>
              <button
                onClick={() => setIsDebtModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleDebtSubmit} className="pt-4 space-y-3.5">
              {debtFormError && (
                <div className="p-3 text-xs sm:text-sm text-rose-700 bg-rose-50 dark:bg-rose-950/40 rounded-xl border border-rose-200 dark:border-rose-900 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{debtFormError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Lender / Person Borrowed From *
                </label>
                <input
                  type="text"
                  value={lenderName}
                  onChange={(e) => setLenderName(e.target.value)}
                  placeholder="e.g. Rahul Sharma, Uncle Suresh, Bank"
                  className="w-full h-11 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Amount Borrowed *
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={principalAmount}
                    onChange={(e) => setPrincipalAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full h-11 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Phone Number (Optional)
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full h-11 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Date Borrowed *
                  </label>
                  <input
                    type="date"
                    value={borrowDate}
                    onChange={(e) => setBorrowDate(e.target.value)}
                    className="w-full h-11 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Agreed Return Date *
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full h-11 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Interest % (0% for interest-free friend loans)
                </label>
                <input
                  type="number"
                  step="any"
                  value={interestRatePercent}
                  onChange={(e) => setInterestRatePercent(e.target.value)}
                  placeholder="0"
                  className="w-full h-11 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Purpose / Notes
                </label>
                <input
                  type="text"
                  value={debtNotes}
                  onChange={(e) => setDebtNotes(e.target.value)}
                  placeholder="e.g. For medical emergency, promised repayment on next salary"
                  className="w-full h-11 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              {/* Wallet Sync Option for initial borrow */}
              {!editingDebt && (
                <div className="p-3 bg-slate-50 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700/60">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={syncToWalletOnBorrow}
                      onChange={(e) => setSyncToWalletOnBorrow(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded text-rose-600 focus:ring-rose-500 border-slate-300"
                    />
                    <div className="text-xs">
                      <span className="font-semibold text-slate-800 dark:text-slate-200 block">
                        Add to wallet cash balance
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">
                        Automatically records an income transaction so your cash in hand matches reality.
                      </span>
                    </div>
                  </label>
                </div>
              )}

              <div className="pt-2">
                <button
                  type="submit"
                  className="btn-3d btn-3d-rose w-full py-3.5 rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 shadow-md"
                >
                  <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                  <span>{editingDebt ? 'Update Debt Record' : 'Save Borrowed Money'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Return Money to Lender (Repayment) */}
      {isRepaymentModalOpen && selectedDebtForRepayment && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
          <div className="w-full max-w-sm app-card rounded-3xl p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Return Money to {selectedDebtForRepayment.lenderName}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Remaining Debt: <span className="font-bold text-rose-600 font-mono">{formatCurrency(selectedDebtForRepayment.remainingBalance, currency)}</span>
                </p>
              </div>
              <button
                onClick={() => setIsRepaymentModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRepaymentSubmit} className="pt-4 space-y-3.5">
              {repayFormError && (
                <div className="p-2.5 text-xs text-rose-600 bg-rose-50 dark:bg-rose-950/40 rounded-xl border border-rose-200 dark:border-rose-900">
                  {repayFormError}
                </div>
              )}

              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300">
                    Amount Returning *
                  </label>
                  <button
                    type="button"
                    onClick={() => setRepaymentAmount(String(selectedDebtForRepayment.remainingBalance))}
                    className="text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline"
                  >
                    Pay Full Balance
                  </button>
                </div>
                <input
                  type="number"
                  step="any"
                  value={repaymentAmount}
                  onChange={(e) => setRepaymentAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full h-11 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Payment Date *
                </label>
                <input
                  type="date"
                  value={repaymentDate}
                  onChange={(e) => setRepaymentDate(e.target.value)}
                  className="w-full h-11 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Payment Mode
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {(['upi', 'cash', 'bank_transfer', 'other'] as const).map((mode) => (
                    <button
                      type="button"
                      key={mode}
                      onClick={() => setRepaymentMode(mode)}
                      className={`py-2 rounded-xl text-xs font-semibold capitalize border transition ${
                        repaymentMode === mode
                          ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-500 text-rose-700 dark:text-rose-300 font-bold'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {mode === 'bank_transfer' ? 'Bank' : mode}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Notes / Reference (Optional)
                </label>
                <input
                  type="text"
                  value={repaymentNotes}
                  onChange={(e) => setRepaymentNotes(e.target.value)}
                  placeholder="e.g. Sent via GPay, Ref #10294"
                  className="w-full h-11 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              {/* Wallet Deduct Sync Checkbox */}
              <div className="p-3 bg-slate-50 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700/60">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={syncToWalletOnRepay}
                    onChange={(e) => setSyncToWalletOnRepay(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded text-rose-600 focus:ring-rose-500 border-slate-300"
                  />
                  <div className="text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-200 block">
                      Deduct from wallet balance
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      Logs an expense transaction so your bank/cash balance stays accurate.
                    </span>
                  </div>
                </label>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="btn-3d btn-3d-rose w-full py-3.5 rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 shadow-md"
                >
                  <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                  <span>Confirm Repayment</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Repayment History Timeline */}
      {viewHistoryDebt && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
          <div className="w-full max-w-md app-card rounded-3xl p-6 shadow-2xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Payment History: {viewHistoryDebt.lenderName}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Borrowed {formatCurrency(viewHistoryDebt.principalAmount, currency)} on{' '}
                  {formatFriendlyDate(viewHistoryDebt.borrowDate)}
                </p>
              </div>
              <button
                onClick={() => setViewHistoryDebt(null)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="pt-4 space-y-3">
              {viewHistoryDebt.repaymentHistory.length === 0 ? (
                <div className="text-center py-8 text-slate-400 text-xs">
                  <History className="w-8 h-8 mx-auto mb-2 opacity-40" />
                  No payments returned yet to {viewHistoryDebt.lenderName}.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {viewHistoryDebt.repaymentHistory.map((rep, idx) => (
                    <div
                      key={rep.id}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-100 dark:border-slate-700/60 flex items-center justify-between"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                            Returned {formatCurrency(rep.amount, currency)}
                          </span>
                          {rep.paymentMode && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 uppercase">
                              {rep.paymentMode}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                          Paid on {formatFriendlyDate(rep.date)}
                        </span>
                        {rep.notes && (
                          <span className="text-[11px] text-slate-600 dark:text-slate-300 italic block">
                            &ldquo;{rep.notes}&rdquo;
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] font-bold text-slate-400">
                        #{viewHistoryDebt.repaymentHistory.length - idx}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Status summary box */}
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 flex justify-between items-center text-xs">
                <span className="font-semibold text-rose-900 dark:text-rose-200">
                  Remaining Debt Balance:
                </span>
                <span className="font-bold font-mono text-sm text-rose-600 dark:text-rose-400">
                  {formatCurrency(viewHistoryDebt.remainingBalance, currency)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
