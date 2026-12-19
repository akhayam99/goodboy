import { brandId, type ArtifactId, type PlanWithCount } from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import {
  ensure,
  resetWorktreeStatusCache,
  worktreeStatusKey,
} from '../../../../store/runtime/worktreeStatuses/cache';
import { REMOTE_HOST_KINDS } from '../../../../features/worktree/remoteHostKinds';
import { terminalOwnerKey } from '../../../../store/slices/terminal/terminalOwner';
import type { AppStore } from '../../../../store/store';
import type { TerminalTab, TerminalTabId } from '../../../../shared/types/terminal';
import { aPlan, aStoredPlan } from '../../../../test/planFixtures';
import type { EvalCase } from '../voiceEvalTypes';
import type { evalFixture } from './evalWorld';
import { leadViewsOf } from './leadViewsOf';
import { reviewWorldOf } from './reviewWorldOf';

type Fixture = ReturnType<typeof evalFixture>;

type Params = {
  readonly fx: Fixture;
  readonly evalCase: EvalCase;
};

type Invoke = { readonly [command: string]: () => unknown };

export type CaseWorld = {
  readonly state: Partial<AppStore>;
  readonly invoke: Invoke;
  readonly warm: () => Promise<void>;
};

const NOTHING: CaseWorld = { state: {}, invoke: {}, warm: async () => undefined };

const WORKTREE = '/w/payments-api-webhooks';

const PART_TITLES = [
  'Guard the retry',
  'Store the delivery key',
  'Cover the replay',
  'Ship the flag',
];

export const caseWorldOf = ({ fx, evalCase }: Params): CaseWorld => {
  const commandIds = evalCase.plan.map((step) => step.cmd);
  const [commandId] = commandIds;
  if (commandId?.startsWith('lead.') === true) {
    return { ...NOTHING, state: { autoTreeViews: leadViewsOf({ fx }) } };
  }
  if (commandId === 'pullRequest.reopen') {
    const github = fx.state.sessionGithub?.[fx.s2.id];
    if (github === undefined || github.pr === null) {
      return NOTHING;
    }
    return {
      ...NOTHING,
      state: {
        sessionGithub: {
          ...fx.state.sessionGithub,
          [fx.s2.id]: { ...github, pr: { ...github.pr, state: 'closed', mergeable: null } },
        },
      },
    };
  }
  if (commandId === 'terminal.closeTab') {
    const tab: TerminalTab = {
      id: brandId<TerminalTabId>({ value: 'tab-lint' }),
      owner: { kind: 'session', sessionId: fx.s2.id },
      title: 'lint',
      cwd: '/tmp/payments-api',
      status: 'running',
      createdAt: 1,
    };
    return {
      ...NOTHING,
      state: { terminalTabs: { [terminalOwnerKey({ owner: tab.owner })]: [tab] } },
    };
  }
  if (commandId === 'planPart.open') {
    const plan: PlanWithCount = aPlan({
      id: brandId<ArtifactId>({ value: 'plan-webhook-retry' }),
      sessionId: fx.s2.id,
      agentId: fx.a2.id,
      title: 'Retry-safe webhook credits',
      clusters: PART_TITLES.map((title, index) => ({
        id: `part-${index + 1}`,
        title,
        instructions: `${title} in payments-api`,
      })),
    });
    return {
      ...NOTHING,
      state: {
        sessionPlans: { [fx.s2.id]: [plan] },
        sessionArtifacts: { [fx.s2.id]: [aStoredPlan({}, plan)] },
      },
    };
  }
  if (commandId === 'artifact.stop') {
    const writer = anAgent({
      sessionId: fx.s2.id,
      kind: 'report',
      name: 'Payout runbook',
      status: 'running',
    });
    return {
      ...NOTHING,
      state: {
        sessionPhaseRuns: { ...fx.state.sessionPhaseRuns, [fx.s2.id]: [fx.a2, writer] },
        agentTurnState: {
          ...fx.state.agentTurnState,
          [writer.id]: {
            kind: 'running',
            runId: brandId({ value: 'run-writer' }),
            startedAt: brandId({ value: '2026-12-15T10:05:00.000Z' }),
          },
        },
      },
    };
  }
  if (commandId === 'mount.createPullRequest') {
    const views = fx.state.sessionMounts?.[fx.s2.id] ?? [];
    const key = worktreeStatusKey({ worktreePath: WORKTREE, baseBranch: 'main' });
    const status = {
      branch: 'nw/webhook-retry',
      head: 'c0ffee1',
      headSubject: 'Retry webhooks',
      upstream: 'origin/nw/webhook-retry',
      upstreamDistance: { kind: 'known', ahead: 2, behind: 0 },
      mainDistance: { kind: 'known', ahead: 2, behind: 0 },
      workingTree: { kind: 'known', staged: 0, unstaged: 0, untracked: 0, unmerged: 0, changed: 0 },
      inProgress: null,
    };
    return {
      state: {
        sessionMounts: {
          ...fx.state.sessionMounts,
          [fx.s2.id]: views.map((view) => ({ ...view, worktreePath: WORKTREE })),
        },
        sessionGithub: {},
      },
      invoke: {
        worktree_status: () => status,
        worktree_remote_url: () => 'git@github.com:northwind/payments-api.git',
      },
      warm: async () => {
        resetWorktreeStatusCache();
        REMOTE_HOST_KINDS.set('/tmp/payments-api', 'github');
        await ensure({ key, worktreePath: WORKTREE, baseBranch: 'main', maxAgeMs: 0 });
      },
    };
  }
  if (commandId === 'reviewComment.accept' || commandId === 'reviewComment.retryFix') {
    return reviewWorldOf({ fx, isFailedFix: commandId === 'reviewComment.retryFix' });
  }
  return NOTHING;
};
