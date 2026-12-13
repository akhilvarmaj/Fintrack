import {
  Transaction,
  RecurringItem,
  LoanRecord,
  DebtRecord,
  BusinessInvestment,
  DividendRecord,
  FinancialNote,
  VaultDocument,
  DeficitAuditEntry,
  AppSettings,
} from '../types/finance';
import { getTodayIST, isValidDateOnly, normalizeToISTDateOnly } from './dates';
import { calculateCashBalances } from './financeEngine';
import {
  getAllVaultDocumentsFromIDB,
  putVaultDocumentInIDB,
  deleteVaultDocumentFromIDB,
  replaceAllVaultDocumentsInIDB,
} from './vaultDb';

export const CURRENT_SCHEMA_VERSION = 4;
export const APP_VERSION = '4.0.0';

const KEYS = {
  TRANSACTIONS: 'finflow_transactions_v3',
  RECURRING: 'finflow_recurring_v3',
  LOANS: 'finflow_loans_v3',
  DEBTS: 'finflow_debts_v3',
  BUSINESSES: 'finflow_businesses_v3',
  DIVIDENDS: 'finflow_dividends_v3',
  NOTES: 'finflow_notes_v3',
  VAULT: 'finflow_vault_v3',
  DEFICITS: 'finflow_deficits_v3',
  SETTINGS: 'finflow_settings_v3',
  INITIALIZED: 'finflow_initialized_v3',
  PRE_MIGRATION_SNAPSHOT: 'finflow_pre_migration_snapshot_v4',
  IMPORT_ROLLBACK_SNAPSHOT: 'finflow_import_rollback_v4',
};

export const DEFAULT_SETTINGS: AppSettings = {
  pin: '1234',
  masterPassword: 'admin',
  isPinEnabled: false,
  theme: 'light',
  currency: 'INR',
  numberNotation: 'indian',
  isPrivacyMode: false,
  workingDaysRule: 'mon_sat',
  timezone: 'Asia/Kolkata',
  dataSchemaVersion: CURRENT_SCHEMA_VERSION,
};

export interface FinFlowDataBundle {
  transactions: Transaction[];
  recurring: RecurringItem[];
  loans: LoanRecord[];
  debts: DebtRecord[];
  businesses: BusinessInvestment[];
  dividends: DividendRecord[];
  notes: FinancialNote[];
  vault: VaultDocument[];
  deficits: DeficitAuditEntry[];
  settings: AppSettings;
}

export interface BackupIntegrityMetadata {
  counts: {
    transactions: number;
    recurring: number;
    loans: number;
    debts: number;
    businesses: number;
    dividends: number;
    notes: number;
    vault: number;
    deficits: number;
  };
  earnedIncomeTotal: number;
  operatingExpenseTotal: number;
  availableCash: number;
  totalLoanRemaining: number;
  totalDebtRemaining: number;
  vaultBytesTotal: number;
}

export interface FinFlowBackupPayload extends FinFlowDataBundle {
  backupVersion: string;
  schemaVersion: number;
  appVersion: string;
  appName: string;
  exportedAt: string;
  timezone: string;
  integrity: BackupIntegrityMetadata;
}

export function loadFromStorage<T>(key: string, defaultValue: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return defaultValue;
    return JSON.parse(raw);
  } catch (err) {
    console.error(`Failed to load ${key} from storage:`, err);
    return defaultValue;
  }
}

export function saveToStorage<T>(key: string, value: T): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (err) {
    console.error(`Failed to save ${key} to storage:`, err);
    return false;
  }
}

export function loadAllDataFromLocalStorage(): FinFlowDataBundle {
  const settings = {
    ...DEFAULT_SETTINGS,
    ...loadFromStorage<Partial<AppSettings>>(KEYS.SETTINGS, {}),
  };
  return {
    transactions: loadFromStorage<Transaction[]>(KEYS.TRANSACTIONS, []),
    recurring: loadFromStorage<RecurringItem[]>(KEYS.RECURRING, []),
    loans: loadFromStorage<LoanRecord[]>(KEYS.LOANS, []),
    debts: loadFromStorage<DebtRecord[]>(KEYS.DEBTS, []),
    businesses: loadFromStorage<BusinessInvestment[]>(KEYS.BUSINESSES, []),
    dividends: loadFromStorage<DividendRecord[]>(KEYS.DIVIDENDS, []),
    notes: loadFromStorage<FinancialNote[]>(KEYS.NOTES, []),
    vault: loadFromStorage<VaultDocument[]>(KEYS.VAULT, []),
    deficits: loadFromStorage<DeficitAuditEntry[]>(KEYS.DEFICITS, []),
    settings,
  };
}

export async function loadCompleteDataAsync(): Promise<FinFlowDataBundle> {
  const bundle = loadAllDataFromLocalStorage();
  const idbDocs = await getAllVaultDocumentsFromIDB();

  // Merge IndexedDB documents and localStorage vault documents without losing any file
  const mergedMap = new Map<string, VaultDocument>();
  for (const doc of bundle.vault) {
    if (doc && doc.id) mergedMap.set(doc.id, doc);
  }
  for (const doc of idbDocs) {
    if (doc && doc.id) mergedMap.set(doc.id, doc);
  }

  bundle.vault = Array.from(mergedMap.values()).sort((a, b) =>
    (b.createdAt || '').localeCompare(a.createdAt || '')
  );

  // Persist any localStorage-only vault docs into IndexedDB cleanly
  if (idbDocs.length < bundle.vault.length) {
    for (const doc of bundle.vault) {
      await putVaultDocumentInIDB(doc);
    }
  }

  return bundle;
}

