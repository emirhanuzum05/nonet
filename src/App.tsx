import { useEffect, useState } from 'react';
import { Board } from './features/board/Board';
import { NumberPad } from './features/pad/NumberPad';
import { HintPanel } from './features/hint/HintPanel';
import { TheoryPanel } from './features/theory/TheoryPanel';
import { FinalePanel } from './features/finale/FinalePanel';
import { UpdateBar } from './pwa/UpdateBar';
import { useInstallPrompt } from './pwa/install';
import { APP_NAME, APP_VERSION } from './shared/config';
import { useGameStore } from './game/store';
import type { Difficulty } from './engine';
import type { ThemeId } from './storage/local';

const DIFFICULTY_META: Record<Difficulty, { label: string; tag: string }> = {
  easy: { label: 'Kolay', tag: 'Akıcı başlangıç' },
  medium: { label: 'Orta', tag: 'Kesişim & ikililer' },
  hard: { label: 'Zor', tag: 'Derin eleme' },
  expert: { label: 'Ölümcül', tag: 'Dehşet seviye · X-Wing' },
};

const THEME_OPTIONS: ReadonlyArray<{
  id: ThemeId;
  label: string;
  swatch: string;
  metaThemeColor: string;
}> = [
  { id: 'midnight', label: 'Midnight Glass', swatch: '#B79CFF', metaThemeColor: '#000000' },
  { id: 'paper', label: 'Warm Paper', swatch: '#B3362B', metaThemeColor: '#EFE8D8' },
  { id: 'circuit', label: 'Volt Circuit', swatch: '#3DF2A6', metaThemeColor: '#06140F' },
];

