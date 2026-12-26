import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { api } from '../../lib/api.ts';
import ErrorBox from '../ui/ErrorBox.tsx';
import Spinner from '../ui/Spinner.tsx';

interface Report { id: number; itemId: string; lessonId: string; note: string; userName: string; createdAt: string }

export default function TenseReports() {
  const reports = useQuery({ queryKey: ['admin-tense-reports'], queryFn: () => api.get<Report[]>('/admin/tense-reports') });
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-extrabold">Báo lỗi bài tập thì{reports.data && ` (${reports.data.length})`}</h2>
      {reports.isLoading && <Spinner />}
      {reports.error && <ErrorBox error={reports.error} onRetry={() => reports.refetch()} />}
      {reports.data?.length === 0 && <p className="muted text-sm">Chưa có báo lỗi nào.</p>}
      <ul className="space-y-3">
        {reports.data?.map((report) => (
          <li key={report.id} className="card p-4 wrap-anywhere">
            <p className="font-bold">{report.note || '(Không có ghi chú)'}</p>
            <p className="muted text-sm">
              {report.userName} · câu {report.itemId} ·{' '}
              <Link to={`/tenses/${report.lessonId}`} className="underline">{report.lessonId}</Link>
              {' · '}{new Date(`${report.createdAt.replace(' ', 'T')}Z`).toLocaleString('vi-VN')}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
