import type { SessionId, IntegrationDraft } from '@goodboy/types';

export type SlackDraftsState = {
  readonly sessionSlackDrafts: Readonly<Record<SessionId, ReadonlyArray<IntegrationDraft>>>;
  readonly slackDraftsRevision: number;
};

export const slackDraftsInitialState: SlackDraftsState = {
  sessionSlackDrafts: {},
  slackDraftsRevision: 0,
};
