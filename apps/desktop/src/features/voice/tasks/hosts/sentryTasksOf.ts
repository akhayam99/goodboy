import { adaptSentryIssues } from '../../../inbox/adapters/sentry';
import { sentryFetchIssues } from '../../../integrations/sentry/client';
import type { HostParams, HostRead, TaskStateAsk } from '../types';
import { firstFound } from './firstFound';
import { NoPlaceError } from './NoPlaceError';
import { readPlaces } from './readPlaces';

type FieldParams = {
  readonly field: string;
};

const PAGE = 25;
const PLACES_OF_CODE = ['stack.filename', 'transaction'];
const STATE_WORD: Readonly<Record<TaskStateAsk, string>> = {
  open: 'is:unresolved',
  done: 'is:resolved',
  all: '',
};

export const sentryTasksOf = async ({
  scope,
  ask,
  isMine,
  timeUp,
}: HostParams): Promise<HostRead> => {
  if (scope.sentryProjects.length === 0) {
    throw new NoPlaceError('Sentry has no project here');
  }
  const kept = [STATE_WORD[ask.state], isMine ? 'assigned:me' : ''].filter((part) => part !== '');
  const wordings =
    ask.phrases.length === 0
      ? [[kept.join(' ')]]
      : ask.phrases.flatMap(({ stems }) => {
          const queryOf = ({ field }: FieldParams): string =>
            [...kept, ...stems.map((stem) => `${field}:"*${stem}*"`)].join(' ');
          return [
            [queryOf({ field: 'message' })],
            PLACES_OF_CODE.map((field) => queryOf({ field })),
          ];
        });
  return firstFound({
    wordings,
    read: async ({ wording: queries }) => {
      const pages = await Promise.all(
        queries.map((query) =>
          readPlaces({
            places: scope.sentryProjects,
            pageSize: PAGE,
            timeUp,
            read: async ({ place: project }) =>
              (await sentryFetchIssues(scope.workspaceId, query, undefined, undefined, project))
                .issues,
          }),
        ),
      );
      const issues = new Map(pages.flatMap(({ found }) => found).map((issue) => [issue.id, issue]));
      return {
        records: adaptSentryIssues({
          rows: [...issues.values()].map((issue) => ({ issue, sessionId: null })),
        }),
        isPartial: scope.hasUnreadLinks || pages.some(({ isPartial }) => isPartial),
        unread: pages.find((page) => page.unread !== null)?.unread ?? null,
      };
    },
  });
};
