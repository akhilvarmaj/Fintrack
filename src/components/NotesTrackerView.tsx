import React, { useState } from 'react';
import {
  StickyNote,
  Plus,
  CheckCircle2,
  Clock,
  Calendar,
  X,
  Edit2,
  Trash2,
  MessageSquare,
  Send,
  ChevronDown,
  ChevronUp,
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

  const [activeCommentNoteId, setActiveCommentNoteId] = useState<string | null>(null);
  const [commentInput, setCommentInput] = useState('');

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
        comments: [],
      });
    }

    setIsModalOpen(false);
  };

  const handleAddComment = (noteId: string) => {
    if (!commentInput.trim()) return;
    const note = notes.find((n) => n.id === noteId);
    if (!note) return;

    const newComment = {
      id: `comm-${Date.now()}`,
      text: commentInput.trim(),
      createdAt: new Date().toISOString(),
    };

    onUpdateNote(noteId, {
      comments: [...(note.comments || []), newComment],
    });
    setCommentInput('');
  };

  const handleAdvanceStatus = (note: FinancialNote) => {
    let nextStatus: NoteStatus = 'in_progress';
    if (note.status === 'todo') nextStatus = 'in_progress';
    else if (note.status === 'in_progress') {
      nextStatus = 'settled';
      try {
        confetti({ particleCount: 35, spread: 50, colors: ['#059669', '#34D399'] });
      } catch {}
    } else {
      nextStatus = 'todo';
    }
    onUpdateNote(note.id, { status: nextStatus });
  };

  const filteredNotes = notes.filter((n) => {
    if (filter === 'all') return true;
    return n.status === filter;
  });

  const settledCount = notes.filter((n) => n.status === 'settled').length;
  const progressPercent = notes.length > 0 ? Math.round((settledCount / notes.length) * 100) : 0;

  return (
    <div className="space-y-4 pb-24 animate-fadeIn">
      {/* Header Progress Card */}
      <div className="app-card rounded-3xl p-6 relative overflow-hidden">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs uppercase font-bold text-slate-500 dark:text-slate-400 block tracking-wider">
              Financial Action Pad & Notes
            </span>
            <h2 className="text-xl sm:text-2xl font-bold font-display text-slate-900 dark:text-white mt-1">
              {settledCount} of {notes.length} Settled
            </h2>
            <div className="flex items-center gap-3 mt-2.5">
              <div className="w-36 h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-cyan-500 transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <span className="text-xs sm:text-sm font-mono font-bold text-emerald-600 dark:text-emerald-400">
                {progressPercent}% Complete
              </span>
            </div>
          </div>

          <button
            onClick={openNewNoteModal}
            className="btn-3d btn-3d-cyan px-4 py-3 rounded-2xl text-xs sm:text-sm font-bold flex items-center gap-1.5 shrink-0"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>New Note</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="grid grid-cols-4 gap-1.5 p-1.5 bg-slate-100 dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700/60">
        {[
          { key: 'all', label: 'All' },
          { key: 'todo', label: 'To Do' },
          { key: 'in_progress', label: 'In Progress' },
          { key: 'settled', label: 'Settled' },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setFilter(tab.key as any)}
            className={`py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
              filter === tab.key
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Notes List */}
      <div className="space-y-3">
        {filteredNotes.length === 0 ? (
          <div className="app-card p-10 rounded-3xl text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-cyan-50 dark:bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 flex items-center justify-center mx-auto">
              <StickyNote className="w-7 h-7" />
            </div>
            <div>
              <h4 className="text-base font-bold text-slate-900 dark:text-white">
                No Financial Notes Yet
              </h4>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                Write down follow-ups for interest payments, tax tasks, or pending loan discussions.
              </p>
            </div>
            <button
              onClick={openNewNoteModal}
              className="btn-3d btn-3d-cyan px-5 py-3 rounded-2xl text-sm font-bold inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Create First Note</span>
            </button>
          </div>
        ) : (
          filteredNotes.map((note) => {
            const isSettled = note.status === 'settled';
            const isInProgress = note.status === 'in_progress';

            return (
              <div
                key={note.id}
                className={`app-card p-5 rounded-2xl space-y-3 transition ${
                  isSettled ? 'opacity-80' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <button
                      onClick={() => handleAdvanceStatus(note)}
                      className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 mt-0.5 transition border ${
                        isSettled
                          ? 'bg-emerald-500 text-white border-emerald-500'
                          : isInProgress
                          ? 'bg-cyan-50 dark:bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 border-cyan-400'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-400 border-slate-300 dark:border-slate-700'
                      }`}
                      title="Tap to advance status"
                    >
                      {isSettled ? (
                        <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                      ) : (
                        <Clock className="w-4 h-4" />
                      )}
                    </button>

                    <div>
                      <h4
                        className={`text-sm sm:text-base font-bold ${
                          isSettled
                            ? 'text-slate-400 line-through'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {note.title}
                      </h4>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1 leading-relaxed whitespace-pre-wrap">
                        {note.content}
                      </p>
                    </div>
                  </div>

                  {note.relatedAmount && (
                    <span className="text-sm font-mono font-bold text-slate-900 dark:text-white shrink-0">
                      {isPrivacyMode ? '••••' : formatCurrency(note.relatedAmount, currency)}
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between pt-2.5 border-t border-slate-200 dark:border-slate-800 text-xs">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`font-semibold px-2.5 py-0.5 rounded-full ${
                        isSettled
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400'
                          : isInProgress
                          ? 'bg-cyan-50 text-cyan-700 dark:bg-cyan-500/10 dark:text-cyan-400'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {note.status === 'settled'
                        ? 'Settled'
                        : note.status === 'in_progress'
                        ? 'In Progress'
                        : 'To Do'}
                    </span>

                    {note.dueDate && (
                      <span className="text-slate-500 flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>Due {formatFriendlyDate(note.dueDate)}</span>
                      </span>
                    )}

                    {note.tags?.map((t) => (
                      <span key={t} className="text-slate-500">
                        #{t}
                      </span>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() =>
                        setActiveCommentNoteId(
                          activeCommentNoteId === note.id ? null : note.id
                        )
                      }
                      className="px-2 py-1 text-xs text-slate-600 dark:text-slate-300 hover:text-cyan-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 font-medium transition"
                      title="View & Add Comments"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>{note.comments?.length || 0}</span>
                      {activeCommentNoteId === note.id ? (
                        <ChevronUp className="w-3 h-3" />
                      ) : (
                        <ChevronDown className="w-3 h-3" />
                      )}
                    </button>
                    <button
                      onClick={() => openEditModal(note)}
                      className="p-1.5 text-slate-400 hover:text-cyan-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                      title="Edit"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => onDeleteNote(note.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Collapsible Comments & Progress Thread */}
                {activeCommentNoteId === note.id && (
                  <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800 space-y-2.5 animate-fadeIn">
                    <div className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                      <span>Comments & Activity History ({note.comments?.length || 0})</span>
                    </div>

                    {/* Comment list */}
                    {note.comments && note.comments.length > 0 ? (
                      <div className="space-y-2 max-h-48 overflow-y-auto no-scrollbar pr-1">
                        {note.comments.map((comm) => (
                          <div
                            key={comm.id}
                            className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 text-xs"
                          >
                            <p className="text-slate-800 dark:text-slate-200 leading-relaxed font-medium">
                              {comm.text}
                            </p>
                            <span className="text-[11px] text-slate-400 dark:text-slate-500 mt-1 block">
                              {formatFriendlyDate(comm.createdAt)}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400 dark:text-slate-500 py-1 italic">
                        No comments yet. Add follow-up remarks, call records, or task progress notes below.
                      </p>
                    )}

                    {/* Add comment inline form */}
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="text"
                        value={activeCommentNoteId === note.id ? commentInput : ''}
                        onChange={(e) => setCommentInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddComment(note.id);
                          }
                        }}
                        placeholder="Write a progress comment or note..."
                        className="flex-1 h-9 px-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddComment(note.id)}
                        className="btn-3d btn-3d-cyan h-9 px-3 rounded-xl text-xs font-bold flex items-center gap-1 shrink-0"
                      >
                        <Send className="w-3 h-3" />
                        <span>Post</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 dark:bg-black/80 backdrop-blur-md p-4">
          <div className="w-full max-w-sm app-card rounded-3xl p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {editingNote ? 'Edit Financial Note' : 'Create Financial Note'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="pt-4 space-y-3.5">
              <div>
                <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Title
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Follow up on Vikram's loan interest credit"
                  className="w-full h-11 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Details & Context
                </label>
                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  rows={3}
                  placeholder="Add specific bank info, checklist items, or notes"
                  className="w-full p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as NoteStatus)}
                    className="w-full h-11 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none"
                  >
                    <option value="todo">To Do</option>
                    <option value="in_progress">In Progress</option>
                    <option value="settled">Settled / Done</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Priority
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as NotePriority)}
                    className="w-full h-11 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High Priority</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Due Date
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full h-11 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Related Amount
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={relatedAmount}
                    onChange={(e) => setRelatedAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full h-11 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Tags (Comma separated)
                </label>
                <input
                  type="text"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="Lending, Bills, Urgent"
                  className="w-full h-11 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="btn-3d btn-3d-cyan w-full py-3.5 rounded-xl text-sm font-bold flex items-center justify-center gap-1.5"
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
