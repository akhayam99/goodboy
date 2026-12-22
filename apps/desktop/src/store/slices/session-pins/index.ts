import { CHECK_STATE } from '../notifications/errorRecovery';
import type { SessionId, WorkspaceId } from '@goodboy/types';
import { sessionById } from '../sessions/sessionIndex';
import { changeSessionPins, type PinsChange } from './changeSessionPins';
import { addPin, movePin, placePin, removePin } from './pinsChanges';
import { readSessionPins } from './readSessionPins';
import { sessionPinsInitialState, type SessionPin } from './state';
import type { DragPinParams, GetFn, SessionPinsSlice, SetFn } from './types';
import type { SliceDeps } from '../../slice-types';

const EMPTY_PINS: ReadonlyArray<SessionPin> = [];
const PLACE_FAILURE = "Couldn't move the pinned session";
const UNPIN_FAILURE = "Couldn't unpin the session";

type StoreParams = {
  readonly set: SetFn;
  readonly workspaceId: WorkspaceId;
  readonly pins: ReadonlyArray<SessionPin>;
};

type WorkspaceOfParams = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
};

type ApplyParams = {
  readonly sessionId: SessionId;
  readonly change: (params: { readonly now: number }) => PinsChange;
  readonly failureTitle: string;
};

type UndoPinParams = {
  readonly sessionId: SessionId;
  readonly before: ReadonlyArray<SessionPin>;
  readonly after: ReadonlyArray<SessionPin>;
};

const isSamePins = ({
  first,
  second,
}: {
  readonly first: ReadonlyArray<SessionPin>;
  readonly second: ReadonlyArray<SessionPin>;
}): boolean =>
  first.length === second.length &&
  first.every((pin, index) => pin.id === second[index]?.id && pin.at === second[index]?.at);

const storePins = ({ set, workspaceId, pins }: StoreParams): void =>
  set((state) => {
    const previous = state.sessionPins[workspaceId] ?? EMPTY_PINS;
    if (isSamePins({ first: previous, second: pins })) {
      return state;
    }
    return { sessionPins: { ...state.sessionPins, [workspaceId]: pins } };
  });

const workspaceOf = ({ get, sessionId }: WorkspaceOfParams): WorkspaceId | null => {
  const state = get();
  const session =
    sessionById(state.sessions, sessionId) ??
    sessionById(Object.values(state.archivedSessions).flat(), sessionId);
  return (session?.workspaceId as WorkspaceId | undefined) ?? state.currentWorkspaceId;
};

export const createSessionPinsSlice = ({ set, get }: SliceDeps): SessionPinsSlice => {
  let tail: Promise<unknown> = Promise.resolve();

  const enqueue = <T>(task: () => Promise<T>): Promise<T> => {
    const run = tail.then(task, task);
    tail = run.catch(() => undefined);
    return run;
  };

  const syncFromDatabase = async ({ workspaceId }: { readonly workspaceId: WorkspaceId }) => {
    const { pins } = await readSessionPins({ workspaceId });
    storePins({ set, workspaceId, pins });
  };

  const apply = ({
    sessionId,
    change,
    failureTitle,
  }: ApplyParams): Promise<ReadonlyArray<SessionPin> | null> =>
    enqueue(async () => {
      const workspaceId = workspaceOf({ get, sessionId });
      if (workspaceId === null) {
        return null;
      }
      try {
        const pins = await changeSessionPins({
          workspaceId,
          change: change({ now: Date.now() }),
        });
        if (pins === null) {
          throw new Error('The list of pinned sessions kept changing while it was saved');
        }
        storePins({ set, workspaceId, pins });
        return pins;
      } catch (error) {
        void get().reportError({ recovery: CHECK_STATE, title: failureTitle, error, workspaceId });
        await syncFromDatabase({ workspaceId }).catch(() => undefined);
        return null;
      }
    });

  const dragPin = async ({ sessionId, target }: DragPinParams): Promise<void> => {
    let before: ReadonlyArray<SessionPin> = EMPTY_PINS;
    const after = await apply({
      sessionId,
      failureTitle: target.kind === 'unpin' ? UNPIN_FAILURE : PLACE_FAILURE,
      change:
        ({ now }) =>
        (pins) => {
          before = pins;
          return target.kind === 'unpin'
            ? removePin({ sessionId })(pins)
            : placePin({ sessionId, beforeId: target.beforeId, now })(pins);
        },
    });
    if (after === null || isSamePins({ first: before, second: after })) {
      return;
    }
    get().undoable({
      isSilent: true,
      message: target.kind === 'unpin' ? 'Unpinned the session.' : 'Moved the pinned session.',
      conflictMessage: 'The pinned sessions changed. This move can no longer be undone.',
      undo: async () => undoPin({ sessionId, before, after }),
    });
  };

  const undoPin = async ({ sessionId, before, after }: UndoPinParams): Promise<boolean> => {
    const index = before.findIndex((pin) => pin.id === sessionId);
    let isApplied = false;
    await apply({
      sessionId,
      failureTitle: PLACE_FAILURE,
      change:
        ({ now }) =>
        (pins) => {
          isApplied = isSamePins({ first: pins, second: after });
          if (!isApplied) {
            return pins;
          }
          if (index === -1) {
            return removePin({ sessionId })(pins);
          }
          return placePin({ sessionId, beforeId: before[index + 1]?.id ?? null, now })(pins);
        },
    });
    return isApplied;
  };

  return {
    ...sessionPinsInitialState,
    loadSessionPins: ({ workspaceId }) => enqueue(() => syncFromDatabase({ workspaceId })),
    pinSession: async (sessionId) => {
      await apply({
        sessionId,
        change: ({ now }) => addPin({ sessionId, now }),
        failureTitle: "Couldn't pin the session",
      });
    },
    unpinSession: async (sessionId) => {
      await apply({
        sessionId,
        change: () => removePin({ sessionId }),
        failureTitle: UNPIN_FAILURE,
      });
    },
    moveSessionPin: async ({ sessionId, direction }) => {
      await apply({
        sessionId,
        change: () => movePin({ sessionId, direction }),
        failureTitle: PLACE_FAILURE,
      });
    },
    dragSessionPin: dragPin,
  };
};
