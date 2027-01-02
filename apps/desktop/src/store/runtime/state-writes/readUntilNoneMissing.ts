import type { SessionId } from '@goodboy/types';

const MAX_ROUNDS = 5;

type ReadParams = {
  readonly sessionIds: ReadonlyArray<SessionId>;
};

type Params = {
  readonly missing: () => ReadonlyArray<SessionId>;
  readonly read: (params: ReadParams) => Promise<void>;
};

export const readUntilNoneMissing = async ({ missing, read }: Params): Promise<void> => {
  for (let round = 0; round < MAX_ROUNDS; round += 1) {
    const sessionIds = missing();
    if (sessionIds.length === 0) {
      return;
    }
    await read({ sessionIds });
  }
};
