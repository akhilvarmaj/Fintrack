import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ShoppingCart,
  Utensils,
  Home,
  Zap,
  HeartPulse,
  Car,
  CreditCard,
  Shield,
  Briefcase,
  Sparkles,
  HandCoins,
  Tag,
} from 'lucide-react';
import { Transaction, TransactionType, TransactionCategory, CurrencyCode } from '../types/finance';
import { CATEGORY_LABELS, CURRENCY_SYMBOLS, formatCurrency } from '../utils/formatters';
import { getTodayIST, getCurrentMonthKeyIST, addDaysToDateOnly } from '../utils/dates';
import { Button, ModalSheet } from './ui/Primitives';
import { SegmentedTabs, TactileSlider } from './ui/InteractiveControls';

interface QuickAddModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (transaction: Omit<Transaction, 'id' | 'createdAt'>, existingId?: string) => void;
  initialType?: TransactionType;
  editingTransaction?: Transaction | null;
  currency: CurrencyCode;
}

const INCOME_CATEGORIES: TransactionCategory[] = [
  'salary',
  'freelance',
  'dividend',
  'loan_interest',
  'loan_principal',
  'borrowing_received',
  'business_capital_return',
  'other',
];

const EXPENSE_CATEGORIES: TransactionCategory[] = [
  'groceries',
  'dining',
  'rent',
  'utility',
  'travel',
  'subscription',
  'health',
  'loan_emi',
  'insurance',
  'loan_disbursement',
  'debt_principal',
  'debt_interest',
  'investment',
  'other',
];

const TOP_EXPENSE_CHIPS: Array<{ cat: TransactionCategory; label: string; icon: React.ReactNode }> = [
  { cat: 'groceries', label: 'Groceries', icon: <ShoppingCart className="w-3.5 h-3.5" /> },
  { cat: 'dining', label: 'Dining', icon: <Utensils className="w-3.5 h-3.5" /> },
  { cat: 'rent', label: 'Rent', icon: <Home className="w-3.5 h-3.5" /> },
  { cat: 'utility', label: 'Utilities', icon: <Zap className="w-3.5 h-3.5" /> },
  { cat: 'travel', label: 'Travel', icon: <Car className="w-3.5 h-3.5" /> },
  { cat: 'health', label: 'Health', icon: <HeartPulse className="w-3.5 h-3.5" /> },
  { cat: 'loan_emi', label: 'Loan EMI', icon: <CreditCard className="w-3.5 h-3.5" /> },
  { cat: 'insurance', label: 'Insurance', icon: <Shield className="w-3.5 h-3.5" /> },
];

const TOP_INCOME_CHIPS: Array<{ cat: TransactionCategory; label: string; icon: React.ReactNode }> = [
  { cat: 'salary', label: 'Salary', icon: <Briefcase className="w-3.5 h-3.5" /> },
  { cat: 'freelance', label: 'Freelance', icon: <Sparkles className="w-3.5 h-3.5" /> },
  { cat: 'dividend', label: 'Dividend', icon: <HandCoins className="w-3.5 h-3.5" /> },
  { cat: 'loan_interest', label: 'Interest', icon: <Tag className="w-3.5 h-3.5" /> },
];

