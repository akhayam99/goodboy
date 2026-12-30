import type { ProviderId } from '@goodboy/types';

const SCOUT_HAS_NO_COMMANDS = ['copilot'] as const satisfies ReadonlyArray<ProviderId>;

type Params = {
  readonly provider: string;
};

export const canScoutUseBrowser = ({ provider }: Params): boolean =>
  !SCOUT_HAS_NO_COMMANDS.some((candidate) => candidate === provider);
