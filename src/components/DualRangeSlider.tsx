'use client';
import { useState, useRef, useCallback, useEffect } from 'react';

interface DualRangeSliderProps {
  min: number;
  max: number;
  step: number;
  lower: number;
  upper: number;
  onLowerChange: (value: number) => void;
  onUpperChange: (value: number) => void;
  label: string;
  unit?: string;
  disabled?: boolean;
}

export default function DualRangeSlider({
  min,
  max,
  step,
  lower,
  upper,
  onLowerChange,
  onUpperChange,
  label,
  unit = '',
  disabled = false,
}: DualRangeSliderProps) {
  const [focusedThumb, setFocusedThumb] = useState<'lower' | 'upper' | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const thumbsRef = useRef<{ lower: HTMLButtonElement | null; upper: HTMLButtonElement | null }>({
    lower: null,
    upper: null,
  });

  // Pixel position to value (snapped to step)
  const posToValue = useCallback((pos: number, trackWidth: number) => {
    const percent = pos / trackWidth;
    const rawValue = min + percent * (max - min);
    return Math.round(rawValue / step) * step;
  }, [min, max, step]);

  const getTrackRect = useCallback(() => {
    return containerRef.current?.getBoundingClientRect() ?? null;
  }, []);

  const lowerPercent = ((lower - min) / (max - min)) * 100;
  const upperPercent = ((upper - min) / (max - min)) * 100;

  // Shared drag logic
  const moveThumb = useCallback(
    (thumb: 'lower' | 'upper', clientX: number) => {
      const rect = getTrackRect();
      if (!rect) return;
      const pos = Math.max(0, Math.min(rect.width, clientX - rect.left));
      const value = posToValue(pos, rect.width);

      if (thumb === 'lower') {
        const newLower = Math.min(value, upper - step);
        onLowerChange(Math.max(min, newLower));
      } else {
        const newUpper = Math.max(value, lower + step);
        onUpperChange(Math.min(max, newUpper));
      }
    },
    [getTrackRect, lower, upper, min, max, step, posToValue, onLowerChange, onUpperChange]
  );

  // Pointer down on thumb
  const onPointerDown = useCallback(
    (thumb: 'lower' | 'upper', e: React.PointerEvent) => {
      if (disabled) return;
      const target = e.currentTarget as HTMLElement;
      target.setPointerCapture(e.pointerId);
      moveThumb(thumb, e.clientX);
    },
    [disabled, moveThumb]
  );

  // Pointer move (on document via capture)
  const onPointerMove = useCallback(
    (e: PointerEvent) => {
      if (!e.target) return;
      // Find which thumb has capture
      if (thumbsRef.current.lower?.hasPointerCapture?.(e.pointerId)) {
        moveThumb('lower', e.clientX);
      } else if (thumbsRef.current.upper?.hasPointerCapture?.(e.pointerId)) {
        moveThumb('upper', e.clientX);
      }
    },
    [moveThumb]
  );

  // Pointer up
  const onPointerUp = useCallback((e: PointerEvent) => {
    (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);
  }, []);

  // Attach document listeners
  useEffect(() => {
    document.addEventListener('pointermove', onPointerMove);
    document.addEventListener('pointerup', onPointerUp);
    document.addEventListener('pointercancel', onPointerUp);
    return () => {
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerup', onPointerUp);
      document.removeEventListener('pointercancel', onPointerUp);
    };
  }, [onPointerMove, onPointerUp]);

  // Keyboard
  const onKeyDown = useCallback(
    (thumb: 'lower' | 'upper', e: React.KeyboardEvent) => {
      if (disabled) return;
      const currentValue = thumb === 'lower' ? lower : upper;
      let newValue = currentValue;
      const change = e.shiftKey ? step * 10 : step;

      switch (e.key) {
        case 'ArrowRight':
        case 'ArrowUp':
          e.preventDefault();
          newValue = Math.min(max, currentValue + change);
          break;
        case 'ArrowLeft':
        case 'ArrowDown':
          e.preventDefault();
          newValue = Math.max(min, currentValue - change);
          break;
        case 'Home':
          e.preventDefault();
          newValue = thumb === 'lower' ? min : lower + step;
          break;
        case 'End':
          e.preventDefault();
          newValue = thumb === 'upper' ? max : upper - step;
          break;
        default:
          return;
      }

      if (thumb === 'lower') {
        onLowerChange(Math.min(newValue, upper - step));
      } else {
        onUpperChange(Math.max(newValue, lower + step));
      }
    },
    [disabled, lower, upper, min, max, step, onLowerChange, onUpperChange]
  );

  // Track click
  const onTrackClick = useCallback(
    (e: React.MouseEvent) => {
      if (disabled) return;
      const rect = getTrackRect();
      if (!rect) return;
      const pos = e.clientX - rect.left;
      const value = posToValue(pos, rect.width);
      const lowerDist = Math.abs(value - lower);
      const upperDist = Math.abs(value - upper);

      if (lowerDist <= upperDist) {
        onLowerChange(Math.min(value, upper - step));
      } else {
        onUpperChange(Math.max(value, lower + step));
      }
    },
    [disabled, getTrackRect, lower, upper, step, posToValue, onLowerChange, onUpperChange]
  );

  return (
    <div className="dual-range-slider">
      <div className="flex items-center justify-between mb-2">
        <label className="text-sm font-medium text-gray-700">{label}</label>
        <span className="text-xs text-gray-500 font-mono">
          Min: {unit}{lower.toLocaleString()} · Max: {unit}{upper.toLocaleString()}
        </span>
      </div>

      <div
        ref={containerRef}
        className="relative h-6"
        role="application"
        aria-label={label}
        onClick={onTrackClick}
      >
        {/* Track */}
        <div
          className="absolute top-1/2 -translate-y-1/2 left-0 right-0 h-1.5 bg-gray-200 rounded-full"
          aria-hidden="true"
        />

        {/* Active range fill */}
        <div
          className="absolute top-1/2 -translate-y-1/2 h-1.5 bg-blue-500 rounded-full pointer-events-none"
          style={{ left: `${lowerPercent}%`, right: `${100 - upperPercent}%` }}
          aria-hidden="true"
        />

        {/* Min/Max labels */}
        <div className="absolute bottom-full left-0 right-0 flex justify-between px-1 mb-1 text-[10px] text-gray-500">
          <span>{unit}{min.toLocaleString()}</span>
          <span>{unit}{max.toLocaleString()}</span>
        </div>

        {/* Lower thumb */}
        <button
          ref={(el) => (thumbsRef.current.lower = el)}
          type="button"
          role="slider"
          tabIndex={disabled ? -1 : 0}
          aria-label={`${label}, minimum`}
          aria-valuemin={min}
          aria-valuemax={upper - step}
          aria-valuenow={lower}
          aria-valuetext={`${unit}${lower.toLocaleString()}`}
          aria-orientation="horizontal"
          className={`absolute top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-white border-2 border-blue-600 shadow-md
            focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2
            transition-transform duration-100 z-10
            ${focusedThumb === 'lower' ? 'scale-125 z-20' : ''}
            ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-grab active:cursor-grabbing'}`}
          style={{ left: `calc(${lowerPercent}% - 10px)` }}
          onPointerDown={(e) => onPointerDown('lower', e)}
          onKeyDown={(e) => onKeyDown('lower', e)}
          onFocus={() => setFocusedThumb('lower')}
          onBlur={() => setFocusedThumb(null)}
          disabled={disabled}
        />

        {/* Upper thumb */}
        <button
          ref={(el) => (thumbsRef.current.upper = el)}
          type="button"
          role="slider"
          tabIndex={disabled ? -1 : 0}
          aria-label={`${label}, maximum`}
          aria-valuemin={lower + step}
          aria-valuemax={max}
          aria-valuenow={upper}
          aria-valuetext={`${unit}${upper.toLocaleString()}`}
          aria-orientation="horizontal"
          className={`absolute top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-white border-2 border-green-600 shadow-md
            focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2
            transition-transform duration-100 z-10
            ${focusedThumb === 'upper' ? 'scale-125 z-20' : ''}
            ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-grab active:cursor-grabbing'}`}
          style={{ left: `calc(${upperPercent}% - 10px)` }}
          onPointerDown={(e) => onPointerDown('upper', e)}
          onKeyDown={(e) => onKeyDown('upper', e)}
          onFocus={() => setFocusedThumb('upper')}
          onBlur={() => setFocusedThumb(null)}
          disabled={disabled}
        />
      </div>
    </div>
  );
}