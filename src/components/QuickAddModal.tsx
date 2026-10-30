import React, { useState } from 'react';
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
  if (!isOpen) return null;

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
      setError('Please enter a description or title');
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

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-0 sm:p-4">
      <div className="w-full max-w-lg obsidian-card rounded-t-3xl sm:rounded-3xl border border-white/[0.09] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col animate-slideUp">
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/[0.07] flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold font-display text-white">
              {editingTransaction ? 'Edit Transaction' : 'Log New Transaction'}
            </h2>
            <p className="text-[11px] text-slate-400">
              Update your income, dividends, loans, or daily expenses
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto no-scrollbar space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs">
              {error}
            </div>
          )}

          {/* Type Segmented Selector */}
          <div className="grid grid-cols-2 gap-2 p-1 bg-slate-900/90 rounded-2xl border border-white/[0.06]">
            <button
              type="button"
              onClick={() => handleTypeSwitch('income')}
              className={`py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                type === 'income'
                  ? 'btn-3d btn-3d-emerald text-slate-950 font-black'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <ArrowDownRight className="w-4 h-4" />
              Income Inflow
            </button>
            <button
              type="button"
              onClick={() => handleTypeSwitch('expense')}
              className={`py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                type === 'expense'
                  ? 'btn-3d btn-3d-amber text-slate-950 font-black'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <ArrowUpRight className="w-4 h-4" />
              Expense Outflow
            </button>
          </div>

          {/* Amount Input with big numeric font */}
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1.5">Amount</label>
            <div className="relative flex items-center">
              <span className="absolute left-4 text-xl font-bold font-mono text-emerald-400">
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
                className="w-full h-14 pl-12 pr-4 bg-slate-900/80 border border-white/[0.09] rounded-2xl text-2xl font-bold font-mono text-white focus:outline-none focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/30 transition placeholder-slate-600"
                autoFocus
              />
            </div>
          </div>

          {/* Title / Description */}
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1.5">
              Title / Payee / Description
            </label>
            <div className="relative flex items-center">
              <FileText className="absolute left-3.5 w-4 h-4 text-slate-500" />
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setError('');
                }}
                placeholder={
                  type === 'income'
                    ? 'e.g. October Tech Salary / Urban Cafe Dividend'
                    : 'e.g. House Rent / BESCOM Electricity Bill'
                }
                className="w-full h-11 pl-10 pr-3 bg-slate-900/80 border border-white/[0.09] rounded-xl text-xs font-medium text-white focus:outline-none focus:border-cyan-500/50 transition placeholder-slate-600"
              />
            </div>
          </div>

          {/* Category Picker */}
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1.5 flex items-center gap-1">
              <Tag className="w-3.5 h-3.5" /> Category
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-36 overflow-y-auto no-scrollbar p-1">
              {(type === 'income' ? incomeCategories : expenseCategories).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-3 py-2 rounded-xl text-[11px] font-medium text-left truncate border transition-all ${
                    category === cat
                      ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300 font-semibold'
                      : 'bg-slate-900/60 border-white/[0.05] text-slate-400 hover:text-white'
                  }`}
                >
                  {CATEGORY_LABELS[cat] || cat}
                </button>
              ))}
            </div>
          </div>

          {/* Date Picker */}
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1.5 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" /> Date
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full h-11 px-3 bg-slate-900/80 border border-white/[0.09] rounded-xl text-xs font-mono text-white focus:outline-none focus:border-emerald-500/50 transition"
            />
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1.5">
              Additional Notes (Optional)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="e.g. Credited via HDFC IMPS, transaction ref #88123"
              className="w-full p-3 bg-slate-900/80 border border-white/[0.09] rounded-xl text-xs text-white placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 resize-none transition"
            />
          </div>

          {/* Submit CTA */}
          <div className="pt-2">
            <button
              type="submit"
              className={`btn-3d w-full py-3.5 rounded-2xl text-xs font-bold text-slate-950 flex items-center justify-center gap-2 ${
                type === 'income' ? 'btn-3d-emerald' : 'btn-3d-amber'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
              {editingTransaction ? 'Update Transaction' : 'Save Record'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
