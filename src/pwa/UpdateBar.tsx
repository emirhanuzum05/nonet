import { useAppUpdate } from './useAppUpdate';

export function UpdateBar() {
  const { needRefresh, applyUpdate, dismiss } = useAppUpdate();

  if (!needRefresh) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl border border-border bg-surface/95 px-4 py-3 shadow-lg backdrop-blur-md"
    >
      <span className="text-sm text-given">Yeni güncelleme hazır</span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={dismiss}
          className="rounded-lg px-2.5 py-1.5 text-xs text-muted transition-opacity active:opacity-70"
        >
          Sonra
        </button>
        <button
          type="button"
          onClick={() => {
            void applyUpdate();
          }}
          className="rounded-lg bg-accent px-3.5 py-1.5 text-xs font-semibold text-bg transition-transform active:scale-95"
        >
          Yenile
        </button>
      </div>
    </div>
  );
}