import React, { useState, useMemo } from 'react';
import { Briefcase, Plus, TrendingUp, Trash2, CheckCircle2 } from 'lucide-react';
import { BusinessInvestment, DividendRecord, CurrencyCode } from '../types/finance';
import { formatCurrency } from '../utils/formatters';
import { getTodayIST, formatFriendlyDate } from '../utils/dates';
import { calculateBusinessMetrics } from '../utils/financeEngine';
import { Button, ConfirmDialog, EmptyState, ModalSheet, SurfaceCard } from './ui/Primitives';
import {
  CompositionBar,
  RadialDial,
  SegmentedTabs,
  TactileSlider,
  TactileSwitch,
} from './ui/InteractiveControls';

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

  const [entryFilter, setEntryFilter] = useState<'all' | 'dividend' | 'capital' | 'expected'>('all');
  const [targetMonthlyYield, setTargetMonthlyYield] = useState(2);

  const [isBizModalOpen, setIsBizModalOpen] = useState(false);
  const [isEntryModalOpen, setIsEntryModalOpen] = useState(false);
  const [confirmDeleteDiv, setConfirmDeleteDiv] = useState<DividendRecord | null>(null);
  const [confirmDeleteBiz, setConfirmDeleteBiz] = useState<string | null>(null);

  const [bizName, setBizName] = useState('');
  const [bizCapital, setBizCapital] = useState('');
  const [bizStartDate, setBizStartDate] = useState(todayIST);
  const [bizExpectedMonthly, setBizExpectedMonthly] = useState('');
  const [bizDeductCash, setBizDeductCash] = useState(true);
  const [bizNotes, setBizNotes] = useState('');

  const [entryBizName, setEntryBizName] = useState('');
  const [entryKind, setEntryKind] = useState<'dividend' | 'capital_return' | 'capital_invested'>('dividend');
  const [entryStatus, setEntryStatus] = useState<'received' | 'expected'>('received');
  const [entryAmount, setEntryAmount] = useState('');
  const [entryInvestedRef, setEntryInvestedRef] = useState('');
  const [entryDate, setEntryDate] = useState(todayIST);
  const [entryNotes, setEntryNotes] = useState('');

  const fmt = (val: number) =>
    isPrivacyMode ? '••••••' : formatCurrency(val, currency, { notation });

  const totalReturnedPlusDiv = summary.totalCapitalReturned + summary.totalDividendsReceived;
  const recoveryRatioPct =
    summary.totalCapitalInvested > 0
      ? Math.round((totalReturnedPlusDiv / summary.totalCapitalInvested) * 100)
      : 0;
  const projectedMonthlyProfit = Math.round(
    (summary.netCapitalInvested * targetMonthlyYield) / 100
  );

  const filteredDividends = useMemo(() => {
    return dividends.filter((d) => {
      if (entryFilter === 'expected') return d.payoutStatus === 'expected';
      if (entryFilter === 'dividend') return !d.recordKind || d.recordKind === 'dividend';
      if (entryFilter === 'capital')
        return d.recordKind === 'capital_return' || d.recordKind === 'capital_invested';
      return true;
    });
  }, [dividends, entryFilter]);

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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111827] dark:text-[#F8FAFC]">
            Business &amp; Investments
          </h2>
          <p className="text-xs sm:text-sm text-[#4B5563] dark:text-[#CBD5E1] mt-0.5">
            Capital invested, returned, and dividends tracked separately
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <Button
            variant="outline"
            size="md"
            onClick={() => {
              setBizName('');
              setBizCapital('');
              setBizStartDate(todayIST);
              setBizExpectedMonthly('');
              setBizDeductCash(true);
              setBizNotes('');
              setIsBizModalOpen(true);
            }}
          >
            <Plus className="w-4 h-4 stroke-[2.25]" />
            <span>Add Business</span>
          </Button>

          <Button
            variant="gold"
            size="md"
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
          >
            <Plus className="w-4 h-4 stroke-[2.25]" />
            <span>Log Payout / Capital</span>
          </Button>
        </div>
      </div>

      {/* Portfolio Cockpit */}
      <SurfaceCard className="p-5 sm:p-6">
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-center">
          <div className="xl:col-span-7 space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div>
                <div className="text-xs font-semibold text-[#6B7280] dark:text-[#94A3B8]">Net Capital at Risk</div>
                <div className="text-xl sm:text-2xl font-extrabold font-mono-numbers text-[#111827] dark:text-[#F8FAFC] mt-0.5">
                  {fmt(summary.netCapitalInvested)}
                </div>
              </div>
              <div>
                <div className="text-xs font-semibold text-[#6B7280] dark:text-[#94A3B8]">Capital Invested</div>
                <div className="text-base sm:text-lg font-bold font-mono-numbers text-[#111827] dark:text-[#F8FAFC] mt-1">
                  {fmt(summary.totalCapitalInvested)}
                </div>
              </div>
              <div>
                <div className="text-xs font-semibold text-[#6B7280] dark:text-[#94A3B8]">Capital Returned</div>
                <div className="text-base sm:text-lg font-bold font-mono-numbers text-[#0B1F3B] dark:text-[#D4AF5A] mt-1">
                  {fmt(summary.totalCapitalReturned)}
                </div>
              </div>
              <div>
                <div className="text-xs font-semibold text-[#6B7280] dark:text-[#94A3B8]">Dividends Received</div>
                <div className="text-base font-bold font-mono-numbers text-[#16A34A] dark:text-[#4ADE80] mt-0.5">
                  {fmt(summary.totalDividendsReceived)}
                </div>
              </div>
              <div>
                <div className="text-xs font-semibold text-[#6B7280] dark:text-[#94A3B8]">Expected (Pending)</div>
                <div className="text-base font-bold font-mono-numbers text-[#D97706] dark:text-[#FBBF24] mt-0.5">
                  {fmt(summary.totalExpectedDividends)}
                </div>
              </div>
              <div>
                <div className="text-xs font-semibold text-[#6B7280] dark:text-[#94A3B8]">Total Value Realized</div>
                <div className="text-base font-bold font-mono-numbers text-[#111827] dark:text-[#F8FAFC] mt-0.5">
                  {fmt(totalReturnedPlusDiv)}
                </div>
              </div>
            </div>

            <div className="space-y-2 pt-3 border-t border-[#0B1F3B]/10 dark:border-white/10">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#4B5563] dark:text-[#CBD5E1]">
                  Portfolio Recovery &amp; Yield Composition
                </span>
                <span className="font-mono-numbers font-bold text-[#111827] dark:text-[#F8FAFC]">
                  {recoveryRatioPct}% realized
                </span>
              </div>
              <CompositionBar
                heightClass="h-2.5"
                segments={[
                  { label: 'Dividends', value: summary.totalDividendsReceived, color: '#16A34A' },
                  { label: 'Returned Capital', value: summary.totalCapitalReturned, color: '#C9A24E' },
                  { label: 'At Risk', value: summary.netCapitalInvested, color: '#0B1F3B' },
                ]}
              />
            </div>
          </div>

          <div className="xl:col-span-5 ft-well rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row xl:flex-col 2xl:flex-row items-center gap-4">
            <RadialDial
              value={Math.min(100, recoveryRatioPct)}
              min={0}
              max={100}
              size={116}
              strokeWidth={10}
              label="Realized"
              displayValue={`${recoveryRatioPct}%`}
              sublabel="of capital"
              accentColor="#C9A24E"
            />
            <div className="flex-1 w-full">
              <TactileSlider
                label="Target Monthly Yield Simulator"
                helperText={`Projected return: ${fmt(projectedMonthlyProfit)} / mo`}
                value={targetMonthlyYield}
                min={0.5}
                max={10}
                step={0.25}
                onChange={setTargetMonthlyYield}
                formatValue={(v) => `${v}% / mo`}
                accentColor="#C9A24E"
                presets={[
                  { label: '1%', value: 1 },
                  { label: '2%', value: 2 },
                  { label: '3.5%', value: 3.5 },
                  { label: '5%', value: 5 },
                ]}
              />
            </div>
          </div>
        </div>
      </SurfaceCard>

      {/* Business-level Breakdown */}
      {summary.byBusiness.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-display font-bold text-[#111827] dark:text-[#F8FAFC] px-0.5">
            Business Performance Breakdown
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {summary.byBusiness.map((b) => (
              <SurfaceCard key={b.name} className="p-4 sm:p-5 space-y-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-base font-display font-bold text-[#111827] dark:text-[#F8FAFC]">
                      {b.name}
                    </h4>
                    <div className="text-xs text-[#4B5563] dark:text-[#CBD5E1] mt-0.5">
                      <span className="font-mono-numbers font-semibold">{b.payoutCount}</span> dividend payout(s) · Yield{' '}
                      <span className="font-mono-numbers font-semibold">{b.roiPercent}%</span>
                    </div>
                  </div>
                  {b.businessId && (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteBiz(b.businessId!)}
                      className="ft-btn ft-brutal-press min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center text-[#DC2626] dark:text-[#FB7185] bg-[#EDF1F7] dark:bg-[#16233B] border border-[#0B1F3B]/14 dark:border-white/12 hover:bg-[#FEE2E2] dark:hover:bg-[#DC2626]/20 rounded-xl"
                      aria-label={`Remove ${b.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <CompositionBar
                  heightClass="h-2"
                  segments={[
                    { label: 'Dividends', value: b.dividendsReceived, color: '#16A34A' },
                    { label: 'Returned', value: b.capitalReturned, color: '#C9A24E' },
                    {
                      label: 'Active',
                      value: Math.max(0, b.capitalInvested - b.capitalReturned),
                      color: '#0B1F3B',
                    },
                  ]}
                />

                <div className="ft-well rounded-xl p-3 grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <span className="text-[#6B7280] dark:text-[#94A3B8] font-semibold block">Invested</span>
                    <span className="font-mono-numbers font-bold text-[#111827] dark:text-[#F8FAFC]">
                      {fmt(b.capitalInvested)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#6B7280] dark:text-[#94A3B8] font-semibold block">Returned</span>
                    <span className="font-mono-numbers font-bold text-[#111827] dark:text-[#F8FAFC]">
                      {fmt(b.capitalReturned)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#6B7280] dark:text-[#94A3B8] font-semibold block">Profit / Div</span>
                    <span className="font-mono-numbers font-bold text-[#16A34A] dark:text-[#4ADE80]">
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
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-0.5">
          <h3 className="text-sm font-display font-bold text-[#111827] dark:text-[#F8FAFC]">
            Dividends &amp; Capital Movements ({dividends.length})
          </h3>
          <div className="overflow-x-auto no-scrollbar">
            <SegmentedTabs
              size="sm"
              value={entryFilter}
              onChange={setEntryFilter}
              options={[
                { value: 'all', label: 'All' },
                { value: 'dividend', label: 'Dividends' },
                { value: 'capital', label: 'Capital' },
                { value: 'expected', label: 'Expected' },
              ]}
            />
          </div>
        </div>

        {filteredDividends.length === 0 ? (
          <EmptyState
            icon={<Briefcase className="w-6 h-6" />}
            title={dividends.length === 0 ? 'No business entries yet' : 'No matching entries'}
            description="Track invested capital separately from returned capital and dividends."
            actionLabel={dividends.length === 0 ? 'Log First Entry' : undefined}
            onAction={dividends.length === 0 ? () => setIsEntryModalOpen(true) : undefined}
          />
        ) : (
          <SurfaceCard className="divide-y divide-[#0B1F3B]/10 dark:divide-white/10 overflow-hidden">
            {filteredDividends.map((d) => {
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
                  className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F4F6F9] dark:hover:bg-[#16233B]/60 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[#C9A24E]/18 text-[#0B1F3B] dark:text-[#D4AF5A] flex items-center justify-center shrink-0">
                      <TrendingUp className="w-4 h-4 stroke-[2.25]" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#111827] dark:text-[#F8FAFC] truncate">
                        {d.businessName}
                      </div>
                      <div className="text-xs text-[#4B5563] dark:text-[#CBD5E1] flex flex-wrap items-center gap-1.5 mt-0.5">
                        <span className={isExpected ? 'text-[#D97706] dark:text-[#FBBF24] font-bold' : ''}>
                          {kindLabel}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-numbers">{formatFriendlyDate(d.payoutDate, todayIST)}</span>
                        {d.yieldPercent !== undefined && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-numbers font-semibold">Yield {d.yieldPercent}%</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-sm font-mono-numbers font-extrabold ${
                        isExpected
                          ? 'text-[#D97706] dark:text-[#FBBF24]'
                          : isCapOut
                          ? 'text-[#111827] dark:text-[#F8FAFC]'
                          : 'text-[#16A34A] dark:text-[#4ADE80]'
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
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => onMarkDividendReceived(d)}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Received</span>
                      </Button>
                    )}

                    <button
                      type="button"
                      onClick={() => setConfirmDeleteDiv(d)}
                      className="ft-btn ft-brutal-press min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center text-[#DC2626] dark:text-[#FB7185] bg-[#EDF1F7] dark:bg-[#16233B] border border-[#0B1F3B]/14 dark:border-white/12 hover:bg-[#FEE2E2] dark:hover:bg-[#DC2626]/20 rounded-xl"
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
            <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
              Business / Venture Name
            </label>
            <input
              type="text"
              value={bizName}
              onChange={(e) => setBizName(e.target.value)}
              placeholder="e.g. Urban Roast Cafe"
              className="ft-input w-full h-10 px-3 rounded-xl text-sm"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
                Capital Invested ({currency})
              </label>
              <input
                type="number"
                step="any"
                value={bizCapital}
                onChange={(e) => setBizCapital(e.target.value)}
                placeholder="0.00"
                className="ft-input w-full h-10 px-3 rounded-xl text-sm font-mono-numbers"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
                Investment Date
              </label>
              <input
                type="date"
                value={bizStartDate}
                onChange={(e) => setBizStartDate(e.target.value)}
                className="ft-input w-full h-10 px-3 rounded-xl text-sm font-mono-numbers"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
              Expected Monthly Return (Optional)
            </label>
            <input
              type="number"
              step="any"
              value={bizExpectedMonthly}
              onChange={(e) => setBizExpectedMonthly(e.target.value)}
              placeholder="0.00"
              className="ft-input w-full h-10 px-3 rounded-xl text-sm font-mono-numbers"
            />
          </div>

          <div className="ft-well rounded-xl p-3.5">
            <TactileSwitch
              checked={bizDeductCash}
              onChange={setBizDeductCash}
              label="Deduct invested capital from Available Cash"
            />
          </div>

          <Button type="submit" variant="gold" size="lg" className="w-full font-bold">
            Save Business
          </Button>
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
          <SegmentedTabs
            fullWidth
            value={entryKind}
            onChange={setEntryKind}
            options={[
              { value: 'dividend', label: 'Dividend' },
              { value: 'capital_return', label: 'Cap. Return' },
              { value: 'capital_invested', label: 'Add Capital' },
            ]}
          />

          {entryKind === 'dividend' && (
            <SegmentedTabs
              fullWidth
              size="sm"
              value={entryStatus}
              onChange={setEntryStatus}
              options={[
                { value: 'received', label: 'Received Now' },
                { value: 'expected', label: 'Expected Only' },
              ]}
            />
          )}

          <div>
            <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
              Business Name
            </label>
            <input
              type="text"
              list="fintrack-business-names"
              value={entryBizName}
              onChange={(e) => setEntryBizName(e.target.value)}
              placeholder="e.g. Urban Roast Cafe"
              className="ft-input w-full h-10 px-3 rounded-xl text-sm"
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
              <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
                Amount ({currency})
              </label>
              <input
                type="number"
                step="any"
                value={entryAmount}
                onChange={(e) => setEntryAmount(e.target.value)}
                placeholder="0.00"
                className="ft-input w-full h-10 px-3 rounded-xl text-sm font-mono-numbers"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
                Date
              </label>
              <input
                type="date"
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                className="ft-input w-full h-10 px-3 rounded-xl text-sm font-mono-numbers"
              />
            </div>
          </div>

          {entryKind === 'dividend' && (
            <div>
              <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
                Capital Base (For Yield %)
              </label>
              <input
                type="number"
                step="any"
                value={entryInvestedRef}
                onChange={(e) => setEntryInvestedRef(e.target.value)}
                placeholder="Optional"
                className="ft-input w-full h-10 px-3 rounded-xl text-sm font-mono-numbers"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
              Notes (Optional)
            </label>
            <input
              type="text"
              value={entryNotes}
              onChange={(e) => setEntryNotes(e.target.value)}
              placeholder="Quarter / payout reference"
              className="ft-input w-full h-10 px-3 rounded-xl text-sm"
            />
          </div>

          <Button type="submit" variant="gold" size="lg" className="w-full font-bold">
            Save Entry
          </Button>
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
