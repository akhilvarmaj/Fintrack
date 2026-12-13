import React, { useState, useRef, useMemo } from 'react';
import {
  FileText,
  Upload,
  Search,
  Trash2,
  Download,
  Eye,
  X,
  FileCheck,
  FileSpreadsheet,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';
import { VaultDocument, VaultCategory } from '../types/finance';
import { formatFileSize } from '../utils/formatters';
import { formatFriendlyDate } from '../utils/dates';
import { ConfirmDialog, EmptyState, ModalSheet, SurfaceCard } from './ui/Primitives';

interface DocumentVaultViewProps {
  documents: VaultDocument[];
  onAddDocument: (doc: Omit<VaultDocument, 'id' | 'createdAt'>) => Promise<void> | void;
  onDeleteDocument: (id: string) => Promise<void> | void;
}

export const DocumentVaultView: React.FC<DocumentVaultViewProps> = ({
  documents,
  onAddDocument,
  onDeleteDocument,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | VaultCategory>('all');
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<VaultDocument | null>(null);
  const [confirmDeleteDoc, setConfirmDeleteDoc] = useState<VaultDocument | null>(null);

  // Form State
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<VaultCategory>('identity');
  const [tagsInput, setTagsInput] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedFile, setSelectedFile] = useState<{
    name: string;
    type: string;
    size: number;
    dataUrl: string;
  } | null>(null);
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const resetForm = () => {
    setTitle('');
    setCategory('identity');
    setTagsInput('');
    setExpiryDate('');
    setNotes('');
    setSelectedFile(null);
    setFormError('');
    setIsSaving(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 15 * 1024 * 1024) {
      setFormError('File exceeds the 15 MB per-document browser storage limit.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      setSelectedFile({
        name: file.name,
        type: file.type || 'application/octet-stream',
        size: file.size,
        dataUrl,
      });
      if (!title) {
        const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
        setTitle(cleanName);
      }
      setFormError('');
    };
    reader.readAsDataURL(file);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setFormError('Please select a file to upload.');
      return;
    }
    if (!title.trim()) {
      setFormError('Please enter a document title.');
      return;
    }

    setIsSaving(true);
    try {
      const tags = tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      await onAddDocument({
        title: title.trim(),
        category,
        tags,
        fileName: selectedFile.name,
        fileType: selectedFile.type,
        fileSize: selectedFile.size,
        fileData: selectedFile.dataUrl,
        expiryDate: expiryDate || undefined,
        notes: notes.trim() || undefined,
      });

      setIsUploadModalOpen(false);
      resetForm();
    } finally {
      setIsSaving(false);
    }
  };

  const filteredDocs = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    return documents.filter((doc) => {
      const matchesCategory = selectedCategory === 'all' || doc.category === selectedCategory;
      if (!query) return matchesCategory;
      const matchesSearch =
        doc.title.toLowerCase().includes(query) ||
        doc.fileName.toLowerCase().includes(query) ||
        (doc.tags || []).some((t) => t.toLowerCase().includes(query)) ||
        (doc.notes && doc.notes.toLowerCase().includes(query));
      return matchesCategory && matchesSearch;
    });
  }, [documents, selectedCategory, searchQuery]);

  const totalBytes = useMemo(
    () => documents.reduce((s, d) => s + (d.fileSize || 0), 0),
    [documents]
  );

  const getFileIcon = (fileType: string) => {
    if (fileType.startsWith('image/')) {
      return <ImageIcon className="w-5 h-5 text-[#159A72]" />;
    }
    if (fileType.includes('pdf')) {
      return <FileText className="w-5 h-5 text-[#DC5555]" />;
    }
    if (fileType.includes('sheet') || fileType.includes('excel') || fileType.includes('csv')) {
      return <FileSpreadsheet className="w-5 h-5 text-[#159A72]" />;
    }
    return <FileCheck className="w-5 h-5 text-[#3B82F6]" />;
  };

  const handleDownload = (doc: VaultDocument) => {
    if (!doc.fileData) return;
    const a = document.createElement('a');
    a.href = doc.fileData;
    a.download = doc.fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="space-y-6 pb-24 lg:pb-10">
      {/* Header */}
      <SurfaceCard className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-medium text-[#667085] dark:text-slate-400 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#159A72]" />
            <span>IndexedDB Offline Document Vault</span>
          </div>
          <h2 className="text-xl font-semibold text-[#172033] dark:text-white mt-0.5">
            {documents.length} {documents.length === 1 ? 'document' : 'documents'} ·{' '}
            {formatFileSize(totalBytes)}
          </h2>
          <p className="text-xs text-[#667085] dark:text-slate-400 mt-1">
            Stored locally in IndexedDB and included inside complete JSON backups
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            resetForm();
            setIsUploadModalOpen(true);
          }}
          className="ft-btn ft-btn-primary h-10 px-4 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 shrink-0"
        >
          <Upload className="w-4 h-4" />
          <span>Upload Document</span>
        </button>
      </SurfaceCard>

      {/* Search + Category Filter */}
      <div className="space-y-3">
        <div className="relative flex items-center">
          <Search className="absolute left-3.5 w-4 h-4 text-[#667085]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by title, filename, policy number, or tag..."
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

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {[
            { key: 'all', label: 'All Docs' },
            { key: 'identity', label: 'Identity' },
            { key: 'vehicle', label: 'Vehicle' },
            { key: 'insurance', label: 'Insurance' },
            { key: 'property', label: 'Property' },
            { key: 'financial', label: 'Tax & Bank' },
            { key: 'other', label: 'Other' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setSelectedCategory(tab.key as any)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border transition-colors ${
                selectedCategory === tab.key
                  ? 'bg-[#172B4D] text-white border-[#172B4D] dark:bg-[#3B82F6] dark:border-[#3B82F6]'
                  : 'bg-white dark:bg-[#111827] text-[#667085] dark:text-slate-400 border-[#E7EBF0] dark:border-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Documents List */}
      <div className="space-y-2.5">
        {filteredDocs.length === 0 ? (
          <EmptyState
            icon={<FileCheck className="w-6 h-6" />}
            title={searchQuery ? 'No matching documents' : 'Your Document Vault is empty'}
            description="Store PDFs, ID cards, insurance policies, and spreadsheets locally for instant offline access."
            actionLabel={searchQuery ? undefined : 'Upload First Document'}
            onAction={
              searchQuery
                ? undefined
                : () => {
                    resetForm();
                    setIsUploadModalOpen(true);
                  }
            }
          />
        ) : (
          filteredDocs.map((doc) => (
            <SurfaceCard key={doc.id} className="p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#F6F8FB] dark:bg-slate-800 flex items-center justify-center shrink-0">
                  {getFileIcon(doc.fileType)}
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm font-semibold text-[#172033] dark:text-white truncate">
                    {doc.title}
                  </h4>
                  <div className="text-xs text-[#667085] dark:text-slate-400 flex flex-wrap items-center gap-2 mt-0.5">
                    <span>{formatFileSize(doc.fileSize)}</span>
                    <span>·</span>
                    <span>{formatFriendlyDate(doc.createdAt)}</span>
                    {doc.expiryDate && (
                      <>
                        <span>·</span>
                        <span className="text-[#D99A32] font-medium">
                          Expires {doc.expiryDate}
                        </span>
                      </>
                    )}
                    {!doc.fileData && (
                      <span className="text-[#DC5555] font-medium">Missing file payload</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setPreviewDoc(doc)}
                  className="min-w-[38px] min-h-[38px] rounded-xl text-[#667085] dark:text-slate-300 hover:text-[#172033] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-slate-800 flex items-center justify-center"
                  aria-label="Preview document"
                >
                  <Eye className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDownload(doc)}
                  className="min-w-[38px] min-h-[38px] rounded-xl text-[#667085] dark:text-slate-300 hover:text-[#3B82F6] hover:bg-[#F1F5F9] dark:hover:bg-slate-800 flex items-center justify-center"
                  aria-label="Download document"
                >
                  <Download className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteDoc(doc)}
                  className="min-w-[38px] min-h-[38px] rounded-xl text-[#667085] hover:text-[#DC5555] hover:bg-[#F1F5F9] dark:hover:bg-slate-800 flex items-center justify-center"
                  aria-label="Delete document"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </SurfaceCard>
          ))
        )}
      </div>

      {/* Upload Modal */}
      <ModalSheet
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        title="Upload to Document Vault"
      >
        <form onSubmit={handleFormSubmit} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-xs text-[#DC5555] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-[#E7EBF0] dark:border-slate-700 hover:border-[#3B82F6] rounded-2xl p-6 text-center cursor-pointer transition-colors bg-[#F6F8FB] dark:bg-slate-800/40"
          >
            <Upload className="w-7 h-7 text-[#172B4D] dark:text-blue-400 mx-auto mb-2" />
            {selectedFile ? (
              <div>
                <span className="text-sm font-semibold text-[#172033] dark:text-white block">
                  {selectedFile.name}
                </span>
                <span className="text-xs text-[#667085] mt-1 block">
                  {formatFileSize(selectedFile.size)} · Tap to replace
                </span>
              </div>
            ) : (
              <div>
                <span className="text-sm font-semibold text-[#172033] dark:text-white block">
                  Choose photo, PDF, Word, or spreadsheet
                </span>
                <span className="text-xs text-[#667085] mt-1 block">Max 15 MB per file</span>
              </div>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt,.csv"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
              Document Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Health Insurance Policy, PAN Card"
              className="w-full h-11 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm text-[#172033] dark:text-white focus:outline-none"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as VaultCategory)}
                className="w-full h-11 px-3 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm text-[#172033] dark:text-white focus:outline-none"
              >
                <option value="identity">Identity / ID</option>
                <option value="vehicle">Vehicle & RC</option>
                <option value="insurance">Insurance</option>
                <option value="financial">Tax & Bank</option>
                <option value="property">Property / Lease</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
                Expiry Date (Optional)
              </label>
              <input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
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
              placeholder="e.g. Policy, Tax, Emergency"
              className="w-full h-11 px-3.5 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm text-[#172033] dark:text-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#667085] dark:text-slate-400 mb-1.5">
              Notes
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="Policy number or renewal details..."
              className="w-full p-3 bg-[#F6F8FB] dark:bg-slate-800 border border-[#E7EBF0] dark:border-slate-700 rounded-xl text-sm text-[#172033] dark:text-white focus:outline-none resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={isSaving}
            className="ft-btn ft-btn-primary w-full h-12 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{isSaving ? 'Saving to Vault...' : 'Save Document'}</span>
          </button>
        </form>
      </ModalSheet>

      {/* Preview Modal */}
      <ModalSheet
        isOpen={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        title={previewDoc?.title || 'Preview'}
        subtitle={
          previewDoc ? `${previewDoc.fileName} · ${formatFileSize(previewDoc.fileSize)}` : undefined
        }
        maxWidthClass="max-w-2xl"
      >
        {previewDoc && (
          <div className="space-y-4">
            <div className="flex items-center justify-center min-h-[240px]">
              {!previewDoc.fileData ? (
                <p className="text-sm text-[#DC5555]">
                  This document metadata has no attached binary payload.
                </p>
              ) : previewDoc.fileType.startsWith('image/') ? (
                <img
                  src={previewDoc.fileData}
                  alt={previewDoc.title}
                  className="max-h-[58vh] max-w-full rounded-xl object-contain border border-[#E7EBF0] dark:border-slate-800"
                />
              ) : previewDoc.fileType.includes('pdf') ? (
                <iframe
                  src={previewDoc.fileData}
                  title={previewDoc.title}
                  className="w-full h-[58vh] rounded-xl border border-[#E7EBF0] dark:border-slate-800"
                />
              ) : (
                <div className="text-center p-6 space-y-3">
                  <FileSpreadsheet className="w-10 h-10 text-[#3B82F6] mx-auto" />
                  <p className="text-sm text-[#667085] dark:text-slate-400">
                    Download this file to view it in its native spreadsheet or office app.
                  </p>
                </div>
              )}
            </div>

            {previewDoc.notes && (
              <p className="text-xs text-[#667085] dark:text-slate-400">
                Notes: {previewDoc.notes}
              </p>
            )}

            <button
              type="button"
              onClick={() => handleDownload(previewDoc)}
              className="ft-btn ft-btn-primary w-full h-11 rounded-xl text-sm font-semibold flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" />
              <span>Download {previewDoc.fileName}</span>
            </button>
          </div>
        )}
      </ModalSheet>

      <ConfirmDialog
        isOpen={Boolean(confirmDeleteDoc)}
        title="Delete Document?"
        message={
          confirmDeleteDoc
            ? `Permanently delete "${confirmDeleteDoc.title}" from the Document Vault?`
            : ''
        }
        confirmLabel="Delete"
        onConfirm={() => {
          if (confirmDeleteDoc) onDeleteDocument(confirmDeleteDoc.id);
          setConfirmDeleteDoc(null);
        }}
        onCancel={() => setConfirmDeleteDoc(null)}
      />
    </div>
  );
};
