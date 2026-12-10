import { useCallback, useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from './icons';

interface Props extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  /** 'cards' for a row of cards on the page background, 'options' for option tiles inside a card. */
  variant: 'cards' | 'options';
  /** Plural noun for the arrow labels, e.g. "wheels" → "More wheels". */
  noun: string;
  /** Change it to start again at the first item (e.g. when the content switches). */
  resetKey?: string;
}

/**
 * A horizontally scrolling row with previous/next arrows. An arrow (and a soft edge fade)
 * shows only on a side that has more items, and each click moves by exactly one item.
 */
export function SlideRow({ children, variant, noun, resetKey, className = '', id, ...rest }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  const updateEdges = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    const left = el.scrollLeft > 2;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
    setEdges((e) => (e.left === left && e.right === right ? e : { left, right }));
  }, []);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    // Start at the first item, or at the chosen option if it would otherwise be out of view.
    const items = [...el.children] as HTMLElement[];
    const chosen = items.find((c) => c.querySelector('input:checked'));
    const first = items[0];
    el.scrollLeft =
      chosen && first && chosen.offsetLeft + chosen.offsetWidth > first.offsetLeft + el.clientWidth
        ? chosen.offsetLeft - first.offsetLeft
        : 0;
    updateEdges();
    const ro = new ResizeObserver(updateEdges);
    ro.observe(el);
    return () => ro.disconnect();
  }, [resetKey, updateEdges]);

  const page = (dir: -1 | 1) => {
    const el = scroller.current;
    const item = el?.firstElementChild as HTMLElement | null;
    if (!el || !item) return;
    const gap = parseFloat(getComputedStyle(el).columnGap) || 0;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollBy({ left: dir * (item.offsetWidth + gap), behavior: reduced ? 'auto' : 'smooth' });
  };

  return (
    <div className={`slide slide--${variant} ${edges.left ? 'has-left' : ''} ${edges.right ? 'has-right' : ''}`}>
      {edges.left && (
        <button
          type="button"
          className="slide__arrow slide__arrow--left"
          onClick={() => page(-1)}
          aria-label={`Previous ${noun}`}
          aria-controls={id}
        >
          <ChevronLeft />
        </button>
      )}
      {edges.right && (
        <button
          type="button"
          className="slide__arrow slide__arrow--right"
          onClick={() => page(1)}
          aria-label={`More ${noun}`}
          aria-controls={id}
        >
          <ChevronRight />
        </button>
      )}
      <div ref={scroller} id={id} className={className} onScroll={updateEdges} {...rest}>
        {children}
      </div>
    </div>
  );
}