function formatClock(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function App() {
  const [pressedTool, setPressedTool] = useState<string | null>(null);
  const [lanternNextGame, setLanternNextGame] = useState<boolean>(false);
  const [backupText, setBackupText] = useState<string>('');
  const [backupStatus, setBackupStatus] = useState<string | null>(null);

  const difficulty = useGameStore((s) => s.difficulty);
  const isDaily = useGameStore((s) => s.isDaily);
  const lantern = useGameStore((s) => s.lantern);
  const noteMode = useGameStore((s) => s.noteMode);
  const theoryMode = useGameStore((s) => s.theoryMode);
  const activeHint = useGameStore((s) => s.activeHint);
  const completionNotice = useGameStore((s) => s.completionNotice);
  const isSolved = useGameStore((s) => s.isSolved);
  const stats = useGameStore((s) => s.stats);
  const lockedDigit = useGameStore((s) => s.lockedDigit);
  const activeOverlay = useGameStore((s) => s.activeOverlay);
  const theme = useGameStore((s) => s.theme);
  const leftHanded = useGameStore((s) => s.leftHanded);
  const showTimer = useGameStore((s) => s.showTimer);
  const soundEnabled = useGameStore((s) => s.soundEnabled);
  const hapticsEnabled = useGameStore((s) => s.hapticsEnabled);
  const pureMode = useGameStore((s) => s.pureMode);
  const elapsedSeconds = useGameStore((s) => s.elapsedSeconds);
  const isGenerating = useGameStore((s) => s.isGenerating);
  const historyLength = useGameStore((s) => s.history.length);

  const hydrate = useGameStore((s) => s.hydrate);
  const startNewGame = useGameStore((s) => s.startNewGame);
  const startDailyGame = useGameStore((s) => s.startDailyGame);
  const startSeedGame = useGameStore((s) => s.startSeedGame);
  const toggleNoteMode = useGameStore((s) => s.toggleNoteMode);
  const toggleTheoryMode = useGameStore((s) => s.toggleTheoryMode);
  const requestHint = useGameStore((s) => s.requestHint);
  const dismissCompletionNotice = useGameStore((s) => s.dismissCompletionNotice);
  const setLockedDigit = useGameStore((s) => s.setLockedDigit);
  const undo = useGameStore((s) => s.undo);
  const setOverlay = useGameStore((s) => s.setOverlay);
  const updatePrefs = useGameStore((s) => s.updatePrefs);
  const exportBackup = useGameStore((s) => s.exportBackup);
  const importBackup = useGameStore((s) => s.importBackup);
  const tickSecond = useGameStore((s) => s.tickSecond);
  const persistNow = useGameStore((s) => s.persistNow);

  const { canInstall, promptInstall, dismiss } = useInstallPrompt();

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const opt = THEME_OPTIONS.find((t) => t.id === theme) ?? THEME_OPTIONS[0]!;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', opt.metaThemeColor);
    }
  }, [theme]);

  useEffect(() => {
    void hydrate().then(() => {
      const hash = window.location.hash;
      if (hash && hash.startsWith('#p=')) {
        const rawSeed = decodeURIComponent(hash.slice(3)).trim();
        if (rawSeed) {
          startSeedGame(rawSeed);
        }
      }
    });
  }, [hydrate, startSeedGame]);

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
      active: theoryMode,
      disabled: false,
      onTrigger: () => toggleTheoryMode(),
    },
    {
      id: 'hint',
      label: 'İpucu',
      active: activeHint !== null,
      disabled: false,
      onTrigger: () => requestHint(),
    },
  ] as const;

  const orderedTools = leftHanded ? [...toolButtons].reverse() : toolButtons;
  const avgSeconds =
    stats.completedCount > 0 ? Math.round(stats.totalSolvedSeconds / stats.completedCount) : 0;

  return (
    <main className="mx-auto flex h-full max-w-md flex-col justify-between px-2.5 py-2.5">
      <header className="flex items-center justify-between gap-2 rounded-2xl border border-border/80 bg-surface/80 px-3 py-2">
        <div className="flex items-center gap-1.5">
          <span className="text-sm font-semibold tracking-[0.22em] text-given">
            {APP_NAME}
          </span>
          <button
            type="button"
            onClick={() => setOverlay('difficulty')}
            className="rounded-xl border border-accent/40 bg-accent/15 px-2.5 py-1 text-xs font-semibold text-accent transition-transform active:scale-95"
          >
            {lantern.enabled
              ? `Fener · ${DIFFICULTY_META[difficulty].label}`
              : isDaily
                ? `Günlük · ${DIFFICULTY_META[difficulty].label}`
                : DIFFICULTY_META[difficulty].label}
          </button>
        </div>

        <div className="flex items-center gap-2">
          {stats.streak.currentStreak > 0 && (
            <span className="text-xs font-semibold text-accent">
              {stats.streak.currentStreak}g
            </span>
          )}
          {showTimer && (
            <span className="font-mono text-xs text-muted">{formatClock(elapsedSeconds)}</span>
          )}
          <button
            type="button"
            aria-label="Ayarlar"
            onClick={() => setOverlay('prefs')}
            className="rounded-xl border border-border bg-surface-elevated px-2.5 py-1 text-xs font-medium text-given transition-transform active:scale-95"
          >
            Tema &amp; Ayar
          </button>
          <span className="text-[11px] text-muted">v{APP_VERSION}</span>
        </div>
      </header>

      <section className="flex flex-col items-center justify-center gap-1.5">
        {isGenerating && (
          <span className="rounded-full border border-accent/35 bg-surface px-3 py-0.5 text-xs text-accent">
            Yeni bulmaca üretiliyor...
          </span>
        )}
        {completionNotice && (
          <div className="flex items-center gap-2 rounded-xl border border-accent/45 bg-surface px-3 py-1.5 text-xs text-accent">
            <span>{completionNotice}</span>
            <button
              type="button"
              onClick={dismissCompletionNotice}
              className="text-muted underline"
            >
              Tamam
            </button>
          </div>
        )}
        {lockedDigit !== null && !isSolved && (
          <div className="flex items-center gap-2 rounded-full border border-accent/45 bg-surface px-3 py-0.5 text-xs text-accent">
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
        <FinalePanel />
        <TheoryPanel />
        <HintPanel hint={activeHint} />
      </section>

      <section className="flex flex-col gap-2 px-0.5">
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
                className={`rounded-xl border py-2.5 text-xs font-semibold transition-transform duration-150 ${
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
          className="fixed inset-0 z-40 flex items-end justify-center bg-bg/80 p-3 backdrop-blur-md"
          onClick={() => setOverlay('none')}
        >
          <div
            className="flex w-full max-w-md flex-col gap-2.5 rounded-2xl border border-border bg-surface p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-given">Mod ve zorluk</span>
              <button
                type="button"
                onClick={() => setOverlay('none')}
                className="rounded-lg px-2 py-1 text-xs text-muted active:opacity-70"
              >
                Kapat
              </button>
            </div>

            <button
              type="button"
              onClick={() => setLanternNextGame((prev) => !prev)}
              className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-medium transition-transform active:scale-95 ${
                lanternNextGame
                  ? 'border-accent bg-accent/20 text-accent'
                  : 'border-border bg-bg text-given'
              }`}
            >
              <span>Fener Modu (4 kutu aydınlık başlar)</span>
              <span>{lanternNextGame ? 'Açık' : 'Kapalı'}</span>
            </button>

            <button
              type="button"
              onClick={startDailyGame}
              className={`flex items-center justify-between rounded-xl border px-3.5 py-3 text-left transition-transform active:scale-95 ${
                isDaily
                  ? 'border-accent bg-accent/20 text-accent'
                  : 'border-user/40 bg-bg text-given'
              }`}
            >
              <div>
                <div className="text-sm font-semibold">Günlük Meydan Okuma</div>
                <div className="text-[11px] text-muted">
                  Bugünün sabit bulmacası · Seri: {stats.streak.currentStreak}g
                </div>
              </div>
              <span className="text-xs font-semibold text-accent">Oyna</span>
            </button>

            <div className="grid grid-cols-2 gap-2 pt-0.5">
              {(['easy', 'medium', 'hard', 'expert'] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    void startNewGame(d, { lanternMode: lanternNextGame });
                  }}
                  className={`flex flex-col items-start gap-0.5 rounded-xl border px-3.5 py-3 text-left transition-transform active:scale-95 ${
                    !isDaily && d === difficulty
                      ? 'border-accent bg-accent/20 text-accent'
                      : 'border-border bg-bg text-given'
                  }`}
                >
                  <span className="text-sm font-semibold">{DIFFICULTY_META[d].label}</span>
                  <span className="text-[11px] text-muted">{DIFFICULTY_META[d].tag}</span>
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
          aria-label="Tema, istatistik ve oynanış ayarları"
          className="fixed inset-0 z-40 flex items-end justify-center overflow-y-auto bg-bg/80 p-3 backdrop-blur-md"
          onClick={() => setOverlay('none')}
        >
          <div
            className="flex max-h-[88dvh] w-full max-w-md flex-col gap-3 overflow-y-auto rounded-2xl border border-border bg-surface p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-given">Tema, istatistik &amp; ayar</span>
              <button
                type="button"
                onClick={() => setOverlay('none')}
                className="rounded-lg px-2 py-1 text-xs text-muted active:opacity-70"
              >
                Kapat
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {THEME_OPTIONS.map((t) => {
                const active = theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => updatePrefs({ theme: t.id })}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border px-2 py-2.5 text-center transition-transform active:scale-95 ${
                      active
                        ? 'border-accent bg-accent/15 text-given'
                        : 'border-border bg-bg text-muted'
                    }`}
                  >
                    <span
                      className="h-4 w-4 rounded-full border border-border"
                      style={{ backgroundColor: t.swatch }}
                    />
                    <span className="text-[11px] font-semibold leading-tight">{t.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-4 gap-1.5 rounded-xl border border-border bg-bg p-2.5 text-center">
              <div>
                <div className="text-sm font-bold text-given">{stats.completedCount}</div>
                <div className="text-[10px] text-muted">Biten</div>
              </div>
              <div>
                <div className="text-sm font-bold text-user">
                  {stats.bestSeconds !== null ? formatClock(stats.bestSeconds) : '--:--'}
                </div>
                <div className="text-[10px] text-muted">En İyi</div>
              </div>
              <div>
                <div className="text-sm font-bold text-given">
                  {stats.completedCount > 0 ? formatClock(avgSeconds) : '--:--'}
                </div>
                <div className="text-[10px] text-muted">Ortalama</div>
              </div>
              <div>
                <div className="text-sm font-bold text-accent">
                  {stats.streak.currentStreak}g / {stats.streak.shields}k
                </div>
                <div className="text-[10px] text-muted">Seri/Kalkan</div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => updatePrefs({ pureMode: !pureMode })}
              className="flex items-center justify-between rounded-xl border border-border bg-bg px-3.5 py-2.5 text-sm"
            >
              <span>Saf Mod (anlık hata gizli)</span>
              <span className="text-xs font-medium text-accent">
                {pureMode ? 'Açık' : 'Kapalı'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => updatePrefs({ soundEnabled: !soundEnabled })}
              className="flex items-center justify-between rounded-xl border border-border bg-bg px-3.5 py-2.5 text-sm"
            >
              <span>Web Audio notalar</span>
              <span className="text-xs font-medium text-accent">
                {soundEnabled ? 'Açık' : 'Kapalı'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => updatePrefs({ hapticsEnabled: !hapticsEnabled })}
              className="flex items-center justify-between rounded-xl border border-border bg-bg px-3.5 py-2.5 text-sm"
            >
              <span>Titreşim</span>
              <span className="text-xs font-medium text-accent">
                {hapticsEnabled ? 'Açık' : 'Kapalı'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => updatePrefs({ leftHanded: !leftHanded })}
              className="flex items-center justify-between rounded-xl border border-border bg-bg px-3.5 py-2.5 text-sm"
            >
              <span>Solak ayna düzeni</span>
              <span className="text-xs font-medium text-accent">
                {leftHanded ? 'Açık' : 'Kapalı'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => updatePrefs({ showTimer: !showTimer })}
              className="flex items-center justify-between rounded-xl border border-border bg-bg px-3.5 py-2.5 text-sm"
            >
              <span>Süre göstergesi</span>
              <span className="text-xs font-medium text-accent">
                {showTimer ? 'Açık' : 'Kapalı'}
              </span>
            </button>

            <div className="flex flex-col gap-2 rounded-xl border border-border bg-bg p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-given">JSON Yedek</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const json = exportBackup();
                      setBackupText(json);
                      setBackupStatus('Yedek oluşturuldu');
                    }}
                    className="rounded-lg border border-border bg-surface px-2.5 py-1 text-xs text-given active:scale-95"
                  >
                    Dışa aktar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const ok = importBackup(backupText);
                      setBackupStatus(ok ? 'Yedek geri yüklendi' : 'Geçersiz JSON');
                    }}
                    className="rounded-lg border border-accent/40 bg-accent/15 px-2.5 py-1 text-xs font-medium text-accent active:scale-95"
                  >
                    İçe aktar
                  </button>
                </div>
              </div>
              <textarea
                value={backupText}
                onChange={(e) => setBackupText(e.target.value)}
                placeholder="JSON yedeği buraya yapıştır veya dışa aktar..."
                rows={2}
                className="w-full rounded-lg border border-border bg-surface p-2 font-mono text-[11px] text-given focus:outline-none"
              />
              {backupStatus && (
                <span className="text-[11px] text-accent">{backupStatus}</span>
              )}
            </div>
          </div>
        </div>
      )}

      <UpdateBar />
    </main>
  );
}

export default App;