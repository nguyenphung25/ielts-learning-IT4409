import type { Sentence } from '../../types/videos.ts';

/** Bản giả để trang xem video ghép trước; sẽ thay bằng bản đầy đủ ở nhánh p3/popover */
export default function WordPopover(props: {
  word: string;
  sentence: Sentence;
  videoId: string;
  anchor: DOMRect;
  onClose: () => void;
}) {
  return (
    <div
      className="card fixed z-50 rounded-lg border bg-white p-3 shadow-md"
      style={{ top: props.anchor.bottom + 8, left: props.anchor.left }}
    >
      <b>{props.word}</b> (đang hoàn thiện){' '}
      <button type="button" onClick={props.onClose}>
        Đóng
      </button>
    </div>
  );
}
