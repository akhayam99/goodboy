import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type OpenQuestionId,
  type ProviderRunId,
  type Session,
  type TurnEvent,
} from '@goodboy/types';
import { useAppStore } from '../../../../../../store';
import { sessionById } from '../../../../../../store/slices/sessions/sessionIndex';
import {
  LIFE_COMMANDS,
  LIFE_QUESTIONS,
  lifeSessionIdOf,
  type LifeCommand,
  type LifeQuestion,
} from './homeLifeContent';

type AgoParams = {
  readonly hours: number;
};

type Asking = Pick<LifeQuestion | LifeCommand, 'name' | 'goal' | 'role'>;

type CopyParams = {
  readonly source: Session;
  readonly asking: Asking;
};

const HOUR_MS = 3_600_000;

const isoAgo = ({ hours }: AgoParams): IsoDateTime =>
  brandId<IsoDateTime>({ value: new Date(Date.now() - hours * HOUR_MS).toISOString() });

const copyOf = ({ source, asking }: CopyParams): Session => ({
  ...source,
  id: lifeSessionIdOf({ name: asking.name }),
  goal: asking.goal,
});

const agentIdOf = ({ name }: Pick<Asking, 'name'>): AgentId =>
  brandId<AgentId>({ value: `scene-agent-${name}` });

const runIdOf = ({ name }: Pick<Asking, 'name'>): ProviderRunId =>
  brandId<ProviderRunId>({ value: `scene-run-${name}` });

const requestOf = ({ name, command, hoursAgo }: LifeCommand): TurnEvent => ({
  kind: 'permission_request',
  runId: runIdOf({ name }),
  toolUseId: `scene-tool-${name}`,
  toolName: 'Bash',
  input: { command },
  at: isoAgo({ hours: hoursAgo }),
});

export const seedHomeLife = (): void => {
  const state = useAppStore.getState();
  const plain = sessionById(state.sessions, lifeSessionIdOf({ name: 'notify-backoff' }));
  const reviewed = lifeSessionIdOf({ name: 'admin-pagination' });
  const [question] = Object.values(state.sessionOpenQuestions).flat();
  const [worker] = Object.values(state.sessionPhaseRuns).flat();
  if (plain === undefined || question === undefined || worker === undefined) {
    return;
  }
  const asking = [...LIFE_QUESTIONS, ...LIFE_COMMANDS];
  const review = state.sessionGithub[reviewed];
  const reviewPr = review?.pr ?? null;
  useAppStore.setState({
    sessions: [
      ...state.sessions,
      ...asking.map((entry) => copyOf({ source: plain, asking: entry })),
    ],
    sessionOpenQuestions: {
      [plain.id]: [{ ...question, selectMode: 'many' }],
      ...Object.fromEntries(
        LIFE_QUESTIONS.map(({ name, text, answers, recommended, hoursAgo }) => [
          lifeSessionIdOf({ name }),
          [
            {
              ...question,
              id: brandId<OpenQuestionId>({ value: `scene-question-${name}` }),
              sessionId: lifeSessionIdOf({ name }),
              createdByAgentId: agentIdOf({ name }),
              text,
              suggestedAnswers: answers,
              recommendedAnswer: recommended,
              createdAt: isoAgo({ hours: hoursAgo }),
            },
          ],
        ]),
      ),
    },
    sessionPhaseRuns: {
      ...state.sessionPhaseRuns,
      ...Object.fromEntries(
        asking.map(({ name, role }) => [
          lifeSessionIdOf({ name }),
          [
            {
              ...worker,
              id: agentIdOf({ name }),
              runId: runIdOf({ name }),
              sessionId: lifeSessionIdOf({ name }),
              kind: role,
            },
          ],
        ]),
      ),
    },
    agentTurnState: {
      ...state.agentTurnState,
      ...Object.fromEntries(
        asking.map(({ name, hoursAgo }) => [
          agentIdOf({ name }),
          LIFE_COMMANDS.some((entry) => entry.name === name)
            ? {
                kind: 'blocked' as const,
                runId: runIdOf({ name }),
                blockedAt: isoAgo({ hours: hoursAgo }),
              }
            : { kind: 'idle' as const },
        ]),
      ),
    },
    transcripts: {
      ...state.transcripts,
      ...Object.fromEntries(
        LIFE_COMMANDS.map((entry) => [agentIdOf({ name: entry.name }), [requestOf(entry)]]),
      ),
    },
    ...(review !== undefined &&
      reviewPr !== null && {
        sessionGithub: {
          ...state.sessionGithub,
          [reviewed]: {
            ...review,
            pr: { ...reviewPr, reviewDecision: 'changes_requested' as const },
          },
        },
        mountGithub: Object.fromEntries(
          Object.entries(state.mountGithub).map(([mountId, entry]) => [
            mountId,
            entry.pr?.number === reviewPr.number
              ? { ...entry, pr: { ...entry.pr, reviewDecision: 'changes_requested' as const } }
              : entry,
          ]),
        ),
      }),
  });
};
