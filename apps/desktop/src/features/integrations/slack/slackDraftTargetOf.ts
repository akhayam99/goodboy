import type { IntegrationDraft } from '@goodboy/types';

type Params = {
  readonly draft: Pick<IntegrationDraft, 'target' | 'verb'>;
};

export type SlackDraftTarget =
  | {
      readonly kind: 'reply';
      readonly channelId: string;
      readonly threadTs: string;
    }
  | {
      readonly kind: 'reaction';
      readonly channelId: string;
      readonly messageTs: string;
    };

export const slackDraftTargetOf = ({ draft }: Params): SlackDraftTarget | null => {
  const channelId = draft.target.channelId ?? '';
  const threadTs = draft.target.threadTs ?? '';
  const messageTs = draft.target.messageTs ?? '';
  if (channelId === '') {
    return null;
  }
  if (draft.verb === 'reaction-add') {
    return messageTs === '' ? null : { kind: 'reaction', channelId, messageTs };
  }
  if (draft.verb === 'reply') {
    return threadTs === '' ? null : { kind: 'reply', channelId, threadTs };
  }
  return null;
};
