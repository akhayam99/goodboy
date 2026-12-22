import { useEffect, useRef } from 'react';
import { DURATION_BASE_MS } from '../../motionTimings';
import { prefersReducedMotion } from '../../prefersReducedMotion';
import type { DropRoom } from '../DropRoom';
import { dropRoomRest } from '../dropRoomRest';
import { dropRoomStyleOf, type DropRoomStyle } from '../dropRoomStyleOf';

type FindParams = {
  readonly id: string;
};

type Params = {
  readonly rooms: ReadonlyArray<DropRoom>;
  readonly find: (params: FindParams) => HTMLElement | null;
  readonly isInstantRelease: boolean;
  readonly isHandedOff: boolean;
  readonly isSizeGridOwned?: boolean;
};

type Entry = {
  readonly transform: string;
  readonly width: string;
  readonly height: string;
  readonly transition: string;
  applied: DropRoomStyle | null;
};

type PutBackParams = {
  readonly element: HTMLElement;
  readonly entry: Entry;
  readonly isInstant: boolean;
  readonly isHandedOff: boolean;
  readonly isSizeGridOwned: boolean;
};

type SamePxParams = {
  readonly stored: string;
  readonly applied: string;
};

const ROUNDING_PX = 0.5;

const isSamePx = ({ stored, applied }: SamePxParams): boolean =>
  stored === applied ||
  Math.abs(Number.parseFloat(stored) - Number.parseFloat(applied)) < ROUNDING_PX;

const putBack = ({
  element,
  entry,
  isInstant,
  isHandedOff,
  isSizeGridOwned,
}: PutBackParams): void => {
  const applied = isHandedOff && !isSizeGridOwned ? null : entry.applied;
  element.style.transform = entry.transform;
  if (applied !== null && isSamePx({ stored: element.style.width, applied: applied.width })) {
    element.style.width = entry.width;
  }
  if (applied !== null && isSamePx({ stored: element.style.height, applied: applied.height })) {
    element.style.height = entry.height;
  }
  if (isInstant || prefersReducedMotion()) {
    element.style.transition = entry.transition;
    return;
  }
  window.setTimeout(() => {
    element.style.transition = entry.transition;
  }, DURATION_BASE_MS);
};

export const useDropMakeRoom = ({
  rooms,
  find,
  isInstantRelease,
  isHandedOff,
  isSizeGridOwned = false,
}: Params): void => {
  const entries = useRef(new Map<HTMLElement, Entry>());
  const latest = useRef({ isInstantRelease, isHandedOff, isSizeGridOwned });
  latest.current = { isInstantRelease, isHandedOff, isSizeGridOwned };

  useEffect(() => {
    const kept = entries.current;
    const wanted = new Map<HTMLElement, DropRoom>();
    rooms.forEach((room) => {
      const element = find({ id: room.id });
      if (element !== null) {
        wanted.set(element, room);
      }
    });
    kept.forEach((entry, element) => {
      if (!wanted.has(element)) {
        putBack({
          element,
          entry,
          isInstant: latest.current.isInstantRelease,
          isHandedOff: latest.current.isHandedOff,
          isSizeGridOwned: latest.current.isSizeGridOwned,
        });
        kept.delete(element);
        dropRoomRest.release({ element });
      }
    });
    wanted.forEach((room, element) => {
      const entry: Entry = kept.get(element) ?? {
        transform: element.style.transform,
        width: element.style.width,
        height: element.style.height,
        transition: element.style.transition,
        applied: null,
      };
      if (!kept.has(element)) {
        element.style.transition = 'none';
        element.style.width = `${room.from.width}px`;
        element.style.height = `${room.from.height}px`;
        void element.offsetWidth;
      }
      const style = dropRoomStyleOf({ room, isAnimated: !prefersReducedMotion() });
      element.style.transition = style.transition;
      element.style.transform = style.transform;
      element.style.width = style.width;
      element.style.height = style.height;
      entry.applied = style;
      kept.set(element, entry);
      dropRoomRest.hold({
        element,
        rest: { transform: entry.transform, width: entry.width, height: entry.height },
      });
    });
  }, [rooms, find]);

  useEffect(() => {
    const kept = entries.current;
    return () => {
      kept.forEach((entry, element) => {
        putBack({
          element,
          entry,
          isInstant: latest.current.isInstantRelease,
          isHandedOff: latest.current.isHandedOff,
          isSizeGridOwned: latest.current.isSizeGridOwned,
        });
        dropRoomRest.release({ element });
      });
      kept.clear();
    };
  }, []);
};