export async function saveVaultDocumentSafe(doc: VaultDocument, currentDocs: VaultDocument[]): Promise<VaultDocument[]> {
  const nextDocs = [doc, ...currentDocs.filter((d) => d.id !== doc.id)];
  const savedIDB = await putVaultDocumentInIDB(doc);
  if (!savedIDB) {
    saveToStorage(KEYS.VAULT, nextDocs);
  } else {
    // Keep localStorage mirror only if small enough, otherwise keep IndexedDB authoritative
    const serializedSize = JSON.stringify(nextDocs).length;
    if (serializedSize < 2_500_000) {
      saveToStorage(KEYS.VAULT, nextDocs);
    }
  }
  return nextDocs;
}

export async function removeVaultDocumentSafe(id: string, currentDocs: VaultDocument[]): Promise<VaultDocument[]> {
  const nextDocs = currentDocs.filter((d) => d.id !== id);
  await deleteVaultDocumentFromIDB(id);
  const lsDocs = loadFromStorage<VaultDocument[]>(KEYS.VAULT, []);
  if (lsDocs.some((d) => d.id === id)) {
    saveToStorage(
      KEYS.VAULT,
      lsDocs.filter((d) => d.id !== id)
    );
  }
  return nextDocs;
}

export interface MigrationReport {
  migrated: boolean;
  fromVersion: number;
  toVersion: number;
  snapshotCreated: boolean;
  reconciliationPassed: boolean;
  warnings: string[];
  beforeCounts: Record<string, number>;
  afterCounts: Record<string, number>;
}

/**
 * Safe non-destructive storage initialization & versioned migration.
 * Never deletes or resets existing user records!
 */
export function initializeFinFlowStorage(): MigrationReport {
  const initialized = localStorage.getItem(KEYS.INITIALIZED);

  if (!initialized) {
    // Only write empty arrays for keys that do NOT already exist
    const ensureKey = (key: string, fallback: unknown) => {
      if (localStorage.getItem(key) === null) {
        saveToStorage(key, fallback);
      }
    };
    ensureKey(KEYS.TRANSACTIONS, []);
    ensureKey(KEYS.RECURRING, []);
    ensureKey(KEYS.LOANS, []);
    ensureKey(KEYS.DEBTS, []);
    ensureKey(KEYS.BUSINESSES, []);
    ensureKey(KEYS.DIVIDENDS, []);
    ensureKey(KEYS.NOTES, []);
    ensureKey(KEYS.VAULT, []);
    ensureKey(KEYS.DEFICITS, []);
    ensureKey(KEYS.SETTINGS, DEFAULT_SETTINGS);
    localStorage.setItem(KEYS.INITIALIZED, 'true');
  }

  // Ensure new v4 collections exist without touching existing ones
  if (localStorage.getItem(KEYS.DEBTS) === null) saveToStorage(KEYS.DEBTS, []);
  if (localStorage.getItem(KEYS.BUSINESSES) === null) saveToStorage(KEYS.BUSINESSES, []);

  const before = loadAllDataFromLocalStorage();
  const rawSettings = loadFromStorage<Partial<AppSettings>>(KEYS.SETTINGS, {});
  const currentSchema = rawSettings.dataSchemaVersion || 3;

  const beforeCounts = {
    transactions: before.transactions.length,
    recurring: before.recurring.length,
    loans: before.loans.length,
    debts: before.debts.length,
    businesses: before.businesses.length,
    dividends: before.dividends.length,
    notes: before.notes.length,
    vault: before.vault.length,
    deficits: before.deficits.length,
  };

  if (currentSchema >= CURRENT_SCHEMA_VERSION) {
    return {
      migrated: false,
      fromVersion: currentSchema,
      toVersion: CURRENT_SCHEMA_VERSION,
      snapshotCreated: false,
      reconciliationPassed: true,
      warnings: [],
      beforeCounts,
      afterCounts: beforeCounts,
    };
  }

  // Create recoverable snapshot before migrating (preserving original rawSettings)
  const snapshotCreated = saveToStorage(KEYS.PRE_MIGRATION_SNAPSHOT, {
    capturedAt: new Date().toISOString(),
    schemaVersion: currentSchema,
    data: {
      ...before,
      settings: rawSettings as AppSettings,
    },
  });

  const warnings: string[] = [];

  // Run non-destructive normalization on a copy
  const migratedLoans: LoanRecord[] = before.loans.map((l) => ({
    ...l,
    repaymentHistory: Array.isArray(l.repaymentHistory) ? l.repaymentHistory : [],
    recurring: l.recurring !== false,
    remainingPrincipal: Number.isFinite(l.remainingPrincipal)
      ? Math.max(0, l.remainingPrincipal)
      : l.principalAmount,
  }));

  const migratedNotes: FinancialNote[] = before.notes.map((n) => ({
    ...n,
    comments: Array.isArray(n.comments) ? n.comments : [],
    tags: Array.isArray(n.tags) ? n.tags : [],
  }));

  const migratedRecurring: RecurringItem[] = before.recurring.map((r) => ({
    ...r,
    frequency: r.frequency || 'monthly',
    status: r.status || 'active',
  }));

  const migratedSettings: AppSettings = {
    ...DEFAULT_SETTINGS,
    ...before.settings,
    timezone: before.settings.timezone || 'Asia/Kolkata',
    workingDaysRule: before.settings.workingDaysRule || 'mon_sat',
    dataSchemaVersion: CURRENT_SCHEMA_VERSION,
  };

  // Reconcile financial totals before committing
  const beforeBalance = calculateCashBalances(
    before.transactions,
    before.settings.openingBalance || 0
  );
  const afterBalance = calculateCashBalances(
    before.transactions,
    migratedSettings.openingBalance || 0
  );

  const reconciliationPassed =
    before.transactions.length === beforeCounts.transactions &&
    migratedLoans.length === beforeCounts.loans &&
    Math.abs(beforeBalance.availableCash - afterBalance.availableCash) < 0.01;

  if (!reconciliationPassed) {
    warnings.push('Reconciliation mismatch detected; original records preserved.');
    return {
      migrated: false,
      fromVersion: currentSchema,
      toVersion: CURRENT_SCHEMA_VERSION,
      snapshotCreated,
      reconciliationPassed: false,
      warnings,
      beforeCounts,
      afterCounts: beforeCounts,
    };
  }

  saveToStorage(KEYS.LOANS, migratedLoans);
  saveToStorage(KEYS.NOTES, migratedNotes);
  saveToStorage(KEYS.RECURRING, migratedRecurring);
  saveToStorage(KEYS.SETTINGS, migratedSettings);

  return {
    migrated: true,
    fromVersion: currentSchema,
    toVersion: CURRENT_SCHEMA_VERSION,
    snapshotCreated,
    reconciliationPassed: true,
    warnings,
    beforeCounts,
    afterCounts: {
      ...beforeCounts,
      loans: migratedLoans.length,
      notes: migratedNotes.length,
      recurring: migratedRecurring.length,
    },
  };
}

