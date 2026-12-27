import { Router } from 'express';
import { z } from 'zod';
import { all, get, run, tx } from '../db/index.ts';
import { requireAdmin, uid } from '../lib/auth.ts';
import { HttpError } from '../lib/errors.ts';
import { listReports } from '../services/tenses.ts';
import { publicTranslateConfig, translatePatchSchema, updateTranslateConfig } from '../services/translate.ts';

export const adminRouter = Router();
adminRouter.use(requireAdmin);

adminRouter.get('/users', async (_req, res) => {
  const hasWords = Boolean((await get<{ exists: boolean }>("SELECT to_regclass('public.words') IS NOT NULL AS exists"))?.exists);
  const count = hasWords ? '(SELECT COUNT(*) FROM words w WHERE w.user_id = u.id)' : '0';
  res.json(await all(`SELECT u.id, u.email, u.name, u.role, u.created_at, ${count} AS word_count
                FROM users u ORDER BY u.id`));
});

adminRouter.patch('/users/:id', async (req, res) => {
  const id = z.coerce.number().int().positive().parse(req.params.id);
  const { role } = z.object({ role: z.enum(['admin', 'user']) }).parse(req.body);
  if (id === uid(res)) throw new HttpError(400, 'Không thể tự đổi quyền của mình');
  if (role === 'user') {
    const admins = (await get<{ n: number }>("SELECT COUNT(*) AS n FROM users WHERE role = 'admin'"))!.n;
    const target = await get<{ role: string }>('SELECT role FROM users WHERE id = ?', id);
    if (target?.role === 'admin' && admins <= 1) throw new HttpError(400, 'Cần giữ ít nhất một quản trị viên');
  }
  const result = await run('UPDATE users SET role = ? WHERE id = ?', role, id);
  if (!result.changes) throw new HttpError(404, 'Không tìm thấy tài khoản');
  res.json({ ok: true });
});

// Người gọi luôn là quản trị viên, nên chặn tự xoá mình là đủ để hệ thống không mất hết quản trị
adminRouter.delete('/users/:id', async (req, res) => {
  const id = z.coerce.number().int().positive().parse(req.params.id);
  if (id === uid(res)) throw new HttpError(400, 'Không thể tự xoá tài khoản của mình');
  await tx(async () => {
    const result = await run('DELETE FROM users WHERE id = ?', id);
    if (!result.changes) throw new HttpError(404, 'Không tìm thấy tài khoản');
    // push_log không có khoá ngoại tới users nên phải dọn riêng, các bảng khác tự xoá theo
    await run('DELETE FROM push_log WHERE user_id = ?', id);
  });
  res.json({ ok: true });
});

const serverSettings = async () => {
  const row = await get<{ value: string }>("SELECT value FROM settings WHERE key = 'allow_registration'");
  return { allowRegistration: row?.value === 'true', ...(await publicTranslateConfig()) };
};

adminRouter.get('/settings', async (_req, res) => {
  res.json(await serverSettings());
});

const settingsPatch = translatePatchSchema
  .extend({ allowRegistration: z.boolean().optional() })
  .refine((patch) => Object.keys(patch).length > 0, 'Không có cài đặt nào để lưu');

adminRouter.put('/settings', async (req, res) => {
  const { allowRegistration, ...translation } = settingsPatch.parse(req.body);
  if (allowRegistration !== undefined) {
    await run("UPDATE settings SET value = ? WHERE key = 'allow_registration'", String(allowRegistration));
  }
  if (Object.keys(translation).length) await updateTranslateConfig(translation);
  res.json(await serverSettings());
});

adminRouter.get('/tense-reports', async (_req, res) => {
  res.json(await listReports());
});
