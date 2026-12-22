import type { SessionId } from '@goodboy/types';
import { NAMES } from '../../../shared/utils/names';
import type { SessionLeadState } from './sessionLeadOf';
import { sessionLeadOf } from './sessionLeadOf';

type Params = Readonly<{
  state: SessionLeadState;
  sessionId: SessionId;
}>;

export const rebaseVerbLabelOf = ({ state, sessionId }: Params): string =>
  sessionLeadOf({ state, sessionId }) === null ? NAMES.startNewLead : NAMES.sendToLead;
