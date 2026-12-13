import React, { useState, useEffect } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Transaction, TransactionType, TransactionCategory, CurrencyCode } from '../types/finance';
import { CATEGORY_LABELS, CURRENCY_SYMBOLS } from '../utils/formatters';
import { getTodayIST, getCurrentMonthKeyIST } from '../utils/dates';
import { ModalSheet } from './ui/Primitives';

interface QuickAddModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (transaction: Omit<Transaction, 'id' | 'createdAt'>, existingId?: string) => void;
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
  'rent',
  'utility',
  'groceries',
  'dining',
  'subscription',
  'health',
  'travel',
  'loan_disbursement',
  'debt_principal',
  'debt_interest',
  'investment',
  'other',
];

export const QuickAddModal: React.FC<QuickAddModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editingTransaction,
  currency,
}) => {
  // Always call hooks unconditionally before any early return
  const [type, setType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState<string>('');
  const [title, setTitle] = useState<string>('');
  const [category, setCategory] = useState<TransactionCategory>('groceries');
  const [date, setDate] = useState<string>(getTodayIST());
  const [salaryPeriod, setSalaryPeriod] = useState<string>(getCurrentMonthKeyIST());
  const [fromAccount, setFromAccount] = useState<string>('');
  const [toAccount, setToAccount] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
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
    } else {
      const today = getTodayIST();
      setType('expense');
      setAmount('');
      setTitle('');
      setCategory('groceries');
      setDate(today);
      setSalaryPeriod(today.slice(0, 7));
      setFromAccount('');
      setToAccount('');
      setNotes('');
    }
  }, [isOpen, editingTransaction]);

  if (!isOpen) return null;

  const isEditingExisting = Boolean(editingTransaction && editingTransaction.id);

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

  return (
    <ModalSheet
      isOpen={isOpen}
      onClose={onClose}
      title={isEditingExisting ? 'Edit Transaction' : 'New Transaction'}
      subtitle="Cash balances and reports update immediately"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-500/10 text-[#DC5555] border border-red-200 dark:border-red-500/30 text-xs sm:text-sm">
            {error}
          </div>
        )}

        {/* Segmented Type Selector */}
        <div className="grid grid-cols-3 gap-1 p-1 bg-[#F1F5F9] dark:bg-slate-800 rounded-xl">
          {[
            { key: 'expense', label: 'Expense' },
            { key: 'income', label: 'Income' },
            { key: 'transfer', label: 'Transfer' },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => handleTypeSwitch(item.key as TransactionType)}
              className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
                type === item.key
                  ? 'bg-white dark:bg-[#111827] text-[#172033] dark:text-white shadow-xs'
                  : 'text-[#667085] dark:text-slate-400'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Amount & Date Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
              Amount ({currency})
            </label>
            <div className="relative flex items-center">
              <span className="absolute left-3.5 text-lg font-mono-numbers font-semibold text-[#667085]">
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
                placeholder="0.00"
                className="w-full h-12 pl-9 pr-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-xl font-mono-numbers font-semibold text-[#172033] dark:text-white focus:outline-none focus:border-[#3B82F6]"
                autoFocus
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
              {category === 'salary' ? 'Actual Receipt Date' : 'Date'}
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full h-12 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm font-mono-numbers text-[#172033] dark:text-white focus:outline-none focus:border-[#3B82F6]"
              required
            />
          </div>
        </div>

        {/* Category (Only shown for Income or Expense) */}
        {type !== 'transfer' && (
          <div>
            <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as TransactionCategory)}
              className="w-full h-11 px-3 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm text-[#172033] dark:text-white focus:outline-none focus:border-[#3B82F6]"
            >
              {(type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Salary Period (Context-specific: only when Salary is selected) */}
        {type === 'income' && category === 'salary' && (
          <div>
            <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
              Earned Salary Period (Month)
            </label>
            <input
              type="month"
              value={salaryPeriod}
              onChange={(e) => setSalaryPeriod(e.target.value)}
              className="w-full h-11 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm font-mono-numbers text-[#172033] dark:text-white focus:outline-none focus:border-[#3B82F6]"
            />
            <p className="text-[11px] text-[#667085] dark:text-slate-400 mt-1">
              Cash balance updates on the actual receipt date above; salary reports can group by either date or earned period.
            </p>
          </div>
        )}

        {/* Transfer Accounts (Context-specific: only when Transfer is selected) */}
        {type === 'transfer' && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                From Account
              </label>
              <input
                type="text"
                value={fromAccount}
                onChange={(e) => setFromAccount(e.target.value)}
                placeholder="e.g. HDFC Savings"
                className="w-full h-11 px-3 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm text-[#172033] dark:text-white focus:outline-none focus:border-[#3B82F6]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                To Account
              </label>
              <input
                type="text"
                value={toAccount}
                onChange={(e) => setToAccount(e.target.value)}
                placeholder="e.g. Cash Wallet"
                className="w-full h-11 px-3 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm text-[#172033] dark:text-white focus:outline-none focus:border-[#3B82F6]"
              />
            </div>
          </div>
        )}

        {/* Description */}
        <div>
          <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
            Description
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              type === 'income'
                ? 'e.g. December Salary, Consulting Fee'
                : type === 'transfer'
                ? 'e.g. Bank to Cash ATM Withdrawal'
                : 'e.g. Groceries, Electricity Bill, Rent'
            }
            className="w-full h-11 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm text-[#172033] dark:text-white focus:outline-none focus:border-[#3B82F6]"
          />
        </div>

        {/* Notes */}
        <div>
          <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
            Notes (Optional)
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Reference number or details"
            className="w-full h-11 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm text-[#172033] dark:text-white focus:outline-none focus:border-[#3B82F6]"
          />
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="ft-btn ft-btn-primary w-full h-12 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>{isEditingExisting ? 'Update Transaction' : 'Save Transaction'}</span>
        </button>
      </form>
    </ModalSheet>
  );
};
