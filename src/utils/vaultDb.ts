import { VaultDocument } from '../types/finance';

const DB_NAME = 'finflow_vault_indexed_db';
const DB_VERSION = 1;
const STORE_NAME = 'vault_documents';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not supported in this environment.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Retrieve all vault documents from IndexedDB
 */
export async function getAllVaultDocuments(): Promise<VaultDocument[]> {
  try {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();

      req.onsuccess = () => {
        resolve(req.result as VaultDocument[] || []);
      };
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.error('Failed to get vault documents from IndexedDB, falling back:', err);
    return [];
  }
}

/**
 * Store or update a vault document in IndexedDB
 */
export async function saveVaultDocument(doc: VaultDocument): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(doc);

    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

/**
 * Save multiple documents at once (used during JSON restore)
 */
export async function saveMultipleVaultDocuments(docs: VaultDocument[]): Promise<void> {
  if (!docs.length) return;
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    for (const doc of docs) {
      store.put(doc);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/**
 * Delete a single document by ID from IndexedDB
 */
export async function deleteVaultDocument(id: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(id);

    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

/**
 * Clear all vault documents from IndexedDB
 */
export async function clearAllVaultDocuments(): Promise<void> {
  try {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.clear();

      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.error('Failed to clear vault IndexedDB:', err);
  }
}

/**
 * Migrate legacy documents stored in localStorage to IndexedDB
 * to ensure files are never lost on reload or capped by 5MB limit.
 */
export async function migrateLegacyLocalStorageVault(): Promise<VaultDocument[]> {
  try {
    // Check legacy storage keys
    const legacyRaw = localStorage.getItem('finflow_vault_v3');
    let legacyDocs: VaultDocument[] = [];
    if (legacyRaw) {
      try {
        legacyDocs = JSON.parse(legacyRaw);
      } catch {}
    }

    // Get current IndexedDB documents
    const idbDocs = await getAllVaultDocuments();

    // If legacy documents exist that are not yet in IDB, migrate them
    if (legacyDocs && legacyDocs.length > 0) {
      const idbIds = new Set(idbDocs.map((d) => d.id));
      const toMigrate = legacyDocs.filter((d) => !idbIds.has(d.id));

      if (toMigrate.length > 0) {
        await saveMultipleVaultDocuments(toMigrate);
        idbDocs.push(...toMigrate);
      }

      // Clear heavy Base64 payload from localStorage to free up quota
      localStorage.removeItem('finflow_vault_v3');
    }

    return idbDocs;
  } catch (err) {
    console.error('Vault migration failed:', err);
    return [];
  }
}
