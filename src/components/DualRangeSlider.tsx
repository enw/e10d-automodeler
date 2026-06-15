'use client';

import { useState, useRef, useCallback, useEffect, useMemo } from 'react';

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
  
  // Refs for DOM elements
  const trackRef = useRef<HTMLDivElement>(null);
  const lowerThumbRef = useRef<HTMLButtonElement>(null);
  const upperThumbRef = useRef<HTMLButtonElement>(null);
  
  // Track which thumb is actively dragging and its pointerId
  const dragStateRef = useRef<{ thumb: 'lower' | 'upper'; pointerId: number } | null>(null);

  // Value to percent conversion
  const valueToPercent = useCallback((value: number) => {
    return ((value - min) / (max - min)) * 100;
  }, [min, max]);

  // Percent to value conversion (snapped to step)
  const percentToValue = useCallback((percent: number) => {
    const rawValue = min + (percent / 100) * (max - min);
    return Math.round(rawValue / step) * step;
  }, [min, max, step]);

  // ClientX to value conversion
  const clientXToValue = useCallback((clientX: number) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect) return lower; // fallback
    const percent = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    return percentToValue(percent);
  }, [percentToValue, lower]);

  // Update thumb position with constraints
  const updateThumb = useCallback(
    (thumb: 'lower' | 'upper', value: number) => {
      if (thumb === 'lower') {
        const constrained = Math.min(Math.max(min, value), upper - step);
        onLowerChange(constrained);
      } else {
        const constrained = Math.min(Math.max(max, value), lower + step);
        onUpperChange(constrained);
      }
    },
    [min, max, step, lower, upper, onLowerChange, onUpperChange]
  );

  // Pointer down - capture pointer on the thumb
  const onPointerDown = useCallback(
    (thumb: 'lower' | 'upper', e: React.PointerEvent<HTMLButtonElement>) => {
      if (disabled) return;
      
      const target = e.currentTarget;
      const pointerId = e.pointerId;
      
      // Set pointer capture on this thumb element
      target.setPointerCapture(pointerId);
      
      // Record which thumb is dragging and with which pointerId
      dragStateRef.current = { thumb, pointerId };
      
      // Initial position update
      updateThumb(thumb, clientXToValue(e.clientX));
      
      // Prevent text selection during drag
      e.preventDefault();
    },
    [disabled, clientXToValue, updateThumb]
  );

  // Pointer move - on document, filter by pointerId
  const onPointerMove = useCallback(
    (e: PointerEvent) => {
      const dragState = dragStateRef.current;
      if (!dragState) return;
      
      // Only respond to the pointer that initiated the drag
      if (e.pointerId !== dragState.pointerId) return;
      
      updateThumb(dragState.thumb, clientXToValue(e.clientX));
    },
    [clientXToValue, updateThumb]
  );

  // Pointer up/cancel - release capture
  const onPointerUp = useCallback((e: PointerEvent) => {
    const dragState = dragStateRef.current;
    if (!dragState) return;
    
    // Only release if this is the pointer that initiated the drag
    if (e.pointerId !== dragState.pointerId) return;
    
    const thumbEl = dragState.thumb === 'lower' ? lowerThumbRef.current : upperThumbRef.current;
    thumbEl?.releasePointerCapture(e.pointerId);
    
    dragStateRef.current = null;
  }, []);

  // Attach document-level pointer listeners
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

  // Keyboard support
  const onKeyDown = useCallback(
    (thumb: 'lower' | 'upper', e: React.KeyboardEvent<HTMLButtonElement>) => {
      if (disabled) return;
      
      const currentValue = thumb === 'lower' ? lower : upper;
      const change = e.shiftKey ? step * 10 : step;
      let newValue = currentValue;
      let handled = false;
      
      switch (e.key) {
        case 'ArrowRight':
        case 'ArrowUp':
          e.preventDefault();
          newValue = Math.min(max, currentValue + change);
          handled = true;
          break;
        case 'ArrowLeft':
        case 'ArrowDown':
          e.preventDefault();
          newValue = Math.max(min, currentValue - change);
          handled = true;
          break;
        case 'PageUp':
          e.preventDefault();
          newValue = Math.min(max, currentValue + step * 10);
          handled = true;
          break;
        case 'PageDown':
          e.preventDefault();
          newValue = Math.max(min, currentValue - step * 10);
          handled = true;
          break;
        case 'Home':
          e.preventDefault();
          newValue = thumb === 'lower' ? min : lower + step;
          handled = true;
          break;
        case 'End':
          e.preventDefault();
          newValue = thumb === 'upper' ? max : upper - step;
          handled = true;
          break;
        default:
          return;
      }
      
      if (handled) {
        updateThumb(thumb, newValue);
      }
    },
    [disabled, lower, upper, min, max, step, updateThumb]
  );

  // Track click - move nearest thumb
  const onTrackClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (disabled) return;
      // Don't handle clicks on thumbs (they have their own handlers)
      if (e.target !== e.currentTarget) return;
      
      const value = clientXToValue(e.clientX);
      const lowerDist = Math.abs(value - lower);
      const upperDist = Math.abs(value - upper);
      
      if (lowerDist <= upperDist) {
        updateThumb('lower', value);
      } else {
        updateThumb('upper', value);
      }
    },
    [disabled, clientXToValue, lower, upper, updateThumb]
  );

  // Computed percentages for rendering
  const lowerPercent = useMemo(() => valueToPercent(lower), [valueToPercent, lower]);
  const upperPercent = useMemo(() => valueToPercent(upper), [valueToPercent, upper]);

  // ARIA value text formatter
  const formatValueText = useCallback(
    (value: number) => `${unit}${value.toLocaleString()}`,
    [unit]
  );

  return (
    <div className="dual-range-slider">
      <div className="flex items-center justify-between mb-2">
        <label className="text-sm font-medium text-gray-700">{label}</label>
        <span className="text-xs text-gray-500 font-mono">
          Min: {formatValueText(lower)} · Max: {formatValueText(upper)}
        </span>
      </div>

      <div
        ref={trackRef}
        className="relative h-6 touch-none"
        role="application"
        aria-label={label}
        onClick={onTrackClick}
        style={{ touchAction: 'none' }}
      >
        {/* Track background */}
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
          <span>{formatValueText(min)}</span>
          <span>{formatValueText(max)}</span>
        </div>

        {/* Lower thumb */}
        <button
          ref={lowerThumbRef}
          type="button"
          role="slider"
          tabIndex={disabled ? -1 : 0}
          aria-label={`${label}, minimum`}
          aria-valuemin={min}
          aria-valuemax={upper - step}
          aria-valuenow={lower}
          aria-valuetext={formatValueText(lower)}
          aria-orientation="horizontal"
          className={`
            absolute top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-white border-2 border-blue-600 shadow-md
            focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2
            transition-transform duration-100 z-10
            ${focusedThumb === 'lower' ? 'scale-125 z-20' : ''}
            ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-grab active:cursor-grabbing'}
          `}
          style={{ left: `calc(${lowerPercent}% - 10px)` }}
          onPointerDown={(e) => onPointerDown('lower', e)}
          onKeyDown={(e) => onKeyDown('lower', e)}
          onFocus={() => setFocusedThumb('lower')}
          onBlur={() => setFocusedThumb(null)}
          disabled={disabled}
        />

        {/* Upper thumb */}
        <button
          ref={upperThumbRef}
          type="button"
          role="slider"
          tabIndex={disabled ? -1 : 0}
          aria-label={`${label}, maximum`}
          aria-valuemin={lower + step}
          aria-valuemax={max}
          aria-valuenow={upper}
          aria-valuetext={formatValueText(upper)}
          aria-orientation="horizontal"
          className={`
            absolute top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-white border-2 border-green-600 shadow-md
            focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2
            transition-transform duration-100 z-10
            ${focusedThumb === 'upper' ? 'scale-125 z-20' : ''}
            ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-grab active:cursor-grabbing'}
          `}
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