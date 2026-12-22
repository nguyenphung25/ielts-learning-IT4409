// Component của mảng tra từ, shadowing, chính tả được gắn vào trang xem.
// Nhánh đã có file thật thì dùng file thật, chưa có thì dùng bản giả — nhánh nào cũng build được.
import type { ComponentType } from 'react';
import type { DictationPanelProps, ShadowingPanelProps, WordPopoverProps } from '../../types/videos.ts';
import { DictationPanelStub, ShadowingPanelStub, WordPopoverStub } from './placeholders.tsx';

const real = import.meta.glob<ComponentType<never>>(
  ['../word/WordPopover.tsx', '../practice-video/ShadowingPanel.tsx', '../practice-video/DictationPanel.tsx'],
  { eager: true, import: 'default' },
);

export const WordPopover = (real['../word/WordPopover.tsx'] ?? WordPopoverStub) as ComponentType<WordPopoverProps>;
export const ShadowingPanel = (real['../practice-video/ShadowingPanel.tsx'] ?? ShadowingPanelStub) as ComponentType<ShadowingPanelProps>;
export const DictationPanel = (real['../practice-video/DictationPanel.tsx'] ?? DictationPanelStub) as ComponentType<DictationPanelProps>;
