import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../../store';

type Params = {
  readonly fromId: SessionId;
  readonly toId: SessionId;
  readonly goal: string;
};

type KeyedParams = {
  readonly value: unknown;
  readonly id: string;
};

const isKeyed = ({ value, id }: KeyedParams): boolean =>
  typeof value === 'object' && value !== null && !Array.isArray(value) && id in value;

type RecordParams = {
  readonly value: unknown;
};

const recordOf = ({ value }: RecordParams): Record<string, unknown> =>
  typeof value === 'object' && value !== null ? Object.fromEntries(Object.entries(value)) : {};

export const cloneSessionSeed = ({ fromId, toId, goal }: Params): void => {
  const state = useAppStore.getState();
  const patch = Object.fromEntries(
    Object.entries(state)
      .filter(([, value]) => isKeyed({ value, id: fromId }))
      .map(([key, value]) => {
        const record = recordOf({ value });
        return [key, { ...record, [toId]: record[toId] ?? record[fromId] }];
      }),
  );
  useAppStore.setState(patch);
  useAppStore.setState((current) => ({
    sessionSlots: {
      ...current.sessionSlots,
      [toId]: (current.sessionSlots[toId] ?? []).map((slot) =>
        slot.key === 'goal' ? { ...slot, value: goal } : slot,
      ),
    },
  }));
};
