import type { IntegrationCredentialId } from '@goodboy/types';
import { invokeCommand } from '../../../shared/lib/invokeCommand';
import type { SlackConnection } from './client';

export type SlackTokenProof = {
  readonly connection: SlackConnection;
  readonly scopes: ReadonlyArray<string> | null;
};

type Params = {
  readonly credentialId: IntegrationCredentialId;
  readonly userToken: string | null;
};

export const slackTokenProof = ({ credentialId, userToken }: Params): Promise<SlackTokenProof> =>
  invokeCommand<SlackTokenProof>('slack_token_proof', { credentialId, userToken });
