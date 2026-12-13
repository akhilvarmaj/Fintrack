import React, { useState, useMemo } from 'react';
import {
  StickyNote,
  Plus,
  CheckCircle2,
  Clock,
  Calendar,
  Pencil,
  Trash2,
  MessageSquare,
  Send,
  ChevronDown,
  ChevronUp,
  Search,
  X,
} from 'lucide-react';
import { FinancialNote, NoteStatus, NotePriority, CurrencyCode } from '../types/finance';
import { formatCurrency } from '../utils/formatters';
import { formatFriendlyDate } from '../utils/dates';
import { ConfirmDialog, EmptyState, ModalSheet, SurfaceCard } from './ui/Primitives';

interface NotesTrackerViewProps {
  notes: FinancialNote[];
  currency: CurrencyCode;
  notation: 'indian' | 'standard';
  isPrivacyMode: boolean;
  onAddNote: (note: Omit<FinancialNote, 'id' | 'updatedAt'>) => void;
  onUpdateNote: (id: string, updates: Partial<FinancialNote>) => void;
  onDeleteNote: (id: string) => void;
}

export const NotesTrackerView: React.FC<NotesTrackerViewProps> = ({
  notes,
  currency,
  notation,
  isPrivacyMode,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
}) => {
  const [filter, setFilter] = useState<'all' | NoteStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<FinancialNote | null>(null);
  const [confirmDeleteNote, setConfirmDeleteNote] = useState<FinancialNote | null>(null);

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

  const fmt = (val: number) =>
    isPrivacyMode ? '••••••' : formatCurrency(val, currency, { notation });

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

    const parsedAmount = relatedAmount ? parseFloat(relatedAmount) : undefined;
    const validAmount =
      parsedAmount !== undefined && Number.isFinite(parsedAmount) && parsedAmount >= 0
        ? parsedAmount
        : undefined;

    if (editingNote) {
      onUpdateNote(editingNote.id, {
        title: title.trim(),
        content: content.trim(),
        status,
        priority,
        dueDate: dueDate || undefined,
        relatedAmount: validAmount,
        tags,
      });
    } else {
      onAddNote({
        title: title.trim(),
        content: content.trim(),
        status,
        priority,
        dueDate: dueDate || undefined,
        relatedAmount: validAmount,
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
    const nextStatus: NoteStatus =
      note.status === 'todo'
        ? 'in_progress'
        : note.status === 'in_progress'
        ? 'settled'
        : 'todo';
    onUpdateNote(note.id, { status: nextStatus });
  };

  const filteredNotes = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return notes.filter((n) => {
      if (filter !== 'all' && n.status !== filter) return false;
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        (n.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [notes, filter, searchQuery]);

  const settledCount = notes.filter((n) => n.status === 'settled').length;
  const progressPercent = notes.length > 0 ? Math.round((settledCount / notes.length) * 100) : 0;

  return (
    <div className="space-y-6 pb-24 lg:pb-10">
      {/* Header Progress Card */}
      <SurfaceCard className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="text-xs font-medium text-[#667085] dark:text-slate-400">
            Financial Notes & Follow-ups
          </div>
          <h2 className="text-xl font-semibold text-[#172033] dark:text-white">
            {settledCount} of {notes.length} settled
          </h2>
          <div className="flex items-center gap-3">
            <div className="w-40 h-2 rounded-full bg-[#F1F5F9] dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-[#159A72] transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <span className="text-xs font-mono-numbers font-semibold text-[#159A72]">
              {progressPercent}%
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={openNewNoteModal}
          className="ft-btn ft-btn-primary h-10 px-4 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>New Note</span>
        </button>
      </SurfaceCard>

      {/* Search + Status Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 flex items-center">
          <Search className="absolute left-3.5 w-4 h-4 text-[#667085]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search notes, borrower reminders, tags..."
            className="w-full h-11 pl-10 pr-9 bg-white dark:bg-[#111827] border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm text-[#172033] dark:text-white focus:outline-none focus:border-[#3B82F6]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-3 text-[#667085] hover:text-[#172033]"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-4 gap-1 p-1 bg-[#F1F5F9] dark:bg-slate-800 rounded-xl border border-[#E7EBF0] dark:border-slate-700">
          {[
            { key: 'all', label: 'All' },
            { key: 'todo', label: 'To Do' },
            { key: 'in_progress', label: 'Active' },
            { key: 'settled', label: 'Settled' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key as any)}
              className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                filter === tab.key
                  ? 'bg-white dark:bg-slate-700 text-[#172033] dark:text-white shadow-xs'
                  : 'text-[#667085] dark:text-slate-400'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Notes List */}
      <div className="space-y-3">
        {filteredNotes.length === 0 ? (
          <EmptyState
            icon={<StickyNote className="w-6 h-6" />}
            title={searchQuery ? 'No matching notes' : 'No financial notes yet'}
            description="Track follow-ups for loan interest promises, tax deadlines, or pending cash settlements."
            actionLabel={searchQuery ? undefined : 'Create First Note'}
            onAction={searchQuery ? undefined : openNewNoteModal}
          />
        ) : (
          filteredNotes.map((note) => {
            const isSettled = note.status === 'settled';
            const isInProgress = note.status === 'in_progress';

            return (
              <SurfaceCard
                key={note.id}
                className={`p-5 space-y-3 ${isSettled ? 'opacity-80' : ''}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => handleAdvanceStatus(note)}
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 transition-colors border ${
                        isSettled
                          ? 'bg-[#159A72] text-white border-[#159A72]'
                          : isInProgress
                          ? 'bg-blue-50 dark:bg-blue-500/15 text-[#3B82F6] border-[#3B82F6]/40'
                          : 'bg-[#F6F8FB] dark:bg-slate-800 text-[#667085] border-[#E7EBF0] dark:border-slate-700'
                      }`}
                      title="Advance status"
                      aria-label="Advance note status"
                    >
                      {isSettled ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : (
                        <Clock className="w-4 h-4" />
                      )}
                    </button>

                    <div className="min-w-0">
                      <h4
                        className={`text-sm sm:text-base font-semibold ${
                          isSettled
                            ? 'text-[#667085] line-through'
                            : 'text-[#172033] dark:text-white'
                        }`}
                      >
                        {note.title}
                      </h4>
                      {note.content && (
                        <p className="text-xs sm:text-sm text-[#667085] dark:text-slate-300 mt-1 leading-relaxed whitespace-pre-wrap">
                          {note.content}
                        </p>
                      )}
                    </div>
                  </div>

                  {note.relatedAmount !== undefined && (
                    <span className="text-sm font-mono-numbers font-semibold text-[#172033] dark:text-white shrink-0">
                      {fmt(note.relatedAmount)}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#E7EBF0] dark:border-slate-800 text-xs">
                  <div className="flex items-center gap-3 flex-wrap">
                    <span
                      className={`font-semibold ${
                        isSettled
                          ? 'text-[#159A72]'
                          : isInProgress
                          ? 'text-[#3B82F6]'
                          : 'text-[#667085] dark:text-slate-400'
                      }`}
                    >
                      {isSettled ? 'Settled' : isInProgress ? 'In Progress' : 'To Do'}
                    </span>

                    {note.priority === 'high' && (
                      <span className="text-[#DC5555] font-medium">High priority</span>
                    )}

                    {note.dueDate && (
                      <span className="text-[#667085] dark:text-slate-400 inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>Due {formatFriendlyDate(note.dueDate)}</span>
                      </span>
                    )}

                    {note.tags?.map((t) => (
                      <span key={t} className="text-[#667085] dark:text-slate-400">
                        #{t}
                      </span>
                    ))}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setActiveCommentNoteId(activeCommentNoteId === note.id ? null : note.id)
                      }
                      className="px-2.5 py-1.5 text-xs text-[#667085] dark:text-slate-300 hover:text-[#172033] dark:hover:text-white rounded-lg hover:bg-[#F1F5F9] dark:hover:bg-slate-800 flex items-center gap-1 font-medium"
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
                      type="button"
                      onClick={() => openEditModal(note)}
                      className="min-w-[36px] min-h-[36px] text-[#667085] hover:text-[#3B82F6] rounded-lg hover:bg-[#F1F5F9] dark:hover:bg-slate-800 flex items-center justify-center"
                      aria-label="Edit note"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteNote(note)}
                      className="min-w-[36px] min-h-[36px] text-[#667085] hover:text-[#DC5555] rounded-lg hover:bg-[#F1F5F9] dark:hover:bg-slate-800 flex items-center justify-center"
                      aria-label="Delete note"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {activeCommentNoteId === note.id && (
                  <div className="pt-3 border-t border-[#E7EBF0] dark:border-slate-800 space-y-2.5">
                    <div className="text-xs font-semibold text-[#172033] dark:text-slate-200">
                      Activity & Follow-up Log ({note.comments?.length || 0})
                    </div>

                    {note.comments && note.comments.length > 0 ? (
                      <div className="space-y-2 max-h-48 overflow-y-auto no-scrollbar">
                        {note.comments.map((comm) => (
                          <div
                            key={comm.id}
                            className="p-2.5 rounded-xl bg-[#F6F8FB] dark:bg-slate-800/60 border border-[#E7EBF0] dark:border-slate-700/60 text-xs"
                          >
                            <p className="text-[#172033] dark:text-slate-200 leading-relaxed">
                              {comm.text}
                            </p>
                            <span className="text-[11px] text-[#667085] dark:text-slate-400 mt-1 block">
                              {formatFriendlyDate(comm.createdAt)}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-[#667085] dark:text-slate-400">
                        No updates logged yet.
                      </p>
                    )}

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
                        placeholder="Add follow-up update..."
                        className="flex-1 h-10 px-3 bg-white dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-xs text-[#172033] dark:text-white focus:outline-none focus:border-[#3B82F6]"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddComment(note.id)}
                        className="ft-btn ft-btn-primary h-10 px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 shrink-0"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Post</span>
                      </button>
                    </div>
                  </div>
                )}
              </SurfaceCard>
            );
          })
        )}
      </div>

      {/* Add / Edit Note Modal */}
      <ModalSheet
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingNote ? 'Edit Note' : 'New Financial Note'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
              Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Follow up on Vikram's interest payment"
              className="w-full h-11 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm text-[#172033] dark:text-white focus:outline-none focus:border-[#3B82F6]"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
              Details
            </label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={3}
              placeholder="Context, reference numbers, next steps..."
              className="w-full p-3 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm text-[#172033] dark:text-white focus:outline-none focus:border-[#3B82F6] resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as NoteStatus)}
                className="w-full h-11 px-3 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm text-[#172033] dark:text-white focus:outline-none"
              >
                <option value="todo">To Do</option>
                <option value="in_progress">In Progress</option>
                <option value="settled">Settled</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as NotePriority)}
                className="w-full h-11 px-3 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm text-[#172033] dark:text-white focus:outline-none"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                Due Date
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full h-11 px-3 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm font-mono-numbers text-[#172033] dark:text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                Related Amount
              </label>
              <input
                type="number"
                step="any"
                value={relatedAmount}
                onChange={(e) => setRelatedAmount(e.target.value)}
                placeholder="0.00"
                className="w-full h-11 px-3 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm font-mono-numbers text-[#172033] dark:text-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
              Tags (comma separated)
            </label>
            <input
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="Lending, Bills, Tax"
              className="w-full h-11 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm text-[#172033] dark:text-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className="ft-btn ft-btn-primary w-full h-12 rounded-xl text-sm font-semibold flex items-center justify-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{editingNote ? 'Update Note' : 'Save Note'}</span>
          </button>
        </form>
      </ModalSheet>

      <ConfirmDialog
        isOpen={Boolean(confirmDeleteNote)}
        title="Delete Note?"
        message={confirmDeleteNote ? `Delete "${confirmDeleteNote.title}" permanently?` : ''}
        confirmLabel="Delete"
        onConfirm={() => {
          if (confirmDeleteNote) onDeleteNote(confirmDeleteNote.id);
          setConfirmDeleteNote(null);
        }}
        onCancel={() => setConfirmDeleteNote(null)}
      />
    </div>
  );
};
