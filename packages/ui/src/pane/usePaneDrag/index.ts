import { useCallback, useEffect, useRef, type PointerEvent } from 'react';
import { dockSuppressNextClick } from '../../dockSuppressNextClick';
import { dragPointIsOutside } from '../../dragPointIsOutside';
import { registerEscapeLayer } from '../../escape';
import { onDragCancel } from '../../onDragCancel';
import { SPLIT_DRAG_ATTRIBUTE } from '../../splitDragAttribute';
import { dropLiveStore } from '../../dropRoom/dropLiveStore';
import { dropMeasuredAtRest } from '../../dropRoom/dropRoomRest';
import { paneDragStore } from '../paneDragStore';
import { paneDragViewOf } from '../paneDragViewOf';
import { paneDropRegistry, type PaneDropRequest } from '../paneDropTarget';
import { paneMarksOf, type PaneMarkSet } from '../paneMarksOf';
import { paneMarkStepOf, type PaneMarkDirection } from '../paneMarkStepOf';
import { paneZoneAt, type PaneCellBox, type PaneZone } from '../paneZoneAt';
import { paneZoneKeyOf } from '../paneZoneKeyOf';

const CANCEL_NOTE_MS = 4000;

export type PaneDragStartParams = {
  readonly event: PointerEvent<HTMLElement>;
  readonly id: string;
  readonly title: string;
  readonly isShowingAll?: boolean;
  readonly isYielded?: (params: PointParams) => boolean;
  readonly onFinish?: () => void;
};

export type PaneDragLiftParams = {
  readonly element: HTMLElement;
  readonly id: string;
  readonly title: string;
};

export type PaneDrag = {
  readonly start: (params: PaneDragStartParams) => void;
  readonly lift: (params: PaneDragLiftParams) => void;
};

type PointParams = {
  readonly x: number;
  readonly y: number;
};

type Press = PointParams & {
  readonly id: string;
  readonly title: string;
  readonly pointerId: number | null;
  readonly isActive: boolean;
  readonly cells: ReadonlyArray<PaneCellBox>;
  readonly set: PaneMarkSet;
  readonly isAll: boolean;
  readonly isKeyboard: boolean;
  readonly isYielded: ((params: PointParams) => boolean) | null;
  readonly onFinish: (() => void) | null;
};

type ShowParams = PointParams & {
  readonly press: Press;
};

const DRAG_THRESHOLD_PX = 4;
const DRAG_AXIS = 'move';

type SettleParams = {
  readonly isDone: boolean;
};

type CommitParams = {
  readonly press: Press;
  readonly zone: PaneZone | null;
};

type KeyParams = {
  readonly key: string;
  readonly isShift: boolean;
};

const ARROW_DIRECTIONS: Readonly<Record<string, PaneMarkDirection>> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
};

const directionOf = ({ key, isShift }: KeyParams): PaneMarkDirection | null => {
  if (key === 'Tab') {
    return isShift ? 'previous' : 'next';
  }
  return ARROW_DIRECTIONS[key] ?? null;
};

type RequestParams = {
  readonly id: string;
  readonly zone: PaneZone | null;
};

const dropRequestOf = ({ id, zone }: RequestParams): PaneDropRequest | null =>
  zone === null ? null : { id, zone };

