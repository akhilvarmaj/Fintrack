import { VaultDocument } from '../types/finance';
import { logDiagnostic } from './diagnosticsService';

const DB_NAME = 'finflow_vault_db';
const DB_VERSION = 1;
const STORE_NAME = 'documents';

function hasIndexedDB(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openVaultDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!hasIndexedDB()) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Failed to open Vault IndexedDB'));
  });
}

export async function getAllVaultDocumentsFromIDB(): Promise<VaultDocument[]> {
  if (!hasIndexedDB()) return [];
  try {
    const db = await openVaultDB();
    return await new Promise<VaultDocument[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as VaultDocument[]) || []);
      req.onerror = () => reject(req.error || new Error('Failed to read Vault documents'));
    });
  } catch (err: any) {
    console.warn('IndexedDB Vault read fallback:', err);
    logDiagnostic('WARNING', {
      module: 'vaultDb',
      operation: 'getAllVaultDocumentsFromIDB',
      errorCategory: 'indexeddb_vault',
      message: err?.message || 'IndexedDB Vault read failed; using localStorage fallback',
      stackTrace: err?.stack,
    });
    return [];
  }
}

export async function putVaultDocumentInIDB(doc: VaultDocument): Promise<boolean> {
  if (!hasIndexedDB()) return false;
  try {
    const db = await openVaultDB();
    return await new Promise<boolean>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(doc);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error || new Error('Failed to save Vault document'));
    });
  } catch (err: any) {
    console.warn('IndexedDB Vault write fallback:', err);
    logDiagnostic('ERROR', {
      module: 'vaultDb',
      operation: 'putVaultDocumentInIDB',
      errorCategory: 'indexeddb_vault',
      message: err?.message || 'IndexedDB Vault write failed',
      stackTrace: err?.stack,
      recordRefs: [`vault:${doc.id}`],
    });
    return false;
  }
}

export async function deleteVaultDocumentFromIDB(id: string): Promise<boolean> {
  if (!hasIndexedDB()) return false;
  try {
    const db = await openVaultDB();
    return await new Promise<boolean>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(id);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error || new Error('Failed to delete Vault document'));
    });
  } catch (err: any) {
    console.warn('IndexedDB Vault delete fallback:', err);
    logDiagnostic('ERROR', {
      module: 'vaultDb',
      operation: 'deleteVaultDocumentFromIDB',
      errorCategory: 'indexeddb_vault',
      message: err?.message || 'IndexedDB Vault delete failed',
      stackTrace: err?.stack,
      recordRefs: [`vault:${id}`],
    });
    return false;
  }
}

export async function replaceAllVaultDocumentsInIDB(docs: VaultDocument[]): Promise<boolean> {
  if (!hasIndexedDB()) return false;
  try {
    const db = await openVaultDB();
    return await new Promise<boolean>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const clearReq = store.clear();
      clearReq.onsuccess = () => {
        for (const doc of docs) {
          store.put(doc);
        }
      };
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error || new Error('Failed to replace Vault documents'));
    });
  } catch (err: any) {
    console.warn('IndexedDB Vault replace fallback:', err);
    logDiagnostic('ERROR', {
      module: 'vaultDb',
      operation: 'replaceAllVaultDocumentsInIDB',
      errorCategory: 'indexeddb_vault',
      message: err?.message || 'IndexedDB Vault replace failed',
      stackTrace: err?.stack,
    });
    return false;
  }
}
