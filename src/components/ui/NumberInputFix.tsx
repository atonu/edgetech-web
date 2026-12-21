'use client';
import { useEffect } from 'react';

/**
 * Site-wide fixes for every <input type="number">:
 * - Mouse wheel over a focused number field scrolls the page instead of changing the value
 *   (arrow keys still step it).
 * - Leading zeros are dropped as you type ("0001" → "1", "00.5" → "0.5").
 */
export function stripLeadingZeros(value: string) {
  return value.replace(/^(-?)0+(?=\d)/, '$1');
}

// React tracks values written through the element's own `value` setter and would then skip onChange;
// the prototype setter bypasses that so the cleaned value still reaches the component's handler.
const setNativeValue = (el: HTMLInputElement, value: string) =>
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(el, value);

const isNumberInput = (t: EventTarget | null): t is HTMLInputElement =>
  t instanceof HTMLInputElement && t.type === 'number';

export default function NumberInputFix() {
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if (isNumberInput(e.target) && e.target === document.activeElement) e.target.blur();
    };
    // Capture phase runs before React's own listener, so onChange already sees the cleaned value.
    const onInput = (e: Event) => {
      if (!isNumberInput(e.target)) return;
      const cleaned = stripLeadingZeros(e.target.value);
      if (cleaned !== e.target.value) setNativeValue(e.target, cleaned);
    };
    document.addEventListener('wheel', onWheel, { passive: true });
    document.addEventListener('input', onInput, true);
    return () => {
      document.removeEventListener('wheel', onWheel);
      document.removeEventListener('input', onInput, true);
    };
  }, []);
  return null;
}
