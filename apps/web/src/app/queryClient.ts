import { QueryClient } from '@tanstack/react-query';
import { ApiError } from '../shared/api/httpClient';

const MAX_RETRIES = 1;

/** Repeats a request only if that can help: a "not found" stays a "not found". */
export function shouldRetry(failedRetries: number, error: Error): boolean {
  const isClientError = error instanceof ApiError && error.status >= 400 && error.status < 500;
  return failedRetries < MAX_RETRIES && !isClientError;
}

export const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: shouldRetry } },
});
