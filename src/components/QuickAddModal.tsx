import React, { useState, useEffect } from 'react';
import { X, ArrowDownRight, ArrowUpRight, Calendar, Tag, FileText, CheckCircle2 } from 'lucide-react';
import { Transaction, TransactionType, TransactionCategory, CurrencyCode } from '../types/finance';
import { CATEGORY_LABELS, CURRENCY_SYMBOLS } from '../utils/formatters';

interface QuickAddModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (transaction: Omit<Transaction, 'id' | 'createdAt'>, existingId?: string) => void;
  editingTransaction?: Transaction | null;
  currency: CurrencyCode;
}

export const QuickAddModal: React.FC<QuickAddModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editingTransaction,
  currency,
}) => {
  const [type, setType] = useState<TransactionType>(editingTransaction?.type || 'expense');
  const [amount, setAmount] = useState<string>(editingTransaction ? String(editingTransaction.amount) : '');
  const [title, setTitle] = useState<string>(editingTransaction?.title || '');
  const [category, setCategory] = useState<TransactionCategory>(
    editingTransaction?.category || (type === 'income' ? 'salary' : 'rent')
  );
  const [date, setDate] = useState<string>(
    editingTransaction?.date || new Date().toISOString().split('T')[0]
  );
  const [notes, setNotes] = useState<string>(editingTransaction?.notes || '');
  const [error, setError] = useState<string>('');

  useEffect(() => {
    if (isOpen) {
      setType(editingTransaction?.type || 'expense');
      setAmount(editingTransaction ? String(editingTransaction.amount) : '');
      setTitle(editingTransaction?.title || '');
      setCategory(
        editingTransaction?.category ||
          (editingTransaction?.type === 'income' ? 'salary' : 'rent')
      );
      setDate(editingTransaction?.date || new Date().toISOString().split('T')[0]);
      setNotes(editingTransaction?.notes || '');
      setError('');
    }
  }, [isOpen, editingTransaction]);

  const incomeCategories: TransactionCategory[] = [
    'salary',
    'dividend',
    'loan_interest',
    'loan_principal',
    'freelance',
    'other',
  ];

  const expenseCategories: TransactionCategory[] = [
    'rent',
    'utility',
    'subscription',
    'groceries',
    'dining',
    'health',
    'travel',
    'investment',
    'other',
  ];

  const handleTypeSwitch = (newType: TransactionType) => {
    setType(newType);
    if (newType === 'income') {
      setCategory('salary');
    } else {
      setCategory('rent');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setError('Please enter a valid amount greater than 0');
      return;
    }
    if (!title.trim()) {
      setError('Please enter a description or payee name');
      return;
    }

    onSave(
      {
        type,
        category,
        title: title.trim(),
        amount: parsedAmount,
        date,
        notes: notes.trim() || undefined,
      },
      editingTransaction?.id
    );

    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 dark:bg-black/80 backdrop-blur-md p-0 sm:p-4">
      <div className="w-full max-w-lg app-card rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-base sm:text-lg font-bold font-display text-slate-900 dark:text-white">
              {editingTransaction ? 'Edit Transaction' : 'Log New Transaction'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Update your income, dividends, loans, or daily expenses
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 flex items-center justify-center transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto no-scrollbar space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 text-xs sm:text-sm">
              {error}
            </div>
          )}

          {/* Type Segmented Selector */}
          <div className="grid grid-cols-2 gap-2 p-1.5 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => handleTypeSwitch('income')}
              className={`py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition ${
                type === 'income'
                  ? 'btn-3d btn-3d-emerald text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <ArrowDownRight className="w-4 h-4" />
              Income Inflow
            </button>
            <button
              type="button"
              onClick={() => handleTypeSwitch('expense')}
              className={`py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition ${
                type === 'expense'
                  ? 'btn-3d btn-3d-amber text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <ArrowUpRight className="w-4 h-4" />
              Expense Outflow
            </button>
          </div>

          {/* Amount Input with big numeric font */}
          <div>
            <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Amount
            </label>
            <div className="relative flex items-center">
              <span className="absolute left-4 text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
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
                className="w-full h-14 pl-12 pr-4 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-2xl sm:text-3xl font-bold font-mono text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                autoFocus
              />
            </div>
          </div>

          {/* Title */}
          <div>
            <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Title / Description
            </label>
            <div className="relative flex items-center">
              <FileText className="absolute left-3.5 w-5 h-5 text-slate-400" />
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setError('');
                }}
                placeholder={
                  type === 'income'
                    ? 'e.g. October Salary / Cafe Dividend'
                    : 'e.g. House Rent / BESCOM Power Bill'
                }
                className="w-full h-12 pl-11 pr-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Category Picker */}
          <div>
            <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
              <Tag className="w-4 h-4" /> Category
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-36 overflow-y-auto no-scrollbar p-1">
              {(type === 'income' ? incomeCategories : expenseCategories).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-3 py-2 rounded-xl text-xs sm:text-sm font-medium text-left truncate border transition ${
                    category === cat
                      ? 'bg-emerald-50 border-emerald-400 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300 font-bold'
                      : 'bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {CATEGORY_LABELS[cat] || cat}
                </button>
              ))}
            </div>
          </div>

          {/* Date Picker */}
          <div>
            <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
              <Calendar className="w-4 h-4" /> Date
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full h-12 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono text-slate-900 dark:text-white focus:outline-none"
            />
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Additional Notes (Optional)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="e.g. Credited via HDFC IMPS, ref #88123"
              className="w-full p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none resize-none"
            />
          </div>

          {/* Submit CTA */}
          <div className="pt-2">
            <button
              type="submit"
              className={`btn-3d w-full py-3.5 rounded-2xl text-sm font-bold flex items-center justify-center gap-2 ${
                type === 'income' ? 'btn-3d-emerald' : 'btn-3d-amber'
              }`}
            >
              <CheckCircle2 className="w-5 h-5 stroke-[2.5]" />
              <span>{editingTransaction ? 'Update Transaction' : 'Save Record'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
