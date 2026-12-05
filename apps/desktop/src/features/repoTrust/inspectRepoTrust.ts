import { invokeCommand } from '../../shared/lib/invokeCommand';
import type { RepoInspection } from './types';

type Params = {
  readonly path: string;
};

export const inspectRepoTrust = ({ path }: Params): Promise<RepoInspection> =>
  invokeCommand<RepoInspection>('repo_trust_inspect', { path });
