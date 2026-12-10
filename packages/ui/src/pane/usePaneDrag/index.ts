import { useCallback, useEffect, useRef, type PointerEvent } from 'react';
import { dockSuppressNextClick } from '../../dockSuppressNextClick';
import { registerEscapeLayer } from '../../escape';
import { SPLIT_DRAG_ATTRIBUTE } from '../../splitDragAttribute';
import { paneDragStore } from '../paneDragStore';
import { paneDropRegistry, type PaneDropRequest } from '../paneDropTarget';
import { paneZoneAt, type PaneZone } from '../paneZoneAt';

export type PaneDragStartParams = {
  readonly event: PointerEvent<HTMLElement>;
  readonly id: string;
  readonly title: string;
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
};

type ShowParams = PointParams & {
  readonly press: Press;
};

const DRAG_THRESHOLD_PX = 4;
const DRAG_AXIS = 'move';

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

  const finish = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    escapeRef.current?.();
    escapeRef.current = null;
    if (pressRef.current?.isActive === true) {
      document.body.removeAttribute(SPLIT_DRAG_ATTRIBUTE);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    }
    pressRef.current = null;
    paneDragStore.set({ view: null });
  }, []);

  useEffect(() => finish, [finish]);

  const show = useCallback(({ press, x, y }: ShowParams) => {
    const target = paneDropRegistry.current();
    const zone = target === null ? null : paneZoneAt({ cells: target.cells(), x, y });
    const request = dropRequestOf({ id: press.id, zone });
    const judgement = target === null || request === null ? null : target.judge(request);
    paneDragStore.set({
      view: {
        id: press.id,
        title: press.title,
        x,
        y,
        stage: target?.stage() ?? null,
        zone,
        label: judgement?.isAllowed === true ? judgement.label : null,
        sentence: judgement?.isAllowed === false ? judgement.sentence : null,
      },
    });
  }, []);

  const start = useCallback(
    ({ event, id, title }: PaneDragStartParams) => {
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
          if (!press.isActive) {
            if (Math.hypot(move.clientX - press.x, move.clientY - press.y) < DRAG_THRESHOLD_PX) {
              return;
            }
            try {
              holder.setPointerCapture(move.pointerId);
            } catch {
              window.getSelection()?.removeAllRanges();
            }
            const active = { ...press, isActive: true };
            pressRef.current = active;
            document.body.setAttribute(SPLIT_DRAG_ATTRIBUTE, DRAG_AXIS);
            document.body.style.cursor = 'grabbing';
            document.body.style.userSelect = 'none';
            escapeRef.current = registerEscapeLayer(finish);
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
          const target = paneDropRegistry.current();
          const zone =
            target === null
              ? null
              : paneZoneAt({ cells: target.cells(), x: up.clientX, y: up.clientY });
          const request = dropRequestOf({ id: press.id, zone });
          const isAllowed = target !== null && request !== null && target.judge(request).isAllowed;
          finish();
          dockSuppressNextClick();
          if (target !== null && request !== null && isAllowed) {
            target.onDrop(request);
          }
        },
        options,
      );
      window.addEventListener('pointercancel', finish, options);
      window.addEventListener('blur', finish, { signal: controller.signal });
    },
    [finish, show],
  );

  return { start };
};
