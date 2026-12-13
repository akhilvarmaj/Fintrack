import React, { useState, useMemo } from 'react';
import {
  HandCoins,
  Plus,
  Calendar,
  CheckCircle2,
  History,
  Phone,
  Pencil,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import { LoanRecord, CurrencyCode, LoanRepayment } from '../types/finance';
import { formatCurrency } from '../utils/formatters';
import { getTodayIST, getCurrentMonthKeyIST, formatFriendlyDate, clampDayToMonth, formatDateOnly } from '../utils/dates';
import { calculateLoanMetrics, LoanCalculatedSummary } from '../utils/financeEngine';
import { ConfirmDialog, EmptyState, ModalSheet, SurfaceCard } from './ui/Primitives';

interface LendingViewProps {
  loans: LoanRecord[];
  currency: CurrencyCode;
  notation: 'indian' | 'standard';
  isPrivacyMode: boolean;
  onAddLoan: (loan: Omit<LoanRecord, 'id' | 'repaymentHistory'>, recordCashOutflow: boolean) => void;
  onUpdateLoan: (id: string, updates: Partial<LoanRecord>) => void;
  onDeleteLoan: (id: string) => void;
  onLogRepayment: (loanId: string, repayment: Omit<LoanRepayment, 'id'>) => void;
}

function defaultNextMonthDueDate(startDate: string, dueDay: number): string {
  const [y, m] = startDate.split('-').map(Number);
  if (!y || !m) return getTodayIST();
  const nextMonth = m === 12 ? 1 : m + 1;
  const nextYear = m === 12 ? y + 1 : y;
  return formatDateOnly(nextYear, nextMonth, clampDayToMonth(nextYear, nextMonth, dueDay));
}

export const LendingView: React.FC<LendingViewProps> = ({
  loans,
  currency,
  notation,
  isPrivacyMode,
  onAddLoan,
  onUpdateLoan,
  onDeleteLoan,
  onLogRepayment,
}) => {
  const todayIST = getTodayIST();
  const currentMonthKey = getCurrentMonthKeyIST();

  const portfolio = useMemo(() => calculateLoanMetrics(loans, todayIST), [loans, todayIST]);

  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'overdue' | 'cleared'>('all');
  const [isLoanModalOpen, setIsLoanModalOpen] = useState(false);
  const [editingLoan, setEditingLoan] = useState<LoanRecord | null>(null);
  const [detailBorrower, setDetailBorrower] = useState<LoanCalculatedSummary | null>(null);
  const [repaymentTarget, setRepaymentTarget] = useState<LoanCalculatedSummary | null>(null);
  const [overrideTarget, setOverrideTarget] = useState<LoanCalculatedSummary | null>(null);
  const [confirmDeleteLoan, setConfirmDeleteLoan] = useState<LoanRecord | null>(null);

  // Add/Edit Loan Form
  const [borrowerName, setBorrowerName] = useState('');
  const [phone, setPhone] = useState('');
  const [principalAmount, setPrincipalAmount] = useState('');
  const [interestRatePercent, setInterestRatePercent] = useState('2');
  const [interestMethod, setInterestMethod] = useState<'simple_monthly' | 'fixed_monthly'>('simple_monthly');
  const [monthlyInterestDueDay, setMonthlyInterestDueDay] = useState('5');
  const [loanStartDate, setLoanStartDate] = useState(todayIST);
  const [firstInterestDueDate, setFirstInterestDueDate] = useState(defaultNextMonthDueDate(todayIST, 5));
  const [isRecurring, setIsRecurring] = useState(true);
  const [recordCashOutflow, setRecordCashOutflow] = useState(true);
  const [loanNotes, setLoanNotes] = useState('');
  const [loanError, setLoanError] = useState('');

  // Repayment Form
  const [repaymentType, setRepaymentType] = useState<'interest' | 'principal' | 'combined'>('interest');
  const [interestPortion, setInterestPortion] = useState('');
  const [principalPortion, setPrincipalPortion] = useState('');
  const [repaymentDate, setRepaymentDate] = useState(todayIST);
  const [repaymentPeriodKey, setRepaymentPeriodKey] = useState(currentMonthKey);
  const [repaymentNotes, setRepaymentNotes] = useState('');
  const [repaymentError, setRepaymentError] = useState('');

  // Interest override form
  const [overrideAmount, setOverrideAmount] = useState('');

  const fmt = (val: number) =>
    isPrivacyMode ? '••••••' : formatCurrency(val, currency, { notation });

  const filteredLoans = useMemo(() => {
    return portfolio.loanDetails.filter((item) => {
      if (statusFilter === 'active') return item.loan.status === 'active';
      if (statusFilter === 'overdue') return item.dueStatus === 'overdue';
      if (statusFilter === 'cleared') return item.loan.status === 'cleared' || item.loan.remainingPrincipal === 0;
      return true;
    });
  }, [portfolio.loanDetails, statusFilter]);

  const openNewLoan = () => {
    setEditingLoan(null);
    setBorrowerName('');
    setPhone('');
    setPrincipalAmount('');
    setInterestRatePercent('2');
    setInterestMethod('simple_monthly');
    setMonthlyInterestDueDay('5');
    setLoanStartDate(todayIST);
    setFirstInterestDueDate(defaultNextMonthDueDate(todayIST, 5));
    setIsRecurring(true);
    setRecordCashOutflow(true);
    setLoanNotes('');
    setLoanError('');
    setIsLoanModalOpen(true);
  };

  const openEditLoan = (loan: LoanRecord) => {
    setEditingLoan(loan);
    setBorrowerName(loan.borrowerName);
    setPhone(loan.phone || '');
    setPrincipalAmount(String(loan.principalAmount));
    setInterestRatePercent(String(loan.interestRatePercent));
    setInterestMethod(loan.interestCalculationMethod || 'simple_monthly');
    setMonthlyInterestDueDay(String(loan.monthlyInterestDueDay));
    setLoanStartDate(loan.startDate);
    setFirstInterestDueDate(
      loan.firstInterestDueDate || defaultNextMonthDueDate(loan.startDate, loan.monthlyInterestDueDay)
    );
    setIsRecurring(loan.recurring !== false);
    setRecordCashOutflow(false);
    setLoanNotes(loan.notes || '');
    setLoanError('');
    setIsLoanModalOpen(true);
  };

  const handleLoanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const principal = parseFloat(principalAmount);
    const rate = parseFloat(interestRatePercent);
    const dueDayNum = Math.min(31, Math.max(1, parseInt(monthlyInterestDueDay, 10) || 1));

    if (!borrowerName.trim()) {
      setLoanError('Enter borrower name.');
      return;
    }
    if (!Number.isFinite(principal) || principal <= 0) {
      setLoanError('Enter a valid principal amount greater than 0.');
      return;
    }
    if (!Number.isFinite(rate) || rate < 0) {
      setLoanError('Enter a valid interest rate (0 or higher).');
      return;
    }

    if (editingLoan) {
      // Preserve actual remainingPrincipal (including 0 when cleared!)
      const deltaPrincipal = principal - editingLoan.principalAmount;
      const adjustedRemaining = Math.max(0, editingLoan.remainingPrincipal + deltaPrincipal);
      onUpdateLoan(editingLoan.id, {
        borrowerName: borrowerName.trim(),
        phone: phone.trim() || undefined,
        principalAmount: principal,
        remainingPrincipal: adjustedRemaining,
        interestRatePercent: rate,
        interestCalculationMethod: interestMethod,
        monthlyInterestDueDay: dueDayNum,
        recurring: isRecurring,
        startDate: loanStartDate,
        firstInterestDueDate: firstInterestDueDate || undefined,
        status: adjustedRemaining === 0 ? 'cleared' : editingLoan.status === 'cleared' ? 'active' : editingLoan.status,
        notes: loanNotes.trim() || undefined,
      });
    } else {
      onAddLoan(
        {
          borrowerName: borrowerName.trim(),
          phone: phone.trim() || undefined,
          principalAmount: principal,
          remainingPrincipal: principal,
          interestRatePercent: rate,
          interestCalculationMethod: interestMethod,
          monthlyInterestDueDay: dueDayNum,
          recurring: isRecurring,
          startDate: loanStartDate,
          firstInterestDueDate: firstInterestDueDate || undefined,
          status: 'active',
          notes: loanNotes.trim() || undefined,
        },
        recordCashOutflow
      );
    }
    setIsLoanModalOpen(false);
  };

  const openRepayment = (summary: LoanCalculatedSummary) => {
    setRepaymentTarget(summary);
    setRepaymentType('interest');
    const dueInt =
      summary.interestOutstandingCurrentCycle > 0
        ? summary.interestOutstandingCurrentCycle
        : summary.monthlyInterestExpected;
    setInterestPortion(dueInt > 0 ? String(dueInt) : '');
    setPrincipalPortion('');
    setRepaymentDate(todayIST);
    setRepaymentPeriodKey(currentMonthKey);
    setRepaymentNotes('');
    setRepaymentError('');
  };

  const handleRepaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!repaymentTarget) return;
    const loan = repaymentTarget.loan;

    const intAmt =
      repaymentType === 'interest' || repaymentType === 'combined'
        ? parseFloat(interestPortion || '0')
        : 0;
    const prinAmt =
      repaymentType === 'principal' || repaymentType === 'combined'
        ? parseFloat(principalPortion || '0')
        : 0;

    if (!Number.isFinite(intAmt) || intAmt < 0 || !Number.isFinite(prinAmt) || prinAmt < 0) {
      setRepaymentError('Enter valid non-negative amounts.');
      return;
    }

    const total = intAmt + prinAmt;
    if (total <= 0) {
      setRepaymentError('Total repayment must be greater than 0.');
      return;
    }

    if (prinAmt > loan.remainingPrincipal) {
      setRepaymentError(
        `Principal repayment cannot exceed outstanding principal (${formatCurrency(
          loan.remainingPrincipal,
          currency,
          { notation }
        )}).`
      );
      return;
    }

    onLogRepayment(loan.id, {
      date: repaymentDate,
      amount: Math.round(total * 100) / 100,
      type: repaymentType,
      interestComponent: repaymentType === 'combined' ? intAmt : repaymentType === 'interest' ? intAmt : 0,
      principalComponent: repaymentType === 'combined' ? prinAmt : repaymentType === 'principal' ? prinAmt : 0,
      periodKey: repaymentPeriodKey,
      notes: repaymentNotes.trim() || undefined,
    });

    setRepaymentTarget(null);
  };

  const renderDueBadge = (item: LoanCalculatedSummary) => {
    switch (item.dueStatus) {
      case 'paid':
        return <span className="text-[#159A72] font-medium">Interest paid</span>;
      case 'partially_paid':
        return <span className="text-[#D99A32] font-medium">Partially paid</span>;
      case 'overdue':
        return <span className="text-[#DC5555] font-medium">Overdue {item.daysDiff}d</span>;
      case 'due_today':
        return <span className="text-[#D99A32] font-medium">Due today</span>;
      case 'due_soon':
        return <span className="text-[#D99A32] font-medium">Due in {item.daysDiff}d</span>;
      case 'not_yet_due':
        return (
          <span className="text-[#667085] dark:text-slate-400">
            First due {formatFriendlyDate(item.currentCycleDueDate, todayIST)}
          </span>
        );
      case 'paused':
        return <span className="text-[#667085] dark:text-slate-400">Recurrence paused</span>;
      case 'cleared':
        return <span className="text-[#159A72] font-medium">Principal cleared</span>;
      default:
        return <span className="text-[#667085] dark:text-slate-400">Due in {item.daysDiff}d</span>;
    }
  };

  return (
    <div className="space-y-6 pb-24 lg:pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-semibold text-[#172033] dark:text-white">
            Lending & Collections
          </h2>
          <p className="text-xs sm:text-sm text-[#667085] dark:text-slate-400">
            Principal and monthly interest tracked separately
          </p>
        </div>

        <button
          type="button"
          onClick={openNewLoan}
          className="ft-btn ft-btn-primary h-10 px-4 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Record Loan Given</span>
        </button>
      </div>

      {/* Portfolio KPI Summary */}
      <SurfaceCard className="p-5 grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div>
          <div className="text-xs text-[#667085] dark:text-slate-400">Total Principal Lent</div>
          <div className="text-base sm:text-lg font-semibold font-mono-numbers text-[#172033] dark:text-white mt-0.5">
            {fmt(portfolio.totalOriginalPrincipal)}
          </div>
        </div>
        <div>
          <div className="text-xs text-[#667085] dark:text-slate-400">Principal Outstanding</div>
          <div className="text-base sm:text-lg font-bold font-mono-numbers text-[#172B4D] dark:text-blue-400 mt-0.5">
            {fmt(portfolio.totalOutstandingPrincipal)}
          </div>
        </div>
        <div>
          <div className="text-xs text-[#667085] dark:text-slate-400">Interest Due (Cycle)</div>
          <div className="text-base sm:text-lg font-semibold font-mono-numbers text-[#D99A32] mt-0.5">
            {fmt(portfolio.totalCurrentCycleInterestOutstanding)}
          </div>
        </div>
        <div>
          <div className="text-xs text-[#667085] dark:text-slate-400">Interest Received (Total)</div>
          <div className="text-base sm:text-lg font-semibold font-mono-numbers text-[#159A72] mt-0.5">
            {fmt(portfolio.totalInterestReceivedAllTime)}
          </div>
        </div>
        <div>
          <div className="text-xs text-[#667085] dark:text-slate-400">Overdue Interest</div>
          <div
            className={`text-base sm:text-lg font-semibold font-mono-numbers mt-0.5 ${
              portfolio.overdueInterestAmount > 0 ? 'text-[#DC5555]' : 'text-[#172033] dark:text-white'
            }`}
          >
            {fmt(portfolio.overdueInterestAmount)}
          </div>
        </div>
      </SurfaceCard>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] dark:bg-slate-800/80 rounded-xl max-w-md">
        {[
          { key: 'all', label: `All (${loans.length})` },
          { key: 'active', label: 'Active' },
          { key: 'overdue', label: `Overdue (${portfolio.overdueLoanCount})` },
          { key: 'cleared', label: 'Cleared' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setStatusFilter(t.key as typeof statusFilter)}
            className={`flex-1 py-2 px-2.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              statusFilter === t.key
                ? 'bg-white dark:bg-[#111827] text-[#172033] dark:text-white shadow-xs'
                : 'text-[#667085] dark:text-slate-400'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Borrower List */}
      {filteredLoans.length === 0 ? (
        <EmptyState
          icon={<HandCoins className="w-6 h-6" />}
          title={loans.length === 0 ? 'No loans recorded yet' : 'No loans match this filter'}
          description="Record money lent to track outstanding principal separately from monthly interest collections."
          actionLabel={loans.length === 0 ? 'Record First Loan' : undefined}
          onAction={loans.length === 0 ? openNewLoan : undefined}
        />
      ) : (
        <div className="space-y-3">
          {filteredLoans.map((item) => {
            const { loan } = item;
            return (
              <SurfaceCard key={loan.id} className="p-4 sm:p-5 space-y-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => setDetailBorrower(item)}
                      className="text-left group"
                    >
                      <h3 className="text-base font-semibold text-[#172033] dark:text-white group-hover:text-[#3B82F6] transition-colors truncate">
                        {loan.borrowerName}
                      </h3>
                    </button>
                    <div className="text-xs text-[#667085] dark:text-slate-400 flex flex-wrap items-center gap-1.5 mt-0.5">
                      <span>
                        {loan.interestCalculationMethod === 'fixed_monthly'
                          ? `${fmt(loan.interestRatePercent)} / mo fixed`
                          : `${loan.interestRatePercent}% / mo`}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Started {formatFriendlyDate(loan.startDate, todayIST)}</span>
                      {loan.phone && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <Phone className="w-3 h-3" />
                            {loan.phone}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-base sm:text-lg font-bold font-mono-numbers text-[#172033] dark:text-white">
                      {fmt(loan.remainingPrincipal)}
                    </div>
                    <div className="text-[11px] text-[#667085] dark:text-slate-400">
                      of {fmt(loan.principalAmount)} principal
                    </div>
                  </div>
                </div>

                {/* Interest Cycle Row */}
                <div className="pt-3 border-t border-[#E7EBF0] dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[#667085] dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      Due day {loan.monthlyInterestDueDay}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Monthly interest:{' '}
                      <strong className="font-mono-numbers text-[#172033] dark:text-slate-200">
                        {fmt(item.monthlyInterestExpected)}
                      </strong>
                    </span>
                    {item.interestPaidCurrentCycle > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#159A72]">
                          Paid {fmt(item.interestPaidCurrentCycle)}
                        </span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    {renderDueBadge(item)}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.needsFirstDueDateConfirmation && loan.status === 'active' && (
                      <button
                        type="button"
                        onClick={() => openEditLoan(loan)}
                        className="text-xs font-medium text-[#D99A32] hover:underline inline-flex items-center gap-1"
                      >
                        <AlertCircle className="w-3.5 h-3.5" />
                        Set first due date
                      </button>
                    )}
                    {loan.status === 'active' && (
                      <button
                        type="button"
                        onClick={() => {
                          setOverrideTarget(item);
                          setOverrideAmount(String(item.monthlyInterestExpected));
                        }}
                        className="text-xs font-medium text-[#3B82F6] hover:underline"
                      >
                        Adjust month interest
                      </button>
                    )}
                  </div>
                </div>

                {/* Action Footer */}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E7EBF0] dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setDetailBorrower(item)}
                    className="text-xs font-medium text-[#667085] dark:text-slate-400 hover:text-[#172033] dark:hover:text-white inline-flex items-center gap-1.5 min-h-[36px]"
                  >
                    <History className="w-3.5 h-3.5" />
                    <span>Details & History ({loan.repaymentHistory.length})</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    {loan.status !== 'cleared' && loan.remainingPrincipal > 0 && (
                      <button
                        type="button"
                        onClick={() => openRepayment(item)}
                        className="ft-btn ft-btn-primary h-9 px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Record Repayment</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEditLoan(loan)}
                      className="w-9 h-9 rounded-lg text-[#667085] hover:text-[#3B82F6] hover:bg-[#F1F5F9] dark:hover:bg-slate-800 flex items-center justify-center transition-colors"
                      aria-label={`Edit ${loan.borrowerName}`}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteLoan(loan)}
                      className="w-9 h-9 rounded-lg text-[#667085] hover:text-[#DC5555] hover:bg-[#F1F5F9] dark:hover:bg-slate-800 flex items-center justify-center transition-colors"
                      aria-label={`Delete ${loan.borrowerName}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </SurfaceCard>
            );
          })}
        </div>
      )}

      {/* Borrower Detail Modal */}
      <ModalSheet
        isOpen={!!detailBorrower}
        onClose={() => setDetailBorrower(null)}
        title={detailBorrower?.loan.borrowerName || 'Borrower Details'}
        subtitle={
          detailBorrower
            ? `Started ${detailBorrower.loan.startDate} · ${detailBorrower.loan.interestRatePercent}% monthly`
            : undefined
        }
      >
        {detailBorrower && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 p-4 rounded-xl bg-[#F6F8FB] dark:bg-slate-800/60 border border-[#E7EBF0] dark:border-slate-700 text-xs">
              <div>
                <span className="text-[#667085] dark:text-slate-400 block">Original Principal</span>
                <span className="text-sm font-semibold font-mono-numbers text-[#172033] dark:text-white">
                  {fmt(detailBorrower.loan.principalAmount)}
                </span>
              </div>
              <div>
                <span className="text-[#667085] dark:text-slate-400 block">Remaining Principal</span>
                <span className="text-sm font-bold font-mono-numbers text-[#172B4D] dark:text-blue-400">
                  {fmt(detailBorrower.loan.remainingPrincipal)}
                </span>
              </div>
              <div>
                <span className="text-[#667085] dark:text-slate-400 block">Total Interest Received</span>
                <span className="text-sm font-semibold font-mono-numbers text-[#159A72]">
                  {fmt(detailBorrower.totalInterestReceivedAllTime)}
                </span>
              </div>
              <div>
                <span className="text-[#667085] dark:text-slate-400 block">Total Principal Returned</span>
                <span className="text-sm font-semibold font-mono-numbers text-[#172033] dark:text-white">
                  {fmt(detailBorrower.totalPrincipalRepaidAllTime)}
                </span>
              </div>
              <div>
                <span className="text-[#667085] dark:text-slate-400 block">First Interest Due</span>
                <span className="font-mono-numbers text-[#172033] dark:text-slate-200">
                  {detailBorrower.loan.firstInterestDueDate || 'Not set'}
                </span>
              </div>
              <div>
                <span className="text-[#667085] dark:text-slate-400 block">Monthly Due Day</span>
                <span className="font-mono-numbers text-[#172033] dark:text-slate-200">
                  Day {detailBorrower.loan.monthlyInterestDueDay}
                </span>
              </div>
            </div>

            {detailBorrower.loan.notes && (
              <p className="text-xs text-[#667085] dark:text-slate-400">
                Terms / Notes: {detailBorrower.loan.notes}
              </p>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold text-[#667085] dark:text-slate-400">
                  Repayment History ({detailBorrower.loan.repaymentHistory.length})
                </h4>
                {detailBorrower.loan.status !== 'cleared' && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = detailBorrower;
                      setDetailBorrower(null);
                      openRepayment(target);
                    }}
                    className="text-xs font-semibold text-[#3B82F6] hover:underline"
                  >
                    + Record Repayment
                  </button>
                )}
              </div>

              {detailBorrower.loan.repaymentHistory.length === 0 ? (
                <p className="text-xs text-[#667085] dark:text-slate-400 py-6 text-center">
                  No repayments recorded yet.
                </p>
              ) : (
                <div className="divide-y divide-[#E7EBF0] dark:divide-slate-800 border border-[#E7EBF0] dark:border-slate-800 rounded-xl overflow-hidden">
                  {detailBorrower.loan.repaymentHistory.map((rep) => (
                    <div key={rep.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                      <div>
                        <div className="font-medium text-[#172033] dark:text-white capitalize">
                          {rep.type === 'combined'
                            ? `Combined (Int ${fmt(rep.interestComponent || 0)} + Prin ${fmt(
                                rep.principalComponent || 0
                              )})`
                            : `${rep.type} Payment`}
                        </div>
                        <div className="text-[#667085] dark:text-slate-400">
                          {rep.date}
                          {rep.periodKey ? ` · Cycle ${rep.periodKey}` : ''}
                          {rep.notes ? ` · ${rep.notes}` : ''}
                        </div>
                      </div>
                      <span className="font-mono-numbers font-semibold text-[#159A72]">
                        +{fmt(rep.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </ModalSheet>

      {/* Record Repayment Modal */}
      <ModalSheet
        isOpen={!!repaymentTarget}
        onClose={() => setRepaymentTarget(null)}
        title={`Record Repayment · ${repaymentTarget?.loan.borrowerName || ''}`}
        subtitle={
          repaymentTarget
            ? `Outstanding Principal: ${fmt(repaymentTarget.loan.remainingPrincipal)}`
            : undefined
        }
        maxWidthClass="max-w-md"
      >
        {repaymentTarget && (
          <form onSubmit={handleRepaymentSubmit} className="space-y-4">
            {repaymentError && (
              <div className="p-3 rounded-xl bg-red-50 dark:bg-red-500/10 text-[#DC5555] border border-red-200 dark:border-red-500/30 text-xs">
                {repaymentError}
              </div>
            )}

            <div className="grid grid-cols-3 gap-1 p-1 bg-[#F1F5F9] dark:bg-slate-800 rounded-xl">
              {[
                { key: 'interest', label: 'Interest' },
                { key: 'principal', label: 'Principal' },
                { key: 'combined', label: 'Combined' },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => {
                    setRepaymentType(t.key as typeof repaymentType);
                    setRepaymentError('');
                  }}
                  className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                    repaymentType === t.key
                      ? 'bg-white dark:bg-[#111827] text-[#172033] dark:text-white shadow-xs'
                      : 'text-[#667085] dark:text-slate-400'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {(repaymentType === 'interest' || repaymentType === 'combined') && (
              <div>
                <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                  Interest Amount (Counted as income & cash inflow)
                </label>
                <input
                  type="number"
                  step="any"
                  inputMode="decimal"
                  value={interestPortion}
                  onChange={(e) => setInterestPortion(e.target.value)}
                  placeholder="0.00"
                  className="w-full h-11 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm font-mono-numbers font-semibold text-[#172033] dark:text-white focus:outline-none focus:border-[#3B82F6]"
                  required={repaymentType === 'interest'}
                />
              </div>
            )}

            {(repaymentType === 'principal' || repaymentType === 'combined') && (
              <div>
                <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                  Principal Returned (Increases cash, reduces principal, not counted as income)
                </label>
                <input
                  type="number"
                  step="any"
                  inputMode="decimal"
                  max={repaymentTarget.loan.remainingPrincipal}
                  value={principalPortion}
                  onChange={(e) => setPrincipalPortion(e.target.value)}
                  placeholder="0.00"
                  className="w-full h-11 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm font-mono-numbers font-semibold text-[#172033] dark:text-white focus:outline-none focus:border-[#3B82F6]"
                  required={repaymentType === 'principal'}
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                  Payment Date
                </label>
                <input
                  type="date"
                  value={repaymentDate}
                  onChange={(e) => setRepaymentDate(e.target.value)}
                  className="w-full h-11 px-3 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm font-mono-numbers text-[#172033] dark:text-white"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                  Billing Cycle Month
                </label>
                <input
                  type="month"
                  value={repaymentPeriodKey}
                  onChange={(e) => setRepaymentPeriodKey(e.target.value)}
                  className="w-full h-11 px-3 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm font-mono-numbers text-[#172033] dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                Notes (Optional)
              </label>
              <input
                type="text"
                value={repaymentNotes}
                onChange={(e) => setRepaymentNotes(e.target.value)}
                placeholder="e.g. Received via UPI / Bank transfer"
                className="w-full h-11 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm text-[#172033] dark:text-white"
              />
            </div>

            <button
              type="submit"
              className="ft-btn ft-btn-primary w-full h-11 rounded-xl text-sm font-semibold"
            >
              Confirm Repayment
            </button>
          </form>
        )}
      </ModalSheet>

      {/* Add / Edit Loan Modal */}
      <ModalSheet
        isOpen={isLoanModalOpen}
        onClose={() => setIsLoanModalOpen(false)}
        title={editingLoan ? 'Edit Loan Record' : 'Record New Loan Given'}
        subtitle="Preserves start date and first interest due terms"
      >
        <form onSubmit={handleLoanSubmit} className="space-y-4">
          {loanError && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-500/10 text-[#DC5555] border border-red-200 dark:border-red-500/30 text-xs">
              {loanError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                Borrower Name
              </label>
              <input
                type="text"
                value={borrowerName}
                onChange={(e) => setBorrowerName(e.target.value)}
                placeholder="e.g. Vikram Malhotra"
                className="w-full h-11 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm text-[#172033] dark:text-white"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                Phone (Optional)
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 ..."
                className="w-full h-11 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm text-[#172033] dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                Principal Amount ({currency})
              </label>
              <input
                type="number"
                step="any"
                value={principalAmount}
                onChange={(e) => setPrincipalAmount(e.target.value)}
                placeholder="0.00"
                className="w-full h-11 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm font-mono-numbers text-[#172033] dark:text-white"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                {interestMethod === 'fixed_monthly' ? `Fixed Monthly (${currency})` : 'Monthly Interest %'}
              </label>
              <input
                type="number"
                step="any"
                value={interestRatePercent}
                onChange={(e) => setInterestRatePercent(e.target.value)}
                placeholder="2"
                className="w-full h-11 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm font-mono-numbers text-[#172033] dark:text-white"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                Interest Method
              </label>
              <select
                value={interestMethod}
                onChange={(e) => setInterestMethod(e.target.value as typeof interestMethod)}
                className="w-full h-11 px-3 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm text-[#172033] dark:text-white"
              >
                <option value="simple_monthly">Simple Monthly %</option>
                <option value="fixed_monthly">Fixed Monthly Amount</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                Monthly Due Day (1–31)
              </label>
              <input
                type="number"
                min="1"
                max="31"
                value={monthlyInterestDueDay}
                onChange={(e) => setMonthlyInterestDueDay(e.target.value)}
                className="w-full h-11 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm font-mono-numbers text-[#172033] dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                Disbursement Date
              </label>
              <input
                type="date"
                value={loanStartDate}
                onChange={(e) => setLoanStartDate(e.target.value)}
                className="w-full h-11 px-3 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm font-mono-numbers text-[#172033] dark:text-white"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                First Interest Due Date
              </label>
              <input
                type="date"
                value={firstInterestDueDate}
                onChange={(e) => setFirstInterestDueDate(e.target.value)}
                className="w-full h-11 px-3 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm font-mono-numbers text-[#172033] dark:text-white"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-xs sm:text-sm text-[#172033] dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={isRecurring}
              onChange={(e) => setIsRecurring(e.target.checked)}
              className="w-4 h-4 rounded"
            />
            <span>Expect monthly interest until loan is cleared</span>
          </label>

          {!editingLoan && (
            <label className="flex items-center gap-2.5 text-xs sm:text-sm text-[#172033] dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={recordCashOutflow}
                onChange={(e) => setRecordCashOutflow(e.target.checked)}
                className="w-4 h-4 rounded"
              />
              <span>Deduct principal from Available Cash immediately</span>
            </label>
          )}

          <div>
            <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
              Terms / Notes
            </label>
            <textarea
              value={loanNotes}
              onChange={(e) => setLoanNotes(e.target.value)}
              rows={2}
              placeholder="Agreed repayment terms or security details"
              className="w-full p-3 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm text-[#172033] dark:text-white resize-none"
            />
          </div>

          <button
            type="submit"
            className="ft-btn ft-btn-primary w-full h-11 rounded-xl text-sm font-semibold"
          >
            {editingLoan ? 'Save Loan Changes' : 'Save Loan'}
          </button>
        </form>
      </ModalSheet>

      {/* Current Month Interest Override Modal */}
      <ModalSheet
        isOpen={!!overrideTarget}
        onClose={() => setOverrideTarget(null)}
        title={`Adjust ${currentMonthKey} Interest`}
        subtitle={overrideTarget?.loan.borrowerName}
        maxWidthClass="max-w-sm"
      >
        {overrideTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const amt = parseFloat(overrideAmount);
              if (!Number.isFinite(amt) || amt < 0) return;
              onUpdateLoan(overrideTarget.loan.id, {
                currentMonthInterestOverride: amt,
                interestOverridesByMonth: {
                  ...(overrideTarget.loan.interestOverridesByMonth || {}),
                  [currentMonthKey]: amt,
                },
              });
              setOverrideTarget(null);
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                Agreed Interest for {currentMonthKey} ({currency})
              </label>
              <input
                type="number"
                step="any"
                value={overrideAmount}
                onChange={(e) => setOverrideAmount(e.target.value)}
                className="w-full h-11 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-base font-mono-numbers font-semibold text-[#172033] dark:text-white"
                required
              />
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => {
                  const nextMap = { ...(overrideTarget.loan.interestOverridesByMonth || {}) };
                  delete nextMap[currentMonthKey];
                  onUpdateLoan(overrideTarget.loan.id, {
                    currentMonthInterestOverride: undefined,
                    interestOverridesByMonth: nextMap,
                  });
                  setOverrideTarget(null);
                }}
                className="flex-1 h-10 rounded-xl border border-[#E7EBF0] dark:border-slate-700 text-xs font-semibold text-[#667085] dark:text-slate-300"
              >
                Reset to Rate
              </button>
              <button
                type="submit"
                className="ft-btn ft-btn-primary flex-1 h-10 rounded-xl text-xs font-semibold"
              >
                Save Override
              </button>
            </div>
          </form>
        )}
      </ModalSheet>

      <ConfirmDialog
        isOpen={!!confirmDeleteLoan}
        title="Delete Loan Record"
        message={
          confirmDeleteLoan
            ? `Delete loan record for "${confirmDeleteLoan.borrowerName}"? Existing cash transactions will remain in your ledger unless deleted separately.`
            : ''
        }
        confirmLabel="Delete"
        onConfirm={() => {
          if (confirmDeleteLoan) onDeleteLoan(confirmDeleteLoan.id);
          setConfirmDeleteLoan(null);
        }}
        onCancel={() => setConfirmDeleteLoan(null)}
      />
    </div>
  );
};
