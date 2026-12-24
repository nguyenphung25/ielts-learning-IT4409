/** Các trường của câu phụ đề mà bảng luyện tập sử dụng. */
export interface PracticeSentence {
  i: number;
  start: number;
  end: number;
  text: string;
}

/** Tương thích với PlayerControls ở trang xem. */
export interface PracticePlayer {
  pause(): void;
  playSegment(start: number, end: number): void;
  setRate(rate: number): void;
}

export interface ShadowingPanelProps {
  videoId: string;
  sentence: PracticeSentence;
  player: PracticePlayer;
}

export interface DictationPanelProps extends ShadowingPanelProps {
  onNext(): void;
}
