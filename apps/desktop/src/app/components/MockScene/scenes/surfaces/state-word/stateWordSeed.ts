import {
  brandId,
  type Agent,
  type AgentId,
  type MountId,
  type OpenQuestion,
  type OpenQuestionId,
  type SessionId,
} from '@goodboy/types';
import { useAppStore } from '../../../../../../store';
import { sessionPlace } from '../../../../../../store/slices/navigation/place';
import { applyDocumentTheme } from '../../../../../../shared/lib/theme';
import { sceneParam } from '../../audit/sceneParams';
import { sceneClock } from '../../../sceneClock';

export type StateWordKind = 'reply' | 'replies' | 'question' | 'checks';

type Params = {
  readonly kind: StateWordKind;
};

type ReplyParams = {
  readonly slug: string;
  readonly ordinal: number;
  readonly kind: string;
  readonly name: string;
  readonly finishedAt: string;
  readonly provider: Agent['providerOverride'];
  readonly model: string;
  readonly outputSummary: string;
};

export const STATE_WORD_SESSION_ID = brandId<SessionId>({
  value: 'mock-board-session-admin-pagination',
});

export const STATE_WORD_FAILED_MOUNT_ID = brandId<MountId>({
  value: 'mount-fixture-notify-relay-hl/surface-retry-state',
});

const clock = sceneClock({ anchor: '2026-10-18T10:30:00.000Z' });

type AgentIdParams = {
  readonly slug: string;
};

export const stateWordAgentIdOf = ({ slug }: AgentIdParams): AgentId =>
  brandId<AgentId>({ value: `mock-state-word-${slug}` });

const replyOf = ({ slug, finishedAt, provider, model, ...rest }: ReplyParams): Agent => ({
  ...rest,
  id: stateWordAgentIdOf({ slug }),
  sessionId: STATE_WORD_SESSION_ID,
  status: 'completed',
  providerOverride: provider,
  modelOverride: model,
  startedAt: clock.iso({ at: '2026-10-18T06:40:00.000Z' }),
  completedAt: clock.iso({ at: finishedAt }),
  lastFinishedAt: clock.iso({ at: finishedAt }),
});

const SCRIBE = replyOf({
  slug: 'scribe',
  ordinal: 1,
  kind: 'scribe',
  name: 'Write the note for support',
  finishedAt: '2026-10-18T07:28:00.000Z',
  provider: 'anthropic',
  model: 'claude-sonnet-5',
  outputSummary:
    'The note for support is ready. It says which merchants got a **second credit**, how the reversal reads on their statement, and what to answer when they ask why the balance moved twice.',
});

const OTHERS: ReadonlyArray<Agent> = [
  replyOf({
    slug: 'tester',
    ordinal: 2,
    kind: 'tester',
    name: 'Cover the retried delivery',
    finishedAt: '2026-10-18T07:12:00.000Z',
    provider: 'codex',
    model: 'gpt-5.5',
    outputSummary: 'Three tests cover a delivery retried after a timeout.',
  }),
  replyOf({
    slug: 'reviewer',
    ordinal: 3,
    kind: 'reviewer',
    name: 'Read the dedupe change',
    finishedAt: '2026-10-18T06:58:00.000Z',
    provider: 'anthropic',
    model: 'claude-sonnet-5',
    outputSummary: 'The unique index is safe to add while the service runs.',
  }),
];

const QUESTION: OpenQuestion = {
  id: brandId<OpenQuestionId>({ value: 'mock-state-word-question' }),
  sessionId: STATE_WORD_SESSION_ID,
  createdByAgentId: SCRIBE.id,
  text: 'Should the note go to every merchant, or only to the 214 who got the second credit?',
  suggestedAnswers: ['Every merchant', 'Only the 214'],
  recommendedAnswer: 'Only the 214',
  isBlocking: false,
  userAnswer: null,
  status: 'open',
  createdAt: clock.iso({ at: '2026-10-18T09:52:00.000Z' }),
};

const agentsOf = ({ kind }: Params): ReadonlyArray<Agent> => {
  if (kind === 'reply') {
    return [SCRIBE];
  }
  if (kind === 'replies') {
    return [SCRIBE, ...OTHERS];
  }
  const { lastFinishedAt } = SCRIBE;
  return [{ ...SCRIBE, ...(lastFinishedAt == null ? {} : { lastViewedAt: lastFinishedAt }) }];
};

export const stateWordSeed =
  ({ kind }: Params) =>
  (): void => {
    applyDocumentTheme({ theme: sceneParam({ key: 'theme' }) === 'light' ? 'light' : 'dark' });
    useAppStore.setState((state) => {
      const failed = state.mountGithub[STATE_WORD_FAILED_MOUNT_ID];
      return {
        currentSessionId: STATE_WORD_SESSION_ID,
        sessionPhaseRuns: {
          ...state.sessionPhaseRuns,
          [STATE_WORD_SESSION_ID]: agentsOf({ kind }),
        },
        sessionOpenQuestions: {
          ...state.sessionOpenQuestions,
          [STATE_WORD_SESSION_ID]: kind === 'question' ? [QUESTION] : [],
        },
        ...(kind === 'checks' && failed?.pr != null
          ? {
              mountGithub: {
                ...state.mountGithub,
                [STATE_WORD_FAILED_MOUNT_ID]: {
                  ...failed,
                  pr: { ...failed.pr, checks: 'failure' as const },
                },
              },
            }
          : {}),
      };
    });
    const { navigate } = useAppStore.getInitialState();
    useAppStore.setState({ navigate });
    navigate({ to: sessionPlace({ sessionId: STATE_WORD_SESSION_ID }), mode: 'replace' });
  };
