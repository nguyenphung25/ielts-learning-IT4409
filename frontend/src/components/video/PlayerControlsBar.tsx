import { Pause, Play, Repeat, SkipBack, SkipForward } from 'lucide-react';
import type { PlayerControls, Sentence } from '../../types/videos.ts';

const RATES = [0.5, 0.75, 1, 1.25];

export default function PlayerControlsBar({
  sentences, current, playing, rate, autoPause, onAutoPause, onGo: go, controls,
}: {
  sentences: Sentence[];
  current: number;
  playing: boolean;
  rate: number;
  autoPause: boolean;
  onAutoPause: (on: boolean) => void;
  /** Nhảy tới câu thứ i và phát */
  onGo: (i: number) => void;
  controls: PlayerControls;
}) {
  const s = sentences[current];

  return (
    <div className="card flex flex-wrap items-center justify-between gap-3 p-3">
      <div className="flex items-center gap-1">
        <button type="button" className="btn-ghost px-3" onClick={() => go(current - 1)}
          disabled={current <= 0} aria-label="Câu trước" title="Câu trước (←)">
          <SkipBack size={18} />
        </button>
        <button type="button" className="btn-primary px-3" onClick={() => (playing ? controls.pause() : controls.play())}
          aria-label={playing ? 'Tạm dừng' : 'Phát'} title="Phát / dừng (Space)">
          {playing ? <Pause size={18} /> : <Play size={18} />}
        </button>
        <button type="button" className="btn-ghost px-3" onClick={() => s && controls.playSegment(s.start, s.end)}
          disabled={!s} aria-label="Lặp lại câu này" title="Lặp câu (R)">
          <Repeat size={18} />
        </button>
        <button type="button" className="btn-ghost px-3" onClick={() => go(current + 1)}
          disabled={current >= sentences.length - 1} aria-label="Câu sau" title="Câu sau (→)">
          <SkipForward size={18} />
        </button>
      </div>

      <label className="flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" className="size-4 accent-indigo-600" checked={autoPause}
          onChange={(e) => onAutoPause(e.target.checked)} />
        Tự dừng sau mỗi câu
      </label>

      <div className="flex items-center gap-1" role="group" aria-label="Tốc độ phát">
        {RATES.map((r) => (
          <button key={r} type="button" onClick={() => controls.setRate(r)} aria-pressed={rate === r}
            className={`rounded-lg px-2 py-1 text-sm font-bold ${
              rate === r ? 'bg-indigo-600 text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}>
            {r}×
          </button>
        ))}
      </div>
    </div>
  );
}
