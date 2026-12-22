import type { SessionId } from '@goodboy/types';
import { NAMES } from '../../../shared/utils/names';
import type { WorkLead } from '../../../store/slices/work/state';
import { sessionLeadOf } from './sessionLeadOf';

type Params = Readonly<{
  leads: ReadonlyArray<WorkLead>;
  sessionId: SessionId;
}>;

export const rebaseVerbLabelOf = ({ leads, sessionId }: Params): string =>
  sessionLeadOf({ leads, sessionId }) === null ? NAMES.startNewLead : NAMES.sendToLead;
