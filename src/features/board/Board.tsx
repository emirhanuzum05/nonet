import { memo, useCallback, useRef, useState, type PointerEvent, type KeyboardEvent } from 'react';
import { getCellAtPointer, stepCellByKey, useGameStore } from '../../game/store';

interface BoardCellProps {
  readonly index: number;
}

const BoardCell = memo(function BoardCell({ index }: BoardCellProps) {
  const [pressed, setPressed] = useState(false);

  const isGiven = useGameStore((s) => (s.initialPuzzle[index] ?? 0) !== 0);
  const value = useGameStore((s) => s.grid[index] ?? 0);
  const noteMask = useGameStore((s) => s.notes[index] ?? 0);
  const isSelected = useGameStore((s) => s.selectedCell === index);
  const selectedValue = useGameStore((s) =>
    s.selectedCell !== null ? (s.grid[s.selectedCell] ?? 0) : 0,
  );
  const selectedCell = useGameStore((s) => s.selectedCell);

  const row = Math.floor(index / 9);
  const col = index % 9;
  const box = Math.floor(row / 3) * 3 + Math.floor(col / 3);

  const isSameDigit = !isSelected && value !== 0 && selectedValue === value;
  const isPeer =
    !isSelected &&
    !isSameDigit &&
    selectedCell !== null &&
    (Math.floor(selectedCell / 9) === row ||
      selectedCell % 9 === col ||
      Math.floor(Math.floor(selectedCell / 9) / 3) * 3 +
        Math.floor((selectedCell % 9) / 3) ===
        box);

  const borderClasses = [
    col % 3 === 0 ? 'border-l-2 border-l-given/50' : 'border-l border-l-border',
    row % 3 === 0 ? 'border-t-2 border-t-given/50' : 'border-t border-t-border',
    col === 8 ? 'border-r-2 border-r-given/50' : '',
    row === 8 ? 'border-b-2 border-b-given/50' : '',
  ].join(' ');

  const bgClass = isSelected
    ? 'bg-accent/25'
    : isSameDigit
      ? 'bg-user/20'
      : isPeer
        ? 'bg-surface'
        : 'bg-bg';

  const label =
    value !== 0
      ? `Satır ${row + 1}, Sütun ${col + 1}, değer ${value}${isGiven ? ', sabit' : ''}`
      : `Satır ${row + 1}, Sütun ${col + 1}, boş`;

  return (
    <div
      role="gridcell"
      aria-label={label}
      aria-selected={isSelected}
      data-cell={index}
      onPointerDown={() => setPressed(true)}
      onPointerUp={() => setPressed(false)}
      onPointerCancel={() => setPressed(false)}
      onPointerLeave={() => setPressed(false)}
      className={`relative flex aspect-square items-center justify-center transition-transform duration-150 ${borderClasses} ${bgClass} ${
        pressed ? 'scale-95' : 'scale-100'
      }`}
    >
      {value !== 0 ? (
        <span
          className={
            isGiven
              ? 'text-lg font-bold leading-none text-given sm:text-xl'
              : 'text-lg font-medium leading-none text-user sm:text-xl'
          }
        >
          {value}
        </span>
      ) : noteMask !== 0 ? (
        <div className="grid h-full w-full grid-cols-3 grid-rows-3 place-items-center p-0.5">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => {
            const active = ((noteMask >> d) & 1) === 1;
            return (
              <span
                key={d}
                className={`text-[9px] leading-none ${
                  active ? 'font-medium text-muted' : 'text-transparent'
                }`}
              >
                {d}
              </span>
            );
          })}
        </div>
      ) : null}
    </div>
  );
});

export function Board() {
  const boardRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const startCellRef = useRef<number | null>(null);
  const draggedRef = useRef<boolean>(false);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef<boolean>(false);

  const selectCell = useGameStore((s) => s.selectCell);
  const inputDigit = useGameStore((s) => s.inputDigit);
  const setLockedDigit = useGameStore((s) => s.setLockedDigit);

  const clearLongPress = useCallback(() => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  }, []);

  const handlePointerDown = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      const el = boardRef.current;
      if (!el) return;
      const cell = getCellAtPointer(el.getBoundingClientRect(), e.clientX, e.clientY);
      if (cell === null) return;

      pointerIdRef.current = e.pointerId;
      startCellRef.current = cell;
      draggedRef.current = false;
      longPressTriggeredRef.current = false;
      clearLongPress();

      const { lockedDigit } = useGameStore.getState();
      if (lockedDigit === null) {
        selectCell(cell);
      } else {
        longPressTimerRef.current = window.setTimeout(() => {
          longPressTriggeredRef.current = true;
          selectCell(cell);
          inputDigit(lockedDigit, { forceNote: true, targetCell: cell });
        }, 350);
      }
    },
    [clearLongPress, inputDigit, selectCell],
  );

  const handlePointerMove = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (pointerIdRef.current !== e.pointerId) return;
      const el = boardRef.current;
      if (!el) return;
      const cell = getCellAtPointer(el.getBoundingClientRect(), e.clientX, e.clientY);
      if (cell === null) return;

      if (startCellRef.current !== null && cell !== startCellRef.current) {
        draggedRef.current = true;
        clearLongPress();
      }

      const { lockedDigit } = useGameStore.getState();
      if (lockedDigit === null) {
        selectCell(cell);
      }
    },
    [clearLongPress, selectCell],
  );

  const handlePointerUp = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (pointerIdRef.current !== e.pointerId) return;
      clearLongPress();

      const el = boardRef.current;
      const cell = el
        ? getCellAtPointer(el.getBoundingClientRect(), e.clientX, e.clientY)
        : startCellRef.current;

      const { lockedDigit } = useGameStore.getState();
      if (
        lockedDigit !== null &&
        cell !== null &&
        !draggedRef.current &&
        !longPressTriggeredRef.current
      ) {
        selectCell(cell);
        inputDigit(lockedDigit, { forceNote: false, targetCell: cell });
      }

      pointerIdRef.current = null;
      startCellRef.current = null;
      draggedRef.current = false;
      longPressTriggeredRef.current = false;
    },
    [clearLongPress, inputDigit, selectCell],
  );

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      const state = useGameStore.getState();
      if (
        e.key === 'ArrowUp' ||
        e.key === 'ArrowDown' ||
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight'
      ) {
        e.preventDefault();
        const next = stepCellByKey(state.selectedCell, e.key);
        selectCell(next);
        return;
      }

      if (e.key >= '1' && e.key <= '9') {
        e.preventDefault();
        inputDigit(Number(e.key));
        return;
      }

      if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        e.preventDefault();
        state.clearCell();
      }
    },
    [inputDigit, selectCell],
  );

  return (
    <div
      ref={boardRef}
      role="grid"
      aria-label="Sudoku tahtası"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => {
        clearLongPress();
        pointerIdRef.current = null;
        setLockedDigit(useGameStore.getState().lockedDigit);
      }}
      style={{
        width: 'min(100vw - 16px, 55dvh)',
        height: 'min(100vw - 16px, 55dvh)',
        touchAction: 'none',
      }}
      className="mx-auto grid grid-cols-9 grid-rows-9 overflow-hidden rounded-xl border border-border bg-bg focus:outline-none focus:ring-2 focus:ring-accent"
    >
      {Array.from({ length: 81 }, (_, idx) => (
        <BoardCell key={idx} index={idx} />
      ))}
    </div>
  );
}