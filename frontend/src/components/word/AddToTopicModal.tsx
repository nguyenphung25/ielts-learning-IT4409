import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FolderPlus, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { addCustomWord, createTopic, listTopics } from '../../api/topics.ts';
import type { Word } from '../../types/words.ts';
import Modal from '../ui/Modal.tsx';
import Spinner from '../ui/Spinner.tsx';

export default function AddToTopicModal({ word, onClose }: { word: Word; onClose: () => void }) {
  const qc = useQueryClient();
  const [newName, setNewName] = useState('');
  const topics = useQuery({ queryKey: ['topics'], queryFn: listTopics });

  const customTopics = (topics.data ?? []).filter((t) => t.isCustom);

  const payload = () => ({
    word: word.word,
    meaningVi: word.meaningVi.trim() || word.word,
    ipa: word.ipa || undefined,
    example: word.sentence || undefined,
  });

  const add = useMutation({
    mutationFn: ({ slug }: { slug: string; name: string }) => addCustomWord(slug, payload()),
    onSuccess: (_data, vars) => {
      toast.success(`Đã thêm “${word.word}” vào chủ đề “${vars.name}”.`);
      void qc.invalidateQueries({ queryKey: ['topics'] });
      void qc.invalidateQueries({ queryKey: ['topic', vars.slug] });
      onClose();
    },
  });

  const createAndAdd = useMutation({
    mutationFn: async (name: string) => {
      const topic = await createTopic({ name });
      // Cập nhật danh sách chủ đề ngay sau khi tạo để nếu bước thêm từ lỗi thì UI vẫn hiện chủ đề mới
      void qc.invalidateQueries({ queryKey: ['topics'] });
      await addCustomWord(topic.slug, payload());
      return topic;
    },
    onSuccess: (topic) => {
      toast.success(`Đã tạo chủ đề “${topic.name}” và thêm “${word.word}”.`);
      void qc.invalidateQueries({ queryKey: ['topics'] });
      void qc.invalidateQueries({ queryKey: ['topic', topic.slug] });
      onClose();
    },
  });

  function submitNew(e: FormEvent) {
    e.preventDefault();
    const name = newName.trim();
    if (name && !createAndAdd.isPending) createAndAdd.mutate(name);
  }

  const busy = add.isPending || createAndAdd.isPending;
  const error = add.error ?? createAndAdd.error;

  return (
    <Modal open onClose={onClose} title={`Thêm “${word.word}” vào chủ đề`}>
      <div className="space-y-4">
        <p className="muted text-sm">
          Chọn một bộ từ riêng của bạn để thêm từ này vào, hoặc tạo chủ đề mới ngay bên dưới.
        </p>

        {topics.isLoading && <Spinner />}
        {topics.isError && <p role="alert" className="error text-sm">{topics.error.message}</p>}

        {!topics.isLoading && customTopics.length > 0 && (
          <ul className="max-h-56 space-y-1.5 overflow-y-auto pr-1" aria-label="Chủ đề của tôi">
            {customTopics.map((t) => (
              <li key={t.slug}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => add.mutate({ slug: t.slug, name: t.name })}
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-line bg-surface-2/60 px-3 py-2.5 text-left transition hover:border-brand-500 hover:bg-brand-50 dark:hover:bg-brand-950"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold text-ink">{t.name}</span>
                    <span className="muted text-xs">{t.wordCount} từ</span>
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-brand-600 dark:text-brand-300">
                    <FolderPlus size={15} /> Thêm
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}

        {!topics.isLoading && customTopics.length === 0 && (
          <p className="rounded-xl bg-surface-2 px-3 py-2.5 text-sm text-muted">
            Bạn chưa có bộ từ riêng nào. Nhập tên chủ đề bên dưới để tạo mới và thêm từ này vào luôn.
          </p>
        )}

        <form onSubmit={submitNew} className="space-y-2 border-t border-line pt-3">
          <label className="block text-xs font-bold tracking-wider text-muted uppercase">
            Hoặc tạo chủ đề mới & thêm ngay
          </label>
          <div className="flex gap-2">
            <input
              className="input flex-1"
              maxLength={60}
              placeholder="VD: Từ hay từ TED-Ed…"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
            <button type="submit" className="btn-primary shrink-0" disabled={!newName.trim() || busy}>
              <Plus size={16} /> Tạo & thêm
            </button>
          </div>
        </form>

        {error && <p role="alert" className="error text-sm">{error.message}</p>}
      </div>
    </Modal>
  );
}
