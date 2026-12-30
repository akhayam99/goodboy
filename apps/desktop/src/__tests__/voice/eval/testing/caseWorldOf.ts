import type { MonitorProcess } from '@goodboy/core/monitoring';
import {
  brandId,
  type ArtifactId,
  type IntegrationBindingId,
  type IntegrationCredentialId,
  type IsoDateTime,
  type PlanWithCount,
  type ReminderEntry,
  type ReminderId,
  type WorkspaceId,
} from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import {
  ensure,
  resetWorktreeStatusCache,
  worktreeStatusKey,
} from '../../../../store/runtime/worktreeStatuses/cache';
import { REMOTE_HOST_KINDS } from '../../../../features/worktree/remoteHostKinds';
import { terminalOwnerKey } from '../../../../store/slices/terminal/terminalOwner';
import type { TerminalTab, TerminalTabId } from '../../../../shared/types/terminal';
import { aPlan, aStoredPlan } from '../../../../test/planFixtures';
import type { EvalCase } from '../voiceEvalTypes';
import type { evalFixture } from './evalWorld';
import { leadViewsOf } from './leadViewsOf';
import type { CaseWorld, WorldBuilder } from './worlds/caseWorld';
import { askSeenWorld } from './worlds/askSeenWorld';
import { homeWorld } from './worlds/homeWorld';
import { meetingSeenWorld } from './worlds/meetingSeenWorld';
import { mountWorld } from './worlds/mountWorld';
import { nextMoveWorld } from './worlds/nextMoveWorld';
import { reviewWorld } from './worlds/reviewWorld';
import { sessionWorld } from './worlds/sessionWorld';
import { taskSeenWorld } from './worlds/taskSeenWorld';
import { terminalSeenWorld } from './worlds/terminalSeenWorld';
import { threadSeenWorld } from './worlds/threadSeenWorld';
import { workWorld } from './worlds/workWorld';

type Fixture = ReturnType<typeof evalFixture>;

type Params = {
  readonly fx: Fixture;
  readonly evalCase: EvalCase;
};

const BUILDERS: ReadonlyArray<WorldBuilder> = [
  homeWorld,
  nextMoveWorld,
  reviewWorld,
  mountWorld,
  workWorld,
  sessionWorld,
];

const NOTHING: CaseWorld = { state: {}, invoke: {}, warm: async () => undefined };

type ReminderWorldParams = {
  readonly workspaceId: WorkspaceId;
  readonly repeatRule: string | null;
};

const reminderOf = ({ workspaceId, repeatRule }: ReminderWorldParams): ReminderEntry => ({
  id: brandId<ReminderId>({ value: 'reminder-harborline' }),
  workspaceId,
  kind: 'reminder',
  text: 'Check the Harborline retry guard',
  body: '',
  trigger: 'time',
  dueAt: Date.UTC(2026, 11, 20, 9, 0),
  offsetMs: null,
  target: null,
  meetingId: null,
  repoPath: null,
  snoozedUntil: null,
  doneAt: null,
  repeatRule,
  createdAt: Date.UTC(2026, 11, 15, 9, 0),
});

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
  const seenWorld =
    terminalSeenWorld({ fx, evalCase }) ??
    taskSeenWorld({ fx, evalCase }) ??
    threadSeenWorld({ fx, evalCase }) ??
    askSeenWorld({ fx, evalCase }) ??
    meetingSeenWorld({ evalCase });
  if (seenWorld !== null) {
    return seenWorld;
  }
  if (commandId !== undefined) {
    for (const builder of BUILDERS) {
      const world = builder({ fx, evalCase, commandId });
      if (world !== null) {
        return world;
      }
    }
  }
  if (commandId?.startsWith('lead.') === true) {
    return { ...NOTHING, state: { autoTreeViews: leadViewsOf({ fx }) } };
  }
  if (
    commandId?.startsWith('reminder.') === true ||
    commandId?.startsWith('captureLine.') === true
  ) {
    return {
      ...NOTHING,
      state: {
        captureEntries: [
          reminderOf({
            workspaceId: fx.workspace.id,
            repeatRule: commandId === 'captureLine.stopRepeat' ? 'week:0@540' : null,
          }),
        ],
      },
    };
  }
  if (commandId === 'dock.close' && commandIds.includes('browser.open')) {
    return {
      ...NOTHING,
      state: {
        drawer: {
          kind: 'terminal',
          sessionId: fx.s2.id,
          payload: { terminalId: brandId<TerminalTabId>({ value: 'terminal-open' }) },
        },
      },
    };
  }
  if (commandId === 'integration.disconnect') {
    const at = brandId<IsoDateTime>({ value: '2026-12-15T09:00:00.000Z' });
    return {
      ...NOTHING,
      state: {
        workspaceIntegrations: {
          [fx.workspace.id]: [
            {
              id: brandId<IntegrationBindingId>({ value: 'binding-linear' }),
              workspaceId: fx.workspace.id,
              provider: 'linear',
              projectId: null,
              credentialId: brandId<IntegrationCredentialId>({ value: 'credential-linear' }),
              config: {
                workspaceUrlKey: 'northwind',
                viewerUserId: 'user-robin',
                viewerName: 'Robin Hale',
              },
              createdAt: at,
              updatedAt: at,
            },
          ],
        },
      },
    };
  }
  if (commandId === 'doneLane.archiveAll' || commandId === 'doneLane.archiveOlder') {
    const github = fx.state.sessionGithub?.[fx.s2.id];
    if (github === undefined || github.pr === null) {
      return NOTHING;
    }
    return {
      ...NOTHING,
      state: {
        sessionGithub: {
          ...fx.state.sessionGithub,
          [fx.s3.id]: { ...github, pr: { ...github.pr, state: 'merged', mergeable: null } },
        },
      },
    };
  }
  if (commandId === 'artifact.restore') {
    const plan: PlanWithCount = aPlan({
      id: brandId<ArtifactId>({ value: 'plan-deleted' }),
      sessionId: fx.s2.id,
      agentId: fx.a2.id,
      title: 'Webhook retry runbook',
      status: 'discarded',
    });
    return {
      ...NOTHING,
      state: {
        sessionPlans: { [fx.s2.id]: [plan] },
        sessionArtifacts: { [fx.s2.id]: [aStoredPlan({}, plan)] },
      },
    };
  }
  if (commandId?.startsWith('port.') === true) {
    const holder: MonitorProcess = {
      pid: 71,
      ppid: 1,
      pgid: 71,
      name: 'node',
      cwd: '/tmp/payments-api',
      startedAt: 1,
      birthId: 'b71',
      cpuPercent: 1,
      cpuInstantPercent: 1,
      rssBytes: 100,
      uid: 501,
      argsMasked: 'node server.js',
    };
    return {
      ...NOTHING,
      state: {
        monitorSnapshot: {
          listeners: [{ port: 3000, address: '127.0.0.1', protocol: 'tcp', pid: 71 }],
          processes: [holder],
          takenAt: 1,
          isPlatformSupported: true,
        },
      },
    };
  }
  if (commandId === 'planPart.open' || commandId === 'artifact.runAgain') {
    const status = commandId === 'artifact.runAgain' ? 'consumed' : 'active';
    const plan: PlanWithCount = aPlan({
      id: brandId<ArtifactId>({ value: 'plan-webhook-retry' }),
      sessionId: fx.s2.id,
      agentId: fx.a2.id,
      title: 'Retry-safe webhook credits',
      status,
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
  return NOTHING;
};
