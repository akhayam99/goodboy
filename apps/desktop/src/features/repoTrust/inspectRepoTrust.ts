import { invokeCommand } from '../../shared/lib/invokeCommand';
import type { RepoInspection } from './types';

type Params = {
  readonly path: string;
  readonly isNewFolder?: boolean;
};

export const inspectRepoTrust = ({ path, isNewFolder = false }: Params): Promise<RepoInspection> =>
  invokeCommand<RepoInspection>('repo_trust_inspect', { path, isNewFolder });
