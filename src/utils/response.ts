import type { Response } from 'express';
import type { ApiSuccess, SuccessOptions } from '@/types/api.js';

export function sendSuccess<T>(res: Response, data: T, { meta, status = 200 }: SuccessOptions = {}): void {
  const body: ApiSuccess<T> = meta === undefined ? { success: true, data } : { success: true, data, meta };
  res.status(status).json(body);
}
