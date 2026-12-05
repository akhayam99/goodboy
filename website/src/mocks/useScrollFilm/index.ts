import { useEffect, useRef } from 'react';
import type { FilmPoint } from '../film/FilmPoint';
import type { FilmSpan } from '../film/FilmSpan';

type Params = {
  readonly beats: Readonly<Record<string, FilmSpan>>;
  readonly marks: readonly number[];
  readonly curve: readonly FilmPoint[];
  readonly travel: number;
  readonly query: string;
  readonly textFloor: number;
  readonly floorQuery: string;
  readonly readableFit: number;
  readonly touchReadableFit: number;
};

type BeatParams = {
  readonly progress: number;
  readonly span: FilmSpan;
};

type CurveParams = {
  readonly curve: readonly FilmPoint[];
  readonly value: number;
  readonly axis: 0 | 1;
};

type PaintParams = {
  readonly progress: number;
};

type ScaleParams = {
  readonly scale: number;
};

type ElementParams = {
  readonly element: HTMLElement;
};

type WriteParams = {
  readonly name: string;
  readonly value: string;
};

type WheelParams = {
  readonly deltaY: number;
  readonly deltaMode: number;
};

type TextBase = {
  readonly element: HTMLElement;
  readonly size: number;
  readonly line: number;
};

const NAV_HEIGHT = 64;
const ENTRY = 0.8;
const SMOOTH_MS = 70;
const REST = 0.0002;
const MAX_FIT = 1.2;
const NOTCH_PX = 50;

const readBeat = ({ progress, span }: BeatParams) => {
  const [start, end] = span;
  const linear = Math.min(1, Math.max(0, (progress - start) / (end - start)));
  return linear * linear * (3 - 2 * linear);
};

const readCurve = ({ curve, value, axis }: CurveParams) => {
  const other = axis === 0 ? 1 : 0;
  const end = curve.findIndex((point) => point[axis] >= value);
  const first = curve[0];
  const last = curve.at(-1);
  if (first === undefined || last === undefined) {
    return value;
  }
  if (end === -1) {
    return last[other];
  }
  const after = curve[end];
  const before = curve[end - 1];
  if (before === undefined || after === undefined || after[axis] <= before[axis]) {
    return (after ?? first)[other];
  }
  const share = (value - before[axis]) / (after[axis] - before[axis]);
  return before[other] + (after[other] - before[other]) * share;
};

const isNotched = ({ deltaY, deltaMode }: WheelParams) =>
  deltaMode !== 0 || (Number.isInteger(deltaY) && Math.abs(deltaY) >= NOTCH_PX);

const CLICK_X = 0.62;
const CLICK_Y = 0.58;

const hasOwnText = ({ element }: ElementParams) =>
  Array.from(element.childNodes).some(
    (node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? '').trim() !== '',
  );

