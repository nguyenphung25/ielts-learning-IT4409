import { config } from '../config.ts';
import { HttpError } from '../lib/errors.ts';

export type OtpPurpose = 'verify_email' | 'reset_password';

export interface SendOtpResult {
  provider: 'resend' | 'brevo' | 'console';
  /** Chỉ trả ở môi trường local/dev chưa cấu hình mail key để tiện kiểm thử */
  devCode?: string;
}

export function hasMailProvider(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim() || process.env.BREVO_API_KEY?.trim());
}

function escapeHtml(text: string) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function buildEmail(purpose: OtpPurpose, name: string, code: string) {
  const isVerify = purpose === 'verify_email';
  const subject = isVerify
    ? `${code} là mã xác thực email IELTS Learn`
    : `${code} là mã đặt lại mật khẩu IELTS Learn`;
  const heading = isVerify ? 'Xác thực email đăng ký' : 'Đặt lại mật khẩu';
  const intro = isVerify
    ? `Chào ${escapeHtml(name)}, hãy nhập mã OTP 6 số bên dưới để hoàn tất tạo tài khoản IELTS Learn:`
    : `Chào ${escapeHtml(name)}, bạn vừa yêu cầu đặt lại mật khẩu tài khoản IELTS Learn. Nhập mã OTP bên dưới để tạo mật khẩu mới:`;
  const html = `
    <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#1c1b1a;background:#f6f4eb;border-radius:16px">
      <h2 style="margin:0 0 12px;color:#0f766e">IELTS Learn · ${heading}</h2>
      <p style="margin:0 0 20px;line-height:1.6">${intro}</p>
      <div style="text-align:center;margin:24px 0">
        <span style="display:inline-block;font-size:32px;font-weight:800;letter-spacing:8px;padding:14px 24px;background:#ffffff;border:2px solid #0f766e;border-radius:12px;color:#0f766e">${code}</span>
      </div>
      <p style="margin:0;font-size:13px;color:#6f6e69;line-height:1.5">
        Mã có hiệu lực trong <strong>15 phút</strong>. Nếu bạn không yêu cầu thao tác này, hãy bỏ qua email này.
      </p>
    </div>
  `.trim();
  const text = `${heading} - IELTS Learn\n\nMa OTP cua ban: ${code}\nMa co hieu luc trong 15 phut.`;
  return { subject, html, text };
}

/** Gửi mã OTP 6 số qua Resend API (ưu tiên), Brevo API (dự phòng), hoặc in console ở môi trường dev. */
export async function sendOtpEmail(to: string, name: string, purpose: OtpPurpose, code: string): Promise<SendOtpResult> {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const brevoKey = process.env.BREVO_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim() || 'IELTS Learn <onboarding@resend.dev>';
  const { subject, html, text } = buildEmail(purpose, name, code);

  if (resendKey) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from, to: [to], subject, html, text }),
      signal: AbortSignal.timeout(15000),
    }).catch(() => null);

    if (!res) throw new HttpError(502, 'Không kết nối được dịch vụ gửi email (Resend). Thử lại sau.');
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      console.error(`[mail:resend] HTTP ${res.status}:`, detail.slice(0, 300));
      if (res.status === 403 && /testing emails|verify a domain/i.test(detail)) {
        throw new HttpError(
          502,
          'Resend ở chế độ chưa gắn tên miền chỉ gửi được tới email chủ tài khoản Resend. Hãy xác minh tên miền ở resend.com hoặc dùng BREVO_API_KEY.',
        );
      }
      throw new HttpError(502, 'Không gửi được email xác thực qua Resend. Kiểm tra RESEND_API_KEY và EMAIL_FROM.');
    }
    return { provider: 'resend' };
  }

  if (brevoKey) {
    const senderMatch = from.match(/^(.*?)\s*<([^>]+)>$/);
    const sender = senderMatch
      ? { name: senderMatch[1].trim() || 'IELTS Learn', email: senderMatch[2].trim() }
      : { name: 'IELTS Learn', email: from };
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': brevoKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ sender, to: [{ email: to, name }], subject, htmlContent: html, textContent: text }),
      signal: AbortSignal.timeout(15000),
    }).catch(() => null);

    if (!res || !res.ok) {
      const detail = res ? await res.text().catch(() => '') : 'network error';
      console.error('[mail:brevo] lỗi gửi email:', detail.slice(0, 300));
      throw new HttpError(502, 'Không gửi được email xác thực qua Brevo. Kiểm tra BREVO_API_KEY và EMAIL_FROM.');
    }
    return { provider: 'brevo' };
  }

  if (config.isProd && !process.env.NODE_TEST_CONTEXT) {
    throw new HttpError(503, 'Máy chủ chưa cấu hình dịch vụ gửi email (RESEND_API_KEY). Liên hệ quản trị viên.');
  }

  // Môi trường local dev / unit test: không gửi mail thật, in mã ra console để kiểm thử ngay
  if (!process.env.NODE_TEST_CONTEXT) {
    console.log(`\n[mail:dev] ✉️  OTP (${purpose}) cho ${to}: ${code} (hết hạn sau 15 phút)\n`);
  }
  return { provider: 'console', devCode: code };
}
