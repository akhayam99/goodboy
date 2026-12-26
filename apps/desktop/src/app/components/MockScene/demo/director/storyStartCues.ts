import type { ProviderId } from '@goodboy/types';
import { STORY_CAST } from '../../scenes/story/storyCast';
import { STORY_LEAD } from '../../scenes/story/storyContent';
import { storyProvidersOf } from '../../scenes/story/storyProvidersOf';
import { STORY_SESSION_ID } from '../../scenes/story/storySessionId';
import {
  STORY_ROOT_ID,
  STORY_ROOT_RUN,
  pickStoryAnswer,
  storyQuestionOf,
} from '../../scenes/story/storyWorld';
import type { DemoCue } from './directorTypes';
import { endStoryLead } from './endStoryLead';
import { finishStoryPart } from './finishStoryPart';
import { patchStoryPhase } from './patchStoryPhase';
import { showStoryRun } from './showStoryRun';
import { startAgentTurn } from './startAgentTurn';
import { startStoryLead } from './startStoryLead';
import { startStoryPart } from './startStoryPart';
import { storyRunIdOf } from './storyRunIdOf';
import { storyToolCues } from './storyToolCues';
import { textCues } from './textCues';

type StoreParams = {
  readonly store: Parameters<DemoCue['apply']>[0]['store'];
};

const LEAD_THINK_AT_MS = 200;
const LEAD_TEXT_AT_MS = 500;
const LOOK_AT_MS = 1100;
const FOUND_AT_MS = 2200;
const ASKING_AT_MS = 2400;
const ASKED_AT_MS = 2950;

const firstOf = ({ store }: StoreParams): ProviderId =>
  storyProvidersOf({ state: store.getState() }).first;

export const storyStartCues = (): ReadonlyArray<DemoCue> => {
  const lookRun = storyRunIdOf({ label: 'look' });
  const askRun = storyRunIdOf({ label: 'asking' });
  return [
    {
      atMs: LEAD_THINK_AT_MS,
      apply: ({ store, at }) => {
        startAgentTurn({
          store,
          sessionId: STORY_SESSION_ID,
          agentId: STORY_ROOT_ID,
          runId: STORY_ROOT_RUN,
          at,
        });
        patchStoryPhase({ store, phase: 'deciding' });
      },
    },
    ...textCues({
      atMs: LEAD_TEXT_AT_MS,
      agentId: STORY_ROOT_ID,
      runId: STORY_ROOT_RUN,
      text: STORY_LEAD.first,
      maxSpanMs: LOOK_AT_MS - LEAD_TEXT_AT_MS,
    }),
    {
      atMs: LOOK_AT_MS,
      apply: ({ store, at }) => {
        startStoryPart({ store, at, part: 'look', runId: lookRun, provider: firstOf({ store }) });
        endStoryLead({ store, at, runId: STORY_ROOT_RUN });
      },
    },
    ...storyToolCues({
      startMs: LOOK_AT_MS + 200,
      endMs: FOUND_AT_MS - 200,
      agentId: STORY_CAST.look.id,
      runId: lookRun,
      command: 'rg -n "deliveryId" payments-api/src',
      output: 'payments-api/src/webhooks/applyWebhook.ts',
    }),
    {
      atMs: FOUND_AT_MS,
      apply: ({ store, at }) => {
        finishStoryPart({ store, at, part: 'look', runId: lookRun, provider: firstOf({ store }) });
        startStoryLead({ store, at, runId: askRun, read: 'results' });
      },
    },
    ...textCues({
      atMs: ASKING_AT_MS,
      agentId: STORY_ROOT_ID,
      runId: askRun,
      text: STORY_LEAD.asking,
      maxSpanMs: ASKED_AT_MS - ASKING_AT_MS,
    }),
    {
      atMs: ASKED_AT_MS,
      apply: ({ store, at }) => {
        endStoryLead({ store, at, runId: askRun });
        store.setState((current) => ({
          sessionOpenQuestions: {
            ...current.sessionOpenQuestions,
            [STORY_SESSION_ID]: [storyQuestionOf({ at })],
          },
        }));
        pickStoryAnswer();
        showStoryRun({ store });
      },
    },
  ];
};
