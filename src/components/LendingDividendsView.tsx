import React, { useState } from 'react';
import {
  HandCoins,
  TrendingUp,
  Plus,
  Calendar,
  CheckCircle2,
  Clock,
  AlertTriangle,
  History,
  Phone,
  DollarSign,
  Briefcase,
  X,
  Edit2,
  Trash2,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { LoanRecord, DividendRecord, CurrencyCode, LoanRepayment } from '../types/finance';
import { formatCurrency, formatFriendlyDate, getMonthlyDueStatus } from '../utils/formatters';

interface LendingDividendsViewProps {
  loans: LoanRecord[];
  dividends: DividendRecord[];
  currency: CurrencyCode;
  isPrivacyMode: boolean;
  onAddLoan: (loan: Omit<LoanRecord, 'id' | 'repaymentHistory'>) => void;
  onUpdateLoan: (id: string, updates: Partial<LoanRecord>) => void;
  onDeleteLoan: (id: string) => void;
  onLogRepayment: (loanId: string, repayment: Omit<LoanRepayment, 'id'>) => void;
  onAddDividend: (dividend: Omit<DividendRecord, 'id'>) => void;
  onDeleteDividend: (id: string) => void;
}

export const LendingDividendsView: React.FC<LendingDividendsViewProps> = ({
  loans,
  dividends,
  currency,
  isPrivacyMode,
  onAddLoan,
  onUpdateLoan,
  onDeleteLoan,
  onLogRepayment,
  onAddDividend,
  onDeleteDividend,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'loans' | 'dividends'>('loans');

  // Modals
  const [isLoanModalOpen, setIsLoanModalOpen] = useState(false);
  const [editingLoan, setEditingLoan] = useState<LoanRecord | null>(null);
  const [isDividendModalOpen, setIsDividendModalOpen] = useState(false);
  const [isRepaymentModalOpen, setIsRepaymentModalOpen] = useState(false);
  const [selectedLoanForRepayment, setSelectedLoanForRepayment] = useState<LoanRecord | null>(null);
  const [viewHistoryLoan, setViewHistoryLoan] = useState<LoanRecord | null>(null);

  // Loan Form State
  const [borrowerName, setBorrowerName] = useState('');
  const [phone, setPhone] = useState('');
  const [principalAmount, setPrincipalAmount] = useState('');
  const [interestRatePercent, setInterestRatePercent] = useState('2');
  const [monthlyInterestDueDay, setMonthlyInterestDueDay] = useState(5);
  const [loanStartDate, setLoanStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [loanNotes, setLoanNotes] = useState('');
  const [loanError, setLoanError] = useState('');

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

  // Loan Modal Handlers
  const openNewLoanModal = () => {
    setEditingLoan(null);
    setBorrowerName('');
    setPhone('');
    setPrincipalAmount('');
    setInterestRatePercent('2');
    setMonthlyInterestDueDay(5);
    setLoanStartDate(new Date().toISOString().split('T')[0]);
    setLoanNotes('');
    setLoanError('');
    setIsLoanModalOpen(true);
  };

  const openEditLoanModal = (loan: LoanRecord) => {
    setEditingLoan(loan);
    setBorrowerName(loan.borrowerName);
    setPhone(loan.phone || '');
    setPrincipalAmount(String(loan.principalAmount));
    setInterestRatePercent(String(loan.interestRatePercent));
    setMonthlyInterestDueDay(loan.monthlyInterestDueDay);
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

    if (editingLoan) {
      onUpdateLoan(editingLoan.id, {
        borrowerName: borrowerName.trim(),
        phone: phone.trim() || undefined,
        principalAmount: principal,
        remainingPrincipal: editingLoan.remainingPrincipal || principal,
        interestRatePercent: rate,
        monthlyInterestDueDay: Number(monthlyInterestDueDay),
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
        ratePeriod: 'monthly',
        monthlyInterestDueDay: Number(monthlyInterestDueDay),
        startDate: loanStartDate,
        status: 'active',
        notes: loanNotes.trim() || undefined,
      });
    }
    setIsLoanModalOpen(false);
  };

  // Open Repayment Modal
  const openRepaymentModal = (loan: LoanRecord) => {
    setSelectedLoanForRepayment(loan);
    setRepaymentType('interest');
    // Calculate standard monthly interest
    const monthlyInterest = (loan.remainingPrincipal * loan.interestRatePercent) / 100;
    setRepaymentAmount(String(monthlyInterest));
    setRepaymentDate(new Date().toISOString().split('T')[0]);
    setRepaymentNotes(`Interest for ${new Date().toLocaleString('default', { month: 'long' })}`);
    setIsRepaymentModalOpen(true);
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
        colors: ['#06B6D4', '#10B981', '#8B5CF6'],
      });
    } catch {}

    setIsRepaymentModalOpen(false);
  };

  // Dividend Handlers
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
      confetti({ particleCount: 45, spread: 55, colors: ['#06B6D4', '#10B981'] });
    } catch {}

    setIsDividendModalOpen(false);
  };

  // Summaries
  const totalPrincipalOut = loans.reduce((sum, l) => sum + l.remainingPrincipal, 0);
  const totalMonthlyInterestExpected = loans.reduce((sum, l) => {
    if (l.status !== 'active') return sum;
    return sum + (l.remainingPrincipal * l.interestRatePercent) / 100;
  }, 0);

  const totalDividendsEarned = dividends.reduce((sum, d) => sum + d.dividendAmount, 0);

  return (
    <div className="space-y-4 pb-24 animate-fadeIn">
      {/* Sub-tab Switcher */}
      <div className="grid grid-cols-2 gap-2 p-1 bg-slate-900/90 rounded-2xl border border-white/[0.06]">
        <button
          onClick={() => setActiveSubTab('loans')}
          className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
            activeSubTab === 'loans'
              ? 'btn-3d btn-3d-violet text-white'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <HandCoins className="w-4 h-4" />
          <span>Peer Lending & Interest ({loans.length})</span>
        </button>
        <button
          onClick={() => setActiveSubTab('dividends')}
          className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
            activeSubTab === 'dividends'
              ? 'btn-3d btn-3d-cyan text-slate-950 font-black'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <TrendingUp className="w-4 h-4" />
          <span>Business Dividends ({dividends.length})</span>
        </button>
      </div>

      {activeSubTab === 'loans' ? (
        <div className="space-y-4">
          {/* Lending Overview Card */}
          <div className="obsidian-card rounded-3xl p-5 border border-white/[0.08] relative overflow-hidden">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Total Principal Lent
                </span>
                <div className="text-2xl sm:text-3xl font-extrabold font-mono text-white mt-1">
                  {isPrivacyMode ? '••••••' : formatCurrency(totalPrincipalOut, currency)}
                </div>
                <div className="text-[11px] text-violet-400 font-semibold mt-1 flex items-center gap-1">
                  <span>Expected Monthly Interest:</span>
                  <span className="font-mono text-white">
                    {isPrivacyMode
                      ? '••••'
                      : formatCurrency(totalMonthlyInterestExpected, currency)}
                  </span>
                </div>
              </div>
              <button
                onClick={openNewLoanModal}
                className="btn-3d btn-3d-violet px-3.5 py-2.5 rounded-2xl text-xs font-bold text-white flex items-center gap-1.5 shrink-0"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>New Loan</span>
              </button>
            </div>
          </div>

          {/* Loans List */}
          <div className="space-y-3">
            {loans.map((loan) => {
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
              const monthlyInterest = (loan.remainingPrincipal * loan.interestRatePercent) / 100;

              return (
                <div
                  key={loan.id}
                  className="obsidian-card p-4 rounded-2xl border border-white/[0.06] hover:border-violet-500/30 transition space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-violet-500/20 text-violet-400 flex items-center justify-center shrink-0">
                        <HandCoins className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-white flex items-center gap-2">
                          <span>{loan.borrowerName}</span>
                          <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-violet-500/10 text-violet-300 border border-violet-500/20">
                            {loan.interestRatePercent}% / mo
                          </span>
                        </h4>
                        {loan.phone && (
                          <p className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                            <Phone className="w-3 h-3 text-slate-400" />
                            <span>{loan.phone}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="text-xs font-bold font-mono text-white block">
                        {isPrivacyMode
                          ? '••••'
                          : formatCurrency(loan.remainingPrincipal, currency)}
                      </span>
                      <span className="text-[10px] text-slate-400">Principal</span>
                    </div>
                  </div>

                  {/* Monthly Interest Schedule Strip */}
                  <div className="p-2.5 rounded-xl bg-slate-900/60 border border-white/[0.04] flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span className="text-[11px] text-slate-300">
                        Interest Due: {loan.monthlyInterestDueDay}th of month
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-emerald-400">
                        +{formatCurrency(monthlyInterest, currency)}
                      </span>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                          hasPaidCurrentMonth
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : due.status === 'overdue'
                            ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                            : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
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

                  {/* Action Buttons */}
                  <div className="flex items-center justify-between pt-1">
                    <button
                      onClick={() => setViewHistoryLoan(loan)}
                      className="text-[11px] text-slate-400 hover:text-white flex items-center gap-1 transition"
                    >
                      <History className="w-3.5 h-3.5" />
                      <span>{loan.repaymentHistory.length} Repayments Logged</span>
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => openRepaymentModal(loan)}
                        className="btn-3d btn-3d-cyan px-3 py-1.5 rounded-xl text-xs font-bold text-slate-950 flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Log Repayment</span>
                      </button>
                      <button
                        onClick={() => openEditLoanModal(loan)}
                        className="p-1.5 text-slate-400 hover:text-cyan-400 rounded-lg hover:bg-white/[0.05]"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onDeleteLoan(loan.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-400 rounded-lg hover:bg-white/[0.05]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Dividends Sub-tab */
        <div className="space-y-4">
          <div className="obsidian-card rounded-3xl p-5 border border-white/[0.08] relative overflow-hidden">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Total Business Dividends
                </span>
                <div className="text-2xl sm:text-3xl font-extrabold font-mono text-cyan-400 mt-1">
                  {isPrivacyMode ? '••••••' : formatCurrency(totalDividendsEarned, currency)}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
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
                className="btn-3d btn-3d-cyan px-3.5 py-2.5 rounded-2xl text-xs font-bold text-slate-950 flex items-center gap-1.5 shrink-0"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>Log Dividend</span>
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            {dividends.map((div) => (
              <div
                key={div.id}
                className="obsidian-card p-4 rounded-2xl border border-white/[0.06] flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center shrink-0">
                    <TrendingUp className="w-5 h-5" />
                  </div>
                  <div className="truncate">
                    <h4 className="text-xs font-bold text-white truncate">{div.businessName}</h4>
                    <div className="text-[11px] text-slate-400 flex items-center gap-2 mt-0.5">
                      <span>{formatFriendlyDate(div.payoutDate)}</span>
                      {div.yieldPercent && (
                        <>
                          <span>·</span>
                          <span className="text-cyan-400 font-mono font-medium">
                            Yield: {div.yieldPercent}%
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs font-mono font-bold text-cyan-400">
                    +{isPrivacyMode ? '••••' : formatCurrency(div.dividendAmount, currency)}
                  </span>
                  <button
                    onClick={() => onDeleteDividend(div.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-400 rounded-lg hover:bg-white/[0.05]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Repayment History View Modal */}
      {viewHistoryLoan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
          <div className="w-full max-w-md obsidian-card rounded-3xl p-5 border border-slate-700 shadow-2xl flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
              <div>
                <h3 className="text-sm font-bold text-white">
                  Repayment Audit: {viewHistoryLoan.borrowerName}
                </h3>
                <p className="text-[11px] text-slate-400">
                  Principal: {formatCurrency(viewHistoryLoan.principalAmount, currency)}
                </p>
              </div>
              <button
                onClick={() => setViewHistoryLoan(null)}
                className="w-7 h-7 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="py-3 overflow-y-auto no-scrollbar space-y-2 flex-1">
              {viewHistoryLoan.repaymentHistory.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6">
                  No repayments recorded yet for this loan.
                </p>
              ) : (
                viewHistoryLoan.repaymentHistory.map((rep) => (
                  <div
                    key={rep.id}
                    className="p-3 rounded-xl bg-slate-900/60 border border-white/[0.04] flex items-center justify-between"
                  >
                    <div>
                      <div className="text-xs font-semibold text-white capitalize">
                        {rep.type} Payment
                      </div>
                      <div className="text-[10px] text-slate-400">{rep.date} · {rep.notes || 'No note'}</div>
                    </div>
                    <div className="text-xs font-mono font-bold text-emerald-400">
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
          <div className="w-full max-w-sm obsidian-card rounded-3xl p-5 border border-slate-700 shadow-2xl animate-slideUp">
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
              <h3 className="text-sm font-bold text-white">
                Log Repayment: {selectedLoanForRepayment.borrowerName}
              </h3>
              <button
                onClick={() => setIsRepaymentModalOpen(false)}
                className="w-7 h-7 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRepaymentSubmit} className="pt-4 space-y-3.5">
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-900 rounded-xl border border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setRepaymentType('interest')}
                  className={`py-1.5 rounded-lg text-xs font-semibold transition ${
                    repaymentType === 'interest'
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Monthly Interest
                </button>
                <button
                  type="button"
                  onClick={() => setRepaymentType('principal')}
                  className={`py-1.5 rounded-lg text-xs font-semibold transition ${
                    repaymentType === 'principal'
                      ? 'bg-violet-500/20 text-violet-300 border border-violet-500/30'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Principal Refund
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Amount</label>
                <input
                  type="number"
                  step="any"
                  value={repaymentAmount}
                  onChange={(e) => setRepaymentAmount(e.target.value)}
                  className="w-full h-11 px-3 bg-slate-900/80 border border-white/[0.09] rounded-xl text-xs font-mono text-white focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Payment Date</label>
                <input
                  type="date"
                  value={repaymentDate}
                  onChange={(e) => setRepaymentDate(e.target.value)}
                  className="w-full h-11 px-3 bg-slate-900/80 border border-white/[0.09] rounded-xl text-xs font-mono text-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Note (Optional)</label>
                <input
                  type="text"
                  value={repaymentNotes}
                  onChange={(e) => setRepaymentNotes(e.target.value)}
                  placeholder="e.g. Received via Bank Transfer"
                  className="w-full h-11 px-3 bg-slate-900/80 border border-white/[0.09] rounded-xl text-xs text-white focus:outline-none"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="btn-3d btn-3d-cyan w-full py-3 rounded-xl text-xs font-bold text-slate-950 flex items-center justify-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                  <span>Confirm Payment Log</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Loan Modal */}
      {isLoanModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
          <div className="w-full max-w-sm obsidian-card rounded-3xl p-5 border border-slate-700 shadow-2xl animate-slideUp">
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
              <h3 className="text-sm font-bold text-white">
                {editingLoan ? 'Edit Loan Record' : 'Record New Loan Given'}
              </h3>
              <button
                onClick={() => setIsLoanModalOpen(false)}
                className="w-7 h-7 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleLoanSubmit} className="pt-3 space-y-3">
              {loanError && (
                <div className="p-2 text-xs text-rose-400 bg-rose-500/10 rounded-lg border border-rose-500/20">
                  {loanError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">
                  Borrower Name / Entity
                </label>
                <input
                  type="text"
                  value={borrowerName}
                  onChange={(e) => setBorrowerName(e.target.value)}
                  placeholder="e.g. Vikram Malhotra, Apex Traders"
                  className="w-full h-10 px-3 bg-slate-900/80 border border-white/[0.09] rounded-xl text-xs text-white focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">
                    Principal Amount
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={principalAmount}
                    onChange={(e) => setPrincipalAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full h-10 px-3 bg-slate-900/80 border border-white/[0.09] rounded-xl text-xs font-mono text-white focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">
                    Monthly Interest %
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={interestRatePercent}
                    onChange={(e) => setInterestRatePercent(e.target.value)}
                    placeholder="2.0"
                    className="w-full h-10 px-3 bg-slate-900/80 border border-white/[0.09] rounded-xl text-xs font-mono text-white focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">
                    Interest Due Day (1-31)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="31"
                    value={monthlyInterestDueDay}
                    onChange={(e) => setMonthlyInterestDueDay(Number(e.target.value))}
                    className="w-full h-10 px-3 bg-slate-900/80 border border-white/[0.09] rounded-xl text-xs font-mono text-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">
                    Contact Phone (Optional)
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98..."
                    className="w-full h-10 px-3 bg-slate-900/80 border border-white/[0.09] rounded-xl text-xs text-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Notes / Terms</label>
                <textarea
                  value={loanNotes}
                  onChange={(e) => setLoanNotes(e.target.value)}
                  rows={2}
                  placeholder="e.g. Promissory note, collateral, or repayment condition"
                  className="w-full p-2.5 bg-slate-900/80 border border-white/[0.09] rounded-xl text-xs text-white focus:outline-none resize-none"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="btn-3d btn-3d-violet w-full py-3 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                  <span>{editingLoan ? 'Update Loan' : 'Record Loan'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Dividend Modal */}
      {isDividendModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
          <div className="w-full max-w-sm obsidian-card rounded-3xl p-5 border border-slate-700 shadow-2xl animate-slideUp">
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
              <h3 className="text-sm font-bold text-white">Log Business Dividend Payout</h3>
              <button
                onClick={() => setIsDividendModalOpen(false)}
                className="w-7 h-7 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleDividendSubmit} className="pt-3 space-y-3">
              {dividendError && (
                <div className="p-2 text-xs text-rose-400 bg-rose-500/10 rounded-lg border border-rose-500/20">
                  {dividendError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">
                  Business / Franchise / Co. Name
                </label>
                <input
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="e.g. The Urban Roast Cafe, FleetGo"
                  className="w-full h-10 px-3 bg-slate-900/80 border border-white/[0.09] rounded-xl text-xs text-white focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">
                    Dividend Amount
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={dividendAmount}
                    onChange={(e) => setDividendAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full h-10 px-3 bg-slate-900/80 border border-white/[0.09] rounded-xl text-xs font-mono text-white focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">
                    Invested Capital (For Yield %)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={investedCapital}
                    onChange={(e) => setInvestedCapital(e.target.value)}
                    placeholder="e.g. 500000"
                    className="w-full h-10 px-3 bg-slate-900/80 border border-white/[0.09] rounded-xl text-xs font-mono text-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Payout Date</label>
                <input
                  type="date"
                  value={dividendPayoutDate}
                  onChange={(e) => setDividendPayoutDate(e.target.value)}
                  className="w-full h-10 px-3 bg-slate-900/80 border border-white/[0.09] rounded-xl text-xs font-mono text-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Notes (Optional)</label>
                <input
                  type="text"
                  value={dividendNotes}
                  onChange={(e) => setDividendNotes(e.target.value)}
                  placeholder="e.g. Q3 Profit sharing distribution"
                  className="w-full h-10 px-3 bg-slate-900/80 border border-white/[0.09] rounded-xl text-xs text-white focus:outline-none"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="btn-3d btn-3d-cyan w-full py-3 rounded-xl text-xs font-bold text-slate-950 flex items-center justify-center gap-1.5"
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
