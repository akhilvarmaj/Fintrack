import React, { useState, useMemo } from 'react';
import { Briefcase, Plus, TrendingUp, Trash2, CheckCircle2 } from 'lucide-react';
import { BusinessInvestment, DividendRecord, CurrencyCode } from '../types/finance';
import { formatCurrency } from '../utils/formatters';
import { getTodayIST, formatFriendlyDate } from '../utils/dates';
import { calculateBusinessMetrics } from '../utils/financeEngine';
import { ConfirmDialog, EmptyState, ModalSheet, SurfaceCard } from './ui/Primitives';

interface BusinessViewProps {
  businesses: BusinessInvestment[];
  dividends: DividendRecord[];
  currency: CurrencyCode;
  notation: 'indian' | 'standard';
  isPrivacyMode: boolean;
  onAddBusiness: (biz: Omit<BusinessInvestment, 'id'>, recordCashOutflow: boolean) => void;
  onDeleteBusiness: (id: string) => void;
  onAddDividendRecord: (div: Omit<DividendRecord, 'id'>, recordCashMovement: boolean) => void;
  onMarkDividendReceived: (div: DividendRecord) => void;
  onDeleteDividend: (id: string) => void;
}

export const BusinessView: React.FC<BusinessViewProps> = ({
  businesses,
  dividends,
  currency,
  notation,
  isPrivacyMode,
  onAddBusiness,
  onDeleteBusiness,
  onAddDividendRecord,
  onMarkDividendReceived,
  onDeleteDividend,
}) => {
  const todayIST = getTodayIST();
  const summary = useMemo(
    () => calculateBusinessMetrics(businesses, dividends),
    [businesses, dividends]
  );

  const [isBizModalOpen, setIsBizModalOpen] = useState(false);
  const [isEntryModalOpen, setIsEntryModalOpen] = useState(false);
  const [confirmDeleteDiv, setConfirmDeleteDiv] = useState<DividendRecord | null>(null);
  const [confirmDeleteBiz, setConfirmDeleteBiz] = useState<string | null>(null);

  // New Business Form
  const [bizName, setBizName] = useState('');
  const [bizCapital, setBizCapital] = useState('');
  const [bizStartDate, setBizStartDate] = useState(todayIST);
  const [bizExpectedMonthly, setBizExpectedMonthly] = useState('');
  const [bizDeductCash, setBizDeductCash] = useState(true);
  const [bizNotes, setBizNotes] = useState('');

  // Dividend / Capital Return Entry Form
  const [entryBizName, setEntryBizName] = useState('');
  const [entryKind, setEntryKind] = useState<'dividend' | 'capital_return' | 'capital_invested'>('dividend');
  const [entryStatus, setEntryStatus] = useState<'received' | 'expected'>('received');
  const [entryAmount, setEntryAmount] = useState('');
  const [entryInvestedRef, setEntryInvestedRef] = useState('');
  const [entryDate, setEntryDate] = useState(todayIST);
  const [entryNotes, setEntryNotes] = useState('');

  const fmt = (val: number) =>
    isPrivacyMode ? '••••••' : formatCurrency(val, currency, { notation });

  const handleAddBusinessSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cap = parseFloat(bizCapital);
    if (!bizName.trim() || !Number.isFinite(cap) || cap < 0) return;
    const exp = bizExpectedMonthly ? parseFloat(bizExpectedMonthly) : undefined;
    onAddBusiness(
      {
        businessName: bizName.trim(),
        capitalInvested: cap,
        capitalReturned: 0,
        expectedMonthlyReturn: exp && Number.isFinite(exp) ? exp : undefined,
        startDate: bizStartDate,
        status: 'active',
        notes: bizNotes.trim() || undefined,
      },
      bizDeductCash && cap > 0
    );
    setIsBizModalOpen(false);
  };

  const handleEntrySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(entryAmount);
    const inv = parseFloat(entryInvestedRef || '0');
    if (!entryBizName.trim() || !Number.isFinite(amt) || amt <= 0) return;

    const matchedBiz = businesses.find(
      (b) => b.businessName.trim().toLowerCase() === entryBizName.trim().toLowerCase()
    );

    const calcYield =
      entryKind === 'dividend' && inv > 0
        ? Math.round((amt / inv) * 10000) / 100
        : undefined;

    onAddDividendRecord(
      {
        businessId: matchedBiz?.id,
        businessName: entryBizName.trim(),
        investedCapital: Number.isFinite(inv) ? inv : 0,
        payoutDate: entryDate,
        dividendAmount: amt,
        payoutStatus: entryKind === 'dividend' ? entryStatus : 'received',
        recordKind: entryKind,
        yieldPercent: calcYield,
        notes: entryNotes.trim() || undefined,
      },
      entryKind !== 'dividend' || entryStatus === 'received'
    );

    setIsEntryModalOpen(false);
  };

  return (
    <div className="space-y-6 pb-24 lg:pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-semibold text-[#172033] dark:text-white">
            Business & Investments
          </h2>
          <p className="text-xs sm:text-sm text-[#667085] dark:text-slate-400">
            Capital invested, capital returned, and dividends tracked separately
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setBizName('');
              setBizCapital('');
              setBizStartDate(todayIST);
              setBizExpectedMonthly('');
              setBizDeductCash(true);
              setBizNotes('');
              setIsBizModalOpen(true);
            }}
            className="h-10 px-3.5 rounded-xl border border-[#E7EBF0] dark:border-slate-700 text-xs sm:text-sm font-semibold text-[#172033] dark:text-slate-200 hover:bg-[#F1F5F9] dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Add Business</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setEntryBizName(businesses[0]?.businessName || '');
              setEntryKind('dividend');
              setEntryStatus('received');
              setEntryAmount('');
              setEntryInvestedRef(businesses[0] ? String(businesses[0].capitalInvested) : '');
              setEntryDate(todayIST);
              setEntryNotes('');
              setIsEntryModalOpen(true);
            }}
            className="ft-btn ft-btn-primary h-10 px-4 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Log Payout / Capital</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <SurfaceCard className="p-5 grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div>
          <div className="text-xs text-[#667085] dark:text-slate-400">Capital Invested</div>
          <div className="text-base sm:text-lg font-semibold font-mono-numbers text-[#172033] dark:text-white mt-0.5">
            {fmt(summary.totalCapitalInvested)}
          </div>
        </div>
        <div>
          <div className="text-xs text-[#667085] dark:text-slate-400">Capital Returned</div>
          <div className="text-base sm:text-lg font-semibold font-mono-numbers text-[#172033] dark:text-white mt-0.5">
            {fmt(summary.totalCapitalReturned)}
          </div>
        </div>
        <div>
          <div className="text-xs text-[#667085] dark:text-slate-400">Net Capital at Risk</div>
          <div className="text-base sm:text-lg font-bold font-mono-numbers text-[#172B4D] dark:text-blue-400 mt-0.5">
            {fmt(summary.netCapitalInvested)}
          </div>
        </div>
        <div>
          <div className="text-xs text-[#667085] dark:text-slate-400">Dividends Received</div>
          <div className="text-base sm:text-lg font-semibold font-mono-numbers text-[#159A72] mt-0.5">
            {fmt(summary.totalDividendsReceived)}
          </div>
        </div>
        <div>
          <div className="text-xs text-[#667085] dark:text-slate-400">Expected (Not Cash)</div>
          <div className="text-base sm:text-lg font-semibold font-mono-numbers text-[#D99A32] mt-0.5">
            {fmt(summary.totalExpectedDividends)}
          </div>
        </div>
      </SurfaceCard>

      {/* Business-level Breakdown */}
      {summary.byBusiness.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-[#172033] dark:text-white px-1">
            Business Performance Breakdown
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {summary.byBusiness.map((b) => (
              <SurfaceCard key={b.name} className="p-4 sm:p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-base font-semibold text-[#172033] dark:text-white">
                      {b.name}
                    </h4>
                    <div className="text-xs text-[#667085] dark:text-slate-400 mt-0.5">
                      {b.payoutCount} dividend payout(s) · Yield {b.roiPercent}%
                    </div>
                  </div>
                  {b.businessId && (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteBiz(b.businessId!)}
                      className="p-1.5 text-[#667085] hover:text-[#DC5555] rounded-lg"
                      aria-label={`Remove ${b.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#E7EBF0] dark:border-slate-800 text-xs">
                  <div>
                    <span className="text-[#667085] dark:text-slate-400 block">Invested</span>
                    <span className="font-mono-numbers font-semibold text-[#172033] dark:text-white">
                      {fmt(b.capitalInvested)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#667085] dark:text-slate-400 block">Returned</span>
                    <span className="font-mono-numbers font-semibold text-[#172033] dark:text-white">
                      {fmt(b.capitalReturned)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#667085] dark:text-slate-400 block">Profit / Div</span>
                    <span className="font-mono-numbers font-semibold text-[#159A72]">
                      {fmt(b.dividendsReceived)}
                    </span>
                  </div>
                </div>
              </SurfaceCard>
            ))}
          </div>
        </div>
      )}

      {/* Payout & Capital History */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-[#172033] dark:text-white px-1">
          Dividends & Capital Movements ({dividends.length})
        </h3>

        {dividends.length === 0 ? (
          <EmptyState
            icon={<Briefcase className="w-6 h-6" />}
            title="No business entries yet"
            description="Track invested capital separately from returned capital, received dividends, and expected payouts."
            actionLabel="Log First Entry"
            onAction={() => setIsEntryModalOpen(true)}
          />
        ) : (
          <SurfaceCard className="divide-y divide-[#E7EBF0] dark:divide-slate-800 overflow-hidden">
            {dividends.map((d) => {
              const kindLabel =
                d.recordKind === 'capital_return'
                  ? 'Capital Returned'
                  : d.recordKind === 'capital_invested'
                  ? 'Capital Invested'
                  : d.payoutStatus === 'expected'
                  ? 'Expected Dividend'
                  : 'Dividend Received';
              const isExpected = d.payoutStatus === 'expected';
              const isCapOut = d.recordKind === 'capital_invested';

              return (
                <div
                  key={d.id}
                  className="px-4 py-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[#F1F5F9] dark:bg-slate-800 text-[#172B4D] dark:text-blue-400 flex items-center justify-center shrink-0">
                      <TrendingUp className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#172033] dark:text-white truncate">
                        {d.businessName}
                      </div>
                      <div className="text-xs text-[#667085] dark:text-slate-400 flex flex-wrap items-center gap-1.5 mt-0.5">
                        <span className={isExpected ? 'text-[#D99A32] font-medium' : ''}>
                          {kindLabel}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{formatFriendlyDate(d.payoutDate, todayIST)}</span>
                        {d.yieldPercent !== undefined && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-numbers">Yield {d.yieldPercent}%</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-sm font-mono-numbers font-semibold ${
                        isExpected
                          ? 'text-[#D99A32]'
                          : isCapOut
                          ? 'text-[#172033] dark:text-slate-100'
                          : 'text-[#159A72]'
                      }`}
                    >
                      {isPrivacyMode
                        ? '••••'
                        : `${isCapOut ? '-' : isExpected ? '' : '+'}${formatCurrency(
                            d.dividendAmount,
                            currency,
                            { notation }
                          )}`}
                    </span>

                    {isExpected && (
                      <button
                        type="button"
                        onClick={() => onMarkDividendReceived(d)}
                        className="h-8 px-2.5 rounded-lg border border-[#E7EBF0] dark:border-slate-700 text-xs font-semibold text-[#159A72] hover:bg-[#F1F5F9] dark:hover:bg-slate-800 inline-flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Received</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setConfirmDeleteDiv(d)}
                      className="p-2 text-[#667085] hover:text-[#DC5555] rounded-lg"
                      aria-label={`Delete ${d.businessName} entry`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </SurfaceCard>
        )}
      </div>

      {/* Add Business Modal */}
      <ModalSheet
        isOpen={isBizModalOpen}
        onClose={() => setIsBizModalOpen(false)}
        title="Add Business Investment"
        subtitle="Separates capital outlay from operating expenses"
      >
        <form onSubmit={handleAddBusinessSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
              Business / Venture Name
            </label>
            <input
              type="text"
              value={bizName}
              onChange={(e) => setBizName(e.target.value)}
              placeholder="e.g. Urban Roast Cafe"
              className="w-full h-11 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm text-[#172033] dark:text-white"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                Capital Invested ({currency})
              </label>
              <input
                type="number"
                step="any"
                value={bizCapital}
                onChange={(e) => setBizCapital(e.target.value)}
                placeholder="0.00"
                className="w-full h-11 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm font-mono-numbers text-[#172033] dark:text-white"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                Investment Date
              </label>
              <input
                type="date"
                value={bizStartDate}
                onChange={(e) => setBizStartDate(e.target.value)}
                className="w-full h-11 px-3 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm font-mono-numbers text-[#172033] dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
              Expected Monthly Return (Optional)
            </label>
            <input
              type="number"
              step="any"
              value={bizExpectedMonthly}
              onChange={(e) => setBizExpectedMonthly(e.target.value)}
              placeholder="0.00"
              className="w-full h-11 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm font-mono-numbers text-[#172033] dark:text-white"
            />
          </div>

          <label className="flex items-center gap-2.5 text-xs sm:text-sm text-[#172033] dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={bizDeductCash}
              onChange={(e) => setBizDeductCash(e.target.checked)}
              className="w-4 h-4 rounded"
            />
            <span>Deduct invested capital from Available Cash</span>
          </label>

          <button
            type="submit"
            className="ft-btn ft-btn-primary w-full h-11 rounded-xl text-sm font-semibold"
          >
            Save Business
          </button>
        </form>
      </ModalSheet>

      {/* Log Dividend / Capital Return Modal */}
      <ModalSheet
        isOpen={isEntryModalOpen}
        onClose={() => setIsEntryModalOpen(false)}
        title="Log Business Payout or Capital"
        subtitle="Expected payouts do not increase cash until received"
      >
        <form onSubmit={handleEntrySubmit} className="space-y-4">
          <div className="grid grid-cols-3 gap-1 p-1 bg-[#F1F5F9] dark:bg-slate-800 rounded-xl">
            {[
              { key: 'dividend', label: 'Dividend' },
              { key: 'capital_return', label: 'Cap. Return' },
              { key: 'capital_invested', label: 'Add Capital' },
            ].map((k) => (
              <button
                key={k.key}
                type="button"
                onClick={() => setEntryKind(k.key as typeof entryKind)}
                className={`py-2 rounded-lg text-xs font-semibold ${
                  entryKind === k.key
                    ? 'bg-white dark:bg-[#111827] text-[#172033] dark:text-white shadow-xs'
                    : 'text-[#667085] dark:text-slate-400'
                }`}
              >
                {k.label}
              </button>
            ))}
          </div>

          {entryKind === 'dividend' && (
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F5F9] dark:bg-slate-800 rounded-xl">
              <button
                type="button"
                onClick={() => setEntryStatus('received')}
                className={`py-1.5 rounded-lg text-xs font-semibold ${
                  entryStatus === 'received'
                    ? 'bg-white dark:bg-[#111827] text-[#159A72] shadow-xs'
                    : 'text-[#667085] dark:text-slate-400'
                }`}
              >
                Received Now
              </button>
              <button
                type="button"
                onClick={() => setEntryStatus('expected')}
                className={`py-1.5 rounded-lg text-xs font-semibold ${
                  entryStatus === 'expected'
                    ? 'bg-white dark:bg-[#111827] text-[#D99A32] shadow-xs'
                    : 'text-[#667085] dark:text-slate-400'
                }`}
              >
                Expected Only
              </button>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
              Business Name
            </label>
            <input
              type="text"
              list="fintrack-business-names"
              value={entryBizName}
              onChange={(e) => setEntryBizName(e.target.value)}
              placeholder="e.g. Urban Roast Cafe"
              className="w-full h-11 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm text-[#172033] dark:text-white"
              required
            />
            <datalist id="fintrack-business-names">
              {summary.byBusiness.map((b) => (
                <option key={b.name} value={b.name} />
              ))}
            </datalist>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                Amount ({currency})
              </label>
              <input
                type="number"
                step="any"
                value={entryAmount}
                onChange={(e) => setEntryAmount(e.target.value)}
                placeholder="0.00"
                className="w-full h-11 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm font-mono-numbers text-[#172033] dark:text-white"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                Date
              </label>
              <input
                type="date"
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                className="w-full h-11 px-3 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm font-mono-numbers text-[#172033] dark:text-white"
              />
            </div>
          </div>

          {entryKind === 'dividend' && (
            <div>
              <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                Capital Base (For Yield %)
              </label>
              <input
                type="number"
                step="any"
                value={entryInvestedRef}
                onChange={(e) => setEntryInvestedRef(e.target.value)}
                placeholder="Optional"
                className="w-full h-11 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm font-mono-numbers text-[#172033] dark:text-white"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
              Notes (Optional)
            </label>
            <input
              type="text"
              value={entryNotes}
              onChange={(e) => setEntryNotes(e.target.value)}
              placeholder="Quarter / payout reference"
              className="w-full h-11 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm text-[#172033] dark:text-white"
            />
          </div>

          <button
            type="submit"
            className="ft-btn ft-btn-primary w-full h-11 rounded-xl text-sm font-semibold"
          >
            Save Entry
          </button>
        </form>
      </ModalSheet>

      <ConfirmDialog
        isOpen={!!confirmDeleteDiv}
        title="Delete Business Entry"
        message={
          confirmDeleteDiv
            ? `Delete entry for "${confirmDeleteDiv.businessName}"?`
            : ''
        }
        confirmLabel="Delete"
        onConfirm={() => {
          if (confirmDeleteDiv) onDeleteDividend(confirmDeleteDiv.id);
          setConfirmDeleteDiv(null);
        }}
        onCancel={() => setConfirmDeleteDiv(null)}
      />

      <ConfirmDialog
        isOpen={!!confirmDeleteBiz}
        title="Remove Business"
        message="Remove this business profile? Linked cash transactions remain in your ledger."
        confirmLabel="Remove"
        onConfirm={() => {
          if (confirmDeleteBiz) onDeleteBusiness(confirmDeleteBiz);
          setConfirmDeleteBiz(null);
        }}
        onCancel={() => setConfirmDeleteBiz(null)}
      />
    </div>
  );
};
