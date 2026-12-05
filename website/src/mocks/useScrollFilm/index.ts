import { useEffect, useRef } from 'react';
import type { FilmSpan } from '../film/FilmSpan';

type Params = {
  readonly beats: Readonly<Record<string, FilmSpan>>;
  readonly marks: readonly number[];
  readonly holds: readonly number[];
  readonly pace: number;
  readonly travel: number;
  readonly query: string;
};

type BeatParams = {
  readonly progress: number;
  readonly span: FilmSpan;
};

type PaintParams = {
  readonly progress: number;
};

type Tween = {
  readonly from: number;
  readonly to: number;
  readonly start: number;
  readonly duration: number;
};

const NAV_HEIGHT = 64;
const ENTRY = 0.8;
const SETTLE_MS = 90;
const REST = 0.0002;
const MAX_FIT = 1.2;
const IDLE_MS = 200;
const AT_HOLD = 0.0008;
const MIN_PLAY_MS = 380;
const BACK_SPEED = 0.6;
const OWN_SCROLL_PX = 3;
const EDGE = 0.002;

const readBeat = ({ progress, span }: BeatParams) => {
  const [start, end] = span;
  const linear = Math.min(1, Math.max(0, (progress - start) / (end - start)));
  return linear * linear * (3 - 2 * linear);
};

const ease = ({ progress }: PaintParams) =>
  progress < 0.5 ? 4 * progress ** 3 : 1 - (-2 * progress + 2) ** 3 / 2;

