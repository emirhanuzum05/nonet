import { useCallback, useRef, useState } from 'react';
import { countRemainingDigits } from '../../game/selectors';
import { useGameStore } from '../../game/store';

const ROW_ONE = [1, 2, 3, 4, 5] as const;
const ROW_TWO = [6, 7, 8, 9] as const;

function RemainingRing({ remaining }: { readonly remaining: number }) {
  const clamped = Math.max(0, Math.min(9, remaining));
  const cx = 12;
  const cy = 12;
  const r = 10;

  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="h-3.5 w-3.5 shrink-0"
    >
      {Array.from({ length: 9 }, (_, i) => {
        const startDeg = i * 40 - 90;
        const endDeg = startDeg + 34;
        const startRad = (startDeg * Math.PI) / 180;
        const endRad = (endDeg * Math.PI) / 180;
        const x1 = cx + r * Math.cos(startRad);
        const y1 = cy + r * Math.sin(startRad);
        const x2 = cx + r * Math.cos(endRad);
        const y2 = cy + r * Math.sin(endRad);
        const active = i < clamped;

        return (
          <path
            key={i}
            d={`M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`}
            fill="none"
            stroke="currentColor"
            strokeWidth={2.4}
            strokeLinecap="round"
            opacity={active ? 0.9 : 0.16}
          />
        );
      })}
    </svg>
  );
}

export function NumberPad() {
  const [pressedKey, setPressedKey] = useState<string | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const lockedByLongPressRef = useRef<boolean>(false);

  const remainingList = useGameStore((s) => countRemainingDigits(s.grid));
  const lockedDigit = useGameStore((s) => s.lockedDigit);
  const inputDigit = useGameStore((s) => s.inputDigit);
  const clearCell = useGameStore((s) => s.clearCell);
  const setLockedDigit = useGameStore((s) => s.setLockedDigit);

  const clearTimer = useCallback(() => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  }, []);

  const handleDigitPointerDown = useCallback(
    (digit: number) => {
      setPressedKey(`d-${digit}`);
      lockedByLongPressRef.current = false;
      clearTimer();

      longPressTimerRef.current = window.setTimeout(() => {
        lockedByLongPressRef.current = true;
        setLockedDigit(digit);
      }, 350);
    },
    [clearTimer, setLockedDigit],
  );

  const handleDigitPointerUp = useCallback(
    (digit: number) => {
      setPressedKey((cur) => (cur === `d-${digit}` ? null : cur));
      clearTimer();

      if (lockedByLongPressRef.current) {
        lockedByLongPressRef.current = false;
        return;
      }

      const currentLock = useGameStore.getState().lockedDigit;
      if (currentLock === digit) {
        setLockedDigit(null);
        return;
      }

      inputDigit(digit);
    },
    [clearTimer, inputDigit, setLockedDigit],
  );

  const handleDigitPointerCancel = useCallback(
    (digit: number) => {
      setPressedKey((cur) => (cur === `d-${digit}` ? null : cur));
      clearTimer();
      lockedByLongPressRef.current = false;
    },
    [clearTimer],
  );

  return (
    <div
      role="group"
      aria-label="Rakam klavyesi"
      className="mx-auto flex w-full max-w-md flex-col gap-2"
    >
      <div className="grid grid-cols-5 gap-2">
        {ROW_ONE.map((digit) => {
          const isLocked = lockedDigit === digit;
          const isPressed = pressedKey === `d-${digit}`;
          const rem = remainingList[digit] ?? 0;

          return (
            <button
              key={digit}
              type="button"
              aria-label={`Rakam ${digit}${isLocked ? ', kilitli' : ''}`}
              aria-pressed={isLocked}
              onPointerDown={() => handleDigitPointerDown(digit)}
              onPointerUp={() => handleDigitPointerUp(digit)}
              onPointerCancel={() => handleDigitPointerCancel(digit)}
              onPointerLeave={() => handleDigitPointerCancel(digit)}
              style={{ minHeight: '56px' }}
              className={`flex items-center justify-center gap-1.5 rounded-xl border transition-transform duration-150 ${
                isLocked
                  ? 'border-accent bg-accent/25 text-accent'
                  : 'border-border bg-surface text-given'
              } ${isPressed ? 'scale-95' : 'scale-100'}`}
            >
              <span className="text-lg font-semibold leading-none">{digit}</span>
              <RemainingRing remaining={rem} />
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-5 gap-2">
        {ROW_TWO.map((digit) => {
          const isLocked = lockedDigit === digit;
          const isPressed = pressedKey === `d-${digit}`;
          const rem = remainingList[digit] ?? 0;

          return (
            <button
              key={digit}
              type="button"
              aria-label={`Rakam ${digit}${isLocked ? ', kilitli' : ''}`}
              aria-pressed={isLocked}
              onPointerDown={() => handleDigitPointerDown(digit)}
              onPointerUp={() => handleDigitPointerUp(digit)}
              onPointerCancel={() => handleDigitPointerCancel(digit)}
              onPointerLeave={() => handleDigitPointerCancel(digit)}
              style={{ minHeight: '56px' }}
              className={`flex items-center justify-center gap-1.5 rounded-xl border transition-transform duration-150 ${
                isLocked
                  ? 'border-accent bg-accent/25 text-accent'
                  : 'border-border bg-surface text-given'
              } ${isPressed ? 'scale-95' : 'scale-100'}`}
            >
              <span className="text-lg font-semibold leading-none">{digit}</span>
              <RemainingRing remaining={rem} />
            </button>
          );
        })}

        <button
          type="button"
          aria-label="Sil"
          onPointerDown={() => setPressedKey('clear')}
          onPointerUp={() => {
            setPressedKey((cur) => (cur === 'clear' ? null : cur));
            clearCell();
          }}
          onPointerCancel={() => setPressedKey((cur) => (cur === 'clear' ? null : cur))}
          onPointerLeave={() => setPressedKey((cur) => (cur === 'clear' ? null : cur))}
          style={{ minHeight: '56px' }}
          className={`flex items-center justify-center rounded-xl border border-border bg-surface text-sm font-medium text-muted transition-transform duration-150 ${
            pressedKey === 'clear' ? 'scale-95' : 'scale-100'
          }`}
        >
          Sil
        </button>
      </div>
    </div>
  );
}