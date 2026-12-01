import { describe, expect, it } from 'vitest';
import { StorageError } from '@/domain/errors';
import { StorageRepository } from '@/services/StorageRepository';

class MemoryStorage implements Storage {
  private readonly store = new Map<string, string>();
  public failOnSet = false;

  get length(): number {
    return this.store.size;
  }

  clear(): void {
    this.store.clear();
  }

  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }

  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }

  removeItem(key: string): void {
    this.store.delete(key);
  }

  setItem(key: string, value: string): void {
    if (this.failOnSet) {
      throw new Error('QuotaExceededError');
    }
    this.store.set(key, value);
  }
}

interface SampleRecord {
  count: number;
}

const isSampleRecord = (raw: unknown): raw is SampleRecord =>
  typeof raw === 'object' && raw !== null && typeof (raw as SampleRecord).count === 'number';

describe('StorageRepository', () => {
  it('initializes with fallback when key is missing and persists updates', () => {
    const storage = new MemoryStorage();
    const repo = new StorageRepository<SampleRecord>('sample.key', storage);

    const first = repo.load(isSampleRecord, () => ({ count: 10 }));
    expect(first.data.count).toBe(10);
    expect(first.recoveredFromCorruption).toBe(false);

    repo.save({ count: 42 });
    const second = repo.load(isSampleRecord, () => ({ count: 0 }));
    expect(second.data.count).toBe(42);
  });

  it('recovers cleanly when stored JSON is corrupted or fails schema validation', () => {
    const storage = new MemoryStorage();
    storage.setItem('sample.key', '{broken-json');
    const repo = new StorageRepository<SampleRecord>('sample.key', storage);

    const recovered = repo.load(isSampleRecord, () => ({ count: 99 }));
    expect(recovered.data.count).toBe(99);
    expect(recovered.recoveredFromCorruption).toBe(true);
  });

  it('throws StorageError when browser storage refuses writes', () => {
    const storage = new MemoryStorage();
    storage.failOnSet = true;
    const repo = new StorageRepository<SampleRecord>('sample.key', storage);

    expect(() => repo.save({ count: 1 })).toThrow(StorageError);
  });
});
