import React, { useState, useMemo } from 'react';
import { Landmark, Plus, CheckCircle2, Trash2, History } from 'lucide-react';
import { DebtRecord, DebtRepayment, CurrencyCode } from '../types/finance';
import { formatCurrency } from '../utils/formatters';
import { getTodayIST, formatFriendlyDate } from '../utils/dates';
import { calculateDebtMetrics } from '../utils/financeEngine';
import { ConfirmDialog, EmptyState, ModalSheet, SurfaceCard } from './ui/Primitives';

interface BorrowedMoneyViewProps {
  debts: DebtRecord[];
  currency: CurrencyCode;
  notation: 'indian' | 'standard';
  isPrivacyMode: boolean;
  onAddDebt: (debt: Omit<DebtRecord, 'id' | 'repaymentHistory'>, recordCashInflow: boolean) => void;
  onLogDebtRepayment: (debtId: string, repayment: Omit<DebtRepayment, 'id'>) => void;
  onDeleteDebt: (id: string) => void;
}

export const BorrowedMoneyView: React.FC<BorrowedMoneyViewProps> = ({
  debts,
  currency,
  notation,
  isPrivacyMode,
  onAddDebt,
  onLogDebtRepayment,
  onDeleteDebt,
}) => {
  const todayIST = getTodayIST();
  const summary = useMemo(() => calculateDebtMetrics(debts), [debts]);

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [repayDebt, setRepayDebt] = useState<DebtRecord | null>(null);
  const [historyDebt, setHistoryDebt] = useState<DebtRecord | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<DebtRecord | null>(null);

  // Add Debt Form
  const [lenderName, setLenderName] = useState('');
  const [borrowedAmount, setBorrowedAmount] = useState('');
  const [interestRatePercent, setInterestRatePercent] = useState('0');
  const [borrowedDate, setBorrowedDate] = useState(todayIST);
  const [monthlyDueDay, setMonthlyDueDay] = useState('5');
  const [recordCashInflow, setRecordCashInflow] = useState(true);
  const [debtNotes, setDebtNotes] = useState('');

  // Repay Form
  const [repayType, setRepayType] = useState<'principal' | 'interest' | 'combined'>('principal');
  const [prinAmt, setPrinAmt] = useState('');
  const [intAmt, setIntAmt] = useState('');
  const [repayDate, setRepayDate] = useState(todayIST);
  const [repayNotes, setRepayNotes] = useState('');
  const [repayError, setRepayError] = useState('');

  const fmt = (val: number) =>
    isPrivacyMode ? '••••••' : formatCurrency(val, currency, { notation });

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
    <div className="space-y-6 pb-24 lg:pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-semibold text-[#172033] dark:text-white">
            Borrowed Money & Liabilities
          </h2>
          <p className="text-xs sm:text-sm text-[#667085] dark:text-slate-400">
            Debt principal repayments reduce cash and liability without double-counting expenses
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setLenderName('');
            setBorrowedAmount('');
            setInterestRatePercent('0');
            setBorrowedDate(todayIST);
            setMonthlyDueDay('5');
            setRecordCashInflow(true);
            setDebtNotes('');
            setIsAddOpen(true);
          }}
          className="ft-btn ft-btn-primary h-10 px-4 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Record Borrowing</span>
        </button>
      </div>

      <SurfaceCard className="p-5 grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <div className="text-xs text-[#667085] dark:text-slate-400">Total Borrowed</div>
          <div className="text-base sm:text-lg font-semibold font-mono-numbers text-[#172033] dark:text-white mt-0.5">
            {fmt(summary.totalBorrowed)}
          </div>
        </div>
        <div>
          <div className="text-xs text-[#667085] dark:text-slate-400">Outstanding Liability</div>
          <div className="text-base sm:text-lg font-bold font-mono-numbers text-[#DC5555] mt-0.5">
            {fmt(summary.totalOutstandingLiability)}
          </div>
        </div>
        <div>
          <div className="text-xs text-[#667085] dark:text-slate-400">Principal Repaid</div>
          <div className="text-base sm:text-lg font-semibold font-mono-numbers text-[#159A72] mt-0.5">
            {fmt(summary.totalPrincipalRepaid)}
          </div>
        </div>
        <div>
          <div className="text-xs text-[#667085] dark:text-slate-400">Interest Paid</div>
          <div className="text-base sm:text-lg font-semibold font-mono-numbers text-[#172033] dark:text-white mt-0.5">
            {fmt(summary.totalInterestPaid)}
          </div>
        </div>
      </SurfaceCard>

      {debts.length === 0 ? (
        <EmptyState
          icon={<Landmark className="w-6 h-6" />}
          title="No borrowed liabilities"
          description="Keep track of money you borrowed, principal repayments, and interest separate from lending."
          actionLabel="Record Borrowed Money"
          onAction={() => setIsAddOpen(true)}
        />
      ) : (
        <div className="space-y-3">
          {debts.map((debt) => (
            <SurfaceCard key={debt.id} className="p-4 sm:p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-[#172033] dark:text-white">
                    {debt.lenderName}
                  </h3>
                  <div className="text-xs text-[#667085] dark:text-slate-400 mt-0.5">
                    Borrowed {formatFriendlyDate(debt.borrowedDate, todayIST)}
                    {debt.interestRatePercent > 0 && ` · ${debt.interestRatePercent}% / mo`}
                    {debt.status === 'cleared' ? ' · Cleared' : ' · Active'}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-base font-bold font-mono-numbers text-[#DC5555]">
                    {fmt(debt.remainingPrincipal)}
                  </div>
                  <div className="text-[11px] text-[#667085] dark:text-slate-400">
                    of {fmt(debt.borrowedAmount)}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2.5 border-t border-[#E7EBF0] dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setHistoryDebt(debt)}
                  className="text-xs font-medium text-[#667085] dark:text-slate-400 hover:text-[#172033] dark:hover:text-white inline-flex items-center gap-1.5"
                >
                  <History className="w-3.5 h-3.5" />
                  <span>{debt.repaymentHistory.length} Repayment(s)</span>
                </button>

                <div className="flex items-center gap-1.5">
                  {debt.status !== 'cleared' && debt.remainingPrincipal > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setRepayDebt(debt);
                        setRepayType('principal');
                        setPrinAmt('');
                        setIntAmt('');
                        setRepayDate(todayIST);
                        setRepayNotes('');
                        setRepayError('');
                      }}
                      className="ft-btn ft-btn-primary h-9 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Repay</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(debt)}
                    className="w-9 h-9 rounded-lg text-[#667085] hover:text-[#DC5555] hover:bg-[#F1F5F9] dark:hover:bg-slate-800 flex items-center justify-center"
                    aria-label={`Delete ${debt.lenderName}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </SurfaceCard>
          ))}
        </div>
      )}

      {/* Add Borrowed Money Modal */}
      <ModalSheet
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        title="Record Borrowed Money"
        subtitle="Increases liability without inflating earned income"
      >
        <form onSubmit={handleAddSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
              Lender / Bank / Person
            </label>
            <input
              type="text"
              value={lenderName}
              onChange={(e) => setLenderName(e.target.value)}
              placeholder="e.g. HDFC Personal Loan, Friend"
              className="w-full h-11 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm text-[#172033] dark:text-white"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                Borrowed Amount ({currency})
              </label>
              <input
                type="number"
                step="any"
                value={borrowedAmount}
                onChange={(e) => setBorrowedAmount(e.target.value)}
                placeholder="0.00"
                className="w-full h-11 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm font-mono-numbers text-[#172033] dark:text-white"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                Monthly Interest %
              </label>
              <input
                type="number"
                step="any"
                value={interestRatePercent}
                onChange={(e) => setInterestRatePercent(e.target.value)}
                className="w-full h-11 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm font-mono-numbers text-[#172033] dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                Borrowing Date
              </label>
              <input
                type="date"
                value={borrowedDate}
                onChange={(e) => setBorrowedDate(e.target.value)}
                className="w-full h-11 px-3 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm font-mono-numbers text-[#172033] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                Monthly Due Day
              </label>
              <input
                type="number"
                min="1"
                max="31"
                value={monthlyDueDay}
                onChange={(e) => setMonthlyDueDay(e.target.value)}
                className="w-full h-11 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm font-mono-numbers text-[#172033] dark:text-white"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-xs sm:text-sm text-[#172033] dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={recordCashInflow}
              onChange={(e) => setRecordCashInflow(e.target.checked)}
              className="w-4 h-4 rounded"
            />
            <span>Add borrowed amount to Available Cash now</span>
          </label>

          <div>
            <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
              Notes (Optional)
            </label>
            <input
              type="text"
              value={debtNotes}
              onChange={(e) => setDebtNotes(e.target.value)}
              placeholder="Repayment schedule or notes"
              className="w-full h-11 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm text-[#172033] dark:text-white"
            />
          </div>

          <button
            type="submit"
            className="ft-btn ft-btn-primary w-full h-11 rounded-xl text-sm font-semibold"
          >
            Save Liability
          </button>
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
              <div className="p-3 rounded-xl bg-red-50 dark:bg-red-500/10 text-[#DC5555] border border-red-200 dark:border-red-500/30 text-xs">
                {repayError}
              </div>
            )}

            <div className="grid grid-cols-3 gap-1 p-1 bg-[#F1F5F9] dark:bg-slate-800 rounded-xl">
              {[
                { key: 'principal', label: 'Principal' },
                { key: 'interest', label: 'Interest' },
                { key: 'combined', label: 'Combined' },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setRepayType(t.key as typeof repayType)}
                  className={`py-2 rounded-lg text-xs font-semibold ${
                    repayType === t.key
                      ? 'bg-white dark:bg-[#111827] text-[#172033] dark:text-white shadow-xs'
                      : 'text-[#667085] dark:text-slate-400'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {(repayType === 'principal' || repayType === 'combined') && (
              <div>
                <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                  Principal Repaid (Reduces cash & liability)
                </label>
                <input
                  type="number"
                  step="any"
                  max={repayDebt.remainingPrincipal}
                  value={prinAmt}
                  onChange={(e) => setPrinAmt(e.target.value)}
                  className="w-full h-11 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm font-mono-numbers text-[#172033] dark:text-white"
                  required={repayType === 'principal'}
                />
              </div>
            )}

            {(repayType === 'interest' || repayType === 'combined') && (
              <div>
                <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                  Interest Expense (Reduces cash, counted as expense)
                </label>
                <input
                  type="number"
                  step="any"
                  value={intAmt}
                  onChange={(e) => setIntAmt(e.target.value)}
                  className="w-full h-11 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm font-mono-numbers text-[#172033] dark:text-white"
                  required={repayType === 'interest'}
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                Payment Date
              </label>
              <input
                type="date"
                value={repayDate}
                onChange={(e) => setRepayDate(e.target.value)}
                className="w-full h-11 px-3 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm font-mono-numbers text-[#172033] dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                Notes (Optional)
              </label>
              <input
                type="text"
                value={repayNotes}
                onChange={(e) => setRepayNotes(e.target.value)}
                className="w-full h-11 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm text-[#172033] dark:text-white"
              />
            </div>

            <button
              type="submit"
              className="ft-btn ft-btn-primary w-full h-11 rounded-xl text-sm font-semibold"
            >
              Confirm Debt Repayment
            </button>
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
          <div className="space-y-2">
            {historyDebt.repaymentHistory.length === 0 ? (
              <p className="text-xs text-[#667085] text-center py-6">No repayments recorded yet.</p>
            ) : (
              historyDebt.repaymentHistory.map((r) => (
                <div
                  key={r.id}
                  className="p-3 rounded-xl border border-[#E7EBF0] dark:border-slate-800 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-semibold text-[#172033] dark:text-white capitalize">
                      {r.type} Repayment
                    </div>
                    <div className="text-[#667085] dark:text-slate-400">{r.date}</div>
                  </div>
                  <span className="font-mono-numbers font-semibold text-[#DC5555]">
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
