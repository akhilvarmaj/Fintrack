import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_SETTINGS,
  validateBackupContent,
  applyBackupImportAsync,
  loadAllDataFromLocalStorage,
  buildCompleteBackupPayloadAsync,
  restoreImportRollbackAsync,
} from '../src/utils/storage';
import {
  calculateCashBalances,
  calculateHistoricalBalances,
  calculateDebtMetrics,
  calculateLoanMetrics,
} from '../src/utils/financeEngine';

function installMockLocalStorage() {
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
  (globalThis as any).localStorage = mockStorage;
  return store;
}

test('v3.1 backup compatibility: validates, imports, and reconciles attached finflow_full_backup JSON without data loss', async () => {
  installMockLocalStorage();
  const backupPath = path.resolve(
    process.cwd(),
    'public/assets/aistudio/finflow_full_backup_2026-12-13_1a8e8977.json'
  );
  const rawJson = fs.readFileSync(backupPath, 'utf8');
  const existing = loadAllDataFromLocalStorage();

  const report = validateBackupContent(rawJson, existing);
  assert.equal(report.isValidSyntax, true);
  assert.equal(report.isCompatible, true);
  assert.equal(report.backupVersion, '3.1');
  assert.deepEqual(report.errors, []);

  // Zero dropped or malformed records across every collection
  assert.equal(report.malformedCounts.transactions, 0);
  assert.equal(report.malformedCounts.recurring, 0);
  assert.equal(report.malformedCounts.loans, 0);
  assert.equal(report.malformedCounts.debts, 0);
  assert.equal(report.malformedCounts.notes, 0);
  assert.equal(report.malformedCounts.vault, 0);

  const sanitized = report.sanitizedData!;
  assert.equal(sanitized.transactions.length, 47);
  assert.equal(sanitized.recurring.length, 15);
  assert.equal(sanitized.loans.length, 5);
  assert.equal(sanitized.debts.length, 4);
  assert.equal(sanitized.notes.length, 1);
  assert.equal(sanitized.vault.length, 1);

  // Verify debt normalization from v3.1 fields (principalAmount/remainingBalance/borrowDate/settled)
  const debtSummary = calculateDebtMetrics(sanitized.debts);
  assert.equal(debtSummary.totalBorrowed, 414000);
  assert.equal(debtSummary.totalOutstandingLiability, 220000);
  assert.equal(debtSummary.totalPrincipalRepaid, 194000);
  assert.equal(debtSummary.activeDebtCount, 1);
  assert.equal(debtSummary.clearedDebtCount, 3);

  // Verify loan metrics
  const loanSummary = calculateLoanMetrics(sanitized.loans, '2026-12-13');
  assert.equal(loanSummary.totalOutstandingPrincipal, 1300000);

  // Verify openingBalances preservation & monthly cash reconciliation
  assert.deepEqual(sanitized.settings.openingBalances, { '2026-11': 0, '2026-12': 269000 });
  const cash = calculateCashBalances(
    sanitized.transactions,
    sanitized.settings.openingBalance || 0,
    '2026-12-13',
    sanitized.settings.openingBalances
  );
  assert.equal(cash.anchoredMonthKey, '2026-12');
  assert.equal(cash.openingBalance, 269000);
  assert.equal(cash.availableCash, 269000 - 227987); // 41,013

  const decHist = calculateHistoricalBalances(
    sanitized.transactions,
    0,
    2026,
    12,
    sanitized.settings.openingBalances
  );
  assert.equal(decHist.openingBalance, 269000);
  assert.equal(decHist.closingBalance, 41013);

  // Verify vault PDF preserved
  assert.equal(sanitized.vault[0].fileName, 'G-05-04 LS.pdf');
  assert.equal(sanitized.vault[0].fileSize, 9582079);
  assert.ok(sanitized.vault[0].fileData.startsWith('data:application/pdf;base64,'));

  // Apply import in replace mode & verify rollback snapshot works cleanly
  const applied = await applyBackupImportAsync(report, existing, 'replace');
  assert.equal(applied.success, true);
  assert.equal(applied.summary?.addedCounts.debts, 4);
  assert.equal(applied.summary?.addedCounts.transactions, 47);

  // Round-trip export preserves openingBalances & all counts
  const roundTrip = await buildCompleteBackupPayloadAsync();
  assert.deepEqual(roundTrip.openingBalances, { '2026-11': 0, '2026-12': 269000 });
  assert.equal(roundTrip.debts.length, 4);
  assert.equal(roundTrip.transactions.length, 47);

  const rollback = await restoreImportRollbackAsync();
  assert.equal(rollback.success, true);
  assert.equal(loadAllDataFromLocalStorage().settings.pin, DEFAULT_SETTINGS.pin);
});
