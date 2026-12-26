import { useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { uploadTranscript } from '../../api/videos.ts';
import type { VideoDetail } from '../../types/videos.ts';
import Modal from '../ui/Modal.tsx';

// Khớp giới hạn của server
const MAX_CHARS = 500_000;

/** Tải file hoặc dán nội dung phụ đề .srt/.vtt cho video */
export default function UploadSubtitleModal({ videoId, onClose, onUploaded }: {
  videoId: string;
  onClose: () => void;
  onUploaded: (data: VideoDetail) => void;
}) {
  const [content, setContent] = useState('');
  const [fileError, setFileError] = useState('');
  const upload = useMutation({ mutationFn: () => uploadTranscript(videoId, content),
    onSuccess: (data) => {
      toast.success('Đã tải phụ đề lên');
      onUploaded(data);
    },
  });
  const error = fileError || upload.error?.message;

  async function pickFile(file: File | undefined) {
    if (!file) return;
    upload.reset();
    if (file.size > 1_000_000) return setFileError('File quá lớn (tối đa 1 MB)');
    setFileError('');
    setContent(await file.text());
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (content.length > MAX_CHARS) return setFileError('Nội dung phụ đề quá dài');
    setFileError('');
    upload.mutate();
  }

  return (
    <Modal open onClose={onClose} title="Tải phụ đề">
      <form onSubmit={submit} className="space-y-3">
        <p className="muted text-sm">
          Dùng phụ đề tiếng Anh. Phụ đề mới sẽ thay phụ đề hiện tại của video này cho mọi người học.
        </p>
        <label className="block space-y-1 text-sm font-bold">
          Chọn file .srt hoặc .vtt
          <input type="file" accept=".srt,.vtt" className="input" onChange={(e) => pickFile(e.target.files?.[0])} />
        </label>
        <label className="block space-y-1 text-sm font-bold">
          Hoặc dán nội dung phụ đề
          <textarea
            className="input font-mono text-sm"
            rows={8}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={'1\n00:00:01,000 --> 00:00:04,000\nHello and welcome.'}
          />
        </label>
        {error && <p className="error text-sm" role="alert">{error}</p>}
        <button className="btn-primary w-full" disabled={!content.trim() || upload.isPending}>
          {upload.isPending ? 'Đang tải lên…' : 'Lưu phụ đề'}
        </button>
      </form>
    </Modal>
  );
}
