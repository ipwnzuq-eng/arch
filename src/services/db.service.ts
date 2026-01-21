import { Injectable } from '@angular/core';

export interface ChatSession {
  id: string;
  title: string;
  created: number;
  lastModified: number;
  messages: any[]; // Storing full message array for simplicity in this iteration
  previewSnippet?: string;
}

@Injectable({
  providedIn: 'root'
})
export class DbService {
  private readonly DB_NAME = 'AgenticArchitectDB';
  private readonly STORE_NAME = 'sessions';
  private readonly VERSION = 1;

  private dbPromise: Promise<IDBDatabase>;

  constructor() {
    this.dbPromise = this.openDb();
  }

  private openDb(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.DB_NAME, this.VERSION);

      request.onerror = (event) => {
        console.error('IndexedDB error:', event);
        reject('Error opening database');
      };

      request.onsuccess = (event) => {
        resolve((event.target as IDBOpenDBRequest).result);
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(this.STORE_NAME)) {
          const store = db.createObjectStore(this.STORE_NAME, { keyPath: 'id' });
          store.createIndex('lastModified', 'lastModified', { unique: false });
        }
      };
    });
  }

  async getAllSessions(): Promise<ChatSession[]> {
    const db = await this.dbPromise;
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([this.STORE_NAME], 'readonly');
      const store = transaction.objectStore(this.STORE_NAME);
      const index = store.index('lastModified');
      const request = index.getAll(); // Returns sorted by modified date (ascending)

      request.onsuccess = () => {
        // Reverse to get newest first
        resolve(request.result.reverse());
      };
      request.onerror = () => reject(request.error);
    });
  }

  async getSession(id: string): Promise<ChatSession | undefined> {
    const db = await this.dbPromise;
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([this.STORE_NAME], 'readonly');
      const store = transaction.objectStore(this.STORE_NAME);
      const request = store.get(id);

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async saveSession(session: ChatSession): Promise<void> {
    const db = await this.dbPromise;
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([this.STORE_NAME], 'readwrite');
      const store = transaction.objectStore(this.STORE_NAME);
      const request = store.put(session);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async deleteSession(id: string): Promise<void> {
    const db = await this.dbPromise;
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([this.STORE_NAME], 'readwrite');
      const store = transaction.objectStore(this.STORE_NAME);
      const request = store.delete(id);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }
}