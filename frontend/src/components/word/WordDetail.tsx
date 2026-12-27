import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { FolderPlus, Trash2, Volume2 } from 'lucide-react';
import { toast } from 'sonner';
import { Link } from 'react-router';
import { deleteWord, updateWord } from '../../api/words.ts';
import { posVi } from '../../lib/pos.ts';
import { speak } from '../../lib/speak.ts';
import type { Word } from '../../types/words.ts';
import Modal from '../ui/Modal.tsx';
import AddToTopicModal from './AddToTopicModal.tsx';

export default function WordDetail({ word, onClose }: { word: Word; onClose: () => void }) {
  const qc = useQueryClient();
  const [meaningVi, setMeaningVi] = useState(word.meaningVi);
  const [note, setNote] = useState(word.note);
  const [known, setKnown] = useState(word.status === 'known');
  const [pickingTopic, setPickingTopic] = useState(false);

  const invalidateAll = () => {
    void qc.invalidateQueries({ queryKey: ['words'] });
    void qc.invalidateQueries({ queryKey: ['home'] });
    void qc.invalidateQueries({ queryKey: ['review'] });
    void qc.invalidateQueries({ queryKey: ['topics'] });
  };

  const save = useMutation({
    mutationFn: () => updateWord(word.id, { meaningVi, note, known }),
    onSuccess: () => {
      toast.success('Đã lưu thay đổi.');
      invalidateAll();
      onClose();
    },
  });

  const remove = useMutation({
    mutationFn: () => deleteWord(word.id),
    onSuccess: () => {
      toast.success('Đã xoá từ khỏi sổ.');
      invalidateAll();
      onClose();
    },
  });

  const handleDelete = () => {
    if (window.confirm(`Xoá từ "${word.word}" khỏi sổ?`)) {
      remove.mutate();
    }
  };

  return (
    <>
    <Modal open onClose={onClose} title={word.word}>
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <span className="font-ipa text-muted">{word.ipa || 'Chưa có IPA'}</span>
          {word.pos && <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs font-bold text-muted">{posVi(word.pos)}</span>}
          <button
            type="button"
            className="btn-ghost press ml-auto size-10 p-0"
            aria-label="Nghe phát âm"
            onClick={() => speak(word.word, word.audio)}
          >
            <Volume2 size={18} />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link to={`/profile/${encodeURIComponent(word.word)}`} className="text-sm font-bold text-brand-600 hover:underline dark:text-brand-300">
            Xem hồ sơ từ →
          </Link>
          <button
            type="button"
            className="inline-flex items-center gap-1.5 rounded-lg bg-surface-2 px-2.5 py-1 text-xs font-bold text-ink transition hover:bg-brand-100 hover:text-brand-700 dark:hover:bg-brand-900/50 dark:hover:text-brand-300"
            onClick={() => setPickingTopic(true)}
          >
            <FolderPlus size={14} /> Thêm vào chủ đề
          </button>
        </div>

        {word.definition && <p className="text-sm text-muted">{word.definition}</p>}

        <div>
          <label className="mb-1 block text-sm font-medium">Nghĩa tiếng Việt</label>
          <input
            className="input"
            value={meaningVi}
            onChange={(e) => setMeaningVi(e.target.value)}
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">Ghi chú cá nhân</label>
          <textarea
            className="input min-h-[72px]"
            placeholder="Ví dụ mẹo nhớ, ngữ cảnh..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={known}
            onChange={(e) => setKnown(e.target.checked)}
          />
          <span>Đã thuộc (không đưa vào hàng đợi ôn tập FSRS)</span>
        </label>

        {word.sentence && (
          <div className="rounded-xl border border-line bg-surface-2 p-3 text-sm">
            <p className="italic">“{word.sentence}”</p>
            {word.sentenceVi && <p className="mt-1 text-muted">{word.sentenceVi}</p>}
          </div>
        )}

        {(save.error || remove.error) && <p role="alert" className="error text-sm">{(save.error ?? remove.error)?.message}</p>}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          <button
            type="button"
            className="btn-ghost text-red-600 dark:text-red-400"
            disabled={remove.isPending}
            onClick={handleDelete}
          >
            <Trash2 size={16} /> Xoá từ
          </button>
          <div className="flex gap-2">
            <button type="button" className="btn-ghost" onClick={onClose}>
              Huỷ
            </button>
            <button
              type="button"
              className="btn-primary"
              disabled={save.isPending}
              onClick={() => save.mutate()}
            >
              Lưu thay đổi
            </button>
          </div>
        </div>
      </div>
    </Modal>
    {pickingTopic && <AddToTopicModal word={word} onClose={() => setPickingTopic(false)} />}
    </>
  );
}
