import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { createTopic } from '../../api/topics.ts';
import Modal from '../ui/Modal.tsx';

export default function CreateTopicModal({ onClose }: { onClose: () => void }) {
  const client = useQueryClient();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const create = useMutation({
    mutationFn: () => createTopic({ name, description }),
    onSuccess: (topic) => {
      toast.success('Đã tạo bộ từ mới.');
      void client.invalidateQueries({ queryKey: ['topics'] });
      void navigate(`/topics/${topic.slug}`);
    },
  });

  return (
    <Modal open onClose={onClose} title="Tạo bộ từ mới">
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          create.mutate();
        }}
      >
        <label className="block space-y-1 text-sm font-medium">
          <span>Tên bộ từ</span>
          <input className="input" maxLength={60} required value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <label className="block space-y-1 text-sm font-medium">
          <span>Mô tả (tuỳ chọn)</span>
          <textarea className="input" maxLength={200} value={description} onChange={(event) => setDescription(event.target.value)} />
        </label>
        {create.isError && <p role="alert" className="error text-sm">{create.error.message}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Huỷ</button>
          <button type="submit" className="btn-primary" disabled={!name.trim() || create.isPending}>
            {create.isPending ? 'Đang tạo…' : 'Tạo bộ từ'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
