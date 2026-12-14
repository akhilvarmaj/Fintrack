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
import { Button, ConfirmDialog, EmptyState, ModalSheet, SurfaceCard } from './ui/Primitives';
import { RadialDial, SegmentedTabs } from './ui/InteractiveControls';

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
        (n.category && n.category.toLowerCase().includes(q)) ||
        (n.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [notes, filter, searchQuery]);

  const settledCount = notes.filter((n) => n.status === 'settled').length;
  const progressPercent = notes.length > 0 ? Math.round((settledCount / notes.length) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header Progress Card */}
      <SurfaceCard className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-5">
          <RadialDial
            value={progressPercent}
            min={0}
            max={100}
            size={104}
            strokeWidth={9}
            label="Settled"
            displayValue={`${progressPercent}%`}
            accentColor="#C9A24E"
          />
          <div className="space-y-1">
            <div className="text-xs font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#94A3B8]">
              Financial Notes &amp; Follow-ups
            </div>
            <h2 className="text-xl sm:text-2xl font-display font-bold tracking-tight text-[#111827] dark:text-[#F8FAFC]">
              {settledCount} of {notes.length} settled
            </h2>
            <p className="text-xs text-[#4B5563] dark:text-[#CBD5E1]">
              Tap any status icon to cycle To Do, Active, or Settled
            </p>
          </div>
        </div>

        <Button
          variant="gold"
          size="md"
          onClick={openNewNoteModal}
          className="self-start sm:self-auto"
        >
          <Plus className="w-4 h-4 stroke-[2.25]" />
          <span>New Note</span>
        </Button>
      </SurfaceCard>

      {/* Search + Status Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 flex items-center">
          <Search className="absolute left-3.5 w-4 h-4 text-[#6B7280] dark:text-[#94A3B8] pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search notes, borrower reminders, tags..."
            className="ft-input w-full h-11 pl-10 pr-9 rounded-xl text-sm"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2 min-w-[36px] min-h-[36px] flex items-center justify-center text-[#6B7280] hover:text-[#111827] dark:hover:text-[#F8FAFC]"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="overflow-x-auto no-scrollbar">
          <SegmentedTabs
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'All', badge: notes.length },
              { value: 'todo', label: 'To Do' },
              { value: 'in_progress', label: 'Active' },
              { value: 'settled', label: 'Settled' },
            ]}
          />
        </div>
      </div>

      {/* Notes List */}
      <div className="space-y-3">
        {filteredNotes.length === 0 ? (
          <EmptyState
            icon={<StickyNote className="w-6 h-6" />}
            title={searchQuery ? 'No matching notes' : 'No financial notes yet'}
            description="Track follow-ups for loan interest, tax deadlines, or cash settlements."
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
                      className={`ft-btn ft-brutal-press min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] rounded-xl flex items-center justify-center shrink-0 mt-0.5 border ${
                        isSettled
                          ? 'bg-[#16A34A] border-[#16A34A] text-white'
                          : isInProgress
                          ? 'bg-[#C9A24E] border-[#C9A24E] text-[#0B1F3B]'
                          : 'bg-[#EDF1F7] dark:bg-[#16233B] border-[#0B1F3B]/14 dark:border-white/12 text-[#4B5563] dark:text-[#CBD5E1]'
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
                        className={`text-sm sm:text-base font-display font-bold ${
                          isSettled
                            ? 'text-[#6B7280] dark:text-[#94A3B8] line-through'
                            : 'text-[#111827] dark:text-[#F8FAFC]'
                        }`}
                      >
                        {note.title}
                      </h4>
                      {note.content && (
                        <p className="text-xs sm:text-sm text-[#4B5563] dark:text-[#CBD5E1] mt-1 leading-relaxed whitespace-pre-wrap">
                          {note.content}
                        </p>
                      )}
                    </div>
                  </div>

                  {note.relatedAmount !== undefined && (
                    <span className="text-sm font-mono-numbers font-extrabold text-[#111827] dark:text-[#F8FAFC] shrink-0">
                      {fmt(note.relatedAmount)}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#0B1F3B]/10 dark:border-white/10 text-xs">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span
                      className={`font-bold ${
                        isSettled
                          ? 'text-[#16A34A] dark:text-[#4ADE80]'
                          : isInProgress
                          ? 'text-[#0B1F3B] dark:text-[#D4AF5A]'
                          : 'text-[#6B7280] dark:text-[#94A3B8]'
                      }`}
                    >
                      {isSettled ? 'Settled' : isInProgress ? 'In Progress' : 'To Do'}
                    </span>

                    {note.category && (
                      <>
                        <span aria-hidden="true" className="text-[#6B7280]">·</span>
                        <span className="text-[#4B5563] dark:text-[#CBD5E1] capitalize">
                          {note.category}
                        </span>
                      </>
                    )}

                    {note.priority === 'high' && (
                      <>
                        <span aria-hidden="true" className="text-[#6B7280]">·</span>
                        <span className="text-[#DC2626] dark:text-[#FB7185] font-bold">
                          High priority
                        </span>
                      </>
                    )}

                    {note.dueDate && (
                      <span className="text-[#4B5563] dark:text-[#CBD5E1] inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>Due {formatFriendlyDate(note.dueDate)}</span>
                      </span>
                    )}

                    {note.tags?.map((t) => (
                      <span key={t} className="font-semibold text-[#0B1F3B] dark:text-[#D4AF5A]">
                        #{t}
                      </span>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setActiveCommentNoteId(activeCommentNoteId === note.id ? null : note.id)
                      }
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>{note.comments?.length || 0}</span>
                      {activeCommentNoteId === note.id ? (
                        <ChevronUp className="w-3 h-3" />
                      ) : (
                        <ChevronDown className="w-3 h-3" />
                      )}
                    </Button>
                    <button
                      type="button"
                      onClick={() => openEditModal(note)}
                      className="ft-btn ft-brutal-press min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] text-[#111827] dark:text-[#F8FAFC] bg-[#EDF1F7] dark:bg-[#16233B] border border-[#0B1F3B]/14 dark:border-white/12 hover:bg-[#0B1F3B] hover:text-white rounded-xl flex items-center justify-center"
                      aria-label="Edit note"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteNote(note)}
                      className="ft-btn ft-brutal-press min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] text-[#DC2626] dark:text-[#FB7185] bg-[#EDF1F7] dark:bg-[#16233B] border border-[#0B1F3B]/14 dark:border-white/12 hover:bg-[#FEE2E2] dark:hover:bg-[#DC2626]/20 rounded-xl flex items-center justify-center"
                      aria-label="Delete note"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {activeCommentNoteId === note.id && (
                  <div className="pt-3 border-t border-[#0B1F3B]/10 dark:border-white/10 space-y-2.5">
                    <div className="text-xs font-bold text-[#111827] dark:text-[#F8FAFC]">
                      Activity &amp; Follow-up Log ({note.comments?.length || 0})
                    </div>

                    {note.comments && note.comments.length > 0 ? (
                      <div className="space-y-2 max-h-48 overflow-y-auto no-scrollbar">
                        {note.comments.map((comm) => (
                          <div
                            key={comm.id}
                            className="p-2.5 rounded-xl ft-well text-xs"
                          >
                            <p className="text-[#111827] dark:text-[#F8FAFC] leading-relaxed">
                              {comm.text}
                            </p>
                            <span className="text-xs text-[#6B7280] dark:text-[#94A3B8] mt-1 block">
                              {formatFriendlyDate(comm.createdAt)}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-[#6B7280] dark:text-[#94A3B8]">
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
                        className="ft-input flex-1 h-9 px-3 rounded-xl text-xs"
                      />
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => handleAddComment(note.id)}
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Post</span>
                      </Button>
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
            <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
              Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Follow up on Vikram's interest payment"
              className="ft-input w-full h-10 px-3.5 rounded-xl text-sm"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
              Details
            </label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={3}
              placeholder="Context, reference numbers, next steps..."
              className="ft-input w-full p-3 rounded-xl text-sm resize-none"
            />
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1]">
              Status
            </span>
            <SegmentedTabs
              fullWidth
              size="sm"
              value={status}
              onChange={setStatus}
              options={[
                { value: 'todo', label: 'To Do' },
                { value: 'in_progress', label: 'In Progress' },
                { value: 'settled', label: 'Settled' },
              ]}
            />
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1]">
              Priority
            </span>
            <SegmentedTabs
              fullWidth
              size="sm"
              value={priority}
              onChange={setPriority}
              options={[
                { value: 'low', label: 'Low' },
                { value: 'medium', label: 'Medium' },
                { value: 'high', label: 'High' },
              ]}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
                Due Date
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="ft-input w-full h-10 px-3 rounded-xl text-sm font-mono-numbers"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
                Related Amount
              </label>
              <input
                type="number"
                step="any"
                value={relatedAmount}
                onChange={(e) => setRelatedAmount(e.target.value)}
                placeholder="0.00"
                className="ft-input w-full h-10 px-3 rounded-xl text-sm font-mono-numbers"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
              Tags (comma separated)
            </label>
            <input
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="Lending, Bills, Tax"
              className="ft-input w-full h-10 px-3.5 rounded-xl text-sm"
            />
          </div>

          <Button type="submit" variant="gold" size="lg" className="w-full font-bold">
            <CheckCircle2 className="w-4 h-4" />
            <span>{editingNote ? 'Update Note' : 'Save Note'}</span>
          </Button>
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
