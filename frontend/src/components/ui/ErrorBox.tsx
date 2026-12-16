export default function ErrorBox({ error, onRetry }: { error: Error; onRetry?: () => void }) {
  return (
    <div className="card border-red-300 text-center text-red-700 dark:border-red-800 dark:text-red-300" role="alert">
      <p>{error.message || 'Có lỗi xảy ra'}</p>
      {onRetry && <button className="btn-ghost mt-2" onClick={() => onRetry()}>Thử lại</button>}
    </div>
  );
}
