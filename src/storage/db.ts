import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { AppSettings, FastingEvent, PrayerEvent } from '../domain/types';

export interface ItmamDB extends DBSchema {
  prayerEvents: {
    key: string;
    value: PrayerEvent;
    indexes: {
      'by-occurredAt': string;
      'by-dayKey': string;
    };
  };
  fastingEvents: {
    key: string;
    value: FastingEvent;
    indexes: {
      'by-occurredAt': string;
      'by-dayKey': string;
    };
  };
  settings: {
    key: string;
    value: AppSettings;
  };
}

let dbPromise: Promise<IDBPDatabase<ItmamDB>> | null = null;

export function getDb(): Promise<IDBPDatabase<ItmamDB>> {
  if (!dbPromise) {
    dbPromise = openDB<ItmamDB>('itmam-db', 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('prayerEvents')) {
          const store = db.createObjectStore('prayerEvents', { keyPath: 'id' });
          store.createIndex('by-occurredAt', 'occurredAt');
          store.createIndex('by-dayKey', 'dayKey');
        }
        if (!db.objectStoreNames.contains('fastingEvents')) {
          const store = db.createObjectStore('fastingEvents', { keyPath: 'id' });
          store.createIndex('by-occurredAt', 'occurredAt');
          store.createIndex('by-dayKey', 'dayKey');
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'id' });
        }
      }
    });
  }
  return dbPromise;
}

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) {
      return await navigator.storage.persist();
    }
  } catch {
    // ignore
  }
  return false;
}
