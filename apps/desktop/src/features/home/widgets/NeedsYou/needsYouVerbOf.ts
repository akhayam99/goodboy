import type { SessionAttentionReason } from '@goodboy/types';

type Params = {
  readonly reason: SessionAttentionReason | null;
};

export const needsYouVerbOf = ({ reason }: Params): string => {
  if (reason === 'open-question') {
    return 'Answer';
  }
  if (reason === 'needs-approval') {
    return 'Read the request';
  }
  if (reason === 'browser-ask') {
    return 'Open the tab';
  }
  return reason === 'plan-approval' ? 'Review plan' : 'Open the session';
};
