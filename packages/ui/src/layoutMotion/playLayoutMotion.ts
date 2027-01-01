import { DROP_ROOM_TRANSITION } from '../dropRoom/dropRoomStyleOf';
import { paneBodyPin } from '../dropRoom/paneBodyPin';
import { DURATION_BASE_MS } from '../motionTimings';
import { prefersReducedMotion } from '../prefersReducedMotion';
import { SPLIT_DRAG_ATTRIBUTE } from '../splitDragAttribute';
import type { PaneRect } from '../pane/paneTree';
import type { LayoutFrame } from './LayoutFrame';
import { layoutBoxesOf } from './layoutBoxesOf';
import { layoutMovesOf, type LayoutMove } from './layoutMovesOf';

type Params = {
  readonly frames: ReadonlyArray<LayoutFrame>;
  readonly before: ReadonlyMap<string, PaneRect>;
};

type MoveParams = {
  readonly move: LayoutMove;
};

type FrameParams = {
  readonly frame: LayoutFrame;
};

type Saved = {
  readonly frame: LayoutFrame;
  readonly move: LayoutMove;
  readonly transition: string;
  readonly transform: string;
  readonly width: string;
  readonly height: string;
  readonly flex: string;
  readonly written: { readonly width: string; readonly height: string };
};

type Running = {
  readonly saved: ReadonlyArray<Saved>;
  readonly timer: number;
  readonly isPinOwner: boolean;
};

const SETTLE_SLACK_MS = 40;

const FLEX_TRANSITION = `${DROP_ROOM_TRANSITION}, flex-basis var(--duration-base) var(--ease-enter)`;

const MOVE_PX = 1;

let running: Running | null = null;

const isWider = ({ move }: MoveParams): boolean =>
  Math.abs(move.from.width - move.to.width) > MOVE_PX;

const isTaller = ({ move }: MoveParams): boolean =>
  Math.abs(move.from.height - move.to.height) > MOVE_PX;

const writtenSizeOf = ({ frame: { element } }: FrameParams): Saved['written'] => ({
  width: element.style.width,
  height: element.style.height,
});

const settleLayoutMotion = (): void => {
  const current = running;
  running = null;
  if (current === null) {
    return;
  }
  window.clearTimeout(current.timer);
  current.saved.forEach((saved) => {
    const { element } = saved.frame;
    element.style.transition = saved.transition;
    element.style.transform = saved.transform;
    if (element.style.width === saved.written.width) {
      element.style.width = saved.width;
    }
    if (element.style.height === saved.written.height) {
      element.style.height = saved.height;
    }
    if (saved.frame.isFlex) {
      element.style.flex = saved.flex;
    }
  });
  if (current.isPinOwner) {
    paneBodyPin.release();
  }
};

export const playLayoutMotion = ({ frames, before }: Params): void => {
  if (prefersReducedMotion() || document.body.hasAttribute(SPLIT_DRAG_ATTRIBUTE)) {
    settleLayoutMotion();
    return;
  }
  settleLayoutMotion();
  const after = layoutBoxesOf({ frames });
  const moves = layoutMovesOf({ before, after });
  if (moves.length === 0) {
    return;
  }
  const isPinOwner = !paneBodyPin.isHeld();
  paneBodyPin.hold();
  const saved = moves.flatMap((move): ReadonlyArray<Saved> => {
    const frame = frames.find((candidate) => candidate.id === move.id);
    if (frame === undefined) {
      return [];
    }
    const { style } = frame.element;
    return [
      {
        frame,
        move,
        transition: style.transition,
        transform: style.transform,
        width: style.width,
        height: style.height,
        flex: style.flex,
        written: {
          width: `${move.to.width}px`,
          height: `${move.to.height}px`,
        },
      },
    ];
  });
  saved.forEach(({ frame, move }) => {
    const { style } = frame.element;
    const dx = frame.isTrack ? 0 : move.from.x - move.to.x;
    const dy = frame.isTrack ? 0 : move.from.y - move.to.y;
    style.transition = 'none';
    style.transform = `translate(${dx}px, ${dy}px)`;
    if (isWider({ move })) {
      style.width = `${move.from.width}px`;
    }
    if (isTaller({ move }) && !frame.isFlex) {
      style.height = `${move.from.height}px`;
    }
    if (frame.isFlex) {
      style.flex = `0 0 ${move.from.width}px`;
    }
  });
  void document.body.offsetWidth;
  saved.forEach((entry) => {
    const { style } = entry.frame.element;
    style.transition = entry.frame.isFlex ? FLEX_TRANSITION : DROP_ROOM_TRANSITION;
    style.transform = entry.transform;
    if (isWider({ move: entry.move })) {
      style.width = entry.written.width;
    }
    if (isTaller({ move: entry.move }) && !entry.frame.isFlex) {
      style.height = entry.written.height;
    }
    if (entry.frame.isFlex) {
      style.flex = `0 0 ${entry.move.to.width}px`;
    }
  });
  running = {
    saved: saved.map((entry) => ({ ...entry, written: writtenSizeOf({ frame: entry.frame }) })),
    isPinOwner,
    timer: window.setTimeout(settleLayoutMotion, DURATION_BASE_MS + SETTLE_SLACK_MS),
  };
};
