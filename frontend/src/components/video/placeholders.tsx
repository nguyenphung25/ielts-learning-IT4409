// TẠM: bản giả của popover tra từ, bảng shadowing và chính tả, đúng props trong types/videos.ts.
// Trang xem dùng các bản này trong lúc chờ bản thật; khi có bản thật thì đổi import rồi xoá file này.
import type { DictationPanelProps, ShadowingPanelProps, WordPopoverProps } from '../../types/videos.ts';

/** Thay cho components/word/WordPopover.tsx */
export function WordPopoverStub({ word, anchor, onClose }: WordPopoverProps) {
  return (
    <div
      className="card fixed z-50 p-3 text-sm"
      style={{ top: anchor.bottom + 8, left: anchor.left }}
      role="dialog"
    >
      <p>
        Tra từ: <b>{word}</b> <span className="text-gray-500">(bản giả)</span>
      </p>
      <button type="button" className="mt-2 underline" onClick={onClose}>
        Đóng
      </button>
    </div>
  );
}

/** Thay cho components/practice-video/ShadowingPanel.tsx */
export function ShadowingPanelStub({ sentence, player }: ShadowingPanelProps) {
  return (
    <div className="card p-4 text-sm">
      <p className="mb-2">Shadowing (bản giả)</p>
      <p className="mb-3 font-medium">{sentence.text}</p>
      <button type="button" className="underline" onClick={() => player.playSegment(sentence.start, sentence.end)}>
        Nghe lại câu này
      </button>
    </div>
  );
}

/** Thay cho components/practice-video/DictationPanel.tsx */
export function DictationPanelStub({ sentence, player, onNext }: DictationPanelProps) {
  return (
    <div className="card p-4 text-sm">
      <p className="mb-3">Chép chính tả câu {sentence.i + 1} (bản giả)</p>
      <div className="flex gap-4">
        <button type="button" className="underline" onClick={() => player.playSegment(sentence.start, sentence.end)}>
          Nghe câu
        </button>
        <button type="button" className="underline" onClick={onNext}>
          Câu tiếp
        </button>
      </div>
    </div>
  );
}
