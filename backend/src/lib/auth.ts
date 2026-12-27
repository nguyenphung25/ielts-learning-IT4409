import type { NextFunction, Request, Response } from 'express';
import { config } from '../config.ts';
import { userFromToken, type PublicUser } from '../services/auth.ts';
import { HttpError } from './errors.ts';

export function readCookie(req: Request, name: string): string | undefined {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
}

export function setSessionCookie(res: Response, token: string, maxAge?: number) {
  res.cookie('sid', token, {
    httpOnly: true,           // JavaScript trên trang không đọc được → chống đánh cắp qua XSS
    sameSite: 'lax',          // chống CSRF cơ bản
    secure: config.isProd,    // chỉ gửi qua HTTPS khi chạy thật
    ...(maxAge !== undefined ? { maxAge: maxAge * 1000 } : {}),
    path: '/',
  });
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await userFromToken(readCookie(req, 'sid'));
    if (!user) return next(new HttpError(401, 'Bạn cần đăng nhập'));
    res.locals.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAdmin(_req: Request, res: Response, next: NextFunction) {
  if ((res.locals.user as PublicUser).role !== 'admin') return next(new HttpError(403, 'Chỉ quản trị viên'));
  next();
}

/** id người dùng đang đăng nhập — cả nhóm dùng hàm này trong route */
export const uid = (res: Response) => (res.locals.user as PublicUser).id;
