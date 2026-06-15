'use client';
import { useState, useRef, useCallback } from 'react';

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
  const lowerThumbRef = useRef<HTMLButtonElement>(null);
  const upperThumbRef = useRef<HTMLButtonElement>(null);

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

  // Get container dimensions for mouse/touch
  const getContainerRect = useCallback(() => {
    return containerRef.current?.getBoundingClientRect();
  }, []);

  // Handle pointer down on a thumb
  const handlePointerDown = useCallback(
    (thumb: 'lower' | 'upper', e: React.PointerEvent | React.TouchEvent | React.MouseEvent) => {
      if (disabled) return;
      e.preventDefault();
      setActiveThumb(thumb);
      const rect = getContainerRect();
      if (!rect) return;

      const handleMove = (moveX: number) => {
        const percent = ((moveX - rect.left) / rect.width) * 100;
        const clampedPercent = Math.max(0, Math.min(100, percent));
        const value = percentToValue(clampedPercent);

        if (thumb === 'lower') {
          const newLower = Math.min(value, upper - step);
          onLowerChange(Math.max(min, newLower));
        } else {
          const newUpper = Math.max(value, lower + step);
          onUpperChange(Math.min(max, newUpper));
        }
      };

      const handleMoveEvent = (e: MouseEvent | TouchEvent) => {
        const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
        handleMove(clientX);
      };

      const handleUp = () => {
        setActiveThumb(null);
        window.removeEventListener('mousemove', handleMoveEvent as any);
        window.removeEventListener('touchmove', handleMoveEvent as any);
        window.removeEventListener('mouseup', handleUp);
        window.removeEventListener('touchend', handleUp);
      };

      window.addEventListener('mousemove', handleMoveEvent as any);
      window.addEventListener('touchmove', handleMoveEvent as any, { passive: false });
      window.addEventListener('mouseup', handleUp);
      window.addEventListener('touchend', handleUp);
    },
    [disabled, getContainerRect, lower, upper, min, max, step, onLowerChange, onUpperChange, percentToValue]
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
          ref={lowerThumbRef}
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
          ref={upperThumbRef}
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