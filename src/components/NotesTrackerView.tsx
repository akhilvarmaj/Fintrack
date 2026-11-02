import React, { useState, useEffect } from 'react';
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
  CheckSquare,
  Square,
  ListTodo,
  Tag,
  Sparkles,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import {
  FinancialNote,
  NoteStatus,
  NotePriority,
  CurrencyCode,
  TodoChecklistItem,
} from '../types/finance';
import { formatCurrency, formatFriendlyDate } from '../utils/formatters';

interface NotesTrackerViewProps {
  notes: FinancialNote[];
  currency: CurrencyCode;
  isPrivacyMode: boolean;
  onAddNote: (note: Omit<FinancialNote, 'id' | 'updatedAt'>) => void;
  onUpdateNote: (id: string, updates: Partial<FinancialNote>) => void;
  onDeleteNote: (id: string) => void;
  externalAddTrigger?: number;
}

export const NotesTrackerView: React.FC<NotesTrackerViewProps> = ({
  notes,
  currency,
  isPrivacyMode,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
  externalAddTrigger,
}) => {
  const [filter, setFilter] = useState<'all' | 'todos' | 'financial' | 'settled'>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<FinancialNote | null>(null);

  // Form
  const [noteType, setNoteType] = useState<'todo' | 'note'>('todo');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<'financial' | 'general' | 'shopping' | 'work' | 'personal'>('general');
  const [status, setStatus] = useState<NoteStatus>('todo');
  const [priority, setPriority] = useState<NotePriority>('medium');
  const [dueDate, setDueDate] = useState('');
  const [relatedAmount, setRelatedAmount] = useState('');
  const [tagsInput, setTagsInput] = useState('');

  // Checklist items inside form
  const [checklistItems, setChecklistItems] = useState<Array<{ id: string; text: string; completed: boolean }>>([]);
  const [newChecklistText, setNewChecklistText] = useState('');

  const [activeCommentNoteId, setActiveCommentNoteId] = useState<string | null>(null);
  const [commentInput, setCommentInput] = useState('');

  // Listen to external add trigger from contextual plus button
  useEffect(() => {
    if (externalAddTrigger) {
      openNewNoteModal();
    }
  }, [externalAddTrigger]);

  const openNewNoteModal = () => {
    setEditingNote(null);
    setNoteType('todo');
    setTitle('');
    setContent('');
    setCategory('general');
    setStatus('todo');
    setPriority('medium');
    setDueDate('');
    setRelatedAmount('');
    setTagsInput('');
    setChecklistItems([]);
    setNewChecklistText('');
    setIsModalOpen(true);
  };

  const openEditModal = (note: FinancialNote) => {
    setEditingNote(note);
    setNoteType(note.isTodo ? 'todo' : 'note');
    setTitle(note.title);
    setContent(note.content);
    setCategory(note.category || 'general');
    setStatus(note.status);
    setPriority(note.priority);
    setDueDate(note.dueDate || '');
    setRelatedAmount(note.relatedAmount ? String(note.relatedAmount) : '');
    setTagsInput(note.tags?.join(', ') || '');
    setChecklistItems(note.checklist || []);
    setNewChecklistText('');
    setIsModalOpen(true);
  };

  const handleAddChecklistDraft = () => {
    if (!newChecklistText.trim()) return;
    setChecklistItems([
      ...checklistItems,
      {
        id: `item-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        text: newChecklistText.trim(),
        completed: false,
      },
    ]);
    setNewChecklistText('');
  };

  const handleRemoveChecklistDraft = (id: string) => {
    setChecklistItems(checklistItems.filter((i) => i.id !== id));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const tags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const amount = relatedAmount ? parseFloat(relatedAmount) : undefined;
    const isTodo = noteType === 'todo';

    // If there's pending checklist text in the input, include it
    let finalChecklist = [...checklistItems];
    if (newChecklistText.trim()) {
      finalChecklist.push({
        id: `item-${Date.now()}`,
        text: newChecklistText.trim(),
        completed: false,
      });
    }

    if (editingNote) {
      onUpdateNote(editingNote.id, {
        title: title.trim(),
        content: content.trim(),
        status,
        priority,
        dueDate: dueDate || undefined,
        relatedAmount: isNaN(amount || 0) ? undefined : amount,
        tags,
        isTodo,
        category,
        checklist: isTodo ? finalChecklist : undefined,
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
        isTodo,
        category,
        checklist: isTodo ? finalChecklist : undefined,
      });
    }

    setIsModalOpen(false);
  };

  // Toggle checklist item completion directly from the card
  const handleToggleChecklistItem = (note: FinancialNote, itemId: string) => {
    if (!note.checklist) return;
    const updated = note.checklist.map((item) =>
      item.id === itemId ? { ...item, completed: !item.completed } : item
    );

    const allCompleted = updated.length > 0 && updated.every((i) => i.completed);
    const newStatus: NoteStatus = allCompleted ? 'settled' : 'in_progress';

    if (allCompleted && note.status !== 'settled') {
      try {
        confetti({ particleCount: 35, spread: 50, colors: ['#059669', '#34D399'] });
      } catch {}
    }

    onUpdateNote(note.id, {
      checklist: updated,
      status: newStatus,
    });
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
        confetti({ particleCount: 40, spread: 55, colors: ['#059669', '#34D399', '#06B6D4'] });
      } catch {}
    } else {
      nextStatus = 'todo';
    }
    onUpdateNote(note.id, { status: nextStatus });
  };

  // Filter notes
  const filteredNotes = notes.filter((n) => {
    if (filter === 'all') return true;
    if (filter === 'todos') return n.isTodo || (n.checklist && n.checklist.length > 0);
    if (filter === 'financial') return !n.isTodo || n.category === 'financial' || n.relatedAmount;
    if (filter === 'settled') return n.status === 'settled';
    return true;
  });

  const settledCount = notes.filter((n) => n.status === 'settled').length;
  const progressPercent = notes.length > 0 ? Math.round((settledCount / notes.length) * 100) : 0;

  return (
    <div className="space-y-4 pb-24 animate-fadeIn">
      {/* Header Progress Card */}
      <div className="app-card rounded-3xl p-6 relative overflow-hidden">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs uppercase font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5 tracking-wider">
              <ListTodo className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              Tasks, To-Dos & Financial Memos
            </span>
            <h2 className="text-xl sm:text-2xl font-bold font-display text-slate-900 dark:text-white mt-1">
              {settledCount} of {notes.length} Completed
            </h2>
            <div className="flex items-center gap-3 mt-2.5">
              <div className="w-36 h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-cyan-500 transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <span className="text-xs sm:text-sm font-mono font-bold text-emerald-600 dark:text-emerald-400">
                {progressPercent}% Done
              </span>
            </div>
          </div>

          <button
            onClick={openNewNoteModal}
            className="btn-3d btn-3d-cyan px-4 py-3 rounded-2xl text-xs sm:text-sm font-bold flex items-center gap-1.5 shrink-0"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>New Task / Note</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="grid grid-cols-4 gap-1.5 p-1.5 bg-slate-100 dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700/60">
        {[
          { key: 'all', label: 'All Items' },
          { key: 'todos', label: 'Checklists' },
          { key: 'financial', label: 'Financial' },
          { key: 'settled', label: 'Completed' },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setFilter(tab.key as any)}
            className={`py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
              filter === tab.key
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs font-bold'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Notes & Tasks List */}
      <div className="space-y-3">
        {filteredNotes.length === 0 ? (
          <div className="app-card p-10 rounded-3xl text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-cyan-50 dark:bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 flex items-center justify-center mx-auto">
              <ListTodo className="w-7 h-7" />
            </div>
            <div>
              <h4 className="text-base font-bold text-slate-900 dark:text-white">
                No Tasks or Notes Found
              </h4>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                Create general daily to-dos, shopping lists, bill follow-up tasks, or investment memos.
              </p>
            </div>
            <button
              onClick={openNewNoteModal}
              className="btn-3d btn-3d-cyan px-5 py-3 rounded-2xl text-sm font-bold inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Create Task or Note</span>
            </button>
          </div>
        ) : (
          filteredNotes.map((note) => {
            const isSettled = note.status === 'settled';
            const isInProgress = note.status === 'in_progress';
            const hasChecklist = note.checklist && note.checklist.length > 0;
            const completedItemsCount = hasChecklist
              ? note.checklist!.filter((i) => i.completed).length
              : 0;
            const totalItemsCount = hasChecklist ? note.checklist!.length : 0;

            return (
              <div
                key={note.id}
                className={`app-card p-5 rounded-2xl space-y-3 transition ${
                  isSettled ? 'opacity-85' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <button
                      onClick={() => handleAdvanceStatus(note)}
                      className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 mt-0.5 transition border ${
                        isSettled
                          ? 'bg-emerald-500 text-white border-emerald-500'
                          : isInProgress
                          ? 'bg-cyan-50 dark:bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 border-cyan-400'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-400 border-slate-300 dark:border-slate-700'
                      }`}
                      title="Tap to toggle completion status"
                    >
                      {isSettled ? (
                        <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                      ) : (
                        <Clock className="w-4 h-4" />
                      )}
                    </button>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4
                          className={`text-sm sm:text-base font-bold ${
                            isSettled
                              ? 'text-slate-400 line-through'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {note.title}
                        </h4>
                        {note.isTodo && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-cyan-100 text-cyan-800 dark:bg-cyan-950/60 dark:text-cyan-300 border border-cyan-300 dark:border-cyan-800">
                            Checklist
                          </span>
                        )}
                        {note.category && (
                          <span className="text-[10px] uppercase font-semibold px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                            {note.category}
                          </span>
                        )}
                      </div>

                      {note.content && (
                        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1 leading-relaxed whitespace-pre-wrap">
                          {note.content}
                        </p>
                      )}

                      {/* Interactive Checklist / To-Do Items right on the card */}
                      {hasChecklist && (
                        <div className="mt-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 space-y-2">
                          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                            <span>
                              Checklist Progress: {completedItemsCount} / {totalItemsCount}
                            </span>
                            <span className="font-mono">
                              {Math.round((completedItemsCount / totalItemsCount) * 100)}%
                            </span>
                          </div>

                          <div className="space-y-1.5">
                            {note.checklist!.map((item) => (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => handleToggleChecklistItem(note, item.id)}
                                className="w-full flex items-center gap-2.5 text-left py-1 px-1.5 rounded-lg hover:bg-slate-200/50 dark:hover:bg-slate-700/50 transition"
                              >
                                {item.completed ? (
                                  <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                ) : (
                                  <Square className="w-4 h-4 text-slate-400 shrink-0" />
                                )}
                                <span
                                  className={`text-xs sm:text-sm ${
                                    item.completed
                                      ? 'text-slate-400 line-through'
                                      : 'text-slate-800 dark:text-slate-200 font-medium'
                                  }`}
                                >
                                  {item.text}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {note.relatedAmount && (
                    <span className="text-sm font-mono font-bold text-slate-900 dark:text-white shrink-0">
                      {isPrivacyMode ? '••••' : formatCurrency(note.relatedAmount, currency)}
                    </span>
                  )}
                </div>

                {/* Footer Metadata & Action Buttons */}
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
                        ? 'Completed'
                        : note.status === 'in_progress'
                        ? 'In Progress'
                        : 'To Do'}
                    </span>

                    {note.priority === 'high' && (
                      <span className="bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 font-bold px-2 py-0.5 rounded-full border border-rose-200 dark:border-rose-800">
                        High Priority
                      </span>
                    )}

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
                      <span>Activity History & Comments ({note.comments?.length || 0})</span>
                    </div>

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
                        No progress comments yet. Add remarks below.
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
                        placeholder="Write a progress comment..."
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

      {/* Add / Edit Task & Note Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 dark:bg-black/80 backdrop-blur-md p-4">
          <div className="w-full max-w-md app-card rounded-3xl p-6 shadow-2xl flex flex-col max-h-[92vh]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {editingNote ? 'Edit Task / Note' : 'Create Task / Note'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="pt-4 space-y-3.5 overflow-y-auto no-scrollbar">
              {/* Type Switcher: Checklist To-Do vs Plain Memo */}
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                <button
                  type="button"
                  onClick={() => setNoteType('todo')}
                  className={`py-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                    noteType === 'todo'
                      ? 'bg-white dark:bg-slate-700 text-cyan-600 dark:text-cyan-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <CheckSquare className="w-3.5 h-3.5" />
                  <span>Checklist & To-Do</span>
                </button>
                <button
                  type="button"
                  onClick={() => setNoteType('note')}
                  className={`py-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                    noteType === 'note'
                      ? 'bg-white dark:bg-slate-700 text-cyan-600 dark:text-cyan-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <StickyNote className="w-3.5 h-3.5" />
                  <span>Standard Note</span>
                </button>
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Title
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    noteType === 'todo'
                      ? 'e.g. Month-End Financial Checklist, Weekend Groceries'
                      : 'e.g. Land registry follow-up details'
                  }
                  className="w-full h-11 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none"
                  required
                />
              </div>

              {/* Sub-items builder for checklists */}
              {noteType === 'todo' && (
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-2.5">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Checklist Sub-Tasks ({checklistItems.length})
                  </label>

                  {checklistItems.length > 0 && (
                    <div className="space-y-1.5 max-h-36 overflow-y-auto no-scrollbar">
                      {checklistItems.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                        >
                          <span className="truncate flex-1 font-medium text-slate-800 dark:text-slate-200">
                            • {item.text}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveChecklistDraft(item.id)}
                            className="p-1 text-slate-400 hover:text-rose-600"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newChecklistText}
                      onChange={(e) => setNewChecklistText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddChecklistDraft();
                        }
                      }}
                      placeholder="Add an item (e.g. Pay Wi-Fi, Buy milk)..."
                      className="flex-1 h-9 px-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddChecklistDraft}
                      className="px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-bold text-xs shrink-0"
                    >
                      + Add
                    </button>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Details / Description (Optional)
                </label>
                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  rows={2}
                  placeholder="Additional context, reference numbers, or guidelines"
                  className="w-full p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as any)}
                    className="w-full h-11 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none"
                  >
                    <option value="general">General Task</option>
                    <option value="financial">Financial / Budget</option>
                    <option value="shopping">Shopping / Groceries</option>
                    <option value="work">Work / Freelance</option>
                    <option value="personal">Personal / Family</option>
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
                    Due Date (Optional)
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
                    Related Amount (Optional)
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
                  placeholder="e.g. Daily, Urgent, Bills, Bank"
                  className="w-full h-11 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="btn-3d btn-3d-cyan w-full py-3.5 rounded-xl text-sm font-bold flex items-center justify-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                  <span>{editingNote ? 'Update Task' : 'Save Task / Note'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
