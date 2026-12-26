import type { IntegrationCredentialId } from '@goodboy/types';
import { invokeCommand } from '../../../shared/lib/invokeCommand';
import type { LinearViewer } from './client';

type ProofIssue = {
  readonly identifier: string;
  readonly title: string;
};

export type LinearKeyProof = {
  readonly viewer: LinearViewer;
  readonly issues: ReadonlyArray<ProofIssue>;
};

type Params = {
  readonly credentialId: IntegrationCredentialId;
  readonly token: string | null;
};

export const linearKeyProof = ({ credentialId, token }: Params): Promise<LinearKeyProof> =>
  invokeCommand<LinearKeyProof>('linear_key_proof', { credentialId, token });
