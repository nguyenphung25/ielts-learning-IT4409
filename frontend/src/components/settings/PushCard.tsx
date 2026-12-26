import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { pushSupported, subscribePush, syncPush, testPush, unsubscribePush } from '../../lib/push.ts';
import ErrorBox from '../ui/ErrorBox.tsx';

export default function PushCard() {
  const supported = pushSupported();
  const client = useQueryClient();
  const status = useQuery({ queryKey: ['push'], queryFn: syncPush, enabled: supported });
  const enabled = status.data === true;
  const blocked = supported && Notification.permission === 'denied';

  const toggle = useMutation({
    mutationFn: (on: boolean) => (on ? subscribePush() : unsubscribePush()),
    onSuccess: (_data, on) => toast.success(on ? 'Đã bật nhắc nhở trên thiết bị này.' : 'Đã tắt nhắc nhở trên thiết bị này.'),
    onError: (e) => toast.error(e.message),
    onSettled: () => client.invalidateQueries({ queryKey: ['push'] }),
  });
  const test = useMutation({
    mutationFn: testPush,
    onSuccess: () => toast.success('Đã gửi thông báo thử.'),
    onError: (e) => toast.error(e.message),
  });

  return (
    <section className="card space-y-3">
      <h2 className="font-display text-lg font-extrabold">Nhắc nhở ôn tập</h2>
      <p className="muted text-sm">Nhận thông báo khi có thẻ đến hạn, tối đa 2 lần mỗi ngày (8h–22h).</p>
      {!supported && (
        <p className="text-sm">
          Trình duyệt này chưa hỗ trợ thông báo đẩy. Cần mở trang qua HTTPS hoặc localhost; trên iPhone/iPad hãy
          “Thêm vào MH chính” rồi mở từ biểu tượng đó.
        </p>
      )}
      {blocked && <p className="text-sm">Thông báo đang bị chặn. Hãy cho phép lại trong cài đặt trang của trình duyệt.</p>}
      {status.error && <ErrorBox error={status.error} onRetry={() => status.refetch()} />}
      {supported && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={enabled ? 'btn-ghost' : 'btn-primary'} onClick={() => toggle.mutate(!enabled)}
            disabled={status.isLoading || toggle.isPending || (blocked && !enabled)}>
            {enabled ? 'Tắt thông báo' : 'Bật thông báo'}
          </button>
          {enabled && (
            <button type="button" className="btn-ghost" onClick={() => test.mutate()} disabled={test.isPending}>
              Gửi thử
            </button>
          )}
        </div>
      )}
    </section>
  );
}
