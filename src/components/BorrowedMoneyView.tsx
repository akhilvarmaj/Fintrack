import React, { useState, useMemo } from 'react';
import {
  Landmark,
  Handshake,
  Plus,
  CheckCircle2,
  Trash2,
  History,
  Info,
  Home,
  Car,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { DebtRecord, DebtRepayment, CurrencyCode } from '../types/finance';
import { formatCurrency } from '../utils/formatters';
import { getTodayIST, formatFriendlyDate } from '../utils/dates';
import { calculateDebtMetrics } from '../utils/financeEngine';
import { Button, ConfirmDialog, EmptyState, ModalSheet, SurfaceCard } from './ui/Primitives';
import {
  NumericStepper,
  RadialDial,
  SegmentedTabs,
  TactileSlider,
  TactileSwitch,
} from './ui/InteractiveControls';

interface BorrowedMoneyViewProps {
  debts: DebtRecord[];
  currency: CurrencyCode;
  notation: 'indian' | 'standard';
  isPrivacyMode: boolean;
  onAddDebt: (debt: Omit<DebtRecord, 'id' | 'repaymentHistory'>, recordCashInflow: boolean) => void;
  onLogDebtRepayment: (debtId: string, repayment: Omit<DebtRepayment, 'id'>) => void;
  onDeleteDebt: (id: string) => void;
  onNavigateLending?: () => void;
  totalLentOutstanding?: number;
}

function getLoanIcon(lenderName: string) {
  const low = lenderName.toLowerCase();
  if (low.includes('home') || low.includes('house') || low.includes('mortgage')) {
    return <Home className="w-4.5 h-4.5" />;
  }
  if (low.includes('car') || low.includes('auto') || low.includes('bike')) {
    return <Car className="w-4.5 h-4.5" />;
  }
  return <Landmark className="w-4.5 h-4.5" />;
}

export const BorrowedMoneyView: React.FC<BorrowedMoneyViewProps> = ({
  debts,
  currency,
  notation,
  isPrivacyMode,
  onAddDebt,
  onLogDebtRepayment,
  onDeleteDebt,
  onNavigateLending,
  totalLentOutstanding = 0,
}) => {
  const todayIST = getTodayIST();
  const summary = useMemo(() => calculateDebtMetrics(debts), [debts]);

  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'cleared'>('all');
  const [showSimulator, setShowSimulator] = useState(false);
  const [simPayment, setSimPayment] = useState(0);

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [repayDebt, setRepayDebt] = useState<DebtRecord | null>(null);
  const [historyDebt, setHistoryDebt] = useState<DebtRecord | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<DebtRecord | null>(null);

  const [lenderName, setLenderName] = useState('');
  const [borrowedAmount, setBorrowedAmount] = useState('');
  const [interestRatePercent, setInterestRatePercent] = useState('0');
  const [borrowedDate, setBorrowedDate] = useState(todayIST);
  const [monthlyDueDay, setMonthlyDueDay] = useState('5');
  const [recordCashInflow, setRecordCashInflow] = useState(true);
  const [debtNotes, setDebtNotes] = useState('');

  const [repayType, setRepayType] = useState<'principal' | 'interest' | 'combined'>('principal');
  const [prinAmt, setPrinAmt] = useState('');
  const [intAmt, setIntAmt] = useState('');
  const [repayDate, setRepayDate] = useState(todayIST);
  const [repayNotes, setRepayNotes] = useState('');
  const [repayError, setRepayError] = useState('');

  const fmt = (val: number) =>
    isPrivacyMode ? '••••••' : formatCurrency(val, currency, { notation });

  const filteredDebts = useMemo(() => {
    return debts.filter((d) => {
      if (statusFilter === 'active') return d.status !== 'cleared' && d.remainingPrincipal > 0;
      if (statusFilter === 'cleared') return d.status === 'cleared' || d.remainingPrincipal === 0;
      return true;
    });
  }, [debts, statusFilter]);

  const payoffPct =
    summary.totalBorrowed > 0
      ? Math.round((summary.totalPrincipalRepaid / summary.totalBorrowed) * 100)
      : 0;

  const clampedSim = Math.min(summary.totalOutstandingLiability, Math.max(0, simPayment));
  const simRemaining = Math.max(0, summary.totalOutstandingLiability - clampedSim);
  const simPayoffPct =
    summary.totalBorrowed > 0
      ? Math.round(((summary.totalPrincipalRepaid + clampedSim) / summary.totalBorrowed) * 100)
      : 0;
  const simStep = Math.max(500, Math.round((summary.totalOutstandingLiability || 10000) / 30));

  const openAddModal = () => {
    setLenderName('');
    setBorrowedAmount('');
    setInterestRatePercent('0');
    setBorrowedDate(todayIST);
    setMonthlyDueDay('5');
    setRecordCashInflow(true);
    setDebtNotes('');
    setIsAddOpen(true);
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(borrowedAmount);
    const rate = parseFloat(interestRatePercent || '0');
    if (!lenderName.trim() || !Number.isFinite(amt) || amt <= 0) return;

    onAddDebt(
      {
        lenderName: lenderName.trim(),
        borrowedAmount: amt,
        remainingPrincipal: amt,
        interestRatePercent: Number.isFinite(rate) ? Math.max(0, rate) : 0,
        monthlyDueDay: parseInt(monthlyDueDay, 10) || undefined,
        borrowedDate,
        status: 'active',
        notes: debtNotes.trim() || undefined,
      },
      recordCashInflow
    );
    setIsAddOpen(false);
  };

  const handleRepaySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!repayDebt) return;

    const p = repayType === 'principal' || repayType === 'combined' ? parseFloat(prinAmt || '0') : 0;
    const i = repayType === 'interest' || repayType === 'combined' ? parseFloat(intAmt || '0') : 0;
    if (!Number.isFinite(p) || p < 0 || !Number.isFinite(i) || i < 0 || p + i <= 0) {
      setRepayError('Enter valid repayment amounts.');
      return;
    }
    if (p > repayDebt.remainingPrincipal) {
      setRepayError('Principal payment cannot exceed remaining liability.');
      return;
    }

    onLogDebtRepayment(repayDebt.id, {
      date: repayDate,
      amount: Math.round((p + i) * 100) / 100,
      type: repayType,
      principalComponent: p,
      interestComponent: i,
      notes: repayNotes.trim() || undefined,
    });
    setRepayDebt(null);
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
            Principal repayments reduce cash and liability without double-counting expenses
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          aria-label="Take a Loan"
          className="ft-btn ft-btn-primary w-10 h-10 rounded-full flex items-center justify-center shrink-0"
        >
          <Plus className="w-5 h-5 stroke-[2.25]" />
        </button>
      </div>

      {/* Two-Tab Switcher: My Loans | I've Lent */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          className="ft-btn h-11 rounded-2xl bg-[#0B1F3B] dark:bg-[#C9A24E] text-white dark:text-[#0B1F3B] border border-[#0B1F3B] dark:border-[#C9A24E] text-xs sm:text-sm font-bold shadow-[0_3px_10px_rgba(11,31,59,0.24)]"
        >
          My Loans
        </button>
        <button
          type="button"
          onClick={() => onNavigateLending?.()}
          className="ft-btn ft-brutal-press h-11 rounded-2xl bg-[#FFFFFF] dark:bg-[#111B2E] border border-[#0B1F3B]/14 dark:border-white/12 text-xs sm:text-sm font-semibold text-[#111827] dark:text-[#F8FAFC] hover:border-[#0B1F3B]/35"
        >
          I&apos;ve Lent
        </button>
      </div>

      {/* Dual Summary Cards: Total Borrowed & Total Lent */}
      <div className="grid grid-cols-2 gap-3">
        <div className="ft-card rounded-2xl p-4 text-left space-y-1.5 ring-1 ring-[#C9A24E]/45">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#4B5563] dark:text-[#CBD5E1]">
            <div className="w-7 h-7 rounded-lg bg-[#C9A24E]/18 flex items-center justify-center text-[#0B1F3B] dark:text-[#D4AF5A]">
              <Landmark className="w-3.5 h-3.5" />
            </div>
            <span>Total Borrowed</span>
          </div>
          <div className="text-lg sm:text-xl font-extrabold font-mono-numbers text-[#111827] dark:text-[#F8FAFC]">
            {fmt(summary.totalOutstandingLiability)}
          </div>
          <div className="text-xs text-[#6B7280] dark:text-[#94A3B8]">
            Outstanding
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigateLending?.()}
          className="ft-card ft-brutal-press rounded-2xl p-4 text-left space-y-1.5"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-[#4B5563] dark:text-[#CBD5E1]">
            <div className="w-7 h-7 rounded-lg ft-well flex items-center justify-center text-[#0B1F3B] dark:text-[#C9A24E]">
              <Handshake className="w-3.5 h-3.5" />
            </div>
            <span>Total Lent</span>
          </div>
          <div className="text-lg sm:text-xl font-extrabold font-mono-numbers text-[#111827] dark:text-[#F8FAFC]">
            {fmt(totalLentOutstanding)}
          </div>
          <div className="text-xs text-[#6B7280] dark:text-[#94A3B8]">
            Outstanding
          </div>
        </button>
      </div>

      {/* Payoff Metrics & Collapsible Simulator */}
      <SurfaceCard className="p-4 sm:p-5 space-y-3.5">
        <div className="grid grid-cols-3 gap-3 text-xs">
          <div>
            <div className="font-semibold text-[#6B7280] dark:text-[#94A3B8]">Total Borrowed</div>
            <div className="text-sm sm:text-base font-bold font-mono-numbers text-[#111827] dark:text-[#F8FAFC] mt-0.5">
              {fmt(summary.totalBorrowed)}
            </div>
          </div>
          <div>
            <div className="font-semibold text-[#6B7280] dark:text-[#94A3B8]">Principal Repaid</div>
            <div className="text-sm sm:text-base font-bold font-mono-numbers text-[#16A34A] dark:text-[#4ADE80] mt-0.5">
              {fmt(summary.totalPrincipalRepaid)}
            </div>
          </div>
          <div>
            <div className="font-semibold text-[#6B7280] dark:text-[#94A3B8]">Interest Paid</div>
            <div className="text-sm sm:text-base font-bold font-mono-numbers text-[#111827] dark:text-[#F8FAFC] mt-0.5">
              {fmt(summary.totalInterestPaid)}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2.5 border-t border-[#0B1F3B]/10 dark:border-white/10">
          <div className="text-xs font-semibold text-[#4B5563] dark:text-[#CBD5E1]">
            Payoff Progress:{' '}
            <span className="font-mono-numbers font-bold text-[#111827] dark:text-[#F8FAFC]">
              {payoffPct}% repaid
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowSimulator((s) => !s)}
            className="ft-btn text-xs font-semibold text-[#0B1F3B] dark:text-[#D4AF5A] inline-flex items-center gap-1 hover:underline"
          >
            <span>{showSimulator ? 'Hide Simulator' : 'Paydown Simulator'}</span>
            {showSimulator ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        {showSimulator && (
          <div className="ft-well rounded-2xl p-4 flex flex-col sm:flex-row items-center gap-4">
            <RadialDial
              value={simPayoffPct}
              min={0}
              max={100}
              size={112}
              strokeWidth={10}
              label="Cleared"
              displayValue={`${simPayoffPct}%`}
              sublabel={clampedSim > 0 ? `Rem: ${fmt(simRemaining)}` : fmt(summary.totalPrincipalRepaid)}
              accentColor="#C9A24E"
            />
            <div className="flex-1 w-full">
              <TactileSlider
                label="Debt Paydown Simulator"
                helperText={
                  summary.totalOutstandingLiability > 0
                    ? `Remaining after paydown: ${fmt(simRemaining)}`
                    : 'All liabilities cleared'
                }
                value={clampedSim}
                min={0}
                max={Math.max(1000, summary.totalOutstandingLiability)}
                step={simStep}
                onChange={(v) =>
                  setSimPayment(summary.totalOutstandingLiability > 0 ? v : 0)
                }
                formatValue={(v) => fmt(v)}
                accentColor="#C9A24E"
                presets={
                  summary.totalOutstandingLiability > 0
                    ? [
                        { label: 'Reset', value: 0 },
                        { label: '25%', value: Math.round(summary.totalOutstandingLiability * 0.25) },
                        { label: '50%', value: Math.round(summary.totalOutstandingLiability * 0.5) },
                        { label: 'Pay All', value: summary.totalOutstandingLiability },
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
          Active Loans ({filteredDebts.length})
        </h3>
        {debts.length > 0 && (
          <div className="overflow-x-auto no-scrollbar">
            <SegmentedTabs
              size="sm"
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: 'all', label: 'All', badge: debts.length },
                {
                  value: 'active',
                  label: 'Active',
                  badge: debts.filter((d) => d.status !== 'cleared' && d.remainingPrincipal > 0).length,
                },
                {
                  value: 'cleared',
                  label: 'Cleared',
                  badge: debts.filter((d) => d.status === 'cleared' || d.remainingPrincipal === 0).length,
                },
              ]}
            />
          </div>
        )}
      </div>

      {filteredDebts.length === 0 ? (
        <EmptyState
          icon={<Landmark className="w-6 h-6" />}
          title={debts.length === 0 ? 'No borrowed liabilities' : 'No matching liabilities'}
          description="Track money borrowed, principal repayments, and interest separate from lending."
          actionLabel={debts.length === 0 ? 'Record Borrowed Money' : undefined}
          onAction={debts.length === 0 ? openAddModal : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {filteredDebts.map((debt) => {
            const repaidForDebt = Math.max(0, debt.borrowedAmount - debt.remainingPrincipal);
            const debtPct =
              debt.borrowedAmount > 0 ? Math.round((repaidForDebt / debt.borrowedAmount) * 100) : 0;

            return (
              <SurfaceCard key={debt.id} className="p-4 sm:p-5 flex flex-col justify-between gap-3.5">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl ft-well flex items-center justify-center text-[#0B1F3B] dark:text-[#D4AF5A] shrink-0">
                        {getLoanIcon(debt.lenderName)}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-base font-display font-bold text-[#111827] dark:text-[#F8FAFC] truncate">
                          {debt.lenderName}
                        </h3>
                        <div className="text-xs text-[#4B5563] dark:text-[#CBD5E1] flex flex-wrap items-center gap-1.5 mt-0.5">
                          <span>Outstanding: {fmt(debt.remainingPrincipal)}</span>
                          {debt.interestRatePercent > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-numbers font-semibold">{debt.interestRatePercent}% / mo</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-base sm:text-lg font-extrabold font-mono-numbers text-[#111827] dark:text-[#F8FAFC]">
                        {fmt(debt.borrowedAmount)}
                      </div>
                      <div className="text-xs font-mono-numbers font-bold text-[#C9A24E] dark:text-[#D4AF5A]">
                        {debtPct}%
                      </div>
                    </div>
                  </div>

                  {/* Champagne Gold Progress Track matching Screen 4 */}
                  <div className="w-full h-2.5 rounded-full ft-well overflow-hidden p-0.5">
                    <div
                      className="h-full rounded-full bg-[#C9A24E] transition-all duration-300"
                      style={{ width: `${Math.max(debtPct > 0 ? 4 : 0, debtPct)}%` }}
                    />
                  </div>

                  <div className="text-xs text-[#4B5563] dark:text-[#CBD5E1] flex flex-wrap items-center gap-1.5">
                    <span>Borrowed {formatFriendlyDate(debt.borrowedDate, todayIST)}</span>
                    {debt.dueDate && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Next: {formatFriendlyDate(debt.dueDate, todayIST)}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        debt.status === 'cleared'
                          ? 'text-[#16A34A] dark:text-[#4ADE80] font-bold'
                          : 'text-[#111827] dark:text-[#F8FAFC] font-semibold'
                      }
                    >
                      {debt.status === 'cleared' ? 'Cleared' : 'Active'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[#0B1F3B]/10 dark:border-white/10">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setHistoryDebt(debt)}
                  >
                    <History className="w-3.5 h-3.5" />
                    <span>{debt.repaymentHistory.length} Repayment(s)</span>
                  </Button>

                  <div className="flex items-center gap-2">
                    {debt.status !== 'cleared' && debt.remainingPrincipal > 0 && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => {
                          setRepayDebt(debt);
                          setRepayType('principal');
                          setPrinAmt('');
                          setIntAmt('');
                          setRepayDate(todayIST);
                          setRepayNotes('');
                          setRepayError('');
                        }}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Repay</span>
                      </Button>
                    )}
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(debt)}
                      className="ft-btn ft-brutal-press min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] rounded-xl bg-[#EDF1F7] dark:bg-[#16233B] border border-[#0B1F3B]/14 dark:border-white/12 text-[#DC2626] dark:text-[#FB7185] hover:bg-[#FEE2E2] dark:hover:bg-[#DC2626]/20 flex items-center justify-center"
                      aria-label={`Delete ${debt.lenderName}`}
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

      {/* Prominent Champagne Gold CTA matching Screen 4 */}
      <Button
        variant="gold"
        size="lg"
        onClick={openAddModal}
        className="w-full font-bold"
      >
        <Plus className="w-4 h-4 stroke-[2.5]" />
        <span>Add Loan or Lending</span>
      </Button>

      {/* Add Borrowed Money Modal */}
      <ModalSheet
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        title="Loan — Take a Loan"
        subtitle="Increases liability without inflating earned income"
      >
        <form onSubmit={handleAddSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
              Lender / Bank / Person
            </label>
            <input
              type="text"
              value={lenderName}
              onChange={(e) => setLenderName(e.target.value)}
              placeholder="e.g. HDFC Personal Loan, Friend"
              className="ft-input w-full h-10 px-3 rounded-xl text-sm"
              required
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
                value={borrowedAmount}
                onChange={(e) => setBorrowedAmount(e.target.value)}
                placeholder="0.00"
                className="ft-input w-full h-10 px-3 rounded-xl text-sm font-mono-numbers"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
                Monthly Interest %
              </label>
              <input
                type="number"
                step="any"
                value={interestRatePercent}
                onChange={(e) => setInterestRatePercent(e.target.value)}
                className="ft-input w-full h-10 px-3 rounded-xl text-sm font-mono-numbers"
              />
            </div>
          </div>

          <TactileSlider
            label="Interest Rate Slider"
            value={Math.min(5, Math.max(0, parseFloat(interestRatePercent || '0') || 0))}
            min={0}
            max={5}
            step={0.25}
            onChange={(v) => setInterestRatePercent(String(v))}
            formatValue={(v) => `${v}% / mo`}
            accentColor="#C9A24E"
            presets={[
              { label: '0% (Interest-free)', value: 0 },
              { label: '1%', value: 1 },
              { label: '2%', value: 2 },
            ]}
          />

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
                Disbursement Date
              </label>
              <input
                type="date"
                value={borrowedDate}
                onChange={(e) => setBorrowedDate(e.target.value)}
                className="ft-input w-full h-10 px-3 rounded-xl text-sm font-mono-numbers"
              />
            </div>
            <NumericStepper
              label="Monthly Due Day"
              value={Math.min(31, Math.max(1, parseInt(monthlyDueDay, 10) || 1))}
              min={1}
              max={31}
              suffix="th"
              onChange={(v) => setMonthlyDueDay(String(v))}
            />
          </div>

          <div className="ft-well rounded-xl p-3.5">
            <TactileSwitch
              checked={recordCashInflow}
              onChange={setRecordCashInflow}
              label="Add borrowed amount to Available Cash now"
            />
          </div>

          <div className="rounded-xl p-3 bg-[#DCFCE7] dark:bg-[#16A34A]/20 border border-[#16A34A]/35 flex items-start gap-2.5 text-xs font-medium text-[#15803D] dark:text-[#4ADE80]">
            <Info className="w-4 h-4 mt-0.5 shrink-0" />
            <span>
              Interest starts from {formatFriendlyDate(borrowedDate || todayIST)} and repayments track monthly.
            </span>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
              Notes (Optional)
            </label>
            <input
              type="text"
              value={debtNotes}
              onChange={(e) => setDebtNotes(e.target.value)}
              placeholder="Repayment schedule or notes"
              className="ft-input w-full h-10 px-3 rounded-xl text-sm"
            />
          </div>

          <Button type="submit" variant="gold" size="lg" className="w-full font-bold">
            Save Loan
          </Button>
        </form>
      </ModalSheet>

      {/* Debt Repayment Modal */}
      <ModalSheet
        isOpen={!!repayDebt}
        onClose={() => setRepayDebt(null)}
        title={`Repay ${repayDebt?.lenderName || ''}`}
        subtitle={repayDebt ? `Remaining: ${fmt(repayDebt.remainingPrincipal)}` : undefined}
        maxWidthClass="max-w-md"
      >
        {repayDebt && (
          <form onSubmit={handleRepaySubmit} className="space-y-4">
            {repayError && (
              <div className="p-3 rounded-xl bg-[#FEE2E2] dark:bg-[#DC2626]/15 text-[#DC2626] dark:text-[#FB7185] border border-[#DC2626] text-xs font-semibold">
                {repayError}
              </div>
            )}

            <SegmentedTabs
              fullWidth
              value={repayType}
              onChange={setRepayType}
              options={[
                { value: 'principal', label: 'Principal' },
                { value: 'interest', label: 'Interest' },
                { value: 'combined', label: 'Combined' },
              ]}
            />

            {(repayType === 'principal' || repayType === 'combined') && (
              <div className="space-y-2.5">
                <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1]">
                  Principal Repaid (Reduces cash &amp; liability)
                </label>
                <input
                  type="number"
                  step="any"
                  max={repayDebt.remainingPrincipal}
                  value={prinAmt}
                  onChange={(e) => setPrinAmt(e.target.value)}
                  className="ft-input w-full h-10 px-3 rounded-xl text-sm font-mono-numbers"
                  required={repayType === 'principal'}
                />
                {repayDebt.remainingPrincipal > 0 && (
                  <TactileSlider
                    label="Repayment Slider"
                    value={Math.min(repayDebt.remainingPrincipal, parseFloat(prinAmt || '0') || 0)}
                    min={0}
                    max={repayDebt.remainingPrincipal}
                    step={Math.max(500, Math.round(repayDebt.remainingPrincipal / 20))}
                    onChange={(v) => setPrinAmt(v > 0 ? String(v) : '')}
                    formatValue={(v) => fmt(v)}
                    accentColor="#C9A24E"
                    presets={[
                      { label: '25%', value: Math.round(repayDebt.remainingPrincipal * 0.25) },
                      { label: '50%', value: Math.round(repayDebt.remainingPrincipal * 0.5) },
                      { label: 'Full Payoff', value: repayDebt.remainingPrincipal },
                    ]}
                  />
                )}
              </div>
            )}

            {(repayType === 'interest' || repayType === 'combined') && (
              <div>
                <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
                  Interest Expense (Reduces cash, counted as expense)
                </label>
                <input
                  type="number"
                  step="any"
                  value={intAmt}
                  onChange={(e) => setIntAmt(e.target.value)}
                  className="ft-input w-full h-10 px-3 rounded-xl text-sm font-mono-numbers"
                  required={repayType === 'interest'}
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
                Payment Date
              </label>
              <input
                type="date"
                value={repayDate}
                onChange={(e) => setRepayDate(e.target.value)}
                className="ft-input w-full h-10 px-3 rounded-xl text-sm font-mono-numbers"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
                Notes (Optional)
              </label>
              <input
                type="text"
                value={repayNotes}
                onChange={(e) => setRepayNotes(e.target.value)}
                className="ft-input w-full h-10 px-3 rounded-xl text-sm"
              />
            </div>

            <Button type="submit" variant="gold" size="lg" className="w-full font-bold">
              Confirm Debt Repayment
            </Button>
          </form>
        )}
      </ModalSheet>

      {/* History Modal */}
      <ModalSheet
        isOpen={!!historyDebt}
        onClose={() => setHistoryDebt(null)}
        title={`Debt History · ${historyDebt?.lenderName || ''}`}
      >
        {historyDebt && (
          <div className="space-y-2.5">
            {historyDebt.repaymentHistory.length === 0 ? (
              <p className="text-xs text-[#6B7280] dark:text-[#94A3B8] text-center py-6">
                No repayments recorded yet.
              </p>
            ) : (
              historyDebt.repaymentHistory.map((r) => (
                <div
                  key={r.id}
                  className="p-3 rounded-xl border border-[#0B1F3B]/12 dark:border-white/12 bg-[#F4F6F9] dark:bg-[#0D1626] flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-[#111827] dark:text-[#F8FAFC] capitalize">
                      {r.type || 'principal'} Repayment
                    </div>
                    <div className="text-[#4B5563] dark:text-[#CBD5E1] truncate">
                      {r.date}
                      {r.paymentMode ? ` · ${r.paymentMode}` : ''}
                      {r.notes ? ` · ${r.notes}` : ''}
                    </div>
                  </div>
                  <span className="font-mono-numbers font-bold text-[#DC2626] dark:text-[#FB7185] shrink-0">
                    -{fmt(r.amount)}
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </ModalSheet>

      <ConfirmDialog
        isOpen={!!confirmDelete}
        title="Delete Liability"
        message={confirmDelete ? `Delete liability for "${confirmDelete.lenderName}"?` : ''}
        confirmLabel="Delete"
        onConfirm={() => {
          if (confirmDelete) onDeleteDebt(confirmDelete.id);
          setConfirmDelete(null);
        }}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
};
