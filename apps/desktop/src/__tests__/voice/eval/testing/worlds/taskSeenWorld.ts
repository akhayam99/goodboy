import type { SentryIssue } from '../../../../../features/integrations/sentry/client';
import { aSentryIssue } from '../../../../../features/voice/tasks/testing/aSentryIssue';
import { trackerBindingsOf } from '../../../../../features/voice/tasks/testing/trackerBindingsOf';
import { trackerRecordOf } from '../../../../../features/voice/tasks/testing/trackerRecordOf';
import { linearTaskOf } from '../../../../../test/storyHarness/linearTaskOf';
import type { EvalCase } from '../../voiceEvalTypes';
import type { evalFixture } from '../evalWorld';
import type { CaseWorld } from './caseWorld';

type Params = {
  readonly fx: ReturnType<typeof evalFixture>;
  readonly evalCase: EvalCase;
};

type SentryArgs = {
  readonly query?: string | null;
};

const CASE_PREFIX = 'tasks-';
const HELD_ERRORS = 25;
const AT = '2026-12-15T09:00:00.000Z';

const CARD_ERROR: SentryIssue = aSentryIssue({
  id: '900',
  title: "TypeError: Cannot read properties of undefined (reading 'amount')",
  culprit: 'src/payouts/PayoutCard.tsx in renderTotal',
  count: '412',
  userCount: 38,
});

export const taskSeenWorld = ({ fx, evalCase }: Params): CaseWorld | null => {
  if (!evalCase.id.startsWith(CASE_PREFIX)) {
    return null;
  }
  return {
    state: {
      workspaceIntegrations: {
        [fx.workspace.id]: trackerBindingsOf({ workspaceId: fx.workspace.id }).filter(
          ({ provider }) => provider === 'linear' || provider === 'sentry',
        ),
      },
      projectSentryLinks: { [fx.workspace.id]: [] },
      githubStatus: { mode: 'absent', available: false },
      trackerSources: {
        [fx.workspace.id]: {
          linear: {
            fetchedAt: Date.now(),
            records: [
              linearTaskOf({
                id: 'lin-42',
                identifier: 'NW-42',
                title: 'New payouts card',
                updatedAt: AT,
                isAssigned: false,
              }),
              linearTaskOf({
                id: 'lin-43',
                identifier: 'NW-43',
                title: 'Export the ledger to Cascadia',
                updatedAt: AT,
              }),
            ],
          },
          sentry: {
            fetchedAt: Date.now(),
            records: Array.from({ length: HELD_ERRORS }, (_unused, index) =>
              trackerRecordOf({
                sentry: aSentryIssue({ id: String(index), title: `Relay ${index} timed out` }),
              }),
            ),
          },
        },
      },
    },
    invoke: {
      linear_search_issues: () => [],
      linear_fetch_issue_comments: () => [],
      sentry_fetch_issues: ({ query }: SentryArgs = {}) => ({
        issues: /payout|payment/iu.test(query ?? '') ? [CARD_ERROR] : [],
        next_cursor: null,
      }),
      sentry_fetch_issue_detail: () => ({
        title: CARD_ERROR.title,
        culprit: CARD_ERROR.culprit,
        frames: [
          { filename: 'src/payouts/Ledger.tsx', function: 'Ledger', line_no: 18, in_app: true },
          {
            filename: 'src/payouts/PayoutCard.tsx',
            function: 'renderTotal',
            line_no: 42,
            in_app: true,
          },
        ],
      }),
    },
    warm: async () => undefined,
  };
};
