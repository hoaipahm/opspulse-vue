import { StorageError } from '@/domain/errors';

export interface StorageLoadResult<T> {
  readonly data: T;
  readonly recoveredFromCorruption: boolean;
}

/**
 * Generic OOP persistence repository wrapping Web Storage with schema validation
 * and graceful recovery when stored JSON is corrupted or missing.
 */
export class StorageRepository<T> {
  private readonly storageKey: string;
  private readonly storage: Storage | null;

  constructor(storageKey: string, storage: Storage | null = StorageRepository.resolveBrowserStorage()) {
    this.storageKey = storageKey;
    this.storage = storage;
  }

  private static resolveBrowserStorage(): Storage | null {
    try {
      return typeof window !== 'undefined' ? window.localStorage : null;
    } catch {
      return null;
    }
  }

  public load(
    validator: (raw: unknown) => raw is T,
    fallbackFactory: () => T,
  ): StorageLoadResult<T> {
    if (!this.storage) {
      return { data: fallbackFactory(), recoveredFromCorruption: false };
    }

    const rawString = this.storage.getItem(this.storageKey);
    if (!rawString) {
      const initial = fallbackFactory();
      this.save(initial);
      return { data: initial, recoveredFromCorruption: false };
    }

    try {
      const parsed: unknown = JSON.parse(rawString);
      if (validator(parsed)) {
        return { data: parsed, recoveredFromCorruption: false };
      }
    } catch {
      // Corrupted JSON falls through to safe seed recovery below.
    }

    const recovered = fallbackFactory();
    this.save(recovered);
    return { data: recovered, recoveredFromCorruption: true };
  }

  public save(value: T): void {
    if (!this.storage) {
      return;
    }
    try {
      this.storage.setItem(this.storageKey, JSON.stringify(value));
    } catch {
      throw new StorageError('Không thể lưu dữ liệu vào trình duyệt (có thể bộ nhớ đã đầy).', {
        storageKey: this.storageKey,
      });
    }
  }

  public clear(): void {
    if (!this.storage) {
      return;
    }
    this.storage.removeItem(this.storageKey);
  }
}
