import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { getHistory, parseYouTubeId, searchVideos } from '../api/videos.ts';
import { fmtTime } from '../components/video/timing.ts';
import VideoCard from '../components/video/VideoCard.tsx';
import Empty from '../components/ui/Empty.tsx';
import ErrorBox from '../components/ui/ErrorBox.tsx';
import Spinner from '../components/ui/Spinner.tsx';

// Từ khoá mặc định để trang không trống khi mới mở
const DEFAULT_QUERY = 'BBC Learning English';

export default function Explore() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? DEFAULT_QUERY;
  const [text, setText] = useState(params.get('q') ?? '');
  const navigate = useNavigate();

  // Bấm Quay lại trên trình duyệt → ô tìm kiếm khớp với từ khoá trên URL
  useEffect(() => setText(params.get('q') ?? ''), [params]);

  const result = useQuery({
    queryKey: ['videos', 'search', q],
    queryFn: () => searchVideos(q),
    staleTime: 10 * 60_000,
  });

  // Video đang xem dở (chỉ hiện ở trang gợi ý, không hiện khi đang tìm)
  const history = useQuery({ queryKey: ['videos', 'history'], queryFn: getHistory, enabled: !params.get('q') });
  const continueItems = (history.data?.items ?? []).slice(0, 3);

  function submit(e: FormEvent) {
    e.preventDefault();
    const id = parseYouTubeId(text);
    if (id) return navigate(`/watch/${id}`); // dán link → mở luôn
    if (text.trim()) setParams({ q: text.trim() });
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold">Khám phá</h1>
        <p className="muted">Tìm video tiếng Anh có phụ đề, hoặc dán link YouTube để mở ngay.</p>
      </div>

      <form onSubmit={submit} className="flex gap-2" role="search">
        <input
          className="input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Tìm video hoặc dán link YouTube"
          aria-label="Từ khoá hoặc link YouTube"
        />
        <button className="btn-primary shrink-0" aria-label="Tìm">
          <Search size={18} />
        </button>
      </form>

      {!params.get('q') && continueItems.length > 0 && (
        <section className="space-y-3" aria-labelledby="continue-title">
          <h2 id="continue-title" className="font-bold">Xem tiếp</h2>
          {/* Điện thoại: vuốt ngang để không đẩy kết quả tìm kiếm xuống quá xa */}
          <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3">
            {continueItems.map((v) => (
              <div key={v.id} className="w-64 shrink-0 snap-start sm:w-auto">
                <VideoCard
                  v={{ ...v, duration: v.durationSec ? fmtTime(v.durationSec) : '' }}
                  to={`/watch/${v.id}${v.lastPosition >= 5 ? `?t=${Math.floor(v.lastPosition)}` : ''}`}
                  badge={v.lastPosition >= 5 ? `Dừng ở ${fmtTime(v.lastPosition)}` : undefined}
                  progress={v.durationSec ? v.lastPosition / v.durationSec : undefined}
                />
              </div>
            ))}
          </div>
        </section>
      )}

      <h2 className="font-bold">{params.get('q') ? `Kết quả cho “${q}”` : 'Gợi ý'}</h2>
      {result.isLoading && <Spinner />}
      {result.error && <ErrorBox error={result.error} onRetry={() => result.refetch()} />}
      {result.data && !result.data.items.length && <Empty title="Không có video phù hợp" hint="Thử từ khoá khác" />}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {result.data?.items.map((v) => <VideoCard key={v.id} v={v} />)}
      </div>
    </div>
  );
}
