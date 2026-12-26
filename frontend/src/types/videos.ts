// Kiểu dữ liệu dùng chung của mảng video.
// Mảng tra từ, shadowing, chính tả import kiểu từ file này.

/** Một câu phụ đề. i là số thứ tự trong video (0, 1, 2…), thời gian tính bằng giây */
export interface Sentence {
  i: number;
  start: number;
  end: number;
  text: string;
}

/** Thẻ video trong kết quả tìm kiếm — GET /api/videos/search?q= */
export interface VideoCard {
  id: string;          // 11 ký tự, vd 'dQw4w9WgXcQ'
  title: string;
  channel: string;
  thumbnail: string;
  duration: string;    // '12:34'
}

export interface VideoInfo {
  id: string;
  title: string;
  channel: string;
  thumbnail: string;
  durationSec: number;
}

/** Kết quả GET /api/videos/:id */
export interface VideoDetail {
  video: VideoInfo;
  sentences: Sentence[];
  /** manual: phụ đề do người viết · asr: phụ đề tự động của YouTube */
  kind: 'manual' | 'asr';
  /** Người đang đăng nhập đã lưu video này chưa */
  saved: boolean;
}

/** Một video trong lịch sử xem — GET /api/videos/history */
export interface WatchedVideo extends VideoInfo {
  /** Vị trí đang xem dở (giây) */
  lastPosition: number;
  lastWatchedAt: string;
  saved: boolean;
}

/** Ghi chú theo mốc thời gian — GET /api/videos/:id/notes */
export interface VideoNote {
  id: number;
  timeSec: number;
  content: string;
  createdAt: string;
}

/** Điều khiển trình phát — bảng shadowing, chính tả nhận object này qua props để phát từng câu */
export interface PlayerControls {
  play(): void;
  pause(): void;
  seek(seconds: number): void;
  /** Phát từ start tới end rồi tự dừng */
  playSegment(start: number, end: number): void;
  setRate(rate: number): void;
  getTime(): number;
}

// ---- Props của các component gắn vào trang xem ----

/** Popover tra từ khi bấm vào một từ trong câu */
export interface WordPopoverProps {
  word: string;
  sentence: Sentence;
  videoId: string;
  anchor: DOMRect;
  onClose: () => void;
}

/** Bảng shadowing */
export interface ShadowingPanelProps {
  videoId: string;
  sentence: Sentence;
  player: PlayerControls;
}

/** Bảng chép chính tả */
export interface DictationPanelProps {
  videoId: string;
  sentence: Sentence;
  player: PlayerControls;
  onNext: () => void;
}
