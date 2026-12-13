import { memo, useCallback, useRef, useState, type PointerEvent, type KeyboardEvent } from 'react';
import { getCellAtPointer, stepCellByKey, useGameStore } from '../../game/store';
import { deriveStitchBoard, evaluateTheoryConflicts } from '../../game/goldenStitch';
import { isCellLit } from '../../game/modes/lantern';

interface BoardCellProps {
  readonly index: number;
}

const BoardCell = memo(function BoardCell({ index }: BoardCellProps) {
  const [pressed, setPressed] = useState(false);

  const isGiven = useGameStore((s) => (s.initialPuzzle[index] ?? 0) !== 0);
  const value = useGameStore((s) => s.grid[index] ?? 0);
  const theoryVal = useGameStore((s) => s.theoryGrid[index] ?? 0);
  const theoryMode = useGameStore((s) => s.theoryMode);
  const noteMask = useGameStore((s) => s.notes[index] ?? 0);
  const isSelected = useGameStore((s) => s.selectedCell === index);
  const isFinaleActive = useGameStore((s) => s.finaleActiveCell === index);
  const isDarkLantern = useGameStore((s) =>
    s.lantern.enabled ? !isCellLit(s.lantern.litBoxes, index) : false,
  );
  const selectedValue = useGameStore((s) =>
    s.selectedCell !== null ? (s.grid[s.selectedCell] ?? 0) : 0,
  );
  const selectedCell = useGameStore((s) => s.selectedCell);
  const isPopping = useGameStore((s) => s.poppedCell === index);
  const popSeq = useGameStore((s) => s.popSeq);
  const waveDelay = useGameStore((s) => s.waveDelays[index]);
  const waveSeq = useGameStore((s) => s.waveSeq);
  const isNineGlow = useGameStore((s) => s.nineGlowCells.includes(index));
  const nineGlowSeq = useGameStore((s) => s.nineGlowSeq);

  const stitchState = useGameStore((s) => {
    const summary = deriveStitchBoard(
      s.initialPuzzle,
      s.solution,
      s.grid,
      s.history,
      s.pureMode,
      s.isSolved,
    );
    return summary.states[index] ?? 'none';
  });

  const isTheoryConflict = useGameStore((s) => {
    if (!s.theoryMode) return false;
    const rep = evaluateTheoryConflicts(s.grid, s.theoryGrid);
    return rep.conflictingCells.includes(index);
  });

  const hintHighlight = useGameStore((s) => {
    if (!s.activeHint) return 'none';
    if (s.activeHint.kind === 'error') {
      return s.activeHint.conflictCells.includes(index) ? 'evidence' : 'none';
    }
    if (s.activeHint.evidenceCells.includes(index)) return 'evidence';
    if (s.activeHint.tier >= 1 && s.activeHint.regionCells.includes(index)) return 'region';
    return 'none';
  });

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
    col % 3 === 0 ? 'border-l-2 border-l-given/55' : 'border-l border-l-border',
    row % 3 === 0 ? 'border-t-2 border-t-given/55' : 'border-t border-t-border',
    col === 8 ? 'border-r-2 border-r-given/55' : '',
    row === 8 ? 'border-b-2 border-b-given/55' : '',
  ].join(' ');

  const bgClass = isDarkLantern
    ? 'bg-surface/90'
    : isFinaleActive
      ? 'bg-accent/35'
      : isTheoryConflict
        ? 'bg-accent/30'
        : hintHighlight === 'evidence'
          ? 'bg-accent/25'
          : hintHighlight === 'region'
            ? 'bg-user/15'
            : isSelected
              ? 'bg-accent/25'
              : isSameDigit
                ? 'bg-user/20'
                : isPeer
                  ? 'bg-surface'
                  : 'bg-bg';

  const animClass = isFinaleActive
    ? 'anim-cell-pop'
    : isNineGlow
      ? 'anim-nine-glow'
      : waveDelay !== undefined
        ? 'anim-wave-pulse'
        : isPopping
          ? 'anim-cell-pop'
          : '';

  const animKey = `${isFinaleActive ? `f-${index}` : ''}-${isNineGlow ? `n${nineGlowSeq}` : ''}-${
    waveDelay !== undefined ? `w${waveSeq}` : ''
  }-${isPopping ? `p${popSeq}` : ''}`;

  const delayStyle =
    waveDelay !== undefined ? { animationDelay: `${waveDelay}ms` } : undefined;

  const displayedDigit = isDarkLantern ? 0 : value !== 0 ? value : theoryMode ? theoryVal : 0;
  const isGhostTheory = !isDarkLantern && value === 0 && theoryMode && theoryVal !== 0;

  const label = isDarkLantern
    ? `Satır ${row + 1}, Sütun ${col + 1}, karanlık`
    : displayedDigit !== 0
      ? `Satır ${row + 1}, Sütun ${col + 1}, değer ${displayedDigit}${
          isGiven ? ', sabit' : isGhostTheory ? ', teori' : ''
        }`
      : `Satır ${row + 1}, Sütun ${col + 1}, boş`;

  return (
    <div
      role="gridcell"
      aria-label={label}
      aria-selected={isSelected}
      data-cell={index}
      onPointerDown={() => {
        if (!isDarkLantern) setPressed(true);
      }}
      onPointerUp={() => setPressed(false)}
      onPointerCancel={() => setPressed(false)}
      onPointerLeave={() => setPressed(false)}
      className={`relative flex aspect-square items-center justify-center transition-transform duration-150 ${borderClasses} ${bgClass} ${
        pressed ? 'scale-95' : 'scale-100'
      }`}
    >
      {isDarkLantern ? (
        <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-muted/25" />
      ) : null}

      {!isDarkLantern && stitchState === 'cracked' && (
        <svg
          viewBox="0 0 36 36"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full text-accent/80"
        >
          <path
            d="M6 5 L14 13 L11 19 L21 26 L18 32"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      )}

      {!isDarkLantern && stitchState === 'stitched' && (
        <svg
          viewBox="0 0 36 36"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full text-accent"
        >
          <path
            d="M4 30 Q18 25 32 30"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeDasharray="3 2"
            strokeLinecap="round"
          />
        </svg>
      )}

      {displayedDigit !== 0 ? (
        <span
          key={animKey}
          style={{
            ...delayStyle,
            fontFamily: isGiven ? 'var(--nonet-font-display)' : 'var(--nonet-font-user)',
          }}
          className={`leading-none ${animClass} ${
            isGiven
              ? 'text-lg font-bold text-given sm:text-xl'
              : isGhostTheory
                ? 'text-lg font-medium italic text-user/55 sm:text-xl'
                : 'text-lg font-semibold text-user sm:text-xl'
          }`}
        >
          {displayedDigit}
        </span>
      ) : !isDarkLantern && noteMask !== 0 ? (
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
      const { lantern } = useGameStore.getState();
      if (lantern.enabled && !isCellLit(lantern.litBoxes, cell)) return;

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
      const { lantern, lockedDigit } = useGameStore.getState();
      if (lantern.enabled && !isCellLit(lantern.litBoxes, cell)) return;

      if (startCellRef.current !== null && cell !== startCellRef.current) {
        draggedRef.current = true;
        clearLongPress();
      }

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

      const { lockedDigit, lantern } = useGameStore.getState();
      const allowed = cell !== null && (!lantern.enabled || isCellLit(lantern.litBoxes, cell));
      if (
        lockedDigit !== null &&
        allowed &&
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
    <div className="relative mx-auto flex items-center justify-center">
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 h-full w-full"
        style={{ opacity: 'var(--nonet-texture-opacity)' }}
      >
        <filter id="nonet-paper-grain">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch" />
        </filter>
        <rect width="100%" height="100%" filter="url(#nonet-paper-grain)" />
      </svg>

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
        className="grid grid-cols-9 grid-rows-9 overflow-hidden rounded-2xl border border-border bg-bg shadow-lg focus:outline-none focus:ring-2 focus:ring-accent"
      >
        {Array.from({ length: 81 }, (_, idx) => (
          <BoardCell key={idx} index={idx} />
        ))}
      </div>
    </div>
  );
}