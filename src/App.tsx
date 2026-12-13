import { UpdateBar } from './pwa/UpdateBar';
import { useInstallPrompt } from './pwa/install';
import { APP_NAME, APP_VERSION } from './shared/config';

export function App() {
  const { canInstall, promptInstall, dismiss } = useInstallPrompt();

  return (
    <main className="mx-auto flex h-full max-w-md flex-col justify-between px-4 py-6">
      <header className="flex items-center justify-between border-b border-border pb-3">
        <span className="text-base font-semibold tracking-[0.22em] text-given">
          {APP_NAME}
        </span>
        <span className="text-xs text-muted">v{APP_VERSION}</span>
      </header>

      <section className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
        <h1 className="text-2xl font-medium tracking-tight text-given">
          Sessizce çöz, sonunda dinle.
        </h1>
        <p className="max-w-xs text-sm text-muted">
          Faz 0 iskeleti hazır. Çevrimdışı PWA ve canlı güncelleme altyapısı aktif.
        </p>
      </section>

      <footer className="flex flex-col gap-3">
        {canInstall && (
          <div className="flex items-center justify-between rounded-xl border border-border bg-surface px-3.5 py-2.5">
            <span className="text-xs text-muted">
              Uygulama gibi kullanmak için ekle
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={dismiss}
                className="text-xs text-muted active:opacity-70"
              >
                Kapat
              </button>
              <button
                type="button"
                onClick={() => {
                  void promptInstall();
                }}
                className="rounded-lg border border-user/40 px-2.5 py-1 text-xs font-medium text-user active:scale-95"
              >
                Ana ekrana ekle
              </button>
            </div>
          </div>
        )}
      </footer>

      <UpdateBar />
    </main>
  );
}

export default App;