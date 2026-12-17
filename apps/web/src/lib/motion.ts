import type { RefObject } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP);

export const JOUR_EASE = 'power3.out';

/**
 * Checks whether the user prefers reduced motion.
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Reveals `[data-motion="reveal"]` elements inside `scopeRef` with restrained
 * vertical translation + opacity, respecting `prefers-reduced-motion`.
 */
export function useEditorialReveal(
  scopeRef: RefObject<HTMLElement | null>,
  dependencies: unknown[] = []
) {
  useGSAP(
    () => {
      const root = scopeRef.current;
      if (!root) return;
      const targets = root.querySelectorAll('[data-motion="reveal"]');
      if (targets.length === 0) return;

      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(
          targets,
          { opacity: 0, y: 12 },
          {
            opacity: 1,
            y: 0,
            duration: 0.36,
            stagger: 0.05,
            ease: JOUR_EASE,
            clearProps: 'transform,opacity',
          }
        );
      });
      return () => mm.revert();
    },
    { scope: scopeRef, dependencies }
  );
}

/**
 * Animates calendar month/year grid transitions with directional continuity.
 */
export function useCalendarTransition(
  scopeRef: RefObject<HTMLElement | null>,
  dependencies: unknown[],
  direction: -1 | 0 | 1 = 0
) {
  useGSAP(
    () => {
      const root = scopeRef.current;
      if (!root) return;

      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const grid = root.querySelector('[data-motion="calendar-grid"]');
        if (grid) {
          gsap.fromTo(
            grid,
            { opacity: 0, x: direction * 18, y: direction === 0 ? 8 : 0 },
            {
              opacity: 1,
              x: 0,
              y: 0,
              duration: 0.28,
              ease: JOUR_EASE,
              clearProps: 'transform,opacity',
            }
          );
        }

        const tiles = root.querySelectorAll('[data-motion="calendar-tile"]');
        if (tiles.length > 0) {
          gsap.fromTo(
            tiles,
            { opacity: 0, scale: 0.97 },
            {
              opacity: 1,
              scale: 1,
              duration: 0.22,
              stagger: { amount: 0.14, from: 'start' },
              ease: 'power2.out',
              clearProps: 'transform,opacity',
            }
          );
        }
      });
      return () => mm.revert();
    },
    { scope: scopeRef, dependencies }
  );
}

/**
 * Animates daily journal sections when opening a day.
 */
export function useSectionListMotion(
  scopeRef: RefObject<HTMLElement | null>,
  dependencies: unknown[]
) {
  useGSAP(
    () => {
      const root = scopeRef.current;
      if (!root) return;
      const cards = root.querySelectorAll('[data-motion="section-card"]');
      if (cards.length === 0) return;

      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(
          cards,
          { opacity: 0, y: 10 },
          {
            opacity: 1,
            y: 0,
            duration: 0.3,
            stagger: 0.045,
            ease: JOUR_EASE,
            clearProps: 'transform,opacity',
          }
        );
      });
      return () => mm.revert();
    },
    { scope: scopeRef, dependencies }
  );
}

/**
 * Animates an overlay/lightbox container into view.
 */
export function animateOverlayIn(el: HTMLElement | null) {
  if (!el || prefersReducedMotion()) return;
  gsap.fromTo(
    el,
    { opacity: 0, scale: 0.97 },
    { opacity: 1, scale: 1, duration: 0.22, ease: JOUR_EASE, clearProps: 'transform,opacity' }
  );
}