export const usePaneDrag = (): PaneDrag => {
  const controllerRef = useRef<AbortController | null>(null);
  const escapeRef = useRef<(() => void) | null>(null);
  const pressRef = useRef<Press | null>(null);
  const pointRef = useRef<PointParams>({ x: 0, y: 0 });
  const frameRef = useRef<number | null>(null);
  const keyZoneRef = useRef<PaneZone | null>(null);
  const restoreRef = useRef<HTMLElement | null>(null);

  const release = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    escapeRef.current?.();
    escapeRef.current = null;
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
    if (pressRef.current?.isActive === true) {
      document.body.removeAttribute(SPLIT_DRAG_ATTRIBUTE);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    }
  }, []);

  const restoreFocus = useCallback(() => {
    if (restoreRef.current?.isConnected === true) {
      restoreRef.current.focus({ preventScroll: true });
    }
    restoreRef.current = null;
  }, []);

  const finish = useCallback(() => {
    const wasKeyboard = pressRef.current?.isKeyboard === true;
    const onFinish = pressRef.current?.onFinish ?? null;
    release();
    pressRef.current = null;
    keyZoneRef.current = null;
    paneDragStore.set({ view: null });
    if (wasKeyboard) {
      dropLiveStore.say({ text: 'Move cancelled.', ms: CANCEL_NOTE_MS });
    }
    restoreFocus();
    onFinish?.();
  }, [release, restoreFocus]);

  useEffect(() => finish, [finish]);

  const show = useCallback(({ press, x, y }: ShowParams) => {
    if (press.isYielded?.({ x, y }) === true) {
      paneDragStore.set({ view: null });
      return;
    }
    paneDragStore.set({
      view: paneDragViewOf({
        id: press.id,
        title: press.title,
        x,
        y,
        cells: press.cells,
        set: press.set,
        previous: paneDragStore.get()?.zone ?? null,
        isAll: press.isAll,
        target: paneDropRegistry.current(),
        isDropping: false,
        ...(press.isKeyboard && { keyboard: { zone: keyZoneRef.current } }),
      }),
    });
  }, []);

  const refreeze = useCallback(() => {
    const press = pressRef.current;
    if (press === null || !press.isActive) {
      return;
    }
    const target = paneDropRegistry.current();
    if (target?.isKnown?.({ id: press.id }) === false) {
      finish();
      dropLiveStore.say({ text: `${press.title} closed, move cancelled.`, ms: CANCEL_NOTE_MS });
      return;
    }
    const cells = dropMeasuredAtRest({ measure: () => target?.cells() ?? [] });
    const next: Press = {
      ...press,
      cells,
      set:
        target === null
          ? { marks: [], seams: [] }
          : paneMarksOf({
              cells,
              id: press.id,
              judge: target.judge,
              landing: target.landing,
            }),
    };
    pressRef.current = next;
    if (
      press.isKeyboard &&
      !next.set.marks.some((mark) => mark.id === paneZoneKeyOf({ zone: keyZoneRef.current }))
    ) {
      keyZoneRef.current = null;
    }
    show({ press: next, ...pointRef.current });
  }, [finish, show]);

  const scheduleRefreeze = useCallback(() => {
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
    }
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null;
      refreeze();
    });
  }, [refreeze]);

  const commit = useCallback(
    ({ press, zone }: CommitParams) => {
      const target = paneDropRegistry.current();
      const request = dropRequestOf({ id: press.id, zone });
      const isAllowed = target !== null && request !== null && target.judge(request).isAllowed;
      if (target === null || request === null || !isAllowed) {
        finish();
        return;
      }
      release();
      pressRef.current = null;
      keyZoneRef.current = null;
      const held = paneDragStore.get();
      const dropping = held === null ? null : { ...held, isDropping: true };
      if (dropping !== null) {
        paneDragStore.set({ view: dropping });
      }
      const settle = ({ isDone }: SettleParams) => {
        if (paneDragStore.get() === dropping) {
          paneDragStore.set({ view: null, isHandedOff: isDone });
        }
        restoreFocus();
      };
      void Promise.resolve(target.onDrop(request)).then(
        (isDone) => settle({ isDone }),
        (error: unknown) => {
          settle({ isDone: false });
          throw error;
        },
      );
    },
    [finish, release, restoreFocus],
  );

  const start = useCallback(
    ({ event, id, title, isShowingAll = false, isYielded, onFinish }: PaneDragStartParams) => {
      if (event.button !== 0 || pressRef.current !== null) {
        return;
      }
      const holder = event.currentTarget;
      pressRef.current = {
        id,
        title,
        x: event.clientX,
        y: event.clientY,
        pointerId: typeof event.pointerId === 'number' ? event.pointerId : null,
        isActive: false,
        cells: [],
        set: { marks: [], seams: [] },
        isAll: isShowingAll,
        isKeyboard: false,
        isYielded: isYielded ?? null,
        onFinish: onFinish ?? null,
      };
      const controller = new AbortController();
      controllerRef.current = controller;
      const options = { signal: controller.signal, capture: true } as const;
      window.addEventListener(
        'pointermove',
        (move) => {
          const press = pressRef.current;
          if (press === null) {
            return;
          }
          if (move.buttons === 0) {
            finish();
            return;
          }
          pointRef.current = { x: move.clientX, y: move.clientY };
          if (!press.isActive) {
            if (Math.hypot(move.clientX - press.x, move.clientY - press.y) < DRAG_THRESHOLD_PX) {
              return;
            }
            try {
              holder.setPointerCapture(move.pointerId);
            } catch {
              window.getSelection()?.removeAllRanges();
            }
            const target = paneDropRegistry.current();
            const cells = target?.cells() ?? [];
            const active: Press = {
              ...press,
              isActive: true,
              cells,
              set:
                target === null
                  ? { marks: [], seams: [] }
                  : paneMarksOf({
                      cells,
                      id: press.id,
                      judge: target.judge,
                      landing: target.landing,
                    }),
            };
            pressRef.current = active;
            document.body.setAttribute(SPLIT_DRAG_ATTRIBUTE, DRAG_AXIS);
            document.body.style.cursor = 'grabbing';
            document.body.style.userSelect = 'none';
            escapeRef.current = registerEscapeLayer(finish);
            window.addEventListener('resize', scheduleRefreeze, { signal: controller.signal });
            const unsubscribe = target?.subscribe?.({ listener: scheduleRefreeze });
            controller.signal.addEventListener('abort', () => unsubscribe?.(), { once: true });
            show({ press: active, x: move.clientX, y: move.clientY });
            return;
          }
          show({ press, x: move.clientX, y: move.clientY });
        },
        options,
      );
      window.addEventListener(
        'pointerup',
        (up) => {
          const press = pressRef.current;
          if (press === null || !press.isActive) {
            finish();
            return;
          }
          if (
            dragPointIsOutside({ x: up.clientX, y: up.clientY }) ||
            press.isYielded?.({ x: up.clientX, y: up.clientY }) === true
          ) {
            finish();
            return;
          }
          const target = paneDropRegistry.current();
          const zone =
            target === null
              ? null
              : paneZoneAt({
                  cells: press.cells,
                  seams: press.set.seams,
                  x: up.clientX,
                  y: up.clientY,
                  previous: paneDragStore.get()?.zone ?? null,
                });
          dockSuppressNextClick();
          commit({ press, zone });
        },
        options,
      );
      onDragCancel({
        signal: controller.signal,
        holder,
        pointerId: pressRef.current?.pointerId ?? null,
        onCancel: finish,
      });
    },
    [commit, finish, scheduleRefreeze, show],
  );

  const lift = useCallback(
    ({ element, id, title }: PaneDragLiftParams) => {
      const target = paneDropRegistry.current();
      if (pressRef.current !== null || target === null) {
        return;
      }
      const cells = target.cells();
      const set = paneMarksOf({ cells, id, judge: target.judge, landing: target.landing });
      if (set.marks.length === 0) {
        dropLiveStore.say({ text: `There is no other place for ${title}.`, ms: CANCEL_NOTE_MS });
        return;
      }
      const box = element.getBoundingClientRect();
      const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      const press: Press = {
        id,
        title,
        ...point,
        pointerId: null,
        isActive: true,
        cells,
        set,
        isAll: true,
        isKeyboard: true,
        isYielded: null,
        onFinish: null,
      };
      pressRef.current = press;
      pointRef.current = point;
      keyZoneRef.current = null;
      restoreRef.current = element;
      const controller = new AbortController();
      controllerRef.current = controller;
      document.body.setAttribute(SPLIT_DRAG_ATTRIBUTE, DRAG_AXIS);
      escapeRef.current = registerEscapeLayer(finish);
      window.addEventListener('resize', scheduleRefreeze, { signal: controller.signal });
      const unsubscribe = target.subscribe?.({ listener: scheduleRefreeze });
      controller.signal.addEventListener('abort', () => unsubscribe?.(), { once: true });
      element.addEventListener(
        'keydown',
        (event) => {
          const active = pressRef.current;
          if (active === null || event.metaKey || event.ctrlKey || event.altKey) {
            return;
          }
          if (event.key === 'Enter') {
            event.preventDefault();
            event.stopPropagation();
            if (keyZoneRef.current !== null) {
              commit({ press: active, zone: keyZoneRef.current });
            }
            return;
          }
          const direction = directionOf({ key: event.key, isShift: event.shiftKey });
          if (direction === null) {
            return;
          }
          event.preventDefault();
          event.stopPropagation();
          const nextId = paneMarkStepOf({
            marks: active.set.marks,
            fromId: paneZoneKeyOf({ zone: keyZoneRef.current }),
            origin: pointRef.current,
            direction,
          });
          const mark = active.set.marks.find((candidate) => candidate.id === nextId);
          if (mark === undefined) {
            return;
          }
          const rect = mark.bar ?? mark.zone.rect;
          keyZoneRef.current = mark.zone;
          pointRef.current = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
          show({ press: active, ...pointRef.current });
        },
        { signal: controller.signal, capture: true },
      );
      window.addEventListener('pointerdown', finish, { signal: controller.signal, capture: true });
      window.addEventListener('blur', finish, { signal: controller.signal });
      show({ press, ...point });
      dropLiveStore.say({
        text: `${title} lifted. Arrow keys choose a place, Enter drops it, Escape cancels.`,
      });
    },
    [commit, finish, scheduleRefreeze, show],
  );

  return { start, lift };
};
