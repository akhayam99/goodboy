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
import { paneZoneAt, type PaneCellBox, type PaneZone } from '../paneZoneAt';

const CANCEL_NOTE_MS = 4000;

export type PaneDragStartParams = {
  readonly event: PointerEvent<HTMLElement>;
  readonly id: string;
  readonly title: string;
  readonly isShowingAll?: boolean;
};

export type PaneDrag = {
  readonly start: (params: PaneDragStartParams) => void;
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
};

type ShowParams = PointParams & {
  readonly press: Press;
};

const DRAG_THRESHOLD_PX = 4;
const DRAG_AXIS = 'move';

type SettleParams = {
  readonly isDone: boolean;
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

  const finish = useCallback(() => {
    release();
    pressRef.current = null;
    paneDragStore.set({ view: null });
  }, [release]);

  useEffect(() => finish, [finish]);

  const show = useCallback(({ press, x, y }: ShowParams) => {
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

  const start = useCallback(
    ({ event, id, title, isShowingAll = false }: PaneDragStartParams) => {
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
          if (dragPointIsOutside({ x: up.clientX, y: up.clientY })) {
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
          const request = dropRequestOf({ id: press.id, zone });
          const isAllowed = target !== null && request !== null && target.judge(request).isAllowed;
          dockSuppressNextClick();
          if (target === null || request === null || !isAllowed) {
            finish();
            return;
          }
          release();
          pressRef.current = null;
          const held = paneDragStore.get();
          const dropping = held === null ? null : { ...held, isDropping: true };
          if (dropping !== null) {
            paneDragStore.set({ view: dropping });
          }
          const settle = ({ isDone }: SettleParams) => {
            if (paneDragStore.get() === dropping) {
              paneDragStore.set({ view: null, isHandedOff: isDone });
            }
          };
          void Promise.resolve(target.onDrop(request)).then(
            (isDone) => settle({ isDone }),
            (error: unknown) => {
              settle({ isDone: false });
              throw error;
            },
          );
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
    [finish, release, scheduleRefreeze, show],
  );

  return { start };
};