export const useScrollFilm = ({ beats, marks, holds, pace, travel, query }: Params) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const track = trackRef.current;
    const stage = stageRef.current;
    if (track === null || stage === null || typeof window.matchMedia !== 'function') {
      return;
    }
    const media = window.matchMedia(query);
    const entries = Object.entries(beats);
    const chapters = Array.from(track.querySelectorAll<HTMLElement>('[data-film-chapter]'));
    const box = stage.querySelector<HTMLElement>('[data-film-fit]');
    const canvas = box?.firstElementChild instanceof HTMLElement ? box.firstElementChild : null;
    const titles = stage.querySelector<HTMLElement>('[data-film-titles]');
    let shown = -1;
    let frame = 0;
    let last = 0;
    let width = window.innerWidth;
    let span = 0;
    let entry = 0;
    let tween: Tween | null = null;
    let ownY = -1;
    let lastY = window.scrollY;
    let direction = 1;
    let idle = 0;
    let isTouching = false;

    const paint = ({ progress }: PaintParams) => {
      stage.style.setProperty('--p', progress.toFixed(4));
      entries.forEach(([name, range]) => {
        stage.style.setProperty(`--${name}`, readBeat({ progress, span: range }).toFixed(4));
      });
    };

    const fit = () => {
      const height = window.innerHeight;
      entry = ENTRY * height;
      span = travel * height;
      track.style.height = `${Math.round(stage.offsetHeight + span)}px`;
      chapters.forEach((chapter, index) => {
        const mark = marks[index] ?? 0;
        const next = marks[index + 1] ?? 1;
        const top = Math.max(0, mark * (entry + span) - entry);
        const bottom = Math.max(top + 1, next * (entry + span) - entry);
        chapter.style.top = `${Math.round(top)}px`;
        chapter.style.height = `${Math.round(bottom - top)}px`;
      });
      if (canvas !== null) {
        const styles = window.getComputedStyle(stage);
        const room =
          stage.clientHeight -
          parseFloat(styles.paddingTop) -
          parseFloat(styles.paddingBottom) -
          parseFloat(styles.rowGap) -
          (titles?.offsetHeight ?? 0);
        const scale = Math.min(
          MAX_FIT,
          stage.clientWidth / canvas.offsetWidth,
          room / canvas.offsetHeight,
        );
        stage.style.setProperty('--fit', Math.max(0.4, scale).toFixed(4));
      }
    };

    const readRun = () => {
      const top = track.getBoundingClientRect().top;
      return (NAV_HEIGHT + entry - top) / (entry + span);
    };

    const readTarget = () => Math.min(1, Math.max(0, readRun()));

    const scrollFor = ({ progress }: PaintParams) => {
      const trackTop = track.getBoundingClientRect().top + window.scrollY;
      return trackTop - NAV_HEIGHT - entry + progress * (entry + span);
    };

    const step = () => {
      const now = performance.now();
      if (tween !== null) {
        const linear = Math.min(1, (now - tween.start) / tween.duration);
        const progress = tween.from + (tween.to - tween.from) * ease({ progress: linear });
        const y = Math.round(scrollFor({ progress }));
        ownY = y;
        window.scrollTo({ top: y, behavior: 'instant' });
        shown = progress;
        paint({ progress });
        last = now;
        if (linear >= 1) {
          tween = null;
        }
        frame = window.requestAnimationFrame(step);
        return;
      }
      const target = readTarget();
      const elapsed = last === 0 ? 16 : Math.min(64, now - last);
      last = now;
      const next =
        shown < 0 ? target : shown + (target - shown) * (1 - Math.exp(-elapsed / SETTLE_MS));
      shown = Math.abs(target - next) < REST ? target : next;
      paint({ progress: shown });
      if (shown === target) {
        frame = 0;
        last = 0;
        return;
      }
      frame = window.requestAnimationFrame(step);
    };

    const schedule = () => {
      if (frame === 0) {
        frame = window.requestAnimationFrame(step);
      }
    };

    const nextHold = ({ progress }: PaintParams) => {
      if (direction > 0) {
        return holds.find((hold) => hold > progress + AT_HOLD) ?? null;
      }
      return [...holds].reverse().find((hold) => hold < progress - AT_HOLD) ?? null;
    };

    const play = () => {
      idle = 0;
      if (isTouching || tween !== null) {
        return;
      }
      const run = readRun();
      if (run <= EDGE || run >= 1 - EDGE) {
        return;
      }
      const hold = nextHold({ progress: run });
      if (hold === null) {
        return;
      }
      const speed = direction > 0 ? 1 : BACK_SPEED;
      const duration = Math.max(MIN_PLAY_MS, (Math.abs(hold - run) * pace) / speed);
      tween = { from: run, to: hold, start: performance.now(), duration };
      schedule();
    };

    const wait = () => {
      window.clearTimeout(idle);
      idle = window.setTimeout(play, IDLE_MS);
    };

    const takeOver = () => {
      tween = null;
      ownY = -1;
      wait();
    };

    const onScroll = () => {
      const y = window.scrollY;
      const isOwn = ownY >= 0 && Math.abs(y - ownY) <= OWN_SCROLL_PX;
      if (!isOwn) {
        if (y !== lastY) {
          direction = y > lastY ? 1 : -1;
        }
        takeOver();
      }
      lastY = y;
      schedule();
    };

    const onTouchStart = () => {
      isTouching = true;
      takeOver();
    };

    const onTouchEnd = () => {
      isTouching = false;
      wait();
    };

    const refit = () => {
      fit();
      schedule();
    };

    const resize = () => {
      if (window.innerWidth === width) {
        return;
      }
      width = window.innerWidth;
      refit();
    };

    const clear = () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(idle);
      frame = 0;
      shown = -1;
      tween = null;
      track.style.removeProperty('height');
      chapters.forEach((chapter) => {
        chapter.style.removeProperty('top');
        chapter.style.removeProperty('height');
      });
    };

    const bind = () => {
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('wheel', takeOver, { passive: true });
      window.addEventListener('keydown', takeOver);
      window.addEventListener('pointerdown', takeOver, { passive: true });
      window.addEventListener('touchstart', onTouchStart, { passive: true });
      window.addEventListener('touchend', onTouchEnd, { passive: true });
      window.addEventListener('touchcancel', onTouchEnd, { passive: true });
      window.addEventListener('resize', resize);
    };

    const unbind = () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('wheel', takeOver);
      window.removeEventListener('keydown', takeOver);
      window.removeEventListener('pointerdown', takeOver);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
      window.removeEventListener('resize', resize);
    };

    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(refit);

    const start = () => {
      if (!media.matches) {
        observer?.disconnect();
        unbind();
        clear();
        return;
      }
      fit();
      observer?.observe(stage);
      lastY = window.scrollY;
      schedule();
      bind();
    };

    start();
    media.addEventListener('change', start);
    return () => {
      media.removeEventListener('change', start);
      observer?.disconnect();
      unbind();
      window.cancelAnimationFrame(frame);
      window.clearTimeout(idle);
    };
  }, [beats, marks, holds, pace, travel, query]);

  return { trackRef, stageRef };
};
