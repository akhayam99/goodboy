import type { SessionAttentionReason } from '@goodboy/types';
import type { AttentionReason } from '../contract/vocabulary';

type Params = {
  readonly reason: SessionAttentionReason;
};

export const phoneReasonOf = ({ reason }: Params): AttentionReason =>
  reason === 'browser-ask' ? 'needs-approval' : reason;
