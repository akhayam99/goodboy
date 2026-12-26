import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type OpenQuestion,
  type OpenQuestionId,
} from '@goodboy/types';
import { AUTO_SESSION } from '../../u24/autoSceneSeed';
import { RunPageScene } from '../run-page/RunPageScene';
import { runGraphSceneOf, runGraphSpansOf, type RunGraphSceneVariant } from './runGraphSceneOf';

type ExtendParams = Parameters<NonNullable<Parameters<typeof RunPageScene>[0]['extend']>>[0];

type VariantParams = {
  readonly variant: RunGraphSceneVariant;
};

const extendOf = ({ variant }: VariantParams) => {
  const extend = ({ scene }: ExtendParams) => runGraphSceneOf({ variant, scene });
  return extend;
};

const EXTENDS = {
  tree: extendOf({ variant: 'tree' }),
  long: extendOf({ variant: 'long' }),
  refused: extendOf({ variant: 'refused' }),
  retry: extendOf({ variant: 'retry' }),
  old: extendOf({ variant: 'old' }),
} as const;

const SPANS = {
  tree: runGraphSpansOf({ variant: 'tree' }),
  long: runGraphSpansOf({ variant: 'long' }),
  refused: runGraphSpansOf({ variant: 'refused' }),
  retry: runGraphSpansOf({ variant: 'retry' }),
  old: runGraphSpansOf({ variant: 'old' }),
} as const;

const CLOSED_VIEW = { openKey: null };
const STORY_VIEW = { openKey: 'delegation:delegation-rg-impl' };

const WAITING_QUESTION: OpenQuestion = {
  id: brandId<OpenQuestionId>({ value: 'mock-rg-question' }),
  sessionId: AUTO_SESSION.id,
  createdByAgentId: brandId<AgentId>({ value: 'mock-rg-debug' }),
  text: 'Should a retried Harborline credit keep its first key or get a new one?',
  suggestedAnswers: [],
  isBlocking: true,
  userAnswer: null,
  status: 'open',
  createdAt: brandId<IsoDateTime>({ value: '2026-10-13T12:18:00.000Z' }),
};

const TREE_QUESTIONS: ReadonlyArray<OpenQuestion> = [WAITING_QUESTION];
const NO_QUESTIONS: ReadonlyArray<OpenQuestion> = [];

type Props = {
  readonly variant: RunGraphSceneVariant;
  readonly theme?: 'dark' | 'light';
  readonly shownAgentKey?: string;
};

export const RunGraphScene = ({ variant, theme = 'dark', shownAgentKey }: Props) => (
  <RunPageScene
    state={variant === 'old' ? 'done' : 'working'}
    theme={theme}
    {...(shownAgentKey === undefined
      ? {}
      : { shownAgentId: brandId<AgentId>({ value: `mock-rg-${shownAgentKey}` }) })}
    extend={EXTENDS[variant]}
    turnSpans={SPANS[variant]}
    runView={variant === 'tree' || variant === 'retry' ? STORY_VIEW : CLOSED_VIEW}
    openQuestions={variant === 'tree' ? TREE_QUESTIONS : NO_QUESTIONS}
  />
);
