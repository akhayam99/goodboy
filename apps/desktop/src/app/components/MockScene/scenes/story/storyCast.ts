import type { AutoDelegationRole } from '@goodboy/core/auto';
import { brandId, type AgentId } from '@goodboy/types';
import { IMPLEMENTER_ID, PLANNER_ID, TESTER_ID } from '../u24/autoSceneSeed';
import type { StoryModelTier } from './storyModelOf';

export type StoryPart =
  'look' | 'planner' | 'revise' | 'implementer' | 'scout' | 'tester' | 'scribe';

type StoryMember = Readonly<{
  id: AgentId;
  name: string;
  role: AutoDelegationRole;
  mount: 'payments-api' | 'ledger-core';
  tier: StoryModelTier;
  batch: string;
  task: string;
  summary: string;
  files: ReadonlyArray<string>;
}>;

export const STORY_CAST: Readonly<Record<StoryPart, StoryMember>> = {
  look: {
    id: brandId<AgentId>({ value: 'demo-story-agent-look' }),
    name: 'Scout',
    role: 'scout',
    mount: 'payments-api',
    tier: 'light',
    batch: 'demo-story-batch-look',
    task: 'Find where the second credit comes from',
    summary: 'The guard compares delivery ids, and a retry gets a new one.',
    files: [],
  },
  planner: {
    id: PLANNER_ID,
    name: 'Planner',
    role: 'planner',
    mount: 'payments-api',
    tier: 'heavy',
    batch: 'demo-story-batch-plan',
    task: 'Plan one credit for each event',
    summary: 'Three steps. Only payments-api changes.',
    files: [],
  },
  revise: {
    id: PLANNER_ID,
    name: 'Planner',
    role: 'planner',
    mount: 'payments-api',
    tier: 'heavy',
    batch: 'demo-story-batch-revise',
    task: 'Cover two webhooks at the same moment',
    summary: 'A unique key stops the second one, even at the same moment.',
    files: [],
  },
  implementer: {
    id: IMPLEMENTER_ID,
    name: 'Implementer',
    role: 'implementer',
    mount: 'payments-api',
    tier: 'standard',
    batch: 'demo-story-batch-build',
    task: 'Store the event id with each credit',
    summary: 'Each credit keeps its event id, under a unique key.',
    files: ['src/webhooks/applyWebhook.ts', 'src/credits/postCredit.ts'],
  },
  scout: {
    id: brandId<AgentId>({ value: 'demo-story-agent-scout' }),
    name: 'Scout',
    role: 'scout',
    mount: 'ledger-core',
    tier: 'light',
    batch: 'demo-story-batch-build',
    task: 'Check that the ledger keeps one posting',
    summary: 'One posting for each event id, in every path.',
    files: [],
  },
  tester: {
    id: TESTER_ID,
    name: 'Tester',
    role: 'tester',
    mount: 'payments-api',
    tier: 'standard',
    batch: 'demo-story-batch-test',
    task: 'Test three retries, and two at once',
    summary: 'Three retries, and two at once: one credit each time.',
    files: ['test/webhooks/applyWebhook.test.ts'],
  },
  scribe: {
    id: brandId<AgentId>({ value: 'demo-story-agent-scribe' }),
    name: 'Scribe',
    role: 'scribe',
    mount: 'payments-api',
    tier: 'light',
    batch: 'demo-story-batch-write',
    task: 'Write the pull request',
    summary: 'The pull request waits for you to open it.',
    files: [],
  },
};
