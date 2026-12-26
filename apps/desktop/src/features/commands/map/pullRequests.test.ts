vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type IsoDateTime, type PullRequestState, type ReminderId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import type { PlanInputStep } from '../plan';
import { riskOf } from '../riskOf';
import type { AnyVoiceCommand } from '../voiceCommand';
import { voiceTurnListOf } from '../../../test/voiceTurnListOf';

const FIXTURE_NOW = '2026-12-15T10:00:00.000Z';
const session = aSession({ goal: 'Retry webhooks without double credit' });
const other = aSession({ goal: 'Check webhook signatures' });
const REF = { repo: 'repo', number: 318 };

const prOf = ({
  headSha,
  isDraft,
  checks,
}: {
  readonly headSha: string;
  readonly isDraft: boolean;
  readonly checks: PullRequestState['checks'];
}): PullRequestState => ({
  number: 318,
  title: 'Retry webhooks',
  url: 'https://github.com/harborline/payments-api/pull/318',
  state: 'open',
  mergeable: true,
  checks,
  baseBranch: 'main',
  headBranch: 'hl/retry-webhooks',
  isDraft,
  reviewDecision: null,
  body: '',
  updatedAt: FIXTURE_NOW,
  headSha,
  author: { login: 'mara-l', avatarUrl: null },
});

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('./commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

type SeedParams = {
  readonly headSha: string;
  readonly isDraft?: boolean;
  readonly checks?: PullRequestState['checks'];
};

const seedPr = ({ headSha, isDraft = false, checks = 'success' }: SeedParams): void => {
  store.setState({
    githubStatus: { mode: 'gh-cli', available: true, user: 'mara-l' },
    sessionGithub: {
      [session.id]: {
        pr: prOf({ headSha, isDraft, checks }),
        linkedIssues: [],
        fetchedAt: brandId<IsoDateTime>({ value: FIXTURE_NOW }),
        failedAt: null,
        loading: false,
        error: null,
        detail: null,
        detailFetchedAt: null,
        detailLoading: false,
        detailError: null,
      },
    },
  });
};

beforeEach(async () => {
  await resetStoryStore();
  store.setState({ sessions: [session, other], currentSessionId: session.id });
  seedPr({ headSha: 'sha-1' });
});

type RunParams = {
  readonly step: PlanInputStep;
};

const runStep = async ({ step }: RunParams) => {
  const kit = voiceTestKit({
    store,
    extra: commandMap,
    names: { 'pr 318': REF, 'pr 999': { repo: 'repo', number: 999 } },
  });
  await store.getState().startPlan({ utterance: 'test', ports: kit.ports, steps: [step] });
  return store.getState().voicePlan?.steps[0];
};

const livePlanId = (): string => store.getState().voicePlan?.id ?? '';

const confirm = async (): Promise<void> => {
  await store.getState().confirmStep({ planId: livePlanId(), stepIndex: 0 });
};

const cancel = async (): Promise<void> => {
  await store.getState().cancelPlan({ planId: livePlanId() });
};

const byId = ({ id }: { readonly id: string }): AnyVoiceCommand => {
  const found = commandMap.find((command) => command.id === id);
  if (found === undefined) {
    throw new Error(`missing ${id}`);
  }
  return found;
};

const spyWrites = () => {
  const writes = {
    mergePr: vi.fn(async () => undefined),
    markPrReady: vi.fn(async () => undefined),
    closePr: vi.fn(async () => undefined),
    reopenPr: vi.fn(async () => undefined),
    convertPrToDraft: vi.fn(async () => undefined),
    refreshSessionPrDetail: vi.fn(async () => undefined),
    loadPullRequestView: vi.fn(async () => undefined),
  };
  store.setState(writes);
  return writes;
};

describe('the pull request commands that write to the host are confirm', () => {
  it.each([
    'pullRequest.merge',
    'pullRequest.mergeWhenGreen',
    'pullRequest.cancelAutoMerge',
    'pullRequest.markReady',
    'pullRequest.convertToDraft',
    'pullRequest.close',
    'pullRequest.reopen',
  ])('%s', (id) => {
    expect(riskOf({ command: byId({ id }) })).toBe('confirm');
  });

  it.each([
    'pullRequest.create',
    'pullRequest.openOnGithub',
    'pullRequest.checkLog',
    'pullRequest.writeReview',
    'pullRequest.editDetails',
    'pullRequest.requestReview',
  ])('%s only opens something and runs at once', (id) => {
    expect(riskOf({ command: byId({ id }) })).toBe('read');
  });

  it('offers no undo for a write that already reached the host', () => {
    expect(
      commandMap
        .filter((command) => command.id.startsWith('pullRequest.'))
        .filter((command) => command.undo !== 'none'),
    ).toEqual([]);
  });
});

describe('pullRequest.merge', () => {
  it('shows the card, merges nothing before the yes, then merges exactly the named pull request', async () => {
    const writes = spyWrites();

    const step = await runStep({
      step: {
        commandId: 'pullRequest.merge',
        args: { pullRequest: { spoken: 'pr 318' }, method: 'squash' },
      },
    });

    expect(writes.mergePr).not.toHaveBeenCalled();
    expect(step?.pending?.kind).toBe('confirm');

    await confirm();

    expect(writes.mergePr).toHaveBeenCalledTimes(1);
    expect(writes.mergePr).toHaveBeenCalledWith(
      session.id,
      318,
      'squash',
      expect.objectContaining({ expectedHeadSha: 'sha-1' }),
    );
    expect(store.getState().voicePlan?.steps[0]?.outcome).toEqual({
      isOk: true,
      touched: [{ kind: 'pullRequest', id: 'repo#318' }],
    });
  });

  it('a cancel merges nothing', async () => {
    const writes = spyWrites();
    await runStep({
      step: { commandId: 'pullRequest.merge', args: { pullRequest: { spoken: 'pr 318' } } },
    });

    await cancel();

    expect(writes.mergePr).not.toHaveBeenCalled();
  });

  it('refuses the yes when new commits landed after the card', async () => {
    const writes = spyWrites();
    await runStep({
      step: { commandId: 'pullRequest.merge', args: { pullRequest: { spoken: 'pr 318' } } },
    });

    seedPr({ headSha: 'sha-2' });
    await confirm();

    expect(writes.mergePr).not.toHaveBeenCalled();
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('failed');
  });

  it('keeps the old state and says why when the host refuses, and merges on the retry after a new yes', async () => {
    store.setState({
      mergePr: vi.fn(async () => {
        throw new Error('host is down');
      }),
    });
    await runStep({
      step: { commandId: 'pullRequest.merge', args: { pullRequest: { spoken: 'pr 318' } } },
    });
    await confirm();

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('failed');
    expect(
      voiceTurnListOf({ state: store.getState() }).filter((entry) => entry.status === 'done'),
    ).toEqual([]);

    const writes = spyWrites();
    await store.getState().retryStep({ planId: livePlanId(), stepIndex: 0 });
    expect(writes.mergePr).not.toHaveBeenCalled();

    await confirm();

    expect(writes.mergePr).toHaveBeenCalledTimes(1);
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
  });

  it('fails in plain words for a pull request no session holds', async () => {
    const writes = spyWrites();

    const step = await runStep({
      step: { commandId: 'pullRequest.merge', args: { pullRequest: { spoken: 'pr 999' } } },
    });

    expect(step?.status).toBe('failed');
    expect(writes.mergePr).not.toHaveBeenCalled();
  });
});

describe('pullRequest.markReady, close and reopen', () => {
  it('marks only the named draft ready after the yes', async () => {
    seedPr({ headSha: 'sha-1', isDraft: true });
    const writes = spyWrites();
    await runStep({
      step: { commandId: 'pullRequest.markReady', args: { pullRequest: { spoken: 'pr 318' } } },
    });

    expect(writes.markPrReady).not.toHaveBeenCalled();
    await confirm();

    expect(writes.markPrReady).toHaveBeenCalledTimes(1);
    expect(writes.markPrReady).toHaveBeenCalledWith(session.id, 318, expect.anything());
  });

  it('closes nothing before the yes and nothing after a cancel', async () => {
    const writes = spyWrites();
    await runStep({
      step: { commandId: 'pullRequest.close', args: { pullRequest: { spoken: 'pr 318' } } },
    });
    expect(writes.closePr).not.toHaveBeenCalled();

    await cancel();

    expect(writes.closePr).not.toHaveBeenCalled();
  });

  it('says another action is running when the pull request is held by a different action', async () => {
    const writes = spyWrites();
    store.getState().claimActionRun({
      key: `pullRequest:${session.id}:`,
      sessionId: session.id,
      actionId: 'pullRequest.markReady',
      choice: null,
      word: 'Marking ready…',
    });
    await runStep({
      step: { commandId: 'pullRequest.close', args: { pullRequest: { spoken: 'pr 318' } } },
    });

    await confirm();

    const step = store.getState().voicePlan?.steps[0];
    expect(step?.status).toBe('failed');
    expect(JSON.stringify(step)).toContain('Another action is running here.');
    expect(writes.closePr).not.toHaveBeenCalled();
  });

  it('closes the named pull request after the yes', async () => {
    const writes = spyWrites();
    await runStep({
      step: { commandId: 'pullRequest.close', args: { pullRequest: { spoken: 'pr 318' } } },
    });

    await confirm();

    expect(writes.closePr).toHaveBeenCalledWith(session.id, 318, expect.anything());
  });
});

describe('pullRequest.remindWhenGreen', () => {
  it('adds a reminder for the named pull request at once, with no host write', async () => {
    seedPr({ headSha: 'sha-1', checks: 'pending' });
    const writes = spyWrites();
    const addCaptureEntry = vi.fn(async () => ({ isOk: false as const, error: 'disk full' }));
    store.setState({ addCaptureEntry });

    const failed = await runStep({
      step: {
        commandId: 'pullRequest.remindWhenGreen',
        args: { pullRequest: { spoken: 'pr 318' } },
      },
    });

    expect(failed?.status).toBe('failed');
    expect(addCaptureEntry).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'reminder', trigger: 'ci_green' }),
    );
    expect(writes.mergePr).not.toHaveBeenCalled();

    const saved = vi.fn(async () => ({
      isOk: true as const,
      value: {
        id: brandId<ReminderId>({ value: 'reminder-318' }),
        workspaceId: session.workspaceId,
        kind: 'reminder' as const,
        text: 'CI is green on #318',
        body: '',
        trigger: 'ci_green' as const,
        dueAt: null,
        offsetMs: null,
        target: null,
        meetingId: null,
        repoPath: null,
        snoozedUntil: null,
        doneAt: null,
        repeatRule: null,
        createdAt: 0,
      },
    }));
    store.setState({ addCaptureEntry: saved });
    await store.getState().retryStep({ planId: livePlanId(), stepIndex: 0 });

    expect(saved).toHaveBeenCalledTimes(1);
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
  });

  it('says the checks are not pending instead of setting a reminder that never fires', async () => {
    const addCaptureEntry = vi.fn(async () => ({ isOk: false as const, error: 'disk full' }));
    store.setState({ addCaptureEntry });

    const step = await runStep({
      step: {
        commandId: 'pullRequest.remindWhenGreen',
        args: { pullRequest: { spoken: 'pr 318' } },
      },
    });

    expect(step?.status).toBe('failed');
    expect(addCaptureEntry).not.toHaveBeenCalled();
  });
});
