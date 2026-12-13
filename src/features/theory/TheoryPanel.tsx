import { evaluateTheoryConflicts } from '../../game/goldenStitch';
import { useGameStore } from '../../game/store';

export function TheoryPanel() {
  const theoryMode = useGameStore((s) => s.theoryMode);
  const grid = useGameStore((s) => s.grid);
  const theoryGrid = useGameStore((s) => s.theoryGrid);
  const commitTheoryToReal = useGameStore((s) => s.commitTheoryToReal);
  const clearTheoryLayer = useGameStore((s) => s.clearTheoryLayer);
  const toggleTheoryMode = useGameStore((s) => s.toggleTheoryMode);

  if (!theoryMode) return null;

  const conflict = evaluateTheoryConflicts(grid, theoryGrid);
  let hasAnyTheoryCell = false;
  for (let i = 0; i < 81; i++) {
    if ((theoryGrid[i] ?? 0) !== 0) {
      hasAnyTheoryCell = true;
      break;
    }
  }

  return (
    <div
      role="region"
      aria-label="Teori modu"
      className="mx-auto flex w-full max-w-md flex-col gap-2 rounded-2xl border border-user/45 bg-surface p-3"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-user">
          Teori Modu · Hayalet Mürekkep
        </span>
        <button
          type="button"
          onClick={toggleTheoryMode}
          className="text-xs text-muted active:opacity-70"
        >
          Çık
        </button>
      </div>

      {conflict.hasConflict ? (
        <p className="text-xs leading-relaxed text-accent">
          {conflict.reasonKey === 'theory.conflict.noCandidates'
            ? 'Çelişki: Boş kalan bazı hücrelerde geçerli aday kalmadı.'
            : 'Çelişki: Aynı satır, sütun veya 3x3 kutuda tekrarlanan rakam var.'}
        </p>
      ) : (
        <p className="text-xs leading-relaxed text-muted">
          Deneme hamlelerin ayrı katmanda tutulur; çelişki oluşursa burada görünür.
        </p>
      )}

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={clearTheoryLayer}
          className="rounded-xl border border-border bg-bg px-3 py-1.5 text-xs font-medium text-muted active:scale-95"
        >
          Sil
        </button>
        <button
          type="button"
          disabled={!hasAnyTheoryCell || conflict.hasConflict}
          onClick={commitTheoryToReal}
          className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-transform active:scale-95 ${
            !hasAnyTheoryCell || conflict.hasConflict
              ? 'border border-border/50 bg-bg/40 text-muted/40'
              : 'bg-user text-bg'
          }`}
        >
          Gerçeğe çevir
        </button>
      </div>
    </div>
  );
}