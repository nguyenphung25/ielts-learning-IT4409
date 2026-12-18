import { Router } from 'express';
import { z } from 'zod';
import { all, get, run } from '../db/index.ts';
import { requireAdmin, uid } from '../lib/auth.ts';
import { HttpError } from '../lib/errors.ts';

export const adminRouter = Router();
adminRouter.use(requireAdmin);

adminRouter.get('/users', (_req, res) => {
  const hasWords = get("SELECT 1 FROM sqlite_schema WHERE type = 'table' AND name = 'words'");
  const count = hasWords ? '(SELECT COUNT(*) FROM words w WHERE w.user_id = u.id)' : '0';
  res.json(all(`SELECT u.id, u.email, u.name, u.role, u.created_at, ${count} AS word_count
                FROM users u ORDER BY u.id`));
});

adminRouter.patch('/users/:id', (req, res) => {
  const id = z.coerce.number().int().positive().parse(req.params.id);
  const { role } = z.object({ role: z.enum(['admin', 'user']) }).parse(req.body);
  if (id === uid(res)) throw new HttpError(400, 'Không thể tự đổi quyền của mình');
  const result = run('UPDATE users SET role = ? WHERE id = ?', role, id);
  if (!result.changes) throw new HttpError(404, 'Không tìm thấy tài khoản');
  res.json({ ok: true });
});

adminRouter.get('/settings', (_req, res) => {
  const row = get<{ value: string }>("SELECT value FROM settings WHERE key = 'allow_registration'");
  res.json({ allowRegistration: row?.value === 'true' });
});

adminRouter.put('/settings', (req, res) => {
  const { allowRegistration } = z.object({ allowRegistration: z.boolean() }).parse(req.body);
  run("UPDATE settings SET value = ? WHERE key = 'allow_registration'", String(allowRegistration));
  res.json({ allowRegistration });
});
