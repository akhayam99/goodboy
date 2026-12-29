import { brandId, type Session, type SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../../store';
import { placePin, removePin } from '../../../../../../store/slices/session-pins/pinsChanges';
import { NOW } from '../../activityRunSeed';
import { sceneParam } from '../../audit/sceneParams';
import { seedChrome } from '../header/chromeSeed';

const PINNED_GOALS = [
  'Retry the payout webhook',
  'Reconcile the ledger-core export before the Harborline quarter closes',
  'Rate limit notify-relay',
] as const;

const OPEN_GOALS = [
  'Duplicate ledger lines',
  'Walk through the settlement of Northwind without losing the entries already matched',
  'Rename the refund codes',
  'Payment receipts for Acme',
  'Cascadia invoice totals',
  'Split the payments-api client',
] as const;

const PINS_PARAM = 'pins';
const OPEN_PARAM = 'open';

type CountParams = {
  readonly key: string;
  readonly fallback: number;
};

const countOf = ({ key, fallback }: CountParams): number => {
  const value = sceneParam({ key });
  return value === null ? fallback : Number(value);
};

type SessionParams = {
  readonly base: Session;
  readonly name: string;
  readonly goals: ReadonlyArray<string>;
  readonly index: number;
};

const dragSessionOf = ({ base, name, goals, index }: SessionParams): Session => {
  const goal = goals[index % goals.length] ?? name;
  return {
    ...base,
    id: brandId<SessionId>({ value: `sidebar-drag-${name}-${index + 1}` }),
    goal: index < goals.length ? goal : `${goal} ${index + 1}`,
    workflowRuns: [],
    ...(index % 3 !== 0 && { state: { kind: 'idle', lastActivityAt: NOW } }),
  };
};

export const seedSidebarDrag = (): Session => {
  const base = seedChrome();
  const { workspaceId } = base;
  const pinned = Array.from(
    { length: countOf({ key: PINS_PARAM, fallback: PINNED_GOALS.length }) },
    (_, index) => dragSessionOf({ base, name: 'pin', goals: PINNED_GOALS, index }),
  );
  const open = Array.from(
    { length: countOf({ key: OPEN_PARAM, fallback: OPEN_GOALS.length }) },
    (_, index) => dragSessionOf({ base, name: 'open', goals: OPEN_GOALS, index }),
  );
  const current = open[0] ?? pinned[0] ?? base;
  useAppStore.setState((state) => ({
    sessions: [...pinned, ...open],
    currentSessionId: brandId<SessionId>({ value: current.id }),
    boardReady: true,
    switchingToWorkspaceId: null,
    sessionPins: {
      ...state.sessionPins,
      [workspaceId]: pinned.map((session, index) => ({
        id: brandId<SessionId>({ value: session.id }),
        at: index + 1,
      })),
    },
    dragSessionPin: async ({ sessionId, target }) => {
      const change =
        target.kind === 'unpin'
          ? removePin({ sessionId })
          : placePin({ sessionId, beforeId: target.beforeId, now: Date.now() });
      useAppStore.setState((latest) => ({
        sessionPins: {
          ...latest.sessionPins,
          [workspaceId]: change(latest.sessionPins[workspaceId] ?? []),
        },
      }));
    },
  }));
  return current;
};
