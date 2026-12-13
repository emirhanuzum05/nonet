import { useEffect, useState } from 'react';
import { Board } from './features/board/Board';
import { NumberPad } from './features/pad/NumberPad';
import { UpdateBar } from './pwa/UpdateBar';
import { useInstallPrompt } from './pwa/install';
import { APP_NAME, APP_VERSION } from './shared/config';
import { useGameStore } from './game/store';
import type { Difficulty } from './engine';

const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: 'Kolay',
  medium: 'Orta',
  hard: 'Zor',
  expert: 'Uzman',
};

function formatClock(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function App() {
  const [pressedTool, setPressedTool] = useState<string | null>(null);

  const difficulty = useGameStore((s) => s.difficulty);
  const noteMode = useGameStore((s) => s.noteMode);
  const lockedDigit = useGameStore((s) => s.lockedDigit);
  const activeOverlay = useGameStore((s) => s.activeOverlay);
  const leftHanded = useGameStore((s) => s.leftHanded);
  const showTimer = useGameStore((s) => s.showTimer);
  const elapsedSeconds = useGameStore((s) => s.elapsedSeconds);
  const isGenerating = useGameStore((s) => s.isGenerating);
  const historyLength = useGameStore((s) => s.history.length);

  const hydrate = useGameStore((s) => s.hydrate);
  const startNewGame = useGameStore((s) => s.startNewGame);
  const toggleNoteMode = useGameStore((s) => s.toggleNoteMode);
  const setLockedDigit = useGameStore((s) => s.setLockedDigit);
  const undo = useGameStore((s) => s.undo);
  const setOverlay = useGameStore((s) => s.setOverlay);
  const updatePrefs = useGameStore((s) => s.updatePrefs);
  const tickSecond = useGameStore((s) => s.tickSecond);
  const persistNow = useGameStore((s) => s.persistNow);

  const { canInstall, promptInstall, dismiss } = useInstallPrompt();

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    const id = window.setInterval(() => {
      tickSecond();
    }, 1000);
    return () => window.clearInterval(id);
  }, [tickSecond]);

  useEffect(() => {
    const onHide = () => persistNow();
    const onVis = () => {
      if (document.visibilityState === 'hidden') persistNow();
    };
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [persistNow]);

  useEffect(() => {
    if (activeOverlay === 'none') return;
    window.history.pushState({ nonetOverlay: activeOverlay }, '');
    const handlePopState = () => {
      setOverlay('none');
    };
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [activeOverlay, setOverlay]);

  const toolButtons = [
    {
      id: 'undo',
      label: 'Geri Al',
      active: false,
      disabled: historyLength === 0,
      onTrigger: () => undo(),
    },
    {
      id: 'note',
      label: 'Not',
      active: noteMode,
      disabled: false,
      onTrigger: () => toggleNoteMode(),
    },
    {
      id: 'theory',
      label: 'Teori',
      active: false,
      disabled: true,
      onTrigger: () => {},
    },
    {
      id: 'hint',
      label: 'İpucu',
      active: false,
      disabled: true,
      onTrigger: () => {},
    },
  ] as const;

  const orderedTools = leftHanded ? [...toolButtons].reverse() : toolButtons;

  return (
    <main className="mx-auto flex h-full max-w-md flex-col justify-between px-2 py-2">
      <header className="flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold tracking-[0.2em] text-given">
            {APP_NAME}
          </span>
          <button
            type="button"
            onClick={() => setOverlay('difficulty')}
            className="rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-medium text-accent active:scale-95"
          >
            {DIFFICULTY_LABELS[difficulty]}
          </button>
        </div>

        <div className="flex items-center gap-2">
          {showTimer && (
            <span className="font-mono text-xs text-muted">{formatClock(elapsedSeconds)}</span>
          )}
          <button
            type="button"
            aria-label="Ayarlar"
            onClick={() => setOverlay('prefs')}
            className="rounded-lg border border-border bg-surface px-2.5 py-1 text-xs text-muted active:scale-95"
          >
            Ayar
          </button>
          <span className="text-[11px] text-muted">v{APP_VERSION}</span>
        </div>
      </header>

      <section className="flex flex-col items-center justify-center gap-1.5">
        {isGenerating && (
          <span className="text-xs text-accent">Yeni bulmaca hazırlanıyor...</span>
        )}
        {lockedDigit !== null && (
          <div className="flex items-center gap-2 rounded-full border border-accent/40 bg-surface px-3 py-0.5 text-xs text-accent">
            <span>Hızlı mod aktif: {lockedDigit}</span>
            <button
              type="button"
              onClick={() => setLockedDigit(null)}
              className="underline"
            >
              Kilidi aç
            </button>
          </div>
        )}
        <Board />
      </section>

      <section className="flex flex-col gap-2 px-1">
        <div className="grid grid-cols-4 gap-2">
          {orderedTools.map((tool) => {
            const isPressed = pressedTool === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                disabled={tool.disabled}
                aria-pressed={tool.active}
                onPointerDown={() => {
                  if (!tool.disabled) setPressedTool(tool.id);
                }}
                onPointerUp={() => {
                  setPressedTool((cur) => (cur === tool.id ? null : cur));
                  if (!tool.disabled) tool.onTrigger();
                }}
                onPointerCancel={() =>
                  setPressedTool((cur) => (cur === tool.id ? null : cur))
                }
                onPointerLeave={() =>
                  setPressedTool((cur) => (cur === tool.id ? null : cur))
                }
                className={`rounded-xl border py-2 text-xs font-medium transition-transform duration-150 ${
                  tool.disabled
                    ? 'border-border/50 bg-surface/40 text-muted/40'
                    : tool.active
                      ? 'border-accent bg-accent/20 text-accent'
                      : 'border-border bg-surface text-given'
                } ${isPressed ? 'scale-95' : 'scale-100'}`}
              >
                {tool.label}
              </button>
            );
          })}
        </div>

        <NumberPad />

        {canInstall && (
          <div className="flex items-center justify-between rounded-xl border border-border bg-surface px-3 py-1.5">
            <span className="text-xs text-muted">Ana ekrana ekle</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={dismiss}
                className="text-xs text-muted"
              >
                Kapat
              </button>
              <button
                type="button"
                onClick={() => {
                  void promptInstall();
                }}
                className="rounded-lg border border-user/40 px-2 py-0.5 text-xs font-medium text-user"
              >
                Kur
              </button>
            </div>
          </div>
        )}
      </section>

      {activeOverlay === 'difficulty' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Zorluk seçimi"
          className="fixed inset-0 z-40 flex items-end justify-center bg-bg/80 p-3 backdrop-blur-sm"
          onClick={() => setOverlay('none')}
        >
          <div
            className="flex w-full max-w-md flex-col gap-2 rounded-2xl border border-border bg-surface p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-given">Zorluk seç</span>
              <button
                type="button"
                onClick={() => setOverlay('none')}
                className="text-xs text-muted"
              >
                Kapat
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              {(['easy', 'medium', 'hard', 'expert'] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    void startNewGame(d);
                  }}
                  className={`rounded-xl border py-3 text-sm font-medium transition-transform active:scale-95 ${
                    d === difficulty
                      ? 'border-accent bg-accent/20 text-accent'
                      : 'border-border bg-bg text-given'
                  }`}
                >
                  {DIFFICULTY_LABELS[d]}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeOverlay === 'prefs' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Oynanış ayarları"
          className="fixed inset-0 z-40 flex items-end justify-center bg-bg/80 p-3 backdrop-blur-sm"
          onClick={() => setOverlay('none')}
        >
          <div
            className="flex w-full max-w-md flex-col gap-3 rounded-2xl border border-border bg-surface p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-given">Oynanış</span>
              <button
                type="button"
                onClick={() => setOverlay('none')}
                className="text-xs text-muted"
              >
                Kapat
              </button>
            </div>

            <button
              type="button"
              onClick={() => updatePrefs({ leftHanded: !leftHanded })}
              className="flex items-center justify-between rounded-xl border border-border bg-bg px-3.5 py-3 text-sm"
            >
              <span>Solak ayna düzeni</span>
              <span className="text-xs text-accent">{leftHanded ? 'Açık' : 'Kapalı'}</span>
            </button>

            <button
              type="button"
              onClick={() => updatePrefs({ showTimer: !showTimer })}
              className="flex items-center justify-between rounded-xl border border-border bg-bg px-3.5 py-3 text-sm"
            >
              <span>Süre göstergesi</span>
              <span className="text-xs text-accent">{showTimer ? 'Açık' : 'Kapalı'}</span>
            </button>
          </div>
        </div>
      )}

      <UpdateBar />
    </main>
  );
}

export default App;