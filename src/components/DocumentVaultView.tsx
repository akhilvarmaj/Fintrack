import React, { useState, useRef } from 'react';
import {
  FileText,
  Upload,
  Search,
  Plus,
  Trash2,
  Download,
  Eye,
  Tag,
  Calendar,
  X,
  FileCheck,
  FileSpreadsheet,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  ShieldAlert,
} from 'lucide-react';
import { VaultDocument, VaultCategory } from '../types/finance';
import { formatFileSize, formatFriendlyDate } from '../utils/formatters';

interface DocumentVaultViewProps {
  documents: VaultDocument[];
  onAddDocument: (doc: Omit<VaultDocument, 'id' | 'createdAt'>) => void;
  onDeleteDocument: (id: string) => void;
  externalAddTrigger?: number;
}

export const DocumentVaultView: React.FC<DocumentVaultViewProps> = ({
  documents,
  onAddDocument,
  onDeleteDocument,
  externalAddTrigger,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | VaultCategory>('all');
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<VaultDocument | null>(null);

  React.useEffect(() => {
    if (externalAddTrigger) {
      resetForm();
      setIsUploadModalOpen(true);
    }
  }, [externalAddTrigger]);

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

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Check size limit: max 12 MB for local storage safety
    if (file.size > 12 * 1024 * 1024) {
      setFormError('File size is larger than 12MB. Please select a smaller document.');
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
        // Auto-fill title with filename without extension
        const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
        setTitle(cleanName);
      }
      setFormError('');
    };
    reader.readAsDataURL(file);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setFormError('Please select a file to upload');
      return;
    }
    if (!title.trim()) {
      setFormError('Please enter a document title');
      return;
    }

    const tags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    onAddDocument({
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
  };

  const resetForm = () => {
    setTitle('');
    setCategory('identity');
    setTagsInput('');
    setExpiryDate('');
    setNotes('');
    setSelectedFile(null);
    setFormError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Filtered documents
  const filteredDocs = documents.filter((doc) => {
    const matchesCategory = selectedCategory === 'all' || doc.category === selectedCategory;
    const query = searchQuery.toLowerCase().trim();
    if (!query) return matchesCategory;

    const matchesSearch =
      doc.title.toLowerCase().includes(query) ||
      doc.fileName.toLowerCase().includes(query) ||
      doc.tags.some((t) => t.toLowerCase().includes(query)) ||
      (doc.notes && doc.notes.toLowerCase().includes(query));

    return matchesCategory && matchesSearch;
  });

  const getFileIcon = (fileType: string) => {
    if (fileType.startsWith('image/')) {
      return <ImageIcon className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />;
    }
    if (fileType.includes('pdf')) {
      return <FileText className="w-5 h-5 text-rose-600 dark:text-rose-400" />;
    }
    if (fileType.includes('sheet') || fileType.includes('excel') || fileType.includes('csv')) {
      return <FileSpreadsheet className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />;
    }
    return <FileCheck className="w-5 h-5 text-cyan-600 dark:text-cyan-400" />;
  };

  const handleDownload = (doc: VaultDocument) => {
    const a = document.createElement('a');
    a.href = doc.fileData;
    a.download = doc.fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="space-y-4 pb-24 animate-fadeIn">
      {/* Header Banner */}
      <div className="app-card rounded-3xl p-6 relative overflow-hidden">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Emergency Document Vault
            </span>
            <h2 className="text-xl sm:text-2xl font-bold font-display text-slate-900 dark:text-white mt-1">
              {documents.length} Safe Documents Stored
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
              Encrypted locally on device & fully backed up in 1-click JSON
            </p>
          </div>

          <button
            onClick={() => {
              resetForm();
              setIsUploadModalOpen(true);
            }}
            className="btn-3d btn-3d-emerald px-4 py-3 rounded-2xl text-xs sm:text-sm font-bold flex items-center gap-1.5 shrink-0"
          >
            <Upload className="w-4 h-4 stroke-[2.5]" />
            <span>Upload File</span>
          </button>
        </div>
      </div>

      {/* Real-time Search Bar */}
      <div className="relative flex items-center">
        <Search className="absolute left-4 w-5 h-5 text-slate-400" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search by title, tag (e.g. Driving License, RC, Insurance)..."
          className="w-full h-12 pl-12 pr-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500 shadow-xs"
        />
        {searchQuery && (
          <button
            onClick={() => setSearchQuery('')}
            className="absolute right-3.5 text-slate-400 hover:text-slate-600 p-1"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Category Pills */}
      <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700/60 overflow-x-auto no-scrollbar">
        {[
          { key: 'all', label: 'All Docs' },
          { key: 'identity', label: 'Identity / ID' },
          { key: 'vehicle', label: 'Vehicle & License' },
          { key: 'insurance', label: 'Insurance' },
          { key: 'financial', label: 'Tax & Bank' },
          { key: 'other', label: 'Other' },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setSelectedCategory(tab.key as any)}
            className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-all ${
              selectedCategory === tab.key
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs font-bold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Documents List */}
      <div className="space-y-3">
        {filteredDocs.length === 0 ? (
          <div className="app-card p-10 rounded-3xl text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
              <FileCheck className="w-7 h-7" />
            </div>
            <div>
              <h4 className="text-base font-bold text-slate-900 dark:text-white">
                {searchQuery ? 'No Documents Match Search' : 'No Emergency Documents Stored'}
              </h4>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                Upload photos of your Driving License, Passport, RC, medical cards, or tax spreadsheets
                for instant offline access.
              </p>
            </div>
            <button
              onClick={() => {
                resetForm();
                setIsUploadModalOpen(true);
              }}
              className="btn-3d btn-3d-emerald px-5 py-3 rounded-2xl text-sm font-bold inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Upload Emergency Doc</span>
            </button>
          </div>
        ) : (
          filteredDocs.map((doc) => (
            <div
              key={doc.id}
              className="app-card p-4 sm:p-5 rounded-2xl flex items-center justify-between gap-3 hover:border-slate-300 dark:hover:border-slate-700 transition"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                  {getFileIcon(doc.fileType)}
                </div>
                <div className="truncate">
                  <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                    {doc.title}
                  </h4>
                  <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 mt-0.5">
                    <span>{formatFileSize(doc.fileSize)}</span>
                    <span>·</span>
                    <span>{formatFriendlyDate(doc.createdAt)}</span>
                    {doc.expiryDate && (
                      <>
                        <span>·</span>
                        <span className="text-amber-600 dark:text-amber-400 font-semibold">
                          Expires: {doc.expiryDate}
                        </span>
                      </>
                    )}
                  </div>
                  {doc.tags && doc.tags.length > 0 && (
                    <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                      {doc.tags.map((tag) => (
                        <span
                          key={tag}
                          className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => setPreviewDoc(doc)}
                  className="p-2 text-slate-600 dark:text-slate-300 hover:text-emerald-600 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  title="Preview Document"
                >
                  <Eye className="w-5 h-5" />
                </button>
                <button
                  onClick={() => handleDownload(doc)}
                  className="p-2 text-slate-600 dark:text-slate-300 hover:text-cyan-600 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  title="Download File"
                >
                  <Download className="w-5 h-5" />
                </button>
                <button
                  onClick={() => {
                    if (window.confirm(`Delete document "${doc.title}"?`)) {
                      onDeleteDocument(doc.id);
                    }
                  }}
                  className="p-2 text-slate-400 hover:text-rose-600 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  title="Delete Document"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Upload Document Modal */}
      {isUploadModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 dark:bg-black/80 backdrop-blur-md p-4">
          <div className="w-full max-w-lg app-card rounded-3xl p-6 shadow-2xl flex flex-col max-h-[92vh]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                Upload to Emergency Vault
              </h3>
              <button
                onClick={() => setIsUploadModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="pt-4 overflow-y-auto no-scrollbar space-y-4">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 text-xs sm:text-sm flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {/* File Selector Zone */}
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500 rounded-2xl p-6 text-center cursor-pointer transition bg-slate-50 dark:bg-slate-800/40"
              >
                <Upload className="w-8 h-8 text-emerald-600 dark:text-emerald-400 mx-auto mb-2" />
                {selectedFile ? (
                  <div>
                    <span className="text-sm font-bold text-slate-900 dark:text-white block">
                      {selectedFile.name}
                    </span>
                    <span className="text-xs text-slate-500 mt-1 block">
                      {formatFileSize(selectedFile.size)} · Tap to replace
                    </span>
                  </div>
                ) : (
                  <div>
                    <span className="text-sm font-bold text-slate-900 dark:text-white block">
                      Tap to choose photo, PDF, Excel or Word doc
                    </span>
                    <span className="text-xs text-slate-500 mt-1 block">
                      Supports JPG, PNG, PDF, XLSX, DOCX (up to 12MB)
                    </span>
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
                <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Document Title
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Driving License, Car Insurance Policy, PAN Card"
                  className="w-full h-11 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as VaultCategory)}
                    className="w-full h-11 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none"
                  >
                    <option value="identity">Identity Card / Passport / License</option>
                    <option value="vehicle">Vehicle & RC</option>
                    <option value="insurance">Insurance Policy</option>
                    <option value="financial">Tax / Bank Statement</option>
                    <option value="property">Property / Rent Lease</option>
                    <option value="other">Other Document</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Expiry Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    className="w-full h-11 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                  <Tag className="w-4 h-4" /> Tags (Comma separated)
                </label>
                <input
                  type="text"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="e.g. DL, License, Emergency, Car"
                  className="w-full h-11 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Notes / Policy / Number Details
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  placeholder="e.g. License Number KA-03-2021..., renewal helpline 1800..."
                  className="w-full p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none resize-none"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="btn-3d btn-3d-emerald w-full py-3.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-5 h-5 stroke-[2.5]" />
                  <span>Save Document to Vault</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
          <div className="w-full max-w-2xl app-card rounded-3xl p-6 shadow-2xl flex flex-col max-h-[92vh]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                  {previewDoc.title}
                </h3>
                <p className="text-xs text-slate-500">
                  {previewDoc.fileName} · {formatFileSize(previewDoc.fileSize)}
                </p>
              </div>
              <button
                onClick={() => setPreviewDoc(null)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="py-4 flex-1 overflow-auto flex items-center justify-center">
              {previewDoc.fileType.startsWith('image/') ? (
                <img
                  src={previewDoc.fileData}
                  alt={previewDoc.title}
                  className="max-h-[60vh] max-w-full rounded-xl object-contain border border-slate-200 dark:border-slate-800"
                />
              ) : previewDoc.fileType.includes('pdf') ? (
                <iframe
                  src={previewDoc.fileData}
                  title={previewDoc.title}
                  className="w-full h-[60vh] rounded-xl border border-slate-200 dark:border-slate-800"
                />
              ) : (
                <div className="text-center p-8">
                  <div className="w-16 h-16 rounded-2xl bg-cyan-50 dark:bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 flex items-center justify-center mx-auto mb-3">
                    <FileSpreadsheet className="w-8 h-8" />
                  </div>
                  <h4 className="text-base font-bold text-slate-900 dark:text-white">
                    {previewDoc.fileName}
                  </h4>
                  <p className="text-sm text-slate-500 mt-1 mb-4">
                    Office / Spreadsheet files can be downloaded directly to open in your device's
                    apps.
                  </p>
                  <button
                    onClick={() => handleDownload(previewDoc)}
                    className="btn-3d btn-3d-cyan px-5 py-2.5 rounded-xl text-sm font-bold inline-flex items-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download File</span>
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-800">
              <div className="text-xs text-slate-500">
                {previewDoc.notes && <p className="italic">Note: {previewDoc.notes}</p>}
              </div>
              <button
                onClick={() => handleDownload(previewDoc)}
                className="btn-3d btn-3d-emerald px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                <span>Save to Device</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
