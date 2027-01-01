import type { MountId, ProjectId } from '@goodboy/types';
import { startPoll } from '../../shared/lib/usePoll/startPoll';
import { useAppStore } from '../../store';
import { READ_FAILED } from '../../store/slices/notifications/errorRecovery';
import { readLiveMounts, type LiveMount } from './readLiveMounts';
import { withProjectsRead } from './withProjectsRead';

export const LIVE_MOUNTS_EVERY_MS = 30_000;
export const EVERY_PROJECT_EVERY_MS = 5 * 60_000;
export const OVERLAP_READ_FAILED = "Couldn't read which branches overlap";

export type LiveMountsSnapshot = Readonly<{
  mounts: ReadonlyArray<LiveMount>;
  isLoaded: boolean;
  hasFailed: boolean;
}>;

type SubscribeParams = Readonly<{
  listener: () => void;
  mountId: MountId | null;
}>;

type ReadParams = Readonly<{
  mountIds: ReadonlyArray<MountId> | null;
}>;

type MountParams = Readonly<{
  mountId: MountId;
}>;

const EMPTY: LiveMountsSnapshot = { mounts: [], isLoaded: false, hasFailed: false };

const inFlight = new Set<number>();
const listeners = new Map<() => void, MountId | null>();
let snapshot: LiveMountsSnapshot = EMPTY;
let ticket = 0;
let isOwed = false;
let isTickQueued = false;
let lastAsked: ReadParams | null = null;
let everyProjectAt: number | null = null;
let stopPoll: (() => void) | null = null;

const emit = (): void => {
  for (const listener of [...listeners.keys()]) {
    listener();
  }
};

const readOnce = async ({ mountIds }: ReadParams): Promise<void> => {
  ticket += 1;
  const mine = ticket;
  const askedAt = Date.now();
  lastAsked = { mountIds };
  inFlight.add(mine);
  try {
    const mounts = await readLiveMounts({ mountIds }).finally(() => {
      inFlight.delete(mine);
    });
    if (mine !== ticket) {
      return;
    }
    if (mountIds === null) {
      everyProjectAt = askedAt;
    }
    snapshot = {
      mounts:
        mountIds === null
          ? mounts
          : withProjectsRead({ known: snapshot.mounts, read: mounts, mountIds }),
      isLoaded: true,
      hasFailed: false,
    };
  } catch (error) {
    if (mine !== ticket) {
      return;
    }
    snapshot = { ...snapshot, hasFailed: true };
    emit();
    void useAppStore.getState().reportError({
      recovery: READ_FAILED,
      title: OVERLAP_READ_FAILED,
      error,
      severity: 'warning',
      coalesceKey: 'overlap-read',
      retry: async () => {
        await read({ mountIds: null });
        return !snapshot.hasFailed;
      },
    });
    return;
  }
  emit();
};

const projectShownFor = ({ mountId }: MountParams): ProjectId | null =>
  snapshot.mounts.find((mount) => mount.mountId === mountId)?.projectId ?? null;

const wasAskedFor = ({ mountId }: MountParams): boolean => {
  if (lastAsked === null) {
    return false;
  }
  if (lastAsked.mountIds === null || lastAsked.mountIds.includes(mountId)) {
    return true;
  }
  const projectId = projectShownFor({ mountId });
  return (
    projectId !== null &&
    lastAsked.mountIds.some((asked) => projectShownFor({ mountId: asked }) === projectId)
  );
};

const watchedMounts = (): ReadonlyArray<MountId> =>
  [...new Set(listeners.values())].filter((mountId) => mountId !== null);

const isEveryProjectDue = (): boolean =>
  everyProjectAt === null || Date.now() - everyProjectAt >= EVERY_PROJECT_EVERY_MS;

const tick = (): void => {
  const watched = watchedMounts();
  if (inFlight.size > 0) {
    isOwed ||= watched.some((mountId) => !wasAskedFor({ mountId }));
    return;
  }
  const mountIds = isEveryProjectDue() ? null : watched;
  if (listeners.size === 0 || (mountIds !== null && mountIds.length === 0)) {
    return;
  }
  void read({ mountIds });
};

const queueTick = (): void => {
  if (isTickQueued) {
    return;
  }
  isTickQueued = true;
  queueMicrotask(() => {
    isTickQueued = false;
    tick();
  });
};

const payOwed = (): void => {
  if (!isOwed || inFlight.size > 0) {
    return;
  }
  isOwed = false;
  tick();
};

const read = ({ mountIds }: ReadParams): Promise<void> => readOnce({ mountIds }).finally(payOwed);

const stop = (): void => {
  stopPoll?.();
  stopPoll = null;
};

export const liveMounts = {
  snapshot: (): LiveMountsSnapshot => snapshot,
  refresh: (): Promise<void> => read({ mountIds: null }),
  subscribe: ({ listener, mountId }: SubscribeParams): (() => void) => {
    listeners.set(listener, mountId);
    if (stopPoll === null) {
      stopPoll = startPoll({
        run: queueTick,
        everyMs: LIVE_MOUNTS_EVERY_MS,
        gate: 'visible',
        isImmediate: true,
      });
    }
    if (mountId !== null && document.visibilityState === 'visible' && !wasAskedFor({ mountId })) {
      queueTick();
    }
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0) {
        stop();
      }
    };
  },
  reset: (): void => {
    stop();
    listeners.clear();
    ticket += 1;
    isOwed = false;
    isTickQueued = false;
    lastAsked = null;
    inFlight.clear();
    everyProjectAt = null;
    snapshot = EMPTY;
  },
};
