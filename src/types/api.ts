import type { DisplayDeps } from '@/types/display.js';
import type { MarketsDeps } from '@/types/markets.js';
import type { TasksDeps } from '@/types/task.js';

export interface ApiSuccess<T> {
  success: true;
  data: T;
  meta?: Record<string, unknown>;
}

export interface ApiFailure {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
    stack?: string;
  };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

export interface SuccessOptions {
  meta?: ApiSuccess<unknown>['meta'];
  status?: number;
}

export type AppDeps = DisplayDeps & MarketsDeps & TasksDeps;
