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
import { Button, ConfirmDialog, EmptyState, ModalSheet, SurfaceCard } from './ui/Primitives';
import { RadialDial, SegmentedTabs } from './ui/InteractiveControls';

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

  const storageMb = Math.round((totalBytes / (1024 * 1024)) * 10) / 10;

  const getFileIcon = (fileType: string) => {
    if (fileType.startsWith('image/')) {
      return <ImageIcon className="w-5 h-5 text-[#16A34A] dark:text-[#4ADE80]" />;
    }
    if (fileType.includes('pdf')) {
      return <FileText className="w-5 h-5 text-[#DC2626] dark:text-[#FB7185]" />;
    }
    if (fileType.includes('sheet') || fileType.includes('excel') || fileType.includes('csv')) {
      return <FileSpreadsheet className="w-5 h-5 text-[#16A34A] dark:text-[#4ADE80]" />;
    }
    return <FileCheck className="w-5 h-5 text-[#0B1F3B] dark:text-[#D4AF5A]" />;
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
    <div className="space-y-6">
      {/* Header */}
      <SurfaceCard className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-5">
          <RadialDial
            value={Math.min(50, storageMb)}
            min={0}
            max={50}
            size={104}
            strokeWidth={9}
            label="Vault Size"
            displayValue={formatFileSize(totalBytes)}
            accentColor="#C9A24E"
          />
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#94A3B8] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#16A34A] dark:text-[#4ADE80]" />
              <span>IndexedDB Offline Document Vault</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-display font-bold tracking-tight text-[#111827] dark:text-[#F8FAFC] mt-0.5">
              {documents.length} {documents.length === 1 ? 'document' : 'documents'}
            </h2>
            <p className="text-xs text-[#4B5563] dark:text-[#CBD5E1] mt-1">
              Stored locally in IndexedDB and included in JSON backups
            </p>
          </div>
        </div>

        <Button
          variant="gold"
          size="md"
          onClick={() => {
            resetForm();
            setIsUploadModalOpen(true);
          }}
          className="self-start sm:self-auto"
        >
          <Upload className="w-4 h-4 stroke-[2.25]" />
          <span>Upload Document</span>
        </Button>
      </SurfaceCard>

      {/* Search + Category Filter */}
      <div className="space-y-3">
        <div className="relative flex items-center">
          <Search className="absolute left-3.5 w-4 h-4 text-[#6B7280] dark:text-[#94A3B8] pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by title, filename, policy number, or tag..."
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
            size="sm"
            value={selectedCategory}
            onChange={setSelectedCategory}
            options={[
              { value: 'all', label: 'All Docs', badge: documents.length },
              { value: 'identity', label: 'Identity' },
              { value: 'vehicle', label: 'Vehicle' },
              { value: 'insurance', label: 'Insurance' },
              { value: 'property', label: 'Property' },
              { value: 'financial', label: 'Tax & Bank' },
              { value: 'other', label: 'Other' },
            ]}
          />
        </div>
      </div>

      {/* Documents List */}
      <div className="space-y-2.5">
        {filteredDocs.length === 0 ? (
          <EmptyState
            icon={<FileCheck className="w-6 h-6" />}
            title={searchQuery ? 'No matching documents' : 'Your Document Vault is empty'}
            description="Store PDFs, IDs, insurance policies, and sheets locally for offline access."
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
                <div className="w-10 h-10 rounded-xl ft-well flex items-center justify-center shrink-0">
                  {getFileIcon(doc.fileType)}
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm font-display font-bold text-[#111827] dark:text-[#F8FAFC] truncate">
                    {doc.title}
                  </h4>
                  <div className="text-xs text-[#4B5563] dark:text-[#CBD5E1] flex flex-wrap items-center gap-2 mt-0.5">
                    <span className="capitalize font-medium">{doc.category}</span>
                    <span>·</span>
                    <span className="font-mono-numbers">{formatFileSize(doc.fileSize)}</span>
                    <span>·</span>
                    <span>{formatFriendlyDate(doc.createdAt)}</span>
                    {doc.expiryDate && (
                      <>
                        <span>·</span>
                        <span className="text-[#D97706] dark:text-[#FBBF24] font-bold">
                          Expires {doc.expiryDate}
                        </span>
                      </>
                    )}
                    {!doc.fileData && (
                      <span className="text-[#DC2626] dark:text-[#FB7185] font-bold">
                        Missing file payload
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setPreviewDoc(doc)}
                  className="ft-btn ft-brutal-press min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] rounded-xl bg-[#EDF1F7] dark:bg-[#16233B] border border-[#0B1F3B]/14 dark:border-white/12 text-[#111827] dark:text-[#F8FAFC] hover:bg-[#0B1F3B] hover:text-white flex items-center justify-center"
                  aria-label="Preview document"
                >
                  <Eye className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDownload(doc)}
                  className="ft-btn ft-brutal-press min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] rounded-xl bg-[#EDF1F7] dark:bg-[#16233B] border border-[#0B1F3B]/14 dark:border-white/12 text-[#111827] dark:text-[#F8FAFC] hover:bg-[#0B1F3B] hover:text-white flex items-center justify-center"
                  aria-label="Download document"
                >
                  <Download className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteDoc(doc)}
                  className="ft-btn ft-brutal-press min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] rounded-xl bg-[#EDF1F7] dark:bg-[#16233B] border border-[#0B1F3B]/14 dark:border-white/12 text-[#DC2626] dark:text-[#FB7185] hover:bg-[#FEE2E2] dark:hover:bg-[#DC2626]/20 flex items-center justify-center"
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
            <div className="p-3 rounded-xl bg-[#FEE2E2] dark:bg-[#DC2626]/15 border border-[#DC2626] text-xs font-semibold text-[#DC2626] dark:text-[#FB7185] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div
            onClick={() => fileInputRef.current?.click()}
            className="ft-well border-2 border-dashed border-[#0B1F3B]/25 dark:border-white/20 hover:border-[#C9A24E] rounded-2xl p-6 text-center cursor-pointer transition-colors"
          >
            <Upload className="w-7 h-7 text-[#C9A24E] mx-auto mb-2" />
            {selectedFile ? (
              <div>
                <span className="text-sm font-bold text-[#111827] dark:text-[#F8FAFC] block">
                  {selectedFile.name}
                </span>
                <span className="text-xs text-[#4B5563] dark:text-[#CBD5E1] mt-1 block">
                  {formatFileSize(selectedFile.size)} · Tap to replace
                </span>
              </div>
            ) : (
              <div>
                <span className="text-sm font-bold text-[#111827] dark:text-[#F8FAFC] block">
                  Choose photo, PDF, Word, or spreadsheet
                </span>
                <span className="text-xs text-[#4B5563] dark:text-[#CBD5E1] mt-1 block">Max 15 MB per file</span>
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
            <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
              Document Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Health Insurance Policy, PAN Card"
              className="ft-input w-full h-10 px-3.5 rounded-xl text-sm"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as VaultCategory)}
                className="ft-input w-full h-10 px-3 rounded-xl text-sm"
              >
                <option value="identity">Identity / ID</option>
                <option value="vehicle">Vehicle &amp; RC</option>
                <option value="insurance">Insurance</option>
                <option value="financial">Tax &amp; Bank</option>
                <option value="property">Property / Lease</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
                Expiry Date (Optional)
              </label>
              <input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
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
              placeholder="e.g. Policy, Tax, Emergency"
              className="ft-input w-full h-10 px-3.5 rounded-xl text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#4B5563] dark:text-[#CBD5E1] mb-1.5">
              Notes
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="Policy number or renewal details..."
              className="ft-input w-full p-3 rounded-xl text-sm resize-none"
            />
          </div>

          <Button type="submit" variant="gold" size="lg" isLoading={isSaving} className="w-full font-bold">
            <CheckCircle2 className="w-4 h-4" />
            <span>{isSaving ? 'Saving to Vault...' : 'Save Document'}</span>
          </Button>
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
                <p className="text-sm font-semibold text-[#DC2626] dark:text-[#FB7185]">
                  This document metadata has no attached binary payload.
                </p>
              ) : previewDoc.fileType.startsWith('image/') ? (
                <img
                  src={previewDoc.fileData}
                  alt={previewDoc.title}
                  className="max-h-[58vh] max-w-full rounded-xl object-contain border border-[#0B1F3B]/15 dark:border-white/15"
                />
              ) : previewDoc.fileType.includes('pdf') ? (
                <iframe
                  src={previewDoc.fileData}
                  title={previewDoc.title}
                  className="w-full h-[58vh] rounded-xl border border-[#0B1F3B]/15 dark:border-white/15"
                />
              ) : (
                <div className="text-center p-6 space-y-3">
                  <FileSpreadsheet className="w-10 h-10 text-[#C9A24E] mx-auto" />
                  <p className="text-sm text-[#4B5563] dark:text-[#CBD5E1]">
                    Download this file to view it in its native spreadsheet or office app.
                  </p>
                </div>
              )}
            </div>

            {previewDoc.notes && (
              <p className="text-xs text-[#4B5563] dark:text-[#CBD5E1]">
                Notes: {previewDoc.notes}
              </p>
            )}

            <Button variant="primary" size="lg" onClick={() => handleDownload(previewDoc)} className="w-full">
              <Download className="w-4 h-4" />
              <span>Download {previewDoc.fileName}</span>
            </Button>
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
