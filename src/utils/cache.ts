/**
 * Simple in-memory cache utility for performance optimization
 */
class Cache<T> {
  private cache = new Map<string, { value: T; timestamp: number }>();
  private readonly ttl: number;

  constructor(ttlMs: number = 300000) {
    // 5 minutes default TTL
    this.ttl = ttlMs;
  }

  set(key: string, value: T): void {
    this.cache.set(key, {
      value,
      timestamp: Date.now(),
    });
  }

  get(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) {
      return null;
    }

    if (Date.now() - entry.timestamp > this.ttl) {
      this.cache.delete(key);
      return null;
    }

    return entry.value;
  }

  has(key: string): boolean {
    return this.get(key) !== null;
  }

  clear(): void {
    this.cache.clear();
  }

  size(): number {
    return this.cache.size;
  }

  // Clean expired entries
  cleanup(): void {
    const now = Date.now();
    for (const [key, entry] of this.cache.entries()) {
      if (now - entry.timestamp > this.ttl) {
        this.cache.delete(key);
      }
    }
  }
}

// Create cache instances for different data types
export const tokenCache = new Cache<string>(600000); // 10 minutes for token lookups
export const routerCache = new Cache<string>(600000); // 10 minutes for router lookups
export const feeCache = new Cache<number>(300000); // 5 minutes for fee lookups
export const priceCache = new Cache<any>(10000); // 10 seconds for price data

// Setup periodic cleanup
if (typeof setInterval !== "undefined") {
  setInterval(() => {
    tokenCache.cleanup();
    routerCache.cleanup();
    feeCache.cleanup();
    priceCache.cleanup();
  }, 60000); // Cleanup every minute
}
