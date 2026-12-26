import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { toast } from 'sonner';
import { lookup, saveWord } from '../../api/words.ts';
import Modal from '../ui/Modal.tsx';

export default function AddWordForm({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const [word, setWord] = useState('');
  const [ipa, setIpa] = useState('');
  const [audio, setAudio] = useState('');
  const [pos, setPos] = useState('');
  const [definition, setDefinition] = useState('');
  const [meaningVi, setMeaningVi] = useState('');
  const [sentence, setSentence] = useState('');

  const look = useMutation({
    mutationFn: () => lookup(word.trim()),
    onSuccess: (d) => {
      setWord(d.word);
      setIpa(d.ipa);
      setAudio(d.audio);
      setPos(d.definitions[0]?.pos ?? '');
      setDefinition(d.definitions[0]?.definition ?? '');
      setMeaningVi(d.meaningVi);
    },
  });

  const save = useMutation({
    mutationFn: () =>
      saveWord({
        word: word.trim(),
        ipa,
        audio,
        pos,
        definition,
        meaningVi,
        sentence,
        source: 'manual',
      }),
    onSuccess: () => {
      toast.success('Đã lưu từ vào sổ!');
      qc.invalidateQueries({ queryKey: ['words'] });
      onClose();
    },
  });

  return (
    <Modal open onClose={onClose} title="Thêm từ mới">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <div className="flex gap-2">
          <input
            className="input"
            placeholder="Nhập từ tiếng Anh..."
            value={word}
            onChange={(e) => setWord(e.target.value)}
            required
          />
          <button
            type="button"
            className="btn-ghost shrink-0"
            disabled={!word.trim() || look.isPending}
            onClick={() => look.mutate()}
          >
            <Search size={16} /> Tra
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <input
            className="input font-ipa"
            placeholder="IPA (tuỳ chọn)"
            value={ipa}
            onChange={(e) => setIpa(e.target.value)}
          />
          <input
            className="input"
            placeholder="Từ loại (noun, verb...)"
            value={pos}
            onChange={(e) => setPos(e.target.value)}
          />
        </div>

        <input
          className="input"
          placeholder="Nghĩa tiếng Việt"
          value={meaningVi}
          onChange={(e) => setMeaningVi(e.target.value)}
        />

        <input
          className="input"
          placeholder="Câu ví dụ (tuỳ chọn)"
          value={sentence}
          onChange={(e) => setSentence(e.target.value)}
        />

        {look.error && <p role="alert" className="error text-sm">{look.error.message}</p>}
        {save.error && <p role="alert" className="error text-sm">{save.error.message}</p>}

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Huỷ
          </button>
          <button type="submit" className="btn-primary" disabled={!word.trim() || save.isPending}>
            Lưu vào sổ
          </button>
        </div>
      </form>
    </Modal>
  );
}
