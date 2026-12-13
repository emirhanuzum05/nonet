import { useGameStore, type ActiveHintState } from '../../game/store';
import type { TechniqueId } from '../../engine';

const TECHNIQUE_ONE_LINER: Record<TechniqueId, string> = {
  nakedSingle: 'Bu hücre için mantıksal olarak yalnızca tek bir rakam mümkün.',
  hiddenSingle: 'Bu rakam ilgili satır, sütun veya 3x3 kutuda yalnız bu hücreye gelebilir.',
  pointing: 'Kutudaki ortak adaylar aynı hizada; hizanın kutu dışındaki adayları elenebilir.',
  boxLine: 'Hizadaki ortak adaylar tek bir 3x3 kutuda; kutudaki diğer adaylar elenebilir.',
  nakedPair: 'Birimdeki iki hücre aynı iki adaya kilitli; diğer hücrelerden bu ikili elenir.',
  hiddenPair: 'Birimdeki iki rakam yalnız iki hücrede yer alabilir; o hücrelerin diğer notları elenir.',
  nakedTriple: 'Birimdeki üç hücre üç adayı paylaşıyor; birimdeki diğer adaylar elenebilir.',
  xWing: 'İki satır veya sütundaki simetrik ikişer aday kesişen hatlardan elenebilir.',
};

interface HintPanelProps {
  readonly hint: ActiveHintState;
}

export function HintPanel({ hint }: HintPanelProps) {
  const advanceHintTier = useGameStore((s) => s.advanceHintTier);
  const applyHint = useGameStore((s) => s.applyHint);
  const clearHint = useGameStore((s) => s.clearHint);

  if (!hint) return null;

  if (hint.kind === 'error') {
    return (
      <div
        role="region"
        aria-label="İpucu uyarısı"
        className="mx-auto flex w-full max-w-md flex-col gap-2 rounded-2xl border border-accent/50 bg-surface p-3"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-accent">Önce çelişkiyi çöz</span>
          <button
            type="button"
            onClick={clearHint}
            className="text-xs text-muted active:opacity-70"
          >
            Kapat
          </button>
        </div>
        <p className="text-xs leading-relaxed text-given">
          İşaretlenen hücrelerde yerleştirilen rakam çözümden farklı; önce onu düzelt.
        </p>
      </div>
    );
  }

  return (
    <div
      role="region"
      aria-label="Öğreten ipucu"
      className="mx-auto flex w-full max-w-md flex-col gap-2.5 rounded-2xl border border-accent/45 bg-surface p-3"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-accent">
          Öğreten İpucu · Kademe {hint.tier}/3
        </span>
        <button
          type="button"
          onClick={clearHint}
          className="text-xs text-muted active:opacity-70"
        >
          Kapat
        </button>
      </div>

      {hint.tier === 1 && (
        <p className="text-xs leading-relaxed text-given">
          Aydınlatılan bölgeye odaklan; sıradaki mantıksal adım burada.
        </p>
      )}

      {hint.tier >= 2 && (
        <p className="text-xs leading-relaxed text-given">
          {TECHNIQUE_ONE_LINER[hint.technique]}
        </p>
      )}

      {hint.tier >= 3 && (
        <p className="text-[11px] text-muted">
          Kanıt hücreleri vurgulandı. Hazırsan adımı uygulayabilirsin.
        </p>
      )}

      <div className="flex items-center justify-end gap-2">
        {hint.tier < 3 && (
          <button
            type="button"
            onClick={advanceHintTier}
            className="rounded-xl border border-border bg-bg px-3 py-1.5 text-xs font-medium text-given active:scale-95"
          >
            Sonraki kademe
          </button>
        )}
        <button
          type="button"
          onClick={applyHint}
          className="rounded-xl bg-accent px-3.5 py-1.5 text-xs font-semibold text-bg active:scale-95"
        >
          Uygula
        </button>
      </div>
    </div>
  );
}