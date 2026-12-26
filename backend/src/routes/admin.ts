import { Router } from 'express';
import { z } from 'zod';
import { all, get, run } from '../db/index.ts';
import { requireAdmin, uid } from '../lib/auth.ts';
import { HttpError } from '../lib/errors.ts';
import { listReports } from '../services/tenses.ts';
import { publicTranslateConfig, translatePatchSchema, updateTranslateConfig } from '../services/translate.ts';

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
  if (role === 'user') {
    const admins = get<{ n: number }>("SELECT COUNT(*) AS n FROM users WHERE role = 'admin'")!.n;
    const target = get<{ role: string }>('SELECT role FROM users WHERE id = ?', id);
    if (target?.role === 'admin' && admins <= 1) throw new HttpError(400, 'Cần giữ ít nhất một quản trị viên');
  }
  const result = run('UPDATE users SET role = ? WHERE id = ?', role, id);
  if (!result.changes) throw new HttpError(404, 'Không tìm thấy tài khoản');
  res.json({ ok: true });
});

const serverSettings = () => {
  const row = get<{ value: string }>("SELECT value FROM settings WHERE key = 'allow_registration'");
  return { allowRegistration: row?.value === 'true', ...publicTranslateConfig() };
};

adminRouter.get('/settings', (_req, res) => {
  res.json(serverSettings());
});

const settingsPatch = translatePatchSchema
  .extend({ allowRegistration: z.boolean().optional() })
  .refine((patch) => Object.keys(patch).length > 0, 'Không có cài đặt nào để lưu');

adminRouter.put('/settings', (req, res) => {
  const { allowRegistration, ...translation } = settingsPatch.parse(req.body);
  if (allowRegistration !== undefined) {
    run("UPDATE settings SET value = ? WHERE key = 'allow_registration'", String(allowRegistration));
  }
  if (Object.keys(translation).length) updateTranslateConfig(translation);
  res.json(serverSettings());
});

adminRouter.get('/tense-reports', (_req, res) => {
  res.json(listReports());
});
