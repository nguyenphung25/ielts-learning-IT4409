import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Trash2, Volume2 } from 'lucide-react';
import { deleteWord, updateWord } from '../../api/words.ts';
import { speak } from '../../lib/speak.ts';
import type { Word } from '../../types/words.ts';
import Modal from '../ui/Modal.tsx';

export default function WordDetail({ word, onClose }: { word: Word; onClose: () => void }) {
  const qc = useQueryClient();
  const [meaningVi, setMeaningVi] = useState(word.meaningVi);
  const [note, setNote] = useState(word.note);
  const [known, setKnown] = useState(word.status === 'known');

  const save = useMutation({
    mutationFn: () => updateWord(word.id, { meaningVi, note, known }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['words'] });
      onClose();
    },
  });

  const remove = useMutation({
    mutationFn: () => deleteWord(word.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['words'] });
      onClose();
    },
  });

  const handleDelete = () => {
    if (window.confirm(`Xoá từ "${word.word}" khỏi sổ?`)) {
      remove.mutate();
    }
  };

  return (
    <Modal open onClose={onClose} title={word.word}>
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <span className="font-mono text-sm text-slate-500">{word.ipa || 'Chưa có IPA'}</span>
          {word.pos && <span className="rounded bg-slate-100 px-2 py-0.5 text-xs">{word.pos}</span>}
          <button
            type="button"
            className="btn-ghost ml-auto p-1.5"
            aria-label="Nghe phát âm"
            onClick={() => speak(word.word, word.audio)}
          >
            <Volume2 size={18} />
          </button>
        </div>

        {word.definition && <p className="text-sm text-slate-600">{word.definition}</p>}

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
          <div className="rounded-lg bg-slate-50 p-2.5 text-sm">
            <p className="italic">“{word.sentence}”</p>
            {word.sentenceVi && <p className="mt-1 text-slate-600">{word.sentenceVi}</p>}
          </div>
        )}

        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            className="btn-ghost text-red-600"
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
  );
}
