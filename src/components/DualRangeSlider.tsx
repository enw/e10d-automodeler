'use client';
import { useState, useRef, useCallback, useEffect } from 'react';

interface DualRangeSliderProps {
  /** Minimum possible value */
  min: number;
  /** Maximum possible value */
  max: number;
  /** Step increment */
  step: number;
  /** Current lower bound value */
  lower: number;
  /** Current upper bound value */
  upper: number;
  /** Called when lower bound changes */
  onLowerChange: (value: number) => void;
  /** Called when upper bound changes */
  onUpperChange: (value: number) => void;
  /** Label for accessibility */
  label: string;
  /** Optional unit suffix (e.g., "$", "%") */
  unit?: string;
  /** Disabled state */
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
  const [activeThumb, setActiveThumb] = useState<'lower' | 'upper' | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const capturedPointerIdRef = useRef<number | null>(null);
  const initialRectRef = useRef<DOMRect | null>(null);

  // Convert value to percentage (0-100)
  const valueToPercent = useCallback((value: number) => {
    return ((value - min) / (max - min)) * 100;
  }, [min, max]);

  // Convert percentage to value (snapped to step)
  const percentToValue = useCallback((percent: number) => {
    const rawValue = min + (percent / 100) * (max - min);
    return Math.round(rawValue / step) * step;
  }, [min, max, step]);

  const lowerPercent = valueToPercent(lower);
  const upperPercent = valueToPercent(upper);

  // Get container rect on demand
  const getContainerRect = useCallback(() => {
    return containerRef.current?.getBoundingClientRect() ?? null;
  }, []);

  // Document pointer move handler
  const handleDocumentPointerMove = useCallback(
    (e: PointerEvent) => {
      if (capturedPointerIdRef.current === null || e.pointerId !== capturedPointerIdRef.current) {
        return;
      }
      if (!initialRectRef.current) return;

      const rect = initialRectRef.current;
      const percent = ((e.clientX - rect.left) / rect.width) * 100;
      const clampedPercent = Math.max(0, Math.min(100, percent));
      const value = percentToValue(clampedPercent);

      if (activeThumb === 'lower') {
        const newLower = Math.min(value, upper - step);
        onLowerChange(Math.max(min, newLower));
      } else if (activeThumb === 'upper') {
        const newUpper = Math.max(value, lower + step);
        onUpperChange(Math.min(max, newUpper));
      }
    },
    [activeThumb, lower, upper, min, max, step, onLowerChange, onUpperChange, percentToValue]
  );

  // Document pointer up handler
  const handleDocumentPointerUp = useCallback(
    (e: PointerEvent) => {
      if (capturedPointerIdRef.current === null || e.pointerId !== capturedPointerIdRef.current) {
        return;
      }
      const target = e.currentTarget as HTMLElement;
      target.releasePointerCapture?.(e.pointerId);
      capturedPointerIdRef.current = null;
      initialRectRef.current = null;
      setActiveThumb(null);
    },
    []
  );

  // Attach/remove document listeners when activeThumb changes
  useEffect(() => {
    if (activeThumb !== null) {
      document.addEventListener('pointermove', handleDocumentPointerMove);
      document.addEventListener('pointerup', handleDocumentPointerUp);
      document.addEventListener('pointercancel', handleDocumentPointerUp);
    }
    return () => {
      document.removeEventListener('pointermove', handleDocumentPointerMove);
      document.removeEventListener('pointerup', handleDocumentPointerUp);
      document.removeEventListener('pointercancel', handleDocumentPointerUp);
    };
  }, [activeThumb, handleDocumentPointerMove, handleDocumentPointerUp]);

  // Handle pointer down on a thumb
  const handlePointerDown = useCallback(
    (thumb: 'lower' | 'upper', e: React.PointerEvent) => {
      if (disabled) return;
      e.preventDefault();

      const rect = getContainerRect();
      if (!rect) return;

      // Capture pointer on the button element
      const target = e.currentTarget as HTMLElement;
      target.setPointerCapture?.(e.pointerId);
      capturedPointerIdRef.current = e.pointerId;
      initialRectRef.current = rect;
      setActiveThumb(thumb);
    },
    [disabled, getContainerRect]
  );

