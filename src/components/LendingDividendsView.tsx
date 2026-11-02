import React, { useState } from 'react';
import {
  HandCoins,
  TrendingUp,
  Plus,
  Calendar,
  CheckCircle2,
  History,
  Phone,
  X,
  Edit2,
  Trash2,
  ArrowDownLeft,
  Scale,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { LoanRecord, DividendRecord, CurrencyCode, LoanRepayment, DebtRecord, DebtRepayment } from '../types/finance';
import { formatCurrency, formatFriendlyDate, getMonthlyDueStatus } from '../utils/formatters';
import { DebtTrackerSection } from './DebtTrackerSection';

interface LendingDividendsViewProps {
  loans: LoanRecord[];
  debts?: DebtRecord[];
  dividends: DividendRecord[];
  currency: CurrencyCode;
  isPrivacyMode: boolean;
  onAddLoan: (loan: Omit<LoanRecord, 'id' | 'repaymentHistory'>) => void;
  onUpdateLoan: (id: string, updates: Partial<LoanRecord>) => void;
  onDeleteLoan: (id: string) => void;
  onLogRepayment: (loanId: string, repayment: Omit<LoanRepayment, 'id'>) => void;
  onAddDebt?: (debt: Omit<DebtRecord, 'id' | 'repaymentHistory'>, syncToWallet?: boolean) => void;
  onUpdateDebt?: (id: string, updates: Partial<DebtRecord>) => void;
  onDeleteDebt?: (id: string) => void;
  onLogDebtRepayment?: (debtId: string, repayment: Omit<DebtRepayment, 'id'>, syncToWallet?: boolean) => void;
  onAddDividend: (dividend: Omit<DividendRecord, 'id'>) => void;
  onDeleteDividend: (id: string) => void;
  externalAddTrigger?: number;
}

export const LendingDividendsView: React.FC<LendingDividendsViewProps> = ({
  loans,
  debts = [],
  dividends,
  currency,
  isPrivacyMode,
  onAddLoan,
  onUpdateLoan,
  onDeleteLoan,
  onLogRepayment,
  onAddDebt,
  onUpdateDebt,
  onDeleteDebt,
  onLogDebtRepayment,
  onAddDividend,
  onDeleteDividend,
  externalAddTrigger,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'loans' | 'debts' | 'dividends'>('loans');

  // Modals
  const [isLoanModalOpen, setIsLoanModalOpen] = useState(false);
  const [editingLoan, setEditingLoan] = useState<LoanRecord | null>(null);
  const [isDividendModalOpen, setIsDividendModalOpen] = useState(false);
  const [isRepaymentModalOpen, setIsRepaymentModalOpen] = useState(false);
  const [selectedLoanForRepayment, setSelectedLoanForRepayment] = useState<LoanRecord | null>(null);
  const [viewHistoryLoan, setViewHistoryLoan] = useState<LoanRecord | null>(null);

  // Tenure & Payment History Helpers
  const calculateTenure = (startDate: string) => {
    if (!startDate) return 'Recently started';
    const start = new Date(startDate);
    const now = new Date();
    const diffTime = Math.max(0, now.getTime() - start.getTime());
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return 'Lent today';
    if (diffDays < 30) return `Active for ${diffDays} day${diffDays === 1 ? '' : 's'}`;
    const months = Math.floor(diffDays / 30);
    const days = diffDays % 30;
    return days > 0 ? `Active for ${months} mo, ${days} d` : `Active for ${months} mo`;
  };

  const getLastPaymentDetails = (history: LoanRepayment[]) => {
    if (!history || history.length === 0) {
      return {
        hasPayment: false,
        label: 'No repayments logged yet',
        daysAgo: null,
        badgeClass: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
      };
    }
    const sorted = [...history].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
    const latest = sorted[0];
    const latestDate = new Date(latest.date);
    const now = new Date();
    const diffDays = Math.max(
      0,
      Math.floor((now.getTime() - latestDate.getTime()) / (1000 * 60 * 60 * 24))
    );

    let badgeClass =
      'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30';
    if (diffDays > 60) {
      badgeClass =
        'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30 font-bold';
    } else if (diffDays > 30) {
      badgeClass =
        'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400 border border-amber-200 dark:border-amber-500/30';
    }

    const label =
      diffDays === 0
        ? 'Last payment received today'
        : `Last payment ${diffDays}d ago (${latest.date})`;
    return {
      hasPayment: true,
      label,
      daysAgo: diffDays,
      lastDate: latest.date,
      lastAmount: latest.amount,
      lastType: latest.type,
      badgeClass,
    };
  };

  React.useEffect(() => {
    if (externalAddTrigger) {
      if (activeSubTab === 'loans') {
        openNewLoanModal();
      } else {
        setIsDividendModalOpen(true);
      }
    }
  }, [externalAddTrigger]);

  // Loan Form State
  const [borrowerName, setBorrowerName] = useState('');
  const [phone, setPhone] = useState('');
  const [principalAmount, setPrincipalAmount] = useState('');
  const [interestRatePercent, setInterestRatePercent] = useState('2');
  const [monthlyInterestDueDay, setMonthlyInterestDueDay] = useState(5);
  const [currentMonthInterestOverride, setCurrentMonthInterestOverride] = useState('');
  const [isRecurring, setIsRecurring] = useState(true);
  const [loanStartDate, setLoanStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [loanNotes, setLoanNotes] = useState('');
  const [loanError, setLoanError] = useState('');

  // Variable interest quick-adjust modal
  const [adjustInterestLoan, setAdjustInterestLoan] = useState<LoanRecord | null>(null);
  const [adjustedInterestAmount, setAdjustedInterestAmount] = useState('');

  // Repayment Form State
  const [repaymentType, setRepaymentType] = useState<'interest' | 'principal'>('interest');
  const [repaymentAmount, setRepaymentAmount] = useState('');
  const [repaymentDate, setRepaymentDate] = useState(new Date().toISOString().split('T')[0]);
  const [repaymentNotes, setRepaymentNotes] = useState('');

  // Dividend Form State
  const [businessName, setBusinessName] = useState('');
  const [investedCapital, setInvestedCapital] = useState('');
  const [dividendAmount, setDividendAmount] = useState('');
  const [dividendPayoutDate, setDividendPayoutDate] = useState(new Date().toISOString().split('T')[0]);
  const [dividendNotes, setDividendNotes] = useState('');
  const [dividendError, setDividendError] = useState('');

  const openNewLoanModal = () => {
    setEditingLoan(null);
    setBorrowerName('');
    setPhone('');
    setPrincipalAmount('');
    setInterestRatePercent('2');
    setMonthlyInterestDueDay(5);
    setCurrentMonthInterestOverride('');
    setIsRecurring(true);
    setLoanStartDate(new Date().toISOString().split('T')[0]);
    setLoanNotes('');
    setLoanError('');
    setIsLoanModalOpen(true);
  };

  React.useEffect(() => {
    if (externalAddTrigger && externalAddTrigger > 0) {
      if (activeSubTab === 'loans') {
        openNewLoanModal();
      } else if (activeSubTab === 'dividends') {
        setBusinessName('');
        setInvestedCapital('');
        setDividendAmount('');
        setDividendPayoutDate(new Date().toISOString().split('T')[0]);
        setDividendNotes('');
        setDividendError('');
        setIsDividendModalOpen(true);
      }
    }
  }, [externalAddTrigger]);

  const openEditLoanModal = (loan: LoanRecord) => {
    setEditingLoan(loan);
    setBorrowerName(loan.borrowerName);
    setPhone(loan.phone || '');
    setPrincipalAmount(String(loan.principalAmount));
    setInterestRatePercent(String(loan.interestRatePercent));
    setMonthlyInterestDueDay(loan.monthlyInterestDueDay);
    setCurrentMonthInterestOverride(
      loan.currentMonthInterestOverride ? String(loan.currentMonthInterestOverride) : ''
    );
    setIsRecurring(loan.recurring ?? true);
    setLoanStartDate(loan.startDate);
    setLoanNotes(loan.notes || '');
    setLoanError('');
    setIsLoanModalOpen(true);
  };

  const handleLoanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const principal = parseFloat(principalAmount);
    const rate = parseFloat(interestRatePercent);
    if (!borrowerName.trim()) {
      setLoanError('Please enter borrower name');
      return;
    }
    if (isNaN(principal) || principal <= 0) {
      setLoanError('Please enter valid principal amount');
      return;
    }
    if (isNaN(rate) || rate < 0) {
      setLoanError('Please enter valid interest rate');
      return;
    }

    const overrideAmt = currentMonthInterestOverride ? parseFloat(currentMonthInterestOverride) : undefined;

    if (editingLoan) {
      onUpdateLoan(editingLoan.id, {
        borrowerName: borrowerName.trim(),
        phone: phone.trim() || undefined,
        principalAmount: principal,
        remainingPrincipal: editingLoan.remainingPrincipal || principal,
        interestRatePercent: rate,
        monthlyInterestDueDay: Number(monthlyInterestDueDay),
        currentMonthInterestOverride: isNaN(overrideAmt || 0) ? undefined : overrideAmt,
        recurring: isRecurring,
        startDate: loanStartDate,
        notes: loanNotes.trim() || undefined,
      });
    } else {
      onAddLoan({
        borrowerName: borrowerName.trim(),
        phone: phone.trim() || undefined,
        principalAmount: principal,
        remainingPrincipal: principal,
        interestRatePercent: rate,
        monthlyInterestDueDay: Number(monthlyInterestDueDay),
        currentMonthInterestOverride: isNaN(overrideAmt || 0) ? undefined : overrideAmt,
        recurring: isRecurring,
        startDate: loanStartDate,
        status: 'active',
        notes: loanNotes.trim() || undefined,
      });
    }
    setIsLoanModalOpen(false);
  };

  const openRepaymentModal = (loan: LoanRecord) => {
    setSelectedLoanForRepayment(loan);
    setRepaymentType('interest');
    const monthlyInterest =
      loan.currentMonthInterestOverride !== undefined
        ? loan.currentMonthInterestOverride
        : (loan.remainingPrincipal * loan.interestRatePercent) / 100;
    setRepaymentAmount(String(monthlyInterest));
    setRepaymentDate(new Date().toISOString().split('T')[0]);
    setRepaymentNotes(`Interest for ${new Date().toLocaleString('default', { month: 'long' })}`);
    setIsRepaymentModalOpen(true);
  };

  const handleAdjustInterestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustInterestLoan) return;
    const amt = parseFloat(adjustedInterestAmount);
    onUpdateLoan(adjustInterestLoan.id, {
      currentMonthInterestOverride: isNaN(amt) ? undefined : amt,
    });
    setAdjustInterestLoan(null);
  };

  const handleRepaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLoanForRepayment) return;
    const amount = parseFloat(repaymentAmount);
    if (isNaN(amount) || amount <= 0) return;

    onLogRepayment(selectedLoanForRepayment.id, {
      type: repaymentType,
      amount,
      date: repaymentDate,
      notes: repaymentNotes.trim() || undefined,
    });

    try {
      confetti({
        particleCount: 40,
        spread: 60,
        colors: ['#0284C7', '#059669', '#7C3AED'],
      });
    } catch {}

    setIsRepaymentModalOpen(false);
  };

  const handleDividendSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const invested = parseFloat(investedCapital);
    const amount = parseFloat(dividendAmount);
    if (!businessName.trim()) {
      setDividendError('Please enter business or company name');
      return;
    }
    if (isNaN(amount) || amount <= 0) {
      setDividendError('Please enter valid dividend amount');
      return;
    }

    const calculatedYield = invested > 0 ? (amount / invested) * 100 : undefined;

    onAddDividend({
      businessName: businessName.trim(),
      investedCapital: isNaN(invested) ? 0 : invested,
      dividendAmount: amount,
      payoutDate: dividendPayoutDate,
      yieldPercent: calculatedYield ? parseFloat(calculatedYield.toFixed(2)) : undefined,
      notes: dividendNotes.trim() || undefined,
    });

    try {
      confetti({ particleCount: 45, spread: 55, colors: ['#0284C7', '#059669'] });
    } catch {}

    setIsDividendModalOpen(false);
  };

  const safeDebts = debts || [];
  const totalPrincipalOut = loans.reduce((sum, l) => sum + l.remainingPrincipal, 0);
  const totalMonthlyInterestExpected = loans.reduce((sum, l) => {
    if (l.status !== 'active') return sum;
    if (l.currentMonthInterestOverride !== undefined) {
      return sum + l.currentMonthInterestOverride;
    }
    return sum + (l.remainingPrincipal * l.interestRatePercent) / 100;
  }, 0);

  const totalDividendsEarned = dividends.reduce((sum, d) => sum + d.dividendAmount, 0);

  const totalDebtRemaining = safeDebts.reduce(
    (sum, d) => sum + (d.status === 'settled' ? 0 : d.remainingBalance),
    0
  );
  const netPersonalPosition = totalPrincipalOut - totalDebtRemaining;
  const activeDebtsCount = safeDebts.filter(
    (d) => d.remainingBalance > 0 && d.status !== 'settled'
  ).length;

  return (
    <div className="space-y-4 pb-24 animate-fadeIn">
      {/* Net Personal Counterparty Position Card */}
      <div className="app-card rounded-3xl p-5 border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-white via-slate-50/50 to-slate-100/50 dark:from-slate-900 dark:via-slate-900/80 dark:to-slate-800/60 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Scale className="w-4 h-4 text-violet-600 dark:text-violet-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Net Personal Lending & Debt Position
              </span>
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span
                className={`text-2xl sm:text-3xl font-extrabold font-mono ${
                  netPersonalPosition > 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : netPersonalPosition < 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                {isPrivacyMode
                  ? '••••••'
                  : `${netPersonalPosition > 0 ? '+' : ''}${formatCurrency(netPersonalPosition, currency)}`}
              </span>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                {netPersonalPosition > 0
                  ? 'Net Surplus (Owed to you)'
                  : netPersonalPosition < 0
                  ? 'Net Debt (You owe others)'
                  : 'Balanced'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-2.5 rounded-xl bg-violet-50/70 dark:bg-violet-950/30 border border-violet-100 dark:border-violet-900/40">
              <span className="text-slate-500 dark:text-slate-400 block text-[10px] uppercase font-bold">
                Money Lent (Asset)
              </span>
              <span className="font-mono font-bold text-violet-700 dark:text-violet-300 text-sm">
                {isPrivacyMode ? '••••' : formatCurrency(totalPrincipalOut, currency)}
              </span>
            </div>
            <div className="p-2.5 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-900/40">
              <span className="text-slate-500 dark:text-slate-400 block text-[10px] uppercase font-bold">
                Money Borrowed (Debt)
              </span>
              <span className="font-mono font-bold text-rose-700 dark:text-rose-300 text-sm">
                {isPrivacyMode ? '••••' : formatCurrency(totalDebtRemaining, currency)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Sub-tab Switcher (3 Tabs) */}
      <div className="grid grid-cols-3 gap-1.5 p-1.5 bg-slate-100 dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700/60">
        <button
          onClick={() => setActiveSubTab('loans')}
          className={`py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-all ${
            activeSubTab === 'loans'
              ? 'btn-3d btn-3d-violet'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
          }`}
        >
          <HandCoins className="w-3.5 h-3.5" />
          <span>Lent ({loans.length})</span>
        </button>
        <button
          onClick={() => setActiveSubTab('debts')}
          className={`py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-all ${
            activeSubTab === 'debts'
              ? 'btn-3d btn-3d-rose'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
          }`}
        >
          <ArrowDownLeft className="w-3.5 h-3.5" />
          <span>Borrowed ({activeDebtsCount})</span>
        </button>
        <button
          onClick={() => setActiveSubTab('dividends')}
          className={`py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-all ${
            activeSubTab === 'dividends'
              ? 'btn-3d btn-3d-cyan'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
          }`}
        >
          <TrendingUp className="w-3.5 h-3.5" />
          <span>Dividends ({dividends.length})</span>
        </button>
      </div>

      {activeSubTab === 'loans' ? (
        <div className="space-y-4">
          {/* Lending Overview Card */}
          <div className="app-card rounded-3xl p-6 relative overflow-hidden">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Total Principal Lent
                </span>
                <div className="text-2xl sm:text-3xl font-extrabold font-mono text-slate-900 dark:text-white mt-1">
                  {isPrivacyMode ? '••••••' : formatCurrency(totalPrincipalOut, currency)}
                </div>
                <div className="text-xs sm:text-sm text-violet-600 dark:text-violet-400 font-semibold mt-1 flex items-center gap-1">
                  <span>Monthly Interest Expected:</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    {isPrivacyMode
                      ? '••••'
                      : formatCurrency(totalMonthlyInterestExpected, currency)}
                  </span>
                </div>
              </div>
              <button
                onClick={openNewLoanModal}
                className="btn-3d btn-3d-violet px-4 py-3 rounded-2xl text-xs sm:text-sm font-bold flex items-center gap-1.5 shrink-0"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>New Loan</span>
              </button>
            </div>
          </div>

          {/* Loans List */}
          <div className="space-y-3">
            {loans.length === 0 ? (
              <div className="app-card p-10 rounded-3xl text-center space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-violet-50 dark:bg-violet-500/10 text-violet-600 dark:text-violet-400 flex items-center justify-center mx-auto">
                  <HandCoins className="w-7 h-7" />
                </div>
                <div>
                  <h4 className="text-base font-bold text-slate-900 dark:text-white">
                    No Active Loans Logged
                  </h4>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                    Track money lent to friends, relatives, or businesses, interest payment dates, and
                    repayment logs.
                  </p>
                </div>
                <button
                  onClick={openNewLoanModal}
                  className="btn-3d btn-3d-violet px-5 py-3 rounded-2xl text-sm font-bold inline-flex items-center gap-2"
                >
                  <Plus className="w-4 h-4 stroke-[2.5]" />
                  <span>Record First Loan</span>
                </button>
              </div>
            ) : (
              loans.map((loan) => {
                const currentMonthPrefix = `${new Date().getFullYear()}-${String(
                  new Date().getMonth() + 1
                ).padStart(2, '0')}`;
                const hasPaidCurrentMonth = loan.repaymentHistory.some(
                  (r) => r.type === 'interest' && r.date.startsWith(currentMonthPrefix)
                );
                const due = getMonthlyDueStatus(
                  loan.monthlyInterestDueDay,
                  hasPaidCurrentMonth ? `${currentMonthPrefix}-01` : undefined
                );
                const effectiveMonthlyInterest =
                  loan.currentMonthInterestOverride !== undefined
                    ? loan.currentMonthInterestOverride
                    : (loan.remainingPrincipal * loan.interestRatePercent) / 100;

                return (
                  <div
                    key={loan.id}
                    className="app-card p-5 rounded-2xl space-y-3.5 transition"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3.5">
                        <div className="w-11 h-11 rounded-2xl bg-violet-100 text-violet-600 dark:bg-violet-500/20 dark:text-violet-400 flex items-center justify-center shrink-0">
                          <HandCoins className="w-6 h-6" />
                        </div>
                        <div>
                          <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                            <span>{loan.borrowerName}</span>
                            <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded-md bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300 border border-violet-200 dark:border-violet-500/20">
                              {loan.interestRatePercent}% / mo
                            </span>
                          </h4>
                          {loan.phone && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                              <Phone className="w-3.5 h-3.5" />
                              <span>{loan.phone}</span>
                            </p>
                          )}
                          {/* Loan Tenure & Payment Recency Indicators */}
                          {(() => {
                            const tenureStr = calculateTenure(loan.startDate);
                            const paymentInfo = getLastPaymentDetails(loan.repaymentHistory);
                            return (
                              <div className="flex items-center gap-1.5 flex-wrap mt-1.5">
                                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                  ⏳ {tenureStr}
                                </span>
                                <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${paymentInfo.badgeClass}`}>
                                  {paymentInfo.label}
                                </span>
                              </div>
                            );
                          })()}
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="text-sm sm:text-base font-bold font-mono text-slate-900 dark:text-white block">
                          {isPrivacyMode
                            ? '••••'
                            : formatCurrency(loan.remainingPrincipal, currency)}
                        </span>
                        <span className="text-xs text-slate-500">Principal</span>
                      </div>
                    </div>

                    {/* Monthly Interest Schedule & Recurrence Strip */}
                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-2">
                      <div className="flex items-center justify-between text-xs sm:text-sm">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-4 h-4 text-slate-500" />
                          <span className="text-slate-700 dark:text-slate-300 font-medium">
                            Interest Due: {loan.monthlyInterestDueDay}th of month
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                            +{formatCurrency(effectiveMonthlyInterest, currency)}
                          </span>
                          {loan.currentMonthInterestOverride !== undefined && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-cyan-100 text-cyan-800 dark:bg-cyan-900/40 dark:text-cyan-300">
                              Adjusted
                            </span>
                          )}
                          <span
                            className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                              hasPaidCurrentMonth
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400 border border-emerald-200'
                                : due.status === 'overdue'
                                ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-400 border border-rose-200'
                                : 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400 border border-amber-200'
                            }`}
                          >
                            {hasPaidCurrentMonth
                              ? 'Paid this month'
                              : due.status === 'overdue'
                              ? `Overdue by ${due.daysDiff}d`
                              : `Due in ${due.daysDiff}d`}
                          </span>
                        </div>
                      </div>

                      {/* Recurrence & Variable adjustment controls */}
                      <div className="flex items-center justify-between pt-1 border-t border-slate-200/60 dark:border-slate-700/40 text-xs">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-md font-semibold ${
                              loan.recurring !== false
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'
                                : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {loan.recurring !== false ? '● Recurring Monthly' : '○ Recurrence Stopped'}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateLoan(loan.id, { recurring: loan.recurring === false ? true : false })
                            }
                            className="text-slate-500 hover:text-slate-900 dark:hover:text-slate-200 underline font-medium"
                          >
                            {loan.recurring !== false ? 'Stop Recurrence' : 'Resume Monthly'}
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setAdjustInterestLoan(loan);
                            setAdjustedInterestAmount(String(effectiveMonthlyInterest));
                          }}
                          className="text-xs text-cyan-600 dark:text-cyan-400 font-semibold hover:underline"
                        >
                          Change This Month Interest
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <button
                        onClick={() => setViewHistoryLoan(loan)}
                        className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white flex items-center gap-1 font-medium transition"
                      >
                        <History className="w-4 h-4" />
                        <span>{loan.repaymentHistory.length} Repayments Logged</span>
                      </button>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => openRepaymentModal(loan)}
                          className="btn-3d btn-3d-cyan px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Log Repayment</span>
                        </button>
                        <button
                          onClick={() => openEditLoanModal(loan)}
                          className="p-2 text-slate-400 hover:text-cyan-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => onDeleteLoan(loan.id)}
                          className="p-2 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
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
        </div>
      ) : activeSubTab === 'debts' ? (
        <DebtTrackerSection
          debts={safeDebts}
          currency={currency}
          isPrivacyMode={isPrivacyMode}
          onAddDebt={onAddDebt || (() => {})}
          onUpdateDebt={onUpdateDebt || (() => {})}
          onDeleteDebt={onDeleteDebt || (() => {})}
          onLogDebtRepayment={onLogDebtRepayment || (() => {})}
          externalAddTrigger={externalAddTrigger}
        />
      ) : (
        /* Dividends Sub-tab */
        <div className="space-y-4">
          <div className="app-card rounded-3xl p-6 relative overflow-hidden">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Total Business Dividends
                </span>
                <div className="text-2xl sm:text-3xl font-extrabold font-mono text-cyan-600 dark:text-cyan-400 mt-1">
                  {isPrivacyMode ? '••••••' : formatCurrency(totalDividendsEarned, currency)}
                </div>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
                  {dividends.length} payouts logged across your equity partnerships
                </p>
              </div>
              <button
                onClick={() => {
                  setBusinessName('');
                  setInvestedCapital('');
                  setDividendAmount('');
                  setDividendPayoutDate(new Date().toISOString().split('T')[0]);
                  setDividendNotes('');
                  setDividendError('');
                  setIsDividendModalOpen(true);
                }}
                className="btn-3d btn-3d-cyan px-4 py-3 rounded-2xl text-xs sm:text-sm font-bold flex items-center gap-1.5 shrink-0"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>Log Dividend</span>
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {dividends.length === 0 ? (
              <div className="app-card p-10 rounded-3xl text-center space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-cyan-50 dark:bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 flex items-center justify-center mx-auto">
                  <TrendingUp className="w-7 h-7" />
                </div>
                <div>
                  <h4 className="text-base font-bold text-slate-900 dark:text-white">
                    No Business Dividends Yet
                  </h4>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                    Track variable profit distributions and calculate monthly yield % from your equity
                    investments.
                  </p>
                </div>
                <button
                  onClick={() => {
                    setBusinessName('');
                    setInvestedCapital('');
                    setDividendAmount('');
                    setDividendPayoutDate(new Date().toISOString().split('T')[0]);
                    setDividendNotes('');
                    setDividendError('');
                    setIsDividendModalOpen(true);
                  }}
                  className="btn-3d btn-3d-cyan px-5 py-3 rounded-2xl text-sm font-bold inline-flex items-center gap-2"
                >
                  <Plus className="w-4 h-4 stroke-[2.5]" />
                  <span>Log First Dividend</span>
                </button>
              </div>
            ) : (
              dividends.map((div) => (
                <div
                  key={div.id}
                  className="app-card p-4 sm:p-5 rounded-2xl flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-2xl bg-cyan-100 text-cyan-600 dark:bg-cyan-500/20 dark:text-cyan-400 flex items-center justify-center shrink-0">
                      <TrendingUp className="w-6 h-6" />
                    </div>
                    <div className="truncate">
                      <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                        {div.businessName}
                      </h4>
                      <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 flex items-center gap-2 mt-0.5">
                        <span>{formatFriendlyDate(div.payoutDate)}</span>
                        {div.yieldPercent && (
                          <>
                            <span>·</span>
                            <span className="text-cyan-600 dark:text-cyan-400 font-mono font-semibold">
                              Yield: {div.yieldPercent}%
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-sm sm:text-base font-mono font-bold text-cyan-600 dark:text-cyan-400">
                      +{isPrivacyMode ? '••••' : formatCurrency(div.dividendAmount, currency)}
                    </span>
                    <button
                      onClick={() => onDeleteDividend(div.id)}
                      className="p-2 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Repayment History View Modal */}
      {viewHistoryLoan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 dark:bg-black/80 backdrop-blur-md p-4">
          <div className="w-full max-w-md app-card rounded-3xl p-6 shadow-2xl flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Repayment Audit: {viewHistoryLoan.borrowerName}
                </h3>
                <p className="text-xs text-slate-500">
                  Principal: {formatCurrency(viewHistoryLoan.principalAmount, currency)} · Remaining: {formatCurrency(viewHistoryLoan.remainingPrincipal, currency)}
                </p>
              </div>
              <button
                onClick={() => setViewHistoryLoan(null)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Loan Tenure & Repayment Summary Card */}
            {(() => {
              const tenureStr = calculateTenure(viewHistoryLoan.startDate);
              const paymentInfo = getLastPaymentDetails(viewHistoryLoan.repaymentHistory);
              const totalInterestReceived = viewHistoryLoan.repaymentHistory
                .filter((r) => r.type === 'interest')
                .reduce((s, r) => s + r.amount, 0);
              const totalPrincipalReturned = viewHistoryLoan.repaymentHistory
                .filter((r) => r.type === 'principal')
                .reduce((s, r) => s + r.amount, 0);

              return (
                <div className="my-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-2 text-xs">
                  <div className="flex items-center justify-between font-semibold">
                    <span className="text-slate-500">Loan Tenure:</span>
                    <span className="text-slate-900 dark:text-white font-mono">{tenureStr} (Since {viewHistoryLoan.startDate})</span>
                  </div>
                  <div className="flex items-center justify-between font-semibold">
                    <span className="text-slate-500">Payment Recency:</span>
                    <span className={`px-2 py-0.5 rounded ${paymentInfo.badgeClass}`}>
                      {paymentInfo.label}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200/80 dark:border-slate-700/60">
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-bold">Total Interest Earned</span>
                      <span className="text-sm font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        +{formatCurrency(totalInterestReceived, currency)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-bold">Principal Recovered</span>
                      <span className="text-sm font-mono font-bold text-violet-600 dark:text-violet-400">
                        {formatCurrency(totalPrincipalReturned, currency)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })()}

            <div className="py-2 overflow-y-auto no-scrollbar space-y-2 flex-1">
              {viewHistoryLoan.repaymentHistory.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-8">
                  No repayments recorded yet for this loan.
                </p>
              ) : (
                viewHistoryLoan.repaymentHistory.map((rep) => (
                  <div
                    key={rep.id}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 flex items-center justify-between"
                  >
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white capitalize flex items-center gap-2">
                        <span>{rep.type} Payment</span>
                        <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                          {rep.date}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">{rep.notes || 'Direct Payment'}</div>
                    </div>
                    <div className="text-sm font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      +{formatCurrency(rep.amount, currency)}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Log Repayment Modal */}
      {isRepaymentModalOpen && selectedLoanForRepayment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 dark:bg-black/80 backdrop-blur-md p-4">
          <div className="w-full max-w-sm app-card rounded-3xl p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Log Repayment: {selectedLoanForRepayment.borrowerName}
              </h3>
              <button
                onClick={() => setIsRepaymentModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRepaymentSubmit} className="pt-4 space-y-4">
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                <button
                  type="button"
                  onClick={() => setRepaymentType('interest')}
                  className={`py-2 rounded-lg text-xs font-bold transition ${
                    repaymentType === 'interest'
                      ? 'bg-white dark:bg-slate-700 text-cyan-600 dark:text-cyan-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Monthly Interest
                </button>
                <button
                  type="button"
                  onClick={() => setRepaymentType('principal')}
                  className={`py-2 rounded-lg text-xs font-bold transition ${
                    repaymentType === 'principal'
                      ? 'bg-white dark:bg-slate-700 text-violet-600 dark:text-violet-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Principal Refund
                </button>
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Amount
                </label>
                <input
                  type="number"
                  step="any"
                  value={repaymentAmount}
                  onChange={(e) => setRepaymentAmount(e.target.value)}
                  className="w-full h-12 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono text-slate-900 dark:text-white focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Payment Date
                </label>
                <input
                  type="date"
                  value={repaymentDate}
                  onChange={(e) => setRepaymentDate(e.target.value)}
                  className="w-full h-12 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono text-slate-900 dark:text-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Note (Optional)
                </label>
                <input
                  type="text"
                  value={repaymentNotes}
                  onChange={(e) => setRepaymentNotes(e.target.value)}
                  placeholder="e.g. Received via NEFT / UPI"
                  className="w-full h-12 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="btn-3d btn-3d-cyan w-full py-3.5 rounded-xl text-sm font-bold flex items-center justify-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                  <span>Confirm Repayment Log</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Loan Modal */}
      {isLoanModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 dark:bg-black/80 backdrop-blur-md p-4">
          <div className="w-full max-w-sm app-card rounded-3xl p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {editingLoan ? 'Edit Loan Record' : 'Record New Loan Given'}
              </h3>
              <button
                onClick={() => setIsLoanModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleLoanSubmit} className="pt-4 space-y-3.5">
              {loanError && (
                <div className="p-2.5 text-xs sm:text-sm text-rose-600 bg-rose-50 rounded-xl border border-rose-200">
                  {loanError}
                </div>
              )}

              <div>
                <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Borrower Name / Entity
                </label>
                <input
                  type="text"
                  value={borrowerName}
                  onChange={(e) => setBorrowerName(e.target.value)}
                  placeholder="e.g. Vikram Malhotra, Apex Traders"
                  className="w-full h-11 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Principal Amount
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={principalAmount}
                    onChange={(e) => setPrincipalAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full h-11 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono text-slate-900 dark:text-white focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Monthly Interest %
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={interestRatePercent}
                    onChange={(e) => setInterestRatePercent(e.target.value)}
                    placeholder="2.0"
                    className="w-full h-11 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono text-slate-900 dark:text-white focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Interest Due Day
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="31"
                    value={monthlyInterestDueDay}
                    onChange={(e) => setMonthlyInterestDueDay(Number(e.target.value))}
                    className="w-full h-11 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Phone (Optional)
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98..."
                    className="w-full h-11 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>
              </div>

              {/* Monthly recurrence & variable interest fields */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 space-y-2.5">
                <label className="flex items-center gap-2 cursor-pointer text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={isRecurring}
                    onChange={(e) => setIsRecurring(e.target.checked)}
                    className="w-4 h-4 rounded text-violet-600 focus:ring-violet-500"
                  />
                  <span>Recurs every month until stopped</span>
                </label>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    This Month Variable Interest Amount (Optional Override)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={currentMonthInterestOverride}
                    onChange={(e) => setCurrentMonthInterestOverride(e.target.value)}
                    placeholder="Leave blank for calculated standard interest"
                    className="w-full h-10 px-3 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-xs font-mono text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Notes / Terms
                </label>
                <textarea
                  value={loanNotes}
                  onChange={(e) => setLoanNotes(e.target.value)}
                  rows={2}
                  placeholder="e.g. Promissory note signed, bank transfer condition"
                  className="w-full p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none resize-none"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="btn-3d btn-3d-violet w-full py-3.5 rounded-xl text-sm font-bold flex items-center justify-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                  <span>{editingLoan ? 'Update Loan' : 'Record Loan'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Adjust Monthly Interest Modal */}
      {adjustInterestLoan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 dark:bg-black/80 backdrop-blur-md p-4">
          <div className="w-full max-w-sm app-card rounded-3xl p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Adjust Month Interest: {adjustInterestLoan.borrowerName}
              </h3>
              <button
                onClick={() => setAdjustInterestLoan(null)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAdjustInterestSubmit} className="pt-4 space-y-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Lending interest can vary month to month. Update the exact interest expected from{' '}
                {adjustInterestLoan.borrowerName} for this billing cycle.
              </p>

              <div>
                <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Monthly Interest Amount ({currency})
                </label>
                <input
                  type="number"
                  step="any"
                  value={adjustedInterestAmount}
                  onChange={(e) => setAdjustedInterestAmount(e.target.value)}
                  placeholder="e.g. 5000"
                  className="w-full h-12 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-base font-mono font-bold text-slate-900 dark:text-white focus:outline-none"
                  required
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onUpdateLoan(adjustInterestLoan.id, { currentMonthInterestOverride: undefined });
                    setAdjustInterestLoan(null);
                  }}
                  className="flex-1 py-3 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                >
                  Reset to Standard %
                </button>
                <button
                  type="submit"
                  className="btn-3d btn-3d-cyan flex-1 py-3 text-xs font-bold rounded-xl"
                >
                  Save Override
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Dividend Modal */}
      {isDividendModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 dark:bg-black/80 backdrop-blur-md p-4">
          <div className="w-full max-w-sm app-card rounded-3xl p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Log Business Dividend
              </h3>
              <button
                onClick={() => setIsDividendModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleDividendSubmit} className="pt-4 space-y-3.5">
              {dividendError && (
                <div className="p-2.5 text-xs sm:text-sm text-rose-600 bg-rose-50 rounded-xl border border-rose-200">
                  {dividendError}
                </div>
              )}

              <div>
                <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Business / Franchise Name
                </label>
                <input
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="e.g. The Urban Roast Cafe, Logistics Co"
                  className="w-full h-11 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Dividend Amount
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={dividendAmount}
                    onChange={(e) => setDividendAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full h-11 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono text-slate-900 dark:text-white focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Invested Capital (For Yield %)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={investedCapital}
                    onChange={(e) => setInvestedCapital(e.target.value)}
                    placeholder="e.g. 500000"
                    className="w-full h-11 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Payout Date
                </label>
                <input
                  type="date"
                  value={dividendPayoutDate}
                  onChange={(e) => setDividendPayoutDate(e.target.value)}
                  className="w-full h-11 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono text-slate-900 dark:text-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Notes (Optional)
                </label>
                <input
                  type="text"
                  value={dividendNotes}
                  onChange={(e) => setDividendNotes(e.target.value)}
                  placeholder="e.g. Q3 Profit sharing distribution"
                  className="w-full h-11 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="btn-3d btn-3d-cyan w-full py-3.5 rounded-xl text-sm font-bold flex items-center justify-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                  <span>Save Dividend Record</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
