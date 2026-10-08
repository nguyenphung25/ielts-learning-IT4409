import type { DictationPanelProps } from '../../types/practice-video.ts';

export default function DictationPanel({ sentence, player, onNext }: DictationPanelProps) {
  return (
    <div className="card space-y-2 p-4">
      <p>Chép chính tả câu {sentence.i + 1}</p>
      <button type="button" className="btn-ghost" onClick={() => player.playSegment(sentence.start, sentence.end)}>
        Nghe câu
      </button>
      <button type="button" className="btn-ghost" onClick={onNext}>Câu tiếp</button>
    </div>
  );
}
