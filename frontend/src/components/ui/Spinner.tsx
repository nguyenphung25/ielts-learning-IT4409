export default function Spinner({ full }: { full?: boolean }) {
  const dot = <div role="status" aria-label="Đang tải" className="size-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />;
  return full ? <div className="grid min-h-dvh place-items-center">{dot}</div> : <div className="grid place-items-center p-8">{dot}</div>;
}
