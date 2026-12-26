import {
  brandId,
  type AutoDelegationId,
  type ProviderId,
  type ProviderRunId,
} from '@goodboy/types';
import { nowIso } from '../../../../../store/slices/project-mounts/nowIso';
import { STORY_LEAD, STORY_PLANNER } from '../../scenes/story/storyContent';
import { storyPlanEnvelopeOf } from '../../scenes/story/storyPlan';
import { STORY_SESSION_ID } from '../../scenes/story/storySessionId';
import { STORY_ROOT_ID } from '../../scenes/story/storyWorld';
import { capCues } from './capCues';
import type { DemoCue } from './directorTypes';
import { endStoryLead } from './endStoryLead';
import { finishStoryPart } from './finishStoryPart';
import { patchAutoView } from './patchAutoView';
import { patchStoryPlan } from './patchStoryPlan';
import { scheduleCues } from './scheduleCues';
import { startStoryLead } from './startStoryLead';
import { startStoryPart } from './startStoryPart';
import { storyRunIdOf } from './storyRunIdOf';
import { storyTreeOf } from './storyTreeOf';
import { textCues } from './textCues';
import { writeStoryPlan } from './writeStoryPlan';

type Params = {
  readonly provider: ProviderId;
};

const READ_MS = 1500;
const LEAD_TEXT_AT_MS = 900;
const PLANNER_MS = 1900;
const LEAD_TEXT_GAP_MS = 200;
const LEAD_END_GAP_MS = 700;

type SecondParams = Params & {
  readonly plannerRun: ProviderRunId;
};

const planTwoCues = ({ provider, plannerRun }: SecondParams): ReadonlyArray<DemoCue> => {
  const leadRun = storyRunIdOf({ label: 'revised' });
  return [
    {
      atMs: PLANNER_MS,
      apply: ({ store, at }) => {
        finishStoryPart({
          store,
          at,
          part: 'revise',
          runId: plannerRun,
          provider,
          said: `${STORY_PLANNER.revised}\n\n${storyPlanEnvelopeOf({ revision: 2 })}`,
        });
        startStoryLead({ store, at, runId: leadRun, read: 'results' });
        writeStoryPlan({ store, at, revision: 2, runId: plannerRun });
      },
    },
    ...textCues({
      atMs: PLANNER_MS + LEAD_TEXT_GAP_MS,
      agentId: STORY_ROOT_ID,
      runId: leadRun,
      text: STORY_LEAD.revised,
      maxSpanMs: LEAD_END_GAP_MS - LEAD_TEXT_GAP_MS,
    }),
    {
      atMs: PLANNER_MS + LEAD_END_GAP_MS,
      apply: ({ store, at }) => endStoryLead({ store, at, runId: leadRun }),
    },
  ];
};

export const storyChangePlanCues = ({ provider }: Params): ReadonlyArray<DemoCue> => {
  const leadRun = storyRunIdOf({ label: 'changing' });
  const plannerRun = storyRunIdOf({ label: 'revise' });
  return [
    {
      atMs: 0,
      apply: ({ store, at }) => startStoryLead({ store, at, runId: leadRun, read: 'message' }),
    },
    ...textCues({
      atMs: LEAD_TEXT_AT_MS,
      agentId: STORY_ROOT_ID,
      runId: leadRun,
      text: STORY_LEAD.changing,
      maxSpanMs: READ_MS - LEAD_TEXT_AT_MS,
    }),
    {
      atMs: READ_MS,
      apply: ({ store, at }) => {
        startStoryPart({ store, at, part: 'revise', runId: plannerRun, provider });
        const revise = storyTreeOf({ store })?.delegations.find((entry) => entry.reviseOf !== null);
        patchStoryPlan({
          store,
          patch: {
            approvalState: 'revising',
            openReviseDelegationId: brandId<AutoDelegationId>({ value: revise?.id ?? '' }),
          },
        });
        patchAutoView({
          store,
          sessionId: STORY_SESSION_ID,
          patch: ({ view }) => ({ ...view, sentChange: null }),
        });
        endStoryLead({ store, at, runId: leadRun });
        scheduleCues({
          store,
          agentId: STORY_ROOT_ID,
          now: () => nowIso({}),
          cues: capCues({ cues: planTwoCues({ provider, plannerRun }) }),
        });
      },
    },
  ];
};
