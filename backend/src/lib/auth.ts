import type { Response } from 'express';
import { HttpError } from './errors.ts';

export function uid(res: Response): number {
  const userId = res.locals.userId;
  if (!Number.isSafeInteger(userId) || userId < 1) {
    throw new HttpError(401, 'Vui lòng đăng nhập để tiếp tục');
  }
  return userId;
}
