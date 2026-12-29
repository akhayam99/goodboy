import type { IntegrationDraft } from '@goodboy/types';

type Params = {
  readonly draft: Pick<IntegrationDraft, 'verb'>;
};

export const slackUnsureTextOf = ({ draft }: Params): string =>
  draft.verb === 'reaction-add'
    ? "Slack didn't answer. It may have been added."
    : "Slack didn't answer. It may have been sent.";