export const QuickAddModal: React.FC<QuickAddModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialType = 'expense',
  editingTransaction,
  currency,
}) => {
  const [type, setType] = useState<TransactionType>(initialType);
  const [amount, setAmount] = useState<string>('');
  const [title, setTitle] = useState<string>('');
  const [category, setCategory] = useState<TransactionCategory>('groceries');
  const [date, setDate] = useState<string>(getTodayIST());
  const [salaryPeriod, setSalaryPeriod] = useState<string>(getCurrentMonthKeyIST());
  const [fromAccount, setFromAccount] = useState<string>('');
  const [toAccount, setToAccount] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const [error, setError] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setIsSubmitting(false);
    setError('');
    if (editingTransaction) {
      setType(editingTransaction.type || 'expense');
      setAmount(editingTransaction.amount ? String(editingTransaction.amount) : '');
      setTitle(editingTransaction.title || '');
      setCategory(editingTransaction.category || 'other');
      setDate(editingTransaction.date || getTodayIST());
      setSalaryPeriod(editingTransaction.salaryPeriod || (editingTransaction.date || getTodayIST()).slice(0, 7));
      setFromAccount(editingTransaction.fromAccount || '');
      setToAccount(editingTransaction.toAccount || '');
      setNotes(editingTransaction.notes || '');
      setShowMoreOptions(Boolean(editingTransaction.id));
    } else {
      const today = getTodayIST();
      const startType = initialType || 'expense';
      setType(startType);
      setAmount('');
      setTitle('');
      setCategory(
        startType === 'income'
          ? 'salary'
          : startType === 'transfer'
          ? 'internal_transfer'
          : 'groceries'
      );
      setDate(today);
      setSalaryPeriod(today.slice(0, 7));
      setFromAccount('');
      setToAccount('');
      setNotes('');
      setShowMoreOptions(false);
    }
  }, [isOpen, editingTransaction, initialType]);

  if (!isOpen) return null;

  const isEditingExisting = Boolean(editingTransaction && editingTransaction.id);
  const todayStr = getTodayIST();
  const yesterdayStr = addDaysToDateOnly(todayStr, -1);

  const handleTypeSwitch = (newType: TransactionType) => {
    setType(newType);
    setError('');
    if (newType === 'income') {
      setCategory('salary');
    } else if (newType === 'expense') {
      setCategory('groceries');
    } else {
      setCategory('internal_transfer');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const parsedAmount = parseFloat(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Enter a valid amount greater than 0.');
      return;
    }
    if (!date) {
      setError('Select a valid transaction date.');
      return;
    }
    const resolvedTitle =
      title.trim() || CATEGORY_LABELS[category] || (type === 'transfer' ? 'Internal Transfer' : 'Transaction');

    setIsSubmitting(true);
    onSave(
      {
        type,
        category: type === 'transfer' ? 'internal_transfer' : category,
        title: resolvedTitle,
        amount: Math.round(parsedAmount * 100) / 100,
        date,
        salaryPeriod: type === 'income' && category === 'salary' ? salaryPeriod : undefined,
        fromAccount: type === 'transfer' ? fromAccount.trim() || undefined : undefined,
        toAccount: type === 'transfer' ? toAccount.trim() || undefined : undefined,
        notes: notes.trim() || undefined,
      },
      isEditingExisting ? editingTransaction!.id : undefined
    );

    onClose();
  };

  const numericAmount = Math.max(0, parseFloat(amount || '0') || 0);
  const sliderMax = currency === 'INR' ? 50000 : 2000;
  const sliderStep = currency === 'INR' ? 250 : 25;
  const amountPresets =
    currency === 'INR'
      ? [
          { label: '₹200', value: 200 },
          { label: '₹500', value: 500 },
          { label: '₹1,000', value: 1000 },
          { label: '₹5,000', value: 5000 },
          { label: '₹15,000', value: 15000 },
        ]
      : [
          { label: `${CURRENCY_SYMBOLS[currency]}25`, value: 25 },
          { label: `${CURRENCY_SYMBOLS[currency]}100`, value: 100 },
          { label: `${CURRENCY_SYMBOLS[currency]}500`, value: 500 },
          { label: `${CURRENCY_SYMBOLS[currency]}1,000`, value: 1000 },
        ];

  const submitLabel = isEditingExisting
    ? 'Update Transaction'
    : type === 'expense'
    ? 'Add Expense'
    : type === 'income'
    ? 'Add Income'
    : 'Save Transfer';

  return (
    <ModalSheet
      isOpen={isOpen}
      onClose={onClose}
      title={isEditingExisting ? 'Edit Transaction' : 'New Transaction'}
      subtitle="3-tap fast entry · Auto-dates to today"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-xl bg-[#FEE2E2] dark:bg-[#DC2626]/15 text-[#DC2626] dark:text-[#FB7185] border border-[#DC2626]/40 text-xs sm:text-sm font-semibold">
            {error}
          </div>
        )}

        {/* Click 1 (optional when opened from Income/Expense button): Type Selector */}
        <SegmentedTabs
          fullWidth
          value={type}
          onChange={handleTypeSwitch}
          options={[
            { value: 'expense', label: 'Expense' },
            { value: 'income', label: 'Income' },
            { value: 'transfer', label: 'Transfer' },
          ]}
        />

        {/* Hero Amount Field */}
        <div className="ft-well rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-[#6B7280] dark:text-[#94A3B8]">
              Amount ({currency})
            </label>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setDate(todayStr)}
                className={`ft-btn px-2 py-0.5 rounded-lg text-[11px] font-semibold border ${
                  date === todayStr
                    ? 'bg-[#0B1F3B] text-white border-[#0B1F3B] dark:bg-[#C9A24E] dark:text-[#0B1F3B]'
                    : 'bg-[#FFFFFF] dark:bg-[#111B2E] text-[#4B5563] dark:text-[#CBD5E1] border-[#0B1F3B]/12'
                }`}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setDate(yesterdayStr)}
                className={`ft-btn px-2 py-0.5 rounded-lg text-[11px] font-semibold border ${
                  date === yesterdayStr
                    ? 'bg-[#0B1F3B] text-white border-[#0B1F3B] dark:bg-[#C9A24E] dark:text-[#0B1F3B]'
                    : 'bg-[#FFFFFF] dark:bg-[#111B2E] text-[#4B5563] dark:text-[#CBD5E1] border-[#0B1F3B]/12'
                }`}
              >
                Yesterday
              </button>
            </div>
          </div>

          <div className="relative flex items-center">
            <span className="absolute left-3.5 text-2xl font-mono-numbers font-bold text-[#0B1F3B] dark:text-[#C9A24E]">
              {CURRENCY_SYMBOLS[currency]}
            </span>
            <input
              type="number"
              step="any"
              inputMode="decimal"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                setError('');
              }}
              placeholder="0"
              className="ft-input w-full h-14 pl-10 pr-4 rounded-xl text-2xl sm:text-3xl font-mono-numbers font-extrabold"
              autoFocus
              required
            />
          </div>

          {/* Click 2: Quick Amount Slider & One-Tap Presets */}
          <TactileSlider
            label="Quick Amount"
            value={Math.min(sliderMax, numericAmount)}
            min={0}
            max={sliderMax}
            step={sliderStep}
            onChange={(v) => {
              setAmount(v > 0 ? String(v) : '');
              setError('');
            }}
            formatValue={(v) => formatCurrency(v, currency, { notation: 'indian' })}
            presets={amountPresets}
          />
        </div>

        {/* Click 3: One-Tap Category Grid */}
        {type !== 'transfer' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-[#4B5563] dark:text-[#CBD5E1]">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as TransactionCategory)}
                aria-label="All categories"
                className="text-xs font-semibold text-[#0B1F3B] dark:text-[#C9A24E] bg-transparent focus:outline-none cursor-pointer"
              >
                {(type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {(type === 'income' ? TOP_INCOME_CHIPS : TOP_EXPENSE_CHIPS).map((item) => {
                const active = category === item.cat;
                return (
                  <button
                    key={item.cat}
                    type="button"
                    onClick={() => setCategory(item.cat)}
                    className={`ft-btn py-2 px-1.5 rounded-xl border text-[11px] font-semibold flex flex-col items-center justify-center gap-1 transition-all ${
                      active
                        ? 'bg-[#0B1F3B] text-white border-[#0B1F3B] dark:bg-[#C9A24E] dark:text-[#0B1F3B] shadow-[0_3px_10px_rgba(11,31,59,0.2)]'
                        : 'bg-[#FFFFFF] dark:bg-[#16233B] text-[#4B5563] dark:text-[#CBD5E1] border-[#0B1F3B]/12 dark:border-white/12 hover:border-[#0B1F3B]'
                    }`}
                  >
                    {item.icon}
                    <span className="truncate max-w-full">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Transfer Accounts */}
        {type === 'transfer' && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
                From Account
              </label>
              <input
                type="text"
                value={fromAccount}
                onChange={(e) => setFromAccount(e.target.value)}
                placeholder="e.g. HDFC Savings"
                className="ft-input w-full h-10 px-3 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
                To Account
              </label>
              <input
                type="text"
                value={toAccount}
                onChange={(e) => setToAccount(e.target.value)}
                placeholder="e.g. Cash Wallet"
                className="ft-input w-full h-10 px-3 rounded-xl text-sm"
              />
            </div>
          </div>
        )}

        {/* Optional Details Accordion (keeps default pop to 3-4 taps!) */}
        <div>
          <button
            type="button"
            onClick={() => setShowMoreOptions((v) => !v)}
            className="ft-btn w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-[#6B7280] dark:text-[#94A3B8] hover:bg-[#EDF1F7] dark:hover:bg-[#16233B]"
          >
            <span>Add note, custom date, or title (optional)</span>
            {showMoreOptions ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {showMoreOptions && (
            <div className="mt-2.5 space-y-3 pt-2 border-t border-[#0B1F3B]/8 dark:border-white/10">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#4B5563] dark:text-[#CBD5E1] mb-1">
                    Title
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={CATEGORY_LABELS[category] || 'Transaction'}
                    className="ft-input w-full h-10 px-3 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4B5563] dark:text-[#CBD5E1] mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="ft-input w-full h-10 px-3 rounded-xl text-sm font-mono-numbers"
                    required
                  />
                </div>
              </div>

              {type === 'income' && category === 'salary' && (
                <div>
                  <label className="block text-xs font-semibold text-[#4B5563] dark:text-[#CBD5E1] mb-1">
                    Earned Salary Period (Month)
                  </label>
                  <input
                    type="month"
                    value={salaryPeriod}
                    onChange={(e) => setSalaryPeriod(e.target.value)}
                    className="ft-input w-full h-10 px-3 rounded-xl text-sm font-mono-numbers"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#4B5563] dark:text-[#CBD5E1] mb-1">
                  Notes
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional reference details"
                  className="ft-input w-full h-10 px-3 rounded-xl text-sm"
                />
              </div>
            </div>
          )}
        </div>

        {/* Click 4: Instant Submit */}
        <Button
          type="submit"
          variant={type === 'expense' ? 'gold' : 'primary'}
          size="lg"
          disabled={isSubmitting}
          className="w-full"
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>{submitLabel}</span>
        </Button>
      </form>
    </ModalSheet>
  );
};
