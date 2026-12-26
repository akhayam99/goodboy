import type { ProviderId } from '@goodboy/types';
import { nowIso } from '../../../../../store/slices/project-mounts/nowIso';
import { STORY_CAST } from '../../scenes/story/storyCast';
import { STORY_LEAD, STORY_PLANNER } from '../../scenes/story/storyContent';
import { storyPlanEnvelopeOf } from '../../scenes/story/storyPlan';
import { STORY_ROOT_ID } from '../../scenes/story/storyWorld';
import type { DemoCue } from './directorTypes';
import { endStoryLead } from './endStoryLead';
import { finishStoryPart } from './finishStoryPart';
import { markStoryAsk } from './markStoryAsk';
import { scheduleCues } from './scheduleCues';
import { startStoryLead } from './startStoryLead';
import { startStoryPart } from './startStoryPart';
import { storyDraftCues } from './storyDraftCues';
import { storyRunIdOf } from './storyRunIdOf';
import { storyToolCues } from './storyToolCues';
import { textCues } from './textCues';
import { writeStoryPlan } from './writeStoryPlan';

type Params = {
  readonly provider: ProviderId;
};

const PLANNING_AT_MS = 200;
const PLANNER_AT_MS = 700;
const PLAN_AT_MS = 2300;
const LEAD_TEXT_AT_MS = 2500;
const LEAD_END_MS = 2900;

export const storyAnswerCues = ({ provider }: Params): ReadonlyArray<DemoCue> => {
  const answeredRun = storyRunIdOf({ label: 'answered' });
  const plannerRun = storyRunIdOf({ label: 'planner' });
  const leadRun = storyRunIdOf({ label: 'planned' });
  return [
    {
      atMs: 0,
      apply: ({ store, at }) => {
        markStoryAsk({ store, at });
        startStoryLead({ store, at, runId: answeredRun, read: 'message' });
      },
    },
    ...textCues({
      atMs: PLANNING_AT_MS,
      agentId: STORY_ROOT_ID,
      runId: answeredRun,
      text: STORY_LEAD.planning,
      maxSpanMs: PLANNER_AT_MS - PLANNING_AT_MS,
    }),
    {
      atMs: PLANNER_AT_MS,
      apply: ({ store, at }) => {
        startStoryPart({ store, at, part: 'planner', runId: plannerRun, provider });
        endStoryLead({ store, at, runId: answeredRun });
      },
    },
    ...storyToolCues({
      startMs: PLANNER_AT_MS + 200,
      endMs: PLAN_AT_MS - 200,
      agentId: STORY_CAST.planner.id,
      runId: plannerRun,
      command: STORY_PLANNER.command,
      output: STORY_PLANNER.output,
    }),
    {
      atMs: PLAN_AT_MS,
      apply: ({ store, at }) => {
        finishStoryPart({
          store,
          at,
          part: 'planner',
          runId: plannerRun,
          provider,
          said: `${STORY_PLANNER.planned}\n\n${storyPlanEnvelopeOf({ revision: 1 })}`,
        });
        startStoryLead({ store, at, runId: leadRun, read: 'results' });
        writeStoryPlan({ store, at, revision: 1, runId: plannerRun });
      },
    },
    ...textCues({
      atMs: LEAD_TEXT_AT_MS,
      agentId: STORY_ROOT_ID,
      runId: leadRun,
      text: STORY_LEAD.planned,
      maxSpanMs: LEAD_END_MS - LEAD_TEXT_AT_MS,
    }),
    {
      atMs: LEAD_END_MS,
      apply: ({ store, at }) => {
        endStoryLead({ store, at, runId: leadRun });
        scheduleCues({
          store,
          agentId: STORY_ROOT_ID,
          now: () => nowIso({}),
          cues: storyDraftCues(),
        });
      },
    },
  ];
};
