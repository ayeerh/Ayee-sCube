import { useEffect, useLayoutEffect, useRef, useState } from 'react';

/**
 * Shared duration (ms) for all page, drawer, dock, menu, modal, and 3D inset transitions.
 * Driven via requestAnimationFrame + cubic ease-in-out (matching Cube3D.tsx) so animations
 * never snap or get killed by OS reduced-motion CSS overrides or iframe transition batching.
 */
export const UI_TRANSITION_MS = 1500;

export function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Smoothly interpolates a numeric target (0..1 or pixel offset) via rAF with frame-delta
 * clamping so heavy mounts (WebGL/camera) never skip or teleport the start of a slide.
 * Writes directly to the DOM element via `onApply` with zero React re-renders per frame.
 */
export function useSmoothRef<T extends HTMLElement>(
  active: boolean,
  onApply: (el: T, eased: number, raw: number) => void,
  durationMs: number = UI_TRANSITION_MS,
) {
  const ref = useRef<T | null>(null);
  const rawRef = useRef(active ? 1 : 0);
  const onApplyRef = useRef(onApply);
  onApplyRef.current = onApply;

  useLayoutEffect(() => {
    const el = ref.current;
    if (el) {
      onApplyRef.current(el, easeInOutCubic(rawRef.current), rawRef.current);
    }
  }, []);

  useEffect(() => {
    const target = active ? 1 : 0;
    if (Math.abs(rawRef.current - target) < 0.0001) {
      rawRef.current = target;
      const el = ref.current;
      if (el) onApplyRef.current(el, easeInOutCubic(target), target);
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      // Clamp dt to 32ms so any initial frame stall never teleports the slide
      const dt = Math.min(32, Math.max(0, now - lastTime));
      lastTime = now;

      const step = durationMs > 0 ? dt / durationMs : 1;
      const cur = rawRef.current;
      const next = target > cur ? Math.min(target, cur + step) : Math.max(target, cur - step);
      rawRef.current = next;

      const el = ref.current;
      if (el) {
        onApplyRef.current(el, easeInOutCubic(next), next);
      }

      if (Math.abs(next - target) > 0.0001) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [active, durationMs]);

  return ref;
}

/**
 * Mounts a drawer/modal/menu on open, smoothly animates it in via rAF from 0 -> 1,
 * smoothly reverses it out on close from current progress -> 0, and only unmounts
 * after reaching 0. Interruptible mid-flight in either direction.
 */
export function useSmoothPresence<T extends HTMLElement>(
  open: boolean,
  onApply: (el: T, eased: number, raw: number) => void,
  durationMs: number = UI_TRANSITION_MS,
) {
  const [mounted, setMounted] = useState(open);
  const ref = useRef<T | null>(null);
  const rawRef = useRef(open ? 1 : 0);
  const onApplyRef = useRef(onApply);
  onApplyRef.current = onApply;

  useLayoutEffect(() => {
    if (open && !mounted) {
      rawRef.current = 0;
      setMounted(true);
    }
  }, [open, mounted]);

  useLayoutEffect(() => {
    if (mounted && ref.current) {
      onApplyRef.current(ref.current, easeInOutCubic(rawRef.current), rawRef.current);
    }
  }, [mounted]);

  useEffect(() => {
    if (!mounted) return;
    const target = open ? 1 : 0;

    if (Math.abs(rawRef.current - target) < 0.0001) {
      rawRef.current = target;
      if (ref.current) {
        onApplyRef.current(ref.current, easeInOutCubic(target), target);
      }
      if (!open) {
        setMounted(false);
      }
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(32, Math.max(0, now - lastTime));
      lastTime = now;

      const step = durationMs > 0 ? dt / durationMs : 1;
      const cur = rawRef.current;
      const next = target > cur ? Math.min(target, cur + step) : Math.max(target, cur - step);
      rawRef.current = next;

      const el = ref.current;
      if (el) {
        onApplyRef.current(el, easeInOutCubic(next), next);
      }

      if (Math.abs(next - target) > 0.0001) {
        rafId = requestAnimationFrame(tick);
      } else if (!open) {
        setMounted(false);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [open, mounted, durationMs]);

  return { mounted, ref };
}

/**
 * Smoothly animates a numeric pixel value (e.g. dock offset or WebGL inset tracking)
 * directly on a DOM element via rAF with frame-delta clamping.
 * Returns a callback ref so conditionally mounted nodes receive their current offset immediately.
 */
export function useSmoothNumberRef<T extends HTMLElement>(
  targetValue: number,
  onApply: (el: T, value: number) => void,
  durationMs: number = UI_TRANSITION_MS,
) {
  const elRef = useRef<T | null>(null);
  const startRef = useRef(targetValue);
  const curRef = useRef(targetValue);
  const targetRef = useRef(targetValue);
  const elapsedRef = useRef(durationMs);
  const onApplyRef = useRef(onApply);
  onApplyRef.current = onApply;

  const setRef = useRef((node: T | null) => {
    elRef.current = node;
    if (node) {
      onApplyRef.current(node, curRef.current);
    }
  }).current;

  useEffect(() => {
    if (Math.abs(targetRef.current - targetValue) < 0.01) return;
    startRef.current = curRef.current;
    targetRef.current = targetValue;
    elapsedRef.current = 0;

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(32, Math.max(0, now - lastTime));
      lastTime = now;
      elapsedRef.current += dt;

      const raw = durationMs > 0 ? Math.min(1, elapsedRef.current / durationMs) : 1;
      const eased = easeInOutCubic(raw);
      const val = startRef.current + (targetRef.current - startRef.current) * eased;
      curRef.current = val;

      const el = elRef.current;
      if (el) onApplyRef.current(el, val);

      if (raw < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [targetValue, durationMs]);

  return setRef;
}
