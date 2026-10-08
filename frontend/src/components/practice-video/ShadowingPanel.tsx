import type { ShadowingPanelProps } from '../../types/practice-video.ts';

export default function ShadowingPanel({ sentence, player }: ShadowingPanelProps) {
  return (
    <div className="card space-y-2 p-4">
      <p>{sentence.text}</p>
      <button type="button" className="btn-ghost" onClick={() => player.playSegment(sentence.start, sentence.end)}>
        Nghe câu
      </button>
    </div>
  );
}