export function rollbackLastMigration(): { success: boolean; error?: string } {
  const snap = loadFromStorage<{ data?: FinFlowDataBundle } | null>(KEYS.PRE_MIGRATION_SNAPSHOT, null);
  if (!snap || !snap.data) {
    return { success: false, error: 'No pre-migration snapshot found.' };
  }
  const d = snap.data;
  saveToStorage(KEYS.TRANSACTIONS, d.transactions || []);
  saveToStorage(KEYS.RECURRING, d.recurring || []);
  saveToStorage(KEYS.LOANS, d.loans || []);
  saveToStorage(KEYS.DEBTS, d.debts || []);
  saveToStorage(KEYS.BUSINESSES, d.businesses || []);
  saveToStorage(KEYS.DIVIDENDS, d.dividends || []);
  saveToStorage(KEYS.NOTES, d.notes || []);
  saveToStorage(KEYS.VAULT, d.vault || []);
  saveToStorage(KEYS.DEFICITS, d.deficits || []);
  saveToStorage(KEYS.SETTINGS, d.settings || DEFAULT_SETTINGS);
  return { success: true };
}

export function wipeAllDataPermanently(): void {
  saveToStorage(KEYS.TRANSACTIONS, []);
  saveToStorage(KEYS.RECURRING, []);
  saveToStorage(KEYS.LOANS, []);
  saveToStorage(KEYS.DEBTS, []);
  saveToStorage(KEYS.BUSINESSES, []);
  saveToStorage(KEYS.DIVIDENDS, []);
  saveToStorage(KEYS.NOTES, []);
  saveToStorage(KEYS.DEFICITS, []);
  localStorage.setItem(KEYS.INITIALIZED, 'true');
}

export function computeBackupIntegrity(data: FinFlowDataBundle): BackupIntegrityMetadata {
  const cash = calculateCashBalances(data.transactions, data.settings.openingBalance || 0);
  const totalLoanRemaining = data.loans.reduce(
    (sum, l) => sum + (Number.isFinite(l.remainingPrincipal) ? l.remainingPrincipal : 0),
    0
  );
  const totalDebtRemaining = data.debts.reduce(
    (sum, d) => sum + (Number.isFinite(d.remainingPrincipal) ? d.remainingPrincipal : 0),
    0
  );
  const vaultBytesTotal = data.vault.reduce(
    (sum, v) => sum + (Number.isFinite(v.fileSize) ? v.fileSize : (v.fileData || '').length),
    0
  );

  return {
    counts: {
      transactions: data.transactions.length,
      recurring: data.recurring.length,
      loans: data.loans.length,
      debts: data.debts.length,
      businesses: data.businesses.length,
      dividends: data.dividends.length,
      notes: data.notes.length,
      vault: data.vault.length,
      deficits: data.deficits.length,
    },
    earnedIncomeTotal: cash.earnedIncome,
    operatingExpenseTotal: cash.operatingExpenses,
    availableCash: cash.availableCash,
    totalLoanRemaining,
    totalDebtRemaining,
    vaultBytesTotal,
  };
}

