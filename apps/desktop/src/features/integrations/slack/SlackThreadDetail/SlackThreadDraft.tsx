import type { IntegrationDraft } from '@goodboy/types';
import { Notice } from '@goodboy/ui';
import { isSlackDraftUnsure } from '../isSlackDraftUnsure';
import { SlackDraftAnswerRow } from '../SlackDraftAnswerRow';
import { slackUnsureTextOf } from '../slackUnsureTextOf';

type Props = {
  readonly draft: IntegrationDraft;
  readonly isLimitShown: boolean;
};

export const SlackThreadDraft = ({ draft, isLimitShown }: Props) => {
  const isUnsure = isSlackDraftUnsure({ draft });

  return (
    <Notice
      tone={isUnsure ? 'warning' : 'info'}
      placement="inline"
      title={isUnsure ? slackUnsureTextOf({ draft }) : 'Drafted by an agent'}
      body={draft.body}
    >
      <SlackDraftAnswerRow draft={draft} body={draft.body} isLimitShown={isLimitShown} />
    </Notice>
  );
};
