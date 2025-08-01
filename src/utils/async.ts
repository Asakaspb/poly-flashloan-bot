/**
 * Utility functions for optimizing async operations
 */

/**
 * Executes promises with a concurrency limit to prevent overwhelming the system
 */
export async function batchExecute<T, R>(
  items: T[],
  executor: (item: T) => Promise<R>,
  concurrencyLimit: number = 3
): Promise<R[]> {
  const results: R[] = [];
  const batches: T[][] = [];

  // Split items into batches
  for (let i = 0; i < items.length; i += concurrencyLimit) {
    batches.push(items.slice(i, i + concurrencyLimit));
  }

  // Execute batches sequentially, but items within each batch in parallel
  for (const batch of batches) {
    const batchResults = await Promise.all(batch.map(executor));
    results.push(...batchResults);
  }

  return results;
}

/**
 * Race multiple promises but return the fastest successful result
 * Falls back to slower results if faster ones fail
 */
export async function raceWithFallback<T>(promises: Promise<T>[]): Promise<T> {
  return new Promise((resolve, reject) => {
    let settledCount = 0;
    let errors: any[] = [];

    promises.forEach((promise, index) => {
      promise
        .then(resolve) // First successful result wins
        .catch((error) => {
          errors[index] = error;
          settledCount++;

          // If all promises failed, reject with all errors
          if (settledCount === promises.length) {
            reject(
              new Error(
                `All promises failed: ${errors
                  .map((e) => e.message)
                  .join(", ")}`
              )
            );
          }
        });
    });
  });
}

/**
 * Timeout wrapper for promises to prevent hanging
 */
export function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  errorMessage?: string
): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(
        () =>
          reject(
            new Error(
              errorMessage || `Operation timed out after ${timeoutMs}ms`
            )
          ),
        timeoutMs
      )
    ),
  ]);
}

/**
 * Retry a promise with exponential backoff
 */
export async function retryWithBackoff<T>(
  operation: () => Promise<T>,
  maxRetries: number = 3,
  baseDelayMs: number = 1000
): Promise<T> {
  let lastError: any;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;

      if (attempt === maxRetries) {
        throw lastError;
      }

      // Exponential backoff with jitter
      const delay = baseDelayMs * Math.pow(2, attempt) + Math.random() * 1000;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw lastError;
}
