import { refreshEveryGithubConnection } from './refreshGithubConnection';
import type { GetFn } from './types';

type Params = {
  readonly get: GetFn;
};

export const settleGithubSignIn =
  ({ get }: Params) =>
  async (): Promise<void> => {
    await refreshEveryGithubConnection({ get });
    void get().sweepRequests();
    void get().meetToolNeeds({ workspaceId: null, tool: 'github' });
  };
