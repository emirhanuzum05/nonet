import { useCallback, useEffect, useMemo, useState } from 'react';
import { buildFinaleSequence, soundEngine } from '../../juice/audio';
import { useGameStore } from '../../game/store';

function buildSharePayload(
  seed: string,
  difficulty: string,
  initialPuzzle: ArrayLike<number>,
  grid: ArrayLike<number>,
  elapsedSeconds: number,
): string {
  const rows: string[] = [];
  for (let r = 0; r < 9; r++) {
    let line = '';
    for (let c = 0; c < 9; c++) {
      const idx = r * 9 + c;
      const isGiven = (initialPuzzle[idx] ?? 0) !== 0;
      const val = grid[idx] ?? 0;
      line += isGiven ? '◼' : val !== 0 ? '✦' : '◻';
    }
    rows.push(line);
  }
  const mins = Math.floor(elapsedSeconds / 60);
  const secs = elapsedSeconds % 60;
  const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const encodedSeed = encodeURIComponent(seed);
  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}#p=${encodedSeed}`
      : `#p=${encodedSeed}`;

  return [
    `NONET · ${difficulty.toUpperCase()} · ${timeStr}`,
    ...rows,
    shareUrl,
  ].join('\n');
}

export function FinalePanel() {
  const isSolved = useGameStore((s) => s.isSolved);
  const finaleDismissed = useGameStore((s) => s.finaleDismissed);
  const seed = useGameStore((s) => s.seed);
  const difficulty = useGameStore((s) => s.difficulty);
  const initialPuzzle = useGameStore((s) => s.initialPuzzle);
  const solution = useGameStore((s) => s.solution);
  const grid = useGameStore((s) => s.grid);
  const history = useGameStore((s) => s.history);
  const elapsedSeconds = useGameStore((s) => s.elapsedSeconds);
  const dismissFinale = useGameStore((s) => s.dismissFinale);
  const setFinaleActiveCell = useGameStore((s) => s.setFinaleActiveCell);
  const startNewGame = useGameStore((s) => s.startNewGame);

  const [playing, setPlaying] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  const sequence = useMemo(
    () => buildFinaleSequence(initialPuzzle, solution, history),
    [initialPuzzle, solution, history],
  );

  useEffect(() => {
    if (!isSolved || finaleDismissed) {
      setPlaying(false);
      setFinaleActiveCell(null);
      return;
    }
    setPlaying(true);
  }, [isSolved, finaleDismissed, setFinaleActiveCell]);

  useEffect(() => {
    if (!playing || sequence.length === 0) {
      setFinaleActiveCell(null);
      return;
    }

    const timers: number[] = [];
    for (const ev of sequence) {
      const tId = window.setTimeout(() => {
        setFinaleActiveCell(ev.cell);
        soundEngine.playDigit(ev.digit, ev.durationMs / 1000);
      }, ev.delayMs);
      timers.push(tId);
    }

    const totalMs = (sequence[sequence.length - 1]?.delayMs ?? 0) + 450;
    const endId = window.setTimeout(() => {
      setPlaying(false);
      setFinaleActiveCell(null);
    }, totalMs);
    timers.push(endId);

    return () => {
      for (const id of timers) window.clearTimeout(id);
      setFinaleActiveCell(null);
    };
  }, [playing, sequence, setFinaleActiveCell]);

  const handleSkip = useCallback(() => {
    setPlaying(false);
    setFinaleActiveCell(null);
  }, [setFinaleActiveCell]);

  const handleShare = useCallback(async () => {
    const text = buildSharePayload(seed, difficulty, initialPuzzle, grid, elapsedSeconds);
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({ title: 'NONET', text });
        setShareFeedback('Paylaşıldı');
        return;
      }
    } catch {
      // Paylasim penceresi kapanirsa panoya kopyalamayi dene
    }

    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setShareFeedback('Panoya kopyalandı');
        return;
      }
    } catch {
      // Sessiz gec
    }
    setShareFeedback('Hazır');
  }, [difficulty, elapsedSeconds, grid, initialPuzzle, seed]);

  if (!isSolved || finaleDismissed) return null;

  return (
    <div
      role="region"
      aria-label="Beste finali"
      className="mx-auto flex w-full max-w-md flex-col gap-2.5 rounded-2xl border border-accent/50 bg-surface p-3.5 shadow-xl"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold tracking-wide text-accent">
          {playing ? 'Beste çalıyor...' : 'Beste tamamlandı'}
        </span>
        <button
          type="button"
          onClick={dismissFinale}
          className="text-xs text-muted active:opacity-70"
        >
          Kapat
        </button>
      </div>

      <p className="text-xs text-muted">
        Hamlelerinin notaları ızgara üzerinde yankılanıyor.
      </p>

      <div className="flex items-center justify-between gap-2">
        {playing ? (
          <button
            type="button"
            onClick={handleSkip}
            className="rounded-xl border border-border bg-bg px-3 py-1.5 text-xs font-medium text-given active:scale-95"
          >
            Atla
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            className="rounded-xl border border-border bg-bg px-3 py-1.5 text-xs font-medium text-given active:scale-95"
          >
            Tekrar dinle
          </button>
        )}

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              void handleShare();
            }}
            className="rounded-xl border border-user/45 bg-user/15 px-3 py-1.5 text-xs font-semibold text-user active:scale-95"
          >
            {shareFeedback ?? 'Paylaş'}
          </button>
          <button
            type="button"
            onClick={() => {
              void startNewGame(difficulty);
            }}
            className="rounded-xl bg-accent px-3.5 py-1.5 text-xs font-semibold text-bg active:scale-95"
          >
            Yeni oyun
          </button>
        </div>
      </div>
    </div>
  );
}