  // Keyboard handling
  const handleKeyDown = useCallback(
    (thumb: 'lower' | 'upper', e: React.KeyboardEvent) => {
      if (disabled) return;
      const currentValue = thumb === 'lower' ? lower : upper;
      let newValue = currentValue;

      switch (e.key) {
        case 'ArrowRight':
        case 'ArrowUp':
          e.preventDefault();
          newValue = Math.min(max, currentValue + step);
          break;
        case 'ArrowLeft':
        case 'ArrowDown':
          e.preventDefault();
          newValue = Math.max(min, currentValue - step);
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

      // Enforce ordering
      if (thumb === 'lower') {
        newValue = Math.min(newValue, upper - step);
        onLowerChange(Math.max(min, newValue));
      } else {
        newValue = Math.max(newValue, lower + step);
        onUpperChange(Math.min(max, newValue));
      }
    },
    [disabled, lower, upper, min, max, step, onLowerChange, onUpperChange]
  );

  // Click on track to move nearest thumb
  const handleTrackClick = useCallback(
    (e: React.MouseEvent) => {
      if (disabled) return;
      const rect = getContainerRect();
      if (!rect) return;
      const percent = ((e.clientX - rect.left) / rect.width) * 100;
      const value = percentToValue(Math.max(0, Math.min(100, percent)));

      // Determine which thumb is closer
      const lowerDist = Math.abs(value - lower);
      const upperDist = Math.abs(value - upper);

      if (lowerDist <= upperDist) {
        const newLower = Math.min(value, upper - step);
        onLowerChange(Math.max(min, newLower));
      } else {
        const newUpper = Math.max(value, lower + step);
        onUpperChange(Math.min(max, newUpper));
      }
    },
    [disabled, getContainerRect, lower, upper, min, max, step, onLowerChange, onUpperChange, percentToValue]
  );

  return (
    <div className="dual-range-slider">
      <label className="block text-sm font-medium text-gray-700 mb-2">{label}</label>

      <div
        ref={containerRef}
        className="relative h-8"
        role="application"
        aria-label={label}
        onClick={handleTrackClick}
      >
        {/* Track background */}
        <div
          className="absolute top-1/2 -translate-y-1/2 left-0 right-0 h-1.5 bg-gray-200 rounded-full"
          aria-hidden="true"
        />

        {/* Filled range between thumbs */}
        <div
          className="absolute top-1/2 -translate-y-1/2 h-1.5 bg-blue-500 rounded-full pointer-events-none"
          style={{
            left: `${lowerPercent}%`,
            right: `${100 - upperPercent}%`,
          }}
          aria-hidden="true"
        />

        {/* Lower thumb */}
        <button
          type="button"
          role="slider"
          aria-label={`${label} minimum`}
          aria-valuemin={min}
          aria-valuemax={upper - step}
          aria-valuenow={lower}
          aria-orientation="horizontal"
          aria-valuetext={unit ? `${lower.toLocaleString()} ${unit}` : lower.toLocaleString()}
          tabIndex={disabled ? -1 : 0}
          className={`absolute top-1/2 -translate-y-1/2 transform w-5 h-5 rounded-full bg-white border-2 border-blue-600 shadow-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-all duration-100 ${
            activeThumb === 'lower' ? 'scale-125 z-20' : 'z-10'
          } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-grab active:cursor-grabbing'}`}
          style={{
            left: `calc(${lowerPercent}% - 10px)`,
          }}
          onPointerDown={(e) => handlePointerDown('lower', e)}
          onKeyDown={(e) => handleKeyDown('lower', e)}
          disabled={disabled}
        />

        {/* Upper thumb */}
        <button
          type="button"
          role="slider"
          aria-label={`${label} maximum`}
          aria-valuemin={lower + step}
          aria-valuemax={max}
          aria-valuenow={upper}
          aria-orientation="horizontal"
          aria-valuetext={unit ? `${upper.toLocaleString()} ${unit}` : upper.toLocaleString()}
          tabIndex={disabled ? -1 : 0}
          className={`absolute top-1/2 -translate-y-1/2 transform w-5 h-5 rounded-full bg-white border-2 border-green-600 shadow-md focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 transition-all duration-100 ${
            activeThumb === 'upper' ? 'scale-125 z-20' : 'z-10'
          } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-grab active:cursor-grabbing'}`}
          style={{
            left: `calc(${upperPercent}% - 10px)`,
          }}
          onPointerDown={(e) => handlePointerDown('upper', e)}
          onKeyDown={(e) => handleKeyDown('upper', e)}
          disabled={disabled}
        />

        {/* Min/Max labels */}
        <div className="absolute bottom-full left-0 right-0 flex justify-between px-2 mb-1 text-xs text-gray-500">
          <span>{unit ? `${unit}${min.toLocaleString()}` : min.toLocaleString()}</span>
          <span>{unit ? `${unit}${max.toLocaleString()}` : max.toLocaleString()}</span>
        </div>

        {/* Current values tooltip */}
        <div className="absolute top-full left-0 right-0 mt-2 flex justify-between text-xs text-gray-600 font-mono">
          <span>Min: {unit ? `${unit}${lower.toLocaleString()}` : lower.toLocaleString()}</span>
          <span>Max: {unit ? `${unit}${upper.toLocaleString()}` : upper.toLocaleString()}</span>
        </div>
      </div>
    </div>
  );
}