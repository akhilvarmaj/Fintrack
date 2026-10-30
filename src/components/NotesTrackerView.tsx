import React, { useState } from 'react';
import {
  StickyNote,
  Plus,
  CheckCircle2,
  Clock,
  AlertCircle,
  Tag,
  Calendar,
  X,
  Edit2,
  Trash2,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { FinancialNote, NoteStatus, NotePriority, CurrencyCode } from '../types/finance';
import { formatCurrency, formatFriendlyDate } from '../utils/formatters';

interface NotesTrackerViewProps {
  notes: FinancialNote[];
  currency: CurrencyCode;
  isPrivacyMode: boolean;
  onAddNote: (note: Omit<FinancialNote, 'id' | 'updatedAt'>) => void;
  onUpdateNote: (id: string, updates: Partial<FinancialNote>) => void;
  onDeleteNote: (id: string) => void;
}

export const NotesTrackerView: React.FC<NotesTrackerViewProps> = ({
  notes,
  currency,
  isPrivacyMode,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
}) => {
  const [filter, setFilter] = useState<'all' | NoteStatus>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<FinancialNote | null>(null);

  // Form
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [status, setStatus] = useState<NoteStatus>('todo');
  const [priority, setPriority] = useState<NotePriority>('medium');
  const [dueDate, setDueDate] = useState('');
  const [relatedAmount, setRelatedAmount] = useState('');
  const [tagsInput, setTagsInput] = useState('');

  const openNewNoteModal = () => {
    setEditingNote(null);
    setTitle('');
    setContent('');
    setStatus('todo');
    setPriority('medium');
    setDueDate('');
    setRelatedAmount('');
    setTagsInput('');
    setIsModalOpen(true);
  };

  const openEditModal = (note: FinancialNote) => {
    setEditingNote(note);
    setTitle(note.title);
    setContent(note.content);
    setStatus(note.status);
    setPriority(note.priority);
    setDueDate(note.dueDate || '');
    setRelatedAmount(note.relatedAmount ? String(note.relatedAmount) : '');
    setTagsInput(note.tags?.join(', ') || '');
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const tags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const amount = relatedAmount ? parseFloat(relatedAmount) : undefined;

    if (editingNote) {
      onUpdateNote(editingNote.id, {
        title: title.trim(),
        content: content.trim(),
        status,
        priority,
        dueDate: dueDate || undefined,
        relatedAmount: isNaN(amount || 0) ? undefined : amount,
        tags,
      });
    } else {
      onAddNote({
        title: title.trim(),
        content: content.trim(),
        status,
        priority,
        dueDate: dueDate || undefined,
        relatedAmount: isNaN(amount || 0) ? undefined : amount,
        tags,
      });
    }

    setIsModalOpen(false);
  };

  // Status Stepper: todo -> in_progress -> settled
  const handleAdvanceStatus = (note: FinancialNote) => {
    let nextStatus: NoteStatus = 'in_progress';
    if (note.status === 'todo') nextStatus = 'in_progress';
    else if (note.status === 'in_progress') {
      nextStatus = 'settled';
      try {
        confetti({ particleCount: 35, spread: 50, colors: ['#10B981', '#34D399'] });
      } catch {}
    } else {
      nextStatus = 'todo';
    }
    onUpdateNote(note.id, { status: nextStatus });
  };

  // Filter
  const filteredNotes = notes.filter((n) => {
    if (filter === 'all') return true;
    return n.status === filter;
  });

  const settledCount = notes.filter((n) => n.status === 'settled').length;
  const progressPercent = notes.length > 0 ? Math.round((settledCount / notes.length) * 100) : 0;

  return (
    <div className="space-y-4 pb-24 animate-fadeIn">
      {/* Header Progress Card */}
      <div className="obsidian-card rounded-3xl p-5 border border-white/[0.08] relative overflow-hidden">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-[10px] uppercase font-semibold text-slate-400 block tracking-wider">
              Financial Action Pad & Notes
            </span>
            <h2 className="text-xl font-bold font-display text-white mt-0.5">
              {settledCount} of {notes.length} Settled
            </h2>
            <div className="flex items-center gap-2 mt-2">
              <div className="w-32 h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-cyan-500 transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <span className="text-[11px] font-mono font-bold text-emerald-400">
                {progressPercent}% Done
              </span>
            </div>
          </div>

          <button
            onClick={openNewNoteModal}
            className="btn-3d btn-3d-cyan px-3.5 py-2.5 rounded-2xl text-xs font-bold text-slate-950 flex items-center gap-1.5 shrink-0"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>New Note</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="grid grid-cols-4 gap-1 p-1 bg-slate-900/90 rounded-2xl border border-white/[0.06]">
        {[
          { key: 'all', label: 'All' },
          { key: 'todo', label: 'To Do' },
          { key: 'in_progress', label: 'In Progress' },
          { key: 'settled', label: 'Settled' },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setFilter(tab.key as any)}
            className={`py-1.5 rounded-xl text-xs font-medium transition-all ${
              filter === tab.key
                ? 'bg-cyan-500/20 text-cyan-300 font-semibold border border-cyan-500/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Notes List */}
      <div className="space-y-3">
        {filteredNotes.length === 0 ? (
          <div className="obsidian-card p-8 rounded-2xl text-center border border-white/[0.05]">
            <p className="text-xs text-slate-400">No financial notes in this category.</p>
          </div>
        ) : (
          filteredNotes.map((note) => {
            const isSettled = note.status === 'settled';
            const isInProgress = note.status === 'in_progress';

            return (
              <div
                key={note.id}
                className={`obsidian-card p-4 rounded-2xl border transition-all space-y-3 ${
                  isSettled
                    ? 'border-emerald-500/20 bg-emerald-950/10 opacity-75'
                    : isInProgress
                    ? 'border-cyan-500/30 bg-cyan-950/15'
                    : 'border-white/[0.06]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    {/* Status Stepper Button */}
                    <button
                      onClick={() => handleAdvanceStatus(note)}
                      className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 mt-0.5 transition-colors border ${
                        isSettled
                          ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                          : isInProgress
                          ? 'bg-cyan-500/20 text-cyan-400 border-cyan-500/40'
                          : 'bg-slate-800 text-slate-400 border-slate-700 hover:border-slate-500'
                      }`}
                      title="Tap to change status"
                    >
                      {isSettled ? (
                        <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                      ) : (
                        <Clock className="w-3.5 h-3.5" />
                      )}
                    </button>

                    <div>
                      <h4
                        className={`text-xs font-bold ${
                          isSettled ? 'text-slate-400 line-through' : 'text-white'
                        }`}
                      >
                        {note.title}
                      </h4>
                      <p className="text-[11px] text-slate-400 mt-1 leading-relaxed whitespace-pre-wrap">
                        {note.content}
                      </p>
                    </div>
                  </div>

                  {note.relatedAmount && (
                    <span className="text-xs font-mono font-bold text-white shrink-0">
                      {isPrivacyMode ? '••••' : formatCurrency(note.relatedAmount, currency)}
                    </span>
                  )}
                </div>

                {/* Footer Badges & Date */}
                <div className="flex items-center justify-between pt-2 border-t border-white/[0.04] text-[10px]">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`font-semibold px-2 py-0.5 rounded-full ${
                        isSettled
                          ? 'bg-emerald-500/10 text-emerald-400'
                          : isInProgress
                          ? 'bg-cyan-500/10 text-cyan-400'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {note.status === 'settled'
                        ? 'Settled'
                        : note.status === 'in_progress'
                        ? 'In Progress'
                        : 'To Do'}
                    </span>

                    {note.dueDate && (
                      <span className="text-slate-400 flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-slate-400" />
                        <span>Due {formatFriendlyDate(note.dueDate)}</span>
                      </span>
                    )}

                    {note.tags?.map((t) => (
                      <span key={t} className="text-slate-400">
                        #{t}
                      </span>
                    ))}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => openEditModal(note)}
                      className="p-1.5 text-slate-400 hover:text-cyan-400 rounded-lg"
                      title="Edit"
                    >
                      <Edit2 className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => onDeleteNote(note.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-400 rounded-lg"
                      title="Delete"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
          <div className="w-full max-w-sm obsidian-card rounded-3xl p-5 border border-slate-700 shadow-2xl animate-slideUp">
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
              <h3 className="text-sm font-bold text-white">
                {editingNote ? 'Edit Financial Note' : 'Create Financial Note'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="w-7 h-7 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="pt-3 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Follow up on Vikram's loan interest credit"
                  className="w-full h-10 px-3 bg-slate-900/80 border border-white/[0.09] rounded-xl text-xs text-white focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Details & Context</label>
                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  rows={3}
                  placeholder="Add specific bank info, checklist items, or notes"
                  className="w-full p-2.5 bg-slate-900/80 border border-white/[0.09] rounded-xl text-xs text-white focus:outline-none resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as NoteStatus)}
                    className="w-full h-10 px-2.5 bg-slate-900/80 border border-white/[0.09] rounded-xl text-xs text-white focus:outline-none"
                  >
                    <option value="todo">To Do</option>
                    <option value="in_progress">In Progress</option>
                    <option value="settled">Settled / Done</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Priority</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as NotePriority)}
                    className="w-full h-10 px-2.5 bg-slate-900/80 border border-white/[0.09] rounded-xl text-xs text-white focus:outline-none"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High Priority</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Due Date</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full h-10 px-2.5 bg-slate-900/80 border border-white/[0.09] rounded-xl text-xs font-mono text-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Related Amount</label>
                  <input
                    type="number"
                    step="any"
                    value={relatedAmount}
                    onChange={(e) => setRelatedAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full h-10 px-2.5 bg-slate-900/80 border border-white/[0.09] rounded-xl text-xs font-mono text-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Tags (Comma separated)</label>
                <input
                  type="text"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="Lending, Bills, Urgent"
                  className="w-full h-10 px-3 bg-slate-900/80 border border-white/[0.09] rounded-xl text-xs text-white focus:outline-none"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="btn-3d btn-3d-cyan w-full py-3 rounded-xl text-xs font-bold text-slate-950 flex items-center justify-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                  <span>{editingNote ? 'Update Note' : 'Save Note'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
