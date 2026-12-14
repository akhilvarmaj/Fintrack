import React, { useState, useMemo } from 'react';
import {
  HandCoins,
  Handshake,
  Landmark,
  Plus,
  Calendar,
  CheckCircle2,
  History,
  Phone,
  Pencil,
  Trash2,
  AlertCircle,
  SlidersHorizontal,
  Info,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { LoanRecord, CurrencyCode, LoanRepayment } from '../types/finance';
import { formatCurrency } from '../utils/formatters';
import { getTodayIST, getCurrentMonthKeyIST, formatFriendlyDate, clampDayToMonth, formatDateOnly } from '../utils/dates';
import { calculateLoanMetrics, LoanCalculatedSummary } from '../utils/financeEngine';
import { Button, ConfirmDialog, EmptyState, ModalSheet, SurfaceCard } from './ui/Primitives';
import {
  CompositionBar,
  NumericStepper,
  RadialDial,
  SegmentedTabs,
  TactileSlider,
  TactileSwitch,
} from './ui/InteractiveControls';

interface LendingViewProps {
  loans: LoanRecord[];
  currency: CurrencyCode;
  notation: 'indian' | 'standard';
  isPrivacyMode: boolean;
  onAddLoan: (loan: Omit<LoanRecord, 'id' | 'repaymentHistory'>, recordCashOutflow: boolean) => void;
  onUpdateLoan: (id: string, updates: Partial<LoanRecord>) => void;
  onDeleteLoan: (id: string) => void;
  onLogRepayment: (loanId: string, repayment: Omit<LoanRepayment, 'id'>) => void;
  onNavigateBorrowed?: () => void;
  totalBorrowedOutstanding?: number;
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
  onNavigateBorrowed,
  totalBorrowedOutstanding = 0,
}) => {
  const todayIST = getTodayIST();
  const currentMonthKey = getCurrentMonthKeyIST();

  const portfolio = useMemo(() => calculateLoanMetrics(loans, todayIST), [loans, todayIST]);

  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'overdue' | 'cleared'>('all');
  const [showSimulator, setShowSimulator] = useState(false);
  const [simulatedPaydown, setSimulatedPaydown] = useState(0);
  const [isLoanModalOpen, setIsLoanModalOpen] = useState(false);
  const [editingLoan, setEditingLoan] = useState<LoanRecord | null>(null);
  const [detailBorrower, setDetailBorrower] = useState<LoanCalculatedSummary | null>(null);
  const [repaymentTarget, setRepaymentTarget] = useState<LoanCalculatedSummary | null>(null);
  const [overrideTarget, setOverrideTarget] = useState<LoanCalculatedSummary | null>(null);
  const [confirmDeleteLoan, setConfirmDeleteLoan] = useState<LoanRecord | null>(null);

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

  const [repaymentType, setRepaymentType] = useState<'interest' | 'principal' | 'combined'>('interest');
  const [interestPortion, setInterestPortion] = useState('');
  const [principalPortion, setPrincipalPortion] = useState('');
  const [repaymentDate, setRepaymentDate] = useState(todayIST);
  const [repaymentPeriodKey, setRepaymentPeriodKey] = useState(currentMonthKey);
  const [repaymentNotes, setRepaymentNotes] = useState('');
  const [repaymentError, setRepaymentError] = useState('');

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

  const totalMonthlyExpected = useMemo(
    () =>
      portfolio.loanDetails
        .filter((d) => d.loan.status === 'active')
        .reduce((sum, d) => sum + d.monthlyInterestExpected, 0),
    [portfolio.loanDetails]
  );

  const recoveredPrincipal = Math.max(
    0,
    portfolio.totalOriginalPrincipal - portfolio.totalOutstandingPrincipal
  );
  const recoveryPct =
    portfolio.totalOriginalPrincipal > 0
      ? Math.round((recoveredPrincipal / portfolio.totalOriginalPrincipal) * 100)
      : 0;

  const clampedSimPaydown = Math.min(portfolio.totalOutstandingPrincipal, Math.max(0, simulatedPaydown));
  const postSimOutstanding = Math.max(0, portfolio.totalOutstandingPrincipal - clampedSimPaydown);
  const weightedMonthlyYield =
    portfolio.totalOutstandingPrincipal > 0
      ? totalMonthlyExpected / portfolio.totalOutstandingPrincipal
      : 0;
  const projectedMonthlyAfterSim = Math.round(postSimOutstanding * weightedMonthlyYield);
  const sliderStep = Math.max(1000, Math.round((portfolio.totalOutstandingPrincipal || 10000) / 40));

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
        return <span className="text-[#16A34A] dark:text-[#4ADE80] font-semibold">Interest paid</span>;
      case 'partially_paid':
        return <span className="text-[#D97706] dark:text-[#FBBF24] font-semibold">Partially paid</span>;
      case 'overdue':
        return <span className="text-[#DC2626] dark:text-[#FB7185] font-semibold">Overdue {item.daysDiff}d</span>;
      case 'due_today':
        return <span className="text-[#D97706] dark:text-[#FBBF24] font-semibold">Due today</span>;
      case 'due_soon':
        return <span className="text-[#D97706] dark:text-[#FBBF24] font-semibold">Due in {item.daysDiff}d</span>;
      case 'not_yet_due':
        return (
          <span className="text-[#4B5563] dark:text-[#CBD5E1]">
            First due: {formatFriendlyDate(item.currentCycleDueDate, todayIST)}
          </span>
        );
      case 'paused':
        return <span className="text-[#6B7280] dark:text-[#94A3B8]">Recurrence paused</span>;
      case 'cleared':
        return <span className="text-[#16A34A] dark:text-[#4ADE80] font-semibold">Principal cleared</span>;
      default:
        return <span className="text-[#4B5563] dark:text-[#CBD5E1]">Next: {formatFriendlyDate(item.currentCycleDueDate, todayIST)}</span>;
    }
  };

  return (
    <div className="space-y-5">
      {/* Header matching Screen 4 */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111827] dark:text-[#F8FAFC]">
            Loans &amp; Lending
          </h2>
          <p className="text-xs sm:text-sm text-[#4B5563] dark:text-[#CBD5E1] mt-0.5">
            Principal and monthly interest collections tracked separately
          </p>
        </div>

        <button
          type="button"
          onClick={openNewLoan}
          aria-label="Give a Loan"
          className="ft-btn ft-btn-primary w-10 h-10 rounded-full flex items-center justify-center shrink-0"
        >
          <Plus className="w-5 h-5 stroke-[2.25]" />
        </button>
      </div>

      {/* Two-Tab Switcher: My Loans | I've Lent */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => onNavigateBorrowed?.()}
          className="ft-btn ft-brutal-press h-11 rounded-2xl bg-[#FFFFFF] dark:bg-[#111B2E] border border-[#0B1F3B]/14 dark:border-white/12 text-xs sm:text-sm font-semibold text-[#111827] dark:text-[#F8FAFC] hover:border-[#0B1F3B]/35"
        >
          My Loans
        </button>
        <button
          type="button"
          className="ft-btn h-11 rounded-2xl bg-[#0B1F3B] dark:bg-[#C9A24E] text-white dark:text-[#0B1F3B] border border-[#0B1F3B] dark:border-[#C9A24E] text-xs sm:text-sm font-bold shadow-[0_3px_10px_rgba(11,31,59,0.24)]"
        >
          I&apos;ve Lent
        </button>
      </div>

      {/* Dual Summary Cards: Total Borrowed & Total Lent */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => onNavigateBorrowed?.()}
          className="ft-card ft-brutal-press rounded-2xl p-4 text-left space-y-1.5 group"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-[#4B5563] dark:text-[#CBD5E1]">
            <div className="w-7 h-7 rounded-lg ft-well flex items-center justify-center text-[#0B1F3B] dark:text-[#C9A24E]">
              <Landmark className="w-3.5 h-3.5" />
            </div>
            <span>Total Borrowed</span>
          </div>
          <div className="text-lg sm:text-xl font-extrabold font-mono-numbers text-[#111827] dark:text-[#F8FAFC]">
            {fmt(totalBorrowedOutstanding)}
          </div>
          <div className="text-xs text-[#6B7280] dark:text-[#94A3B8]">
            Outstanding
          </div>
        </button>

        <div className="ft-card rounded-2xl p-4 text-left space-y-1.5 ring-1 ring-[#C9A24E]/45">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#4B5563] dark:text-[#CBD5E1]">
            <div className="w-7 h-7 rounded-lg bg-[#C9A24E]/18 flex items-center justify-center text-[#0B1F3B] dark:text-[#D4AF5A]">
              <Handshake className="w-3.5 h-3.5" />
            </div>
            <span>Total Lent</span>
          </div>
          <div className="text-lg sm:text-xl font-extrabold font-mono-numbers text-[#111827] dark:text-[#F8FAFC]">
            {fmt(portfolio.totalOutstandingPrincipal)}
          </div>
          <div className="text-xs text-[#6B7280] dark:text-[#94A3B8]">
            Outstanding
          </div>
        </div>
      </div>

      {/* Portfolio Metrics & Collapsible What-If Simulator */}
      <SurfaceCard className="p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div>
            <div className="font-semibold text-[#6B7280] dark:text-[#94A3B8]">Monthly Yield Expected</div>
            <div className="text-sm sm:text-base font-bold font-mono-numbers text-[#0B1F3B] dark:text-[#D4AF5A] mt-0.5">
              {fmt(totalMonthlyExpected)}
            </div>
          </div>
          <div>
            <div className="font-semibold text-[#6B7280] dark:text-[#94A3B8]">Interest Due (Cycle)</div>
            <div className="text-sm sm:text-base font-bold font-mono-numbers text-[#D97706] dark:text-[#FBBF24] mt-0.5">
              {fmt(portfolio.totalCurrentCycleInterestOutstanding)}
            </div>
          </div>
          <div>
            <div className="font-semibold text-[#6B7280] dark:text-[#94A3B8]">Interest Received</div>
            <div className="text-sm sm:text-base font-bold font-mono-numbers text-[#16A34A] dark:text-[#4ADE80] mt-0.5">
              {fmt(portfolio.totalInterestReceivedAllTime)}
            </div>
          </div>
          <div>
            <div className="font-semibold text-[#6B7280] dark:text-[#94A3B8]">Overdue Interest</div>
            <div
              className={`text-sm sm:text-base font-bold font-mono-numbers mt-0.5 ${
                portfolio.overdueInterestAmount > 0
                  ? 'text-[#DC2626] dark:text-[#FB7185]'
                  : 'text-[#111827] dark:text-[#F8FAFC]'
              }`}
            >
              {fmt(portfolio.overdueInterestAmount)}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2.5 border-t border-[#0B1F3B]/10 dark:border-white/10">
          <div className="text-xs font-semibold text-[#4B5563] dark:text-[#CBD5E1]">
            Recovered <span className="font-mono-numbers font-bold text-[#111827] dark:text-[#F8FAFC]">{recoveryPct}%</span> of {fmt(portfolio.totalOriginalPrincipal)}
          </div>
          <button
            type="button"
            onClick={() => setShowSimulator((s) => !s)}
            className="ft-btn text-xs font-semibold text-[#0B1F3B] dark:text-[#D4AF5A] inline-flex items-center gap-1 hover:underline"
          >
            <span>{showSimulator ? 'Hide Simulator' : 'Collection Simulator'}</span>
            {showSimulator ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        {showSimulator && (
          <div className="ft-well rounded-2xl p-4 flex flex-col sm:flex-row items-center gap-4">
            <RadialDial
              value={portfolio.totalOriginalPrincipal > 0 ? recoveryPct : 0}
              min={0}
              max={100}
              size={112}
              strokeWidth={10}
              label="Recovered"
              displayValue={`${recoveryPct}%`}
              sublabel={fmt(recoveredPrincipal)}
              accentColor="#C9A24E"
            />
            <div className="flex-1 w-full">
              <TactileSlider
                label="What-If Principal Collection"
                helperText={
                  portfolio.totalOutstandingPrincipal > 0
                    ? `Post-collection monthly interest: ${fmt(projectedMonthlyAfterSim)}`
                    : 'No active principal to simulate'
                }
                value={clampedSimPaydown}
                min={0}
                max={Math.max(1000, portfolio.totalOutstandingPrincipal)}
                step={Math.max(500, sliderStep)}
                onChange={(v) =>
                  setSimulatedPaydown(portfolio.totalOutstandingPrincipal > 0 ? v : 0)
                }
                formatValue={(v) => fmt(v)}
                accentColor="#C9A24E"
                presets={
                  portfolio.totalOutstandingPrincipal > 0
                    ? [
                        { label: 'Reset', value: 0 },
                        { label: '25%', value: Math.round(portfolio.totalOutstandingPrincipal * 0.25) },
                        { label: '50%', value: Math.round(portfolio.totalOutstandingPrincipal * 0.5) },
                        { label: 'Full', value: portfolio.totalOutstandingPrincipal },
                      ]
                    : undefined
                }
              />
            </div>
          </div>
        )}
      </SurfaceCard>

      {/* Section Title + Filter Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h3 className="font-display text-base sm:text-lg font-bold text-[#111827] dark:text-[#F8FAFC]">
          Active Lending ({filteredLoans.length})
        </h3>
        <SegmentedTabs
          size="sm"
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: 'all', label: 'All', badge: loans.length },
            { value: 'active', label: 'Active' },
            { value: 'overdue', label: 'Overdue', badge: portfolio.overdueLoanCount },
            { value: 'cleared', label: 'Cleared' },
          ]}
        />
      </div>

      {/* Borrower Cards */}
      {filteredLoans.length === 0 ? (
        <EmptyState
          icon={<HandCoins className="w-6 h-6" />}
          title={loans.length === 0 ? 'No loans recorded yet' : 'No loans match this filter'}
          description="Record money lent to track outstanding principal separately from monthly interest collections."
          actionLabel={loans.length === 0 ? 'Record First Loan' : undefined}
          onAction={loans.length === 0 ? openNewLoan : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {filteredLoans.map((item) => {
            const { loan } = item;
            const loanRecovered = Math.max(0, loan.principalAmount - loan.remainingPrincipal);
            const recoveredPctCard =
              loan.principalAmount > 0 ? Math.round((loanRecovered / loan.principalAmount) * 100) : 0;

            return (
              <SurfaceCard key={loan.id} className="p-4 sm:p-5 flex flex-col justify-between gap-3.5">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl ft-well flex items-center justify-center text-[#0B1F3B] dark:text-[#D4AF5A] shrink-0">
                        <HandCoins className="w-4.5 h-4.5" />
                      </div>
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => setDetailBorrower(item)}
                          className="text-left group cursor-pointer"
                        >
                          <h3 className="text-base font-display font-bold text-[#111827] dark:text-[#F8FAFC] group-hover:text-[#0B1F3B] dark:group-hover:text-[#D4AF5A] transition-colors truncate">
                            {loan.borrowerName}
                          </h3>
                        </button>
                        <div className="text-xs text-[#4B5563] dark:text-[#CBD5E1] flex flex-wrap items-center gap-1.5 mt-0.5">
                          <span className="font-mono-numbers font-semibold">
                            {loan.interestCalculationMethod === 'fixed_monthly'
                              ? `${fmt(loan.interestRatePercent)} / mo fixed`
                              : `${loan.interestRatePercent}% / mo`}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>Outstanding: {fmt(loan.remainingPrincipal)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-base sm:text-lg font-extrabold font-mono-numbers text-[#111827] dark:text-[#F8FAFC]">
                        {fmt(loan.principalAmount)}
                      </div>
                      <div className="text-xs font-mono-numbers font-bold text-[#C9A24E] dark:text-[#D4AF5A]">
                        {recoveredPctCard}%
                      </div>
                    </div>
                  </div>

                  {/* Champagne Gold Progress Track matching Screen 4 */}
                  <div className="w-full h-2.5 rounded-full ft-well overflow-hidden p-0.5">
                    <div
                      className="h-full rounded-full bg-[#C9A24E] transition-all duration-300"
                      style={{ width: `${Math.max(recoveredPctCard > 0 ? 4 : 0, recoveredPctCard)}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4B5563] dark:text-[#CBD5E1]">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-[#6B7280] dark:text-[#94A3B8]" />
                        Interest:{' '}
                        <strong className="font-mono-numbers text-[#111827] dark:text-[#F8FAFC]">
                          {fmt(item.monthlyInterestExpected)}
                        </strong>
                      </span>
                      <span aria-hidden="true">·</span>
                      {renderDueBadge(item)}
                      {loan.phone && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-mono-numbers">
                            <Phone className="w-3 h-3" />
                            {loan.phone}
                          </span>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      {item.needsFirstDueDateConfirmation && loan.status === 'active' && (
                        <button
                          type="button"
                          onClick={() => openEditLoan(loan)}
                          className="text-xs font-bold text-[#D97706] dark:text-[#FBBF24] hover:underline inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                        >
                          <AlertCircle className="w-3.5 h-3.5" />
                          Set first due
                        </button>
                      )}
                      {loan.status === 'active' && (
                        <button
                          type="button"
                          onClick={() => {
                            setOverrideTarget(item);
                            setOverrideAmount(String(item.monthlyInterestExpected));
                          }}
                          className="text-xs font-semibold text-[#0B1F3B] dark:text-[#D4AF5A] hover:underline inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                        >
                          <SlidersHorizontal className="w-3 h-3" />
                          Adjust
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#0B1F3B]/10 dark:border-white/10">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setDetailBorrower(item)}
                  >
                    <History className="w-3.5 h-3.5" />
                    <span>History ({loan.repaymentHistory.length})</span>
                  </Button>

                  <div className="flex items-center gap-2">
                    {loan.status !== 'cleared' && loan.remainingPrincipal > 0 && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => openRepayment(item)}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Record Repayment</span>
                      </Button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEditLoan(loan)}
                      className="ft-btn ft-brutal-press min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] rounded-xl bg-[#EDF1F7] dark:bg-[#16233B] border border-[#0B1F3B]/14 dark:border-white/12 text-[#111827] dark:text-[#F8FAFC] hover:bg-[#0B1F3B] hover:text-white flex items-center justify-center"
                      aria-label={`Edit ${loan.borrowerName}`}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteLoan(loan)}
                      className="ft-btn ft-brutal-press min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] rounded-xl bg-[#EDF1F7] dark:bg-[#16233B] border border-[#0B1F3B]/14 dark:border-white/12 text-[#DC2626] dark:text-[#FB7185] hover:bg-[#FEE2E2] dark:hover:bg-[#DC2626]/20 flex items-center justify-center"
                      aria-label={`Delete ${loan.borrowerName}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </SurfaceCard>
            );
          })}
        </div>
      )}

      {/* Prominent Champagne Gold Bottom CTA matching Screen 4 */}
      <Button
        variant="gold"
        size="lg"
        onClick={openNewLoan}
        className="w-full font-bold"
      >
        <Plus className="w-4 h-4 stroke-[2.5]" />
        <span>Add Loan or Lending</span>
      </Button>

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
            <div className="grid grid-cols-2 gap-3 p-4 rounded-xl ft-well text-xs">
              <div>
                <span className="text-[#6B7280] dark:text-[#94A3B8] font-semibold block">Original Principal</span>
                <span className="text-sm font-bold font-mono-numbers text-[#111827] dark:text-[#F8FAFC]">
                  {fmt(detailBorrower.loan.principalAmount)}
                </span>
              </div>
              <div>
                <span className="text-[#6B7280] dark:text-[#94A3B8] font-semibold block">Remaining Principal</span>
                <span className="text-sm font-extrabold font-mono-numbers text-[#0B1F3B] dark:text-[#D4AF5A]">
                  {fmt(detailBorrower.loan.remainingPrincipal)}
                </span>
              </div>
              <div>
                <span className="text-[#6B7280] dark:text-[#94A3B8] font-semibold block">Total Interest Received</span>
                <span className="text-sm font-bold font-mono-numbers text-[#16A34A] dark:text-[#4ADE80]">
                  {fmt(detailBorrower.totalInterestReceivedAllTime)}
                </span>
              </div>
              <div>
                <span className="text-[#6B7280] dark:text-[#94A3B8] font-semibold block">Total Principal Returned</span>
                <span className="text-sm font-bold font-mono-numbers text-[#111827] dark:text-[#F8FAFC]">
                  {fmt(detailBorrower.totalPrincipalRepaidAllTime)}
                </span>
              </div>
              <div>
                <span className="text-[#6B7280] dark:text-[#94A3B8] font-semibold block">First Interest Due</span>
                <span className="font-mono-numbers font-semibold text-[#111827] dark:text-[#F8FAFC]">
                  {detailBorrower.loan.firstInterestDueDate || 'Not set'}
                </span>
              </div>
              <div>
                <span className="text-[#6B7280] dark:text-[#94A3B8] font-semibold block">Monthly Due Day</span>
                <span className="font-mono-numbers font-semibold text-[#111827] dark:text-[#F8FAFC]">
                  Day {detailBorrower.loan.monthlyInterestDueDay}
                </span>
              </div>
            </div>

            {detailBorrower.loan.notes && (
              <p className="text-xs text-[#4B5563] dark:text-[#CBD5E1]">
                Terms / Notes: {detailBorrower.loan.notes}
              </p>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1]">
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
                    className="text-xs font-bold text-[#16A34A] dark:text-[#4ADE80] hover:underline whitespace-nowrap cursor-pointer"
                  >
                    + Record Repayment
                  </button>
                )}
              </div>

              {detailBorrower.loan.repaymentHistory.length === 0 ? (
                <p className="text-xs text-[#6B7280] dark:text-[#94A3B8] py-6 text-center">
                  No repayments recorded yet.
                </p>
              ) : (
                <div className="divide-y divide-[#0B1F3B]/10 dark:divide-white/10 border border-[#0B1F3B]/12 dark:border-white/12 rounded-xl overflow-hidden bg-[#F4F6F9] dark:bg-[#0D1626]">
                  {detailBorrower.loan.repaymentHistory.map((rep) => (
                    <div key={rep.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                      <div>
                        <div className="font-bold text-[#111827] dark:text-[#F8FAFC] capitalize">
                          {rep.type === 'combined'
                            ? `Combined (Int ${fmt(rep.interestComponent || 0)} + Prin ${fmt(
                                rep.principalComponent || 0
                              )})`
                            : `${rep.type} Payment`}
                        </div>
                        <div className="text-[#4B5563] dark:text-[#CBD5E1]">
                          {rep.date}
                          {rep.periodKey ? ` · Cycle ${rep.periodKey}` : ''}
                          {rep.notes ? ` · ${rep.notes}` : ''}
                        </div>
                      </div>
                      <span className="font-mono-numbers font-bold text-[#16A34A] dark:text-[#4ADE80]">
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
              <div className="p-3 rounded-xl bg-[#FEE2E2] dark:bg-[#DC2626]/15 text-[#DC2626] dark:text-[#FB7185] border border-[#DC2626] text-xs font-semibold">
                {repaymentError}
              </div>
            )}

            <SegmentedTabs
              fullWidth
              value={repaymentType}
              onChange={(next) => {
                setRepaymentType(next);
                setRepaymentError('');
              }}
              options={[
                { value: 'interest', label: 'Interest' },
                { value: 'principal', label: 'Principal' },
                { value: 'combined', label: 'Combined' },
              ]}
            />

            {(repaymentType === 'interest' || repaymentType === 'combined') && (
              <div className="space-y-2">
                <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1]">
                  Interest Amount (Counted as income &amp; cash inflow)
                </label>
                <input
                  type="number"
                  step="any"
                  inputMode="decimal"
                  value={interestPortion}
                  onChange={(e) => setInterestPortion(e.target.value)}
                  placeholder="0.00"
                  className="ft-input w-full h-11 px-3 rounded-xl text-sm font-mono-numbers font-bold"
                  required={repaymentType === 'interest'}
                />
                {repaymentTarget.monthlyInterestExpected > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      {
                        label: 'Cycle Due',
                        val:
                          repaymentTarget.interestOutstandingCurrentCycle > 0
                            ? repaymentTarget.interestOutstandingCurrentCycle
                            : repaymentTarget.monthlyInterestExpected,
                      },
                      { label: 'Full Month', val: repaymentTarget.monthlyInterestExpected },
                      { label: '50%', val: Math.round(repaymentTarget.monthlyInterestExpected / 2) },
                    ].map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => setInterestPortion(String(p.val))}
                        className="ft-btn ft-brutal-press px-2.5 py-1.5 rounded-lg text-xs font-bold bg-[#EDF1F7] dark:bg-[#16233B] border border-[#0B1F3B]/14 dark:border-white/12 text-[#111827] dark:text-[#F8FAFC] hover:bg-[#0B1F3B] hover:text-white whitespace-nowrap"
                      >
                        {p.label}: {fmt(p.val)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {(repaymentType === 'principal' || repaymentType === 'combined') && (
              <div className="space-y-2.5">
                <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1]">
                  Principal Returned (Increases cash, reduces principal)
                </label>
                <input
                  type="number"
                  step="any"
                  inputMode="decimal"
                  max={repaymentTarget.loan.remainingPrincipal}
                  value={principalPortion}
                  onChange={(e) => setPrincipalPortion(e.target.value)}
                  placeholder="0.00"
                  className="ft-input w-full h-11 px-3 rounded-xl text-sm font-mono-numbers font-bold"
                  required={repaymentType === 'principal'}
                />
                {repaymentTarget.loan.remainingPrincipal > 0 && (
                  <TactileSlider
                    label="Principal Slider"
                    value={Math.min(
                      repaymentTarget.loan.remainingPrincipal,
                      parseFloat(principalPortion || '0') || 0
                    )}
                    min={0}
                    max={repaymentTarget.loan.remainingPrincipal}
                    step={Math.max(500, Math.round(repaymentTarget.loan.remainingPrincipal / 20))}
                    onChange={(v) => setPrincipalPortion(v > 0 ? String(v) : '')}
                    formatValue={(v) => fmt(v)}
                    accentColor="#C9A24E"
                    presets={[
                      { label: '25%', value: Math.round(repaymentTarget.loan.remainingPrincipal * 0.25) },
                      { label: '50%', value: Math.round(repaymentTarget.loan.remainingPrincipal * 0.5) },
                      { label: 'Full', value: repaymentTarget.loan.remainingPrincipal },
                    ]}
                  />
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
                  Payment Date
                </label>
                <input
                  type="date"
                  value={repaymentDate}
                  onChange={(e) => setRepaymentDate(e.target.value)}
                  className="ft-input w-full h-10 px-3 rounded-xl text-sm font-mono-numbers"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
                  Billing Cycle Month
                </label>
                <input
                  type="month"
                  value={repaymentPeriodKey}
                  onChange={(e) => setRepaymentPeriodKey(e.target.value)}
                  className="ft-input w-full h-10 px-3 rounded-xl text-sm font-mono-numbers"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
                Notes (Optional)
              </label>
              <input
                type="text"
                value={repaymentNotes}
                onChange={(e) => setRepaymentNotes(e.target.value)}
                placeholder="e.g. Received via UPI / Bank transfer"
                className="ft-input w-full h-10 px-3 rounded-xl text-sm"
              />
            </div>

            <Button type="submit" variant="gold" size="lg" className="w-full font-bold">
              Confirm Repayment
            </Button>
          </form>
        )}
      </ModalSheet>

      {/* Add / Edit Loan Modal */}
      <ModalSheet
        isOpen={isLoanModalOpen}
        onClose={() => setIsLoanModalOpen(false)}
        title={editingLoan ? 'Edit Loan Record' : 'Loan — Give a Loan'}
        subtitle="Preserves start date and first interest due terms"
      >
        <form onSubmit={handleLoanSubmit} className="space-y-4">
          {loanError && (
            <div className="p-3 rounded-xl bg-[#FEE2E2] dark:bg-[#DC2626]/15 text-[#DC2626] dark:text-[#FB7185] border border-[#DC2626] text-xs font-semibold">
              {loanError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
                Borrower Name
              </label>
              <input
                type="text"
                value={borrowerName}
                onChange={(e) => setBorrowerName(e.target.value)}
                placeholder="e.g. Vikram Malhotra"
                className="ft-input w-full h-10 px-3 rounded-xl text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
                Phone (Optional)
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 ..."
                className="ft-input w-full h-10 px-3 rounded-xl text-sm"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1]">
              Interest Method
            </span>
            <SegmentedTabs
              fullWidth
              value={interestMethod}
              onChange={setInterestMethod}
              options={[
                { value: 'simple_monthly', label: 'Simple Monthly %' },
                { value: 'fixed_monthly', label: 'Fixed Monthly Amount' },
              ]}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
                Loan Amount ({currency})
              </label>
              <input
                type="number"
                step="any"
                value={principalAmount}
                onChange={(e) => setPrincipalAmount(e.target.value)}
                placeholder="0.00"
                className="ft-input w-full h-10 px-3 rounded-xl text-sm font-mono-numbers"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
                {interestMethod === 'fixed_monthly' ? `Fixed Monthly (${currency})` : 'Interest Rate (% / mo)'}
              </label>
              <input
                type="number"
                step="any"
                value={interestRatePercent}
                onChange={(e) => setInterestRatePercent(e.target.value)}
                placeholder="2"
                className="ft-input w-full h-10 px-3 rounded-xl text-sm font-mono-numbers"
                required
              />
            </div>
          </div>

          {interestMethod === 'simple_monthly' && (
            <TactileSlider
              label="Rate Fine-Tuner"
              value={Math.min(10, Math.max(0, parseFloat(interestRatePercent || '0') || 0))}
              min={0}
              max={10}
              step={0.25}
              onChange={(v) => setInterestRatePercent(String(v))}
              formatValue={(v) => `${v}% / mo`}
              accentColor="#C9A24E"
              presets={[
                { label: '1%', value: 1 },
                { label: '1.5%', value: 1.5 },
                { label: '2%', value: 2 },
                { label: '3%', value: 3 },
              ]}
            />
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <NumericStepper
              label="Monthly Due Day"
              value={Math.min(31, Math.max(1, parseInt(monthlyInterestDueDay, 10) || 1))}
              min={1}
              max={31}
              suffix="th"
              onChange={(v) => setMonthlyInterestDueDay(String(v))}
            />
            <div>
              <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
                Disbursement Date
              </label>
              <input
                type="date"
                value={loanStartDate}
                onChange={(e) => setLoanStartDate(e.target.value)}
                className="ft-input w-full h-10 px-3 rounded-xl text-sm font-mono-numbers"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
                Interest Start / First Due
              </label>
              <input
                type="date"
                value={firstInterestDueDate}
                onChange={(e) => setFirstInterestDueDate(e.target.value)}
                className="ft-input w-full h-10 px-3 rounded-xl text-sm font-mono-numbers"
              />
            </div>
          </div>

          <div className="ft-well rounded-xl p-3.5 space-y-3">
            <TactileSwitch
              checked={isRecurring}
              onChange={setIsRecurring}
              label="Expect monthly interest until cleared"
            />
            {!editingLoan && (
              <TactileSwitch
                checked={recordCashOutflow}
                onChange={setRecordCashOutflow}
                label="Deduct principal from Available Cash now"
              />
            )}
          </div>

          <div className="rounded-xl p-3 bg-[#DCFCE7] dark:bg-[#16A34A]/20 border border-[#16A34A]/35 flex items-start gap-2.5 text-xs font-medium text-[#15803D] dark:text-[#4ADE80]">
            <Info className="w-4 h-4 mt-0.5 shrink-0" />
            <span>
              Interest starts from {formatFriendlyDate(firstInterestDueDate || loanStartDate)} and collections track separately from principal.
            </span>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
              Terms / Notes
            </label>
            <textarea
              value={loanNotes}
              onChange={(e) => setLoanNotes(e.target.value)}
              rows={2}
              placeholder="Agreed repayment terms or security details"
              className="ft-input w-full p-3 rounded-xl text-sm resize-none"
            />
          </div>

          <Button type="submit" variant="gold" size="lg" className="w-full font-bold">
            {editingLoan ? 'Save Loan Changes' : 'Save Loan'}
          </Button>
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
              <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
                Agreed Interest for {currentMonthKey} ({currency})
              </label>
              <input
                type="number"
                step="any"
                value={overrideAmount}
                onChange={(e) => setOverrideAmount(e.target.value)}
                className="ft-input w-full h-11 px-3 rounded-xl text-base font-mono-numbers font-bold"
                required
              />
            </div>

            <TactileSlider
              label="Quick Adjustment"
              value={Math.max(0, parseFloat(overrideAmount || '0') || 0)}
              min={0}
              max={Math.max(1000, Math.round(overrideTarget.monthlyInterestExpected * 2))}
              step={100}
              onChange={(v) => setOverrideAmount(String(v))}
              formatValue={(v) => fmt(v)}
            />

            <div className="flex gap-2.5">
              <Button
                variant="outline"
                size="md"
                onClick={() => {
                  const nextMap = { ...(overrideTarget.loan.interestOverridesByMonth || {}) };
                  delete nextMap[currentMonthKey];
                  onUpdateLoan(overrideTarget.loan.id, {
                    currentMonthInterestOverride: undefined,
                    interestOverridesByMonth: nextMap,
                  });
                  setOverrideTarget(null);
                }}
                className="flex-1"
              >
                Reset to Rate
              </Button>
              <Button type="submit" variant="primary" size="md" className="flex-1">
                Save Override
              </Button>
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