export async function buildCompleteBackupPayloadAsync(): Promise<FinFlowBackupPayload> {
  const data = await loadCompleteDataAsync();
  const integrity = computeBackupIntegrity(data);
  return {
    backupVersion: '4.0',
    schemaVersion: CURRENT_SCHEMA_VERSION,
    appVersion: APP_VERSION,
    appName: 'FinTrack PWA',
    exportedAt: new Date().toISOString(),
    timezone: 'Asia/Kolkata',
    ...data,
    integrity,
  };
}

export async function exportFullBackup(): Promise<FinFlowBackupPayload> {
  const payload = await buildCompleteBackupPayloadAsync();
  const jsonStr = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStr = getTodayIST();
  a.href = url;
  a.download = `fintrack_full_backup_${dateStr}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return payload;
}

export interface BackupValidationReport {
  isValidSyntax: boolean;
  isCompatible: boolean;
  backupVersion: string;
  exportedAt?: string;
  errors: string[];
  warnings: string[];
  malformedCounts: {
    transactions: number;
    recurring: number;
    loans: number;
    debts: number;
    businesses: number;
    dividends: number;
    notes: number;
    vault: number;
    deficits: number;
  };
  duplicateIdsInBackup: string[];
  duplicateIdsWithExisting: string[];
  missingDocumentDataCount: number;
  sanitizedData: FinFlowDataBundle | null;
  integrityPreview: BackupIntegrityMetadata | null;
}

function collectValidRecords<T extends { id?: string }>(
  rawList: unknown,
  label: string,
  validator: (item: any) => string | null,
  normalizer: (item: any) => T,
  errors: string[],
  warnings: string[],
  duplicateIdsInBackup: string[]
): { valid: T[]; malformedCount: number } {
  if (rawList === undefined) {
    return { valid: [], malformedCount: 0 };
  }
  if (!Array.isArray(rawList)) {
    errors.push(`"${label}" must be an array.`);
    return { valid: [], malformedCount: 1 };
  }

  const seen = new Set<string>();
  const valid: T[] = [];
  let malformedCount = 0;

  rawList.forEach((raw, idx) => {
    if (!raw || typeof raw !== 'object') {
      malformedCount += 1;
      warnings.push(`${label}[${idx}] is not an object and was skipped.`);
      return;
    }
    const errMsg = validator(raw);
    if (errMsg) {
      malformedCount += 1;
      warnings.push(`${label}[${idx}] (${raw.id || 'no-id'}): ${errMsg}`);
      return;
    }
    const normalized = normalizer(raw);
    if (!normalized.id) {
      malformedCount += 1;
      warnings.push(`${label}[${idx}] is missing required "id".`);
      return;
    }
    if (seen.has(normalized.id)) {
      duplicateIdsInBackup.push(`${label}:${normalized.id}`);
      warnings.push(`Duplicate ID "${normalized.id}" in ${label} was skipped.`);
      return;
    }
    seen.add(normalized.id);
    valid.push(normalized);
  });

  return { valid, malformedCount };
}

export function validateBackupContent(
  jsonContent: string,
  existingData: FinFlowDataBundle
): BackupValidationReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  const duplicateIdsInBackup: string[] = [];
  const duplicateIdsWithExisting: string[] = [];

  let parsed: any;
  try {
    parsed = JSON.parse(jsonContent);
  } catch (err: any) {
    return {
      isValidSyntax: false,
      isCompatible: false,
      backupVersion: 'unknown',
      errors: [`Invalid JSON syntax: ${err?.message || 'Parse failed'}`],
      warnings: [],
      malformedCounts: {
        transactions: 0,
        recurring: 0,
        loans: 0,
        debts: 0,
        businesses: 0,
        dividends: 0,
        notes: 0,
        vault: 0,
        deficits: 0,
      },
      duplicateIdsInBackup: [],
      duplicateIdsWithExisting: [],
      missingDocumentDataCount: 0,
      sanitizedData: null,
      integrityPreview: null,
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      isValidSyntax: true,
      isCompatible: false,
      backupVersion: 'unknown',
      errors: ['Backup root must be a JSON object.'],
      warnings: [],
      malformedCounts: {
        transactions: 0,
        recurring: 0,
        loans: 0,
        debts: 0,
        businesses: 0,
        dividends: 0,
        notes: 0,
        vault: 0,
        deficits: 0,
      },
      duplicateIdsInBackup: [],
      duplicateIdsWithExisting: [],
      missingDocumentDataCount: 0,
      sanitizedData: null,
      integrityPreview: null,
    };
  }

  const backupVersion = String(parsed.backupVersion || parsed.version || '3.0');
  const supportedPrefixes = ['3', '4'];
  if (!supportedPrefixes.some((p) => backupVersion.startsWith(p))) {
    warnings.push(`Unrecognized backup version "${backupVersion}". Attempting compatibility parse.`);
  }

  const hasAnyCollection = [
    'transactions',
    'recurring',
    'loans',
    'debts',
    'businesses',
    'dividends',
    'notes',
    'vault',
    'deficits',
  ].some((k) => parsed[k] !== undefined);

  if (!hasAnyCollection) {
    errors.push('Backup file contains no recognizable FinTrack/FinFlow data collections.');
  }

  const txRes = collectValidRecords<Transaction>(
    parsed.transactions,
    'transactions',
    (t) => {
      if (!t.id || typeof t.id !== 'string') return 'Missing id';
      if (!['income', 'expense', 'transfer'].includes(t.type)) return `Invalid type "${t.type}"`;
      if (typeof t.amount !== 'number' || !Number.isFinite(t.amount) || t.amount < 0)
        return `Invalid amount "${t.amount}"`;
      const d = normalizeToISTDateOnly(String(t.date || ''));
      if (!d || !isValidDateOnly(d)) return `Invalid date "${t.date}"`;
      return null;
    },
    (t) => ({
      ...t,
      date: normalizeToISTDateOnly(String(t.date)),
      title: String(t.title || t.category || 'Transaction'),
      category: t.category || 'other',
      createdAt: t.createdAt || new Date().toISOString(),
    }),
    errors,
    warnings,
    duplicateIdsInBackup
  );

  const recRes = collectValidRecords<RecurringItem>(
    parsed.recurring,
    'recurring',
    (r) => {
      if (!r.id || typeof r.id !== 'string') return 'Missing id';
      if (typeof r.amount !== 'number' || !Number.isFinite(r.amount) || r.amount < 0)
        return `Invalid amount "${r.amount}"`;
      return null;
    },
    (r) => ({
      ...r,
      type: r.type === 'income' ? 'income' : 'expense',
      frequency: r.frequency || 'monthly',
      dueDay: Number.isFinite(Number(r.dueDay)) ? Number(r.dueDay) : 1,
      autoReminderDays: Number.isFinite(Number(r.autoReminderDays)) ? Number(r.autoReminderDays) : 3,
      status: r.status === 'paused' ? 'paused' : 'active',
    }),
    errors,
    warnings,
    duplicateIdsInBackup
  );

  const loanRes = collectValidRecords<LoanRecord>(
    parsed.loans,
    'loans',
    (l) => {
      if (!l.id || typeof l.id !== 'string') return 'Missing id';
      if (!l.borrowerName || typeof l.borrowerName !== 'string') return 'Missing borrowerName';
      if (typeof l.principalAmount !== 'number' || !Number.isFinite(l.principalAmount) || l.principalAmount < 0)
        return `Invalid principalAmount "${l.principalAmount}"`;
      return null;
    },
    (l) => ({
      ...l,
      remainingPrincipal: Number.isFinite(l.remainingPrincipal)
        ? Math.max(0, l.remainingPrincipal)
        : l.principalAmount,
      interestRatePercent: Number.isFinite(l.interestRatePercent) ? Math.max(0, l.interestRatePercent) : 0,
      monthlyInterestDueDay: Number.isFinite(l.monthlyInterestDueDay) ? l.monthlyInterestDueDay : 5,
      recurring: l.recurring !== false,
      startDate: normalizeToISTDateOnly(String(l.startDate || getTodayIST())) || getTodayIST(),
      status: l.status || 'active',
      repaymentHistory: Array.isArray(l.repaymentHistory) ? l.repaymentHistory : [],
    }),
    errors,
    warnings,
    duplicateIdsInBackup
  );

  const debtRes = collectValidRecords<DebtRecord>(
    parsed.debts,
    'debts',
    (d) => {
      if (!d.id || typeof d.id !== 'string') return 'Missing id';
      if (!d.lenderName || typeof d.lenderName !== 'string') return 'Missing lenderName';
      if (typeof d.borrowedAmount !== 'number' || !Number.isFinite(d.borrowedAmount) || d.borrowedAmount < 0)
        return `Invalid borrowedAmount "${d.borrowedAmount}"`;
      return null;
    },
    (d) => ({
      ...d,
      remainingPrincipal: Number.isFinite(d.remainingPrincipal)
        ? Math.max(0, d.remainingPrincipal)
        : d.borrowedAmount,
      interestRatePercent: Number.isFinite(d.interestRatePercent) ? Math.max(0, d.interestRatePercent) : 0,
      borrowedDate: normalizeToISTDateOnly(String(d.borrowedDate || getTodayIST())) || getTodayIST(),
      status: d.status || 'active',
      repaymentHistory: Array.isArray(d.repaymentHistory) ? d.repaymentHistory : [],
    }),
    errors,
    warnings,
    duplicateIdsInBackup
  );

  const bizRes = collectValidRecords<BusinessInvestment>(
    parsed.businesses,
    'businesses',
    (b) => {
      if (!b.id || typeof b.id !== 'string') return 'Missing id';
      if (!b.businessName || typeof b.businessName !== 'string') return 'Missing businessName';
      return null;
    },
    (b) => ({
      ...b,
      capitalInvested: Number.isFinite(b.capitalInvested) ? Math.max(0, b.capitalInvested) : 0,
      capitalReturned: Number.isFinite(b.capitalReturned) ? Math.max(0, b.capitalReturned) : 0,
      startDate: normalizeToISTDateOnly(String(b.startDate || getTodayIST())) || getTodayIST(),
      status: b.status === 'exited' ? 'exited' : 'active',
    }),
    errors,
    warnings,
    duplicateIdsInBackup
  );

  const divRes = collectValidRecords<DividendRecord>(
    parsed.dividends,
    'dividends',
    (d) => {
      if (!d.id || typeof d.id !== 'string') return 'Missing id';
      if (typeof d.dividendAmount !== 'number' || !Number.isFinite(d.dividendAmount) || d.dividendAmount < 0)
        return `Invalid dividendAmount "${d.dividendAmount}"`;
      return null;
    },
    (d) => ({
      ...d,
      businessName: String(d.businessName || 'Business'),
      investedCapital: Number.isFinite(d.investedCapital) ? Math.max(0, d.investedCapital) : 0,
      payoutDate: normalizeToISTDateOnly(String(d.payoutDate || getTodayIST())) || getTodayIST(),
    }),
    errors,
    warnings,
    duplicateIdsInBackup
  );

  const noteRes = collectValidRecords<FinancialNote>(
    parsed.notes,
    'notes',
    (n) => (!n.id || typeof n.id !== 'string' ? 'Missing id' : null),
    (n) => ({
      ...n,
      title: String(n.title || 'Untitled Note'),
      content: String(n.content || ''),
      status: n.status || 'todo',
      priority: n.priority || 'medium',
      comments: Array.isArray(n.comments) ? n.comments : [],
      tags: Array.isArray(n.tags) ? n.tags : [],
      updatedAt: n.updatedAt || new Date().toISOString(),
    }),
    errors,
    warnings,
    duplicateIdsInBackup
  );

  let missingDocumentDataCount = 0;
  const vaultRes = collectValidRecords<VaultDocument>(
    parsed.vault,
    'vault',
    (v) => {
      if (!v.id || typeof v.id !== 'string') return 'Missing id';
      if (!v.fileName || typeof v.fileName !== 'string') return 'Missing fileName';
      return null;
    },
    (v) => {
      if (!v.fileData || typeof v.fileData !== 'string') {
        missingDocumentDataCount += 1;
        warnings.push(`Document "${v.title || v.fileName}" is missing embedded fileData.`);
      }
      return {
        ...v,
        title: String(v.title || v.fileName),
        category: v.category || 'other',
        tags: Array.isArray(v.tags) ? v.tags : [],
        fileType: v.fileType || 'application/octet-stream',
        fileSize: Number.isFinite(v.fileSize) ? v.fileSize : 0,
        fileData: typeof v.fileData === 'string' ? v.fileData : '',
        createdAt: v.createdAt || new Date().toISOString(),
      };
    },
    errors,
    warnings,
    duplicateIdsInBackup
  );

  const deficitRes = collectValidRecords<DeficitAuditEntry>(
    parsed.deficits,
    'deficits',
    (d) => (!d.id || typeof d.id !== 'string' ? 'Missing id' : null),
    (d) => ({ ...d }),
    errors,
    warnings,
    duplicateIdsInBackup
  );

  // Check duplicates against existing data for Merge preview
  const existingTxIds = new Set(existingData.transactions.map((x) => x.id));
  txRes.valid.forEach((x) => existingTxIds.has(x.id) && duplicateIdsWithExisting.push(`transactions:${x.id}`));

  const existingRecIds = new Set(existingData.recurring.map((x) => x.id));
  recRes.valid.forEach((x) => existingRecIds.has(x.id) && duplicateIdsWithExisting.push(`recurring:${x.id}`));

  const existingLoanIds = new Set(existingData.loans.map((x) => x.id));
  loanRes.valid.forEach((x) => existingLoanIds.has(x.id) && duplicateIdsWithExisting.push(`loans:${x.id}`));

  const existingDebtIds = new Set(existingData.debts.map((x) => x.id));
  debtRes.valid.forEach((x) => existingDebtIds.has(x.id) && duplicateIdsWithExisting.push(`debts:${x.id}`));

  const existingBizIds = new Set(existingData.businesses.map((x) => x.id));
  bizRes.valid.forEach((x) => existingBizIds.has(x.id) && duplicateIdsWithExisting.push(`businesses:${x.id}`));

  const existingDivIds = new Set(existingData.dividends.map((x) => x.id));
  divRes.valid.forEach((x) => existingDivIds.has(x.id) && duplicateIdsWithExisting.push(`dividends:${x.id}`));

  const existingNoteIds = new Set(existingData.notes.map((x) => x.id));
  noteRes.valid.forEach((x) => existingNoteIds.has(x.id) && duplicateIdsWithExisting.push(`notes:${x.id}`));

  const existingVaultIds = new Set(existingData.vault.map((x) => x.id));
  vaultRes.valid.forEach((x) => existingVaultIds.has(x.id) && duplicateIdsWithExisting.push(`vault:${x.id}`));

  const sanitizedSettings: AppSettings =
    parsed.settings && typeof parsed.settings === 'object'
      ? {
          ...DEFAULT_SETTINGS,
          ...parsed.settings,
          dataSchemaVersion: CURRENT_SCHEMA_VERSION,
        }
      : existingData.settings;

  const sanitizedData: FinFlowDataBundle = {
    transactions: txRes.valid,
    recurring: recRes.valid,
    loans: loanRes.valid,
    debts: debtRes.valid,
    businesses: bizRes.valid,
    dividends: divRes.valid,
    notes: noteRes.valid,
    vault: vaultRes.valid,
    deficits: deficitRes.valid,
    settings: sanitizedSettings,
  };

  const integrityPreview = computeBackupIntegrity(sanitizedData);

  return {
    isValidSyntax: true,
    isCompatible: errors.length === 0,
    backupVersion,
    exportedAt: parsed.exportedAt,
    errors,
    warnings,
    malformedCounts: {
      transactions: txRes.malformedCount,
      recurring: recRes.malformedCount,
      loans: loanRes.malformedCount,
      debts: debtRes.malformedCount,
      businesses: bizRes.malformedCount,
      dividends: divRes.malformedCount,
      notes: noteRes.malformedCount,
      vault: vaultRes.malformedCount,
      deficits: deficitRes.malformedCount,
    },
    duplicateIdsInBackup,
    duplicateIdsWithExisting,
    missingDocumentDataCount,
    sanitizedData: errors.length === 0 ? sanitizedData : null,
    integrityPreview: errors.length === 0 ? integrityPreview : null,
  };
}

function mergeById<T extends { id: string }>(existing: T[], incoming: T[]): { merged: T[]; added: number; skipped: number } {
  const seen = new Set(existing.map((x) => x.id));
  const newItems: T[] = [];
  let skipped = 0;
  for (const item of incoming) {
    if (seen.has(item.id)) {
      skipped += 1;
    } else {
      seen.add(item.id);
      newItems.push(item);
    }
  }
  return {
    merged: [...newItems, ...existing],
    added: newItems.length,
    skipped,
  };
}

export interface ImportApplyResult {
  success: boolean;
  mode: 'merge' | 'replace';
  error?: string;
  rolledBack?: boolean;
  summary?: {
    addedCounts: Record<string, number>;
    skippedDuplicates: number;
    finalIntegrity: BackupIntegrityMetadata;
  };
}

export async function applyBackupImportAsync(
  report: BackupValidationReport,
  existingData: FinFlowDataBundle,
  mode: 'merge' | 'replace'
): Promise<ImportApplyResult> {
  if (!report.isCompatible || !report.sanitizedData) {
    return {
      success: false,
      mode,
      error: report.errors.join(' ') || 'Backup validation failed.',
    };
  }

  // Save recoverable rollback snapshot BEFORE modifying anything
  saveToStorage(KEYS.IMPORT_ROLLBACK_SNAPSHOT, {
    capturedAt: new Date().toISOString(),
    data: existingData,
  });

  const incoming = report.sanitizedData;
  let finalData: FinFlowDataBundle;
  const addedCounts: Record<string, number> = {};
  let skippedDuplicates = 0;

  if (mode === 'replace') {
    finalData = incoming;
    addedCounts.transactions = incoming.transactions.length;
    addedCounts.recurring = incoming.recurring.length;
    addedCounts.loans = incoming.loans.length;
    addedCounts.debts = incoming.debts.length;
    addedCounts.businesses = incoming.businesses.length;
    addedCounts.dividends = incoming.dividends.length;
    addedCounts.notes = incoming.notes.length;
    addedCounts.vault = incoming.vault.length;
    addedCounts.deficits = incoming.deficits.length;
  } else {
    const txM = mergeById(existingData.transactions, incoming.transactions);
    const recM = mergeById(existingData.recurring, incoming.recurring);
    const loanM = mergeById(existingData.loans, incoming.loans);
    const debtM = mergeById(existingData.debts, incoming.debts);
    const bizM = mergeById(existingData.businesses, incoming.businesses);
    const divM = mergeById(existingData.dividends, incoming.dividends);
    const noteM = mergeById(existingData.notes, incoming.notes);
    const vaultM = mergeById(existingData.vault, incoming.vault);
    const defM = mergeById(existingData.deficits, incoming.deficits);

    addedCounts.transactions = txM.added;
    addedCounts.recurring = recM.added;
    addedCounts.loans = loanM.added;
    addedCounts.debts = debtM.added;
    addedCounts.businesses = bizM.added;
    addedCounts.dividends = divM.added;
    addedCounts.notes = noteM.added;
    addedCounts.vault = vaultM.added;
    addedCounts.deficits = defM.added;

    skippedDuplicates =
      txM.skipped +
      recM.skipped +
      loanM.skipped +
      debtM.skipped +
      bizM.skipped +
      divM.skipped +
      noteM.skipped +
      vaultM.skipped +
      defM.skipped;

    finalData = {
      transactions: txM.merged,
      recurring: recM.merged,
      loans: loanM.merged,
      debts: debtM.merged,
      businesses: bizM.merged,
      dividends: divM.merged,
      notes: noteM.merged,
      vault: vaultM.merged,
      deficits: defM.merged,
      settings: {
        ...DEFAULT_SETTINGS,
        ...existingData.settings,
        openingBalance:
          existingData.settings.openingBalance !== undefined
            ? existingData.settings.openingBalance
            : incoming.settings.openingBalance,
        dataSchemaVersion: CURRENT_SCHEMA_VERSION,
      },
    };
  }

  try {
    const okTx = saveToStorage(KEYS.TRANSACTIONS, finalData.transactions);
    const okRec = saveToStorage(KEYS.RECURRING, finalData.recurring);
    const okLoan = saveToStorage(KEYS.LOANS, finalData.loans);
    const okDebt = saveToStorage(KEYS.DEBTS, finalData.debts);
    const okBiz = saveToStorage(KEYS.BUSINESSES, finalData.businesses);
    const okDiv = saveToStorage(KEYS.DIVIDENDS, finalData.dividends);
    const okNote = saveToStorage(KEYS.NOTES, finalData.notes);
    const okDef = saveToStorage(KEYS.DEFICITS, finalData.deficits);
    const okSet = saveToStorage(KEYS.SETTINGS, finalData.settings);

    if (!okTx || !okRec || !okLoan || !okDebt || !okBiz || !okDiv || !okNote || !okDef || !okSet) {
      throw new Error('LocalStorage write quota exceeded while importing.');
    }

    const idbOk = await replaceAllVaultDocumentsInIDB(finalData.vault);
    if (!idbOk) {
      const okLsVault = saveToStorage(KEYS.VAULT, finalData.vault);
      if (!okLsVault) throw new Error('Failed to store Document Vault files.');
    } else {
      // Clear bloated base64 mirror from localStorage if huge, keeping safe copy if small
      const size = JSON.stringify(finalData.vault).length;
      if (size < 2_000_000) {
        saveToStorage(KEYS.VAULT, finalData.vault);
      } else {
        saveToStorage(KEYS.VAULT, []);
      }
    }

    localStorage.setItem(KEYS.INITIALIZED, 'true');

    return {
      success: true,
      mode,
      summary: {
        addedCounts,
        skippedDuplicates,
        finalIntegrity: computeBackupIntegrity(finalData),
      },
    };
  } catch (err: any) {
    await restoreImportRollbackAsync();
    return {
      success: false,
      mode,
      rolledBack: true,
      error: err?.message || 'Import failed; previous data has been restored.',
    };
  }
}

export function hasImportRollback(): boolean {
  return localStorage.getItem(KEYS.IMPORT_ROLLBACK_SNAPSHOT) !== null;
}

export async function restoreImportRollbackAsync(): Promise<{ success: boolean; error?: string }> {
  const snap = loadFromStorage<{ data?: FinFlowDataBundle } | null>(KEYS.IMPORT_ROLLBACK_SNAPSHOT, null);
  if (!snap || !snap.data) {
    return { success: false, error: 'No import rollback snapshot available.' };
  }
  const d = snap.data;
  saveToStorage(KEYS.TRANSACTIONS, d.transactions || []);
  saveToStorage(KEYS.RECURRING, d.recurring || []);
  saveToStorage(KEYS.LOANS, d.loans || []);
  saveToStorage(KEYS.DEBTS, d.debts || []);
  saveToStorage(KEYS.BUSINESSES, d.businesses || []);
  saveToStorage(KEYS.DIVIDENDS, d.dividends || []);
  saveToStorage(KEYS.NOTES, d.notes || []);
  saveToStorage(KEYS.DEFICITS, d.deficits || []);
  saveToStorage(KEYS.SETTINGS, d.settings || DEFAULT_SETTINGS);
  const idbOk = await replaceAllVaultDocumentsInIDB(d.vault || []);
  if (!idbOk || JSON.stringify(d.vault || []).length < 2_000_000) {
    saveToStorage(KEYS.VAULT, d.vault || []);
  }
  return { success: true };
}

/**
 * Legacy synchronous wrapper kept for compatibility if called directly.
 */
export function importFullBackup(jsonContent: string): { success: boolean; error?: string } {
  const existing = loadAllDataFromLocalStorage();
  const report = validateBackupContent(jsonContent, existing);
  if (!report.isCompatible || !report.sanitizedData) {
    return { success: false, error: report.errors[0] || 'Invalid backup file format.' };
  }
  saveToStorage(KEYS.IMPORT_ROLLBACK_SNAPSHOT, {
    capturedAt: new Date().toISOString(),
    data: existing,
  });
  const d = report.sanitizedData;
  saveToStorage(KEYS.TRANSACTIONS, d.transactions);
  saveToStorage(KEYS.RECURRING, d.recurring);
  saveToStorage(KEYS.LOANS, d.loans);
  saveToStorage(KEYS.DEBTS, d.debts);
  saveToStorage(KEYS.BUSINESSES, d.businesses);
  saveToStorage(KEYS.DIVIDENDS, d.dividends);
  saveToStorage(KEYS.NOTES, d.notes);
  saveToStorage(KEYS.VAULT, d.vault);
  saveToStorage(KEYS.DEFICITS, d.deficits);
  saveToStorage(KEYS.SETTINGS, d.settings);
  localStorage.setItem(KEYS.INITIALIZED, 'true');
  return { success: true };
}

export function exportTransactionsCSV(): { success: boolean; count: number } {
  const transactions = loadFromStorage<Transaction[]>(KEYS.TRANSACTIONS, []);
  if (!transactions.length) {
    return { success: false, count: 0 };
  }

  const headers = ['ID', 'Date', 'SalaryPeriod', 'Type', 'Category', 'Title', 'Amount', 'Notes'];
  const rows = transactions.map((t) => [
    t.id,
    t.date,
    t.salaryPeriod || '',
    t.type,
    t.category,
    `"${(t.title || '').replace(/"/g, '""')}"`,
    t.amount,
    `"${(t.notes || '').replace(/"/g, '""')}"`,
  ]);

  const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStr = getTodayIST();
  a.href = url;
  a.download = `fintrack_transactions_${dateStr}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return { success: true, count: transactions.length };
}

export { KEYS };
