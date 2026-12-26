import { useEffect, useRef, useState } from 'react';

interface Recording {
  stream?: MediaStream;
  recorder?: MediaRecorder;
}

function releaseStream(stream?: MediaStream) {
  for (const track of stream?.getTracks() ?? []) track.stop();
}

export function useRecorder() {
  const active = useRef<Recording | null>(null);
  const audioUrl = useRef<string | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => () => {
    const session = active.current;
    active.current = null;
    if (session?.recorder?.state === 'recording') session.recorder.stop();
    releaseStream(session?.stream);
    if (audioUrl.current) URL.revokeObjectURL(audioUrl.current);
  }, []);

  async function start() {
    if (active.current) return false;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Không thể ghi âm ở trang này. Hãy dùng HTTPS hoặc localhost trên trình duyệt hỗ trợ micro.');
      return false;
    }

    const session: Recording = {};
    active.current = session;
    setStarting(true);
    setError('');
    if (audioUrl.current) {
      URL.revokeObjectURL(audioUrl.current);
      audioUrl.current = null;
      setUrl(null);
      setBlob(null);
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (active.current !== session) {
        releaseStream(stream);
        return false;
      }

      session.stream = stream;
      const recorder = new MediaRecorder(stream);
      session.recorder = recorder;
      const chunks: Blob[] = [];
      recorder.ondataavailable = ({ data }) => {
        if (data.size) chunks.push(data);
      };
      recorder.onstop = () => {
        releaseStream(stream);
        if (active.current !== session) return;
        active.current = null;
        if (!chunks.length) return;
        const recorded = new Blob(chunks, { type: recorder.mimeType });
        audioUrl.current = URL.createObjectURL(recorded);
        setBlob(recorded);
        setUrl(audioUrl.current);
      };
      recorder.onerror = () => {
        releaseStream(stream);
        if (active.current !== session) return;
        active.current = null;
        setError('Không ghi âm được. Hãy thử lại.');
      };
      recorder.start();
      setStarting(false);
      return true;
    } catch (cause) {
      releaseStream(session.stream);
      if (active.current !== session) return false;
      active.current = null;
      setStarting(false);
      setError(cause instanceof DOMException && cause.name === 'NotAllowedError'
        ? 'Bạn chưa cho phép dùng micro. Hãy cấp quyền rồi thử lại.'
        : 'Không bật được micro. Hãy kiểm tra thiết bị rồi thử lại.');
      return false;
    }
  }

  function stop() {
    const recorder = active.current?.recorder;
    if (recorder?.state === 'recording') recorder.stop();
  }

  return { url, blob, starting, error, start, stop };
}
