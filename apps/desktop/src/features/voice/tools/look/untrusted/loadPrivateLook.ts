import type { WorkspaceId } from '@goodboy/types';
import { consentAskOf } from '../../../privateReads/consentAskOf';
import { isReadConnected } from '../../../privateReads/isReadConnected';
import { noReaderLineOf } from '../../../privateReads/noReaderLineOf';
import { privateReadOf } from '../../../privateReads/privateReadOf';
import { PRIVATE_READS } from '../../../privateReads/PRIVATE_READS';
import { readConsentOf } from '../../../privateReads/readConsentOf';
import { readersOf } from '../../../privateReads/readersOf';
import { lookKeyOf } from './lookKeyOf';
import { notAvailableOf } from './notAvailableOf';
import { phraseReadsOf } from './phraseReadsOf';
import { PRIVATE_LOOKS } from './PRIVATE_LOOKS';
import type { PrivateLookParams } from './privateLookTypes';

type Params = Omit<PrivateLookParams, 'workspaceId'> & {
  readonly tool: string;
  readonly workspaceId: WorkspaceId | null;
};

type ReasonParams = Pick<Params, 'tool' | 'state' | 'workspaceId'>;

const NO_WORKSPACE = 'Open a workspace first.';

const closedReasonOf = ({ tool, state, workspaceId }: ReasonParams): string | null => {
  const read = privateReadOf({ tool });
  const consent = read === null ? null : PRIVATE_READS[read].consent;
  if (read === null || consent === null || workspaceId === null) {
    return NO_WORKSPACE;
  }
  if (!isReadConnected({ read, state, workspaceId })) {
    return null;
  }
  const readers = readersOf({ state, workspaceId });
  if (readers.length === 0) {
    return PRIVATE_READS[read].noReader;
  }
  const raw = state.settings[consent.settingKey];
  const { kind } = consentAskOf({ consent: readConsentOf({ raw }), readers });
  if (kind === 'none') {
    return null;
  }
  return kind === 'refused' ? noReaderLineOf({ reads: [read] }) : consent.ask;
};

export const loadPrivateLook = async ({
  tool,
  workspaceId,
  ...lookParams
}: Params): Promise<void> => {
  const { args, handles, state } = lookParams;
  const { results } = phraseReadsOf({ handles });
  const key = lookKeyOf({ tool, args });
  results.delete(key);
  const reason = closedReasonOf({ tool, state, workspaceId });
  if (reason !== null || workspaceId === null) {
    results.set(key, notAvailableOf({ source: tool, reason: reason ?? NO_WORKSPACE }));
    return;
  }
  const look = await PRIVATE_LOOKS.get(tool)?.();
  if (look !== undefined) {
    results.set(key, await look({ ...lookParams, workspaceId }));
  }
};
