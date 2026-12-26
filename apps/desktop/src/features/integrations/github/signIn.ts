import type { WorkspaceId } from '@goodboy/types';
import { invokeCommand } from '../../../shared/lib/invokeCommand';

export type GithubRight = 'workflow' | 'repo';

export type GithubSignInTicket = {
  readonly runId: string;
  readonly code: string;
  readonly url: string;
  readonly isShared: boolean;
};

export type GithubSignInOutcome =
  'done' | 'expired' | 'denied' | 'otherAccount' | 'noAnswer' | 'failed' | 'cancelled';

export type GithubAccountProof = {
  readonly user: string;
  readonly name: string | null;
  readonly scopes: ReadonlyArray<string> | null;
  readonly repo: { readonly name: string; readonly canPush: boolean } | null;
  readonly issueCount: number | null;
  readonly issues: ReadonlyArray<{ readonly number: number; readonly title: string }>;
};

export type GhInstallWay = 'homebrew' | 'page';

type StartParams = {
  readonly right: GithubRight | null;
};

type RunParams = {
  readonly runId: string;
};

type ProofParams = {
  readonly workspaceId: WorkspaceId | null;
  readonly token: string | null;
  readonly repo: string | null;
};

export const ghSignInStart = ({ right }: StartParams): Promise<GithubSignInTicket> =>
  invokeCommand<GithubSignInTicket>('gh_sign_in_start', { right });

export const ghSignInWait = ({ runId }: RunParams): Promise<GithubSignInOutcome> =>
  invokeCommand<GithubSignInOutcome>('gh_sign_in_wait', { runId });

export const ghSignInCancel = ({ runId }: RunParams): Promise<void> =>
  invokeCommand<void>('gh_sign_in_cancel', { runId });

export const ghAccountProof = ({
  workspaceId,
  token,
  repo,
}: ProofParams): Promise<GithubAccountProof> =>
  invokeCommand<GithubAccountProof>('gh_account_proof', { workspaceId, token, repo });

export const ghInstallWay = (): Promise<GhInstallWay> =>
  invokeCommand<GhInstallWay>('gh_install_way');

export const ghInstall = (): Promise<boolean> => invokeCommand<boolean>('gh_install');
