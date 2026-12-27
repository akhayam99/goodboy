import type { WorkspaceId } from '@goodboy/types';
import type { GithubRight } from '../integrations/github/signIn';
import type { ToolConnectProps } from './toolConnectProps';

export type GithubConnectProps = Omit<ToolConnectProps, 'workspaceId' | 'need'> & {
  readonly workspaceId: WorkspaceId | null;
  readonly repo: string | null;
  readonly right: GithubRight | null;
  readonly shouldAskAtOnce: boolean;
};
