import test from 'node:test';
import assert from 'node:assert/strict';
import {
  KEYS,
  CURRENT_SCHEMA_VERSION,
  initializeFinFlowStorage,
  rollbackLastMigration,
  loadAllDataFromLocalStorage,
  buildCompleteBackupPayloadAsync,
  validateBackupContent,
  applyBackupImportAsync,
  restoreImportRollbackAsync,
} from '../src/utils/storage';

// Lightweight in-memory localStorage mock for Node test runner
function installMockLocalStorage(initial: Record<string, string> = {}) {
  const store = new Map<string, string>(Object.entries(initial));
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

test('migration: preserves all existing v3 data, creates snapshot, reconciles, and supports rollback', () => {
  const legacyTx = [
    {
      id: 'tx-legacy-1',
      type: 'income',
      category: 'salary',
      title: 'Oct Salary',
      amount: 75000,
      date: '2026-10-31',
      createdAt: '2026-10-31T10:00:00.000Z',
    },
    {
      id: 'tx-legacy-2',
      type: 'expense',
      category: 'rent',
      title: 'Oct Rent',
      amount: 20000,
      date: '2026-11-01',
      createdAt: '2026-11-01T10:00:00.000Z',
    },
  ];
  const legacyLoans = [
    {
      id: 'loan-legacy-1',
      borrowerName: 'Suresh',
      principalAmount: 50000,
      remainingPrincipal: 50000,
      interestRatePercent: 2,
      monthlyInterestDueDay: 10,
      recurring: true,
      startDate: '2026-10-05',
      status: 'active',
      repaymentHistory: [],
    },
  ];
  const legacyVault = [
    {
      id: 'doc-legacy-1',
      title: 'PAN Card',
      category: 'identity',
      tags: ['pan'],
      fileName: 'pan.png',
      fileType: 'image/png',
      fileSize: 1200,
      fileData: 'data:image/png;base64,iVBORw0KGgo=',
      createdAt: '2026-10-15T10:00:00.000Z',
    },
  ];

  installMockLocalStorage({
    [KEYS.INITIALIZED]: 'true',
    [KEYS.TRANSACTIONS]: JSON.stringify(legacyTx),
    [KEYS.RECURRING]: JSON.stringify([]),
    [KEYS.LOANS]: JSON.stringify(legacyLoans),
    [KEYS.DIVIDENDS]: JSON.stringify([]),
    [KEYS.NOTES]: JSON.stringify([]),
    [KEYS.VAULT]: JSON.stringify(legacyVault),
    [KEYS.DEFICITS]: JSON.stringify([]),
    [KEYS.SETTINGS]: JSON.stringify({
      pin: '4321',
      masterPassword: 'secret',
      isPinEnabled: true,
      theme: 'light',
      currency: 'INR',
      numberNotation: 'indian',
      isPrivacyMode: false,
      openingBalance: 15000,
    }),
  });

  const report = initializeFinFlowStorage();
  assert.equal(report.migrated, true);
  assert.equal(report.fromVersion, 3);
  assert.equal(report.toVersion, CURRENT_SCHEMA_VERSION);
  assert.equal(report.snapshotCreated, true);
  assert.equal(report.reconciliationPassed, true);
  assert.equal(report.afterCounts.transactions, 2);
  assert.equal(report.afterCounts.loans, 1);
  assert.equal(report.afterCounts.vault, 1);

  const after = loadAllDataFromLocalStorage();
  assert.equal(after.settings.pin, '4321');
  assert.equal(after.settings.openingBalance, 15000);
  assert.equal(after.settings.timezone, 'Asia/Kolkata');
  assert.equal(after.vault[0].fileData, 'data:image/png;base64,iVBORw0KGgo=');

  // Rollback test
  const rb = rollbackLastMigration();
  assert.equal(rb.success, true);
  const rolled = loadAllDataFromLocalStorage();
  assert.equal(rolled.transactions.length, 2);
  const rawRolledSettings = JSON.parse((globalThis as any).localStorage.getItem(KEYS.SETTINGS));
  assert.equal(rawRolledSettings.dataSchemaVersion, undefined);
});

test('backup & import: validates malformed JSON, duplicates, merge vs replace, vault files, and rollback', async () => {
  installMockLocalStorage();
  initializeFinFlowStorage();
  const existing = loadAllDataFromLocalStorage();

  // Invalid JSON syntax
  const badSyntax = validateBackupContent('{bad json', existing);
  assert.equal(badSyntax.isValidSyntax, false);
  assert.equal(badSyntax.isCompatible, false);

  // Valid v3/v4 payload with 1 malformed tx, 1 duplicate ID, 1 missing-data vault doc, 2 valid txs
  const backupJson = JSON.stringify({
    backupVersion: '3.0',
    transactions: [
      {
        id: 'tx-1',
        type: 'income',
        category: 'salary',
        title: 'Salary',
        amount: 60000,
        date: '2026-12-01',
        createdAt: '2026-12-01T10:00:00Z',
      },
      {
        id: 'tx-1', // duplicate ID in backup
        type: 'income',
        category: 'salary',
        title: 'Duplicate Salary',
        amount: 60000,
        date: '2026-12-01',
      },
      {
        id: 'tx-bad',
        type: 'expense',
        amount: -100, // malformed negative
        date: '2026-12-02',
      },
      {
        id: 'tx-2',
        type: 'expense',
        category: 'rent',
        title: 'Rent',
        amount: 15000,
        date: '2026-12-03',
      },
    ],
    vault: [
      {
        id: 'v-1',
        title: 'Insurance PDF',
        category: 'insurance',
        fileName: 'policy.pdf',
        fileType: 'application/pdf',
        fileSize: 24,
        fileData: 'data:application/pdf;base64,JVBERi0=',
      },
      {
        id: 'v-2',
        title: 'Corrupt Metadata Only',
        category: 'other',
        fileName: 'missing.txt',
      },
    ],
    settings: {
      currency: 'INR',
      openingBalance: 5000,
    },
  });

  const preview = validateBackupContent(backupJson, existing);
  assert.equal(preview.isValidSyntax, true);
  assert.equal(preview.isCompatible, true);
  assert.equal(preview.malformedCounts.transactions, 1);
  assert.equal(preview.duplicateIdsInBackup.length, 1);
  assert.equal(preview.missingDocumentDataCount, 1);
  assert.equal(preview.integrityPreview?.counts.transactions, 2);
  assert.equal(preview.integrityPreview?.availableCash, 5000 + 60000 - 15000);

  // Replace import
  const replaceRes = await applyBackupImportAsync(preview, existing, 'replace');
  assert.equal(replaceRes.success, true);
  assert.equal(replaceRes.summary?.finalIntegrity.counts.transactions, 2);
  assert.equal(replaceRes.summary?.finalIntegrity.counts.vault, 2);

  // Merge import with 1 overlapping ID (tx-1) and 1 brand new tx (tx-3)
  const currentAfterReplace = loadAllDataFromLocalStorage();
  const secondJson = JSON.stringify({
    backupVersion: '4.0',
    transactions: [
      {
        id: 'tx-1',
        type: 'income',
        category: 'salary',
        title: 'Salary',
        amount: 60000,
        date: '2026-12-01',
      },
      {
        id: 'tx-3',
        type: 'expense',
        category: 'groceries',
        title: 'Groceries',
        amount: 2000,
        date: '2026-12-04',
      },
    ],
  });
  const secondPreview = validateBackupContent(secondJson, currentAfterReplace);
  assert.equal(secondPreview.duplicateIdsWithExisting.length, 1);

  const mergeRes = await applyBackupImportAsync(secondPreview, currentAfterReplace, 'merge');
  assert.equal(mergeRes.success, true);
  assert.equal(mergeRes.summary?.addedCounts.transactions, 1);
  assert.equal(mergeRes.summary?.skippedDuplicates, 1);
  assert.equal(mergeRes.summary?.finalIntegrity.counts.transactions, 3);
  assert.equal(mergeRes.summary?.finalIntegrity.availableCash, 5000 + 60000 - 15000 - 2000);

  // Export payload integrity matches
  const exported = await buildCompleteBackupPayloadAsync();
  assert.equal(exported.integrity.counts.transactions, 3);
  assert.equal(exported.integrity.availableCash, 48000);

  // Rollback last import restores pre-merge state (2 transactions)
  const rollbackRes = await restoreImportRollbackAsync();
  assert.equal(rollbackRes.success, true);
  assert.equal(loadAllDataFromLocalStorage().transactions.length, 2);
});
