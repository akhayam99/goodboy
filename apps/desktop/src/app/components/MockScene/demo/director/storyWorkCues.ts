import type { ProviderId } from '@goodboy/types';
import { nowIso } from '../../../../../store/slices/project-mounts/nowIso';
import { STORY_CAST } from '../../scenes/story/storyCast';
import { STORY_LEAD, STORY_REVIEW } from '../../scenes/story/storyContent';
import { STORY_ROOT_ID } from '../../scenes/story/storyWorld';
import { askStoryPullRequest } from './askStoryPullRequest';
import { capCues } from './capCues';
import type { DemoCue } from './directorTypes';
import { endStoryLead } from './endStoryLead';
import { finishStoryPart } from './finishStoryPart';
import { moveStoryPart } from './moveStoryPart';
import { scheduleCues } from './scheduleCues';
import { startStoryLead } from './startStoryLead';
import { startStoryPart } from './startStoryPart';
import { storyRunIdOf } from './storyRunIdOf';
import { storyToolCues } from './storyToolCues';
import { textCues } from './textCues';

type Params = {
  readonly first: ProviderId;
  readonly next: ProviderId;
};

const LEAD_TEXT_AT_MS = 300;
const START_AT_MS = 900;
const MOVE_AT_MS = 1800;
const BUILT_AT_MS = 2900;

const TEST_AT_MS = 100;
const TESTED_AT_MS = 1500;
const FINAL_AT_MS = 1800;
const ASK_AT_MS = 2200;
const END_AT_MS = 2900;

const testCues = ({ next }: Params): ReadonlyArray<DemoCue> => {
  const testerRun = storyRunIdOf({ label: 'tester' });
  const scribeRun = storyRunIdOf({ label: 'scribe' });
  const leadRun = storyRunIdOf({ label: 'final' });
  return [
    {
      atMs: TEST_AT_MS,
      apply: ({ store, at }) =>
        startStoryPart({ store, at, part: 'tester', runId: testerRun, provider: next }),
    },
    ...storyToolCues({
      startMs: TEST_AT_MS + 200,
      endMs: TESTED_AT_MS - 200,
      agentId: STORY_CAST.tester.id,
      runId: testerRun,
      command: STORY_REVIEW.testCommand,
      output: STORY_REVIEW.testOutput,
    }),
    {
      atMs: TESTED_AT_MS,
      apply: ({ store, at }) => {
        finishStoryPart({ store, at, part: 'tester', runId: testerRun, provider: next });
        startStoryLead({ store, at, runId: leadRun, read: 'results' });
        startStoryPart({ store, at, part: 'scribe', runId: scribeRun, provider: next });
      },
    },
    ...textCues({
      atMs: FINAL_AT_MS,
      agentId: STORY_ROOT_ID,
      runId: leadRun,
      text: STORY_LEAD.final,
      maxSpanMs: ASK_AT_MS - FINAL_AT_MS,
    }),
    {
      atMs: ASK_AT_MS,
      apply: ({ store, at }) =>
        askStoryPullRequest({ store, at, runId: scribeRun, provider: next }),
    },
    {
      atMs: END_AT_MS,
      apply: ({ store, at }) => endStoryLead({ store, at, runId: leadRun }),
    },
  ];
};

export const storyWorkCues = ({ first, next }: Params): ReadonlyArray<DemoCue> => {
  const leadRun = storyRunIdOf({ label: 'approved' });
  const implementerRun = storyRunIdOf({ label: 'implementer' });
  const scoutRun = storyRunIdOf({ label: 'scout' });
  const movedRun = storyRunIdOf({ label: 'scout-moved' });
  return [
    {
      atMs: 0,
      apply: ({ store, at }) => startStoryLead({ store, at, runId: leadRun, read: 'message' }),
    },
    ...textCues({
      atMs: LEAD_TEXT_AT_MS,
      agentId: STORY_ROOT_ID,
      runId: leadRun,
      text: STORY_LEAD.approved,
      maxSpanMs: START_AT_MS - LEAD_TEXT_AT_MS,
    }),
    {
      atMs: START_AT_MS,
      apply: ({ store, at }) => {
        startStoryPart({
          store,
          at,
          part: 'implementer',
          runId: implementerRun,
          provider: first,
        });
        startStoryPart({ store, at, part: 'scout', runId: scoutRun, provider: first });
        endStoryLead({ store, at, runId: leadRun });
      },
    },
    ...storyToolCues({
      startMs: START_AT_MS + 200,
      endMs: BUILT_AT_MS - 200,
      agentId: STORY_CAST.implementer.id,
      runId: implementerRun,
      command: 'pnpm tsc --noEmit',
      output: 'No errors',
    }),
    {
      atMs: MOVE_AT_MS,
      apply: ({ store, at }) =>
        moveStoryPart({
          store,
          at,
          part: 'scout',
          fromRunId: scoutRun,
          toRunId: movedRun,
          from: first,
          to: next,
        }),
    },
    ...storyToolCues({
      startMs: MOVE_AT_MS + 200,
      endMs: BUILT_AT_MS - 200,
      agentId: STORY_CAST.scout.id,
      runId: movedRun,
      command: 'rg -n "postEntry" ledger-core/src',
      output: 'ledger-core/src/postings/postEntry.ts',
    }),
    {
      atMs: BUILT_AT_MS,
      apply: ({ store, at }) => {
        finishStoryPart({
          store,
          at,
          part: 'implementer',
          runId: implementerRun,
          provider: first,
        });
        finishStoryPart({
          store,
          at,
          part: 'scout',
          runId: movedRun,
          provider: next,
          movedFrom: first,
        });
        scheduleCues({
          store,
          agentId: STORY_ROOT_ID,
          now: () => nowIso({}),
          cues: capCues({ cues: testCues({ first, next }) }),
        });
      },
    },
  ];
};
