import type { AgentRole, OverrideSettings } from '@goodboy/types';

type Params = {
  readonly overrides: OverrideSettings | undefined;
};

export type PagePins = {
  readonly roles: ReadonlyArray<AgentRole>;
  readonly pinCount: number;
};

export const pagePinsOf = ({ overrides }: Params): PagePins => {
  const roles = Object.keys(overrides?.roleModels ?? {}).filter(
    (role): role is AgentRole => role !== 'auto',
  );
  return {
    roles,
    pinCount: roles.length + Object.keys(overrides?.taskModels ?? {}).length,
  };
};
