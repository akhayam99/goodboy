import { invokeCommand } from './invokeCommand';

type Params = {
  readonly path: string;
  readonly remoteUrl: string;
  readonly previousUrl: string | null;
};

export const projectUnlinkRemote = ({ path, remoteUrl, previousUrl }: Params): Promise<void> =>
  invokeCommand<void>('project_unlink_remote', { path, remoteUrl, previousUrl });