export const useScrollFilm = ({
  beats,
  marks,
  curve,
  travel,
  query,
  textFloor,
  floorQuery,
  readableFit,
  touchReadableFit,
}: Params) => {
  const filmRef = useRef<HTMLElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const film = filmRef.current;
    const track = trackRef.current;
    const stage = stageRef.current;
    if (
      film === null ||
      track === null ||
      stage === null ||
      typeof window.matchMedia !== 'function'
    ) {
      return;
    }
    const media = window.matchMedia(query);
    const floorMedia = window.matchMedia(floorQuery);
    const entries = Object.entries(beats);
    const chapters = Array.from(track.querySelectorAll<HTMLElement>('[data-film-chapter]'));
    const box = stage.querySelector<HTMLElement>('[data-film-fit]');
    const canvas = box?.firstElementChild instanceof HTMLElement ? box.firstElementChild : null;
    const titles = stage.querySelector<HTMLElement>('[data-film-titles]');
    const texts =
      canvas === null
        ? []
        : Array.from(canvas.querySelectorAll<HTMLElement>('*')).filter((element) =>
            hasOwnText({ element }),
          );
    const clicks =
      canvas === null ? [] : Array.from(canvas.querySelectorAll<HTMLElement>('[data-film-click]'));
    const written = new Map<string, string>();
    let shown = -1;
    let frame = 0;
    let last = 0;
    let width = window.innerWidth;
    let span = 0;
    let entry = 0;
    let base = 0;
    let isSmoothed = false;
    let isStill = false;

    const write = ({ name, value }: WriteParams) => {
      if (written.get(name) === value) {
        return;
      }
      written.set(name, value);
      stage.style.setProperty(name, value);
    };

    const paint = ({ progress }: PaintParams) => {
      entries.forEach(([name, range]) => {
        write({ name: `--${name}`, value: readBeat({ progress, span: range }).toFixed(4) });
      });
    };

    const clearFloor = () => {
      stage.removeAttribute('data-text-floor');
      texts.forEach((element) => {
        element.style.removeProperty('font-size');
        element.style.removeProperty('line-height');
      });
    };

    const floorText = ({ scale }: ScaleParams) => {
      clearFloor();
      if (!floorMedia.matches || scale <= 0 || scale >= 1) {
        return;
      }
      const least = textFloor / scale;
      const bases: TextBase[] = texts.map((element) => {
        const styles = window.getComputedStyle(element);
        return {
          element,
          size: parseFloat(styles.fontSize),
          line: parseFloat(styles.lineHeight),
        };
      });
      const raised = bases.filter(({ size }) => size < least);
      stage.toggleAttribute('data-text-floor', raised.length > 0);
      raised.forEach(({ element, size, line }) => {
        element.style.fontSize = `${least.toFixed(2)}px`;
        if (Number.isFinite(line)) {
          element.style.lineHeight = `${((line * least) / size).toFixed(2)}px`;
        }
      });
    };

    const aimClicks = ({ scale }: ScaleParams) => {
      if (canvas === null || clicks.length === 0) {
        return;
      }
      const aims = clicks.map((element) => {
        const name = element.dataset.filmClick ?? '';
        paint({ progress: beats[name]?.[0] ?? 0 });
        const origin = canvas.getBoundingClientRect();
        const rect = element.getBoundingClientRect();
        return {
          name,
          x: (rect.left + rect.width * CLICK_X - origin.left) / scale,
          y: (rect.top + rect.height * CLICK_Y - origin.top) / scale,
        };
      });
      aims.forEach(({ name, x, y }) => {
        write({ name: `--cx-${name}`, value: x.toFixed(1) });
        write({ name: `--cy-${name}`, value: y.toFixed(1) });
      });
      paint({ progress: Math.max(0, shown) });
    };

    const clearLayout = () => {
      track.style.removeProperty('height');
      chapters.forEach((chapter) => {
        chapter.style.removeProperty('top');
        chapter.style.removeProperty('height');
      });
    };

    const readScale = () => {
      if (canvas === null) {
        return 1;
      }
      const styles = window.getComputedStyle(stage);
      const room =
        stage.clientHeight -
        parseFloat(styles.paddingTop) -
        parseFloat(styles.paddingBottom) -
        parseFloat(styles.rowGap) -
        (titles?.offsetHeight ?? 0);
      return Math.min(MAX_FIT, stage.clientWidth / canvas.offsetWidth, room / canvas.offsetHeight);
    };

    const fit = () => {
      film.removeAttribute('data-film-static');
      clearFloor();
      const scale = readScale();
      const least = floorMedia.matches ? touchReadableFit : readableFit;
      isStill = scale < least;
      if (isStill) {
        film.setAttribute('data-film-static', '');
        clearLayout();
        return;
      }
      const height = window.innerHeight;
      entry = ENTRY * height;
      span = travel * height;
      track.style.height = `${Math.round(stage.offsetHeight + span)}px`;
      chapters.forEach((chapter, index) => {
        const mark = readCurve({ curve, value: marks[index] ?? 0, axis: 1 });
        const next = readCurve({ curve, value: marks[index + 1] ?? 1, axis: 1 });
        const top = Math.max(0, mark * (entry + span) - entry);
        const bottom = Math.max(top + 1, next * (entry + span) - entry);
        chapter.style.top = `${Math.round(top)}px`;
        chapter.style.height = `${Math.round(bottom - top)}px`;
      });
      base = track.getBoundingClientRect().top + window.scrollY - NAV_HEIGHT - entry;
      write({ name: '--fit', value: scale.toFixed(4) });
      floorText({ scale });
      aimClicks({ scale });
    };

    const readTarget = () => {
      const run = Math.min(1, Math.max(0, (window.scrollY - base) / (entry + span)));
      return readCurve({ curve, value: run, axis: 0 });
    };

    const step = () => {
      frame = 0;
      if (isStill) {
        return;
      }
      const now = performance.now();
      const target = readTarget();
      const elapsed = last === 0 ? 16 : Math.min(64, now - last);
      last = now;
      const next =
        shown < 0 || !isSmoothed
          ? target
          : shown + (target - shown) * (1 - Math.exp(-elapsed / SMOOTH_MS));
      shown = Math.abs(target - next) < REST ? target : next;
      paint({ progress: shown });
      if (shown === target) {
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

    const onWheel = ({ deltaY, deltaMode }: WheelParams) => {
      isSmoothed = isNotched({ deltaY, deltaMode });
    };

    const onDirect = () => {
      isSmoothed = false;
    };

    const refit = () => {
      fit();
      schedule();
    };

    const resize = () => {
      if (window.innerWidth === width && !isStill) {
        return;
      }
      width = window.innerWidth;
      refit();
    };

    const clear = () => {
      window.cancelAnimationFrame(frame);
      frame = 0;
      shown = -1;
      isStill = false;
      film.removeAttribute('data-film-static');
      clearFloor();
      clearLayout();
    };

    const bind = () => {
      window.addEventListener('scroll', schedule, { passive: true });
      window.addEventListener('wheel', onWheel, { passive: true });
      window.addEventListener('keydown', onDirect, { passive: true });
      window.addEventListener('touchstart', onDirect, { passive: true });
      window.addEventListener('resize', resize);
    };

    const unbind = () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onDirect);
      window.removeEventListener('touchstart', onDirect);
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
      observer?.observe(document.body);
      schedule();
      bind();
    };

    start();
    media.addEventListener('change', start);
    floorMedia.addEventListener('change', start);
    return () => {
      media.removeEventListener('change', start);
      floorMedia.removeEventListener('change', start);
      observer?.disconnect();
      unbind();
      window.cancelAnimationFrame(frame);
    };
  }, [beats, marks, curve, travel, query, textFloor, floorQuery, readableFit, touchReadableFit]);

  return { filmRef, trackRef, stageRef };
};
