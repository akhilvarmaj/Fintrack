import { VaultDocument } from '../types/finance';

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
  } catch (err) {
    console.warn('IndexedDB Vault read fallback:', err);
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
  } catch (err) {
    console.warn('IndexedDB Vault write fallback:', err);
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
  } catch (err) {
    console.warn('IndexedDB Vault delete fallback:', err);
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
  } catch (err) {
    console.warn('IndexedDB Vault replace fallback:', err);
    return false;
  }
}
