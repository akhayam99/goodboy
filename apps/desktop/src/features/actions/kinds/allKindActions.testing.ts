import type { ActionDefinition } from '../types';

type KindParams = {
  readonly value: unknown;
};

const kindActionsOf = ({ value }: KindParams): ReadonlyArray<ActionDefinition<never>> => {
  if (typeof value !== 'object' || value === null || !('noun' in value) || !('actions' in value)) {
    return [];
  }
  return Array.isArray(value.actions) ? value.actions : [];
};

const modules = import.meta.glob<Record<string, unknown>>(
  ['./*.ts', '!./*.test.ts', '!./*.testing.ts'],
  { eager: true },
);

export const allKindActions = (): ReadonlyArray<ActionDefinition<never>> =>
  Object.values(modules).flatMap((exported) =>
    Object.values(exported).flatMap((value) => kindActionsOf({ value })),
  );
